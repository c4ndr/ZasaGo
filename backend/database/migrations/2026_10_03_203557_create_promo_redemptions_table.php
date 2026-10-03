<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('promo_redemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('promo_id')->constrained('promos')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('module', 30);
            // Polymorphic ringan ke order per modul (orders/ride_orders/food_orders/mart_orders/home_orders/serv_orders) --
            // tidak dibuat foreign key karena tabelnya beda-beda per modul.
            $table->string('order_type', 30);
            $table->unsignedBigInteger('order_id');
            $table->unsignedInteger('discount_amount');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['promo_id', 'user_id']);
            $table->index(['order_type', 'order_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promo_redemptions');
    }
};
