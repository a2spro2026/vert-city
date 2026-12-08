<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BonCommandeLigne extends Model
{
    protected $table = 'bon_commande_lignes';

    protected $fillable = [
        'bon_commande_id', 'article_ref', 'designation', 'quantity', 'unit_price', 'position',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:3',
            'unit_price' => 'decimal:2',
        ];
    }

    public function bonCommande(): BelongsTo
    {
        return $this->belongsTo(BonCommande::class);
    }
}
