# INTF — Notifications média
Conserver le Cron existant chaque minute, le module limite ses vérifications à environ deux minutes. Aucun nouveau binding ni migration.
Ajouter les secrets dans Cloudflare Worker intf-discord-bot (Settings > Variables and Secrets):
- TWITCH_CLIENT_ID et TWITCH_CLIENT_SECRET : application Twitch Developer Console, client confidentiel.
- SPOTIFY_CLIENT_ID et SPOTIFY_CLIENT_SECRET : application Spotify Developer Dashboard, accès à l'endpoint artiste/albums requis.
- TIKTOK_INTF_ACCESS_TOKEN et TIKTOK_SONNY_ACCESS_TOKEN : jetons OAuth individuels, scope video.list, application Display API approuvée. Les jetons expirent : renouvellement manuel nécessaire dans cette version. Ne jamais les publier sur GitHub.
Chaque source non configurée est ignorée. Les erreurs sont journalisées séparément. Le bot doit pouvoir voir les salons, envoyer des messages, intégrer des liens et mentionner le rôle INTF. TikTok et Spotify initialisent leur historique sans notification; Twitch annonce les lives déjà actifs à la première vérification. La détection Spotify couvre les albums/singles récents (10 résultats), TikTok les 20 dernières vidéos accessibles. Pas de garantie de récupération après une longue interruption. Les API externes et permissions doivent être validées en production.
