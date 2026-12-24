/** Les barres hors d'un écran plein : l'en-tête d'une partie de groupe sur ses panneaux, et les commandes posées sur une
 *  visite 3D. MyEdO/game#5236 */
import { esc, gesteEnRond, jauge, plaque, type GesteEnRond } from './kit';
import { glose } from './textes';

/** L'en-tête en table. */
export const EN_TETE_DU_GROUPE = { cadres: [], socle: [] } as const;

/** Ce que l'en-tête montre : où en est la partie, l'interlude qu'elle offre (les attributs que la page écoute) et le
 *  rond qui la quitte. */
export interface VueDeLEnTeteDuGroupe { texte: string; interlude?: { nom: string; attrs: string }; sortie?: GesteEnRond }

export const enTeteDuGroupe = ({ texte, interlude, sortie }: VueDeLEnTeteDuGroupe): string =>
  glose({ texte: esc(texte) }) + (interlude ? plaque(esc(interlude.nom), interlude.attrs) : '') + (sortie ? gesteEnRond(sortie) : '');

/** La barre d'une visite en table. */
export const VISITE = { cadres: [], socle: [] } as const;

/** Ce que la barre d'une visite montre : son `retour`, et ce qu'elle dit (`null`, rien) : l'`alerte` d'un échec, la
 *  `part` chargée, ou les commandes. */
export interface VueDeLaVisite { retour: string; dit: { texte: string; alerte?: true; part?: number } | null }

export const barreDeLaVisite = ({ retour, dit }: VueDeLaVisite): string => plaque(esc(retour), 'data-retour-carte data-id="retour-carte"')
  + (dit ? `<div role="${dit.alerte ? 'alert' : 'status'}" data-zone-posee="dit">${glose({ texte: esc(dit.texte), variante: dit.alerte ? 'avertissement' : 'courante' })}${
    dit.part === undefined ? '' : jauge(dit.part, { teinte: 'or', taille: 'forte' })}</div>` : '');
