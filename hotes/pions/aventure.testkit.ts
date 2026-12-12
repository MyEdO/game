/** Manipulations du rendu d'une aventure sous jsdom. MyEdO/game#5236 */
import { vi } from 'vitest';
import * as figures from '../kit/figures';
import { apercuDe, esc, type Apercu } from '../kit/kit';
import { installerLesSurvols } from '../kit/survols';
import { texteDuLivre } from './bulles';
import { attributsDAventure } from './piecesDAventure';

export function texteDeLApercu(el: HTMLElement): string {
  const a = JSON.parse(el.dataset.apercu!) as Apercu;
  return [a.nom, a.nature, a.texte, a.pied, a.planche?.replace(/<[^>]*>/g, ' ')].join('\n');
}

export function installerLesBulles(): void { installerLesSurvols(texteDuLivre); }
export const gesteDeTalent = (apercu: Apercu) => attributsDAventure('talent') + apercuDe(apercu);
export const refusEnBulle = (raison: string) => `data-bulle="${esc(raison)}"`;

/** Le rang du kit retouché en son seul fichier (`hotes/kit/figures.ts`) : sa racine porte une marque de plus. */
export function retoucherLeRang() {
  const vrai = figures.rang;
  const ns = figures as unknown as Record<string, unknown>;
  vi.spyOn(ns, 'rang', 'get').mockReturnValue((r: figures.Rang) => vrai(r).replace('data-primitive="rang"', 'data-primitive="rang" data-retouche'));
}
