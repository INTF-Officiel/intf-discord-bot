# 🎖️ INTF — Discord Bot

Bot Discord officiel de l'**International Nations Task Force (INTF)** — Communauté Arma Reforger Semi-Milsim / Semi-RP.

L'objectif du bot INTF est de centraliser l'ensemble des fonctionnalités nécessaires à la gestion de la communauté dans un seul bot autonome, personnalisé et immersif.

## 🚀 V1.6.2 — Training & Evaluation System

### 👥 Ressources humaines

- Accueil automatique des nouveaux membres.
- Attribution automatique du rôle de recrutement.
- Images personnalisées avec avatar et pseudonyme.
- Notification automatique des départs.
- Identité visuelle militaire INTF.

### ⚔️ Gestion opérationnelle

- Publication automatique du planning hebdomadaire.
- Gestion des opérations majeures LORE et secondaires.
- Inscriptions interactives : Disponible, Absent et Incertain.
- Salle de briefing militaire immersive avec écran géant dynamique.
- Adaptation automatique du visuel selon les effectifs.
- Répartition du personnel : GM, ALPHA, BRAVO et U0.
- Gestion de la double appartenance des Game Masters.
- Actualisation des inscriptions après chaque vote.
- Affichage nominatif des absents et des incertains.
- Confirmation ou annulation automatique selon la disponibilité des GM.
- Notifications et rappels automatiques.
- Statistiques mensuelles des disponibilités.

### 🛡️ Centre d'instruction — UNITÉ ZÉRO

- Bureau interactif des instructeurs.
- Tableau de bord des candidats.
- Compteurs des dossiers, passages aux épreuves et cursus validés.
- Création des dossiers individuels des candidats.
- Rattachement des dossiers existants dans le forum U0.
- Protection contre les doublons de dossiers.
- Fiches individuelles avec avatar et identité RP.
- Barres de progression par module.
- Gestion interactive des évaluations.
- Système de notation A / O / E / NE.
- Enregistrement des observations des instructeurs.
- Historique individuel des évaluations.
- Gestion du passage aux épreuves finales.
- Synthèse générale du candidat.
- Validation finale réservée au Commandant ALPHA ou au Master Chief BRAVO.

### 📅 Gestion des entraînements — Nouveau V1.6.2

- Programmation des entraînements depuis le bureau des instructeurs.
- Organisation des formations individuelles et collectives.
- Sélection des candidats concernés.
- Définition du module, de la date, de l'heure et de la durée.
- Description du programme et des objectifs pédagogiques.
- Identification de l'instructeur responsable.
- Publication automatique dans le salon Formation U0.
- Visuel militaire officiel des entraînements.
- Notification automatique du rôle @U0 pour les formations collectives.
- Notification individuelle des candidats concernés.
- Inscriptions interactives directement dans Discord.
- Actualisation des listes de participants après chaque vote.
- Rappels automatiques H-24 et H-30.
- Modification et annulation des entraînements.
- Validation des présences réelles par les instructeurs.
- Accès aux dossiers individuels pour les évaluations.
- Fonctionnement indépendant des événements natifs Discord.

### 📚 Programme d'instruction U0

| Module | Intitulé |
|---|---|
| 01 | Socle opérationnel |
| 02 | CQB |
| 03 | Compétences |
| 04 | Opération Zéro |
| 05 | SERE Zéro |
| 06 | Test d'autonomie |

Une synthèse finale permet d'évaluer le profil général du candidat, ses points forts, ses axes de progression et son aptitude à terminer le cursus.

### 📊 Système d'évaluation

| Niveau | Signification |
|---|---|
| 🟢 A | Autonome |
| 🔵 O | Opérationnel |
| 🟠 E | En apprentissage |
| ⚪ NE | Non évalué |

Les pourcentages affichés représentent la progression des évaluations et non un taux de réussite.

### 🔐 Hiérarchie et autorisations

| Fonctionnalité | U0 | ALPHA / BRAVO | Commandant / Master Chief |
|---|:---:|:---:|:---:|
| Inscription aux entraînements | ✅ | — | — |
| Gestion des dossiers | ❌ | ✅ | ✅ |
| Évaluation des candidats | ❌ | ✅ | ✅ |
| Ajout d'observations | ❌ | ✅ | ✅ |
| Programmation des formations | ❌ | ✅ | ✅ |
| Validation des présences | ❌ | ✅ | ✅ |
| Autorisation aux épreuves | ❌ | ❌ | ✅ |
| Validation finale du cursus | ❌ | ❌ | ✅ |

