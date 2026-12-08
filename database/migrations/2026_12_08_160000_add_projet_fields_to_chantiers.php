<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('chantiers', function (Blueprint $table) {
            if (! Schema::hasColumn('chantiers', 'entry_date')) {
                $table->date('entry_date')->nullable()->after('city');
            }
            if (! Schema::hasColumn('chantiers', 'delai_travaux')) {
                $table->string('delai_travaux', 120)->nullable()->after('budget');
            }
            if (! Schema::hasColumn('chantiers', 'document_path')) {
                $table->string('document_path')->nullable()->after('description');
            }
            if (! Schema::hasColumn('chantiers', 'document_name')) {
                $table->string('document_name')->nullable()->after('document_path');
            }
        });

        $column = collect(Schema::getColumns('chantiers'))->firstWhere('name', 'client_id');
        if ($column && empty($column['nullable'])) {
            Schema::table('chantiers', function (Blueprint $table) {
                $table->dropForeign(['client_id']);
            });
            Schema::table('chantiers', function (Blueprint $table) {
                $table->unsignedBigInteger('client_id')->nullable()->change();
                $table->foreign('client_id')->references('id')->on('clients')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        Schema::table('chantiers', function (Blueprint $table) {
            foreach (['entry_date', 'delai_travaux', 'document_name', 'document_path'] as $column) {
                if (Schema::hasColumn('chantiers', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
