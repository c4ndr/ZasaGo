<?php

namespace App\Services;

use App\Models\HomeOrder;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class HomeOrderService
{
    public function __construct(private PartnerLedgerService $partnerLedgerService) {}

    /**
     * Settle pembayaran order ZasaHome secara atomik.
     *
     * Dipanggil dari MitraController DAN ProviderController saat status → completed.
     * Guard `settled_at` memastikan pembayaran hanya terjadi sekali meski kedua pihak
     * sama-sama klik "selesai" (idempoten).
     *
     * Tidak ada lagi debit customer di sini -- uang customer sudah ditangani di muka,
     * baik oleh Tripay (ditangkap gateway saat checkout) maupun COD (cash tunai
     * langsung ke provider/mitra saat order selesai).
     *
     * Distribusi tergantung payment_method:
     *   - tripay: platform sudah memegang uang penuh dari gateway -> provider_income
     *             dan mitra_income dikredit seperti biasa via creditIncome().
     *   - cod   : provider/mitra menerima cash tunai langsung dari customer, platform
     *             TIDAK PERNAH memegang uangnya. Provider jadi berutang platform_commission
     *             ke platform (chargeCommission, bisa membuat saldo ledger negatif/utang).
     *             Mitra kurir tetap dikredit mitra_income penuh seperti biasa -- ongkir
     *             antar-jemput tidak pernah dipotong komisi platform di skema ini (baik
     *             dulu era wallet maupun sekarang), jadi keputusan desainnya adalah
     *             memperlakukan mitra_income sebagai kredit ledger normal di kedua jalur
     *             pembayaran. Rekonsiliasi siapa yang benar-benar pegang cash ongkir
     *             secara fisik (provider vs mitra, tergantung siapa yang terakhir
     *             berhadapan dengan customer) diserahkan ke proses manual admin
     *             (PartnerLedgerService::adminAdjust / recordPayout) bila perlu koreksi.
     */
    public function settle(HomeOrder $order): void
    {
        DB::transaction(function () use ($order) {
            $locked = HomeOrder::lockForUpdate()->findOrFail($order->id);

            // Sudah diselesaikan sebelumnya — skip (idempoten)
            if ($locked->settled_at !== null) return;

            $locked->update(['settled_at' => now()]);

            $providerUser = $locked->provider?->user;

            if ($locked->payment_method === 'cod') {
                // COD: provider pegang cash penuh dari customer (jasa + ongkir bila ada).
                // Platform tidak pernah memegang uangnya, jadi provider berutang
                // platform_commission ke platform (boleh membuat saldo ledger negatif).
                if ($providerUser && $locked->platform_commission > 0) {
                    $this->partnerLedgerService->chargeCommission(
                        $providerUser,
                        (float) $locked->platform_commission,
                        "Komisi platform ZasaHome #{$locked->order_number} (COD)",
                        $locked,
                        'zasahome'
                    );
                } elseif (!$providerUser && $locked->platform_commission > 0) {
                    Log::warning("ZasaHome settle (COD): provider user tidak ditemukan untuk order #{$locked->order_number}");
                }
            } else {
                // Tripay: platform sudah pegang uang penuh dari gateway, kredit provider_income.
                if ($locked->provider_income > 0) {
                    if ($providerUser) {
                        $this->partnerLedgerService->creditIncome(
                            $providerUser,
                            (float) $locked->provider_income,
                            "Pendapatan ZasaHome #{$locked->order_number}",
                            $locked,
                            'zasahome'
                        );
                    } else {
                        Log::warning("ZasaHome settle: provider user tidak ditemukan untuk order #{$locked->order_number}");
                    }
                }
            }

            // Kredit mitra kurir (hanya untuk order antar_jemput dengan pickup_fee) --
            // sama di kedua jalur pembayaran, lihat penjelasan keputusan desain di docblock.
            if ($locked->mitra_income > 0 && $locked->mitra_id) {
                $mitraUser = User::find($locked->mitra_id);
                if ($mitraUser) {
                    $this->partnerLedgerService->creditIncome(
                        $mitraUser,
                        (float) $locked->mitra_income,
                        "Ongkir ZasaHome #{$locked->order_number}",
                        $locked,
                        'zasahome'
                    );
                } else {
                    Log::warning("ZasaHome settle: mitra user tidak ditemukan untuk order #{$locked->order_number}");
                }
            }
        });
    }
}
