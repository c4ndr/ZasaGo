<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Transaksi pembayaran per-order via Tripay — menggantikan TopUpRequest/VirtualAccount/
 * QrisTransaction lama. Customer bayar langsung ke order ini, tidak ada saldo tersimpan.
 */
class PaymentTransaction extends Model
{
    protected $fillable = [
        'merchant_ref', 'payable_type', 'payable_id', 'user_id', 'amount', 'method',
        'status', 'reference', 'pay_code', 'pay_url', 'qr_url', 'checkout_url',
        'instructions', 'expired_at', 'paid_at', 'raw_callback',
    ];

    protected function casts(): array
    {
        return [
            'amount'       => 'decimal:2',
            'instructions' => 'array',
            'raw_callback' => 'array',
            'expired_at'   => 'datetime',
            'paid_at'      => 'datetime',
        ];
    }

    public function payable()
    {
        return $this->morphTo();
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
