# 🎖️ INTF — DISCORD BOT & MANAGEMENT SYSTEM

### INTERNATIONAL NATIONS TASK FORCE
**AUTOMATED MILITARY MANAGEMENT & COMMUNICATION SYSTEM**

![Version](https://img.shields.io/badge/BOT-1.2.3-gold)
![Command](https://img.shields.io/badge/COMMAND-V1.1-gold)
![Status](https://img.shields.io/badge/STATUS-BETA_VALIDATION-orange)
![Discord](https://img.shields.io/badge/Discord-Bot-5865F2)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F38020)
![Hosting](https://img.shields.io/badge/HOSTING-24%2F7-blue)
![Security](https://img.shields.io/badge/AUTH-CENTRALIZED_SSO-green)

**Documentation actualisée — 27 décembre 2026**


## V1.2.0 — Mise à jour du 27/12/2026

**Bot uniquement :** aucun changement dans RH, COMMAND ou les autres Workers.
Voir [MAJ-V1.2.0.md](MAJ-V1.2.0.md) pour le déploiement, les nouveaux seuils et les commandes de secours.

## Écosystème INTF — référentiel commun

**Documentation synchronisée : 23 décembre 2026.** Les versions sont indépendantes ; elles ne constituent pas une version unique de la suite. Les versions de référence ne prouvent pas la version effectivement déployée.

| Module | Version documentée | Accès | Fonction / validation |
|---|---|---|---|
| COMMAND | V1.1 | https://command.intf-rp-officiel.com/ | SSO, Tactical Map ; validation globale |
| Discord Bot | 1.2.3 | — | Présences, recrutement, security ; validation Discord requise |
| RH | V1.3.4 | https://rh.intf-rp-officiel.com/ | Version affichée dans le code RH ; UUID et distinctions |
| Academy | V0.7.7g (référence) | https://academy.intf-rp-officiel.com/ | Dernière version documentée ; version déployée à confirmer |
| Management U0 | Non confirmée | https://management.intf-rp-officiel.com/ | Instruction |
| Rapports | Non confirmée | https://rapports.intf-rp-officiel.com/ | Registre opérationnel |
| Operations | V1.0 | https://operations.intf-rp-officiel.com/ | Publication de bout en bout à vérifier |
| Tactical Map | V1.4.3 | https://map.intf-rp-officiel.com/ | Correctifs GM et sauvegarde ; tests requis |
| Presence | V0.3 | — | Activation RPC effective à confirmer |
| Website | Non confirmée | https://www.intf-rp-officiel.com/ | Synchronisation publique à vérifier |

```mermaid
flowchart TD
  Discord -->|OAuth2| Command[INTF COMMAND]
  Command --> RH
  Command --> Academy
  Command --> U0[Management U0]
  Command --> Rapports
  Command --> Operations
  Command --> Map[Tactical Map]
  Command -->|SecurityAPI| Bot[Discord Bot]
  Operations -->|OperationsAPI| Bot
  Bot -->|DistinctionsAPI| RH
  Bot -->|PresenceAPI| Presence
  Presence -->|SFTP lecture| Arma[Arma Reforger / GTX]
  Bot <--> Discord
  RH --> Site[Website]
  Academy --> Site
  Rapports --> Site
  Operations -->|API publique| Site
  Map -. Export image briefing .-> Operations
```

Les flèches représentent les intégrations documentées ou prévues, pas une preuve de fonctionnement en production. COMMAND distribue les accès ; chaque module contrôle ses permissions. RH est la référence des identités et distinctions, Academy des qualifications, le bot des votes Discord, Presence des observations de connexion et Operations des briefings. Le site ne consomme que les données publiques autorisées.

### Déploiement coordonné et contrôles

En règle générale, déployer les fournisseurs RPC avant leurs consommateurs : RH et Presence avant le bot, bot avant Operations et COMMAND (SecurityAPI), Tactical Map avant COMMAND. Exception pour cette migration Kova : déployer le bot V1.2.2 rétrocompatible avant Presence V0.3. Les dépendances réciproques existantes doivent rester configurées. Conserver les secrets, migrations, bases et bindings ; inscrire les variables et bindings non secrets dans Wrangler pour éviter leur disparition lors des déploiements GitHub. Vérifier Ready, les logs et un parcours fonctionnel réel. Ne jamais publier les UUID Arma, tokens ou données RH privées.

Points ouverts communs : statistiques mensuelles dans #stat-serveur, pointage avec identité RH liée, activation réelle de PresenceAPI, publication des briefs sur le site, sauvegarde GM de la carte, limitation Spotify HTTP 429. Les tests de production restent nécessaires.


---

## Briefing V1.2

Présentation Discord compacte, miniature du plan et lien vers le visuel complet. Publication et actualisation existantes conservées.

## 🎯 Présentation

INTF Discord Bot est le bot Discord officiel de l'International Nations Task Force (INTF), communauté Semi-Milsim / Semi-RP évoluant sur Arma Reforger.

Développé exclusivement pour les besoins de l'organisation, il assure l'automatisation des communications, du recrutement, de l'instruction et de la gestion opérationnelle.

Le bot constitue le lien entre le serveur Discord, le site Internet officiel et les différents services de management de l'INTF.

Depuis l'intégration d'INTF COMMAND, l'écosystème repose sur une authentification centralisée et une distribution des accès selon les rôles et habilitations de chaque membre.

**Un seul bot. Une infrastructure unifiée. Un seul commandement.**

---

## 🌐 Accès officiels

| Service | Adresse |
|---|---|
| 🛡️ INTF COMMAND | [command.intf-rp-officiel.com](https://command.intf-rp-officiel.com/) |
| 🌍 Site Internet | [www.intf-rp-officiel.com](https://www.intf-rp-officiel.com/) |
| 👥 Ressources humaines | [rh.intf-rp-officiel.com](https://rh.intf-rp-officiel.com/) |
| 🎓 Academy | [academy.intf-rp-officiel.com](https://academy.intf-rp-officiel.com/) |
| 🪖 Management U0 | [management.intf-rp-officiel.com](https://management.intf-rp-officiel.com/) |
| ⚔️ Opérations | [operations.intf-rp-officiel.com](https://operations.intf-rp-officiel.com/) |
| 📋 Rapports | [rapports.intf-rp-officiel.com](https://rapports.intf-rp-officiel.com/) |

INTF COMMAND constitue le point d'entrée principal des services internes.

Les rapports opérationnels sont également accessibles directement depuis COMMAND :

[Accéder au registre des rapports](https://command.intf-rp-officiel.com/rapports)

---

## 🏛️ Architecture générale

L'écosystème INTF repose sur plusieurs services indépendants, connectés entre eux.

```mermaid
flowchart TD
    A[Serveur Discord INTF] <--> B[INTF Discord Bot]
    A --> C[Discord OAuth2]
    C --> D[INTF COMMAND]
    D --> E[INTF RH]
    D --> F[INTF Academy]
    D --> G[Management U0]
    D --> H[INTF Rapports]
    D --> I[INTF Operations]
    B <--> E
    B <--> F
    B <--> G
    B <--> H
    B <--> I
    B --> P[INTF Presence]
    P --> Q[Serveur Arma Reforger]
    I --> J
    E --> J[Site officiel INTF]
    F --> J
```

### Répartition des responsabilités

| Discord Bot | INTF COMMAND |
|---|---|
| Accueil des membres | Authentification centralisée |
| Attribution des rôles | Distribution des accès |
| Notifications | Tableau de bord |
| Messages permanents | Accès aux services |
| Sondages opérationnels | Identification RP |
| Rappels automatiques | Gestion des sessions |
| Publications des rapports | Contrôle des permissions |
| Interactions communautaires | Navigation entre les modules |

Les différents services conservent leurs propres responsabilités et leurs données persistantes.

---

## 👥 Ressources humaines

**Statut : 🟢 Opérationnel**

### Accueil des membres

- Détection automatique des nouveaux membres.
- Attribution du rôle de recrutement.
- Publication d'un message de bienvenue.
- Génération d'un visuel personnalisé.
- Intégration de l'avatar Discord.
- Affichage du pseudonyme.
- Identité graphique militaire INTF.

### Départs

- Détection automatique des départs.
- Publication d'un message personnalisé.
- Conservation des informations historiques selon les procédures RH.

### Recrutement

- Accès au portail de candidature.
- Publication des nouvelles candidatures.
- Notifications aux responsables habilités.
- Traitement des candidatures.
- Acceptation ou refus.
- Identification du responsable de validation.
- Archivage des candidatures.
- Création automatisée des fiches individuelles après validation.
- Synchronisation avec les services RH.

### Gestion du personnel

Le portail INTF RH permet aux personnels habilités de gérer :

- Identités RP.
- Matricules.
- Portraits officiels.
- Grades et promotions.
- Rétrogradations.
- Affectations aux unités.
- Transferts.
- Absences.
- Départs.
- Discipline.
- Historique des carrières.
- Archivage des dossiers.
- Traçabilité des décisions.

Les décisions sensibles restent soumises aux habilitations et aux validations humaines prévues par le service RH.

---

## ⚔️ Gestion opérationnelle

**Statut : 🟢 Opérationnel via Discord**

Le bot assure actuellement la planification hebdomadaire et la gestion des disponibilités opérationnelles.

### Planning hebdomadaire

- Publication des sept sondages le lundi entre 08h00 et 08h10 (Europe/Paris). Annonce d’ouverture après publication des sept sondages. Validation du prochain cycle hebdomadaire requise.
- Planning du lundi au dimanche.
- Opération principale LORE le mercredi.
- Opérations secondaires selon les besoins.
- Sessions LORE complémentaires.
- Actualisation dynamique des inscriptions.
- Identification des jours sans opération.

### Inscriptions interactives

Trois choix sont proposés aux membres :

- 🟢 Disponible
- 🔴 Absent
- 🟠 Incertain

Les inscriptions sont réparties entre :

- Game Masters.
- Unité ALPHA.
- Unité BRAVO.
- Unité ZÉRO — U0.

Les Game Masters peuvent apparaître dans leur unité respective sans être comptabilisés deux fois dans l'effectif total.

### Briefing opérationnel

- Salle de briefing immersive.
- Écran géant dynamique.
- Affichage des effectifs.
- Actualisation après chaque vote.
- Affichage nominatif des absents.
- Affichage nominatif des membres incertains.
- Boutons interactifs.
- Visuels adaptés au contenu.
- Confirmation ou annulation selon la validation individuelle des Game Masters disponibles.

### Cycle opérationnel

Toutes les heures sont exprimées selon le fuseau Europe/Paris.

| Heure | Action |
|---|---|
| Lundi — 08h00–08h10 | Publication des sept sondages puis annonce d’ouverture |
| 12h00 | Rappel des disponibilités |
| 17h00 | Demande personnelle de confirmation dans le salon GM |
| 18h00 | Annonce de l’opération selon les confirmations GM reçues |
| 20h30 | Rappel aux participants inscrits |
| 21h00 | Début prévu et clôture des inscriptions |

### Statistiques des votes

**Correctif du 23 décembre :** actualisation par créneau de 15 minutes et restauration du message supprimé ; appel interne depuis le bot pour éviter l’erreur RPC externe `statisticsTick`. Publication effective à vérifier dans `#stat-serveur`.

- Suivi mensuel des disponibilités.
- Historique des inscriptions.
- Répartition des participants par unité.
- Suivi de la présence des Game Masters.

Le module web [INTF Operations](https://operations.intf-rp-officiel.com/) est intégré à COMMAND. Les votes Discord restent la source des disponibilités. Les GM et fondateurs gèrent les briefings, les membres consultent les briefings publiés. La publication Discord et site officiel est intégrée ; sa validation de bout en bout reste à confirmer. Les disponibilités ne constituent pas une preuve de présence en jeu.

---

## 📊 INTF PRESENCE — Pointage réel Arma Reforger

**Statut : 🟠 Intégré au code, validation en production en attente.**

Le suivi des connexions est distinct des votes Discord. Le bot interroge le service `intf-presence-test` via `PresenceAPI.snapshot({acceptPartial:true})` et rapproche les identifiants des membres avec les UUID Arma renseignés dans RH.

- Échantillonnage via les cycles du bot ; pointages de référence à 21h00 et 22h00, heure de Paris.
- Fenêtre de publication et de rattrapage jusqu’à 22h10.
- Première présence observée et bilan nominatif dans le salon privé `#stat-serveur` (`1579829545823895732`).
- Distinction entre présence observée, non observée, identité non liée et résultat indéterminé.
- Une absence d’observation ne prouve pas une absence en jeu ; les votes restent inchangés.
- Correspondances récupérées via `INTF_RH_DISTINCTIONS.presenceMapping()` ; `PRESENCE_ID_MAP` constitue une configuration manuelle lorsque la liaison RH n’est pas utilisée.
- UUID à renseigner dans les fiches RH, sans publication sur le site ni dans les annonces publiques.

Depuis V1.2.2, Presence V0.3 fournit les observations de `KovaAdminTools_Staff.json`. Cette source est **partielle** : seuls les UID de session visibles sont rapprochés avec RH. Les joueurs non visibles restent indéterminés, même avec des relevés réguliers. Le format historique Server Admin Tools est toujours accepté. Voir `PRESENCE-SETUP.md` pour le déploiement et les contrôles.

Le dernier avertissement « configuration inactive ou invalide » a été observé après disparition des variables et bindings lors du déploiement GitHub. La configuration permanente ci-dessous doit être déployée puis testée avec au moins une identité liée.

## 🎖️ Distinctions militaires

**Statut : 🟠 Synchronisation intégrée, contrôle après redéploiement requis.**

RH constitue la source des distinctions. Le bot synchronise les huit rôles de médailles et le rôle d’en-tête, retire les rôles devenus obsolètes et publie les changements dans le salon dédié. Le cycle est limité à environ deux minutes. Le service `INTF_RH_DISTINCTIONS` utilise l’entrypoint `DistinctionsAPI` et sa méthode `snapshot()`. Les distinctions en jeu restent une évolution distincte.

---

## 🪖 Centre d'instruction — UNITÉ ZÉRO

**Statut : 🟢 Opérationnel**

Le centre d'instruction assure le suivi des recrues jusqu'à leur intégration au sein des unités opérationnelles.

La gestion est centralisée dans INTF Management, tandis que Discord assure les notifications et les publications nécessaires.

### Dossiers individuels

- Création des dossiers U0.
- Rattachement au forum Discord.
- Protection contre les doublons.
- Identification RP.
- Suivi du statut.
- Progression individuelle.
- Évaluations par compétence.
- Observations des instructeurs.
- Historique des évaluations.
- Synthèse finale.
- Archivage et restauration.
- Consultation individuelle sécurisée.

### Programme d'instruction

| Bloc | Intitulé | Compétences |
|---|---|---:|
| 01 | Socle opérationnel | 5 |
| 02 | CQB | 10 |
| 03 | Compétences | 8 |
| 04 | Opération Zéro | 18 |
| 05 | SERE Zéro | 8 |
| 06 | Test d'autonomie | 12 |
| 07 | Synthèse finale | 7 |
| | **TOTAL** | **68** |

### Système d'évaluation

| Niveau | Signification | Valeur |
|---|---|---:|
| 🟢 A | Autonome | 100 |
| 🔵 O | Opérationnel | 75 |
| 🟠 E | En apprentissage | 50 |
| ⚪ NE | Non évalué | Exclu du score |

### Calcul des résultats

- Progression : proportion des compétences évaluées sur le total.
- Score : moyenne des compétences évaluées.
- Seuil d'acquisition d'un bloc : 75/100.
- Toutes les compétences doivent être évaluées avant la clôture du bloc.
- Génération de rapports militaires avec résultats et observations.

Les décisions finales du cursus sont réservées au Commandant ALPHA ou au Master Chief BRAVO, conformément aux habilitations prévues.

### Protection des évaluations

Les recrues peuvent consulter leur propre progression, mais ne peuvent pas :

- Modifier leurs notes.
- Modifier leurs observations.
- Valider leurs compétences.
- Clôturer leurs blocs.
- Modifier les dossiers des autres membres.
- Prononcer leur propre validation finale.

Les contrôles sont appliqués côté serveur.

### Importation des anciens dossiers

- Import réservé au commandement.
- Identification par identifiant Discord.
- Analyse des anciens posts du forum.
- Aperçu avant confirmation.
- Conservation des résultats historiques.
- Distinction entre résultats historiques et scores recalculés.
- Importation des anciens membres U0.
- Conservation des messages d'origine.
- Conservation des liens vers les pièces jointes.

Les informations présentes uniquement dans les images nécessitent une vérification manuelle.

### Gestion des anciennes publications

Les publications automatiques de progression sur Discord ont été remplacées par la consultation depuis le portail Management.

Le nettoyage des anciennes fiches est ciblé afin de préserver les rapports, les messages historiques et les fils archivés ou verrouillés.

---

## 📅 Gestion des entraînements U0

**Statut : 🟢 Fonctionnel — validation continue**

### Programmation

- Création d'entraînements individuels.
- Création d'entraînements collectifs.
- Sélection des candidats.
- Sélection du module.
- Date et heure.
- Durée.
- Objectifs pédagogiques.
- Identification de l'instructeur responsable.

### Automatisation Discord

- Publication dans le salon Formation U0.
- Génération d'un visuel militaire.
- Notification du rôle U0 ou des candidats concernés.
- Votes interactifs.
- Actualisation des participants.
- Rappel H-24.
- Rappel H-30 minutes.

### Administration

- Modification des entraînements.
- Annulation des sessions.
- Validation des présences réelles.
- Suivi des participants.

Le système fonctionne indépendamment des événements natifs Discord.

---

## 🎓 INTF ACADEMY

**Statut : 🟢 Opérationnel**

INTF Academy assure la gestion des formations et spécialisations des opérateurs ALPHA et BRAVO.

### Gestion des écoles

- Création des écoles.
- Description des formations.
- Définition des prérequis.
- Modules pédagogiques.
- Critères de validation.
- Gestion des instructeurs titulaires.
- Gestion des instructeurs suppléants.
- Restrictions selon les unités.
- Gestion des habilitations.

### Gestion des formations

- Demandes individuelles.
- Notifications aux instructeurs.
- Organisation des sessions.
- Inscriptions.
- Évaluations.
- Validation des compétences.
- Attribution des qualifications.
- Suivi des certifications.
- Historique individuel.
- Synchronisation avec les profils RP.

### Exemples de spécialisations

- Pilote hélicoptère.
- Pilote avion.
- Breaching.
- Tireur de précision.
- Gunner.
- Génie.
- Drone, selon les restrictions d'unité.
- Médecin opérationnel.

Les qualifications affichées sur le site officiel utilisent leur intitulé, sans afficher inutilement le nom de l'école.

Depuis Academy V0.7.7g, les identités RP publiées sont récupérées depuis RH via `INTF_RH_IDENTITY` (entrypoint `CommandIdentity`). Les identifiants Discord et les qualifications existantes sont conservés. Les six tests de synchronisation ont été validés.

### Classements CQB

- Classements individuels.
- Classements collectifs.
- Enregistrement des performances.
- Suivi des records.

### Permissions Academy

Un opérateur peut demander une formation sans disposer des droits d'un instructeur.

Les évaluations, validations et modifications des écoles sont réservées aux personnels habilités.

L'authentification centralisée par COMMAND ne supprime pas les restrictions propres à Academy.

---

## 📋 Rapports opérationnels

**Statut : 🟢 Opérationnel**

Le système de rapports est intégré à INTF COMMAND.

### Fonctionnalités

- Rédaction des comptes rendus.
- Création de brouillons.
- Identification des auteurs.
- Enregistrement des informations de mission.
- Consultation des rapports autorisés.
- Publication sur Discord.
- Historique des rapports.
- Archivage.
- Consultation des rapports publiés.
- Gestion des permissions de rédaction.
- Administration réservée aux personnels habilités.

### Intégration Discord

Le bot prévoit un panneau permanent permettant d'accéder au registre des rapports.

Les rapports peuvent être publiés dans les salons Discord dédiés selon les procédures existantes.

L'actualisation du panneau permanent reste à confirmer après le dernier déploiement.

---

## 🌍 Synchronisation avec le site officiel

Les différents services de management assurent la liaison avec les fiches publiques du site Internet INTF.

### Informations synchronisées

- Identité RP.
- Portrait officiel.
- Matricule.
- Grade.
- Unité.
- Affectation.
- Qualifications.
- Spécialisations.

La création automatisée des nouvelles fiches individuelles est intégrée au parcours de recrutement.

Les dossiers administratifs privés et les évaluations internes ne sont pas destinés à être publiés sur le site officiel.

La cohérence de la synchronisation sur l'ensemble des fiches reste à surveiller.

---

## 🛡️ Intégration INTF COMMAND

**Version COMMAND : V1.1**

Depuis la V0.6.7, COMMAND constitue le point central d'authentification de l'organisation.

### Fonctionnement

1. Le membre ouvre COMMAND ou un lien vers un service.
2. Il s'authentifie via Discord.
3. COMMAND vérifie son identité.
4. Les rôles Discord sont analysés.
5. Les modules autorisés sont identifiés.
6. Une autorisation sécurisée est transmise au service.
7. Le service applique ses propres restrictions internes.

Cette architecture réduit les authentifications répétitives et les sollicitations de l'API Discord.

### Services intégrés

| Service | Intégration COMMAND |
|---|---|
| RH | 🟢 Disponible |
| Recrutement | 🟢 Disponible |
| Academy | 🟢 Disponible |
| Management U0 | 🟢 Disponible |
| Rapports | 🟢 Disponible |
| Opérations | 🟢 Disponible |

### Diagnostic des permissions

[Ouvrir le diagnostic COMMAND](https://command.intf-rp-officiel.com/diagnostic-acces)

Le diagnostic permet de consulter les rôles reconnus et les autorisations du compte connecté.

---

## 🤖 Panneaux permanents Discord

**Version technique du paquet : 1.1.0 — historique fonctionnel V0.8.0c et correctifs du 23 décembre 2026.**

Les salons spécialisés sont conservés afin de préserver l'organisation du serveur Discord.

| Panneau | Destination |
|---|---|
| Bureau des instructeurs | INTF Academy |
| Demandes de formation | Academy — Demandes |
| Inscriptions aux formations | INTF Academy |
| Classements CQB | Academy — CQB |
| Bureau des instructeurs U0 | INTF Management |
| Dossiers individuels U0 | INTF Management |
| Rapports opérationnels | COMMAND — Rapports |
| Déposer une candidature | INTF RH |
| Administration du recrutement | INTF RH |
| Anniversaires | Formulaire Discord privé |

### Évolutions de la V0.6.7a

- Intégration des domaines officiels.
- Remplacement des anciennes adresses Workers dans les liens concernés.
- Ajout des boutons INTF COMMAND.
- Conservation des liens spécialisés.
- Actualisation prévue des panneaux existants.
- Préservation des salons et de leur organisation.
- Préservation des fonctionnalités opérationnelles.

### État actuel

La V0.7.9a ajoute le mode de simulation ; sa validation Discord reste à effectuer.

L'actualisation automatique des messages permanents reste à finaliser et à vérifier en production.

Les anciens messages ponctuels ne sont pas automatiquement migrés. Certains liens Academy avec paramètres peuvent nécessiter de sélectionner à nouveau la rubrique après authentification.

---

## 🎂 Vie communautaire — Anniversaires

**V0.7.8 / V0.7.8a — panneau et interactions validés ; annonce quotidienne à confirmer.**

Le panneau permanent du salon anniversaire (`1432309234736959618`) propose les boutons Enregistrer / Modifier et Supprimer. Le formulaire accepte JJ/MM ou JJ/MM/AAAA ; seuls le jour et le mois sont stockés avec l'identifiant Discord dans le Durable Object existant. Inscription volontaire, réponses privées, suppression possible à tout moment et au départ du serveur.

| Commande | Accès |
|---|---|
| `/anniversaire` | Membres |
| `/anniversaire-supprimer` | Membres |
| `/anniversaire-liste` | Administrateurs Discord, réponse privée |

Annonce à partir de 08h00 Europe/Paris, rattrapage le même jour, protection contre les doublons, 29 février célébré le 28 les années non bissextiles. Panneau épinglé et vérifié environ toutes les cinq minutes ; restauration si supprimé. Permissions de lecture, historique, envoi, intégration de liens et épinglage nécessaires. Aucun nouveau binding.

## 🛡️ INTF SECURITY — Modération Discord

**V0.7.9 — déploiement lancé, tests Discord à effectuer.**

| Détection | Seuil | Action prévue par le code |
|---|---|---|
| Flood | 8 messages en 5 s | Suppression et timeout 5 min |
| Spam répétitif | 4 messages identiques en 15 s | Suppression et timeout 10 min |
| Spam multisalon | Même message dans 3 salons en 20 s | Suppression et timeout 30 min |
| Mentions abusives | 5 mentions utilisateur ou everyone | Suppression et alerte |
| Compte récent | Moins de 7 jours | Alerte uniquement |
| Raid | 5 arrivées en 30 s | Alerte uniquement |
| Invitations et liens cadeaux Discord | Motifs détectés | Alerte pour vérification humaine |

Les alertes sont publiées dans `1338802709213478963` avec mention des rôles Fondateur (`1338461395443908711`) et Admin (`1357259886110572564`). Les messages indiquent le membre, le motif, l'âge du compte, l'activité et le résultat des actions automatiques. Boutons Bannir, Expulser, Prolonger (10, 30, 60 ou 1440 minutes) et Lever la sanction avec confirmation privée et contrôle des rôles. Les interventions sont journalisées séparément, sans modification de l'alerte initiale. Aucun bannissement automatique. Les rôles protégés, bots et webhooks sont exclus de la détection des messages ; le salon de modération est également exclu. Les fenêtres de détection utilisent des empreintes du texte normalisé, avec limitation des alertes répétées.

### Prérequis et limites

- Server Members Intent et Message Content Intent activés dans Discord Developer Portal (configuration confirmée).
- Permissions Discord : voir les salons, lire l'historique, gérer les messages, exclure temporairement, expulser, bannir, envoyer des messages et intégrer des liens ; hiérarchie du bot supérieure aux membres modérés.
- Aucun nouveau binding ou secret. Le stockage existant conserve les incidents et interventions.
- Détection de liens heuristique : pas de vérification de réputation ni de garantie anti-phishing. Pas de quarantaine automatique ni de blocage automatique des raids.
- Vérifier les faux positifs, les permissions et les actions sur un compte de test avant validation en production. La modération Discord reste distincte de la discipline RP. Interface SECURITY dans COMMAND à développer.

## V0.7.9a — Security Test Mode
Commande `/security-test` dans le salon de modération, réservée aux rôles Fondateur et Admin (contrôle côté serveur). Scénarios fictifs : spam multisalon, flood, compte récent, lien suspect et raid. Les alertes mentionnent les deux rôles et les boutons permettent une confirmation simulée. Aucun compte réel ciblé, aucune suppression de message ni sanction Discord. Les tests ne valident pas la détection réelle ni les permissions de sanction. Aucun nouveau binding. Validation Discord à effectuer.

## 📡 INTF MEDIA

Notifications Twitch, Spotify et TikTok via `src/media.js`. Configuration documentée dans `MEDIA-SETUP.md` et `MEDIA-V1.1.md`. Les sources non configurées sont ignorées ; les jetons TikTok nécessitent un renouvellement manuel. Les annonces Twitch peuvent être actualisées à la fin du live. Les limitations API externes restent à surveiller, notamment Spotify HTTP 429 observé les 16 et 23 décembre. Respect de Retry-After, espacement des requêtes et isolation des erreurs : améliorations à vérifier ou à intégrer, non validées à ce jour. Ne jamais publier les secrets.

---

## 🔐 Hiérarchie et autorisations

La sécurité repose sur les rôles Discord, l'authentification COMMAND et les restrictions propres à chaque service.

| Fonctionnalité | U0 | Opérateur | Instructeur habilité | Commandement habilité |
|---|:---:|:---:|:---:|:---:|
| Accès COMMAND | ✅ | ✅ | ✅ | ✅ |
| Consultation du dossier personnel | Selon droits | Selon droits | Selon droits | Selon droits |
| Inscription aux entraînements U0 | ✅ | — | Selon droits | Selon droits |
| Demande de formation Academy | ❌ | ✅ | ✅ | Selon droits |
| Rédaction des rapports | ❌ | Selon droits | Selon droits | Selon droits |
| Modification des notes U0 | ❌ | ❌ | Selon droits | Selon droits |
| Évaluations des formations | ❌ | ❌ | Selon droits | Selon droits |
| Gestion des écoles | ❌ | ❌ | Selon droits | Selon droits |
| Programmation des entraînements | ❌ | ❌ | Selon droits | Selon droits |
| Décisions finales U0 | ❌ | ❌ | ❌ | Selon habilitation |
| Importation historique U0 | ❌ | ❌ | ❌ | Selon habilitation |
| Archivage administratif | ❌ | ❌ | ❌ | Selon habilitation |

Cette matrice présente les principes généraux d'autorisation. Les droits effectifs dépendent des rôles et des habilitations spécifiques.

L'accès à un module ne donne pas automatiquement le droit de modifier ses données.

Les permissions RH font l'objet de restrictions administratives distinctes.

---

## ⚙️ Infrastructure technique

L'écosystème fonctionne entièrement dans le cloud, sans nécessiter d'ordinateur dédié.

### Technologies

- Cloudflare Workers.
- Cloudflare Workers Builds.
- Cloudflare Durable Objects.
- Cloudflare D1.
- Cloudflare KV.
- Cloudflare Service Bindings.
- Cloudflare Cron Triggers.
- Discord Gateway.
- Discord API.
- Discord OAuth2.
- Discord Webhooks.
- Single Sign-On.
- JavaScript.
- HTML5.
- CSS3.
- Resvg WASM.
- GitHub.
- Wrangler.

### Services principaux

| Service | Responsabilité |
|---|---|
| intf-discord-bot | Automatisations Discord |
| intf-presence-test | Source des observations de connexion Arma Reforger |
| intf-command | Authentification centralisée |
| INTF RH | Gestion du personnel |
| INTF Academy | Formations et qualifications |
| intf-management | Instruction U0 |
| intf-operations | Briefings et calendrier opérationnel |
| intf-rapports | Rapports opérationnels |
| INTF Website | Présentation et fiches publiques |

### Fonctionnement autonome

- Connexion persistante à Discord Gateway.
- Reconnexion automatique.
- Gestion des alarmes.
- Tâches planifiées.
- Stockage persistant.
- Génération graphique dynamique.
- Gestion des limitations API Discord.
- Mise en cache des informations.
- Conservation des données lors des déploiements.

---

## 📂 Architecture du dépôt

Structure historique principale du bot :

| Fichier | Fonction |
|---|---|
| `src/index.js` | Bot principal, RH et interfaces de communication |
| `src/operations.js` | Opérations, votes et rappels |
| `src/training.js` | Instruction, entraînements et évaluations |
| `src/birthday.js` | Anniversaires et panneau permanent |
| `src/security.js` | Détection et interventions de modération |
| `src/media.js` | Notifications Twitch, Spotify et TikTok |
| `src/presence.js` | Pointage réel et synchronisation RH |
| `src/presence-logic.js` | Logique de rapprochement et de présence |
| `src/distinctions.js` | Synchronisation des distinctions |
| `src/media-filter.js` | Filtrage multimédia Discord |
| `src/tickets.js` | Gestion des tickets |
| `src/render-init.js` | Initialisation graphique |
| `welcome.png` | Visuel de bienvenue |
| `leave.png` | Visuel de départ |
| `briefing.png` | Salle de briefing opérationnel |
| `training.png` | Visuel des entraînements |
| `intf-logo.png` | Logo officiel |
| `BarlowCondensed-Bold.ttf` | Police graphique |
| `wrangler.toml` | Configuration Cloudflare |
| `package.json` | Dépendances |
| `README.md` | Documentation |

Les autres services web disposent de leurs propres dépôts et configurations.

Cette liste présente les principaux fichiers historiquement documentés et ne constitue pas un inventaire exhaustif du dépôt actuel.

---

## 🚀 Déploiement

Le bot est déployé automatiquement depuis GitHub vers Cloudflare Workers.

### Déploiement manuel

```bash
npx wrangler deploy
```

### Configuration et stockage

- Conservation des secrets Discord.
- Conservation des identifiants des salons.
- Conservation des identifiants des rôles.
- Conservation des Durable Objects.
- Conservation des bindings existants.
- Conservation des données persistantes.
- Utilisation des domaines officiels.

Le Service Binding historique `INTF_BOT` permet la communication entre le portail Management et le bot.

Les configurations propres à chaque Worker doivent être conservées lors des mises à jour. Les variables non secrètes et les Service Bindings doivent être déclarés dans `wrangler.toml` : les ajouts manuels au tableau de bord ont disparu lors du déploiement du 23 décembre.

### Configuration permanente du bot

```toml
name = "intf-discord-bot"
main = "src/index.js"
compatibility_date = "2026-12-08"

[[durable_objects.bindings]]
name = "DISCORD_BOT"
class_name = "DiscordBot"

[[migrations]]
tag = "v1"
new_sqlite_classes = ["DiscordBot"]

[triggers]
crons = ["* * * * *"]

[observability.logs]
enabled = true
invocation_logs = true

[[rules]]
type = "Data"
globs = ["**/*.png", "**/*.ttf"]
fallthrough = true

[vars]
PRESENCE_MODE = "active"
PRESENCE_REPORT_CHANNEL = "1579829545823895732"

[[services]]
binding = "INTF_PRESENCE"
service = "intf-presence-test"
entrypoint = "PresenceAPI"

[[services]]
binding = "INTF_RH_DISTINCTIONS"
service = "intf-rh"
entrypoint = "DistinctionsAPI"
```

Déployer RH avant le bot pour cette mise à jour. Après le statut Ready, vérifier les deux variables, les trois bindings, les logs Cron, les statistiques et le pointage. Le statut Ready ne constitue pas une validation fonctionnelle. Ne jamais placer les secrets dans ce fichier.

---

## 🔒 Sécurité et confidentialité

- Token Discord stocké dans Cloudflare Secrets.
- Secrets OAuth2 protégés.
- Secret SSO partagé protégé.
- Authentification centralisée via COMMAND.
- Cookies de session sécurisés.
- Autorisations limitées dans le temps.
- Contrôle des origines des requêtes d'écriture.
- Vérification des rôles côté serveur.
- Protection des actions administratives.
- Protection des évaluations individuelles.
- Conservation des historiques.
- Protection contre les doublons.
- Confidentialité des UUID Arma et des correspondances Discord/RH ; accès réservé aux personnels habilités.

Aucun secret, token ou dossier administratif privé ne doit être publié dans les dépôts GitHub.

La révocation immédiate de toutes les sessions lors d'une déconnexion générale reste à finaliser.

Les tests fonctionnels réalisés ne constituent pas un audit de sécurité exhaustif.

---

## 📜 Historique des versions

### Historique initial du bot Discord

| Version | Évolution principale |
|---|---|
| V1.0 | Création du bot |
| V1.1 | Accueil et attribution automatique des rôles |
| V1.2 | Gestion des départs |
| V1.3 | Planning opérationnel |
| V1.4 | Votes interactifs et répartition des unités |
| V1.5 à V1.5.7 | Briefing militaire dynamique |
| V1.6 à V1.6.1 | Centre d'instruction U0 |
| V1.6.2 | Gestion des entraînements |
| V1.7 à V1.8.1 | Portail Management et authentification |
| V1.9 à V1.9.1 | Évaluations web et rapports Discord |
| V1.10 à V1.10.1 | Évolutions de la gestion web |
| V1.11 à V1.11.3 | Centralisation web et rappels |
| V1.12 | Importation des anciens dossiers U0 |
| V1.12.1 | Arrêt des fiches de progression Discord |
| V1.12.2 | Adaptation mobile |
| V1.12.3 | Pseudonymes Discord dans les historiques |

### Transition vers l'écosystème COMMAND

| Version / période | Évolution principale |
|---|---|
| 11/12/2026 | Academy, qualifications, grades et débriefings |
| 11–14/12/2026 | Recrutement, fiches individuelles et archivage |
| V0.6.7 | Centralisation de l'authentification COMMAND |
| **V0.6.7a — BOT** | **Domaines officiels, boutons COMMAND et panneaux Discord** |
| **V0.6.7b — COMMAND** | **Diagnostic et rétablissement des accès des membres** |
| V0.7.4 | Publication des briefings Discord et site |
| V0.7.7g — Academy | Synchronisation des identités RH |
| V0.7.8 — BOT | Anniversaires |
| V0.7.8a — BOT | Panneau anniversaire interactif |
| V0.7.9 — BOT | INTF SECURITY |
| V0.7.9a — BOT | Security Test Mode |
| V0.8.0 / V0.8.0c | Security Center et suivi des incidents |
| 23/12/2026 — paquet 1.1.0 | Sondages, statistiques, pointage RH, configuration persistante |

La numérotation historique V1.x du bot est conservée à titre documentaire. Les versions récentes utilisent la nomenclature de l'écosystème INTF COMMAND.

---

## 📊 État actuel des fonctionnalités

| Système | Statut |
|---|---|
| Accueil et départs | 🟢 Opérationnel |
| Attribution des rôles | 🟢 Opérationnel |
| Recrutement | 🟢 Opérationnel |
| Création des fiches individuelles | 🟢 Fonctionnement testé |
| Ressources humaines | 🟢 Opérationnel |
| Planning hebdomadaire | 🟠 Correctif déployé — prochain lundi à vérifier |
| Statistiques mensuelles des votes | 🟠 Correctif RPC — publication à vérifier |
| Présence réelle Arma | 🟠 Configuration et test RH à valider |
| Distinctions RH / Discord | 🟠 Liaison à vérifier après déploiement |
| Spotify | 🟠 HTTP 429 observé |
| Configuration Wrangler permanente | 🟠 Déploiement à confirmer |
| Votes opérationnels | 🟢 Opérationnel |
| Briefings immersifs | 🟢 Opérationnel |
| Rappels opérationnels | 🟠 Surveillance |
| Management U0 | 🟢 Opérationnel |
| Protection des évaluations | 🟢 Tests fonctionnels validés |
| Entraînements U0 | 🟢 Fonctionnel |
| Importation historique | 🟠 Validation continue |
| Academy | 🟢 Opérationnel |
| Demandes de formation | 🟢 Fonctionnement testé |
| Rapports opérationnels | 🟢 Opérationnel |
| Authentification COMMAND | 🟢 Fonctionnement testé |
| Reconnaissance des rôles | 🟢 Fonctionnement testé |
| Restrictions U0 | 🟢 Tests validés |
| Permissions BRAVO | 🟢 Tests validés |
| Domaines officiels | 🟢 Intégrés |
| Compatibilité mobile | 🟢 Fonctionnement testé |
| Boutons COMMAND | 🟠 Déployés, vérification en cours |
| Actualisation des panneaux Discord | 🟠 À finaliser |
| Déconnexion générale immédiate | 🟠 À finaliser |
| Module web Opérations | 🟢 Déployé — publication à vérifier |
| Panneau anniversaire | 🟢 Testé |
| Annonce anniversaire quotidienne | 🟠 À confirmer |
| INTF SECURITY | 🟠 Tests à effectuer |
| Security Test Mode | 🟠 Intégré — validation Discord à effectuer |
| Synchronisation RH / Academy | 🟢 Tests validés |
| Audit de sécurité complet | 🟡 À réaliser |

---

## 📡 Feuille de route

### Phase 1 — Automatisation Discord

- [x] Accueil automatique
- [x] Attribution des rôles
- [x] Messages de départ
- [x] Visuels personnalisés
- [x] Planning hebdomadaire
- [x] Votes interactifs
- [x] Briefings immersifs
- [x] Rappels automatiques
- [x] Gestion des Game Masters

### Phase 2 — Management

- [x] Portail Management U0
- [x] Dossiers individuels
- [x] Évaluations
- [x] Rapports d'instruction
- [x] Gestion des entraînements
- [x] Importation des archives
- [x] Gestion RH
- [x] Recrutement
- [x] Création automatisée des fiches
- [x] Gestion des grades
- [x] Gestion des affectations
- [x] Academy
- [x] Qualifications
- [x] Rapports opérationnels

### Phase 3 — Central Authentication

- [x] Intégration INTF COMMAND
- [x] Authentification centralisée
- [x] Connexion unique SSO
- [x] Domaines officiels
- [x] Distribution des accès
- [x] Diagnostic des permissions
- [x] Tests fonctionnels BRAVO
- [x] Tests fonctionnels U0
- [x] Protection des notes lors des tests
- [ ] Validation exhaustive des habilitations
- [ ] Révocation immédiate des sessions

### Phase 4 — Discord Integration

- [x] Intégration des domaines officiels
- [x] Ajout des boutons COMMAND
- [x] Déploiement du bot V0.6.7a
- [ ] Actualisation effective des panneaux permanents
- [ ] Vérification de tous les liens spécialisés
- [ ] Harmonisation graphique des messages
- [ ] Vérification de l'absence de doublons
- [ ] Finalisation des notifications

### Phase 5 — Operations Management

- [x] Intégration des opérations dans COMMAND
- [x] Calendrier opérationnel web
- [x] Création des missions depuis le portail
- [x] Briefings depuis COMMAND
- [ ] Gestion des groupes opérationnels
- [x] Intégration du code de synchronisation des présences RH
- [ ] Validation du pointage réel en production
- [x] Historique des missions
- [x] Correctif des statistiques mensuelles des votes
- [ ] Validation des statistiques et statistiques opérationnelles avancées

### Phase 6 — Évolutions futures

- [ ] Génération automatique des diplômes
- [ ] Statistiques avancées du personnel
- [x] Module de tickets présent dans le dépôt — validation fonctionnelle à confirmer
- [x] Première version INTF SECURITY
- [ ] Tests de modération en production et amélioration anti-phishing
- [ ] Notifications push
- [ ] Optimisation des performances
- [ ] Tests de charge
- [ ] Audit de sécurité
- [ ] Documentation complète
- [ ] Version stable de l'écosystème COMMAND V1.0

---

## V0.8.0 — SECURITY CENTER

Accès COMMAND `/module/security`, réservé aux rôles Fondateur et Admin, vérifiés en direct par le bot. Historique limité, simulations séparées, configuration des seuils et actions confirmées. Pas de liste temps réel des sanctions actives. Déployer le BOT avant COMMAND. Binding COMMAND `INTF_SECURITY` → `intf-discord-bot`, entrypoint `SecurityAPI`. Tests en production requis.


## V0.8.0c — Incident Tracking
Prise en charge explicite par un administrateur, distincte des sanctions. Journaux avec noms Discord et actions traduites. Les anciennes interventions sont résolues dans la limite de 20 identités par consultation ; identifiant conservé en secours. Aucun nouveau binding. Tests en production requis.

## Filtre multimédia Discord

Salon protégé : `1338547634217947187`. Les messages humains sans lien HTTP(S), média joint ou sticker sont supprimés, y compris après modification. Les bots et webhooks sont exemptés. Avertissement temporaire de 10 secondes, avec nettoyage de secours au prochain cycle du bot. Permissions requises : Voir le salon, Lire les anciens messages, Envoyer des messages, Intégrer des liens, Gérer les messages. Activer Message Content Intent dans le portail Discord. Aucun changement dans INTF Command.


## Briefing Discord — mise à jour
Embed structuré, GM, image jointe et liens de consultation. Le message existant est actualisé via son ID. Le lien visuel ouvre une image fixe, pas une carte interactive.

---

## 👨‍💻 Développement

**INTF OFFICIEL — Pôle développement**

Bot développé exclusivement pour les besoins internes de l'International Nations Task Force.

Infrastructure autonome, modulaire et évolutive.

**Dépôt privé — Utilisation interne.**

---

# INTERNATIONAL NATIONS TASK FORCE

### ONE FORCE. ONE COMMAND. ONE MISSION.

**AUTOMATED MILITARY MANAGEMENT SYSTEM**

© 2026 INTF OFFICIEL — Tous droits réservés.

### Diagnostic présence
Chaque cycle accepté (au maximum une fois par minute) journalise `mapping_ok` (source et nombre de membres liés), puis `snapshot_ok` (joueurs, correspondances et non-correspondances) si le relevé est accepté. `snapshot_not_accepted` indique un relevé non retenu (ancien, répété ou incohérent). Aucun UUID individuel n’est journalisé. Le RPC RH renvoie uniquement les correspondances Discord/Arma, sans unité.

## V1.2.1 — Compatibilité RH V1.3.5
Ajout des RPC privés recruitInspect (lecture état candidature) et recruitCorrect (correction U0 par responsables RH uniquement, avec vérification de l’ancienne identité et reprise idempotente). Aucun binding ni migration à modifier.

## V1.2.2 — Migration KovaAdminTools

- Lecture privée des UUID Kova via PresenceAPI, sans nouveau secret dans le bot.
- Couverture partielle du staff : aucune absence déduite des joueurs non visibles.
- Conservation du rapprochement RH, des horaires, des votes, des embeds privés et des protections existantes.
- Déploiement recommandé : bot V1.2.2, puis Presence V0.3. Tests serveur réels requis.

## V1.2.3 — Confirmation GM à 17h

- Salon GM existant : `1362095294149427301`. Aucun salon créé, aucun changement de permissions ni de configuration Wrangler.
- Les sondages, rappels, inscriptions et horaires de V1.2.2 restent en place. La demande de 17h remplace l’ancien avertissement automatique d’absence de GM.
- De 17h à 18h, un message nominatif par GM ayant voté « Disponible » pour le soir concerné ; les nouveaux votants disponibles dans cette fenêtre peuvent aussi recevoir leur demande. Pas de ping du rôle GM.
- Seul le destinataire, encore GM et ayant voté disponible, peut répondre à son message. Il peut modifier sa réponse avant 18h ; une réponse plus récente prévaut.
- À 18h, au moins une validation positive confirme l’opération ; aucun oui (absence de vote, refus, silence) annule. Le résultat est enregistré et ne change plus après 18h. Le texte d’annulation précise désormais l’absence de confirmation. Les annonces déjà publiées ne sont pas rejouées.
- Les demandes sont conservées dans le Durable Object existant et utilisent des nonces Discord déterministes, tout comme l’annonce de 18h. Aucune migration requise. Les boutons tardifs sont refusés par le bot.
- Déployer le ZIP via la procédure habituelle en conservant secrets et bindings. Vérifier en conditions réelles les permissions du bot dans le salon GM (voir le salon, envoyer des messages) et le parcours de vote avant la première opération.
