# Rivage

[Ouvrir Rivage](https://vico1724.github.io/maisons-ciotat/)

Maisons, projets neufs et terrains à bâtir annoncés jusqu’à 500 000 € autour de La Ciotat. Le prix d’un terrain seul exclut la construction. Le catalogue est public. Les favoris et filtres sont locaux au navigateur.

## Fonctionnement

GitHub Actions met à jour le catalogue deux fois par jour à 07 h 17 et 19 h 17, heure de Paris. Les horaires sont indicatifs. Le workflow peut aussi être lancé depuis Actions. Aucun modèle d’IA, compte immobilier, envoi de message ni secret personnel. La page relit les données à l’ouverture, au retour et toutes les dix minutes lorsqu’elle est visible.

Les pages publiques autorisées et accessibles sont lues à débit limité. La disponibilité des annonces et la couverture dépendent des sources. Les annonces hors critères, les pages bloquées ou les données non reconnues peuvent être absentes. Une annonce disparue est conservée au plus un jour ou trois en cas de panne de la source. Une panne totale ne remplace pas le dernier catalogue. Les annonces de mêmes type, commune, surface, pièces et prix sont regroupées. Le regroupement est indicatif. Photos externes et fiches liées à leurs annonceurs. Les remarques spécifiques aux annonces sont des vérifications ponctuelles du 27 décembre 2026.

## Données

[DVF géolocalisées, DGFiP et Etalab](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees/), Licence Ouverte 2.0. Les fichiers sources sont référencés dans site/dvf.json. Les trois derniers fichiers nationaux sont examinés lors d’un changement d’édition. Les mutations contenant plusieurs maisons, un appartement ou un local professionnel sont écartées. Ne pas utiliser pour identifier les personnes concernées. Les ventes sont des repères statistiques, sans garantie d’expertise.

Cartographie Leaflet 1.9.4 (licence BSD incluse), fond © contributeurs OpenStreetMap. Les repères bleus correspondent à des centres de communes. Les points des ventes reprennent des coordonnées DVF arrondies.

## Développement

Python 3.12 et curl. Installer les paquets de requirements.txt puis lancer python3 collect.py et python3 dvf.py. Servir le répertoire site avec python3 -m http.server -d site 8000. Seul site est déployé.
