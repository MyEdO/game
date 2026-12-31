/** Les psychologies acquises d'un Trauma, d'une Rancune ou d'une phobie : leurs cibles, celles qu'un porteur garde. */
import { Combatant, type TerreurSubie } from '../types';
import { idsDeLaSousListe } from '../../data/schemas/catalogue/ids';
import { CIBLE_D_APPARTENANCE } from '../../data/schemas/grammaire/sousListes';
import { bonus, effectiveChar } from '../characteristics';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { ciblePsy, ciblePsyLue, identiteDeCiblage, type CiblePsy } from './ciblage';
import { groupesDe, groupesPercus, racesDe, selonLOrdreDesGroupes, type PorteurDeGroupes } from '../groups';
import { PSY } from './registry';
import { effectivePsychTraits, type PsychTrait } from '../psychology';

// ---------------------------------------------------------------------------
// Acquisition de Traits psychologiques (ADE II 30), règle optionnelle `psycho-acquisition-optionnelle` :
// fonctions PURES qui DÉCIDENT du Trait à poser ; sa pose et son déclenchement vivent dans `noyau/`.
// ---------------------------------------------------------------------------

/** Les Cibles qu'offre l'acquisition d'un Trait psy : `candidats` au choix du joueur, `parDefaut` celle que
 *  prend un décideur non surfacé (l'un des candidats), absente quand la source n'en donne aucune. */
export interface CiblesAcquises {
  readonly candidats: readonly CiblePsy[];
  readonly parDefaut?: CiblePsy;
}

/** Les Cibles des Groupes `ids` dans l'ordre de `groups.json`, `parDefaut` par défaut. */
const ciblesOrdonnees = (ids: readonly string[], parDefaut: string, cat: Catalogue): CiblesAcquises =>
  ({ candidats: selonLOrdreDesGroupes(ids, cat).map((id) => ciblePsy.groupe(id)), parDefaut: ciblePsy.groupe(parDefaut) });

/** Les Cibles des Groupes `ids` dans l'ordre de `groups.json`, la première par défaut ; `undefined` sans Groupe. */
function ciblesDeGroupes(ids: readonly string[], cat: Catalogue): CiblesAcquises | undefined {
  const [premier] = selonLOrdreDesGroupes(ids, cat);
  return premier === undefined ? undefined : ciblesOrdonnees(ids, premier, cat);
}

/** L'individu `id`, seule Cible offerte. */
const seulIndividu = (id: string): CiblesAcquises => ({ candidats: [ciblePsy.individu(id)], parDefaut: ciblePsy.individu(id) });

/** Les Cibles de l'Animosité que `porteur` acquiert envers `tueur`, lues sur les Races (`racesDe`) de
 *  l'appartenance du porteur et de la vue perçue du tueur (`groupesPercus`), dans l'ordre de `groups.json`. PUR.
 *  ADE II 32 l.5 ; Q16 A, #3045 */
export function ciblesDAnimositeAcquise(porteur: PorteurDeGroupes, tueur: PorteurDeGroupes & { readonly id: string }, cat: Catalogue = catalogueDuProcessus()): CiblesAcquises {
  const percus = selonLOrdreDesGroupes(groupesPercus(tueur, cat), cat);
  const races = racesDe(percus, cat);
  if (!races.length) return ciblesDeGroupes(percus, cat) ?? seulIndividu(tueur.id);
  const sousGroupes = percus.filter((g) => !races.includes(g));
  const racesDuPorteur = racesDe(groupesDe(porteur, cat), cat);
  if (races.some((r) => racesDuPorteur.includes(r))) return ciblesDeGroupes(sousGroupes, cat) ?? seulIndividu(tueur.id);
  return ciblesOrdonnees(percus, races[0], cat);
}

/** Les Cibles contre qui `c` tient une Rancune de sang : celles de ses Haines, Talents compris. PUR. DPG 22 l.49 ; DPG 34 l.53 */
export const ciblesDeRancune = (c: Combatant, cat: Catalogue): CiblePsy[] =>
  [...new Set(effectivePsychTraits(c, cat).flatMap((p) => (p.type === PSY.haine && p.cible !== undefined ? [p.cible] : [])))];

