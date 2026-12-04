<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $old = DB::table('admin_settings')->where('key', 'wallet_minimum_mitra')->first();

        if (!DB::table('admin_settings')->where('key', 'commission_debt_limit')->exists()) {
            DB::table('admin_settings')->insert([
                'key'         => 'commission_debt_limit',
                'value'       => $old->value ?? '10000',
                'type'        => 'integer',
                'label'       => 'Batas Utang Komisi Mitra (Rp)',
                'description' => 'Mitra diblokir terima order baru jika utang komisi (dari order COD) melebihi batas ini',
                'created_at'  => now(),
                'updated_at'  => now(),
            ]);
        }

        DB::table('admin_settings')->where('key', 'wallet_minimum_mitra')->delete();
        DB::table('admin_settings')->where('key', 'wallet_enabled')->delete();
    }

    public function down(): void
    {
        DB::table('admin_settings')->where('key', 'commission_debt_limit')->delete();
    }
};
