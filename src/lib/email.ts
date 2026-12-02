// E-mails transactionnels avec Resend (https://resend.com).
// Compte gratuit : 100 e-mails / jour, 3 000 / mois (offre gratuite
// Resend au 2 déc. 2026 — à vérifier sur resend.com/pricing au moment
// de créer le compte, les quotas gratuits peuvent changer).
// Variables : RESEND_API_KEY (clé re_... depuis le tableau de bord
// Resend) et EMAIL_FROM (ex. "Klipiz <noreply@klipiz.vercel.app>" ou
// une adresse sur un domaine vérifié dans Resend).
// Sans RESEND_API_KEY, RIEN n'est envoyé : la fonction logue côté
// serveur et renvoie { sent: false, skipped: true } — l'inscription,
// la connexion et la réinitialisation continuent de marcher, sans
// erreur bloquante pour l'utilisateur. Aucune clé en dur ici.

import { Resend } from "resend";
import { appUrl } from "./saspay";

export type SendResult = { sent: boolean; skipped?: boolean; error?: string };

function resendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  return new Resend(key);
}

function fromAddress(): string {
  // Sans EMAIL_FROM, on utilise l'adresse de test de Resend
  // (onboarding@resend.dev) : elle n'envoie qu'à l'adresse du compte
  // Resend lui-même. Pour envoyer aux utilisateurs, il faut un domaine
  // vérifié dans Resend et EMAIL_FROM sur ce domaine.
  return process.env.EMAIL_FROM?.trim() || "Klipiz <onboarding@resend.dev>";
}

async function sendEmail(to: string, subject: string, html: string): Promise<SendResult> {
  const client = resendClient();
  if (!client) {
    // Pas de clé configurée : on ne bloque pas l'utilisateur, on logue.
    console.warn(`[email] RESEND_API_KEY absente — e-mail non envoyé à ${to} (sujet : « ${subject} »).`);
    return { sent: false, skipped: true };
  }
  try {
    const { error } = await client.emails.send({ from: fromAddress(), to, subject, html });
    if (error) {
      console.error(`[email] Resend a refusé l'envoi à ${to} :`, error.message);
      return { sent: false, error: error.message };
    }
    return { sent: true };
  } catch (e) {
    console.error(`[email] Erreur d'envoi à ${to} :`, e);
    return { sent: false, error: "Envoi impossible pour le moment." };
  }
}

const BRAND_STYLE = `
  font-family: Arial, Helvetica, sans-serif; color: #121216;
  background: #fff8ee; padding: 24px; border-radius: 14px;
`;

function emailLayout(title: string, body: string, ctaLabel: string, ctaUrl: string): string {
  return `
  <div style="${BRAND_STYLE}">
    <p style="font-size: 20px; font-weight: bold; margin: 0 0 8px;">Klip<span style="color: #ffc800;">iz</span></p>
    <h1 style="font-size: 18px; margin: 0 0 12px;">${title}</h1>
    ${body}
    <p style="margin: 20px 0;">
      <a href="${ctaUrl}" style="background: #ffc800; color: #121216; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 999px; display: inline-block;">${ctaLabel}</a>
    </p>
    <p style="font-size: 12px; color: #666;">Si le bouton ne marche pas, copie ce lien dans ton navigateur :<br>${ctaUrl}</p>
    <p style="font-size: 12px; color: #666;">Si tu n'as pas demandé cet e-mail, ignore-le simplement.</p>
  </div>`;
}

/** E-mail de vérification, envoyé à l'inscription (et sur « renvoyer »). */
export async function sendVerificationEmail(email: string, token: string): Promise<SendResult> {
  const url = `${appUrl()}/verifier-email?token=${encodeURIComponent(token)}`;
  return sendEmail(
    email,
    "Vérifie ton adresse e-mail — Klipiz",
    emailLayout(
      "Vérifie ton adresse e-mail",
      `<p>Salut ! Clique sur le bouton ci-dessous pour confirmer que cette adresse e-mail est bien la tienne. Le lien est valable 24 heures.</p>`,
      "Vérifier mon e-mail",
      url,
    ),
  );
}

/** E-mail de réinitialisation du mot de passe (lien valable 1 heure). */
export async function sendPasswordResetEmail(email: string, token: string): Promise<SendResult> {
  const url = `${appUrl()}/reinitialiser-mot-de-passe?token=${encodeURIComponent(token)}`;
  return sendEmail(
    email,
    "Réinitialise ton mot de passe — Klipiz",
    emailLayout(
      "Réinitialise ton mot de passe",
      `<p>Salut ! Tu as demandé à réinitialiser ton mot de passe Klipiz. Clique sur le bouton ci-dessous pour en choisir un nouveau. Le lien est valable 1 heure, et ne marche qu'une seule fois.</p>`,
      "Choisir un nouveau mot de passe",
      url,
    ),
  );
}
