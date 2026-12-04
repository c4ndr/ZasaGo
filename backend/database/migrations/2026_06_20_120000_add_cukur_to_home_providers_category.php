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
            DB::statement("ALTER TABLE home_providers MODIFY COLUMN category ENUM('laundry','pijat','cleaning','tukang','cukur','lainnya') NOT NULL DEFAULT 'laundry'");
        } else {
            Schema::table('home_providers', fn (Blueprint $t) => $t->dropColumn('category'));
            Schema::table('home_providers', fn (Blueprint $t) => $t->enum('category', ['laundry', 'pijat', 'cleaning', 'tukang', 'cukur', 'lainnya'])->default('laundry'));
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE home_providers MODIFY COLUMN category ENUM('laundry','pijat','cleaning','tukang','lainnya') NOT NULL DEFAULT 'laundry'");
        } else {
            Schema::table('home_providers', fn (Blueprint $t) => $t->dropColumn('category'));
            Schema::table('home_providers', fn (Blueprint $t) => $t->enum('category', ['laundry', 'pijat', 'cleaning', 'tukang', 'lainnya'])->default('laundry'));
        }
    }
};
