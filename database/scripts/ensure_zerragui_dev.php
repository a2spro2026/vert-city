<?php

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Support\AuthorizationMenu;
use Illuminate\Support\Facades\Hash;

require __DIR__.'/../../vendor/autoload.php';

$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$adminRole = Role::query()
    ->whereIn('slug', ['administrateur', 'admin', 'Administrateur'])
    ->orderByRaw("CASE WHEN slug = 'administrateur' THEN 0 ELSE 1 END")
    ->first()
    ?? Role::query()->orderBy('id')->first();

$user = User::updateOrCreate(
    ['email' => 'zerragui'],
    [
        'name' => 'zerragui',
        'password' => Hash::make('0661755048'),
        'role_id' => $adminRole?->id,
        'phone' => '0661755048',
        'statut' => 'Developpeur',
        'is_active' => true,
        'email_verified_at' => now(),
    ]
);

if ($adminRole && (int) $user->role_id !== (int) $adminRole->id) {
    $user->forceFill(['role_id' => $adminRole->id])->save();
}

$permissionIds = Permission::query()
    ->whereIn('slug', AuthorizationMenu::allPermissionSlugs())
    ->pluck('id');

if ($permissionIds->isNotEmpty()) {
    $user->permissions()->sync($permissionIds);
}

$user->load('role');

echo json_encode([
    'ok' => true,
    'id' => $user->id,
    'email' => $user->email,
    'statut' => $user->statut,
    'role_id' => $user->role_id,
    'role_slug' => optional($user->getRelation('role'))->slug,
    'is_admin' => $user->isAdmin(),
    'permissions' => $user->permissions()->count(),
    'roles_available' => Role::query()->get(['id', 'slug'])->toArray(),
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT).PHP_EOL;
