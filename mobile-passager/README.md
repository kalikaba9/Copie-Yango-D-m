# Dem – application passager

React Native avec Expo (SDK 58), en JavaScript. Fond clair, vert Dem, fidèle à la maquette.

## Les écrans

| Écran | Rôle |
|---|---|
| Connexion | Numéro de téléphone puis code SMS (Firebase) |
| Prénom | Une seule fois : le prénom que verra le chauffeur |
| Où allez-vous ? | Départ = position actuelle (modifiable), destination parmi les lieux connus, recherche sans accents, ou épingle sur la carte |
| Prix | Prix fixe affiché avant de commander, paiement (espèces ; Wave et Orange Money marqués « bientôt ») |
| Recherche | En attente d'un chauffeur, annulation possible ; « aucun chauffeur » → Réessayer |
| Chauffeur en route | Carte avec la position du chauffeur en direct, temps d'arrivée, nom, note, véhicule, plaque, Appeler, Annuler |
| En course | Destination et temps restant estimé |
| Fin | Montant, note du chauffeur |

## Lancer sur votre téléphone (mode test, sans Firebase)

1. Démarrez le backend avec `AUTH_MODE=dev` (voir `../backend/README.md`).
2. Dans ce dossier :
   ```bash
   npm install
   cp .env.example .env      # mettez l'IP de votre ordinateur dans EXPO_PUBLIC_API_URL
   npx expo start
   ```
3. Scannez le QR code avec **Expo Go**. Numéro au choix, code : n'importe quels 6 chiffres.
4. Pour qu'une course soit acceptée, ouvrez l'application **chauffeur** sur un second téléphone
   (autre numéro), compte validé et en ligne, près du point de départ.

## Passer au vrai SMS (Firebase)

Mêmes étapes que l'application chauffeur, avec le package `sn.dem.passager` :
`google-services.json` dans ce dossier, `EXPO_PUBLIC_AUTH_MODE=firebase`, puis un build de développement
(`npx expo run:android` ou `npx eas-cli@latest build --profile development --platform android`).

## Tests

```bash
npm test                                                  # logique, recherche de lieux, temps d'arrivée
TEST_DATABASE_URL=postgres://.../dem_test npm test        # + parcours complet contre le vrai backend
npm run lint
```

## Organisation du code

```
App.js                     choix de l'écran
src/usePassengerSession.js session, API, temps réel
src/state.js               état de l'application (fonctions pures, testées)
src/places.js              lieux connus de Dakar
src/screens/               un fichier par écran
```

## Limites connues

- Les lieux connus (`src/places.js`) ont des coordonnées approximatives : à vérifier et compléter.
  La recherche d'adresse libre viendra avec Google Places.
- Le temps d'arrivée est une estimation simple (distance × 1,3 à 20 km/h).
