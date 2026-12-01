# syntax=docker/dockerfile:1
FROM node:20-slim

# yt-dlp a besoin de Python, FFmpeg fusionne vidéo + audio.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-pip ffmpeg curl \
  && pip3 install --no-cache-dir --break-system-packages "yt-dlp==2026.11.23" \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json server.js ./
RUN chown -R node:node /app

USER node
EXPOSE 3001
ENV PORT=3001
# YTDLP_SHARED_SECRET : à définir sur la plateforme de déploiement
# (même valeur que YTDLP_WORKER_SECRET côté app Next.js).
CMD ["node", "server.js"]
