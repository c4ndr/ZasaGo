<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('pelanggan','mitra_motor','mitra_mobil','admin','merchant','home_provider','seller') NOT NULL DEFAULT 'pelanggan'");
        } else {
            Schema::table('users', fn (Blueprint $t) => $t->dropColumn('role'));
            Schema::table('users', fn (Blueprint $t) => $t->enum('role', ['pelanggan', 'mitra_motor', 'mitra_mobil', 'admin', 'merchant', 'home_provider', 'seller'])->default('pelanggan'));
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('pelanggan','mitra_motor','mitra_mobil','admin','merchant','home_provider') NOT NULL DEFAULT 'pelanggan'");
        } else {
            Schema::table('users', fn (Blueprint $t) => $t->dropColumn('role'));
            Schema::table('users', fn (Blueprint $t) => $t->enum('role', ['pelanggan', 'mitra_motor', 'mitra_mobil', 'admin', 'merchant', 'home_provider'])->default('pelanggan'));
        }
    }
};
