/** Les commandes posées sur une visite 3D. MyEdO/game#5236 */
import { esc, jauge, plaque } from './kit';
import { glose } from './textes';

/** La barre d'une visite en table. */
export const VISITE = { cadres: [], socle: [] } as const;

/** Ce que la barre d'une visite montre : son `retour`, et ce qu'elle dit (`null`, rien) : l'`alerte` d'un échec, la
 *  `part` chargée, ou les commandes. */
export interface VueDeLaVisite { retour: string; dit: { texte: string; alerte?: true; part?: number } | null }

export const barreDeLaVisite = ({ retour, dit }: VueDeLaVisite): string => plaque(esc(retour), 'data-retour-carte data-id="retour-carte"')
  + (dit ? `<div role="${dit.alerte ? 'alert' : 'status'}" data-zone-posee="dit">${glose({ texte: esc(dit.texte), variante: dit.alerte ? 'avertissement' : 'courante' })}${
    dit.part === undefined ? '' : jauge(dit.part, { teinte: 'or', taille: 'forte' })}</div>` : '');
