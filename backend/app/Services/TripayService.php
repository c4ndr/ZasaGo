<?php

namespace App\Services;

use App\Models\PaymentTransaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Integrasi Tripay — pembayaran langsung per-order (VA/QRIS/e-wallet/retail),
 * menggantikan sistem top up/saldo internal. Signature pakai formula resmi Tripay
 * (lihat juga implementasi serupa di proyek QweenBill untuk referensi pola).
 *
 * Server ini jalan fisik (bukan serverless), jadi tidak perlu proxy IP statis
 * seperti yang dibutuhkan integrasi Tripay di QweenBill (Firebase Cloud Functions).
 */
class TripayService
{
    private string $merchantCode;
    private string $apiKey;
    private string $privateKey;
    private string $baseUrl;

    public function __construct()
    {
        $this->merchantCode = config('services.tripay.merchant_code', '');
        $this->apiKey       = config('services.tripay.api_key', '');
        $this->privateKey   = config('services.tripay.private_key', '');
        $this->baseUrl      = config('services.tripay.is_production', false)
            ? 'https://tripay.co.id/api'
            : 'https://tripay.co.id/api-sandbox';
    }

    public function isConfigured(): bool
    {
        return !empty($this->merchantCode) && !empty($this->apiKey) && !empty($this->privateKey);
    }

    // Daftar channel aktif (VA/QRIS/e-wallet/retail) dari dashboard merchant Tripay
    public function getChannels(): array
    {
        $response = Http::withToken($this->apiKey)
            ->timeout(15)
            ->get($this->baseUrl . '/merchant/payment-channel');

        if (!$response->successful()) {
            Log::warning('Tripay getChannels gagal', ['status' => $response->status(), 'body' => $response->body()]);
            return [];
        }

        return $response->json('data') ?? [];
    }

    public function createTransaction(
        User $customer,
        string $merchantRef,
        int $amount,
        string $method,
        array $orderItems,
        string $callbackUrl,
        int $expiredMinutes = 1440,
    ): array {
        $signature = hash_hmac('sha256', $this->merchantCode . $merchantRef . $amount, $this->privateKey);

        $body = [
            'method'          => $method,
            'merchant_ref'    => $merchantRef,
            'amount'          => $amount,
            'customer_name'   => $customer->name,
            'customer_email'  => $customer->email,
            'customer_phone'  => $customer->phone ?? '081234567890',
            'order_items'     => $orderItems,
            'callback_url'    => $callbackUrl,
            'expired_time'    => now()->addMinutes($expiredMinutes)->timestamp,
            'signature'       => $signature,
        ];

        $response = Http::withToken($this->apiKey)
            ->timeout(15)
            ->asForm()
            ->post($this->baseUrl . '/transaction/create', $body);

        $result = $response->json() ?? [];

        if (!$response->successful() || !($result['success'] ?? false)) {
            Log::error('Tripay createTransaction gagal', ['merchant_ref' => $merchantRef, 'body' => $result]);
            throw new \Exception($result['message'] ?? 'Gagal membuat transaksi Tripay.');
        }

        return $result['data'];
    }

    /**
     * Satu pintu masuk yang dipakai SEMUA modul order (ZasaGo/Ride/Food/Mart/Home/Serv)
     * untuk membuat transaksi Tripay atas sebuah order & mencatatnya sebagai PaymentTransaction.
     */
    public function createForPayable(Model $payable, User $customer, int $amount, string $method, array $orderItems): PaymentTransaction
    {
        $merchantRef = strtoupper(class_basename($payable)) . $payable->id . '-' . Str::upper(Str::random(6));

        $callbackUrl = rtrim(config('app.url'), '/') . '/api/payment/tripay/callback';

        $data = $this->createTransaction($customer, $merchantRef, $amount, $method, $orderItems, $callbackUrl);

        return PaymentTransaction::create([
            'merchant_ref' => $merchantRef,
            'payable_type' => get_class($payable),
            'payable_id'   => $payable->id,
            'user_id'      => $customer->id,
            'amount'       => $amount,
            'method'       => $method,
            'status'       => 'unpaid',
            'reference'    => $data['reference'] ?? null,
            'pay_code'     => $data['pay_code'] ?? null,
            'pay_url'      => $data['pay_url'] ?? null,
            'qr_url'       => $data['qr_url'] ?? null,
            'checkout_url' => $data['checkout_url'] ?? null,
            'instructions' => $data['instructions'] ?? null,
            'expired_at'   => isset($data['expired_time']) ? now()->setTimestamp($data['expired_time']) : null,
        ]);
    }

    // Verifikasi signature callback Tripay — header X-Callback-Signature
    public function verifyCallback(string $rawBody, ?string $signatureHeader): bool
    {
        if (empty($signatureHeader)) return false;

        $expected = hash_hmac('sha256', $rawBody, $this->privateKey);

        return hash_equals($expected, $signatureHeader);
    }
}
