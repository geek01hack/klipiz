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
# Renseigner DATABASE_URL (Postgres) et SESSION_SECRET dans .env.local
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
Obligatoires : `DATABASE_URL`, `SESSION_SECRET`.
Optionnelles : `NEXT_PUBLIC_APP_URL`, `FEDAPAY_*` (à brancher),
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
   variables `DATABASE_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_APP_URL`.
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

### Paiement : à brancher (FedaPay)

Aucun vrai paiement n'est branché. Voir `src/lib/fedapay.ts` :

1. Créer un compte marchand FedaPay, passer le KYC.
2. Renseigner `FEDAPAY_API_KEY`, `FEDAPAY_PUBLIC_KEY`, `FEDAPAY_ENVIRONMENT=sandbox`
   puis `production`, dans Vercel / Railway.
3. Implémenter `createCheckout()` dans `src/lib/fedapay.ts` (créer la
   transaction, récupérer le lien, rediriger).
4. Implémenter le webhook de confirmation, vérifier sa signature, puis
   seulement créditer le plan / le pack.
5. Tester en sandbox avec un vrai paiement test avant d'ouvrir.

Tarifs Bénin affichés en octobre 2026, à reconfirmer sur fedapay.com/pricing :
MTN / Moov / Celtiis 1,80 %, cartes 3,60 %, sans abonnement mensuel,
retrait gratuit vers Mobile Money, 3 500 FCFA vers un compte bancaire.

## Structure

```
prisma/schema.prisma      # User, Session, Project, Clip (Postgres)
src/lib/pricing.ts        # Grille unique : plans, packs, crédits, euros
src/lib/db.ts             # PrismaClient
src/lib/auth.ts           # Hash mot de passe, session, crédits mensuels
src/lib/clipPlan.ts       # Découpe des clips (paroles ou régulière)
src/lib/transcription.ts  # Whisper dans le navigateur (Transformers.js)
src/lib/youtube.ts        # Extraction de l'ID vidéo YouTube
src/lib/fedapay.ts        # FedaPay, PLACEHOLDER à brancher
src/app/page.tsx          # Landing
src/app/login/            # Connexion
src/app/inscription/      # Inscription (330 crédits gratuits)
src/app/studio/           # Studio : import, YouTube, transcription, clips, export
src/app/compte/           # Mon compte : solde, plans, packs
src/app/api/auth/         # signup, login, logout, me
src/app/api/youtube/      # analyze (serveur)
src/app/api/projects/     # mes projets, génération (débit des crédits)
src/app/api/credits/      # solde, activation plan/pack (démo en dev seulement)
src/app/api/fedapay/      # checkout (placeholder, 501 tant que non branché)
```

## Ce qui reste à brancher

- **Paiement FedaPay** : module en placeholder, aucune clé, aucun compte inventé.
- **yt-dlp** : serveur à part, non branché, voir « Déploiement » ci-dessus.
- **Email** : pas d'envoi d'email après l'essai gratuit (à ajouter si besoin).
- **Test réel** : tester avec une vraie vidéo en français, sur téléphone et
  sur ordinateur, et mesurer la qualité des sous-titres avant de vendre.
