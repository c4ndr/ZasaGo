<?php

namespace App\Services;

use App\Models\RefundRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * Refund manual — dipakai saat order yang SUDAH dibayar via Tripay dibatalkan
 * (uang customer sudah ditangkap gateway, beda dari dulu yang cuma lepas wallet
 * lock). Admin proses transfer bank manual ke customer, tidak otomatis.
 */
class RefundService
{
    public function requestRefund(Model $payable, User $customer, float $amount, string $reason): RefundRequest
    {
        return RefundRequest::create([
            'payable_type' => get_class($payable),
            'payable_id'   => $payable->id,
            'user_id'      => $customer->id,
            'amount'       => $amount,
            'reason'       => $reason,
            'status'       => 'pending',
        ]);
    }

    public function process(RefundRequest $request, User $admin, string $status, ?string $notes = null): void
    {
        if ($request->status !== 'pending') {
            throw new \Exception('Refund ini sudah diproses sebelumnya.');
        }

        $request->update([
            'status'       => $status,
            'processed_by' => $admin->id,
            'processed_at' => now(),
            'notes'        => $notes,
        ]);
    }
}
