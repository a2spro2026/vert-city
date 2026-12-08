<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BonChantier extends Model
{
    protected $fillable = [
        'reference', 'bon_date', 'chantier_id', 'ville', 'chef_chantier',
        'responsable', 'etat_trav', 'user_id',
    ];

    protected function casts(): array
    {
        return [
            'bon_date' => 'date',
        ];
    }

    public function chantier(): BelongsTo
    {
        return $this->belongsTo(Chantier::class);
    }

    public function lignes(): HasMany
    {
        return $this->hasMany(BonChantierLigne::class)->orderBy('position')->orderBy('id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
