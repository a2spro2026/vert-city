<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ouvriers', function (Blueprint $table) {
            $table->unsignedInteger('jours')->nullable()->after('remuneration');
            $table->decimal('remuneration_total', 14, 2)->default(0)->after('jours');
        });
    }

    public function down(): void
    {
        Schema::table('ouvriers', function (Blueprint $table) {
            $table->dropColumn(['jours', 'remuneration_total']);
        });
    }
};
