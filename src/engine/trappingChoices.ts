/**
 * Emplacements de DOTATION (`{pick, of}`, `{wildcard}`, `{id, qualityChoice}`, `{id, choix}` des `TrappingRef`, et les Atouts au choix
 * d'un `{wildcard, qualityChoice}`) d'une liste de dotations (`dotationsDuHeros`, `dotationsDuPnj`) : leur énumération
 * canonique, `emplacementsDeDotation`, et leur résolveur, `resolveTrappingChoices`. Un lot (`{lot}`, option d'un
 * `{pick, of}`) n'est pas un emplacement. Chaque emplacement a une adresse `adresseDeCreation.dotation(chemin)` ; les
 * choix du joueur (`ChoixDeCreation.trappingChoices`) ou de l'auteur d'un PNJ sont rangés par ces adresses. Seul ce
 * module LIT la valeur d'un choix (`brancheChoisie`, `idChoisi`, `atoutChoisi`).
 */
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { refLabel, trappingRefLabel } from '../data/schemas/catalogue/libelles';
import { poolDeSpecs, runesDeDotation } from '../data/schemas/catalogue/ids';
import {
  armesChoisissables,
  DEFAULT_FABRICATION_ATOUT,
  fabricationAtouts,
  qualitesALaNaissance,
  idDObjet,
  type BrancheDeDotation,
  objetsMagiquesChoisissables,
  repondAuJoker,
  type JokerDArme,
  type JokerDeDotation,
} from '../data/schemas/catalogue/objets';
import { dotationsEchangeables, type DotationAuChoix, type PorteurDEchange } from '../data/schemas/catalogue/echanges';
import { levelsForCareer, ligneDuHeros, speciesSize, tailleDuProfil, type NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { estClasseDeRune, type QualityRef, type TrappingRef } from '../data/schemas/grammaire/reference';
import { adresseDeCreation, type AdresseDeCreation } from './adresseDeCreation';
import { atoutsMinimaux } from './qualities/craftEconomy';
import { parseRefKey, refKey } from './careerSlots';
import { groupsFor } from './groups';
import { possessionASaTaille, tailleALaNaissance } from './size';
import type { Combatant } from './types';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';

/** Choix de dotation : index de branche d'un `{pick, of}`, id d'objet d'un `{wildcard}`, spécialisation d'un `{id, choix}`, clé de combinaison d'Atouts
 *  d'un `{id, qualityChoice}` ou d'un `{wildcard, qualityChoice}` (`valeursDeLEmplacement`). */
export type ChoixDeDotation = Record<AdresseDeCreation, number | string>;

/** Un lot dont chaque objet porte la même rune au choix. DPG 34 l.119 */
type LotGrave = Extract<TrappingRef, { lot: unknown }>;
type Situe<T> = { adresse: AdresseDeCreation; chemin: readonly number[] } & T;
/** Un emplacement que porte une dotation elle-même (`emplacement`). */
type EmplacementPorte = Situe<
  | { sorte: 'branches'; ref: DotationAuChoix }
  | { sorte: 'joker'; ref: JokerDArme }
  | { sorte: 'objetMagique'; ref: Exclude<JokerDeDotation, JokerDArme> }
  | { sorte: 'atout'; ref: Extract<TrappingRef, { id: string; type?: never }> | LotGrave }
  | { sorte: 'specialisation'; ref: Extract<TrappingRef, { id: string; type?: never }> }
>;
/** Un emplacement de dotation, à son adresse. `chemin` : cf. `adresseDeCreation.dotation`. L'emplacement `atout` porte
 *  la dotation à `qualityChoice` qui le demande : un objet du catalogue, un lot gravé, ou un joker (son sous-emplacement). */
export type EmplacementDeDotation = EmplacementPorte | Situe<{ sorte: 'atout'; ref: JokerDArme }>;
type EmplacementABranches = Extract<EmplacementDeDotation, { sorte: 'branches' }>;
type EmplacementJoker = Extract<EmplacementDeDotation, { sorte: 'joker' }>;
type EmplacementDObjetMagique = Extract<EmplacementDeDotation, { sorte: 'objetMagique' }>;
type EmplacementAtout = Extract<EmplacementDeDotation, { sorte: 'atout' }>;
type EmplacementDeSpecialisation = Extract<EmplacementDeDotation, { sorte: 'specialisation' }>;

/** Les dotations de la classe de la carrière `careerId`. LDB 05 l.552 */
export function dotationsDeLaClasse(careerId: string, cat: Catalogue = catalogueDuProcessus()): TrappingRef[] {
  return entreeDe('classes', entreeDe('careers', careerId, cat)?.class.id, cat)?.trappings ?? [];
}

/** Les dotations de Classe et de Carrière du héros `p`, échangeables selon sa race. LDB 05 l.552, l.572 ; EDO 11 l.19 ; DPG 20 l.31-43 */
export function dotationsDuHeros(p: PorteurDEchange, careerId: string, careerLevel: number = 1, cat: Catalogue = catalogueDuProcessus()): TrappingRef[] {
  return dotationsEchangeables([...dotationsDeLaClasse(careerId, cat), ...dotationsDesNiveaux(ligneDuHeros(p, careerId, cat), careerLevel)], p, cat);
}

/** Les dotations des Niveaux `levels` jusqu'au rang `niveau`. LDB 05 l.572 */
export const dotationsDesNiveaux = (levels: readonly NiveauDeCarriere[], niveau: number): TrappingRef[] =>
  levels.filter((l) => l.niveau <= niveau).flatMap((l) => l.trappings);

/** EDO 11 l.19 */
export const dotationsDuPnj = (careerId: string, niveau: number, cat: Catalogue = catalogueDuProcessus()): TrappingRef[] =>
  dotationsDesNiveaux(levelsForCareer(careerId, cat), niveau);

function emplacement(ref: BrancheDeDotation, chemin: readonly number[]): EmplacementPorte | undefined {
  const adresse = adresseDeCreation.dotation(chemin);
  if ('pick' in ref) return { adresse, chemin, sorte: 'branches', ref };
  if ('lot' in ref) return 'qualityChoice' in ref ? { adresse, chemin, sorte: 'atout', ref } : undefined;
  if ('wildcard' in ref) return ref.wildcard === 'arme' ? { adresse, chemin, sorte: 'joker', ref } : { adresse, chemin, sorte: 'objetMagique', ref };
  if ('qualityChoice' in ref && ref.qualityChoice) return { adresse, chemin, sorte: 'atout', ref };
  if ('choix' in ref && ref.choix) return { adresse, chemin, sorte: 'specialisation', ref };
  return undefined;
}

/** `ref` est-elle un emplacement de dotation (sinon une ref concrète) ? */
export function estEmplacementDeDotation(ref: TrappingRef): boolean {
  return emplacement(ref, []) !== undefined;
}

/** L'emplacement que porte la branche `j` d'un `{pick, of}`, s'il y en a un. */
export function sousEmplacement(e: EmplacementABranches, j: number): EmplacementDeDotation | undefined {
  const branche = e.ref.of[j];
  return branche ? emplacement(branche, [...e.chemin, j]) : undefined;
}

/** Les Atouts au choix d'un joker à `qualityChoice`, à l'adresse `[...chemin, 0]`. */
function atoutDuJoker(e: EmplacementJoker): EmplacementDeDotation | undefined {
  const chemin = [...e.chemin, 0];
  return e.ref.qualityChoice ? { adresse: adresseDeCreation.dotation(chemin), chemin, sorte: 'atout', ref: e.ref } : undefined;
}

/** Les emplacements qui suivent `e` : celui de chaque branche d'un `{pick, of}` qui en porte un, les Atouts au choix
 *  d'un joker à `qualityChoice`. */
export function sousEmplacements(e: EmplacementDeDotation): EmplacementDeDotation[] {
  if (e.sorte === 'branches') return e.ref.of.flatMap((_, j) => sousEmplacement(e, j) ?? []);
  const atout = e.sorte === 'joker' ? atoutDuJoker(e) : undefined;
  return atout ? [atout] : [];
}

/** L'emplacement qui suit `e` selon `choices` : celui de la branche choisie d'un `{pick, of}`, les Atouts au choix
 *  d'un joker à `qualityChoice`. */
export function sousEmplacementActif(e: EmplacementDeDotation, choices: ChoixDeDotation): EmplacementDeDotation | undefined {
  if (e.sorte === 'branches') {
    const j = brancheChoisie(e, choices);
    return j === undefined ? undefined : sousEmplacement(e, j);
  }
  return e.sorte === 'joker' ? atoutDuJoker(e) : undefined;
}

function aplatir(e: EmplacementDeDotation): EmplacementDeDotation[] {
  return [e, ...sousEmplacements(e).flatMap(aplatir)];
}

/** Les emplacements de la liste `dotations`, chacun suivi des emplacements qui le suivent (`sousEmplacements`). */
export function emplacementsDeDotation(dotations: readonly TrappingRef[]): EmplacementDeDotation[] {
  return dotations.flatMap((ref, i) => {
    const e = emplacement(ref, [i]);
    return e ? aplatir(e) : [];
  });
}

/** Un emplacement porté directement par la liste des dotations, et non par une branche ou un joker. */
export function estEmplacementRacine(e: EmplacementDeDotation): boolean {
  return e.chemin.length === 1;
}

/** Les emplacements de la liste `dotations` que les choix `choices` ouvrent : chaque racine, puis celui que sa valeur
 *  retenue ouvre (`sousEmplacementActif`). */
export function emplacementsOuverts(dotations: readonly TrappingRef[], choices: ChoixDeDotation): EmplacementDeDotation[] {
  const suite = (e: EmplacementDeDotation): EmplacementDeDotation[] => {
    const sous = sousEmplacementActif(e, choices);
    return [e, ...(sous ? suite(sous) : [])];
  };
  return emplacementsDeDotation(dotations).filter(estEmplacementRacine).flatMap(suite);
}

/** La branche que l'emplacement `e` retient sans choix : la sienne, ou celle que retient la dotation qui le précède. */
function brancheParDefaut(e: EmplacementABranches, choices: ChoixDeDotation): number | string | undefined {
  if (e.ref.parDefaut !== 'commeLaPrecedente') return e.ref.parDefaut;
  const [rang] = e.chemin;
  return choices[adresseDeCreation.dotation([rang - 1])] ?? 0;
}

/** La branche choisie d'un `{pick, of}`, si `choices` en désigne une qui existe, sinon celle qu'il retient sans choix. */
export function brancheChoisie(e: EmplacementABranches, choices: ChoixDeDotation): number | undefined {
  const j = choices[e.adresse] ?? brancheParDefaut(e, choices);
  return typeof j === 'number' && j >= 0 && j < e.ref.of.length ? j : undefined;
}

/** L'objet choisi d'un `{wildcard}`, ou la spécialisation choisie d'un `{id, choix}` : la chaîne posée à son adresse. */
export function idChoisi(e: EmplacementDeDotation, choices: ChoixDeDotation): string | undefined {
  const v = choices[e.adresse];
  return typeof v === 'string' && v ? v : undefined;
}

/** Le joueur a-t-il tranché l'emplacement ? Un `{pick, of}` exige sa branche, un `{wildcard}` un objet, un `{id, choix}`
 *  sa spécialisation ; un `atout` l'est toujours (`valeurParDefaut`). L'emplacement qui suit (`sousEmplacementActif`)
 *  doit l'être aussi. */
export function emplacementTranche(e: EmplacementDeDotation, choices: ChoixDeDotation): boolean {
  const tranche = e.sorte === 'branches' ? brancheChoisie(e, choices) !== undefined : e.sorte === 'atout' ? true : idChoisi(e, choices) !== undefined;
  const sous = tranche ? sousEmplacementActif(e, choices) : undefined;
  return tranche && (!sous || emplacementTranche(sous, choices));
}

/** Une combinaison d'Atouts de Fabrication qu'offre un emplacement `atout` : sa clé (ses ids triés par id, joints par
 *  `+`), ses ids et les `qualities` qu'elle pose (`qualitesALaNaissance`). */
type CombinaisonDAtouts = { cle: string; ids: string[]; qualities: QualityRef[] };

/** Les runes que propose l'emplacement `atout` `e`, `undefined` s'il propose des Atouts de Fabrication. */
function runesProposees({ ref }: EmplacementAtout, cat: Catalogue): string[] | undefined {
  const classe = ref.qualityChoice!;
  if ('wildcard' in ref || !estClasseDeRune(classe)) return undefined;
  return runesDeDotation(classe, 'lot' in ref ? ref.lot.map(({ id }) => id) : [ref.id], cat);
}

/** Le nombre d'Atouts de l'emplacement `atout` `e` (`atoutsMinimaux`), sur l'Encombrement de l'objet doté. */
function nombreDAtouts({ ref }: EmplacementAtout, cat: Catalogue): number {
  const classe = ref.qualityChoice!;
  if (!('id' in ref) || estClasseDeRune(classe)) return 1;
  const enc = entreeDe('trappings', ref.id, cat)?.enc;
  return atoutsMinimaux(classe, typeof enc === 'number' ? enc : 0);
}

/** Les multi-ensembles de `n` Atouts de `atouts` pris à partir du rang `depuis`, dans leur ordre.
 *  LDB 60 l.26, l.30 */
function multiEnsembles(atouts: readonly string[], n: number, depuis: number, cat: Catalogue): string[][] {
  if (n === 0) return [[]];
  return atouts.slice(depuis).flatMap((id, k) => {
    const suivant = entreeDe('qualities', id, cat)?.capabilities?.repetable ? depuis + k : depuis + k + 1;
    return multiEnsembles(atouts, n - 1, suivant, cat).map((suite) => [id, ...suite]);
  });
}

/** Les combinaisons d'Atouts de Fabrication (`fabricationAtouts`), ou les runes, qu'offre l'emplacement `atout` `e`. */
function combinaisonsDAtouts(e: EmplacementAtout, cat: Catalogue): CombinaisonDAtouts[] {
  return (runesProposees(e, cat)?.map((id) => [id]) ?? multiEnsembles(fabricationAtouts(cat), nombreDAtouts(e, cat), 0, cat)).map((ids) => ({
    cle: [...ids].sort().join('+'),
    ids,
    qualities: qualitesALaNaissance(ids, cat),
  }));
}

/** La valeur de l'emplacement `atout` `e` sans choix : sa première rune, ou sa combinaison de `DEFAULT_FABRICATION_ATOUT` seul. */
export function valeurParDefaut(e: EmplacementAtout, cat: Catalogue = catalogueDuProcessus()): string {
  return runesProposees(e, cat)?.[0] ?? Array.from({ length: nombreDAtouts(e, cat) }, () => DEFAULT_FABRICATION_ATOUT).join('+');
}

/** La combinaison que `choices` pose sur l'emplacement `atout` `e` : celle dont la clé est la valeur choisie, sinon
 *  celle de `valeurParDefaut`. */
function combinaisonChoisie(e: EmplacementAtout, choices: ChoixDeDotation, cat: Catalogue): CombinaisonDAtouts {
  const combinaisons = combinaisonsDAtouts(e, cat);
  const v = choices[e.adresse];
  return combinaisons.find((c) => c.cle === v) ?? combinaisons.find((c) => c.cle === valeurParDefaut(e, cat))!;
}

/** La valeur que `choices` pose sur l'emplacement `atout` `e`, parmi `valeursDeLEmplacement(e)`. */
export function atoutChoisi(e: EmplacementAtout, choices: ChoixDeDotation, cat: Catalogue = catalogueDuProcessus()): string {
  return combinaisonChoisie(e, choices, cat).cle;
}

/** Ce qu'une arme au choix de carrière lit de son porteur : sa Taille et ses Groupes déclarés. */
export type PorteurDArme = Pick<Combatant, 'size' | 'groups'>;

/** Le porteur d'arme d'un personnage de l'espèce `sp` (`speciesSize`, `groupsFor`). */
export const porteurDeLEspece = (sp: EntreeDuDataset<'species'>, cat: Catalogue = catalogueDuProcessus()): PorteurDArme => ({ size: speciesSize(sp, cat), groups: groupsFor({ speciesId: sp.id }, cat) });

/** Le porteur d'arme d'un profil du bestiaire `cr` (`tailleDuProfil`, `groupsFor`). */
export const porteurDuProfil = (cr: Parameters<typeof tailleDuProfil>[0] & NonNullable<Parameters<typeof groupsFor>[0]['creature']>, cat: Catalogue = catalogueDuProcessus()): PorteurDArme => ({ size: tailleDuProfil(cr, cat), groups: groupsFor({ creature: cr }, cat) });

/** L'arme `a` est offerte au porteur `p` quand elle naîtrait à sa Taille chez lui (`tailleALaNaissance`) et qu'elle n'est pas
 *  réservée à un autre peuple. ADE II 2 l.649, l.651, l.753 ; #4110 (2026-11-15, 2026-11-16) ; #4091 (2026-12-20) */
const offerteAuPorteur = (a: ReturnType<typeof armesChoisissables>[number], p: PorteurDArme, cat: Catalogue): boolean =>
  possessionASaTaille(tailleALaNaissance({ armure: false, famille: a.groupe, sizeFor: a.sizeFor }, p.size, cat), p.size)
  && (a.reserveeA === undefined || (p.groups ?? []).includes(a.reserveeA));

/** Les valeurs qu'un choix peut poser sur l'emplacement `e` du porteur `porteur` : l'index de chaque branche
 *  d'un `{pick, of}`, chaque arme choisissable d'un `{wildcard}` (`armesChoisissables`) offerte au porteur
 *  (`offerteAuPorteur`), du seul Groupe `groupe` s'il en nomme un, ou chaque objet magique qui répond au sien
 *  (`objetsOfferts`), la clé de chaque combinaison d'Atouts de
 *  Fabrication d'un `atout` (LDB 60 l.7-32), chaque spécialisation du pool d'un `{id, choix}` (`poolDeSpecs`,
 *  CRB 018 l.1385). */
export function valeursDeLEmplacement(e: EmplacementDeDotation, porteur: PorteurDArme, cat: Catalogue = catalogueDuProcessus()): (number | string)[] {
  if (e.sorte === 'branches') return e.ref.of.map((_, j) => j);
  if (e.sorte === 'atout') return combinaisonsDAtouts(e, cat).map((c) => c.cle);
  if (e.sorte === 'specialisation') return poolDeSpecs(entreeDe('trappings', e.ref.id, cat) ?? {}, cat);
  if (e.sorte === 'objetMagique') return objetsOfferts(e, cat).map((o) => refKey(o.id, o.spec));
  const groupe = e.ref.groupe?.id;
  return armesChoisissables(cat).filter((a) => (groupe === undefined || a.groupe === groupe) && offerteAuPorteur(a, porteur, cat)).map((a) => a.id);
}

/** Les objets magiques choisissables qui répondent au joker de l'emplacement `e`. */
const objetsOfferts = (e: EmplacementDObjetMagique, cat: Catalogue) =>
  objetsMagiquesChoisissables(cat).filter((o) => repondAuJoker(e.ref, o.id, cat));

/** Le nom de la valeur `v` de l'emplacement à branches, joker, objet magique ou spécialisation `e` (`valeursDeLEmplacement`) : sa
 *  branche, son arme, son objet magique, ou l'objet à cette spécialisation. */
export function nomDeLaValeur(e: EmplacementABranches | EmplacementJoker | EmplacementDObjetMagique | EmplacementDeSpecialisation, v: number | string, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  if (e.sorte === 'specialisation') return refLabel('trappings', { id: e.ref.id, spec: String(v) }, undefined, cat);
  return e.sorte === 'branches' ? trappingRefLabel(e.ref.of[Number(v)], cat) : refLabel('trappings', parseRefKey(String(v)), undefined, cat);
}

/** Les Atouts de la valeur `v` de l'emplacement `atout` `e` (`valeursDeLEmplacement`), dans l'ordre de leur combinaison. */
export const atoutsDeLaValeur = (e: EmplacementAtout, v: number | string, cat: Catalogue = catalogueDuProcessus()): readonly string[] => combinaisonsDAtouts(e, cat).find((c) => c.cle === v)!.ids;

/** Le libellé de l'emplacement `e` : son choix de branches, sinon sa référence. MyEdO/game#6005 */
export function libelleDeLEmplacement(e: EmplacementDeDotation, cat: Catalogue = catalogueDuProcessus()): string {
  return e.sorte === 'branches' ? t('ecran.editeur.carriere.dotation') : trappingRefLabel(e.ref, cat);
}

/** Le libellé de la valeur `v` de l'emplacement `e` (`valeursDeLEmplacement`) : sa branche, son arme ou ses Atouts. */
export function libelleDeLaValeur(e: EmplacementDeDotation, v: number | string, cat: Catalogue = catalogueDuProcessus()): string {
  return e.sorte === 'atout' ? atoutsDeLaValeur(e, v, cat).map((id) => entreeDe('qualities', id, cat)!.label).join(', ') : nomDeLaValeur(e, v, cat);
}

/** La liste `dotations` aux emplacements résolus par `choices`. Un emplacement non tranché (`{pick, of}`
 *  sans branche, `{wildcard}` sans objet) reste tel quel, ignoré par le matérialiseur ; un emplacement `atout` reçoit
 *  les Atouts de sa combinaison choisie (`atoutChoisi`). Un lot rend ses membres, à sa place, chacun à la rune choisie d'un lot gravé. Chaque dotation
 *  résolue porte son `adresse` : la position de sa liste, puis la branche retenue et le rang dans un lot. */
export function resolveTrappingChoices(dotations: readonly TrappingRef[], choices: ChoixDeDotation, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: TrappingRef }[] {
  return dotations.flatMap((ref, i) => resoudre(ref, [i], choices, cat));
}

function resoudre(ref: BrancheDeDotation, chemin: readonly number[], choices: ChoixDeDotation, cat: Catalogue): { adresse: AdresseDeCreation; ref: TrappingRef }[] {
  if ('lot' in ref && !('qualityChoice' in ref)) return ref.lot.map((membre, k) => ({ adresse: adresseDeCreation.dotation([...chemin, k]), ref: membre }));
  const e = emplacement(ref, chemin);
  const adresse = adresseDeCreation.dotation(chemin);
  if (!e) return [{ adresse, ref }];
  if (e.sorte === 'branches') {
    const j = brancheChoisie(e, choices);
    return j === undefined ? [{ adresse, ref }] : resoudre(e.ref.of[j], [...chemin, j], choices, cat);
  }
  if (e.sorte === 'specialisation') {
    const spec = idChoisi(e, choices);
    const { choix: _choix, ...objet } = e.ref;
    return [{ adresse, ref: spec ? { ...objet, spec } : ref }];
  }
  if (e.sorte === 'objetMagique') {
    const cle = idChoisi(e, choices);
    return [{ adresse, ref: objetsOfferts(e, cat).find((o) => refKey(o.id, o.spec) === cle) ?? e.ref }];
  }
  if (e.sorte === 'joker') {
    const id = idDObjet(idChoisi(e, choices), cat);
    const atout = sousEmplacementActif(e, choices);
    return [{ adresse, ref: id ? { id, ...(atout?.sorte === 'atout' ? { qualities: combinaisonChoisie(atout, choices, cat).qualities } : {}) } : ref }];
  }
  const { qualities } = combinaisonChoisie(e, choices, cat);
  if ('lot' in e.ref) return e.ref.lot.map((membre, k) => ({ adresse: adresseDeCreation.dotation([...chemin, k]), ref: { ...membre, qualities } }));
  return [{ adresse, ref: { id: e.ref.id, spec: e.ref.spec, count: e.ref.count, ...(e.ref.value ? { value: e.ref.value } : {}), ...(e.ref.appearance ? { appearance: e.ref.appearance } : {}), qualities } }];
}
