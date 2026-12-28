# INTF — Présences serveur / votes d'opérations — V1.2.2

Migration de Server Admin Tools vers KovaAdminTools. Tous les autres modules du bot V1.2.1, bindings, migrations, secrets et données restent inchangés.

## Déploiement

1. Déployer le bot V1.2.2 dans le dépôt GitHub existant. Il accepte toujours l'ancien service et demande explicitement la prise en charge d'une source partielle.
2. Déployer ensuite le Worker `intf-presence-test` V0.3, dans son propre dépôt. Son fichier Wrangler configure la source `KovaAdminTools/KovaAdminTools_Staff.json`. Vérifier le chemin SFTP exact dans le dossier GTX et les secrets SFTP existants ; le bot ne possède pas ces secrets.
3. Ne rien réinitialiser dans les Durable Objects. Conserver le cron à la minute et les bindings : `INTF_PRESENCE` vers `intf-presence-test` / `PresenceAPI` et `INTF_RH_DISTINCTIONS` vers `intf-rh` / `DistinctionsAPI`.
4. Conserver `PRESENCE_MODE=active` et `PRESENCE_REPORT_CHANNEL=1579829545823895732` pour poursuivre le pointage existant. Pour suspendre temporairement la collecte, passer `PRESENCE_MODE=disabled` ; actualiser également Wrangler pour éviter une réactivation au déploiement.
5. Vérifier le diagnostic du Worker Presence (`POST /check`, protégé par `TEST_TOKEN`) puis connexion/déconnexion/reconnexion d'un GM dont l'UUID RH est lié, et d'un joueur non-staff. Vérifier la fraîcheur du fichier après plus de 2 minutes de connexion continue et les logs du bot. Si le départ n'est pas répercuté, désactiver la collecte jusqu'à correction.

## Fonctionnement

- Le service Presence transmet uniquement les UUID permanents `entries[].uid` avec numéro de session entier positif, via RPC privé. Le bot les associe aux IDs Discord via les correspondances RH existantes, jamais via le pseudo. En absence de binding RH, `PRESENCE_ID_MAP` reste disponible comme configuration manuelle privée.
- Le fichier Kova Staff est considéré **partiel** : les UUID visibles peuvent établir une observation positive, mais les personnes non visibles restent **indéterminées**, pas hors ligne. Le champ `observedPlayers` dans les logs n'est pas le total du serveur.
- Les relevés anciens, contradictoires ou indisponibles ne constituent pas une présence valide. Le rapprochement RH et les horaires 21h/22h (Paris) restent inchangés.
- Les rapports Discord sont publiés uniquement si l'opération est confirmée avec ses votes figés. Annulation = pas de bilan. Rattrapage jusqu'à 22h10. Embeds classés ALPHA, BRAVO, U0, GM ; seuls les votants sont affichés, les autres sont comptés sans afficher leur nom. Les durées sont des estimations fondées sur deux observations consécutives.
- Les rapports indiquent si une source partielle est utilisée. Les joueurs non visibles ne sont pas déclarés déconnectés, même avec 60 relevés successifs. Le statut « Non lié » est réservé aux identités non associées à RH.
- Le salon doit être explicitement privé ; aucun ping ni UUID public. Données quotidiennes conservées 7 jours et bilans 35 jours. Votes inchangés. Aucun mécanisme de sanction automatique.
- Si l'ancien Server Admin Tools est conservé, son format de roster complet reste pris en charge en restaurant le chemin et le mode `confirmed_uuid_keys` dans Presence.

## Validation

`npm test` : 32 tests locaux (dont les tests recrutement, sécurité et présence précédents, les relevés Kova partiels et le rapprochement RH). Le déploiement Cloudflare, la lecture SFTP réelle, le rafraîchissement du Staff JSON et la visibilité des non-staff doivent être vérifiés sur le serveur.

Voir également le README du Worker Presence V0.3 pour la procédure de diagnostic et le chemin complet présumé.
