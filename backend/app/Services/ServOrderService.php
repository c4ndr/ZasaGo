<?php

namespace App\Services;

use App\Models\ServOrder;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ServOrderService
{
    public function __construct(private PartnerLedgerService $partnerLedgerService) {}

    /**
     * Settle pembayaran order ZasaServis secara atomik.
     *
     * Dipanggil dari MitraController DAN ProviderController saat status → completed.
     * Guard `settled_at` memastikan pembayaran hanya terjadi sekali (idempoten).
     *
     * Tidak ada lagi debit customer di sini -- uang customer sudah ditangani di muka,
     * baik oleh Tripay (ditangkap gateway saat checkout) maupun COD (cash tunai
     * langsung ke provider/mitra saat order selesai).
     *
     * Distribusi tergantung payment_method (lihat penjelasan keputusan desain yang
     * sama di HomeOrderService::settle(), logikanya identik):
     *   - tripay: provider_income dan mitra_income dikredit normal via creditIncome().
     *   - cod   : provider berutang platform_commission ke platform (chargeCommission,
     *             boleh membuat saldo ledger negatif/utang). Mitra tetap dikredit
     *             mitra_income penuh seperti biasa -- komisi mitra di skema ini tidak
     *             pernah dipotong dari ongkir/komisi mitra, jadi diperlakukan sama di
     *             kedua jalur pembayaran.
     */
    public function settle(ServOrder $order): void
    {
        DB::transaction(function () use ($order) {
            $locked = ServOrder::lockForUpdate()->findOrFail($order->id);

            // Sudah diselesaikan sebelumnya — skip (idempoten)
            if ($locked->settled_at !== null) return;

            $locked->update(['settled_at' => now()]);

            $providerUser = $locked->provider?->user;

            if ($locked->payment_method === 'cod') {
                // COD: provider pegang cash penuh dari customer. Platform tidak pernah
                // memegang uangnya, jadi provider berutang platform_commission ke platform.
                if ($providerUser && $locked->platform_commission > 0) {
                    $this->partnerLedgerService->chargeCommission(
                        $providerUser,
                        (float) $locked->platform_commission,
                        "Komisi platform ZasaServis #{$locked->order_number} (COD)",
                        $locked,
                        'zasaserv'
                    );
                } elseif (!$providerUser && $locked->platform_commission > 0) {
                    Log::warning("ZasaServis settle (COD): provider user tidak ditemukan untuk order #{$locked->order_number}");
                }
            } else {
                // Tripay: platform sudah pegang uang penuh dari gateway, kredit provider_income.
                if ($locked->provider_income > 0) {
                    if ($providerUser) {
                        $this->partnerLedgerService->creditIncome(
                            $providerUser,
                            (float) $locked->provider_income,
                            "Pendapatan ZasaServis #{$locked->order_number}",
                            $locked,
                            'zasaserv'
                        );
                    } else {
                        Log::warning("ZasaServis settle: provider user tidak ditemukan untuk order #{$locked->order_number}");
                    }
                }
            }

            // Kredit mitra (jika ada mitra_income yang ditetapkan di order) -- sama di
            // kedua jalur pembayaran, lihat penjelasan keputusan desain di docblock.
            if ($locked->mitra_income > 0 && $locked->mitra_id) {
                $mitraUser = User::find($locked->mitra_id);
                if ($mitraUser) {
                    $this->partnerLedgerService->creditIncome(
                        $mitraUser,
                        (float) $locked->mitra_income,
                        "Komisi mitra ZasaServis #{$locked->order_number}",
                        $locked,
                        'zasaserv'
                    );
                } else {
                    Log::warning("ZasaServis settle: mitra user tidak ditemukan untuk order #{$locked->order_number}");
                }
            }
        });
    }
}
