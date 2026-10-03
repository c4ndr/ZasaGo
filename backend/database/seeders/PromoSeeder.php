<?php

namespace Database\Seeders;

use App\Models\Promo;
use Illuminate\Database\Seeder;

class PromoSeeder extends Seeder
{
    /**
     * Contoh promo auto-apply (tanpa kode) -- lihat PromoService::findAutoApply().
     * Admin belum punya UI untuk mengelola field auto_apply/audience/dkk, jadi
     * sementara diisi lewat seeder ini sampai langkah 5 (admin UI) dikerjakan.
     */
    public function run(): void
    {
        Promo::updateOrCreate(
            ['title' => 'Gratis Ongkir Pengguna Baru'],
            [
                'subtitle'              => '3x gratis ongkir untuk member baru',
                'description'           => 'Otomatis terpasang saat checkout (tanpa kode) untuk pengguna yang baru daftar dalam 30 hari terakhir, maksimal 3x pemakaian.',
                'emoji'                 => '🎉',
                'is_active'             => true,
                'sort_order'            => 0,
                'auto_apply'            => true,
                'audience'              => 'new_user',
                'new_user_window_days'  => 30,
                'discount_type'         => 'free_shipping',
                'discount_value'        => 0,
                'min_order_amount'      => 0,
                'max_discount'          => 15000,
                'max_uses'              => null,
                'max_uses_per_user'     => 3,
                'applicable_modules'    => null,
                'expires_at'            => null,
            ]
        );
    }
}
