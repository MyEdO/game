/**
 * LE RELEVÉ DU BÂTI : ce que la marche, le regard et les portes lisent de toute une ville, calculé à la construction de sa
 * page et servi avec elle ; ses dessins (`dessinsServis.ts`) se lisent autour de l'œil. MyEdO/game#7374
 */
import { hash32 } from '../../../lib/hash';
import { tableTotale } from '../../../lib/tableTotale';
import type { Scene } from '../scene';
import type { DecorsDuBati } from '../volume/partsDesCases';
import { preparerLeMorceau, reunirLeBati, type BatiDUnMorceau } from './atelierDuMonde';
import { ecrireLeDessin } from './dessinsServis';
import type { MorceauDeBati } from './morceaux';
import { VUES_DU_BATI, type VueDuBati } from './vues';

/** Les parts d'un mètre qu'un relevé garde. */
const FINESSE = 1e5;
/** Un morceau relevé : ses `plans` y sont ceux qu'aucun de ses `batiments` ne porte. */
type ReleveEcrit = Omit<BatiDUnMorceau, 'vitres'> & { vitres: [string, unknown][] };
/** Le fichier servi : l'empreinte de la scène relevée (`empreinteDuBati`), le relevé de chacun de ses morceaux, et le nom des fichiers
 *  de leurs vues. */
export interface ReleveServi { empreinte: number; morceaux: readonly ReleveEcrit[]; dessins?: readonly Record<VueDuBati, string>[] }

/** Un morceau déjà écrit par ligne, sans relire ses nombres infinis. */
export function ecrireLeReleveServi(empreinte: number, morceaux: readonly string[], dessins?: ReleveServi['dessins']): string {
  const entete = JSON.stringify({ empreinte, dessins }).slice(0, -1);
  return `${entete},"morceaux":[${morceaux.length ? `\n${morceaux.join(',\n')}\n` : ''}]}`;
}

/** L'infini s'écrit en un nombre que `JSON.parse` relit tel. */
const infini = (v: number): unknown => (JSON as unknown as { rawJSON(texte: string): unknown }).rawJSON(v > 0 ? '1e999' : '-1e999');
/** Le relevé `releve` en JSON, que relit `lireLeReleve`. */
export const ecrireLeReleve = ({ plans, ...releve }: BatiDUnMorceau): string => JSON.stringify({ ...releve, plans: plans.filter((p) => !releve.batiments.some((b) => b.plan === p)) }, (cle, v: unknown) => {
  if (v instanceof Map) return [...v];
  if (typeof v !== 'number') return v;
  if (Number.isNaN(v)) throw new Error(`Le relevé d'un morceau porte un nombre invalide : ${cle}.`);
  return Number.isFinite(v) ? Math.round(v * FINESSE) / FINESSE : infini(v);
});
/** Ce qui se sert de `morceau` : son relevé en JSON et les octets de chacune de ses vues. */
export function ecrireLeMorceau(morceau: MorceauDeBati) {
  const { releve, vues } = preparerLeMorceau(morceau);
  return { releve: ecrireLeReleve(releve), vues: tableTotale(VUES_DU_BATI, (vue) => ecrireLeDessin(vues[vue])) };
}

/** Les parts d'un mètre que compte une empreinte : deux moteurs JavaScript ne rendent pas le même dernier bit d'un cosinus. */
const GRAIN = 1e8;
/** L'empreinte de ce dont dépend le bâti de `scene`, la même pour qui le relève et pour qui le lit. */
export const empreinteDuBati = (scene: Scene, decors: DecorsDuBati): number => hash32(JSON.stringify([
  scene.emprises, scene.batiments, scene.quais, scene.pontons, scene.fleuve, scene.courbesDeNiveau, scene.terrasses, scene.montees,
  scene.origineDuReleve, scene.metresPerTile, decors,
], (_, v: unknown) => (typeof v === 'number' ? Math.round(v * GRAIN) / GRAIN : v)));

/** Le bâti que porte le relevé `servi`, sans un lot. */
export const lireLeReleve = (servi: Pick<ReleveServi, 'morceaux'>): BatiDUnMorceau =>
  reunirLeBati(servi.morceaux.map((m) => ({
    ...m, plans: [...m.batiments.map((b) => b.plan), ...m.plans], vitres: new Map(m.vitres) as BatiDUnMorceau['vitres'],
  })));