/** Les Cibles de la Phobie du noir au cumul des `terreurs` subies, lues sur les Groupes perçus de leurs causes
 *  que connaît `groups.json` ; `undefined` sans Phobie. PUR. ADE II 31 l.5 ; #3045 */
export function ciblesDePhobieDuNoir(c: Combatant, terreurs: readonly TerreurSubie[], cat: Catalogue = catalogueDuProcessus()): CiblesAcquises | undefined {
  if (terreurs.reduce((n, s) => n + s.brise, 0) < bonus(effectiveChar(c, 'force-mentale', cat))) return undefined;
  const frequence = new Map<string, number>();
  for (const s of terreurs) for (const g of selonLOrdreDesGroupes(s.groupes, cat)) frequence.set(g, (frequence.get(g) ?? 0) + 1);
  const max = Math.max(0, ...frequence.values());
  const recente = selonLOrdreDesGroupes(terreurs[terreurs.length - 1]?.groupes ?? [], cat);
  const frequentes = [...frequence].filter(([, n]) => n === max).map(([g]) => g);
  return recente[0] === undefined ? ciblesDeGroupes(frequentes, cat) : ciblesOrdonnees([...recente, ...frequentes], recente[0], cat);
}

/** La règle optionnelle de l'acquisition psychologique est-elle active ? ADE II 30 */
export const acquisitionPsychoActive = (cat: Catalogue = catalogueDuProcessus()): boolean => regle('psycho-acquisition-optionnelle', cat) === true;

/** Les Traits psy qu'une acquisition pose. ADE II 31 l.5, ADE II 32 l.5 ; LDB 21 l.93 */
export type TypeAcquis = typeof PSY.animosite | typeof PSY.haine | typeof PSY.phobie;

/** Les Traits psy qu'un Trauma psychologique offre au choix du joueur. ADE II 33 l.7 ; LDB 21 l.93 ;
 *  arbitrage du 2026-11-18, #4056 */
export const TRAITS_DE_TRAUMA = [PSY.haine, PSY.animosite, PSY.phobie] as const satisfies readonly TypeAcquis[];

// LDB 21 l.93
/** Les Groupes qu'un Trait psychologique acquis par traumatisme peut viser. LDB 21 l.93 */
export const ciblesDeTrauma = (cat: Catalogue): CiblesAcquises =>
  ({ candidats: idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, cat).map((id) => ciblePsy.groupe(id)) });

/** Les Traits psy que `c` possède : ceux de sa fiche et ceux que suspend un effet actif (`suppressedPsych`). */
export const traitsPsyPossedes = (c: Pick<Combatant, 'psychTraits' | 'activeEffects'>): PsychTrait[] =>
  [...(c.psychTraits ?? []), ...(c.activeEffects ?? []).flatMap((e) => e.suppressedPsych ?? [])];

/** Le type du Trait que `c` acquiert envers `cible`, et les Traits possédés (`traitsPsyPossedes`) qu'il
 *  `remplace`. PUR. ADE II 32 l.5 */
export const traitAcquis = (c: Pick<Combatant, 'psychTraits' | 'activeEffects'>, type: TypeAcquis, cible: CiblePsy) =>
  traitOuRemplacant(c, type, type === PSY.animosite ? PSY.haine : undefined, cible);

/** Le Trait que `c` reçoit envers `cible` : `type`, ou son `remplacant` quand il possède déjà `type` envers elle, à la place
 *  des Traits qu'il `remplace`. PUR. ADE II 32 l.5 ; HEPG 49 l.45 */
export function traitOuRemplacant<T extends string>(c: Pick<Combatant, 'psychTraits' | 'activeEffects'>, type: T, remplacant: T | undefined, cible: CiblePsy | undefined): { type: T; remplace: readonly PsychTrait[] } {
  const possedees = remplacant === undefined ? [] : traitsPsyDIdentite(c, type, cible);
  return remplacant !== undefined && possedees.length ? { type: remplacant, remplace: possedees } : { type, remplace: [] };
}

