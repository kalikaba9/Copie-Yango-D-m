# Dem – tableau de bord admin

Application web (React + Vite) pour gérer Dem au quotidien. Fonctionne sur ordinateur et sur téléphone.

| Page | Contenu |
|---|---|
| Aperçu | Chiffre d'affaires et commission du jour, courses terminées, chauffeurs en ligne, dernières courses, alerte si des chauffeurs attendent leur validation. Mis à jour toutes les 15 s. |
| Chauffeurs | Demandes en attente, chauffeurs validés et suspendus : nom, téléphone, véhicule, plaque, permis, note. Boutons Valider / Suspendre / Réactiver. |
| Courses | Les 100 dernières, filtrables : trajet, passager, chauffeur, prix, commission, statut, notes. |
| Tarifs | Grille tarifaire modifiable, avec un simulateur qui montre le prix passager et la part du chauffeur avant d'enregistrer. |

Seuls les numéros listés dans `ADMIN_PHONES` (backend) peuvent se connecter.

## Lancer en local

```bash
cd admin
npm install
cp .env.example .env
npm run dev            # http://localhost:5173
```

Le backend doit tourner (voir `../backend/README.md`). En mode test, connectez-vous avec un numéro
de `ADMIN_PHONES` et n'importe quel code à 6 chiffres.

### Données de démonstration

Pour voir le tableau de bord rempli (chauffeurs, courses terminées, annulées…), sur une base de test :

```bash
cd ../backend
API_URL=http://localhost:3000 ADMIN_PHONE=+221770000000 node scripts/demo-data.js
```

## Mise en ligne

`npm run build` produit le dossier `dist/` : des fichiers statiques à héberger n'importe où
(Netlify, Vercel, Firebase Hosting, ou le même serveur que l'API). Pensez à :
- mettre l'URL publique de l'API dans `VITE_API_URL` avant le build ;
- `VITE_AUTH_MODE=firebase` et les clés Firebase de l'application Web ;
- ajouter le domaine du tableau de bord dans `CORS_ORIGINS` (backend) et dans
  Firebase › Authentication › Domaines autorisés.

## Tests

```bash
npm test                                             # simulateur de prix identique au backend
TEST_DATABASE_URL=postgres://.../dem_test npm test   # + validation, chiffres, tarifs contre le vrai backend
npm run lint
```
