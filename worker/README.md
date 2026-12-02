# Klipiz — worker de téléchargement YouTube

Petit serveur Node (sans dépendance) qui télécharge une vidéo YouTube en
mp4 (720p max) avec yt-dlp + FFmpeg, et la renvoie en streaming.

## Pourquoi un serveur séparé ?

L'app Klipiz tourne sur Vercel (serverless) : Vercel ne peut pas faire
tourner yt-dlp + FFmpeg de façon fiable (pas de binaire, limite de temps
d'exécution, pas de stockage local). Ce worker tourne donc à part, sur
Railway ou Render, et l'app l'appelle via `YTDLP_SERVICE_URL`.

## Endpoints

- `GET /health` → `{ ok, service, ytDlp, ffmpeg, activeDownloads, cookiesConfigured, playerClients }`
- `POST /download` `{ "videoId": "dQw4w9WgXcQ" }` → le fichier mp4 en
  streaming (`Content-Type: video/mp4`).
- `POST /formats` `{ "videoId": "dQw4w9WgXcQ" }` → `{ videoId, title,
  duration, uploader, formats: [{ format_id, ext, height, width, fps,
  filesize, filesize_approx, vcodec, acodec, note }] }` (vidéo ≤ 720p
  et audio seul, sans télécharger la vidéo).

Limites appliquées par le worker : ID vidéo validé (11 caractères),
pas de playlist, durée max 2 h, taille max 500 Mo, 720p max, 2
téléchargements en parallèle max, délai de 5 minutes. Aucune commande
shell : yt-dlp est lancé avec `execFile` (arguments, pas de shell).

## Variables d'environnement

| Variable | Obligatoire | Valeur |
| --- | --- | --- |
| `PORT` | Non | Port d'écoute (défaut 3001 ; Railway/Render l'injectent) |
| `YTDLP_SHARED_SECRET` | Recommandé | Secret partagé, même valeur que `YTDLP_WORKER_SECRET` côté app. Si défini, l'app doit envoyer l'en-tête `X-Klipiz-Worker-Key`. Sans lui, n'importe qui peut appeler le worker. |
| `YTDLP_BIN` | Non | Chemin de yt-dlp (défaut `yt-dlp`) |
| `YTDLP_COOKIES_B64` | Non | Contenu base64 d'un fichier `cookies.txt` (format Netscape, voir ci-dessous). Le worker le décode au démarrage dans un fichier temporaire en mode 0600. |
| `YTDLP_COOKIES_FILE` | Non | Chemin d'un fichier `cookies.txt` déjà présent sur le serveur (ex. Secret File Render). Prioritaire sur `YTDLP_COOKIES_B64` s'il existe. |

## Stratégie multi-clients (façon savefrom.net)

YouTube sert la vidéo différemment selon le « player client » demandé
(web, application Android, iOS, TV…). Deux problèmes distincts
(trouvés sur GitHub : CRtheHills/yt-dlp-rescue, Brainicism/bgutil-ytdlp-pot-provider) :
- **SABR (depuis 2024)** : le client web ne sert plus que du 360p.
  Les clients TV / web intégré contournent SABR et exposent la liste
  complète des formats, vidéo et audio séparés (240p à 2160p).
- **Anti-robot** : sur une IP de serveur, le client web est presque
  toujours bloqué ; un autre client passe parfois.
