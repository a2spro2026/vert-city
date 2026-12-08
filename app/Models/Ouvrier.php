<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Ouvrier extends Model
{
    protected $table = 'ouvriers';

    protected $fillable = [
        'reference',
        'entry_date',
        'full_name',
        'tache',
        'statut',
        'remuneration',
        'jours',
        'remuneration_total',
        'start_date',
        'end_date',
        'chantier_id',
        'suspended',
        'user_id',
    ];

    protected function casts(): array
    {
        return [
            'entry_date' => 'date',
            'start_date' => 'date',
            'end_date' => 'date',
            'remuneration' => 'decimal:2',
            'jours' => 'integer',
            'remuneration_total' => 'decimal:2',
            'suspended' => 'boolean',
        ];
    }

    public function chantier(): BelongsTo
    {
        return $this->belongsTo(Chantier::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
