# Klipiz

1 vidéo longue devient 1 à 10 shorts verticaux 9:16 sous-titrés en français,
prêts à publier. Pour créateurs et formateurs.

- En FCFA, par Mobile Money. 1re vidéo gratuite, sans carte.
- Transcription gratuite dans ton navigateur, en test.
- Aucun utilisateur, témoignage ou résultat inventé.

## Ce qui marche

- Landing : promesse, 3 lignes d'honnêteté, 3 étapes, fonctionnalités, tarifs, FAQ.
- Comptes séparés : inscription / connexion par email et mot de passe (hashé),
  session par token (seul le hash SHA-256 est stocké), chaque compte a son
  propre solde et ses propres projets.
- Studio : import d'un fichier vidéo ou URL YouTube, choix du nombre de clips
  de 1 à 10 (défaut 5) et de la durée (Auto, <30 s, 30-60 s, 60-90 s),
  prévisualisation 9:16, édition des sous-titres, export WebM avec sous-titres
  incrustés dans le navigateur (fichier importé uniquement).
- Transcription gratuite dans le navigateur avec Whisper (Transformers.js,
  Tiny ~40 Mo puis Base ~75 Mo, français, horodatage mot à mot). Le fichier ne
  part pas sur un serveur. Temps estimé affiché, Tiny proposé si l'appareil est
  lent. Collage de texte en secours.
- Analyse YouTube : route serveur `POST /api/youtube/analyze` qui appelle
  l'API gratuite sans clé youtubegpt.ai (`GET /api/transcript?v=ID&format=json&lang=fr`),
  renvoie titre, durée et segments horodatés. Sans sous-titres, message honnête,
  rien inventé.
- Crédits, règle unique partout : **33 crédits = 1 minute** de vidéo source,
  toute minute entamée facturée entière.
- Score de viralité : **indicatif**. Les clips suivent les vrais timecodes des
  paroles quand la transcription est disponible, mais le score reste une
  indication, pas une promesse de vues.

## Tarifs (une seule grille, partout dans le code : `src/lib/pricing.ts`)

| Offre | Prix | Crédits | Minutes |
| --- | --- | --- | --- |
| Essai | 0 FCFA | 330 | 10 min, sans carte |
| Base | 2 000 FCFA/mois ≈ 3,05 € | 330 | 10 min |
| Créateur | 5 900 FCFA/mois ≈ 8,99 € | 990 | 30 min |
| Pro | 16 000 FCFA/mois ≈ 24,39 € | 2 970 | 90 min |

