<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

class SiteHabillagePhoto extends Model
{
    public const KIND_CHANTIER = 'chantier';

    public const KIND_APPARTEMENT = 'appartement';

    public const KIND_LOT = 'lot';

    public const KIND_TERRAIN = 'terrain';

    public const KINDS = [
        self::KIND_CHANTIER,
        self::KIND_APPARTEMENT,
        self::KIND_LOT,
        self::KIND_TERRAIN,
    ];

    public const KIND_LABELS = [
        self::KIND_CHANTIER => 'Chantiers',
        self::KIND_APPARTEMENT => 'Appartements',
        self::KIND_LOT => 'Lots',
        self::KIND_TERRAIN => 'Terrains',
    ];

    protected $fillable = [
        'kind',
        'title',
        'subtitle',
        'image_path',
        'position',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'position' => 'integer',
        ];
    }

    public function imageUrl(): ?string
    {
        if (! $this->image_path) {
            return null;
        }

        // Route /media/* lit directement storage/app/public (fiable sous Windows / artisan serve).
        $path = ltrim(str_replace('\\', '/', $this->image_path), '/');
        $version = $this->updated_at?->timestamp ?? time();

        return '/media/'.$path.'?v='.$version;
    }

    public static function activeByKind(string $kind, int $limit = 4): Collection
    {
        return static::query()
            ->where('kind', $kind)
            ->where('is_active', true)
            ->orderBy('position')
            ->orderBy('id')
            ->limit($limit)
            ->get();
    }

    public function scopeOfKind(Builder $query, string $kind): Builder
    {
        return $query->where('kind', $kind);
    }
}
