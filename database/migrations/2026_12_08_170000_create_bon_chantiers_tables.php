<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bon_chantiers', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->date('bon_date');
            $table->foreignId('chantier_id')->constrained()->cascadeOnDelete();
            $table->string('ville')->nullable();
            $table->string('chef_chantier')->nullable();
            $table->string('responsable')->nullable();
            $table->string('etat_trav')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('bon_chantier_lignes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bon_chantier_id')->constrained('bon_chantiers')->cascadeOnDelete();
            $table->string('designation');
            $table->decimal('quantity', 12, 3)->default(0);
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bon_chantier_lignes');
        Schema::dropIfExists('bon_chantiers');
    }
};
