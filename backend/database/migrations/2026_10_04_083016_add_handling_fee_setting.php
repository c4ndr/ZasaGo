<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('admin_settings')->updateOrInsert(
            ['key' => 'handling_fee'],
            [
                'value'       => '1000',
                'type'        => 'integer',
                'label'       => 'Biaya Penanganan',
                'description' => 'Biaya penanganan platform, ditambahkan ke rincian pembayaran di semua modul checkout (ZasaShop, ZasaFood, ZasaRide, ZasaHome, ZasaServis, Kirim Barang, Jastip). Set 0 untuk mematikan.',
                'created_at'  => now(),
                'updated_at'  => now(),
            ]
        );
    }

    public function down(): void
    {
        DB::table('admin_settings')->where('key', 'handling_fee')->delete();
    }
};
