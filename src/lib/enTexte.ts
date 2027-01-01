/** La valeur `v` en texte : une chaîne telle quelle, toute autre valeur en JSON, vide sans valeur. */
export const enTexte = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v));
