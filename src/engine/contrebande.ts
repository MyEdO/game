/** Ce qui rend une cargaison illicite, en fonctions pures (`contrebande.json`). Salzenmund 69 l.35-46 ; Salzenmund 71 l.71-81 ; MyEdO/game#7473 */
import type { z } from 'zod';
import type { traficSchema } from '../data/schemas/grammaire/contrebande';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { CargoLot } from './cargo';

/** Les cargaisons qu'un lieu taxe ou interdit sous un statut (`market.trafic`). */
export type Trafic = z.output<typeof traficSchema>;

/** Le rang de la nature `id`, 0 pour la moindre. */
export function rangDeLaNature(id: string, cat: Catalogue): number {
  const rang = cat['contrebande.json'].natures.findIndex((n) => n.id === id);
  return garanti(rang < 0 ? undefined : rang, id, 'nature de contrebande');
}

/** La pire des natures `ids`, `undefined` sans aucune. */
const pire = (ids: readonly string[], cat: Catalogue): string | undefined =>
  ids.reduce<string | undefined>((p, id) => (p === undefined || rangDeLaNature(id, cat) > rangDeLaNature(p, cat) ? id : p), undefined);

/** La nature du lot `lot` au lieu dont le marché déclare `trafic` : la pire entre la sienne et celles que le lieu donne à son
 *  bien ; `undefined`, licite. */
export function natureAuLieu(lot: Pick<CargoLot, 'cargoId' | 'nature'>, trafic: readonly Trafic[] | undefined, cat: Catalogue): string | undefined {
  const duLieu = (trafic ?? []).flatMap((t) => t.cargaisons).filter((c) => c.cargaison.id === lot.cargoId).map((c) => c.nature.id);
  return pire([...(lot.nature === undefined ? [] : [lot.nature]), ...duLieu], cat);
}

/** La nature dont le lot `lot` répond à un contrôle au lieu dont le marché déclare `trafic` : `natureAuLieu`, sauf couverte par ses
 *  papiers. */
export function natureIllicite(lot: Pick<CargoLot, 'cargoId' | 'nature' | 'papiers'>, trafic: readonly Trafic[] | undefined, cat: Catalogue): string | undefined {
  const nature = natureAuLieu(lot, trafic, cat);
  return nature !== undefined && lot.papiers !== undefined && rangDeLaNature(lot.papiers, cat) >= rangDeLaNature(nature, cat) ? undefined : nature;
}
