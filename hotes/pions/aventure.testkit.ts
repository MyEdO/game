/** Manipulations du rendu d'une aventure sous jsdom. MyEdO/game#5236 */
import type { ApercuDAventure } from './renduDAventure';
import { vi } from 'vitest';
import * as figures from '../kit/figures';
import { esc, type Apercu } from '../kit/kit';
import { installerLesSurvols } from '../kit/survols';
import { tableDuLivre } from '../../src/hote/texteDuLivre';

export function texteDeLApercu(el: HTMLElement): string {
  const a = JSON.parse(el.dataset.apercu!) as Apercu;
  return [a.nom, a.nature, a.texte, a.pied, a.planche?.replace(/<[^>]*>/g, ' ')].join('\n');
}

export function installerLesBulles(): void { installerLesSurvols({ table: tableDuLivre }); }
export const gesteDeTalent = (apercu: ApercuDAventure) => ({ id: 'mira', offre: { geste: { action: 'talent' as const, indice: 0 }, apercu } });
export const refusEnBulle = (raison: string) => `data-bulle="${esc(raison)}"`;

/** Le rang du kit retouché en son seul fichier (`hotes/kit/figures.ts`) : sa racine porte une marque de plus. */
export function retoucherLeRang() {
  const vrai = figures.rang;
  const ns = figures as unknown as Record<string, unknown>;
  vi.spyOn(ns, 'rang', 'get').mockReturnValue((r: figures.Rang) => vrai(r).replace('data-primitive="rang"', 'data-primitive="rang" data-retouche'));
}
