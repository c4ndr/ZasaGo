<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PaymentTransaction;
use App\Services\TripayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Webhook Tripay — satu titik untuk SEMUA modul (ZasaGo/Ride/Food/Mart/Home/Serv).
 * Begitu pembayaran dikonfirmasi, hanya `payment_status` order terkait yang di-set
 * jadi 'paid'; distribusi pendapatan mitra/provider tetap terjadi saat order SELESAI
 * (tidak berubah dari pola sebelumnya), bukan saat webhook ini.
 */
class PaymentController extends Controller
{
    public function __construct(private TripayService $tripayService) {}

    // Daftar channel aktif (VA/QRIS/e-wallet/retail) buat picker di checkout — dipakai semua modul
    public function channels(): JsonResponse
    {
        return response()->json(['data' => $this->tripayService->getChannels()]);
    }

    // Status transaksi by merchant_ref — dipakai halaman checkout buat polling tanpa perlu
    // tahu endpoint detail order per modul (satu titik generik untuk semua 6 tipe order).
    public function status(Request $request, string $merchantRef): JsonResponse
    {
        $transaction = PaymentTransaction::where('merchant_ref', $merchantRef)->first();
        abort_if(!$transaction || $transaction->user_id !== $request->user()->id, 404);

        return response()->json([
            'status'  => $transaction->status,
            'paid_at' => $transaction->paid_at,
        ]);
    }

    public function tripayCallback(Request $request): JsonResponse
    {
        $rawBody   = $request->getContent();
        $signature = $request->header('X-Callback-Signature');

        if (!$this->tripayService->verifyCallback($rawBody, $signature)) {
            Log::warning('Tripay callback: signature tidak valid');
            return response()->json(['success' => false], 400);
        }

        $payload = $request->all();
        $merchantRef = $payload['merchant_ref'] ?? null;
        $status      = $payload['status'] ?? null;

        $transaction = PaymentTransaction::where('merchant_ref', $merchantRef)->first();
        if (!$transaction) {
            Log::warning('Tripay callback: merchant_ref tidak ditemukan', ['merchant_ref' => $merchantRef]);
            return response()->json(['success' => true]); // ack agar Tripay tidak retry terus
        }

        // Idempoten — kalau sudah paid sebelumnya, jangan proses ulang
        if ($transaction->status === 'paid') {
            return response()->json(['success' => true]);
        }

        $transaction->update(['raw_callback' => $payload]);

        if ($status === 'PAID') {
            $transaction->update(['status' => 'paid', 'paid_at' => now()]);

            $payable = $transaction->payable;
            if ($payable && $payable->payment_status !== 'paid') {
                $payable->update(['payment_status' => 'paid']);
            }
        } elseif (in_array($status, ['EXPIRED', 'FAILED'])) {
            $transaction->update(['status' => strtolower($status)]);
        }

        return response()->json(['success' => true]);
    }
}