/** Les Traits `type` envers `cible` que `c` possède (`traitsPsyPossedes`). */
const traitsPsyDIdentite = (c: Pick<Combatant, 'psychTraits' | 'activeEffects'>, type: string, cible: CiblePsy | undefined): PsychTrait[] =>
  traitsPsyPossedes(c).filter((p) => identiteDeCiblage(p.type, p.cible) === identiteDeCiblage(type, cible));

/** `c` possède-t-il le Trait `type` envers `cible` ? */
export const possedeLeTraitPsy = (c: Pick<Combatant, 'psychTraits' | 'activeEffects'>, type: string, cible: CiblePsy): boolean =>
  traitsPsyDIdentite(c, type, cible).length > 0;

/** Un porteur PERSISTÉ, tel qu'il arrive du stockage : ses Traits psy, ceux que suspendent ses effets, ses
 *  afflictions. */
type PorteurDeCiblesPsy = {
  psychTraits?: readonly { cible?: unknown }[];
  psychState?: readonly { cible?: unknown }[];
  activeEffects?: readonly { suppressedPsych?: readonly { cible?: unknown }[] }[];
};

/** La Cible de `p` est une chaîne qu'aucune Cible ne lit sous `cat` (`ciblePsyLue` : ni Groupe de `cat` ni
 *  individu, la chaîne vide comprise) ; une Cible absente n'est pas jugée. */
const cibleInconnue = (p: { cible?: unknown } | null | undefined, cat: Catalogue): boolean => typeof p?.cible === 'string' && ciblePsyLue(p.cible, cat) === undefined;

/** `v` s'il est une liste, `[]` sinon : un champ persisté se lit sans être présumé. */
const liste = <T,>(v: readonly T[] | undefined): readonly T[] => (Array.isArray(v) ? v : []);

/** Les Traits psy que porte `c` (Traits, Traits suspendus d'un effet, afflictions), entrées `null` comprises. */
const traitsPsyPortes = (c: PorteurDeCiblesPsy | null | undefined) =>
  [...liste(c?.psychTraits), ...liste(c?.psychState), ...liste(c?.activeEffects).flatMap((e) => liste(e?.suppressedPsych))];

/** Les Cibles inconnues sous `cat` (`cibleInconnue`) que nomment les Traits psy de combattants PERSISTÉS (sauvegarde, roster, export
 *  de héros), lus tels qu'ils arrivent du stockage : `[]` = rien à nommer (#1463 LD.1, LDB 21 l.17-21). Une Cible
 *  vide se retire sans se nommer. */
export function ciblesPsyInconnues(porteurs: unknown, cat: Catalogue = catalogueDuProcessus()): string[] {
  if (!Array.isArray(porteurs)) return [];
  return porteurs.flatMap((c: PorteurDeCiblesPsy | null) => traitsPsyPortes(c).filter((p) => cibleInconnue(p, cat)).map((p) => p!.cible as string).filter((id) => id !== ''));
}

/** `p` sans ses Traits psy (Traits, Traits suspendus d'un effet, afflictions) à Cible inconnue sous `cat`, retirés
 *  ENTIERS (LDB 21 l.17-21), lu tel qu'il arrive du stockage ; `p` lui-même s'il n'en porte aucun. */
export function sansCiblesPsyInconnues<P extends PorteurDeCiblesPsy>(p: P, cat: Catalogue = catalogueDuProcessus()): P {
  if (!traitsPsyPortes(p).some((x) => cibleInconnue(x, cat))) return p;
  const garder = <T extends { cible?: unknown }>(v: readonly T[]) => v.filter((x) => !cibleInconnue(x, cat));
  return {
    ...p,
    ...(Array.isArray(p.psychTraits) ? { psychTraits: garder(p.psychTraits) } : {}),
    ...(Array.isArray(p.psychState) ? { psychState: garder(p.psychState) } : {}),
    ...(Array.isArray(p.activeEffects)
      ? { activeEffects: p.activeEffects.map((e) => (Array.isArray(e?.suppressedPsych) ? { ...e, suppressedPsych: garder(e.suppressedPsych) } : e)) }
      : {}),
  };
}
