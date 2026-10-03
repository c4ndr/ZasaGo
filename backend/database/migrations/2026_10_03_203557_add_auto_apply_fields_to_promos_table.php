<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('promos', function (Blueprint $table) {
            $table->boolean('auto_apply')->default(false)->after('is_active');
            $table->enum('audience', ['all', 'new_user'])->default('all')->after('auto_apply');
            $table->unsignedSmallInteger('new_user_window_days')->nullable()->after('audience');
            $table->unsignedSmallInteger('max_uses_per_user')->nullable()->after('max_uses');
        });

        // enum MySQL perlu MODIFY langsung -- Blueprint::change() butuh doctrine/dbal yang tidak dipakai di proyek ini.
        DB::statement("ALTER TABLE promos MODIFY discount_type ENUM('percent', 'fixed', 'free_shipping') NULL");
    }

    public function down(): void
    {
        DB::statement("ALTER TABLE promos MODIFY discount_type ENUM('percent', 'fixed') NULL");

        Schema::table('promos', function (Blueprint $table) {
            $table->dropColumn(['auto_apply', 'audience', 'new_user_window_days', 'max_uses_per_user']);
        });
    }
};
