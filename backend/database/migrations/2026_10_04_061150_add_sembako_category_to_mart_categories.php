<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('mart_categories')->updateOrInsert(
            ['slug' => 'sembako'],
            [
                'name'       => 'Sembako',
                'icon'       => '🧺',
                'sort_order' => 0,
                'is_active'  => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );
    }

    public function down(): void
    {
        DB::table('mart_categories')->where('slug', 'sembako')->delete();
    }
};
