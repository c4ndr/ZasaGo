<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Kolom ini di-drop+recreate total di migration 2026_12_03_000002 -- no-op di SQLite (tes).
        if (DB::getDriverName() !== 'mysql') return;
        DB::statement("ALTER TABLE wallet_transactions MODIFY COLUMN `type` ENUM(
            'topup',
            'withdraw',
            'order_payment',
            'order_income',
            'commission',
            'platform_commission',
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
            'jastip_discount',
            'mart_payment',
            'mart_refund'
        ) NOT NULL");
    }
};
