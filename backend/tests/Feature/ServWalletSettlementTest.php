<?php

namespace Tests\Feature;

use App\Models\ServOrder;
use App\Models\ServProvider;
use App\Models\User;
use App\Services\ServOrderService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ServWalletSettlementTest extends TestCase
{
    use RefreshDatabase;

    private function makeProvider(): array
    {
        $user = User::factory()->create(['role' => 'serv_provider']);
        $provider = ServProvider::create([
            'user_id'  => $user->id,
            'name'     => 'AC Service Test',
            'slug'     => 'ac-service-test-' . Str::random(6),
            'category' => 'ac',
            'status'   => 'active',
        ]);
        return [$user, $provider];
    }

    private function makeOrder(User $customer, ServProvider $provider, int $totalPrice, int $providerIncome, string $paymentMethod = 'tripay', int $mitraIncome = 0, ?int $mitraId = null): ServOrder
    {
        return ServOrder::create([
            'order_number'        => ServOrder::generateNumber(),
            'customer_id'         => $customer->id,
            'provider_id'         => $provider->id,
            'status'              => 'pending',
            'address'             => 'Jl. Pelanggan',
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
        $order = $this->makeOrder($customer, $provider, totalPrice: 150_000, providerIncome: 135_000, paymentMethod: 'tripay');

        app(ServOrderService::class)->settle($order);

        $order->refresh();
        $this->assertSame(135_000.0, (float) $providerUser->partnerLedger->fresh()->balance);
        $this->assertNotNull($order->settled_at);
    }

    public function test_settle_charges_commission_debt_to_provider_when_cod(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        $order = $this->makeOrder($customer, $provider, totalPrice: 150_000, providerIncome: 135_000, paymentMethod: 'cod');

        app(ServOrderService::class)->settle($order);

        $order->refresh();
        $this->assertSame(-15_000.0, (float) $providerUser->partnerLedger->fresh()->balance, 'Provider berutang komisi 15.000 ke platform (COD)');
        $this->assertNotNull($order->settled_at);
    }

    public function test_settle_is_idempotent(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        $order = $this->makeOrder($customer, $provider, totalPrice: 150_000, providerIncome: 135_000, paymentMethod: 'tripay');

        $service = app(ServOrderService::class);
        $service->settle($order->fresh());
        $service->settle($order->fresh());

        $this->assertSame(135_000.0, (float) $providerUser->partnerLedger->fresh()->balance);
    }

    public function test_settle_pays_mitra_alongside_provider(): void
    {
        $customer = User::factory()->create(['role' => 'pelanggan']);
        [$providerUser, $provider] = $this->makeProvider();
        $mitraUser = User::factory()->create(['role' => 'mitra_motor']);

        $order = $this->makeOrder($customer, $provider, totalPrice: 150_000, providerIncome: 120_000, paymentMethod: 'tripay', mitraIncome: 15_000, mitraId: $mitraUser->id);

        app(ServOrderService::class)->settle($order);

        $this->assertSame(120_000.0, (float) $providerUser->partnerLedger->fresh()->balance);
        $this->assertSame(15_000.0, (float) $mitraUser->partnerLedger->fresh()->balance);
    }
}
