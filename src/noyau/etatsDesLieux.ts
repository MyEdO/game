/**
 * LES ÉTATS DES LIEUX (MyEdO/game#5480, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.3), tenus par id de lieu : les lots de
 * marchandise (`CargoLot`) que tient un lieu de la carte (`EtatDeJeu.fretDesLieux`), en points d'Encombrement, et son
 * échange de ravitaillement (`EtatDeJeu.ravitaillementEchange`), signé. L'op `apporterDuFret` pose des lots au lieu où se
 * tient la compagnie du porteur ; un prix en fret (`Prix.objets`, ligne `{ cargo, enc }`) les y prend, tout ou rien, par la couture du prix
 * (`refusDuPrix`, `payerLePrix`, `noyau/bourseFlow.ts`) ; l'op `echangerDuRavitaillement` y importe ou y vend du
 * ravitaillement. Les états des événements de colonie : la ruine annoncée (`ruinesAnnoncees`), le blocus (`blocus`) et la
 * jungle qui avance (`jungle`, en Déforestations restantes). Le jour où l'on y a cherché la contrebande (`recherchesDuMilieu`), et le Marchandage fait à chacun de ses établissements (`marchandagesDesLieux`). Les postes d'un lieu, leurs
 * chefs et ses morts à remplacer (`postesDesLieux`, `noyau/garde.ts`). Les villes gouvernées (`villes`, `noyau/villes.ts`). Seul écrivain des états tenus par lieu (`ecrireAuLieu`).
 * Lustria 86 l.37, l.38, l.40 ; Lustria 87 l.15, l.75, l.91
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { IdDeCompagnie } from './designations';
import { cargoTotalEnc, nomDeLaCargaison, removeCargo, type CargoLot } from '../engine/cargo';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeDonnee, type EntreeDuJournal, type EtatDuLieuJournalise } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { compagnieParId } from './compagnies';
import { nomDuLieu, refusDuNoeud } from './worldMap';

/** Le siège ferme-t-il les routes du lieu `lieu` (`EtatDesPostes.vivres`). PUR. MyEdO/game#7708 */
export const estEnferme = (s: Pick<Jeu, 'postesDesLieux'>, lieu: IdDeLieu): boolean => s.postesDesLieux[lieu]?.vivres?.enfermee === true;

/** Le lieu `lieu` n'a-t-il plus de vivres (`EtatDesPostes.vivres`). PUR. ADE II 27 l.42 ; MyEdO/game#7708 */
export const lieuAffame = (s: Pick<Jeu, 'postesDesLieux'>, lieu: IdDeLieu): boolean => s.postesDesLieux[lieu]?.vivres?.faim !== undefined;

/** Ce que lit le fret : le fret des lieux, les positions des compagnies et le catalogue de la partie. */
export type EtatDuFret = Pick<Jeu, 'fretDesLieux' | 'compagnies' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>;

/** `enc` points d'Encombrement de la marchandise `cargo`, une ligne de fret d'un prix résolu. */
export interface FretDuPrix { cargo: string; enc: number }

/** L'Encombrement total de la marchandise `cargo` au fret du lieu `lieu`. */
export const fretDuLieu = (s: Pick<Jeu, 'fretDesLieux'>, lieu: IdDeLieu, cargo: string): number => cargoTotalEnc(s.fretDesLieux[lieu] ?? [], cargo);

/** Le lieu dont la compagnie `compagnie`, celle du groupe par défaut, lit et écrit le fret et la terre : celui de sa position ;
 *  `undefined` en route ou hors carte. MyEdO/game#7111 */
export const lieuDuFret = (s: EtatDuFret, compagnie: IdDeCompagnie = s.compagnieDuGroupe): IdDeLieu | undefined => compagnieParId(s, compagnie)?.position?.lieu;

export const nomDeLaMarchandise = (s: EtatDuFret, cargo: string): string => nomDeLaCargaison(cargo, catalogueDu(s));

/** Pourquoi le fret du lieu de `compagnie` (`lieuDuFret`) ne fournit pas les lignes `lignes`, chaque marchandise sommée : sans position, ou la
 *  première marchandise qu'il ne tient pas en assez d'Encombrement ; `null` s'il les fournit. */
export function refusDuFret(s: EtatDuFret, lignes: readonly FretDuPrix[], compagnie?: IdDeCompagnie): RaisonDuRefus | null {
  if (!lignes.length) return null;
  const lieu = lieuDuFret(s, compagnie);
  if (lieu === undefined) return { motif: 'horsDesLieux' };
  for (const [cargo, enc] of sommeDesLignes(lignes)) {
    const stock = fretDuLieu(s, lieu, cargo);
    if (stock < enc) return { motif: 'fretInsuffisant', cargo: { id: cargo }, n: enc, stock };
  }
  return null;
}

