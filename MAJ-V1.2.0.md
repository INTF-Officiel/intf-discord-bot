# INTF Discord Bot — V1.2.0
27 décembre 2026

## Installation

1. Sauvegarder la version actuellement déployée et le dépôt GitHub.
2. Remplacer les fichiers du dépôt `intf-discord-bot` par ceux de ce dossier. Conserver les secrets Cloudflare existants et le nom du Worker.
3. Déclencher le déploiement Cloudflare habituel (GitHub ou Wrangler). Aucun nouveau service binding, aucune migration, aucun changement de cron.
4. Vérifier le statut Ready et les logs. Les commandes Discord sont automatiquement enregistrées au démarrage ou lors du prochain cycle ; leur apparition peut prendre un moment.
5. Contrôler un pointage à 21h puis à 22h, une candidature de test et les commandes de sécurité.

Ne pas effacer le Durable Object : les votes, historiques et configurations y restent enregistrés.

## 1. Pointage

- Embeds Discord au lieu du long texte brut.
- Regroupement ALPHA / BRAVO / U0 / GM ; un membre n'est affiché que dans une unité principale.
- Seulement les membres ayant voté Disponible, Absent ou Incertain. Les non-votants ne sont pas nommés.
- Vote distinct de l'observation serveur (non observé ne signifie pas absent).
- Bilan final avec durée estimée sur relevés consécutifs, première présence opérationnelle et de la journée lorsqu'elles sont connues.
- Rapports existants non modifiés ; pas de ping ; publication uniquement dans le salon privé déjà configuré.

## 2. Candidatures

Le RPC RH existant accepte de nouveau un candidat déjà intégré si son indicatif, son orientation et ses rôles correspondent à la demande. Il mémorise les opérations Discord en cours et évite les PATCH et annonces en double.

Dans le salon de traitement des candidatures, utiliser **/recruit-retry candidat:@Membre** (autorisé à l'encadrement de recrutement existant).

- Si l'intégration était en cours et journalisée : reprise de l'attribution des rôles et du pseudo.
- Si l'intégration est déjà faite : vérification sans changement de rôle.
- Une annonce déjà demandée peut être relancée sans doublon. Si elle n'a pas encore été demandée, choisir l'option `annonce:Oui` uniquement après avoir vérifié que la candidature et la fiche RH sont bien validées.
- Pour une ancienne candidature sans intégration et sans journal de reprise, il faut relancer la demande depuis RH.
- Si l'ancienne annonce ne peut pas être vérifiée dans l'historique (permissions ou historique très long), la relance échoue explicitement plutôt que de risquer un doublon.

Cette commande ne modifie ni le statut ni la fiche de candidature dans RH. Si l'interface RH interdit elle-même de réaccepter une candidature bloquée, il faudra une mise à jour distincte du Worker RH.

## 3. Sécurité

Seuils par défaut, par membre :

| Détection | Seuil |
|---|---|
| Spam rapide | 7 messages / 5 s |
| Flood | 12 messages / 15 s |
| Messages identiques | 4 / 30 s |
| Spam multisalon | 4 messages identiques dans 3 salons / 30 s |
| Mentions répétées | 6 mentions dans au moins 2 messages / 10 s |
| Liens | 4 messages avec liens / 15 s |
| Raid | 5 arrivées / 30 s |

Une publication isolée, même avec une invitation, un lien ou une mention, ne produit pas d'infraction anti-spam. Les bots, webhooks et rôles de confiance déjà configurés restent exemptés. Une arrivée de compte récent est une information sans sanction ; la détection de liens malveillants certifiés nécessite une source de réputation, non intégrée à cette version.

Progression sur une fenêtre glissante de 24 h :
1. Avertissement sans suppression ni timeout.
2. Suppression des messages détectés et timeout 5 min.
3. Timeout 30 min.
4. Timeout 2 h.
5. Timeout 2 h et intervention de l'encadrement recommandée.

Le bot évite les infractions multiples sur la même rafale (60 secondes de temporisation) et ignore les doublons Gateway. Les incidents historiques ne sont pas supprimés. Les anciens seuils enregistrés sont conservés lorsqu'ils sont compatibles et ramenés aux nouveaux minimums si nécessaire.

Dans le salon de modération, les Fondateurs/Admins peuvent utiliser **/security-config** pour lire les seuils ou modifier une option (flood, flood15, repeat, multisalon, mentions, links, raid). Les autres modules gardent leurs interfaces RPC existantes.

**Attention :** le filtre du salon multimédia est indépendant de l'anti-spam. Il conserve son avertissement temporaire lorsqu'un message sans média/lien est posté dans ce salon.

## Vérification

`npm test` ou `node --test test/*.test.js`.

Tests locaux avec API Discord simulée : pointage et limites d'embeds, seuils, sanctions progressives, duplications Gateway, relances de candidatures et annonces. La compilation Wrangler et les tests en conditions réelles sur Cloudflare/Discord restent à effectuer.