Les autorisations sont contrôlées selon les rôles Discord attribués au personnel.

### ⚙️ Infrastructure technique

- Hébergement Cloudflare Workers.
- Fonctionnement autonome sans ordinateur dédié.
- Stockage persistant via Durable Objects.
- Déploiement automatique depuis GitHub.
- Connexion en temps réel à Discord Gateway.
- Génération dynamique des images avec Resvg WASM.
- Gestion des limitations de l'API Discord.
- Optimisation des requêtes et mise en cache.
- Architecture modulaire.
- Reconnexion automatique du bot.
- Exécution des tâches planifiées via Cron.
- Conservation des données entre les déploiements.

### 📂 Architecture du projet

| Fichier | Fonction |
|---|---|
| `src/index.js` | Gestion principale du bot et ressources humaines |
| `src/operations.js` | Gestion des opérations et inscriptions |
| `src/training.js` | Instruction, entraînements et évaluations U0 |
| `src/render-init.js` | Initialisation du moteur graphique |
| `welcome.png` | Visuel d'accueil |
| `leave.png` | Visuel de départ |
| `briefing.png` | Salle de briefing opérationnel |
| `training.png` | Visuel officiel des entraînements U0 |
| `BarlowCondensed-Bold.ttf` | Police graphique |
| `wrangler.toml` | Configuration Cloudflare |
| `package.json` | Dépendances du projet |
| `README.md` | Documentation du projet |

### 🔒 Sécurité

- Stockage sécurisé du token Discord dans Cloudflare Secrets.
- Aucun token Discord enregistré dans le code source.
- Contrôle des autorisations selon les rôles Discord.
- Restriction des fonctions administratives.
- Protection contre les doublons.
- Conservation des données lors des mises à jour.
- Séparation des fonctionnalités opérationnelles et administratives.

### 📜 Historique des versions

| Version | Mise à jour principale |
|---|---|
| V1.0 | Création du bot Discord INTF |
| V1.1 | Accueil personnalisé et attribution automatique des rôles |
| V1.2 | Gestion automatique des départs |
| V1.3 | Planning et gestion opérationnelle |
| V1.4 | Inscriptions interactives et répartition des unités |
| V1.5 | Briefing militaire dynamique |
| V1.5.7 | Salle de briefing immersive |
| V1.6 | Centre d'instruction et évaluations U0 |
| V1.6.1 | Refonte des dossiers et du bureau des instructeurs |
| V1.6.2 | Programmation et gestion interactive des entraînements |

### 🔮 Développements futurs

- Tableau de bord militaire immersif des candidats U0.
- Gestion des écoles de spécialisation ALPHA et BRAVO.
- Candidatures aux formations par fils de discussion.
- Génération automatique des diplômes.
- Gestion des qualifications militaires.
- Gestion des promotions et des carrières.
- Gestion des dossiers militaires.
- Système de tickets.
- Modération et sanctions.
- Statistiques avancées du personnel.
- Synchronisation avec le site officiel INTF.
- Centralisation progressive des fonctionnalités des bots externes.

### 📌 Version actuelle

**V1.6.2 — Training & Evaluation System**

| Système | Statut |
|---|---|
| Ressources humaines | 🟢 Opérationnel |
| Inscriptions aux opérations | 🟢 Opérationnel |
| Briefing militaire immersif | 🟢 Opérationnel |
| Notifications opérationnelles | 🟠 Surveillance en cours |
| Bureau des instructeurs U0 | 🟠 En cours de validation |
| Dossiers et évaluations U0 | 🟠 En cours de validation |
| Programmation des entraînements | 🟠 En cours de déploiement |
| Inscriptions aux entraînements | 🟠 En cours de validation |
| Notifications des formations U0 | 🟠 En cours de validation |
| Écoles de spécialisation | 🔵 Développement futur |

---

**Un seul bot. Une seule infrastructure. Une seule identité.**

🌐 **Site officiel :** https://www.intf-rp-officiel.com/

**Développé exclusivement pour l'International Nations Task Force.**

© 2026 International Nations Task Force — Tous droits réservés.
