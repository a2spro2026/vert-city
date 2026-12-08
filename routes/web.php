<?php

use App\Models\SiteHabillagePhoto;
use Illuminate\Support\Facades\Route;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

Route::get('/', function () {
    return view('landing', [
        'siteChantiers' => SiteHabillagePhoto::activeByKind(SiteHabillagePhoto::KIND_CHANTIER),
        'siteAppartements' => SiteHabillagePhoto::activeByKind(SiteHabillagePhoto::KIND_APPARTEMENT),
        'siteLots' => SiteHabillagePhoto::activeByKind(SiteHabillagePhoto::KIND_LOT),
        'siteTerrains' => SiteHabillagePhoto::activeByKind(SiteHabillagePhoto::KIND_TERRAIN),
    ]);
})->name('landing');

/** Sert les fichiers publics sans dépendre du lien symbolique Windows. */
Route::get('/media/{path}', function (string $path): BinaryFileResponse {
    $path = str_replace('\\', '/', $path);
    abort_if($path === '' || str_contains($path, '..'), 404);

    $full = storage_path('app/public/'.$path);
    abort_unless(is_file($full), 404);

    return response()->file($full, [
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('path', '.*')->name('media');

/** Anciennes URLs /storage/... → même contenu (pages en cache, admin). */
Route::get('/storage/{path}', function (string $path): BinaryFileResponse {
    $path = str_replace('\\', '/', $path);
    abort_if($path === '' || str_contains($path, '..'), 404);

    $full = storage_path('app/public/'.$path);
    abort_unless(is_file($full), 404);

    return response()->file($full, [
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('path', '.*');

Route::redirect('/login', '/app/login');

Route::get('/app/{any?}', fn () => response()
    ->view('spa')
    ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0'))
    ->where('any', '.*')
    ->name('spa');

require __DIR__.'/auth.php';
