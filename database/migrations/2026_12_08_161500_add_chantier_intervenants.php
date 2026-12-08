<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('chantiers', function (Blueprint $table) {
            if (! Schema::hasColumn('chantiers', 'statut_ouvrage')) {
                $table->string('statut_ouvrage', 20)->nullable()->after('city');
            }
            if (! Schema::hasColumn('chantiers', 'bureau_architecte')) {
                $table->string('bureau_architecte')->nullable()->after('description');
            }
            if (! Schema::hasColumn('chantiers', 'bureau_etude')) {
                $table->string('bureau_etude')->nullable()->after('bureau_architecte');
            }
            if (! Schema::hasColumn('chantiers', 'chef_chantier')) {
                $table->string('chef_chantier')->nullable()->after('bureau_etude');
            }
            if (! Schema::hasColumn('chantiers', 'maitre_ouvrage')) {
                $table->string('maitre_ouvrage')->nullable()->after('chef_chantier');
            }
        });
    }

    public function down(): void
    {
        Schema::table('chantiers', function (Blueprint $table) {
            foreach (['statut_ouvrage', 'bureau_architecte', 'bureau_etude', 'chef_chantier', 'maitre_ouvrage'] as $column) {
                if (Schema::hasColumn('chantiers', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
