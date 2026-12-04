<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Tambah mart_payment dan mart_refund ke ENUM type. Kolom ini di-drop+recreate
        // total di migration 2026_12_03_000002 (wallet dihapus, ganti partner_ledger_entries)
        // -- di SQLite (tes) tabelnya kosong lalu direname juga nanti, jadi no-op di sini.
        if (DB::getDriverName() !== 'mysql') return;
        DB::statement("ALTER TABLE wallet_transactions MODIFY COLUMN `type` ENUM(
            'topup',
            'withdraw',
            'order_payment',
            'order_income',
            'commission',
            'refund',
            'jastip_discount',
            'mart_payment',
            'mart_refund'
        ) NOT NULL");
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') return;
        DB::statement("ALTER TABLE wallet_transactions MODIFY COLUMN `type` ENUM(
            'topup',
            'withdraw',
            'order_payment',
            'order_income',
            'commission',
            'refund',
            'jastip_discount'
        ) NOT NULL");
    }
};
