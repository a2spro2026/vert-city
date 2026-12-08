<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Prospect extends Model
{
    public const TYPES = [
        'fournisseur' => 'Fournisseur',
        'visiteur' => 'Visiteur',
        // Anciennes valeurs (affichage historique)
        'rev' => 'Acquéreur particulier',
        'entr' => 'Investisseur',
        'promo' => 'Promoteur / partenaire',
        'clt_div' => 'Autre projet',
    ];

    public const TYPE_SHORT = [
        'fournisseur' => 'Fournisseur',
        'visiteur' => 'Visiteur',
        'rev' => 'Particulier',
        'entr' => 'Investisseur',
        'promo' => 'Promoteur',
        'clt_div' => 'Autre',
    ];

    /** Ancien champ « fonction » (optionnel, conservé pour l’historique). */
    public const ROLES = [
        'fournisseur' => 'Fournisseur',
        'visiteur' => 'Visiteur',
        'gerant' => 'Gérant',
        'direction' => 'Direction',
        'assistant' => 'Assistant(e)',
        'comptable' => 'Comptable',
        'achats' => 'Responsable commercial',
        'chantier' => 'Chef de chantier',
        'particulier' => 'Particulier',
        'autre' => 'Autre',
    ];

    public const STATUS_PENDING = 'en_attente';

    public const STATUS_REFUSED = 'refuse';

    public const STATUS_VALIDATED = 'valide';

    protected $fillable = [
        'name', 'type', 'role', 'city', 'phone', 'email', 'message', 'status',
        'client_id', 'handled_by', 'handled_at', 'source',
    ];

    protected function casts(): array
    {
        return ['handled_at' => 'datetime'];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function getCodeAttribute(): string
    {
        return 'PRO'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }
}
