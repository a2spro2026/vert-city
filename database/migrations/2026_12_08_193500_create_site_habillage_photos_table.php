<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_habillage_photos', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 32); // chantier | appartement | lot | terrain
            $table->string('title');
            $table->string('subtitle')->nullable();
            $table->string('image_path');
            $table->unsignedInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['kind', 'is_active', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_habillage_photos');
    }
};
