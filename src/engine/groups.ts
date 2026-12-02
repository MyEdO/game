/**
 * Groupes d'appartenance d'un combattant (WFRP4, support des Traits psy ciblés — LDB 21).
 * Un combattant possède plusieurs IDS de Groupe STABLES (jamais traduits, cf. `src/data/groups.json`).
 * DEUX parts : les Groupes DÉCLARÉS, posés une fois sur `Combatant.groups` (espèce, entrée du bestiaire et
 * son genre, statbloc, extras d'éditeur) et les Groupes que l'état VIVANT du porteur confère (Traits portés,
 * carrière et classe, faction, Talents et leur spécialisation, États, maladie déclarée, mutations, monture), lus en direct par `groupesDe`, SEUL accesseur
 * des Groupes effectifs. Les Cibles des traits psy (Animosité (Elfes), Haine (Skavens)…) sont
 * normalisées en id de Groupe (cf. `psych/registry.ts`) et mises en correspondance avec ces ids. Pur.
 * Cf. spec : docs/superpowers/specs/2026-06-07-psychologie-design.md (§3).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { TraitInstance } from './statEntry';
import type { ActiveEffect, ConditionInstance } from './types';
import type { Id } from '../data/schemas/grammaire/ref';
import { maladieDeclaree, type Disease } from './disease';
import { effectiveTalents } from './talentEffects';
import {
  findCareerById,
  findClassById,
  findConditionById,
  findGroupById,
  findTalentById,
  findTraitById,
  groups,
  SPEC_SOURCES,
  type CreatureData,
  type SpecsSource,
} from '../data';

/** Groupe de tout porteur d'une mutation (`groups.json`). EDOC 12 l.56, l.181. */
const GROUPE_DES_MUTANTS = 'mutants';

/** Groupe de tout combattant monté (`Combatant.mountId`, `groups.json`). AA 04 l.204 ; Q13 A, #3045 */
const GROUPE_DE_LA_CAVALERIE = 'cavalerie';

/** Groupe de tout porteur d'une maladie déclarée (`groups.json`). EDOC 12 l.170-197 ; Q2 A, #3045 */
const GROUPE_DES_MALADES = 'maladie';

/** Groupes DÉCLARÉS, posés une fois sur `Combatant.groups` : espèce (`SpeciesData.grantGroups`) ∪ entrée du
 *  bestiaire (`CreatureData.grantGroups`, puis ceux de son `genre`, de genre en genre) ∪ extras
 *  (déjà des ids — `groups` d'un statbloc, saisie d'éditeur). Dédupliqué par id EXACT, ordre stable. */
export function groupsFor(
  src: { speciesId?: string; creature?: Pick<CreatureData, 'grantGroups' | 'genre'>; extras?: readonly string[] },
  cat: Catalogue = catalogueDuProcessus(),
): string[] {
  const out: string[] = [];
  const pushAll = (gs?: readonly string[]) => {
    for (const g of gs ?? []) if (!out.includes(g)) out.push(g);
  };
  pushAll(entreeDe('species', src.speciesId, cat)?.grantGroups);
  const genres = new Set<string>();
  for (let e = src.creature; e; e = e.genre && !genres.has(e.genre.id) ? (genres.add(e.genre.id), entreeDe('creatures', e.genre.id, cat)) : undefined) pushAll(e.grantGroups);
  pushAll(src.extras);
  return out;
}

/** Ce que `groupesDe` lit d'un porteur : ses Groupes déclarés, ses Traits par leur désignation, sa carrière, sa faction,
 *  la VUE de ses Talents (`talentId` + `spec`) et ses effets actifs (porte `effectiveTalents`), ses États,
 *  ses maladies, ses mutations et sa monture. */
