<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Standarisasi payment_method/payment_status di semua 6 tipe order supaya
 * webhook Tripay (PaymentController::tripayCallback) bisa update kolom yang
 * sama di semua tipe tanpa kode khusus per modul. 'wallet' (lama) jadi 'tripay'.
 *
 * Data existing cuma data dev/testing (belum ada user produksi nyata — APK belum
 * pernah didistribusikan), jadi ditandai payment_status='paid' agar tidak nyangkut.
 */
return new class extends Migration
{
    public function up(): void
    {
        // orders, ride_orders, food_orders: enum payment_method sudah ada, cuma ganti 'wallet' -> 'tripay'
        foreach (['orders', 'ride_orders', 'food_orders'] as $table) {
            if (DB::getDriverName() === 'mysql') {
                // MySQL: enum literal lama ('wallet') mesti ditambah dulu baru data direlabel,
                // baru enum dipersempit — karena ada data produksi existing yang perlu dipertahankan maknanya.
                DB::statement("ALTER TABLE {$table} MODIFY payment_method ENUM('wallet','cod','tripay') NOT NULL DEFAULT 'cod'");
                DB::table($table)->where('payment_method', 'wallet')->update(['payment_method' => 'tripay']);
                DB::statement("ALTER TABLE {$table} MODIFY payment_method ENUM('cod','tripay') NOT NULL DEFAULT 'cod'");
            } else {
                // SQLite (tes) — ALTER MODIFY tidak ada & tabel masih kosong saat migration jalan
                // di RefreshDatabase, jadi cukup drop+recreate kolom tanpa perlu doctrine/dbal.
                Schema::table($table, function (Blueprint $t) {
                    $t->dropColumn('payment_method');
                });
                Schema::table($table, function (Blueprint $t) {
                    $t->enum('payment_method', ['cod', 'tripay'])->default('cod');
                });
            }
        }

        // mart_orders: payment_method varchar, tinggal relabel nilainya
        DB::table('mart_orders')->where('payment_method', 'wallet')->update(['payment_method' => 'tripay']);
        Schema::table('mart_orders', function (Blueprint $table) {
            $table->enum('payment_status', ['pending', 'paid', 'refunded'])->default('paid')->after('payment_method');
        });
        DB::table('mart_orders')->update(['payment_status' => 'paid']); // data dev lama, semua anggap sudah lunas

        // home_orders & serv_orders: belum punya kolom pembayaran sama sekali (dulu wallet-only tanpa COD)
        foreach (['home_orders', 'serv_orders'] as $table) {
            Schema::table($table, function (Blueprint $table) {
                $table->enum('payment_method', ['cod', 'tripay'])->default('cod')->after('mitra_id');
                $table->enum('payment_status', ['pending', 'paid', 'refunded'])->default('pending')->after('payment_method');
            });
            DB::table($table)->update(['payment_method' => 'tripay', 'payment_status' => 'paid']);
        }
    }

    public function down(): void
    {
        foreach (['home_orders', 'serv_orders'] as $table) {
            Schema::table($table, function (Blueprint $table) {
                $table->dropColumn(['payment_method', 'payment_status']);
            });
        }

        Schema::table('mart_orders', function (Blueprint $table) {
            $table->dropColumn('payment_status');
        });

        foreach (['orders', 'ride_orders', 'food_orders'] as $table) {
            if (DB::getDriverName() === 'mysql') {
                DB::statement("ALTER TABLE {$table} MODIFY payment_method ENUM('wallet','cod') NOT NULL DEFAULT 'cod'");
            } else {
                Schema::table($table, function (Blueprint $t) {
                    $t->dropColumn('payment_method');
                });
                Schema::table($table, function (Blueprint $t) {
                    $t->enum('payment_method', ['wallet', 'cod'])->default('cod');
                });
            }
        }
    }
};
