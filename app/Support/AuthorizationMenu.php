<?php

namespace App\Support;

class AuthorizationMenu
{
    public const ACTIONS = ['voir', 'saisir', 'imprimer', 'supprimer'];

    public static function sections(): array
    {
        return [
            [
                'id' => 'dashboard',
                'label' => 'Tableau de Bord',
                'perm' => 'nav.dashboard',
            ],
            [
                'id' => 'stock',
                'label' => 'Gestion projets',
                'perm' => 'nav.stock',
                'children' => [
                    ['label' => 'Etat chantier', 'perm' => 'nav.chantiers.carte'],
                    ['label' => 'Bon Chantier', 'perm' => 'nav.chantiers.bons-commande'],
                    ['label' => 'Etat dépense', 'perm' => 'nav.monetaire.charges'],
                    ['label' => 'Etat Ouvriers', 'perm' => 'nav.chantiers.suivi-depenses'],
                ],
            ],
            [
                'id' => 'fournisseurs',
                'label' => 'Gestion fournisseurs',
                'perm' => 'nav.fournisseurs',
                'children' => [
                    ['label' => 'Bon de cmd', 'perm' => 'nav.chantiers.bons-commande'],
                    ['label' => 'Bon fournisseur', 'perm' => 'nav.fournisseurs.bons-achats'],
                    ['label' => 'Règlement achat', 'perm' => 'nav.fournisseurs.reglements-achats'],
                    ['label' => 'Balance Frns', 'perm' => 'nav.fournisseurs.balance'],
                    ['label' => 'Relevé cmpt Frns', 'perm' => 'nav.fournisseurs.releve-compte'],
                    ['label' => 'Mouvement stock', 'perm' => 'nav.stock.mouvements'],
                ],
            ],
            [
                'id' => 'clients',
                'label' => 'Client',
                'perm' => 'nav.clients',
                'children' => [
                    ['label' => 'Fiche Client', 'perm' => 'nav.clients.fiches'],
                    ['label' => 'Bon de Vente', 'perm' => 'nav.clients.bons-de-vente'],
                    ['label' => 'Règlement Client', 'perm' => 'nav.clients.reglements-vente'],
                    ['label' => 'Balance', 'perm' => 'nav.clients.balance'],
                    ['label' => 'Relevé Compte', 'perm' => 'nav.clients.releve-compte'],
                    ['label' => 'Relance', 'perm' => 'nav.clients.relance'],
                    ['label' => 'Prospection', 'perm' => 'nav.clients.prospection'],
                ],
            ],
            [
                'id' => 'facturation',
                'label' => 'Facturation',
                'perm' => 'nav.facturation',
                'children' => [
                    ['label' => 'Facture achats', 'perm' => 'nav.facturation.depot-a'],
                    ['label' => 'Règlement achats', 'perm' => 'nav.fournisseurs.reglements-achats'],
                    ['label' => 'Balance fact/ach', 'perm' => 'nav.facturation.depot-b'],
                    ['label' => 'Balance fact/ventes', 'perm' => 'nav.facturation.balance'],
                    ['label' => 'Facture ventes', 'perm' => 'nav.facturation.factures-ventes'],
                    ['label' => 'Règlements factures ventes', 'perm' => 'nav.facturation.reglements'],
                ],
            ],
            [
                'id' => 'personnel',
                'label' => 'Personnel',
                'perm' => 'nav.personnel',
                'children' => [
                    ['label' => 'Fiche Personnel', 'perm' => 'nav.personnel.fiches'],
                    ['label' => 'État Paiement', 'perm' => 'nav.personnel.etat-paiement'],
                ],
            ],
            [
                'id' => 'monetaire',
                'label' => 'Trésorerie',
                'perm' => 'nav.monetaire',
                'children' => [
                    ['label' => 'Transaction et Charges', 'perm' => 'nav.monetaire.transactions'],
                    ['label' => 'Charge', 'perm' => 'nav.monetaire.charges'],
                    ['label' => 'Salaire', 'perm' => 'nav.monetaire.salaires'],
                    ['label' => 'Trésorerie', 'perm' => 'nav.monetaire.tresorerie'],
                    ['label' => 'Rentabilité', 'perm' => 'nav.monetaire.rentabilite'],
                ],
            ],
            [
                'id' => 'configuration',
                'label' => 'Configuration',
                'perm' => 'nav.configuration',
                'children' => [
                    ['label' => 'Utilisateur', 'perm' => 'nav.configuration.utilisateurs'],
                    ['label' => 'Habillage site', 'perm' => 'nav.configuration.partenaires'],
                    ['label' => 'Autorisations', 'perm' => 'nav.configuration.autorisations'],
                ],
            ],
        ];
    }

    public static function actionSlug(string $basePerm, string $action): string
    {
        return $action === 'voir' ? $basePerm : $basePerm.'.'.$action;
    }

    public static function allPermissionSlugs(): array
    {
        $slugs = [];

        foreach (self::sections() as $section) {
            if (! empty($section['perm'])) {
                $slugs[] = $section['perm'];
            }

            $targets = ! empty($section['children'])
                ? $section['children']
                : [['perm' => $section['perm'] ?? null]];

            foreach ($targets as $child) {
                $base = $child['perm'] ?? null;
                if (! $base) {
                    continue;
                }
                foreach (self::ACTIONS as $action) {
                    $slugs[] = self::actionSlug($base, $action);
                }
            }
        }

        foreach (self::LEGACY_BASES as $base) {
            $slugs[] = $base;
            if ($base === 'nav.chantiers') {
                continue;
            }
            foreach (self::ACTIONS as $action) {
                $slugs[] = self::actionSlug($base, $action);
            }
        }

        return array_values(array_unique($slugs));
    }

    /** Anciennes pages retirées du menu, encore autorisées à l'enregistrement. */
    private const LEGACY_BASES = [
        'nav.fournisseurs.fiches',
        'nav.fournisseurs.etat-reliquat',
        'nav.fournisseurs.analyse-financiere',
        'nav.facturation.depot-c',
        'nav.stock.produits',
        'nav.stock.mouvements',
        'nav.stock.fiscal',
        'nav.chantiers',
        'nav.chantiers.devis',
        'nav.chantiers.bons-vente',
        'nav.configuration.chauffeurs',
    ];
}
