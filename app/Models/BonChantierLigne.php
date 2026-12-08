<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BonChantierLigne extends Model
{
    protected $fillable = [
        'bon_chantier_id', 'designation', 'quantity', 'unit', 'position',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:3',
        ];
    }

    public function bon(): BelongsTo
    {
        return $this->belongsTo(BonChantier::class, 'bon_chantier_id');
    }
}
