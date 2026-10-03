<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('service_interest_polls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            // String bebas (bukan enum) -- supaya mekanisme ini otomatis berlaku utk
            // modul nonaktif apa pun ke depannya tanpa perlu migration baru.
            $table->string('service_key', 40);
            $table->boolean('interested');
            $table->timestamps();

            $table->unique(['user_id', 'service_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_interest_polls');
    }
};