export interface PorteurDeGroupes {
  id?: string;
  groups?: readonly string[];
  traits?: readonly Pick<TraitInstance, 'id' | 'arg' | 'hidden'>[];
  career?: string;
  faction?: Id<'faction'>;
  talents?: readonly { talentId: string; spec?: string }[];
  conditions?: readonly Pick<ConditionInstance, 'id'>[];
  diseases?: readonly Pick<Disease, 'phase'>[];
  mutations?: readonly unknown[];
  mountId?: string;
  activeEffects?: readonly ActiveEffect[];
}

/** La faction dont un porteur est membre, que le noyau lit sur l'état de la partie. */
type LecteurDeFaction = (c: PorteurDeGroupes) => Id<'faction'> | undefined;

let lecteurDeFaction: LecteurDeFaction | undefined;

/** Pose le lecteur de faction (`brancherLeJeu`) et REND le précédent, au patron de `poserLeNommeur` (`engine/nom.ts`).
 *  Absent ⇒ la faction du porteur (`PorteurDeGroupes.faction`). Plan `docs/plans/2026-12-01-lieu-unique.md` § 3.4 */
export function poserLeLecteurDeFaction(fn: LecteurDeFaction | undefined): LecteurDeFaction | undefined {
  const precedent = lecteurDeFaction;
  lecteurDeFaction = fn;
  return precedent;
}

/** La faction dont `c` est membre : la réponse du lecteur posé, sinon la sienne. */
const factionDe = (c: PorteurDeGroupes): Id<'faction'> | undefined => (lecteurDeFaction ? lecteurDeFaction(c) : c.faction);

/** Groupes de l'entrée que nomme la `valeur` (`spec` d'un Talent, `arg` d'un Trait) dans le registre de sa
 *  définition (`SPEC_SOURCES[specsSource].entree`), si la définition porte `grantSpecGroups`. */
function groupesDeLaValeur(def: { specsSource?: SpecsSource; grantSpecGroups?: true } | undefined, valeur: string | undefined): readonly string[] | undefined {
  if (!valeur || !def?.grantSpecGroups || !def.specsSource) return undefined;
  return SPEC_SOURCES[def.specsSource].entree(valeur)?.grantGroups as readonly string[] | undefined;
}

/** Groupes qu'accorde un Trait porté : ceux de sa définition (`capabilities.grantGroups`) et ceux de son `arg`. */
function groupesDuTrait(t: Pick<TraitInstance, 'id' | 'arg'>): string[] {
  const def = findTraitById(t.id);
  return [...(def?.capabilities?.grantGroups ?? []), ...(groupesDeLaValeur(def, t.arg) ?? [])];
}

/** Groupes EFFECTIFS d'un porteur, lus en direct : Groupes DÉCLARÉS (`Combatant.groups`) ∪ Traits portés
 *  (`groupesDuTrait`) ∪ carrière et classe (`grantGroups`) ∪ faction dont il est membre (`factionDe`, `grantGroups` de
 *  son entrée au catalogue de la partie) ∪ Talents (`TalentData.grantGroups`, et ceux de leur
 *  `spec`) ∪ États portés (`EtatData.grantGroups`) ∪ Maladie pour le porteur d'une maladie déclarée ∪ Mutants
 *  pour le porteur d'au moins une mutation ∪ Cavalerie pour le combattant monté. Dédupliqué par id EXACT,
 *  ordre stable. */
export function groupesDe(c: PorteurDeGroupes): string[] {
  const out: string[] = [];
  const pushAll = (gs?: readonly string[]) => {
    for (const g of gs ?? []) if (!out.includes(g)) out.push(g);
  };
  pushAll(c.groups);
  for (const t of c.traits ?? []) pushAll(groupesDuTrait(t));
  if (c.career) {
    const career = findCareerById(c.career);
    pushAll(career?.grantGroups);
    pushAll(findClassById(career?.class.id)?.grantGroups);
  }
  pushAll(entreeDe('factions', factionDe(c), catalogueDuProcessus())?.grantGroups);
  for (const t of effectiveTalents(c)) {
    const def = findTalentById(t.talentId);
    pushAll(def?.grantGroups);
    pushAll(groupesDeLaValeur(def, t.spec));
  }
  for (const e of c.conditions ?? []) pushAll(findConditionById(e.id)?.grantGroups);
  if (c.diseases?.some(maladieDeclaree)) pushAll([GROUPE_DES_MALADES]);
  if (c.mutations?.length) pushAll([GROUPE_DES_MUTANTS]);
  if (c.mountId) pushAll([GROUPE_DE_LA_CAVALERIE]);
  return out;
}

