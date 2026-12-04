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
            DB::statement("ALTER TABLE serv_providers MODIFY COLUMN category ENUM(
                'ac','elektronik','listrik','air','bangunan','jahit','cctv','lainnya'
            ) NOT NULL");
        } else {
            Schema::table('serv_providers', fn (Blueprint $t) => $t->dropColumn('category'));
            Schema::table('serv_providers', fn (Blueprint $t) => $t->enum('category', ['ac', 'elektronik', 'listrik', 'air', 'bangunan', 'jahit', 'cctv', 'lainnya']));
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE serv_providers MODIFY COLUMN category ENUM(
                'ac','elektronik','listrik','air','bangunan','jahit','lainnya'
            ) NOT NULL");
        } else {
            Schema::table('serv_providers', fn (Blueprint $t) => $t->dropColumn('category'));
            Schema::table('serv_providers', fn (Blueprint $t) => $t->enum('category', ['ac', 'elektronik', 'listrik', 'air', 'bangunan', 'jahit', 'lainnya']));
        }
    }
};
