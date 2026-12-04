<?php

namespace App\Services;

use App\Models\AdminSetting;
use App\Models\PartnerLedger;
use App\Models\PartnerLedgerEntry;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\DB;

/**
 * Ledger akrual mitra/provider/merchant/seller. Tidak ada top up, tidak ada
 * self-withdraw — pembayaran customer ditangani TripayService per order,
 * dan payout ke mitra disettle manual oleh admin (lihat recordPayout()).
 */
class PartnerLedgerService
{
    public function creditIncome(User $partner, float $amount, string $description, ?Model $reference = null, string $serviceModule = 'zasago'): PartnerLedgerEntry
    {
        $entry = $this->write($partner, $amount, 'order_income', $description, $reference, $serviceModule);

        $this->notify($partner, '💰 Pendapatan Masuk', 'Rp ' . number_format($amount, 0, ',', '.') . ' pendapatan masuk.', 'partner_income_credit', $entry);

        return $entry;
    }

    // Komisi platform dari order COD — boleh membuat balance negatif (utang mitra ke platform)
    public function chargeCommission(User $partner, float $amount, string $description, ?Model $reference = null, string $serviceModule = 'zasago'): PartnerLedgerEntry
    {
        $entry = $this->write($partner, -$amount, 'platform_commission', $description, $reference, $serviceModule);

        $this->notify($partner, '📋 Komisi Dibebankan', 'Rp ' . number_format($amount, 0, ',', '.') . ' komisi platform dibebankan.', 'partner_commission_charge', $entry);

        return $entry;
    }

    // Admin sudah transfer manual payout ke mitra — kurangi balance sebesar yang disettle
    public function recordPayout(User $partner, float $amount, string $description, User $admin): PartnerLedgerEntry
    {
        return $this->write($partner, -$amount, 'payout_settled', $description, null, 'admin');
    }

    // Mitra sudah bayar/lunasi utang komisi ke platform (transfer manual) — kembalikan balance ke arah 0
    public function recordCommissionCollected(User $partner, float $amount, string $description, User $admin): PartnerLedgerEntry
    {
        return $this->write($partner, $amount, 'commission_collected', $description, null, 'admin');
    }

    public function adminAdjust(User $partner, float $amount, string $description, User $admin): PartnerLedgerEntry
    {
        return $this->write($partner, $amount, $amount >= 0 ? 'admin_credit' : 'admin_debit', $description, null, 'admin');
    }

    // Blokir mitra terima order baru kalau utang komisi lewat ambang batas
    public function canAcceptOrder(User $partner): bool
    {
        $limit = (float) AdminSetting::valueOf('commission_debt_limit', 10000);
        $balance = (float) ($partner->partnerLedger?->balance ?? 0);

        return $balance >= -$limit;
    }

    public function getSummary(User $partner): array
    {
        $balance = (float) ($partner->partnerLedger?->balance ?? 0);
        $limit = (float) AdminSetting::valueOf('commission_debt_limit', 10000);

        return [
            'balance'    => $balance,
            'debt_limit' => $limit,
            'can_accept' => $balance >= -$limit,
        ];
    }

    public function getEntries(User $partner, int $perPage = 20)
    {
        return PartnerLedgerEntry::whereHas('partnerLedger', fn ($q) => $q->where('user_id', $partner->id))
            ->latest()
            ->paginate($perPage);
    }

    private function write(User $partner, float $delta, string $type, string $description, ?Model $reference, string $serviceModule): PartnerLedgerEntry
    {
        return DB::transaction(function () use ($partner, $delta, $type, $description, $reference, $serviceModule) {
            $ledger = PartnerLedger::lockForUpdate()->firstOrCreate(['user_id' => $partner->id], ['balance' => 0]);

            $before = (float) $ledger->balance;
            $after  = $before + $delta;

            $ledger->update(['balance' => $after]);

            return PartnerLedgerEntry::create([
                'partner_ledger_id' => $ledger->id,
                'service_module'    => $serviceModule,
                'type'              => $type,
                'amount'            => abs($delta),
                'balance_before'    => $before,
                'balance_after'     => $after,
                'description'       => $description,
                'reference_type'    => $reference ? get_class($reference) : null,
                'reference_id'      => $reference?->id,
                'status'            => 'completed',
            ]);
        });
    }

    private function notify(User $partner, string $title, string $body, string $type, PartnerLedgerEntry $entry): void
    {
        try {
            App::make(FcmService::class)->sendToUser($partner, $title, $body, [
                'type'          => $type,
                'balance_after' => (string) $entry->balance_after,
            ]);
        } catch (\Throwable) {}
    }
}
