<?php

namespace App\Services;

use App\Models\Promo;
use App\Models\PromoRedemption;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class PromoService
{
    /**
     * Validate promo code for given module and order amount.
     * Returns ['promo' => Promo, 'discount' => int] on success.
     * Throws \Exception on failure.
     *
     * Validasi ini dilakukan di luar transaksi order (untuk early-return yang cepat).
     * Increment used_count yang sesungguhnya harus dilakukan via use() di dalam transaksi order.
     */
    public function validate(User $user, string $code, string $module, int $subtotal, int $shippingFee = 0): array
    {
        $promo = Promo::where('code', strtoupper($code))
            ->where('is_active', true)
            ->first();

        if (!$promo || !$promo->isVoucher()) {
            throw new \Exception('Kode promo tidak ditemukan.');
        }
        if ($promo->isExpired()) {
            throw new \Exception('Kode promo sudah kedaluwarsa.');
        }
        if ($promo->isGlobalQuotaExceeded()) {
            throw new \Exception('Kode promo sudah habis digunakan.');
        }
        if (!$promo->isValidForModule($module)) {
            throw new \Exception('Kode promo tidak berlaku untuk layanan ini.');
        }
        if (!$promo->isEligibleAudience($user)) {
            throw new \Exception('Kode promo ini khusus untuk pengguna baru.');
        }
        if ($promo->max_uses_per_user !== null) {
            $usedByUser = PromoRedemption::where('promo_id', $promo->id)
                ->where('user_id', $user->id)
                ->count();
            if ($usedByUser >= $promo->max_uses_per_user) {
                throw new \Exception('Anda sudah mencapai batas pemakaian kode promo ini.');
            }
        }

        $discount = $promo->calculateDiscount($subtotal, $shippingFee);
        if ($discount === 0 && $promo->min_order_amount > 0) {
            throw new \Exception(
                'Minimum order Rp ' . number_format($promo->min_order_amount, 0, ',', '.') . ' untuk promo ini.'
            );
        }

        return ['promo' => $promo, 'discount' => $discount];
    }

    /**
     * Cari promo auto-apply (tanpa kode) yang paling cocok untuk user+modul+order ini.
     * Dipanggil sebagai fallback hanya kalau user TIDAK mengisi kode promo manual --
     * kode manual selalu menang kalau diisi.
     *
     * Return null kalau tidak ada yang cocok (bukan exception, karena ini silent fallback).
     */
    public function findAutoApply(User $user, string $module, int $subtotal, int $shippingFee = 0): ?array
    {
        $candidates = Promo::where('auto_apply', true)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        foreach ($candidates as $promo) {
            if (!$promo->hasDiscountConfig()) continue;
            if ($promo->isExpired()) continue;
            if ($promo->isGlobalQuotaExceeded()) continue;
            if (!$promo->isValidForModule($module)) continue;
            if (!$promo->isEligibleAudience($user)) continue;

            if ($promo->max_uses_per_user !== null) {
                $usedByUser = PromoRedemption::where('promo_id', $promo->id)
                    ->where('user_id', $user->id)
                    ->count();
                if ($usedByUser >= $promo->max_uses_per_user) continue;
            }

            $discount = $promo->calculateDiscount($subtotal, $shippingFee);
            if ($discount <= 0) continue;

            return ['promo' => $promo, 'discount' => $discount];
        }

        return null;
    }

    /**
     * Tandai promo terpakai: increment used_count global (atomic, lockForUpdate,
     * re-check max_uses setelah lock) + catat 1 baris promo_redemptions untuk
     * penegakan max_uses_per_user. Dipanggil setelah order berhasil dibuat
     * (di luar transaksi order itu sendiri, membuat transaksi sendiri di sini).
     */
    public function use(Promo $promo, User $user, string $module, Model $order, int $discountAmount): void
    {
        DB::transaction(function () use ($promo, $user, $module, $order, $discountAmount) {
            $locked = Promo::lockForUpdate()->findOrFail($promo->id);

            if ($locked->max_uses !== null && $locked->used_count >= $locked->max_uses) {
                throw new \Exception('Kode promo sudah habis digunakan.');
            }

            $locked->increment('used_count');

            PromoRedemption::create([
                'promo_id'        => $promo->id,
                'user_id'         => $user->id,
                'module'          => $module,
                'order_type'      => $order->getTable(),
                'order_id'        => $order->id,
                'discount_amount' => $discountAmount,
            ]);
        });
    }
}
