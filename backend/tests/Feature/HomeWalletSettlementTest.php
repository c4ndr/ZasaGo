<?php

namespace Tests\Feature;

use App\Models\HomeOrder;
use App\Models\HomeProvider;
use App\Models\User;
use App\Services\HomeOrderService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class HomeWalletSettlementTest extends TestCase
{
    use RefreshDatabase;

    private function makeProvider(): array
    {
        $user = User::factory()->create(['role' => 'home_provider']);
        $provider = HomeProvider::create([
            'user_id' => $user->id,
            'name'    => 'Laundry Test',
            'slug'    => 'laundry-test-' . Str::random(6),
            'category'=> 'laundry',
            'address' => 'Jl. Test',
            'status'  => 'active',
        ]);
        return [$user, $provider];
    }

    private function makeOrder(User $customer, HomeProvider $provider, int $totalPrice, int $providerIncome, string $paymentMethod = 'tripay', int $mitraIncome = 0, ?int $mitraId = null): HomeOrder
    {
        return HomeOrder::create([
            'order_number'        => HomeOrder::generateNumber(),
            'customer_id'         => $customer->id,
            'provider_id'         => $provider->id,
            'status'              => 'pending',
            'pickup_address'      => 'Jl. Pelanggan',
            'pickup_type'         => 'mandiri',
            'pickup_fee'          => 0,
            'total_price'         => $totalPrice,
            'commission_rate'     => 10,
            'platform_commission' => $totalPrice - $providerIncome - $mitraIncome,
            'provider_income'     => $providerIncome,
            'mitra_income'        => $mitraIncome,
            'mitra_id'            => $mitraId,
            'payment_method'      => $paymentMethod,
            'payment_status'      => $paymentMethod === 'tripay' ? 'paid' : 'pending',
        ]);
    }

    public function test_settle_credits_provider_when_paid_via_tripay(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        $order = $this->makeOrder($customer, $provider, totalPrice: 90_000, providerIncome: 81_000, paymentMethod: 'tripay');

        app(HomeOrderService::class)->settle($order);

        $order->refresh();
        $this->assertSame(81_000.0, (float) $providerUser->partnerLedger->fresh()->balance, 'Ledger provider harus bertambah 81.000 (uang sudah dipegang Tripay)');
        $this->assertNotNull($order->settled_at);

        $this->assertDatabaseHas('partner_ledger_entries', [
            'partner_ledger_id' => $providerUser->partnerLedger->id,
            'type'              => 'order_income',
            'amount'            => 81000,
        ]);
    }

    public function test_settle_charges_commission_debt_to_provider_when_cod(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        // COD: provider pegang cash penuh dari customer, platform tidak pernah pegang uangnya
        // -> provider berutang platform_commission ke platform (ledger boleh negatif).
        $order = $this->makeOrder($customer, $provider, totalPrice: 90_000, providerIncome: 81_000, paymentMethod: 'cod');

        app(HomeOrderService::class)->settle($order);

        $order->refresh();
        $this->assertSame(-9_000.0, (float) $providerUser->partnerLedger->fresh()->balance, 'Provider berutang komisi 9.000 ke platform (COD)');
        $this->assertNotNull($order->settled_at);

        $this->assertDatabaseHas('partner_ledger_entries', [
            'partner_ledger_id' => $providerUser->partnerLedger->id,
            'type'              => 'platform_commission',
            'amount'            => 9000,
        ]);
    }

    public function test_settle_is_idempotent(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        $order = $this->makeOrder($customer, $provider, totalPrice: 90_000, providerIncome: 81_000, paymentMethod: 'tripay');

        $service = app(HomeOrderService::class);
        $service->settle($order->fresh());
        $service->settle($order->fresh()); // panggilan kedua — mis. mitra & provider sama-sama klik selesai

        $this->assertSame(81_000.0, (float) $providerUser->partnerLedger->fresh()->balance, 'kredit tidak boleh terjadi dua kali');
    }

    public function test_settle_pays_mitra_pickup_fee_alongside_provider(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        $mitraUser = User::factory()->create(['role' => 'mitra_motor']);

        // total 90.000 = 81.000 jasa (provider) + 9.000 ongkir (mitra)
        $order = $this->makeOrder($customer, $provider, totalPrice: 90_000, providerIncome: 81_000, paymentMethod: 'tripay', mitraIncome: 9_000, mitraId: $mitraUser->id);

        app(HomeOrderService::class)->settle($order);

        $this->assertSame(81_000.0, (float) $providerUser->partnerLedger->fresh()->balance);
        $this->assertSame(9_000.0, (float) $mitraUser->partnerLedger->fresh()->balance);
    }

    public function test_settle_pays_mitra_even_on_cod(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        $mitraUser = User::factory()->create(['role' => 'mitra_motor']);

        // total 90.000 = 75.000 jasa (provider) + 9.000 ongkir (mitra) + 6.000 komisi platform
        $order = $this->makeOrder($customer, $provider, totalPrice: 90_000, providerIncome: 75_000, paymentMethod: 'cod', mitraIncome: 9_000, mitraId: $mitraUser->id);

        app(HomeOrderService::class)->settle($order);

        // Mitra tetap dikredit penuh di kedua jalur pembayaran (lihat docblock HomeOrderService::settle()).
        $this->assertSame(9_000.0, (float) $mitraUser->partnerLedger->fresh()->balance);
        $this->assertSame(-6_000.0, (float) $providerUser->partnerLedger->fresh()->balance);
    }
}
