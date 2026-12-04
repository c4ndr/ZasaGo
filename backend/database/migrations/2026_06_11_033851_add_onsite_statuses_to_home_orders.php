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
            DB::statement("ALTER TABLE home_orders MODIFY COLUMN status ENUM(
                'pending','confirmed','picked_up','processing','ready','delivering',
                'traveling','in_progress',
                'completed','cancelled'
            ) NOT NULL DEFAULT 'pending'");
        } else {
            Schema::table('home_orders', fn (Blueprint $t) => $t->dropColumn('status'));
            Schema::table('home_orders', fn (Blueprint $t) => $t->enum('status', [
                'pending', 'confirmed', 'picked_up', 'processing', 'ready', 'delivering',
                'traveling', 'in_progress', 'completed', 'cancelled',
            ])->default('pending'));
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE home_orders MODIFY COLUMN status ENUM(
                'pending','confirmed','picked_up','processing','ready','delivering',
                'completed','cancelled'
            ) NOT NULL DEFAULT 'pending'");
        } else {
            Schema::table('home_orders', fn (Blueprint $t) => $t->dropColumn('status'));
            Schema::table('home_orders', fn (Blueprint $t) => $t->enum('status', [
                'pending', 'confirmed', 'picked_up', 'processing', 'ready', 'delivering',
                'completed', 'cancelled',
            ])->default('pending'));
        }
    }
};
