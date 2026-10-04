<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['orders', 'ride_orders', 'food_orders', 'mart_orders', 'home_orders', 'serv_orders'] as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->unsignedInteger('handling_fee')->default(0)->after('discount_amount');
            });
        }
    }

    public function down(): void
    {
        foreach (['orders', 'ride_orders', 'food_orders', 'mart_orders', 'home_orders', 'serv_orders'] as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->dropColumn('handling_fee');
            });
        }
    }
};
