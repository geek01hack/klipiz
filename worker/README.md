# Klipiz — worker de téléchargement YouTube

Petit serveur Node (sans dépendance) qui télécharge une vidéo YouTube en
mp4 (720p max) avec yt-dlp + FFmpeg, et la renvoie en streaming.

## Pourquoi un serveur séparé ?

L'app Klipiz tourne sur Vercel (serverless) : Vercel ne peut pas faire
tourner yt-dlp + FFmpeg de façon fiable (pas de binaire, limite de temps
d'exécution, pas de stockage local). Ce worker tourne donc à part, sur
Railway ou Render, et l'app l'appelle via `YTDLP_SERVICE_URL`.

## Endpoints

- `GET /health` → `{ ok, service, ytDlp, ffmpeg, activeDownloads }`
- `POST /download` `{ "videoId": "dQw4w9WgXcQ" }` → le fichier mp4 en
  streaming (`Content-Type: video/mp4`).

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

## Cookies YouTube (optionnel, anti-robot)

YouTube bloque parfois les téléchargements depuis l'IP d'un serveur
(« Sign in to confirm you're not a bot ») : ça a marché un matin, puis
bloqué l'après-midi, sur le même serveur. Depuis le 2 déc. 2026, le
worker réessaie UNE fois avec le client lecteur « android » quand le
client web est bloqué : vérifié en local, ce réessai réussit parfois
(1 succès sur 2 essais sur une IP de centre de données, les clients
web, android, ios et tv étant tous bloqués sans cookies sur cette IP).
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
