<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BonCommande extends Model
{
    protected $table = 'bon_commandes';

    protected $fillable = [
        'code', 'reference', 'bon_date', 'supplier_id', 'chantier_id',
        'purchase_order_id', 'user_id',
    ];

    protected function casts(): array
    {
        return [
            'bon_date' => 'date',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function chantier(): BelongsTo
    {
        return $this->belongsTo(Chantier::class);
    }

    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class);
    }

    public function lignes(): HasMany
    {
        return $this->hasMany(BonCommandeLigne::class)->orderBy('position')->orderBy('id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
