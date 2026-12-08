# 🎖️ INTF — Discord Bot

Bot Discord officiel de l'**International Nations Task Force (INTF)** — Communauté Arma Reforger Semi-Milsim / Semi-RP.

L'objectif du bot INTF est de centraliser l'ensemble des fonctionnalités nécessaires à la gestion de la communauté dans un seul bot autonome, personnalisé et immersif.

## 🚀 V1.6 — Training & Evaluation System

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
- Création des dossiers individuels des candidats.
- Rattachement des dossiers existants dans le forum U0.
- Gestion des évaluations et de la progression.
- Système de notation A / O / E / NE.
- Enregistrement des observations des instructeurs.
- Historique individuel des évaluations.
- Programmation des sessions de formation.
- Rappels automatiques avant les formations.
- Gestion du passage aux épreuves finales.
- Synthèse générale du candidat.
- Validation finale réservée au Commandant ALPHA ou au Master Chief BRAVO.
- Protection contre les doublons de dossiers.

### 📚 Programme d'instruction U0

| Module | Intitulé |
|---|---|
| 01 | Socle opérationnel |
| 02 | CQB |
| 03 | Compétences |
| 04 | Opération Zéro |
| 05 | SERE Zéro |
| 06 | Test d'autonomie |

### 📊 Système d'évaluation

| Niveau | Signification |
|---|---|
| A | Autonome |
| O | Opérationnel |
| E | En apprentissage |
| NE | Non évalué |

### ⚙️ Infrastructure technique

- Hébergement Cloudflare Workers.
- Stockage persistant via Durable Objects.
- Déploiement automatique depuis GitHub.
- Connexion en temps réel à Discord Gateway.
- Génération dynamique des images avec Resvg WASM.
- Gestion des limitations de l'API Discord.
- Optimisation des requêtes et mise en cache.
- Architecture modulaire.
- Reconnexion automatique du bot.
- Exécution des tâches planifiées via Cron.

### 📂 Architecture du projet

- `src/index.js` — Gestion principale du bot et ressources humaines.
- `src/operations.js` — Gestion des opérations et inscriptions.
- `src/training.js` — Gestion de l'instruction et des évaluations U0.
- `src/render-init.js` — Initialisation du moteur graphique.
- `welcome.png` — Visuel d'accueil.
- `leave.png` — Visuel de départ.
- `briefing.png` — Salle de briefing opérationnel.
- `wrangler.toml` — Configuration Cloudflare.
- `package.json` — Dépendances du projet.

### 🔒 Sécurité

- Stockage sécurisé du token Discord dans Cloudflare Secrets.
- Contrôle des autorisations selon les rôles Discord.
- Restriction des fonctions administratives.
- Conservation des données lors des mises à jour.
- Dépôt GitHub privé.

### 🔮 Développements futurs

- Tableau de bord militaire immersif des candidats U0.
- Gestion des écoles de spécialisation ALPHA et BRAVO.
- Candidatures aux formations par fils de discussion.
- Génération automatique des diplômes.
- Gestion des qualifications militaires.
- Gestion des promotions et des carrières.
- Système de tickets.
- Modération et sanctions.
- Statistiques avancées du personnel.
- Synchronisation avec le site officiel INTF.
- Centralisation progressive des fonctionnalités des bots externes.

### 📌 Version actuelle

**V1.6 — Training & Evaluation System**

- 🟢 Ressources humaines : opérationnel.
- 🟢 Inscriptions aux opérations : opérationnel.
- 🟢 Briefing militaire immersif : opérationnel.
- 🟠 Notifications automatiques : surveillance en cours.
- 🟠 Centre d'instruction U0 : en cours de validation.
- 🔵 Écoles de spécialisation : développement futur.

---

🌐 **Site officiel :** https://www.intf-rp-officiel.com/

**Développé exclusivement pour l'International Nations Task Force.**

© 2026 International Nations Task Force — Tous droits réservés.