Le worker essaie donc successivement des COMBINAISONS de clients,
dans l'ordre `tv,web_embedded` (avec `player_skip=webpage`, qui
contourne SABR), `android_vr,tv_downgraded`, `web,android_vr,tv_downgraded`,
puis `android`, `ios`, `mweb`, `web`, avec 2 s de pause entre deux
essais, et garde le premier qui réussit. Une tentative est limitée
à 90 s ; la durée totale d'un téléchargement reste plafonnée à 5 min.
Seuls les cas vraiment définitifs (vidéo trop longue, trop lourde)
arrêtent tout de suite. Tout le reste (blocage anti-robot, page à
recharger, format indisponible, « No video formats found », erreur
d'extracteur, 429, HTTP 403, échec nsig, jeton PO manquant, « Video
unavailable » d'un client) déclenche l'essai du client suivant.
Le format demandé est vidéo 720p max + audio séparés,
fusionnés en mp4 par ffmpeg (`bv*[height<=720][ext=mp4]+ba[ext=m4a]`).
Quand tous les clients échouent, le message d'erreur joint le détail
brut de yt-dlp (première ligne, 200 caractères max, sans cookie ni
secret) au lieu d'affirmer que la vidéo est introuvable. `/health`
expose aussi `cookiesCount` (nombre de lignes de cookies, jamais les
valeurs) pour vérifier que le fichier est arrivé complet.

**Correctif du 2 déc. 2026 à 12:00 :** le téléchargement de Rick
Astley a échoué deux fois sur https://klipiz.vercel.app avec le
message « Vidéo introuvable, privée ou non téléchargeable » alors que
la vidéo est publique. Cause prouvée en local : plusieurs blocages
YouTube réels (HTTP 403 sur la page API ou les données vidéo, échec
nsig, jeton PO manquant, requête refusée) n'étaient dans aucune liste
de réessai — ils étaient classés « fatal », arrêtaient tout dès la
première tentative et mentaient à l'utilisateur. Vérifié en local
(yt-dlp 2026.11.23) : sans cookies, le téléchargement réussit en
1280×720 (21 Mo, 16 s) ; avec des cookies invalides, les 7 clients
échouent (KeyError INNERTUBE_CONTEXT, « Failed to extract any player
response », « The page needs to be reloaded ») — ce qui confirme que
la cause côté Render est soit les cookies rejetés, soit l'IP Render
bloquée plus fort que l'IP locale.

**Résultats mesurés le 2 déc. 2026, en local, sans cookies, depuis une
IP de centre de données (yt-dlp 2026.11.23) :**
- « Rick Astley - Never Gonna Give You Up » (213 s) : **réussi en
  1280×720 + AAC, 21 Mo, en 16 s** — première tentative
  (`tv,web_embedded`), formats séparés 720p (f398) + audio 140,
  fusionnés par ffmpeg. Avant : 640×360, 11,3 Mo via android.
- « Me at the zoo » (19 s) : **réussi** — 320×240, 0,6 Mo : c'est la
  qualité max de cette vidéo de 2005, pas une limite du worker.
- `/formats` sur Rick Astley : formats 144p, 240p, 360p, 480p, 720p
  exposés (avant : 360p max via android).
- **Limite honnête :** sans cookies, le téléchargement reste fragile :
  YouTube peut rebloquer demain, et le vrai repli reste l'import du
  fichier depuis YouTube Studio. Les jetons PO
  (bgutil-ytdlp-pot-provider) n'ont pas été ajoutés : ils demandent
  un deuxième service Node + build natif canvas, et les clients TV
  suffisent pour l'instant — à réévaluer si YouTube bloque aussi les
  clients TV.

## Cookies YouTube (optionnel, anti-robot)

YouTube bloque parfois les téléchargements depuis l'IP d'un serveur
(« Sign in to confirm you're not a bot ») : ça a marché un matin, puis
bloqué l'après-midi, sur le même serveur. Depuis le 2 déc. 2026, le
worker essaie successivement des combinaisons de clients, d'abord
`tv,web_embedded` qui contourne SABR et expose le 720p séparé (voir
« Stratégie multi-clients » ci-dessus) : vérifié en local, Rick Astley
en 1280×720 + AAC sans cookies ce jour-là.
Ce n'est donc pas une garantie : sans cookies, le téléchargement reste
fragile, et le vrai repli est l'import du fichier depuis YouTube
Studio (le studio affiche les étapes quand le téléchargement échoue).
Des cookies YouTube valides réduisent ces blocages, sans les supprimer
à coup sûr.

1. Dans ton navigateur, avec une extension d'export de cookies
   (ex. « Get cookies.txt LOCALLY »), exporte les cookies de
   `youtube.com` en fichier `cookies.txt` (format Netscape).
   Utilise de préférence un compte YouTube dédié au téléchargement de
   tes propres vidéos, pas ton compte principal.
2. Encode le fichier en base64 (sans retour à la ligne) :
   `base64 -w0 cookies.txt` (Linux) ou `base64 -i cookies.txt` (Mac).
3. Dans Render (service `klipiz-worker`), ajoute la variable
   `YTDLP_COOKIES_B64` avec cette valeur, puis redéploie.
   Alternative : monte le fichier comme Secret File Render et mets son
   chemin dans `YTDLP_COOKIES_FILE`.
4. Vérifie : `GET {URL}/health` doit répondre
   `"cookiesConfigured": true` (booléen seulement, aucun contenu
   de cookie n'est exposé).

**Correctif du 2 déc. 2026 à 12:22 — en-tête Netscape manquante :** le
téléchargement a échoué deux fois sur https://klipiz.vercel.app avec
« '/tmp/klipiz-cookies-....txt' does not look like a Netscape format
cookies file ». Cause confirmée : le fichier `cookies.txt` exporté par
l'utilisateur avait été filtré pour ne garder que les lignes
`youtube.com`, ce qui a supprimé la ligne d'en-tête
« # Netscape HTTP Cookie File » que yt-dlp exige — le fichier décodé
sur Render n'était donc plus reconnu. Reproduit en local
(yt-dlp 2026.11.23) : sans en-tête = exactement cette erreur, avec
en-tête = fichier accepté. Le worker normalise désormais le contenu
des cookies avant de l'écrire (branches `YTDLP_COOKIES_B64` et
`YTDLP_COOKIES_FILE`) : il ajoute l'en-tête quand elle manque et
ignore les lignes vides ou invalides (moins de 7 champs). Vérifié en
local : un fichier sans en-tête est accepté par yt-dlp après la
correction, `/health` répond `cookiesConfigured: true` et
`cookiesCount` compte seulement les lignes valides. La variable
`YTDLP_COOKIES_B64` sur Render n'a pas besoin d'être changée.

**Règles : ne jamais commiter de cookies** (ni dans le code, ni dans
`.env`, ni dans Git). Les cookies expirent : quand YouTube rebloque,
il faut en exporter de nouveaux. Les cookies ne servent qu'à
télécharger des vidéos auxquelles tu as accès ; le chemin propre reste
tes propres vidéos, importées depuis YouTube Studio. Sans cookies, le
worker garde son comportement actuel : message clair « vérification
anti-robot… sans cookies ».

## Déploiement sur Railway (~5 $/mois)

1. Dans Railway, créer un nouveau service depuis le dépôt GitHub
   `geek01hack/klipiz`, dossier racine `klipiz-code/worker`
   (paramètre « Root Directory »), déploiement par Dockerfile.
2. Ajouter la variable `YTDLP_SHARED_SECRET` (chaîne longue et aléatoire,
   ex. `openssl rand -hex 32`). Ne jamais la mettre dans le code.
3. Railway donne une URL publique, ex.
   `https://klipiz-ytdlp-production.up.railway.app`. La copier.
4. Dans Vercel (projet `klipiz`), ajouter en Production :
   `YTDLP_SERVICE_URL` = cette URL, et
   `YTDLP_WORKER_SECRET` = le même secret. Redéployer.
5. Tester : `GET {URL}/health` doit répondre `{"ok":true,...}`.

Coût : Railway Hobby, environ 5 $/mois (usage de base + bande passante
des téléchargements). Vérifier le tarif exact au moment de la création :
Railway facture à l'usage, les vidéos lourdes consomment de la bande
passante. Pas d'autre abonnement nécessaire.

## Déploiement sur Render (alternative)

1. Nouveau « Web Service », dépôt GitHub, dossier `klipiz-code/worker`,
   environnement Docker (le Dockerfile est dans ce dossier).
2. Même variable `YTDLP_SHARED_SECRET`, même URL à copier dans Vercel.
3. Render : plan à partir de 7 $/mois environ (plan payant, le plan
   gratuit s'endort et couperait les téléchargements).

## Test en local

```bash
cd klipiz-code/worker
# yt-dlp + FFmpeg doivent être installés localement :
#   pip install yt-dlp   (ou : python3 -m venv .venv && .venv/bin/pip install yt-dlp)
#   ffmpeg : apt install ffmpeg (Linux) / brew install ffmpeg (Mac)
npm start
# Santé :
curl http://localhost:3001/health
# Téléchargement (vidéo courte, publique) :
curl -X POST http://localhost:3001/download \
  -H 'Content-Type: application/json' \
  -d '{"videoId":"jNQXAC9IVRw"}' -o /tmp/test.mp4
ls -lh /tmp/test.mp4
# Formats disponibles, sans télécharger :
curl -X POST http://localhost:3001/formats \
  -H 'Content-Type: application/json' \
  -d '{"videoId":"dQw4w9WgXcQ"}'
```

## Limite honnête

Télécharger une vidéo YouTube dépend de ses droits et des conditions
d'utilisation de YouTube. Ce worker ne contourne aucune protection :
une vidéo privée, avec restriction d'âge ou bloquée par YouTube renvoie
une erreur claire. Le chemin propre reste les propres vidéos de
l'utilisateur (téléchargées depuis YouTube Studio), ou des vidéos dont
il a le droit d'usage. Klipiz ne revendique aucun droit sur les vidéos
téléchargées : le fichier transite par le worker et n'y est pas conservé
(supprimé après l'envoi).
