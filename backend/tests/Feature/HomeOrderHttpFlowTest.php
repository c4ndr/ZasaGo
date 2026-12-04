<?php

namespace Tests\Feature;

use App\Models\AdminSetting;
use App\Models\HomeOrder;
use App\Models\HomeProvider;
use App\Models\HomeService;
use App\Models\RefundRequest;
use App\Models\User;
use App\Services\PartnerLedgerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class HomeOrderHttpFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Test ini memverifikasi matematika order/komisi secara presisi -- biaya
        // penanganan (fitur platform terpisah, nilainya diatur admin) dinolkan di
        // sini supaya tidak ikut mengacak angka yang sedang diuji.
        AdminSetting::updateOrCreate(['key' => 'handling_fee'], ['value' => '0', 'type' => 'integer']);
    }

    private function makeProviderWithService(int $price): array
    {
        $user = User::factory()->create(['role' => 'home_provider']);
        $provider = HomeProvider::create([
            'user_id' => $user->id,
            'name'    => 'Laundry Test',
            'slug'    => 'laundry-http-' . Str::random(6),
            'category'=> 'laundry',
            'address' => 'Jl. Test',
            'status'  => 'active',
        ]);
        $service = HomeService::create([
            'provider_id' => $provider->id,
            'name'        => 'Cuci Setrika',
            'unit'        => 'kg',
            'price'       => $price,
            'is_active'   => true,
        ]);
        return [$user, $provider, $service];
    }

    public function test_place_order_rejects_tripay_without_channel(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [, $provider, $service] = $this->makeProviderWithService(50_000);
        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/home/orders', [
            'provider_id'    => $provider->id,
            'pickup_address' => 'Jl. Rumah Saya',
            'items'          => [['service_id' => $service->id, 'quantity' => 1]],
            'payment_method' => 'tripay',
            // 'channel' sengaja tidak dikirim
        ]);

        $response->assertStatus(422);
        $this->assertDatabaseMissing('home_orders', ['customer_id' => $customer->id]);
    }

    public function test_full_lifecycle_cod_charges_commission_to_provider(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider, $service] = $this->makeProviderWithService(50_000);

        // 1) Pelanggan buat order COD (2kg @ 50.000 = 100.000) — tidak perlu Tripay sama sekali
        Sanctum::actingAs($customer);
        $create = $this->postJson('/api/home/orders', [
            'provider_id'    => $provider->id,
            'pickup_address' => 'Jl. Rumah Saya',
            'items'          => [['service_id' => $service->id, 'quantity' => 2]],
            'payment_method' => 'cod',
        ]);
        $create->assertStatus(201);
        $orderId = $create->json('data.id');
        $this->assertNull($create->json('payment'), 'COD tidak membuat payment transaction Tripay');

        // 2) Provider proses sampai completed (laundry -> alur non on-site: confirmed -> picked_up -> processing -> ready -> completed)
        Sanctum::actingAs($providerUser);
        foreach (['confirmed', 'picked_up', 'processing', 'ready', 'completed'] as $next) {
            $resp = $this->patchJson("/api/home/provider/orders/{$orderId}/status", ['status' => $next]);
            $resp->assertStatus(200);
        }

        $order = HomeOrder::find($orderId);
        $this->assertNotNull($order->settled_at);

        // COD: provider pegang cash penuh dari customer (100.000), berutang komisi platform
        // (10%) ke ledger -- tidak ada apa pun yang menyentuh saldo customer (tidak ada lagi).
        // Re-fetch user (bukan $providerUser lama) -- Sanctum::actingAs() dipakai berkali-kali
        // dengan instance yang sama, dan relasi partnerLedger-nya sudah ter-cache null dari
        // pengecekan canAcceptOrder() paling awal (sebelum ledger pernah dibuat).
        $this->assertSame(-10_000.0, (float) User::find($providerUser->id)->partnerLedger->balance, 'provider berutang 10% komisi ke platform');
    }

    public function test_provider_cannot_confirm_order_when_commission_debt_exceeds_limit(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider, $service] = $this->makeProviderWithService(50_000);

        // Provider sudah punya utang komisi jauh di atas ambang batas (default 10.000)
        app(PartnerLedgerService::class)->chargeCommission($providerUser, 100_000, 'Utang komisi lama (simulasi tes)', null, 'zasahome');

        Sanctum::actingAs($customer);
        $create = $this->postJson('/api/home/orders', [
            'provider_id'    => $provider->id,
            'pickup_address' => 'Jl. Rumah Saya',
            'items'          => [['service_id' => $service->id, 'quantity' => 1]],
            'payment_method' => 'cod',
        ]);
        $orderId = $create->json('data.id');

        Sanctum::actingAs($providerUser);
        $resp = $this->patchJson("/api/home/provider/orders/{$orderId}/status", ['status' => 'confirmed']);

        $resp->assertStatus(422);
        $this->assertSame('pending', HomeOrder::find($orderId)->status, 'order tidak boleh maju status kalau provider diblokir utang');
    }

    public function test_customer_cancel_before_payment_creates_no_refund_request(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [, $provider, $service] = $this->makeProviderWithService(50_000);

        Sanctum::actingAs($customer);
        $create = $this->postJson('/api/home/orders', [
            'provider_id'    => $provider->id,
            'pickup_address' => 'Jl. Rumah Saya',
            'items'          => [['service_id' => $service->id, 'quantity' => 1]],
            'payment_method' => 'cod',
        ]);
        $orderId = $create->json('data.id');

        $cancel = $this->postJson("/api/home/orders/{$orderId}/cancel", []);
        $cancel->assertStatus(200);

        $this->assertSame(0, RefundRequest::where('payable_type', HomeOrder::class)->where('payable_id', $orderId)->count());
    }

    public function test_customer_cancel_after_tripay_paid_creates_refund_request(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [, $provider, $service] = $this->makeProviderWithService(50_000);

        // Simulasi order yang sudah dibayar via Tripay (webhook sudah masuk sebelumnya) --
        // dibuat langsung lewat Eloquent supaya tes ini tidak butuh panggilan nyata ke API Tripay.
        $order = HomeOrder::create([
            'order_number'        => HomeOrder::generateNumber(),
            'customer_id'         => $customer->id,
            'provider_id'         => $provider->id,
            'status'              => 'confirmed',
            'pickup_address'      => 'Jl. Rumah Saya',
            'pickup_type'         => 'mandiri',
            'pickup_fee'          => 0,
            'total_price'         => 50_000,
            'commission_rate'     => 10,
            'platform_commission' => 5_000,
            'provider_income'     => 45_000,
            'mitra_income'        => 0,
            'payment_method'      => 'tripay',
            'payment_status'      => 'paid',
        ]);

        Sanctum::actingAs($customer);
        $cancel = $this->postJson("/api/home/orders/{$order->id}/cancel", []);
        $cancel->assertStatus(200);

        $this->assertDatabaseHas('refund_requests', [
            'payable_type' => HomeOrder::class,
            'payable_id'   => $order->id,
            'user_id'      => $customer->id,
            'amount'       => 50000,
            'status'       => 'pending',
        ]);
    }
}
