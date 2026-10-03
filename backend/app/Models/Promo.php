<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Promo extends Model
{
    protected $fillable = [
        'title', 'subtitle', 'description',
        'image_path', 'gradient', 'emoji', 'link_url',
        'sort_order', 'is_active',
        'code', 'discount_type', 'discount_value', 'min_order_amount',
        'max_discount', 'max_uses', 'used_count', 'expires_at', 'applicable_modules',
        'auto_apply', 'audience', 'new_user_window_days', 'max_uses_per_user',
    ];

    protected function casts(): array
    {
        return [
            'is_active'             => 'boolean',
            'sort_order'            => 'integer',
            'discount_value'        => 'integer',
            'min_order_amount'      => 'integer',
            'max_discount'          => 'integer',
            'max_uses'              => 'integer',
            'used_count'            => 'integer',
            'expires_at'            => 'datetime',
            'applicable_modules'    => 'array',
            'auto_apply'            => 'boolean',
            'new_user_window_days'  => 'integer',
            'max_uses_per_user'     => 'integer',
        ];
    }

    /** Voucher kode manual -- user harus ketik `code`. */
    public function isVoucher(): bool
    {
        return !empty($this->code) && $this->discount_type !== null;
    }

    /** Promo auto-apply (tanpa kode) cuma perlu discount_type terisi. */
    public function hasDiscountConfig(): bool
    {
        return $this->discount_type !== null;
    }

    public function calculateDiscount(int $subtotal, int $shippingFee = 0): int
    {
        if (!$this->hasDiscountConfig()) return 0;
        if ($subtotal < $this->min_order_amount) return 0;

        if ($this->discount_type === 'free_shipping') {
            return $this->max_discount ? min($shippingFee, $this->max_discount) : $shippingFee;
        }

        if ($this->discount_type === 'percent') {
            $disc = (int) round($subtotal * $this->discount_value / 100);
            return $this->max_discount ? min($disc, $this->max_discount) : $disc;
        }

        return min((int) $this->discount_value, $subtotal);
    }

    public function isValidForModule(string $module): bool
    {
        if (empty($this->applicable_modules)) return true;
        return in_array($module, $this->applicable_modules);
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    public function isGlobalQuotaExceeded(): bool
    {
        return $this->max_uses !== null && $this->used_count >= $this->max_uses;
    }

    /** Untuk audience='new_user': user harus terdaftar dalam `new_user_window_days` terakhir. */
    public function isEligibleAudience(User $user): bool
    {
        if ($this->audience !== 'new_user') return true;
        if (!$this->new_user_window_days) return true;

        return $user->created_at !== null
            && $user->created_at->greaterThanOrEqualTo(now()->subDays($this->new_user_window_days));
    }
}
