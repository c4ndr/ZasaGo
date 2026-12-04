<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE home_orders MODIFY COLUMN pickup_type ENUM('antar_jemput','mandiri','on_site') NOT NULL DEFAULT 'mandiri'");
        } else {
            Schema::table('home_orders', fn (Blueprint $t) => $t->dropColumn('pickup_type'));
            Schema::table('home_orders', fn (Blueprint $t) => $t->enum('pickup_type', ['antar_jemput', 'mandiri', 'on_site'])->default('mandiri'));
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE home_orders MODIFY COLUMN pickup_type ENUM('antar_jemput','mandiri') NOT NULL DEFAULT 'mandiri'");
        } else {
            Schema::table('home_orders', fn (Blueprint $t) => $t->dropColumn('pickup_type'));
            Schema::table('home_orders', fn (Blueprint $t) => $t->enum('pickup_type', ['antar_jemput', 'mandiri'])->default('mandiri'));
        }
    }
};
