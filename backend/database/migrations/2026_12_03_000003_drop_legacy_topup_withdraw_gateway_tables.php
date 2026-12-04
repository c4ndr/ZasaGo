<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Urutan drop memperhatikan FK: virtual_accounts & qris_transactions mereferensi top_up_requests.
        // Semua datanya dikonfirmasi dummy — sistem top up/withdraw/gateway top-up ini digantikan
        // total oleh pembayaran langsung per-order via Tripay (lihat payment_transactions).
        Schema::dropIfExists('virtual_accounts');
        Schema::dropIfExists('qris_transactions');
        Schema::dropIfExists('top_up_requests');
        Schema::dropIfExists('withdraw_requests');
        Schema::dropIfExists('bank_accounts');
    }

    public function down(): void
    {
        // Tabel-tabel ini sengaja tidak direstore — fitur top up/withdraw manual sudah digantikan Tripay.
    }
};