Packs, quand les crédits sont épuisés (l'autre choix : passer au plan supérieur) :

| Pack | Prix | Crédits |
| --- | --- | --- |
| 5 min | 1 000 FCFA ≈ 1,52 € | 165 |
| 10 min | 2 000 FCFA ≈ 3,05 € | 330 |
| 30 min | 5 900 FCFA ≈ 8,99 € | 990 |

Crédits achetés en pack : n'expirent jamais. Crédits mensuels : se
réinitialisent chaque mois. Aucun clip vendu séparément à l'unité
(l'offre « 500 FCFA le clip » a été enlevée et ne doit pas revenir).
Prix en euros en petit sous le FCFA, taux 1 € = 655,957 FCFA, FCFA prix
principal, euro indicatif.

## Installation locale

Prérequis : Node.js 18 ou plus, et un Postgres (local en Docker, ou Railway).

```bash
cd klipiz-code
cp .env.example .env.local
# Renseigner DATABASE_URL (Postgres) dans .env.local
npm install
npx prisma migrate dev --name init
npm run dev
# Ouvrir http://localhost:3000
```

Postgres local rapide avec Docker :

```bash
docker run --name klipiz-db -e POSTGRES_USER=klipiz -e POSTGRES_PASSWORD=klipiz \
  -e POSTGRES_DB=klipiz -p 5432:5432 -d postgres:16
```

## Variables d'environnement

Voir `.env.example` pour la liste complète et les commentaires.
Obligatoires : `DATABASE_URL`.
Optionnelles : `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL` (connexion Google, voir ci-dessous) ;
Optionnelles : `NEXT_PUBLIC_APP_URL`, `SASPAY_*` (paiement, voir ci-dessous),
`YTDLP_SERVICE_URL` (serveur à part), `DEMO_MODE` (dev seulement).

## Commandes

```bash
npm run dev      # développement, http://localhost:3000
npm run build    # prisma generate + next build
npm start        # production, après build
npx prisma studio # voir les données (dev)
```

Note de vérification (1er déc. 2026, dans ce bac à sable) : `npm install`
a réussi avec `--ignore-scripts`, puis `npx prisma generate` a échoué à
télécharger les binaires Prisma (le téléchargement Node est coupé par le
proxy de sortie, alors que le même fichier se télécharge par curl). J'ai
téléchargé les 4 binaires par curl, servi un miroir local, et lancé
`PRISMA_ENGINES_MIRROR=http://127.0.0.1:8765 PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1 npx prisma generate` :
ça a généré le client Prisma, puis `npm run build` a réussi. Sur Vercel /
Railway, `npm install` normalement télécharge les binaires tout seul :
cette astuce ne concerne que ce bac à sable.

## Déploiement

### Option recommandée pour démarrer

1. **Code sur GitHub** : `git init`, premier commit, push sur GitHub.
2. **Frontend sur Vercel** : importer le dépôt, framework Next.js,
   variables `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`.
   Le plan Hobby est gratuit.
3. **Base Postgres sur Railway** : créer un service Postgres, copier son
   `DATABASE_URL` dans Vercel. Lancer les migrations :
   `npx prisma migrate deploy`.
4. **Serveur vidéo à part (plus tard, pour yt-dlp)** : un petit service
   Node/Python sur Railway ou Render, avec yt-dlp + FFmpeg, environ 2 à 5 $/mois
   à confirmer. Son URL va dans `YTDLP_SERVICE_URL`. Il n'est pas branché
   dans ce code : le téléchargement direct YouTube n'est pas possible dans
   un navigateur, et le chemin légal gratuit reste de télécharger sa propre
   vidéo depuis YouTube Studio, puis de l'importer.

Alternative : tout sur Render (web service 7 $/mois + Postgres ~6 $/mois),
ou Fly.io. Le frontend peut aussi aller sur Cloudflare Pages (gratuit).

### Paiement : SasPay (saspay.me), Mobile Money / carte

Intégration branchée sur l'API SasPay, d'après la documentation officielle
uniquement (https://docs.saspay.me — voir `src/lib/saspay.ts` pour les
endpoints et les règles appliquées). Aucune clé réelle dans le code.

1. Créer un compte marchand sur saspay.me, passer le KYC. La clé API doit
   avoir le scope PAYIN ou BOTH.
2. Dans Vercel (ou en local dans `.env.local`), renseigner :
   `SASPAY_SECRET_KEY` (sk_test_... en test), `SASPAY_WEBHOOK_SECRET`,
   `SASPAY_ENVIRONMENT=sandbox` puis `live` quand les tests sont bons.
   Ne jamais mettre la clé secrète côté navigateur.
3. Déclarer le webhook dans le tableau de bord SasPay :
   URL `{NEXT_PUBLIC_APP_URL}/api/saspay/webhook`, event `transaction.success`.
   Le secret de signature n'apparaît qu'une seule fois à la création.
4. Tester en sandbox un paiement complet (plan + pack) avant de passer en
   live : la session de checkout redirige vers `/api/saspay/confirm`, qui
   vérifie le paiement côté SasPay avant de créditer.

Comment ça marche (sécurité) :
- `POST /api/saspay/checkout` crée une session de checkout hébergé SasPay
  (`POST /checkout-sessions/`, montant en XOF, pays BJ) et enregistre
  l'achat en PENDING en base. Il ne crédite rien.
- Le client paie sur la page SasPay (il choisit son réseau Mobile Money
  ou sa carte), puis revient sur `/api/saspay/confirm`.
- La confirmation et le webhook vérifient côté serveur :
  `GET /checkout-sessions/{id}/status/` (PAID + transaction SUCCESS) puis
  `GET /payments/{transaction_id}/verify/` (montant et devise identiques).
  Le crédit (plan ou pack) n'est appliqué qu'après cette vérification,
  une seule fois (passage PENDING → PAID atomique).
- Le webhook vérifie la signature HMAC-SHA256 (`X-Webhook-Signature`,
  `X-Webhook-Timestamp`, chaîne `{timestamp}.{corps brut}`, rejet si
  l'horodatage a plus de 5 minutes). Le payload `transaction.success`
  documenté ne contenant ni metadata ni id de session, le webhook
  réconcilie les paiements en attente via l'API SasPay.
- Tarifs SasPay : à vérifier dans le tableau de bord SasPay (Mes tarifs) —
  aucun tarif n'est affirmé ici, la doc ne les donne pas dans l'API.

## Connexion Google

En plus de l'email / mot de passe, le bouton « Continuer avec Google »
est sur /login et /inscription (NextAuth v4, Google OAuth). Un compte
Google qui se connecte pour la première fois reçoit les 330 crédits
gratuits, comme une inscription normale. Aucun doublon : si l'email
existe déjà (compte mot de passe), Google est lié au compte existant ;
si le compte a été créé avec Google, la connexion par mot de passe
refuse avec un message clair.

Pour l'activer (c'est Chris qui le fait, aucune clé n'est dans le code) :

1. Aller sur Google Cloud Console (https://console.cloud.google.com),
   créer un projet, puis « API et services > Identifiants > Créer des
   identifiants > ID client OAuth ».
2. Type d'application : « Application Web ».
3. Origine JavaScript autorisée : l'URL publique de l'app
   (ex. `https://klipiz.vercel.app`).
4. URI de redirection autorisée (exacte, à copier telle quelle) :
   `https://klipiz.vercel.app/api/auth/callback/google`
   (en local : `http://localhost:3000/api/auth/callback/google`).
5. Copier l'ID client et le secret, et les mettre dans Vercel
   (ou `.env.local`) : `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `NEXTAUTH_SECRET` (chaîne aléatoire, `openssl rand -base64 32`),
   `NEXTAUTH_URL` (même URL publique que l'app).
6. Appliquer la migration base avant de déployer :
   `npx prisma migrate deploy` (migration `20261201_google_auth` :
   `passwordHash` devient optionnel, ajout de `googleId` unique et
   de `name`).
7. Tester : se connecter avec Google, vérifier les 330 crédits dans
   /compte, se déconnecter, se reconnecter avec le même compte Google
   (même compte, pas de doublon), puis tester qu'un compte mot de passe
   existant peut aussi se lier à Google.

Sans ces variables, le bouton Google renvoie une erreur claire et
l'email / mot de passe continue de marcher. La connexion Google n'a
pas pu être testée en direct ici (aucun identifiant OAuth créé).

## Structure

```
prisma/schema.prisma      # User, Session, Project, Clip, Payment (Postgres)
src/lib/pricing.ts        # Grille unique : plans, packs, crédits, euros
src/lib/db.ts             # PrismaClient
src/lib/auth.ts           # Hash mot de passe, session, crédits mensuels
src/lib/nextauth.ts        # Connexion Google (NextAuth) : lien/création de compte, 330 crédits
src/components/GoogleButton.tsx # Bouton « Continuer avec Google »
src/lib/clipPlan.ts       # Découpe des clips (paroles ou régulière)
src/lib/transcription.ts  # Whisper dans le navigateur (Transformers.js)
src/lib/youtube.ts        # Extraction de l'ID vidéo YouTube
src/lib/saspay.ts        # SasPay : checkout, vérification, webhook, crédit
src/app/page.tsx          # Landing
src/app/login/            # Connexion
src/app/inscription/      # Inscription (330 crédits gratuits)
src/app/studio/           # Studio : import, YouTube, transcription, clips, export
src/app/compte/           # Mon compte : solde, plans, packs (redirection checkout SasPay)
src/app/api/auth/         # signup, login, logout, me, [...nextauth] (Google OAuth)
src/app/api/youtube/      # analyze (serveur)
src/app/api/projects/     # mes projets, génération (débit des crédits)
src/app/api/credits/      # solde, activation plan/pack (démo en dev seulement)
src/app/api/saspay/      # checkout, confirm (vérification serveur), webhook
```

## Ce qui reste à brancher

- **Paiement SasPay** : code branché sur l'API officielle, mais NON TESTÉ en
  direct (aucune clé SasPay, aucun compte marchand) : il faut les clés test
  de Chris et un paiement sandbox complet avant de passer en live.
- **yt-dlp** : serveur à part, non branché, voir « Déploiement » ci-dessus.
- **Email** : pas d'envoi d'email après l'essai gratuit (à ajouter si besoin).
- **Test réel** : tester avec une vraie vidéo en français, sur téléphone et
  sur ordinateur, et mesurer la qualité des sous-titres avant de vendre.

## Corrections et débogage (1er déc. 2026)

- Crédits d'essai : un compte gratuit ne perd plus ses 330 crédits au
  changement de mois (seuls les plans payants se réinitialisent).
- Paiement SasPay : le crédit n'est appliqué qu'après validation de
  l'offre, dans la même transaction que le passage PENDING → PAID
  (avant, un plan inconnu marquait le paiement payé sans créditer).
- Confirmation SasPay : tous les paiements en attente de l'utilisateur
  sont réconciliés, pas seulement le plus récent (double clic).
- Génération de clips : débit + création du projet dans une même
  transaction (avant, un échec de création perdait les crédits) ;
  durée bornée (1 s à 6 h), mots horodatés nettoyés et plafonnés.
- Transcription Whisper : un échec de téléchargement du modèle ne
  bloque plus les tentatives suivantes ; durée de fichier invalide
  refusée clairement ; transcription vide (silence) signalée.
- Studio : état « Chargement » au lieu d'afficher « connecte-toi » à
  tort ; ancienne URL objet révoquée ; export WebM : recherche limitée
  à 5 s avec erreur claire, métadonnées vérifiées, limite de 15 s
  annoncée (avant, coupure silencieuse) ; durée YouTube inconnue refusée.
- Header : affiche le solde et « Se déconnecter » quand on est connecté.
- Tarifs sur /compte : « Choisir ce plan » lance le paiement au lieu de
  renvoyer vers l'inscription (qui refusait « compte déjà existant »).
- Auth : email normalisé et validé ; compte Google-only refusé en
  mot de passe avec un message clair ; déconnexion possible même si la
  base est indisponible ; sessions expirées supprimées.
- `SESSION_SECRET` supprimé : il n'était jamais lu par le code (les
  sessions sont des tokens aléatoires, hash SHA-256 stocké). La variable
  à renseigner pour Google est `NEXTAUTH_SECRET`.
- Connexion Google ajoutée (voir section ci-dessus).
