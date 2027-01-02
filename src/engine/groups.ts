/**
 * Groupes d'appartenance d'un combattant (WFRP4, support des Traits psy ciblés — LDB 21).
 * Un combattant possède plusieurs IDS de Groupe STABLES (jamais traduits, cf. `src/data/groups.json`).
 * DEUX parts : les Groupes DÉCLARÉS, posés une fois sur `Combatant.groups` (espèce, entrée du bestiaire et
 * son genre, statbloc, extras d'éditeur) et les Groupes que l'état VIVANT du porteur confère (Traits portés,
 * carrière et classe, faction, Talents et leur spécialisation, États, maladie déclarée, mutations, monture, Taille), lus en direct par `groupesDe`, SEUL accesseur
 * des Groupes effectifs. Les Cibles des traits psy (Animosité (Elfes), Haine (Skavens)…) sont
 * normalisées en id de Groupe (cf. `psych/registry.ts`) et mises en correspondance avec ces ids. Pur.
 * Cf. spec : docs/superpowers/specs/2026-06-07-psychologie-design.md (§3).
 */
import { collecteDeLaFiche } from './fichesFigees';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { entreeDeSpecSource } from '../data/schemas/catalogue/libelles';
import { genresDeLaCreature } from '../data/schemas/catalogue/porteurs';
import type { TraitInstance } from './statEntry';
import { SIZE_ORDER, tailleCourante, type SizeCategory } from './size';
import type { ActiveEffect, ConditionInstance } from './types';
import type { Id } from '../data/schemas/grammaire/ref';
import { resoutEnEntree } from '../data/schemas/grammaire/sourcesDeSpecs';
import type { SpecsSource } from '../data/schemas/grammaire/valeurs/sources';
import { maladieDeclaree, type Disease } from './disease';
import { effectiveTalents } from './talentEffects';
import { effetsAgissants } from './suspension';
import { casierPorte, type Casier } from './justice';
import { traitsAgissants } from './suspension';

/** Groupe de tout porteur d'une mutation (`groups.json`). EDOC 084 l.5, l.130. */
export const GROUPE_DES_MUTANTS = 'mutants';

/** Groupe de tout combattant monté (`Combatant.mountId`, `groups.json`). AA 21 l.154 ; Q13 A, #3045 */
const GROUPE_DE_LA_CAVALERIE = 'cavalerie';

/** Groupe de tout combattant plus grand que « Grande » (`groups.json`). VDM 82 l.76, VDM 83 l.71 */
const GROUPE_DES_TAILLES_SUPERIEURES_A_GRANDE = 'taille-superieure-a-grande';

/** Groupe de tout porteur d'une maladie déclarée (`groups.json`). EDOC 084 l.119-141 ; Q2 A, #3045 */
const GROUPE_DES_MALADES = 'maladie';

/** Groupe de qui répond d'un délit ou en a été condamné (`Combatant.casier`, `groups.json`). LDB 43 l.281 ; CRB 067 l.468 (maison) */
const GROUPE_DES_CRIMINELS = 'criminel';

/** Groupes DÉCLARÉS, posés une fois sur `Combatant.groups` : espèce (`SpeciesData.grantGroups`) ∪ entrée du
 *  bestiaire (`CreatureData.grantGroups`, puis ceux de son `genre`, de genre en genre) ∪ extras
 *  (déjà des ids — `groups` d'un statbloc, saisie d'éditeur). Dédupliqué par id EXACT, ordre stable. */
export function groupsFor(
  src: { speciesId?: string; creature?: Pick<EntreeDuDataset<'creatures'>, 'grantGroups' | 'genre'>; extras?: readonly string[] },
  cat: Catalogue = catalogueDuProcessus(),
): string[] {
  const out: string[] = [];
  const pushAll = (gs?: readonly string[]) => {
    for (const g of gs ?? []) if (!out.includes(g)) out.push(g);
  };
  pushAll(entreeDe('species', src.speciesId, cat)?.grantGroups);
  if (src.creature) for (const e of [src.creature, ...genresDeLaCreature(src.creature, cat)]) pushAll(e.grantGroups);
  pushAll(src.extras);
  return out;
}

/** Ce que `groupesDe` lit d'un porteur : ses Groupes déclarés, ses Traits par leur désignation, sa carrière, sa faction,
 *  la VUE de ses Talents (`talentId` + `spec`) et ses effets actifs (porte `effectiveTalents`), ses États,
 *  ses maladies, ses mutations, sa monture et sa Taille. */
