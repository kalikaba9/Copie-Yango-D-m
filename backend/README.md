# Dem – API (backend)

Node.js (Express 5) · Socket.IO · PostgreSQL · Firebase Auth (connexion par SMS).

## Lancer en local

Prérequis : Node.js 20+ et PostgreSQL 14+.

```bash
cd backend
npm install
cp .env.example .env        # puis adaptez DATABASE_URL
createdb dem                # crée la base (ou via pgAdmin)
npm run migrate             # crée les tables
npm run dev                 # http://localhost:3000
```

Vérification : `curl http://localhost:3000/health` → `{"ok":true}`

### Tests

```bash
createdb dem_test
TEST_DATABASE_URL=postgres://postgres:motdepasse@localhost:5432/dem_test npm test
```

⚠️ La base de test est entièrement vidée à chaque lancement. Sans `TEST_DATABASE_URL`,
seuls les tests du calcul de prix tournent.

## Authentification

L'application mobile connecte l'utilisateur avec **Firebase Auth (téléphone + code SMS)**,
puis envoie le jeton Firebase à chaque appel :

```
Authorization: Bearer <idToken Firebase>
```

Le compte est créé automatiquement à la première connexion (rôle `passenger`).
Les numéros listés dans `ADMIN_PHONES` deviennent `admin`.

**Mode test** (`AUTH_MODE=dev`) : pas besoin de Firebase, le jeton est simplement
`dev:+221770000000`. Ce mode est refusé si `NODE_ENV=production`.

Pour la production : créez un projet Firebase, activez « Téléphone » dans Authentication,
téléchargez la clé de compte de service et indiquez son chemin dans `FIREBASE_SERVICE_ACCOUNT_PATH`.

## API

Toutes les routes `/api/*` demandent le jeton. Les erreurs ont la forme `{ "error": "message en français" }`.

### Profil
| | | |
|---|---|---|
| `GET` | `/api/me` | utilisateur + profil chauffeur éventuel |
| `PATCH` | `/api/me` | `{ name }` |

### Passager
| | | |
|---|---|---|
| `POST` | `/api/rides/estimate` | `{ pickup, dropoff }` → `{ distanceKm, durationMin, price }` |
| `POST` | `/api/rides` | `{ pickup, dropoff, paymentMethod? }` → commande |
| `GET` | `/api/rides/current` | course en cours ou `null` |
| `GET` | `/api/rides/:id` | détail (participants et admin) |
| `POST` | `/api/rides/:id/cancel` | avant que le passager soit à bord |
| `POST` | `/api/rides/:id/rate` | `{ stars: 1..5 }` après la course |

Un point s'écrit `{ "lat": 14.7245, "lng": -17.4593, "label": "Liberté 6" }`.

### Chauffeur
| | | |
|---|---|---|
| `POST` | `/api/drivers/register` | `{ licenseNumber, vehicle: { make, model, color, plate } }` → en attente de validation |
| `POST` | `/api/drivers/me/status` | `{ online: true, location: { lat, lng } }` ou `{ online: false }` |
| `POST` | `/api/drivers/me/location` | `{ lat, lng }` |
| `GET` | `/api/drivers/me/earnings` | gains du jour (`?date=AAAA-MM-JJ`) |
| `POST` | `/api/rides/:id/accept` | le premier qui accepte obtient la course |
| `POST` | `/api/rides/:id/arrived` | arrivé au point de départ |
| `POST` | `/api/rides/:id/start` | passager à bord |
| `POST` | `/api/rides/:id/complete` | course terminée, commission calculée |

### Admin
| | | |
|---|---|---|
| `GET` | `/api/admin/stats?date=AAAA-MM-JJ` | aperçu du jour : chauffeurs en ligne, courses, chiffre, commission |
| `GET` | `/api/admin/drivers?status=pending` | chauffeurs |
| `POST` | `/api/admin/drivers/:userId/approve` | valider |
| `POST` | `/api/admin/drivers/:userId/suspend` | suspendre |
| `GET` / `PUT` | `/api/admin/tariff` | grille tarifaire |
| `GET` | `/api/admin/rides?status=&limit=` | dernières courses |

## Temps réel (Socket.IO)

```js
const socket = io(API_URL, { auth: { token } });
```

| Événement | Sens | Pour qui |
|---|---|---|
| `ride:new` | serveur → | chauffeurs proches : nouvelle offre (expire après `OFFER_TIMEOUT_SEC`) |
| `ride:offer_closed` | serveur → | chauffeurs : l'offre a été prise ou annulée |
| `ride:updated` | serveur → | passager et chauffeur : nouveau statut de la course |
| `ride:driver_location` | serveur → | passager : position du chauffeur |
| `driver:location` | → serveur | chauffeur : `{ lat, lng }`, toutes les 5 à 10 s |

## Cycle d'une course

```
requested ─► accepted ─► arrived ─► in_progress ─► completed
    │            │           │
    ├► no_driver └───────────┴─► cancelled
    └► cancelled
```

- La course est proposée aux `MATCH_MAX_DRIVERS` chauffeurs en ligne les plus proches
  (rayon `MATCH_RADIUS_KM`, position de moins de `LOCATION_MAX_AGE_SEC`).
- Sans acceptation au bout de `OFFER_TIMEOUT_SEC` : statut `no_driver`.
- La base de données garantit qu'un passager ou un chauffeur n'a jamais deux courses actives.
- Les numéros de téléphone ne sont échangés qu'entre l'acceptation et la fin de la course.

## Prix

```
prix = prise en charge + prix/km × distance + prix/min × durée   (arrondi à 100 F, minimum garanti)
```

Pour le MVP, la distance est estimée à vol d'oiseau × 1,3 (pas de coût Google Maps).
Les valeurs de départ (500 F + 200 F/km + 20 F/min, minimum 1 000 F, commission 10 %)
sont **des exemples à ajuster** depuis `PUT /api/admin/tariff`.

## Limites connues du MVP

- Les offres en attente sont gardées en mémoire : lancez **une seule instance** du serveur.
- Distance estimée sans itinéraire réel (Google Directions ou OSRM plus tard).
- Wave et Orange Money : prévus dans le schéma, à activer avec `PAYMENT_METHODS` une fois les API intégrées.
