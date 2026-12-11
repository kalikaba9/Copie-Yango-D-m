# Mettre Dem entre les mains des testeurs

Deux façons de faire tester les applications, qui peuvent se compléter :

| | APK démo | APK bêta |
|---|---|---|
| Serveur nécessaire | Non | Oui (Render) |
| Ce qui se passe | Chauffeur, passagers et courses **simulés** dans l'appli | Vraies courses entre vrais téléphones |
| Pour qui | Montrer l'appli, tester l'ergonomie, investisseurs | Pilote avec 2 ou 3 vrais chauffeurs |
| Nom sur le téléphone | « Dem (démo) », « Dem Chauffeur (démo) » | « Dem », « Dem Chauffeur » |

Les deux versions peuvent être installées en même temps sur le même téléphone.

---

## 1. Préparer son ordinateur (une seule fois)

1. Installez **Node.js 22** (nodejs.org).
2. Créez un compte gratuit sur **expo.dev**.
3. Dans un terminal :
   ```
   npm install -g eas-cli
   eas login
   ```

Les APK sont fabriqués sur les serveurs d'Expo (EAS Build) : pas besoin d'Android Studio.
Avec le compte gratuit, les compilations passent dans une file d'attente qui peut être longue.

---

## 2. APK démo (sans serveur)

Pour chaque application :

```
cd mobile-passager          (puis la même chose dans mobile-chauffeur)
npm install
eas build -p android --profile demo
```

La première fois, EAS pose quelques questions :
- « Create an EAS project? » → **Yes**
- « Generate a new Android Keystore? » → **Yes** (EAS garde la clé de signature pour vous)

À la fin, EAS affiche un **lien et un QR code** : ouvrez-le sur le téléphone, téléchargez l'APK et installez-le
(Android demande d'autoriser l'installation depuis le navigateur : acceptez).

Dans la démo :
- connexion avec n'importe quel numéro et n'importe quel code à 6 chiffres ;
- **passager** : choisissez une destination, commandez ; un chauffeur simulé accepte en 3 s,
  roule jusqu'à vous, puis jusqu'à la destination ;
- **chauffeur** : inscrivez-vous, appuyez sur « Actualiser » (validation automatique), passez en ligne ;
  une course est proposée après quelques secondes, puis une autre après chaque course ou refus.

---

## 3. Mettre le backend et le tableau de bord en ligne (Render)

Prérequis : le code doit être sur **GitHub** (Render se branche sur le dépôt).

1. Créez un compte sur **render.com** et connectez votre compte GitHub.
2. **New › Blueprint**, choisissez le dépôt. Render lit le fichier `render.yaml` et propose de créer :
   - `dem-api` : l'API (Node.js) ;
   - `dem-db` : la base PostgreSQL ;
   - `dem-admin` : le tableau de bord.
3. Render demande deux valeurs :
   - `BETA_ACCESS_CODE` : un code à 6 chiffres de votre choix (ex. `482913`). Vos testeurs le taperont
     à la place du code SMS. Ne le publiez pas.
   - `ADMIN_PHONES` : votre numéro au format `+221771234567`.
4. Cliquez sur **Apply** et attendez la fin du déploiement (quelques minutes).
5. Vérifiez : ouvrez `https://dem-api-wa5i.onrender.com/health` → `{"ok":true}`.

**Si Render a donné une autre adresse que `dem-api.onrender.com`** (nom déjà pris), remplacez-la :
- dans `mobile-passager/eas.json` et `mobile-chauffeur/eas.json` (profil `beta`) ;
- dans Render › `dem-admin` › Environment › `VITE_API_URL`, puis « Manual Deploy ».

**Limites de la formule gratuite de Render :**
- l'API s'endort après 15 minutes sans activité et met environ 1 minute à se réveiller.
  La première ouverture de l'appli peut donc afficher « Le serveur ne répond pas » : appuyez sur
  « Réessayer » au bout de quelques secondes. Ensuite tout est rapide ;
- la base gratuite **expire 30 jours après sa création**. Pour garder les données, passez la base
  à une formule payante avant la fin (Render › dem-db › Upgrade).

### Tableau de bord

Ouvrez l'adresse de `dem-admin` (affichée par Render), connectez-vous avec votre numéro
et le `BETA_ACCESS_CODE`. C'est là que vous validez les chauffeurs inscrits.

---

## 4. APK bêta (connectés au serveur)

Une fois l'API en ligne, pour chaque application :

```
cd mobile-passager          (puis mobile-chauffeur)
eas build -p android --profile beta
```

Donnez à vos testeurs :
- le lien de téléchargement de chaque APK ;
- le **code d'accès** (`BETA_ACCESS_CODE`) à taper à la place du code SMS.

Les chauffeurs s'inscrivent dans l'appli, vous les validez dans le tableau de bord, ils passent en ligne,
et les passagers peuvent commander.

---

## 5. La carte Google Maps (à faire avant de distribuer)

Dans Expo Go la carte fonctionne sans rien faire, mais **dans un APK installé, Google Maps a besoin
d'une clé**, sinon la carte reste vide (le reste de l'appli fonctionne).

1. **console.cloud.google.com** : créez un projet, activez la facturation (Google demande une carte
   bancaire ; l'usage d'un pilote reste dans le crédit gratuit mensuel), puis activez
   **Maps SDK for Android**.
2. **Identifiants › Créer une clé API**. Restreignez-la aux applications Android :
   `sn.dem.passager`, `sn.dem.chauffeur`, `sn.dem.passager.demo`, `sn.dem.chauffeur.demo`,
   avec l'empreinte SHA-1 affichée par `eas credentials -p android` dans chaque dossier.
3. **expo.dev › votre projet › Environment variables** : ajoutez `GOOGLE_MAPS_API_KEY`,
   environnement **preview**, visibilité **Sensitive**. Faites-le pour les deux projets (passager et chauffeur).
4. Relancez `eas build -p android --profile demo` (ou `beta`).

---

## 6. Avant d'ouvrir au public

- Passer à la vraie connexion par SMS : `AUTH_MODE=firebase` (backend), profil `production` des applis,
  `VITE_AUTH_MODE=firebase` (tableau de bord). Voir les README de chaque dossier.
  En mode test, toute personne qui connaît le code d'accès peut se connecter avec n'importe quel numéro.
- Passer l'API et la base Render sur une formule payante (pas de mise en veille, pas d'expiration).
- Vérifier les coordonnées des lieux connus (`mobile-passager/src/places.js`) et la grille tarifaire.