export interface PorteurDeGroupes {
  id?: string;
  groups?: readonly string[];
  traits?: readonly Pick<TraitInstance, 'id' | 'arg' | 'hidden'>[];
  career?: string;
  faction?: Id<'faction'>;
  talents?: readonly { talentId: string; spec?: string }[];
  conditions?: readonly Pick<ConditionInstance, 'id'>[];
  diseases?: readonly Disease[];
  mutations?: readonly { readonly id?: string; readonly horsCompte?: true }[];
  mountId?: string;
  casier?: Casier;
  size?: SizeCategory;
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
export const factionDe = (c: PorteurDeGroupes): Id<'faction'> | undefined => (lecteurDeFaction ? lecteurDeFaction(c) : c.faction);

/** Groupes de l'entrée que nomme la spécialisation d'une définition qui porte `grantSpecGroups`. */
function groupesDeLaValeur(def: { specsSource?: SpecsSource; grantSpecGroups?: true } | undefined, valeur: string | undefined, cat: Catalogue): readonly string[] | undefined {
  if (!valeur || !def?.grantSpecGroups || !def.specsSource || !resoutEnEntree(def.specsSource)) return undefined;
  return entreeDeSpecSource(def.specsSource, valeur, cat)?.grantGroups as readonly string[] | undefined;
}

/** Groupes qu'accorde un Trait porté : ceux de sa définition (`capabilities.grantGroups`) et ceux de son `arg`. */
function groupesDuTrait(t: Pick<TraitInstance, 'id' | 'arg'>, cat: Catalogue): string[] {
  const def = entreeDe('traits', t.id, cat);
  return [...(def?.capabilities?.grantGroups ?? []), ...(groupesDeLaValeur(def, t.arg, cat) ?? [])];
}

/** Les Classes (ids de `ClassData`) d'un porteur : celle de sa carrière courante ; `depuis: 'toujours'`, celles de
 *  toutes les carrières qu'il a eues (`Combatant.careerHistory`, absent : la courante). LDB 23 l.195 ; AA 85 l.5 */
export function classesDeCarriere(
  h: { career?: string; careerHistory?: Readonly<Record<string, number>> },
  depuis: 'toujours' | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Set<string> {
  const carrieres = depuis === 'toujours' && h.careerHistory ? Object.keys(h.careerHistory) : h.career ? [h.career] : [];
  return new Set(carrieres.flatMap((id) => entreeDe('careers', id, cat)?.class.id ?? []));
}

/** Groupes EFFECTIFS d'un porteur, lus en direct : Groupes DÉCLARÉS (`Combatant.groups`) ∪ Traits portés
 *  (`groupesDuTrait`) ∪ carrière et classe (`grantGroups`) ∪ faction dont il est membre (`factionDe`, `grantGroups` de
 *  son entrée au catalogue de la partie) ∪ Talents (`TalentData.grantGroups`, et ceux de leur
 *  `spec`) ∪ États portés (`EtatData.grantGroups`) ∪ Maladie pour le porteur d'une maladie déclarée ∪ Criminel pour qui a un casier ∪ Mutants
 *  pour le porteur d'au moins une mutation ∪ Cavalerie pour le combattant monté ∪ Taille supérieure
 *  à Grande pour qui la dépasse (`tailleCourante`). Dédupliqué par id EXACT, ordre stable. */
export const groupesDe = (c: PorteurDeGroupes, cat: Catalogue = catalogueDuProcessus()): string[] =>
  collecteDeLaFiche(c, 'groupes', cat, () => collecterLesGroupes(c, cat));

function collecterLesGroupes(c: PorteurDeGroupes, cat: Catalogue): string[] {
  const out: string[] = [];
  const pushAll = (gs?: readonly string[]) => {
    for (const g of gs ?? []) if (!out.includes(g)) out.push(g);
  };
  pushAll(c.groups);
  for (const t of traitsAgissants(c)) pushAll(groupesDuTrait(t, cat));
  if (c.career) {
    const career = entreeDe('careers', c.career, cat);
    pushAll(career?.grantGroups);
    pushAll(entreeDe('classes', career?.class.id, cat)?.grantGroups);
  }
  pushAll(entreeDe('factions', factionDe(c), cat)?.grantGroups);
  for (const t of effectiveTalents(c, cat)) {
    const def = entreeDe('talents', t.talentId, cat);
    pushAll(def?.grantGroups);
    pushAll(groupesDeLaValeur(def, t.spec, cat));
  }
  for (const e of c.conditions ?? []) pushAll(entreeDe('etats', e.id, cat)?.grantGroups);
  if (c.diseases?.some(maladieDeclaree)) pushAll([GROUPE_DES_MALADES]);
  if (c.mutations?.some((m) => !m.horsCompte)) pushAll([GROUPE_DES_MUTANTS]); // HEPG 19 l.27
  if (c.casier?.gravite || casierPorte(c.casier, { condamne: true })) pushAll([GROUPE_DES_CRIMINELS]);
  if (c.mountId) pushAll([GROUPE_DE_LA_CAVALERIE]);
  if (SIZE_ORDER[tailleCourante(c)] > SIZE_ORDER.grande) pushAll([GROUPE_DES_TAILLES_SUPERIEURES_A_GRANDE]);
  return out;
}

/** Vue PERÇUE des Groupes d'un porteur, celle que lit l'observateur : ses Groupes effectifs moins ceux de ses
 *  Traits dissimulés (`hiddenGroupsOf`) et celui de son casier, plus ceux pour lesquels ses effets durables le font passer
 *  (`GroupData.passePour`, VDM 75 l.96, l.170). */
export function groupesPercus(c: PorteurDeGroupes, cat: Catalogue = catalogueDuProcessus()): string[] {
  const caches = hiddenGroupsOf(c, cat);
  const vrais = groupesDe(c.casier ? { ...c, casier: undefined } : c, cat).filter((g) => !caches.includes(g));
  const effets = new Set(effetsAgissants(c).map((e) => e.effectId));
  return [...vrais, ...collectionDuCatalogue('groups', cat).filter((g) => !vrais.includes(g.id) && g.passePour?.some((e) => effets.has(e))).map((g) => g.id)];
}

/** Ids de Groupe accordés par un Trait porté DISSIMULÉ (`TraitInstance.hidden`, arbitrage `maison`
 *  MDG 34 l.56 ; `groupesDuTrait`), lus en direct sur `c.traits` : `groupesPercus` les retire des Groupes
 *  effectifs. */
export function hiddenGroupsOf(c: Pick<PorteurDeGroupes, 'traits'>, cat: Catalogue = catalogueDuProcessus()): string[] {
  const out: string[] = [];
  for (const t of c.traits ?? []) {
    if (!t.hidden) continue;
    for (const g of groupesDuTrait(t, cat)) if (!out.includes(g)) out.push(g);
  }
  return out;
}

/** Les ids de `ids` que connaît `groups.json`, dans son ordre ; un id inconnu se retire. */
export const selonLOrdreDesGroupes = (ids: readonly string[], cat: Catalogue = catalogueDuProcessus()): string[] =>
  collectionDuCatalogue('groups', cat).map((g) => g.id).filter((id) => ids.includes(id));

/** Les Races (`race` de `groupsDef`) parmi `groupIds`, dans leur ordre. ADE II 32 l.5 ; #3045 */
export function racesDe(groupIds: readonly string[], cat: Catalogue = catalogueDuProcessus()): string[] {
  return groupIds.filter((g) => entreeDe('groups', g, cat)?.race);
}

/** La Cible d'un Trait psy (déjà un id de Groupe, cf. `psych/registry.ts`) correspond-elle à l'un des
 *  `groups` (ids) du combattant ? Appartenance STRICTE par id — plus de tolérance de pluriel/casse. Un
 *  sous-type sans Groupe dédié dans `groups.json` (ex. « Menteurs, trompeurs, sophistes ») reste INERTE
 *  plutôt que de dériver un sous-groupe inventé (YAGNI). Un Groupe-cible JOKER (`matchesAll` de `groupsDef`,
 *  `groups.json` : `tout` = n'importe qui — Animosité « toutes les créatures !!! ») et un Groupe-cible
 *  COMPOSITE (`inclut` de `groupsDef`, Q13 A, #3045 : tout membre de l'un des Groupes inclus) sont résolus ICI,
 *  sur la donnée du Groupe visé ; tout Groupe-cible retranche ensuite les porteurs de ses `exceptGroups`
 *  (`vivant` = tout sauf Mort-vivant et Démon ; `animaux-sauvages` = Bête sauf Animaux domestiques et
 *  Monstres). Un Groupe déjà traversé sur le chemin (cycle d'`inclut` ou d'`exceptGroups`) ne correspond pas. */
export function groupMatch(cibleId: string, groupIds: readonly string[], cat: Catalogue = catalogueDuProcessus()): boolean {
  return correspond(cibleId, groupIds, [], cat);
}

/** Le membre des Groupes `groupes` peut-il pratiquer le Domaine `domaine` (`domains.onlyGroups`) ? TT 11 l.25-57 */
export function domaineOuvertAuxGroupes(domaine: string | undefined, groupes: readonly string[], cat: Catalogue): boolean {
  const reserve = entreeDe('domains', domaine, cat)?.onlyGroups;
  return !reserve || reserve.some((g) => groupMatch(g, groupes, cat));
}

function correspond(cibleId: string, groupIds: readonly string[], chemin: readonly string[], cat: Catalogue): boolean {
  if (chemin.includes(cibleId)) return false;
  const suite = [...chemin, cibleId];
  const cible = entreeDe('groups', cibleId, cat);
  const membre = cible?.matchesAll || (cible?.inclut ? cible.inclut.some((g) => correspond(g, groupIds, suite, cat)) : groupIds.includes(cibleId));
  return membre && !(cible?.exceptGroups ?? []).some((g) => correspond(g, groupIds, suite, cat));
}
