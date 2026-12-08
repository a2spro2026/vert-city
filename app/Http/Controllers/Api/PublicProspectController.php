<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Prospect;
use Illuminate\Http\Request;

/** Formulaire « Prendre contact » du site vitrine (public, sans connexion). */
class PublicProspectController extends Controller
{
    public function store(Request $request)
    {
        // Anti-spam : champ piège invisible pour les humains. Les robots le remplissent.
        if (filled($request->input('website'))) {
            return response()->json(['message' => 'Merci, votre demande a bien été envoyée.'], 201);
        }

        $validated = $request->validate([
            'name' => 'required|string|min:3|max:150',
            'type' => 'required|in:fournisseur,visiteur',
            'city' => 'required|string|max:100',
            'phone' => ['required', 'string', 'max:50', 'regex:/^[0-9+().\s-]{6,}$/'],
            'email' => 'nullable|email|max:150',
            'message' => 'nullable|string|max:1000',
        ], [
            'name.required' => 'Veuillez saisir votre nom complet.',
            'name.min' => 'Veuillez saisir votre nom complet.',
            'type.required' => 'Veuillez indiquer votre statut.',
            'type.in' => 'Veuillez indiquer votre statut.',
            'city.required' => 'Veuillez indiquer votre ville.',
            'phone.required' => 'Veuillez saisir un numéro de téléphone.',
            'phone.regex' => 'Numéro de téléphone invalide.',
            'email.email' => 'Adresse e-mail invalide.',
        ]);

        Prospect::create([
            'name' => trim($validated['name']),
            'type' => $validated['type'],
            'role' => $validated['type'],
            'city' => trim($validated['city']),
            'phone' => trim($validated['phone']),
            'email' => isset($validated['email']) ? trim($validated['email']) : null,
            'message' => isset($validated['message']) ? trim($validated['message']) : null,
            'status' => Prospect::STATUS_PENDING,
            'source' => 'site',
        ]);

        return response()->json(['message' => 'Merci, votre demande a bien été envoyée. L’équipe GR-HASSOUNI vous recontacte très vite.'], 201);
    }
}
