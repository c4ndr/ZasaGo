<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::rename('wallet_transactions', 'partner_ledger_entries');

        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->renameColumn('wallet_id', 'partner_ledger_id');
        });

        // Index komposit lama masih bernama sesuai tabel/kolom asli (rename tabel/kolom
        // tidak otomatis me-rename index di SQLite) -- harus di-drop pakai nama lama ini
        // dulu sebelum kolom `type` bisa di-drop.
        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->dropIndex('wallet_transactions_wallet_id_type_index');
        });

        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->dropColumn('type');
        });
        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            // Set baru: ledger ini sekarang khusus mitra/provider/merchant/seller —
            // tidak ada lagi topup/withdraw/order_payment/refund customer.
            $table->enum('type', [
                'order_income',        // pendapatan dari order selesai (wallet/COD disamakan di sini)
                'platform_commission', // komisi platform dipotong dari mitra (COD) — bisa bikin balance minus
                'payout_settled',      // admin sudah transfer manual ke mitra
                'commission_collected',// mitra sudah bayar/lunasi utang komisi ke platform
                'admin_credit',
                'admin_debit',
            ])->after('amount');
        });

        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->index(['partner_ledger_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->dropIndex(['partner_ledger_id', 'type']);
        });
        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->dropColumn('type');
        });
        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->enum('type', [
                'topup', 'withdraw', 'order_payment', 'order_income',
                'commission', 'refund', 'jastip_discount',
            ])->after('amount');
        });

        Schema::table('partner_ledger_entries', function (Blueprint $table) {
            $table->renameColumn('partner_ledger_id', 'wallet_id');
        });

        Schema::rename('partner_ledger_entries', 'wallet_transactions');
    }
};
