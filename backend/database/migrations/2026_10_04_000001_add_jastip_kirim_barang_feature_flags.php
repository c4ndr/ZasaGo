<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $now = now();

        foreach (['feature_jastip', 'feature_kirim_barang'] as $key) {
            DB::table('admin_settings')->updateOrInsert(
                ['key' => $key],
                [
                    'value'      => '1',
                    'type'       => 'boolean',
                    'label'      => $key === 'feature_jastip' ? 'Modul Jastip Aktif' : 'Modul Kirim Barang Aktif',
                    'description' => $key === 'feature_jastip'
                        ? 'Aktifkan/nonaktifkan fitur Jastip (titip beli barang) secara independen dari ZasaGo.'
                        : 'Aktifkan/nonaktifkan fitur Kirim Barang (pengiriman reguler) secara independen dari ZasaGo.',
                    'created_at' => $now,
                    'updated_at' => $now,
                ]
            );
        }
    }

    public function down(): void
    {
        DB::table('admin_settings')->whereIn('key', ['feature_jastip', 'feature_kirim_barang'])->delete();
    }
};
