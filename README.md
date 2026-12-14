# 🎖️ INTF — Discord Bot, Management & Academy

Bot Discord officiel de l'**International Nations Task Force (INTF)** — communauté Arma Reforger Semi-Milsim / Semi-RP.

**Documentation actualisée — 11 décembre 2026**

Dernière version numérotée documentée : V1.12.3. Les évolutions ultérieures sont présentées ci-dessous sans attribution de numéro de version.

L'objectif du projet est de centraliser la gestion de la communauté dans une infrastructure autonome, personnalisée et immersive.

- 🌐 [Site officiel INTF](https://www.intf-rp-officiel.com/)
- 🛡️ [INTF Management — Portail du personnel](https://management.intf-rp-officiel.com/)

## 🚀 Organisation du système

L’écosystème INTF s’articule autour de Discord, du portail Management, de l’Academy et du site officiel. Discord assure les notifications et les interactions communautaires ; les interfaces web centralisent les fonctions de gestion.

| Discord | INTF Management |
|---|---|
| Accueil et départs | Gestion des dossiers U0 |
| Briefings et votes opérationnels | Évaluations et observations |
| Annonces et rappels | Programmation des formations |
| Inscriptions aux entraînements | Validation des présences |
| Rapports militaires | Historique, archives et décisions |

Les deux services partagent les mêmes données persistantes. Discord reste le canal de communication ; le portail web centralise la gestion.

## 👥 Ressources humaines

- Accueil automatique des nouveaux membres et attribution du rôle de recrutement.
- Visuels personnalisés avec avatar et pseudonyme.
- Notification automatique des départs.
- Identité graphique militaire INTF.

## ⚔️ Gestion opérationnelle

- Publication du planning hebdomadaire le lundi à 08h00 (heure de Paris).
- Opérations majeures LORE le mercredi et opérations secondaires selon le planning.
- Inscriptions interactives : Disponible, Absent, Incertain.
- Salle de briefing immersive avec écran géant dynamique.
- Répartition GM, ALPHA, BRAVO et U0 ; prise en compte de la double appartenance des GM sans double comptage du total.
- Actualisation des effectifs après chaque vote et affichage nominatif des absents et incertains.
- Confirmation ou annulation selon la disponibilité des GM.
- Statistiques mensuelles des disponibilités.

### Cycle opérationnel

| Heure (Paris) | Action |
|---|---|
| 12h00 | Rappel des disponibilités au personnel INTF, même en cas d'indisponibilité |
| 17h00 | Rappel aux Game Masters |
| 18h00 | Confirmation ou annulation selon les règles de disponibilité GM |
| 20h30 | Rappel aux inscrits pour les opérations maintenues |
| 21h00 | Début prévu et clôture des inscriptions |

## 🖥️ INTF Management

- Authentification Discord OAuth2 et contrôle des rôles.
- Tableau de bord militaire noir et or.
- Espace instructeurs, commandement et consultation individuelle U0.
- Interface responsive pour téléphone et tablette, avec conservation du design ordinateur sur grand écran.
- Navigation mobile rétractable et commandes adaptées au tactile.
- Historique nominatif utilisant les surnoms du serveur Discord, avec identifiant de secours si le nom est indisponible.
- Mise en cache des noms et conservation des identifiants pour la traçabilité.

## 🎓 INTF Academy — Écoles de spécialisation

- Gestion des écoles et formations de spécialisation ALPHA et BRAVO.
- Organisation des formations par description, prérequis, modules et critères de validation.
- Suivi des qualifications individuelles et liaison avec les dossiers du personnel.
- Affichage des intitulés de qualifications sur les fiches publiques, sans afficher inutilement le nom de l’école.
- Exemples : pilote hélicoptère, breaching et drone (selon les autorisations des unités).

## 🎖️ Gestion du personnel et site officiel

- Administration des grades et qualifications depuis les interfaces de gestion.
- Synchronisation des informations individuelles avec les fiches RP et la page des membres du site officiel.
- Gestion des affectations et de la progression du personnel.
- Création des fiches des nouveaux membres : procédure à finaliser et à vérifier.

## 📝 Briefings et débriefings opérationnels

- Accès aux informations opérationnelles depuis le site officiel et Discord.
- Espace web dédié aux débriefings, avec authentification Discord et accès selon les rôles autorisés (ALPHA, BRAVO, GM et administration).
- Publication prévue d’un message permanent donnant accès au débriefing dans un salon Discord dédié.
- Publication des comptes rendus sur Discord : intégration à vérifier de bout en bout.
- Adaptation de l’interface aux ordinateurs et téléphones.

## 🛡️ Centre d'instruction — UNITÉ ZÉRO

- Création et rattachement des dossiers individuels au forum U0, avec protection contre les doublons.
- Suivi de l'identité RP, du statut et de la progression par bloc.
- Évaluations A / O / E / NE et observations des instructeurs.
- Historique individuel et synthèse finale.
- Clôture des blocs et rapports militaires d'évaluation générés sur Discord.
- Décisions finales réservées au Commandant ALPHA ou au Master Chief BRAVO.
- Archivage et restauration des dossiers par le commandement.
- Gestion exclusivement depuis INTF Management ; le bureau Discord redirige vers le portail.
- Suppression des publications automatiques de progression sur Discord. Nettoyage prudent des anciennes fiches identifiées, sans suppression des rapports ni des messages historiques ; les fils archivés ou verrouillés sont préservés.

### 📚 Programme d'instruction

| Bloc | Intitulé | Compétences |
|---|---|---:|
| 01 | Socle opérationnel | 5 |
| 02 | CQB | 10 |
| 03 | Compétences | 8 |
| 04 | Opération Zéro | 18 |
| 05 | SERE Zéro | 8 |
| 06 | Test d'autonomie | 12 |
| 07 | Synthèse finale | 7 |
| | **Total** | **68** |

### 📊 Système d'évaluation

| Niveau | Signification | Valeur |
|---|---|---:|
| 🟢 A | Autonome | 100 |
| 🔵 O | Opérationnel | 75 |
| 🟠 E | En apprentissage | 50 |
| ⚪ NE | Non évalué | Exclu du score |

- **Progression** : proportion des compétences évaluées sur le total.
- **Score** : moyenne des valeurs des compétences évaluées.
- Seuil d'acquisition d'un bloc : 75/100, avec toutes ses compétences évaluées avant clôture.
- Rapports graphiques militaires avec score, résultats détaillés et observations.

### 🗃️ Importation des anciens dossiers U0

- Import réservé au commandement à partir de l'identifiant Discord du membre et du post du forum.
- Analyse des données historiques et aperçu avant confirmation.
- Conservation des résultats historiques distinctement des scores recalculés.
- Import dans les archives, y compris pour les anciens membres U0 ayant changé de rôle.
- Conservation des messages d'origine et des liens vers les pièces jointes ; les informations uniquement présentes dans les images nécessitent une vérification manuelle.

## 📅 Gestion des entraînements

- Programmation individuelle ou collective depuis INTF Management.
- Sélection des candidats, module, date, heure, durée et objectifs pédagogiques.
- Identification de l'instructeur responsable.
- Publication automatique dans le salon Formation U0 avec visuel militaire.
- Notification du rôle @U0 ou des candidats concernés.
- Votes interactifs sur Discord et actualisation des participants.
- Rappels H-24 et H-30 minutes.
- Modification, annulation et validation des présences réelles depuis le portail.
- Fonctionnement indépendant des événements natifs Discord.

## 🔐 Hiérarchie et autorisations

| Fonctionnalité | U0 | ALPHA / BRAVO | Commandement |
|---|:---:|:---:|:---:|
| Consultation de son propre dossier | ✅ | — | — |
| Inscription aux entraînements U0 | ✅ | — | — |
| Gestion des dossiers | ❌ | ✅ | ✅ |
| Évaluations et observations | ❌ | ✅ | ✅ |
| Programmation et présences | ❌ | ✅ | ✅ |
| Décisions finales du cursus | ❌ | ❌ | ✅ |
| Import historique et archivage | ❌ | ❌ | ✅ |

Le commandement correspond au Commandant ALPHA et au Master Chief BRAVO. Les autorisations sont vérifiées selon les rôles Discord, côté serveur.

## ⚙️ Infrastructure technique

- Deux Cloudflare Workers : `intf-discord-bot` et `intf-management`.
- Liaison interne Service Binding `INTF_BOT` vers l'API du bot.
- Stockage persistant via Durable Objects, sans duplication de la base de données.
- Connexion Discord Gateway, reconnexion automatique, tâches Cron et alarmes.
- Génération graphique dynamique via Resvg WASM.
- Gestion des limitations API Discord et mise en cache.
- Déploiement automatique du bot depuis GitHub ; déploiement du portail via Cloudflare.
- Aucun ordinateur dédié nécessaire.

## 📂 Architecture du projet

Structure historique documentée du bot et du portail Management. Les fichiers et services ajoutés pour Academy et les débriefings ne sont pas détaillés ici faute de vérification du code actuel.

| Fichier | Fonction |
|---|---|
| `src/index.js` | Bot principal, RH et liaison API Management |
| `src/operations.js` | Opérations, votes et rappels |
| `src/training.js` | Instruction, entraînements, évaluations et archives |
| `src/render-init.js` | Initialisation graphique |
| `welcome.png` / `leave.png` | Visuels RH |
| `briefing.png` | Salle de briefing |
| `training.png` | Visuel des entraînements |
| `intf-logo.png` | Logo officiel |
| `BarlowCondensed-Bold.ttf` | Police graphique |
| `wrangler.toml` | Configuration du bot Cloudflare |
| `package.json` | Dépendances |
| `README.md` | Documentation |
| `worker.js` (Worker séparé) | Portail INTF Management et authentification |

## 🔒 Sécurité

- Token Discord et secret OAuth2 stockés dans Cloudflare Secrets, jamais dans le dépôt public.
- Authentification OAuth2, cookies de session sécurisés et contrôle des origines des requêtes d'écriture.
- Vérification des rôles et restriction des actions administratives.
- Conservation des données lors des déploiements et protection contre les doublons.
- Ne jamais publier les secrets ni les données individuelles des candidats dans le dépôt GitHub.

## 📜 Historique des versions

| Version | Évolution principale |
|---|---|
| V1.0 | Création du bot |
| V1.1 | Accueil et attribution automatique des rôles |
| V1.2 | Gestion des départs |
| V1.3 | Planning opérationnel |
| V1.4 | Votes interactifs et répartition des unités |
| V1.5 à V1.5.7 | Briefing militaire dynamique et immersif |
| V1.6 à V1.6.1 | Centre d'instruction et dossiers U0 |
| V1.6.2 | Gestion des entraînements |
| V1.7 à V1.8.1 | Portail Management, authentification et consultation |
| V1.9 à V1.9.1 | Évaluations depuis le portail et rapports Discord |
| V1.10 à V1.10.1 | Évolutions de la gestion web |
| V1.11 à V1.11.3 | Centralisation web, rapports militaires et ajustements des rappels |
| V1.12 | Importation des anciens dossiers U0 |
| V1.12.1 | Arrêt des fiches de progression Discord et nettoyage ciblé |
| V1.12.2 | Adaptation mobile du portail |
| V1.12.3 | Pseudos Discord dans l'historique des évaluations |
| Évolutions du 11/12/2026 | Academy, qualifications, grades, synchronisation du site et débriefings |

## 📌 État des fonctionnalités

| Système | Statut |
|---|---|
| Ressources humaines | 🟢 Opérationnel |
| Votes et briefings opérationnels | 🟢 Opérationnel |
| Rappels opérationnels | 🟠 Surveillance |
| Portail et évaluations U0 | 🟢 Fonctionnement testé |
| Entraînements et rapports militaires | 🟠 Validation continue |
| Import historique | 🟠 Validation continue |
| Nettoyage des fiches Discord | 🟠 À vérifier après déploiement |
| Interface mobile | 🟠 Tests Android/iPhone à réaliser |
| Historique nominatif | 🟠 À vérifier après déploiement |
| Connexion de certains membres | 🟠 Diagnostic en cours |
| INTF Academy et écoles de spécialisation | 🟢 Déploiement signalé |
| Grades et qualifications sur le site | 🟠 Synchronisation à vérifier sur toutes les fiches |
| Débriefing web | 🟠 Déploiement signalé, tests à poursuivre |
| Message Discord d’accès au débriefing | 🟠 Intégration à confirmer |

## 🔮 Développements futurs

- Finalisation des candidatures aux écoles et automatisation du parcours de spécialisation.
- Génération automatique des diplômes et approfondissement du suivi des qualifications.
- Extension de la gestion des promotions, carrières et dossiers militaires des unités.
- Tickets, modération et sanctions.
- Statistiques avancées du personnel.
- Consolidation de la synchronisation avec le site officiel et automatisation de la création des nouvelles fiches.
- Centralisation progressive des fonctionnalités des bots externes.

---

**Un seul bot. Une infrastructure unifiée. Une seule identité.**

Développé exclusivement pour l'International Nations Task Force.

© 2026 International Nations Task Force — Tous droits réservés.


## Intégration COMMAND — V0.6.7
Portail central : https://command.intf-rp-officiel.com/
Les liens des modules utilisent les domaines officiels. Les panneaux permanents sont actualisés sur place. Les anciens messages ponctuels ne sont pas migrés. Les liens Academy avec paramètres peuvent nécessiter de sélectionner à nouveau la rubrique après authentification.


## V0.6.7a — COMMAND Integration
Domaines officiels, boutons COMMAND complémentaires, actualisation des panneaux existants. Les liens dédiés sont conservés pour préserver les destinations. Les anciens messages ponctuels ne sont pas migrés.
