# Piwigo Display 3.1.0-rc.4 — qualification PRIV-02

**Statut au 7 décembre 2026 : candidate non publiée.** Dernière stable : [3.0.2](https://github.com/fr4nck/WP-Piwigo-Display/releases/tag/v3.0.2). Dernière préversion publiée : [3.1.0-rc.3](https://github.com/fr4nck/WP-Piwigo-Display/releases/tag/v3.1.0-rc.3).

## Portée

- Catégories visibles sans authentification Piwigo : « public ».
- Catégories visibles uniquement au compte de service : « privé ».
- Erreur de la requête anonyme ou métadonnées manquantes : « inconnu » (sélection visuelle bloquée, sans supposer « public »).
- Gutenberg et Classic/composeur : sélection d'un album privé en deux actions, avertissement explicite et possibilité d'annuler.
- La saisie manuelle d'un identifiant Piwigo numérique reste possible ; elle n'est pas soumise au sélecteur visuel. L'avertissement n'est pas un contrôle d'accès côté serveur.
- Les autorisations et droits d'accès Piwigo et WordPress ne sont pas modifiés.
- La série 3.1 conserve la correction des homonymes privés/publics, les gardes Unicode, la gestion des nonces expirés et les protections du cache issues de RC3 et de la maintenance 3.0.2.

## Qualification prévue

1. PHP 8.1/8.4, PHP-CS, sécurité, accessibilité et tests JavaScript, incluant la comparaison anonyme/public, inconnu, avertissement, confirmation et annulation.
2. ZIP GitHub installable et ZIP WordPress.org de contrôle uniquement, empreintes SHA-256 et provenance du commit exact.
3. Migration réelle : **3.0.0 → 3.0.1 publiée → 3.0.2 publiée → RC4 → retour 3.0.2 → RC4** ; données, paramètres, masques, blocs et shortcodes préservés.
4. Gutenberg et sélecteur classique sur WordPress jetable avec Piwigo 16.2 et 16.4 ; tests visuels et de confidentialité sur le code RC4 exact.
5. Validation séparée sur l'installation à l'origine de l'issue OpenStreetMap #97.

La version PRIV-02 locale antérieure a été qualifiée séparément ; le présent assemblage dans la branche RC4 est une intégration reconstruite qui nécessite sa propre recette. Ne pas transférer automatiquement les anciens résultats comme preuves du nouveau ZIP.

**Publication : NO-GO jusqu'aux résultats de cette qualification et à un GO distinct.** Ne pas modifier le tag RC3 ni la release stable 3.0.2.
