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
            DB::statement("ALTER TABLE users MODIFY COLUMN status ENUM('active','suspended','banned','pending_review') NOT NULL DEFAULT 'active'");
        } else {
            Schema::table('users', fn (Blueprint $t) => $t->dropColumn('status'));
            Schema::table('users', fn (Blueprint $t) => $t->enum('status', ['active', 'suspended', 'banned', 'pending_review'])->default('active'));
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE users MODIFY COLUMN status ENUM('active','suspended','banned') NOT NULL DEFAULT 'active'");
        } else {
            Schema::table('users', fn (Blueprint $t) => $t->dropColumn('status'));
            Schema::table('users', fn (Blueprint $t) => $t->enum('status', ['active', 'suspended', 'banned'])->default('active'));
        }
    }
};
