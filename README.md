# Dem – VTC simple pour Dakar

Application de VTC pensée pour être plus simple que Yango ou Heetch :
connexion par SMS, commande en 3 gestes, prix fixe, espèces / Wave / Orange Money.

| Dossier | Contenu | État |
|---|---|---|
| [`backend/`](backend/) | API Node.js + temps réel (Socket.IO) + PostgreSQL | ✅ MVP |
| [`mobile-chauffeur/`](mobile-chauffeur/) | Application chauffeur React Native (Expo) | ✅ MVP |
| [`mobile-passager/`](mobile-passager/) | Application passager React Native (Expo) | ✅ MVP |
| `admin/` | Tableau de bord (validation des chauffeurs, tarifs) | à venir |

Voir [`backend/README.md`](backend/README.md) pour lancer l'API, puis
[`mobile-chauffeur/README.md`](mobile-chauffeur/README.md) et [`mobile-passager/README.md`](mobile-passager/README.md)
pour les applications.
