# Sondage mobilité – Course de l'Escalade

Application web installable (PWA) qui remplace le Google Forms « Modus x Course de l'Escalade 2026 ».
Aucune dépendance, aucune étape de compilation : HTML, CSS et JavaScript.

## Lancer en local
```bash
cd sondage-escalade && python3 -m http.server 8765
```
Puis ouvrir http://localhost:8765 — espace organisateur : http://localhost:8765/#/admin

## Organisation
- `js/questions.js` : toutes les questions du Google Forms + les règles (SI… ALORS…) qui décident de ce qui est posé, prérempli ou non concerné.
- `js/places.js` : base d'arrêts, gares, P+R et communes + recherche classée selon le mode de transport.
  Le fichier `data/places.json` recevra l'export complet des données officielles CH + FR.
- `js/gestures.js` : retour haptique, geste appuyer-glisser-relâcher, balayage entre questions.
- `js/app.js` : écrans (accueil, questionnaire, frise du trajet, vérification, statistiques, organisateur).
- `js/store.js` : stockage (local pour l'instant, base de données en ligne ensuite).
- `js/qr.js` : générateur de QR codes de connexion. `js/export.js` : export CSV pour Excel.
