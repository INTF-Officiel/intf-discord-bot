# INTF — Présences serveur / votes d'opérations (pilote)
Ce ZIP part de la dernière archive corrigée du bot disponible le 21/12/2026.
Il conserve les modules, les votes, les messages d'opérations, les configurations et les migrations existantes. Aucune réinitialisation de Durable Object. Aucun secret inclus.

## Étape 1 : déposer le code, sans activer la collecte
Remplacer les fichiers du dépôt GitHub intf-discord-bot avec ceux de ce ZIP, selon la procédure habituelle. Le nom et le wrangler.toml du bot sont inchangés. Vérifier que le déploiement est Ready et que ses bindings existants (dont INTF_RH_DISTINCTIONS s'il était présent) restent en place. Ne rien modifier dans le Worker intf-presence-test à cette étape.
Le module reste désactivé tant que PRESENCE_MODE n'est pas active. Les votes et publications ordinaires continuent.

## Étape 2 : à faire après validation d'un vrai joueur (ne pas activer avant)
1. Vérifier que le fichier GTX fournit une identité persistante (pas un numéro de session), que le compteur concorde, et tester connexion, déconnexion, reconnexion. Le pilote V0.2 accepte seulement des clés UUID confirmées. Si le format est différent, corriger la lecture avant d'activer. L'endpoint HTTP /check ne divulgue pas d'identité.
2. Sur le Worker intf-discord-bot, Settings > Bindings, ajouter un service binding **INTF_PRESENCE** vers **intf-presence-test**, entrypoint **PresenceAPI** (pas default). Conserver tous les bindings existants. Ne pas recopier le mot de passe SFTP ni TEST_TOKEN dans le bot.
3. Relier les identités persistantes Arma aux IDs Discord avec une correspondance vérifiée (contrôle RH, pas de correspondance approximative par pseudo). En attendant une intégration RH validée, le secret **PRESENCE_ID_MAP** contient du JSON : {"123456789012345678":"12345678-0000-0000-0000-123456789abc"} (valeurs fictives ; ne pas utiliser). Les doublons et valeurs invalides désactivent la collecte ; les personnes non liées sont "Non lié", jamais "Absent". Ne pas mettre les identités dans GitHub ou le chat public.
4. Si et seulement si les UUID ont été validés : dans le Worker presence, variable **ROSTER_MODE** = confirmed_uuid_keys. Dans le bot, **PRESENCE_MODE** = active. Cette activation lance les lectures à la minute via le cron déjà existant, sans nouveau cron ni VPS. Surveiller les limites de l'offre Cloudflare avant activation générale (1 440 lectures/jour, limite CPU notamment).
5. Pour publier les résultats dans Discord, choisir un salon réservé à l'encadrement. Vérifier les accès des rôles et les permissions du bot, puis définir **PRESENCE_REPORT_CHANNEL** à son ID. Sans cette variable, les résultats restent dans le stockage privé du bot ; ne rien publier. Le bot refuse un salon sans interdiction explicite de lecture pour @everyone. Aucun ping automatique ni sanction.

## Fonctionnement
- Toutes les minutes, lecture de la liste de joueurs, première et dernière présence observées de la journée pour les identités liées (heure de Paris). Un passage entre deux lectures peut échapper au système.
- Opération confirmée et votes figés uniquement : comparaison du pointage autour de 21h et de 22h avec les votes du jour. Les messages sont générés vers 21h02/22h02 afin de tolérer la fréquence d'actualisation du fichier ; heure réelle de l'échantillon indiquée.
- À 22h : indique aussi les présences malgré vote absent, sans réponse, incertain ou disponible ; détection des joueurs vus à un pointage mais pas à l'autre ; première présence observée pendant la fenêtre.
- Si l'opération est annulée, pas de bilan. Données périmées, lacunes, connexion incertaine, identifiant non lié : non déterminé, jamais une absence certaine. Les votes d'origine ne changent pas.
- Données privées de suivi quotidien : 7 jours ; bilans : 35 jours. Pas de journal brut SFTP, pas de sauvegarde des UUID de jeu dans les bilans. Garder les membres informés du suivi et limiter le salon aux personnes chargées des présences.
- Pour interrompre la collecte, retirer PRESENCE_MODE ou le mettre à disabled. La publication s'arrête avec la collecte. Les rapports existants restent en place ; le stockage est purgé périodiquement quand le module fonctionne.

## Validation hors production
node --test test/*.test.js
9 tests : heures Paris été/hiver, fréquence, rapprochement, sorties, lacunes, annulation et votes figés, données anciennes, publication refusée dans salon public et déduplication.
Compilation Wrangler dry-run sans déploiement. Liaison réelle, CPU à la minute, permissions du salon et correspondance RH restent à valider avant activation. 

## Actualisation V1.2.0
Les nouveaux rapports Discord utilisent des embeds regroupés par unité (ALPHA, BRAVO, U0, GM). Seuls les membres ayant voté sont listés ; les autres sont comptés sans afficher leur nom. Les durées sont des estimations fondées sur deux observations consécutives, pas un temps de session exact. Les bilans déjà envoyés ne sont pas modifiés. Le contrôle de confidentialité reste actif.
