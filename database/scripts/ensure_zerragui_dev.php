<?php

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Support\AuthorizationMenu;
use Illuminate\Support\Facades\Hash;

require __DIR__.'/../../vendor/autoload.php';

$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$adminRole = Role::where('slug', 'administrateur')->first();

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

$permissionIds = Permission::query()
    ->whereIn('slug', AuthorizationMenu::allPermissionSlugs())
    ->pluck('id');

if ($permissionIds->isNotEmpty()) {
    $user->permissions()->sync($permissionIds);
}

echo json_encode([
    'ok' => true,
    'id' => $user->id,
    'email' => $user->email,
    'statut' => $user->statut,
    'permissions' => $user->permissions()->count(),
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT).PHP_EOL;
