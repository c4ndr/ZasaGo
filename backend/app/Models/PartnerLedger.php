<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Ledger akrual mitra/provider/merchant/seller — pendapatan & utang komisi.
 * TIDAK PERNAH dibuat untuk customer, tidak ada top up, tidak ada self-withdraw.
 * `balance` boleh negatif (utang komisi COD ke platform, lihat PartnerLedgerService::chargeCommission()).
 */
class PartnerLedger extends Model
{
    protected $fillable = ['user_id', 'balance'];

    protected function casts(): array
    {
        return [
            'balance' => 'decimal:2',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function entries()
    {
        return $this->hasMany(PartnerLedgerEntry::class);
    }
}
