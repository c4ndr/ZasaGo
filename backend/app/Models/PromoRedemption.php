<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * 1 baris per pemakaian promo (manual kode maupun auto-apply) --
 * dasar penegakan max_uses_per_user, karena `promos.used_count` cuma hitungan global.
 */
class PromoRedemption extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'promo_id', 'user_id', 'module', 'order_type', 'order_id', 'discount_amount', 'created_at',
    ];

    protected function casts(): array
    {
        return [
            'discount_amount' => 'integer',
            'created_at'      => 'datetime',
        ];
    }

    public function promo()
    {
        return $this->belongsTo(Promo::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
