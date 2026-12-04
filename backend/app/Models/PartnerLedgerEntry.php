<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PartnerLedgerEntry extends Model
{
    protected $fillable = [
        'partner_ledger_id', 'service_module', 'type', 'amount', 'balance_before', 'balance_after',
        'description', 'reference_type', 'reference_id', 'status',
    ];

    protected function casts(): array
    {
        return [
            'amount'         => 'decimal:2',
            'balance_before' => 'decimal:2',
            'balance_after'  => 'decimal:2',
        ];
    }

    public function partnerLedger()
    {
        return $this->belongsTo(PartnerLedger::class);
    }

    public function reference()
    {
        return $this->morphTo();
    }
}