/** Les lignes `lignes`, l'Encombrement de chaque marchandise sommé. */
const sommeDesLignes = (lignes: readonly FretDuPrix[]): Map<string, number> => {
  const somme = new Map<string, number>();
  for (const l of lignes) somme.set(l.cargo, (somme.get(l.cargo) ?? 0) + l.enc);
  return somme;
};

/** Les états de l'état de jeu tenus par lieu de la carte, par id de lieu. */
type EtatParLieu = 'fretDesLieux' | 'ravitaillementEchange' | 'mecenes' | 'ruinesAnnoncees' | 'blocus' | 'guetRenforce' | 'postesDesLieux' | 'jungle' | 'recherchesDuMilieu' | 'marchandagesDesLieux' | 'villes' | 'etatsPosesDesLieux';

/** Écrit au lieu `lieu` l'état `champ` par `ecrire`, depuis sa valeur (absente : `undefined`) ; `undefined` rendu l'efface.
 *  SEUL écrivain des états tenus par lieu. */
export function ecrireAuLieu<K extends EtatParLieu>(get: Get, set: Set, champ: K, lieu: IdDeLieu, ecrire: (valeur: Jeu[K][IdDeLieu] | undefined) => Jeu[K][IdDeLieu] | undefined): void {
  const etats: { readonly [C in EtatParLieu]: Readonly<Record<IdDeLieu, Jeu[C][IdDeLieu]>> } = get();
  const { [lieu]: actuelle, ...autres } = etats[champ];
  const neuve = ecrire(actuelle);
  set({ [champ]: neuve === undefined ? autres : { ...autres, [lieu]: neuve } } as Partial<Pick<Jeu, EtatParLieu>>);
}

/** Écrit le fret du lieu `lieu` par `ecrire`, depuis ses lots (aucun : `[]`). */
const ecrireLeFret = (get: Get, set: Set, lieu: IdDeLieu, ecrire: (lots: CargoLot[]) => CargoLot[]) =>
  ecrireAuLieu(get, set, 'fretDesLieux', lieu, (lots) => ecrire(lots ?? []));

/** Prend les lignes `lignes` au fret du lieu de `compagnie`, tout ou rien : un refus (`refusDuFret`) laisse le fret tel quel et
 *  se rend. */
export function prendreLeFret(get: Get, set: Set, lignes: readonly FretDuPrix[], compagnie?: IdDeCompagnie): RaisonDuRefus | null {
  const refus = refusDuFret(get(), lignes, compagnie);
  if (refus || !lignes.length) return refus;
  const lieu = lieuDuFret(get(), compagnie)!;
  ecrireLeFret(get, set, lieu, (lots) => [...sommeDesLignes(lignes)].reduce((reste, [cargo, enc]) => removeCargo(reste, cargo, enc).lots, lots));
  return null;
}

/** Apporte `enc` points d'Encombrement de la marchandise `cargo` au fret du lieu `lieu`, en un lot neuf ; refusée
 *  (`refusAuLieu`), ou sous 1 point, elle ne pose rien. Lustria 86 l.40 */
export function apporterDuFret(get: Get, set: Set, cargo: string, enc: number, lieu: IdDeLieu | undefined): EntreeDuJournal[] {
  if (lieu === undefined || enc < 1) return [];
  const lot: CargoLot = { uid: get().forgerUnId('it'), cargoId: cargo, enc, basePriceGold: 0 };
  ecrireLeFret(get, set, lieu, (lots) => [...lots, lot]);
  return [entreeDeDonnee({ category: 'cargoes', id: cargo }, { nature: 'fretApporte', enc, lieu: nomDuLieu(get().worldMap, lieu) })];
}

/** Ajoute `n` (signé : un import, une vente) à l'échange de ravitaillement du lieu de `compagnie`, que `ravitaillementDuLieu`
 *  additionne ; refusée (`refusDeLEtatDuLieu`), ou à 0, elle ne pose rien. Lustria 86 l.37, l.40 */
export function echangerDuRavitaillement(get: Get, set: Set, n: number, compagnie?: IdDeCompagnie): EntreeDuJournal[] {
  const lieu = lieuDuFret(get(), compagnie);
  if (lieu === undefined || n === 0) return [];
  ecrireAuLieu(get, set, 'ravitaillementEchange', lieu, (echange) => ((echange ?? 0) + n) || undefined);
  return [{ sorte: 'ravitaillementEchange', lieu: nomDuLieu(get().worldMap, lieu), n }];
}

