# Dem – VTC simple pour Dakar

Application de VTC pensée pour être plus simple que Yango ou Heetch :
connexion par SMS, commande en 3 gestes, prix fixe, espèces / Wave / Orange Money.

| Dossier | Contenu | État |
|---|---|---|
| [`backend/`](backend/) | API Node.js + temps réel (Socket.IO) + PostgreSQL | ✅ MVP |
| [`mobile-chauffeur/`](mobile-chauffeur/) | Application chauffeur React Native (Expo) | ✅ MVP |
| [`mobile-passager/`](mobile-passager/) | Application passager React Native (Expo) | ✅ MVP |
| [`admin/`](admin/) | Tableau de bord web (React) : aperçu du jour, chauffeurs, courses, tarifs | ✅ MVP |

Voir [`backend/README.md`](backend/README.md) pour lancer l'API, puis
[`mobile-chauffeur/README.md`](mobile-chauffeur/README.md) et [`mobile-passager/README.md`](mobile-passager/README.md)
pour les applications, et [`admin/README.md`](admin/README.md) pour le tableau de bord.

**Faire tester les applis (APK démo ou bêta, mise en ligne sur Render) :** voir [`DEPLOIEMENT.md`](DEPLOIEMENT.md).