/** Vue PERÇUE des Groupes d'un porteur, celle que lit l'observateur : ses Groupes effectifs moins ceux de ses
 *  Traits dissimulés (`hiddenGroupsOf`). `groupesPercus ⊆ groupesDe`. */
export function groupesPercus(c: PorteurDeGroupes): string[] {
  const caches = hiddenGroupsOf(c);
  return groupesDe(c).filter((g) => !caches.includes(g));
}

/** Ids de Groupe accordés par un Trait porté DISSIMULÉ (`TraitInstance.hidden`, arbitrage `maison`
 *  MDG 07 l.250 ; `groupesDuTrait`), lus en direct sur `c.traits` : `groupesPercus` les retire des Groupes
 *  effectifs. */
export function hiddenGroupsOf(c: Pick<PorteurDeGroupes, 'traits'>): string[] {
  const out: string[] = [];
  for (const t of c.traits ?? []) {
    if (!t.hidden) continue;
    for (const g of groupesDuTrait(t)) if (!out.includes(g)) out.push(g);
  }
  return out;
}

/** Les ids de `ids` que connaît `groups.json`, dans son ordre ; un id inconnu se retire. */
export const selonLOrdreDesGroupes = (ids: readonly string[]): string[] => groups.map((g) => g.id).filter((id) => ids.includes(id));

/** Les Races (`GroupData.race`) parmi `groupIds`, dans leur ordre. ADE II 09 l.15 ; #3045 */
export function racesDe(groupIds: readonly string[]): string[] {
  return groupIds.filter((g) => findGroupById(g)?.race);
}

/** La Cible d'un Trait psy (déjà un id de Groupe, cf. `psych/registry.ts`) correspond-elle à l'un des
 *  `groups` (ids) du combattant ? Appartenance STRICTE par id — plus de tolérance de pluriel/casse. Un
 *  sous-type sans Groupe dédié dans `groups.json` (ex. « Menteurs, trompeurs, sophistes ») reste INERTE
 *  plutôt que de dériver un sous-groupe inventé (YAGNI). Un Groupe-cible JOKER (`GroupData.matchesAll`,
 *  `groups.json` : `tout` = n'importe qui — Animosité « toutes les créatures !!! ») et un Groupe-cible
 *  COMPOSITE (`GroupData.inclut`, Q13 A, #3045 : tout membre de l'un des Groupes inclus) sont résolus ICI,
 *  sur la donnée du Groupe visé ; tout Groupe-cible retranche ensuite les porteurs de ses `exceptGroups`
 *  (`vivant` = tout sauf Mort-vivant et Démon ; `animaux-sauvages` = Bête sauf Animaux domestiques et
 *  Monstres). Un Groupe déjà traversé sur le chemin (cycle d'`inclut` ou d'`exceptGroups`) ne correspond pas. */
export function groupMatch(cibleId: string, groupIds: readonly string[]): boolean {
  return correspond(cibleId, groupIds, []);
}

function correspond(cibleId: string, groupIds: readonly string[], chemin: readonly string[]): boolean {
  if (chemin.includes(cibleId)) return false;
  const suite = [...chemin, cibleId];
  const cible = findGroupById(cibleId);
  const membre = cible?.matchesAll || (cible?.inclut ? cible.inclut.some((g) => correspond(g, groupIds, suite)) : groupIds.includes(cibleId));
  return membre && !(cible?.exceptGroups ?? []).some((g) => correspond(g, groupIds, suite));
}