/** Le refus d'une op jouée au lieu `lieu` (un apport de fret, le changement d'un habitant), absent de la carte, ou à aucun. */
export const refusAuLieu = (s: Pick<Jeu, 'worldMap'>, lieu: IdDeLieu | undefined): RaisonDuRefus | null =>
  (lieu === undefined ? { motif: 'horsDesLieux' } : refusDuNoeud(s, { lieu }));

/** Le refus d'une op au lieu de `compagnie`, qui y échange du ravitaillement (`echangerDuRavitaillement`) ou y pose un état (`annoncerLaRuine`, `bloquerLePort`, `renforcerLeGuet`, `jungleQuiAvance`,
 *  `defricher`) : elle ne se tient en aucun lieu ; `null` : elle se joue. Lustria 86 l.37, l.40 ; Lustria 87 l.15, l.75, l.91 */
export const refusDeLEtatDuLieu = (s: EtatDuFret, compagnie?: IdDeCompagnie): RaisonDuRefus | null => (lieuDuFret(s, compagnie) === undefined ? { motif: 'horsDesLieux' } : null);

/** L'entrée du journal qui dit l'état `etat` du lieu `lieu`. */
export const entreeDeLEtat = (s: Pick<Jeu, 'worldMap'>, etat: EtatDuLieuJournalise, lieu: IdDeLieu, n?: number): EntreeDuJournal =>
  ({ sorte: 'etatDuLieu', etat, lieu: nomDuLieu(s.worldMap, lieu), ...(n === undefined ? {} : { n }) });

/** Pose au lieu de `compagnie` l'état `champ` (`true`), sans position rien ; rend l'entrée du journal qui le dit.
 *  Lustria 87 l.15, l.75 ; DSLF 084 l.18 */
export function poserAuLieu(get: Get, set: Set, champ: 'ruinesAnnoncees' | 'blocus' | 'guetRenforce', compagnie?: IdDeCompagnie): EntreeDuJournal[] {
  const lieu = lieuDuFret(get(), compagnie);
  if (lieu === undefined) return [];
  ecrireAuLieu(get, set, champ, lieu, () => true);
  return [entreeDeLEtat(get(), champ === 'ruinesAnnoncees' ? 'ruineAnnoncee' : champ, lieu)];
}

/** Lève au lieu `lieu` l'état `champ` posé (l'Effet de scène `leverLaRuine` ou `leverLeBlocus`) ; rend l'entrée du
 *  journal qui le dit, aucune s'il n'était pas posé. Lustria 87 l.15, l.75 */
export function leverAuLieu(get: Get, set: Set, champ: 'ruinesAnnoncees' | 'blocus', lieu: IdDeLieu): EntreeDuJournal[] {
  if (!get()[champ][lieu]) return [];
  ecrireAuLieu(get, set, champ, lieu, () => undefined);
  return [entreeDeLEtat(get(), champ === 'blocus' ? 'blocusLeve' : 'ruineLevee', lieu)];
}

/** Porte à `n` les Déforestations dues au lieu de `compagnie` avant toute Construction (`EtatDeJeu.jungle`), jamais à moins
 *  qu'il n'en doit déjà. Lustria 87 l.91 */
export function jungleQuiAvance(get: Get, set: Set, n: number, compagnie?: IdDeCompagnie): EntreeDuJournal[] {
  const lieu = lieuDuFret(get(), compagnie);
  if (lieu === undefined) return [];
  ecrireAuLieu(get, set, 'jungle', lieu, (dues) => Math.max(dues ?? 0, n));
  return [entreeDeLEtat(get(), 'jungle', lieu, get().jungle[lieu])];
}

/** Une Déforestation due de moins au lieu de `compagnie` (`EtatDeJeu.jungle`) ; l'état s'efface à 0. Rien sans jungle.
 *  Lustria 87 l.91 */
export function defricher(get: Get, set: Set, compagnie?: IdDeCompagnie): EntreeDuJournal[] {
  const lieu = lieuDuFret(get(), compagnie);
  if (lieu === undefined || !get().jungle[lieu]) return [];
  ecrireAuLieu(get, set, 'jungle', lieu, (dues) => ((dues ?? 0) - 1) || undefined);
  return [entreeDeLEtat(get(), 'defriche', lieu, get().jungle[lieu] ?? 0)];
}
