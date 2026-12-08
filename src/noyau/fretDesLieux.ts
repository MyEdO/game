/**
 * LE FRET DES LIEUX (MyEdO/game#5480, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : les lots de marchandise
 * (`CargoLot`) que tient un lieu de la carte (`EtatDeJeu.fretDesLieux`), en points d'Encombrement. L'op `apporterDuFret` y
 * pose des lots au lieu où se tient le groupe ; un prix en fret (`Prix.objets`, ligne `{ fret, enc }`) les y prend, tout ou
 * rien, par la couture du prix (`refusDuPrix`, `payerLePrix`, `noyau/bourseFlow.ts`). Lustria 86 l.40
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import { cargoTotalEnc, removeCargo, type CargoLot } from '../engine/cargo';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { positionDuGroupe } from './compagnies';
import { t } from '../i18n';

/** Ce que lit le fret : le fret des lieux, la position du groupe et le catalogue de la partie. */
export type EtatDuFret = Pick<Jeu, 'fretDesLieux' | 'compagnies' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>;

/** `enc` points d'Encombrement de la marchandise `cargo`, une ligne de fret d'un prix résolu. */
export interface FretDuPrix { cargo: string; enc: number }

/** L'Encombrement total de la marchandise `cargo` au fret du lieu `lieu`. */
export const fretDuLieu = (s: Pick<Jeu, 'fretDesLieux'>, lieu: IdDeLieu, cargo: string): number => cargoTotalEnc(s.fretDesLieux[lieu] ?? [], cargo);

/** Le lieu dont le groupe lit et écrit le fret : celui de sa position ; `undefined` en route ou hors carte. */
const lieuDuFret = (s: EtatDuFret): IdDeLieu | undefined => positionDuGroupe(s)?.lieu;

const nomDeLaMarchandise = (s: EtatDuFret, cargo: string): string => entreeDe('cargoes', cargo, catalogueDu(s))?.label ?? cargo;

/** Pourquoi le fret du lieu du groupe ne fournit pas les lignes `lignes`, chaque marchandise sommée : sans position, ou la
 *  première marchandise qu'il ne tient pas en assez d'Encombrement ; `null` s'il les fournit. */
export function refusDuFret(s: EtatDuFret, lignes: readonly FretDuPrix[]): string | null {
  if (!lignes.length) return null;
  const lieu = lieuDuFret(s);
  if (lieu === undefined) return t('eff.fretSansLieu', { cargo: nomDeLaMarchandise(s, lignes[0].cargo) });
  for (const [cargo, enc] of sommeDesLignes(lignes)) {
    const stock = fretDuLieu(s, lieu, cargo);
    if (stock < enc) return t('eff.fretRefuse', { cargo: nomDeLaMarchandise(s, cargo), n: enc, stock });
  }
  return null;
}

/** Les lignes `lignes`, l'Encombrement de chaque marchandise sommé. */
const sommeDesLignes = (lignes: readonly FretDuPrix[]): Map<string, number> => {
  const somme = new Map<string, number>();
  for (const l of lignes) somme.set(l.cargo, (somme.get(l.cargo) ?? 0) + l.enc);
  return somme;
};

/** Écrit le fret du lieu `lieu` par `ecrire`, depuis ses lots (aucun : `[]`). */
const ecrireLeFret = (get: Get, set: Set, lieu: IdDeLieu, ecrire: (lots: CargoLot[]) => CargoLot[]) =>
  set({ fretDesLieux: { ...get().fretDesLieux, [lieu]: ecrire(get().fretDesLieux[lieu] ?? []) } });

/** Prend les lignes `lignes` au fret du lieu du groupe, tout ou rien : un refus (`refusDuFret`) laisse le fret tel quel et
 *  se rend. */
export function prendreLeFret(get: Get, set: Set, lignes: readonly FretDuPrix[]): string | null {
  const refus = refusDuFret(get(), lignes);
  if (refus || !lignes.length) return refus;
  const lieu = lieuDuFret(get())!;
  ecrireLeFret(get, set, lieu, (lots) => [...sommeDesLignes(lignes)].reduce((reste, [cargo, enc]) => removeCargo(reste, cargo, enc).lots, lots));
  return null;
}

/** Le refus de l'op `apporterDuFret` de la marchandise `cargo` : le groupe ne se tient en aucun lieu ; `null` : elle se joue. */
export const refusDApporterDuFret = (s: EtatDuFret, cargo: string): string | null =>
  (lieuDuFret(s) === undefined ? t('eff.fretSansLieu', { cargo: nomDeLaMarchandise(s, cargo) }) : null);

/** Apporte `enc` points d'Encombrement de la marchandise `cargo` au fret du lieu du groupe, en un lot neuf ; refusée
 *  (`refusDApporterDuFret`), ou sous 1 point, elle ne pose rien. Lustria 86 l.40 */
export function apporterDuFret(get: Get, set: Set, cargo: string, enc: number): EntreeDuJournal[] {
  const lieu = lieuDuFret(get());
  if (lieu === undefined || enc < 1) return [];
  const lot: CargoLot = { uid: get().forgerUnId('it'), cargoId: cargo, enc, basePriceGold: 0 };
  ecrireLeFret(get, set, lieu, (lots) => [...lots, lot]);
  return [entreeDeDonnee({ category: 'cargoes', id: cargo }, { nature: 'fretApporte', enc })];
}
