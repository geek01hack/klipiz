/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Transformers.js / ONNX charge ses fichiers en dehors du bundle.
  // On ne met pas de Function() dans le code applicatif ; le chargement
  // se fait en import dynamique côté client (voir src/lib/transcription.ts).
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      // Évite que le serveur essaie de charger onnxruntime-node.
      "onnxruntime-node": false,
    };
    return config;
  },
};
module.exports = nextConfig;
