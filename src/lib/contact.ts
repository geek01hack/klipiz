// Contact et support Klipiz — une seule source de vérité.
// Canal de support : WhatsApp, comme indiqué dans le cahier des
// charges du produit (« Support WhatsApp, réponse en 2 à 4 heures »).
// Le numéro est celui de Chris, déjà public (formulaire d'attente
// Factura) ; il se change sans toucher au code avec la variable
// d'environnement NEXT_PUBLIC_SUPPORT_WHATSAPP (format international,
// sans « + », ex. 22969088243).
export const SUPPORT_WHATSAPP_NUMBER =
  (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "22969088243").replace(/[^0-9]/g, "");
export const SUPPORT_WHATSAPP_URL = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`;
export const SUPPORT_DELAY = "2 à 4 heures ouvrées";
