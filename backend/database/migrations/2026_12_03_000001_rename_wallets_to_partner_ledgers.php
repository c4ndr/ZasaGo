<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Data lama dikonfirmasi dummy (tidak ada uang riil nyata yang perlu disetel) — aman dikosongkan
        // sebelum sistem saldo tersimpan dihapus total dan diganti ledger pendapatan mitra read-only.
        DB::table('wallet_transactions')->delete(); // child FK dulu, baru induk
        DB::table('wallets')->delete();

        Schema::rename('wallets', 'partner_ledgers');

        Schema::table('partner_ledgers', function ($table) {
            $table->dropColumn('locked_balance'); // tidak perlu hold/release lagi — customer bayar lunas via Tripay
        });
    }

    public function down(): void
    {
        Schema::table('partner_ledgers', function ($table) {
            $table->decimal('locked_balance', 15, 2)->default(0.00);
        });

        Schema::rename('partner_ledgers', 'wallets');
    }
};
