<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('merchant_ref')->unique();
            $table->nullableMorphs('payable'); // Order, RideOrder, FoodOrder, MartOrder, HomeOrder, ServOrder
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->decimal('amount', 15, 2);
            $table->string('method'); // kode channel Tripay: BRIVA, QRIS, OVO, dll
            $table->enum('status', ['unpaid', 'paid', 'expired', 'failed', 'refunded'])->default('unpaid');
            $table->string('reference')->nullable(); // reference dari Tripay
            $table->string('pay_code')->nullable();
            $table->string('pay_url')->nullable();
            $table->string('qr_url')->nullable();
            $table->string('checkout_url')->nullable();
            $table->json('instructions')->nullable();
            $table->timestamp('expired_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->json('raw_callback')->nullable();
            $table->timestamps();

            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_transactions');
    }
};
