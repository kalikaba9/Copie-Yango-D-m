# Dem Chauffeur – application mobile

React Native avec Expo (SDK 58), en JavaScript. Fond sombre, gros boutons : pensée pour être utilisée en voiture.

## Les écrans

| Écran | Rôle |
|---|---|
| Connexion | Numéro de téléphone puis code SMS (Firebase) |
| Inscription | Nom, permis, véhicule, plaque → demande envoyée à l'admin |
| En attente | Tant que l'admin n'a pas validé le compte |
| Accueil | Passer en ligne / hors ligne, gains du jour |
| Nouvelle course | Offre reçue en temps réel, vibration, compte à rebours, Accepter / Refuser |
| Course | Carte, itinéraire dans Google Maps, appel du passager, « Je suis arrivé » → « Démarrer » → « Terminer » |
| Encaissement | Montant à encaisser, commission, note du passager |
| Mes gains | Total du jour et dernières courses |

Tant que le chauffeur est en ligne ou en course, sa position est envoyée toutes les 5 s environ
et l'écran reste allumé.

## Lancer sur votre téléphone (mode test, sans Firebase)

1. Démarrez le backend avec `AUTH_MODE=dev` (voir `../backend/README.md`).
2. Dans ce dossier :
   ```bash
   npm install
   cp .env.example .env      # mettez l'IP de votre ordinateur dans EXPO_PUBLIC_API_URL
   npx expo start
   ```
3. Scannez le QR code avec l'application **Expo Go** (téléphone sur le même Wi-Fi que l'ordinateur).
4. Connectez-vous avec n'importe quel numéro et n'importe quel code à 6 chiffres.
5. Inscrivez-vous comme chauffeur, puis validez le compte côté admin :
   ```bash
   curl -X POST http://localhost:3000/api/admin/drivers/<ID>/approve \
     -H "Authorization: Bearer dev:<numéro admin du .env du backend>"
   ```
   (l'ID est dans `GET /api/admin/drivers?status=pending`). Appuyez sur « Actualiser ».

Pour recevoir une course, commandez-en une avec un compte passager près de la position du chauffeur
(par exemple avec `curl` sur `POST /api/rides`, en attendant l'application passager).

## Passer au vrai SMS (Firebase)

1. Console Firebase : ajoutez une application Android avec le package `sn.dem.chauffeur`,
   activez **Authentication › Téléphone**, téléchargez `google-services.json` dans ce dossier.
2. `.env` : `EXPO_PUBLIC_AUTH_MODE=firebase` ; backend : `AUTH_MODE=firebase` + clé de compte de service.
3. Firebase ne fonctionne pas dans Expo Go : créez un build de développement,
   `npx expo run:android` (Android Studio) ou `npx eas-cli@latest build --profile development --platform android`.

Pour une version installable, ajoutez aussi `GOOGLE_MAPS_API_KEY` (Maps SDK for Android activé dans Google Cloud).

## Tests

```bash
npm test                                                  # logique des écrans et formats
TEST_DATABASE_URL=postgres://.../dem_test npm test        # + parcours complet contre le vrai backend
npx expo lint
```

## Organisation du code

```
App.js                  choix de l'écran
src/useDriverSession.js session, API, temps réel, GPS
src/state.js            état de l'application (fonctions pures, testées)
src/api.js              appels à l'API
src/realtime.js         Socket.IO
src/auth.js             connexion (Firebase ou mode test)
src/screens/            un fichier par écran
src/ui.js               couleurs et composants communs
```

## Limites connues

- La position n'est envoyée que lorsque l'application est ouverte (l'écran reste allumé).
  Le suivi en arrière-plan viendra plus tard (`expo-task-manager`).
- L'itinéraire guidé s'ouvre dans Google Maps plutôt que dans l'application.
