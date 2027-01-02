/**
 * Corruption & mutations — Livre de base, chapitre 19 (p.184-187).
 *
 * Modèle : `Combatant.corruption` (Points de Corruption) + `Combatant.mutations`
 * (la DONNÉE persistée ; les effets mécaniques sont lus à la volée — effectiveChar,
 * testValue, effectiveMovement, recomputeLoadout — pour survivre au writeback de
 * fin de combat, comme les Traumatismes).
 *
 *  - Gains (l.30-75) : expositions mineure/modérée/majeure — Test
 *    `influences-corruptrices` ; Sombre Pacte (l.17).
 *  - Seuil (l.70) : Test `corrompu` ; échec → mutation.
 *  - Mutation (l.85-91) : −BFM Points, d100 corps/esprit PAR ESPÈCE, tirage sur le
 *    Tableau de Corruption physique ou mentale (src/data/mutationTables.json).
 *  - Limites (l.87) : mutations physiques > BE ou mentales > BFM → DAMNÉ (le
 *    personnage bascule dans le Chaos — hors-jeu définitif).
 */
import { Combatant, HitLocation, locationLabel, type BodyShape, type EffectSource, type LigneDeSource } from './types';
import { bonusDe, modEntreBornes } from './characteristics';
import { talentFormule } from './combatFeatures/talents';
import { deDeLaTableTiree, findTableEntry, type DeDeTable } from './tables';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { LOCALISATIONS_DE_COUP } from './localisations';
import {
  entreeDe,
  regle,
  type Catalogue,
  type EntreeDuDataset,
  collectionDuCatalogue,
} from '../data/schemas/catalogue/catalogue';
import { natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { followsCharacterRules } from './relations';
import type { EntreeVivante } from '../data/schemas/datasets';
import { acquerirTalent, retirerTalent } from './acquisitionTalents';
import { opsDuPorteur, passiveCharSum } from './trauma';
import { grantTrait, grantPsychTrait, removeGrantedTrait, dernierIndex } from './grantedTraits';
import { traitOctroye } from './psych/opsPsy';
import { identiteDeCiblage } from './psych/ciblage';
import { tablesDuTirage, traitsOctroyes } from './traitOctroye';
import type { TableDAttache } from '../data/schemas/grammaire/valeurs/enums';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { mutationKindSchema } from '../data/schemas/grammaire/valeurs/enums';
import { effetsAgissants } from './suspension';
import { possesses } from './skills';
import { traitsPortes } from './talentsPossedes';
import type { CeQueTeste } from './tests';
import { groupesDe, groupMatch } from './groups';
import { libelleDeLaCible } from '../data/schemas/catalogue/libelles';
import type { ParadeDeCorruption } from '../data/schemas/grammaire/mecanique/valeursDOp';

/** Le degré d'une exposition à la Corruption. LDB 19 */
export type ExposureLevel = 'mineure' | 'moderee' | 'majeure';

/** Échelle ORDONNÉE des Expositions (LDB 19 l.23-75), du plus léger au plus lourd — SOURCE UNIQUE du
 *  « cran » d'Influence corruptrice. */
export const EXPOSURE_LADDER: ExposureLevel[] = ['mineure', 'moderee', 'majeure'];

/** Les Degrés d'Exposition des Traits de créature de `c` dont la spécialisation en est un. LDB 85 l.87 ; VDM 27 l.278 */
export const degresDExposition = (c: Combatant, cat: Catalogue): ExposureLevel[] =>
  traitsPortes(c, cat).filter((t) => entreeDe('traits', t.id, cat)?.specsSource === 'exposureLevels').map((t) => t.arg as ExposureLevel);

/** Le plus fort des Degrés d'Exposition `degres` (`EXPOSURE_LADDER`), `null` s'il n'y en a aucun. PUR. */
export function pireExposition(degres: readonly (ExposureLevel | null | undefined)[]): ExposureLevel | null {
  return EXPOSURE_LADDER.filter((degre) => degres.includes(degre)).pop() ?? null;
}

/** Ce qu'une règle ajoute au Sombre Pacte de `c` : la source de DR de sa relance, la Puissance qui le paie, ce qu'il laisse. */
export type FaveurDuPacte = Pick<NonNullable<EntreeDuDataset<'regles'>['faveurDuPacte']>, 'align' | 'effet' | 'effects'> & { regle: string; source: LigneDeSource };

/** La faveur que la première règle de `cat` accorde au Sombre Pacte de `c` sur un Test de `teste`, selon ses Groupes et la
 *  Compétence ; aucune sinon. PUR. HEPG 48 l.29 */
export function faveurDuPacte(c: Combatant, teste: CeQueTeste | undefined, cat: Catalogue): FaveurDuPacte | undefined {
  const skill = teste && 'skill' in teste ? teste.skill?.id : undefined;
  if (skill === undefined) return undefined;
  const groupes = groupesDe(c, cat);
  for (const { id, faveurDuPacte: f } of collectionDuCatalogue('regles', cat)) {
    if (!f?.onlyGroups.some((g) => groupes.includes(g)) || !f.skills.some((x) => x === skill)) continue;
    const ref = { category: 'regles', id } as const;
    return { regle: id, align: f.align, effet: f.effet, effects: f.effects, source: { label: libelleDeLaCible(ref, cat), famille: 'jet', ref, sens: 'apport', apport: f.dr, cause: `regles/${id}` } };
  }
  return undefined;
}

/** L'Exposition `level` baissée de `steps` crans, `null` sous le premier (`maison` du Bouclier en acier doré). VDM 33 l.39 */
export function easeExposure(level: ExposureLevel, steps: number): ExposureLevel | null {
  if (steps <= 0) return level;
  const i = EXPOSURE_LADDER.indexOf(level) - steps;
  return i >= 0 ? EXPOSURE_LADDER[i] : null;
}

/** Crans d'atténuation d'Influence corruptrice portés par le combattant (op `corruptionExposure`
 *  `easeSteps` exécutée → `ActiveEffect.corruptionEase`, ou passif d'une zone qui le couvre). Σ des abris actifs. PUR. VDM 33 l.39 */
export function corruptionEaseSteps(c: Combatant, cat: Catalogue): number {
  return effetsAgissants(c).reduce((s, e) => s + (e.corruptionEase ?? 0), 0) + opsDuPorteur(c, 'corruptionExposure', cat).reduce((s, op) => s + (op.easeSteps ?? 0), 0);
}

/** La parade que `c` peut tenter contre un gain de Corruption lié à `align` : la première de ses effets qui le vise et dont il
 *  a la Compétence (`possesses`). PUR. HEPG 48 l.33 ; LDB 09 l.30 */
export const paradeDeLaCorruption = (c: Combatant, align: ChaosAlign | undefined, cat: Catalogue): ParadeDeCorruption | undefined =>
  effetsAgissants(c).flatMap((e) => e.corruptionParade ?? []).find((p) => (p.align === undefined || p.align === align) && possesses(c, p.skill, cat));

/** Alignement d'une SOURCE de Corruption (Puissance du Chaos) : si fourni, choisit la table EDOC
 *  à tirer pour la mutation, quelle que soit la règle globale ; sinon la règle `corruption-tables-edoc`
 *  décide. `toute` = Chaos non aligné (table EDOC élargie). */
export type ChaosAlign = 'toute' | 'khorne' | 'nurgle' | 'slaanesh' | 'tzeentch';

/** Ce que la source d'un gain de Corruption dit de la mutation qui le suit : sa Puissance, sa nature sans jet corps ou esprit, et
 *  le sort lancé dont elle est la suite. EDOC 104 l.78 */
export interface SuiteDeCorruption {
  align?: ChaosAlign;
  natureDeLaMutation?: 'physique' | 'mentale';
  source?: EffectSource;
  /** Qui a provoqué le gain, un autre que celui qui le reçoit. EDOC 084 l.167 */
  auteurId?: string;
}

/** L'ÉTAT d'exécution d'une mutation SUBIE, que l'instance porte en plus de son entrée de catalogue. */
export interface EtatDeMutation {
  /** Jet d100 sur le tableau (traçabilité). */
  roll?: number;
  /** PA de mutation perdus par Localisation (Dégâts subis), compteur d'état à part du `passive` authoré, comme
   *  `usure` d'une pièce d'armure. Lu par `mutationArmourBonus`. LDB 63 l.19 */
  usure?: Partial<Record<HitLocation, number>>;
  /** PROVENANCE, posée par `attachMutation` sur l'instance ATTACHÉE : les niveaux de Talent que son
   *  attache a effectivement acquis (`acquerirTalent` rendu `true`). `detachMutation` ne retire qu'eux. */
  talentsAcquis?: RefDesignee[];
  /** Elle n'est une Mutation pour aucune règle, ses effets joués (`mutationsComptees`). HEPG 19 l.27 */
  horsCompte?: true;
  /** Les Cibles tirées à l'attache, dans l'ordre de `tablesDeCiblesDe`. EDOC 084 l.166, l.183 */
  cibles?: string[];
}

/** Mutation subie (donnée persistée ; cf. Tableaux LDB 19 l.112/140) : son entrée de catalogue, écrite à la racine vivante (une mutation maison du Codex la porte aussi), et son état. */
export type Mutation = EntreeVivante<EntreeDuDataset<'mutations'>> & EtatDeMutation;

/** Les mutations de `c` que comptent les règles. HEPG 19 l.27 */
export const mutationsComptees = (c: Pick<Combatant, 'mutations'>): Mutation[] => (c.mutations ?? []).filter((m) => !m.horsCompte);

// ---------------------------------------------------------------------------
// Gains de Corruption (l.30-75)
// ---------------------------------------------------------------------------

/** `dUnSort` : la Corruption que laisse un Sort. LDB 19 l.29 et l.70 ; arbitrage #4096 du 2026-11-19 ; HEPG 47 l.73 */
export function recoitLaCorruption(c: Combatant, cat: Catalogue = catalogueDuProcessus(), dUnSort = false): boolean {
  if (!followsCharacterRules(c)) return false;
  if (dUnSort && opsDuPorteur(c, 'magieSure', cat).some((o) => o.contre === 'corruption')) return false;
  const regle = entreeDe('regles', 'corrompu', cat);
  return !(regle?.motifExclusionDeCorruption && regle.exclusDeCorruption?.some((id) => id === c.creatureId));
}

const gainsDeCorruption = (level: ExposureLevel, cat: Catalogue) =>
  garanti(entreeDe('regles', 'influences-corruptrices', cat)?.gains, 'influences-corruptrices', 'gains de Corruption')[level];

/** Points de Corruption gagnés à l'issue d'un Test d'Exposition, lus à `gains` de la règle : le premier palier qui couvre
 *  le DR d'une réussite, aucun au-delà ; `surEchec`, ceux que la source ajoute à un échec. LDB 19 l.35, l.48, l.58 ;
 *  CRB 043 l.26, l.33, l.40 ; Salzenmund 24 l.28 */
export function corruptionGain(level: ExposureLevel, success: boolean, dr: number, cat: Catalogue, surEchec = 0): number {
  const gain = gainsDeCorruption(level, cat);
  return success ? gain.reussite.find((palier) => dr <= palier.drMax)?.points ?? 0 : gain.echec + surEchec;
}

/** Une issue du Test d'Exposition : ratée, ou réussie du DR `de` au DR `a` (sans borne, au-delà), et ses Points. */
export interface IssueDExposition { reussi: boolean; de: number; a?: number; points: number }

/** Les issues du Test d'Exposition de niveau `level`, la pire d'abord (`corruptionGain`). LDB 19 l.35, l.48, l.58 ; CRB 043 l.26, l.33, l.40 */
export function issuesDExposition(level: ExposureLevel, cat: Catalogue, surEchec = 0): IssueDExposition[] {
  const paliers = gainsDeCorruption(level, cat).reussite;
  const de = (k: number) => (k ? paliers[k - 1].drMax + 1 : 0);
  return [
    { reussi: false, de: 0, points: corruptionGain(level, false, 0, cat, surEchec) },
    ...paliers.map(({ drMax, points }, k) => ({ reussi: true, de: de(k), a: drMax, points })),
    { reussi: true, de: de(paliers.length), points: 0 },
  ];
}

/** Seuil de Corruption de `c`, Talents compris. SOURCE UNIQUE de la valeur (jauge de fiche + `corruptionThresholdExceeded`).
 *  LDB 19 l.80 ; LDB 10 ; CRB 021 l.494 */
export function corruptionThreshold(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return bonusDe(c, 'force-mentale', undefined, cat) + bonusDe(c, 'endurance', undefined, cat) + talentFormule(c, 'corruptionThreshold', cat);
}

/** `c` dépasse-t-il son seuil de Corruption ? LDB 19 l.80 */
export function corruptionThresholdExceeded(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (c.corruption ?? 0) > corruptionThreshold(c, cat);
}

/** « PROFANE » au sens de la Protection de Phâ (LDB 48 l.391) : créature ayant le Trait Mort-vivant OU
 *  Démoniaque, OU porteuse de Mutations, OU dont la Corruption dépasse ses Bonus de FM + E combinés.
 *  Lue par la Zone sacrée (barrière d'entrée + Brisé aux profanes présents). */
export function isProfane(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const groupes = groupesDe(c, cat);
  if (groupMatch('mort-vivant', groupes, cat) || groupMatch('demon', groupes, cat)) return true;
  if (mutationsComptees(c).length > 0) return true;
  return (c.corruption ?? 0) > bonusDe(c, 'force-mentale', undefined, cat) + bonusDe(c, 'endurance', undefined, cat);
}

// ---------------------------------------------------------------------------
// Dissolution du corps et de l'esprit (l.82-91)
// ---------------------------------------------------------------------------

/** La nature de la mutation que le tirage `roll` désigne au tableau corps ou esprit de la race de l'espèce
 *  (`id` STABLE, `natureDeMutationDe`). LDB 19 l.76-81 */
export function mutationKindFor(species: string | undefined, roll: number, cat: Catalogue = catalogueDuProcessus()): 'physique' | 'mentale' {
  return mutationKindSchema.parse(findTableEntry(natureDeMutationDe(species, cat).entries, roll).id);
}

/** Table de Corruption d'une nature de mutation : l'alignement de la SOURCE (posé par l'éditeur de
 *  niveau) PRIME ; sinon la règle `corruption-tables-edoc` ('ldb' → Tableaux du Livre de base ;
 *  sinon table EDOC alignée par Puissance). SOURCE UNIQUE nature+alignement → id de table. */
export function mutationTableIdFor(kind: 'physique' | 'mentale', align: ChaosAlign | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string {
  const a = align ?? alignementDesTablesEdoc(cat);
  return a ? `edoc-${kind === 'physique' ? 'phys' : 'mental'}-${a}` : kind;
}

/** La Puissance des tables d'EDOC que la règle `corruption-tables-edoc` met en jeu, `null` sous les Tableaux du Livre de
 *  base (`ldb`). EDOC 084 l.12 */
export function alignementDesTablesEdoc(cat: Catalogue): string | null {
  const mode = String(regle('corruption-tables-edoc', cat));
  return mode === 'ldb' ? null : mode;
}

/** La table que tire `rollMutation` sur `c` : `nommee`, sinon celle de la nature que `lancer` tire au tableau de son espèce, rien
 *  tant que ce dé n'est pas tombé. LDB 19 l.76-83 */
export function tableDeMutationTiree(c: Pick<Combatant, 'species'>, nommee: string | undefined, lancer: (table: string, de: DeDeTable) => number | undefined, cat: Catalogue): string | undefined {
  if (nommee !== undefined) return nommee;
  const nature = natureDeMutationDe(c.species, cat);
  const jet = lancer(nature.id, deDeLaTableTiree(nature));
  return jet === undefined ? undefined : mutationTableIdFor(mutationKindFor(c.species, jet, cat), undefined, cat);
}

/** Mutations comptées par nature et leurs Limites de Corruption. LDB 19 l.87. */
export function limitesDeMutation(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { phys: number; ment: number; limitePhys: number; limiteMent: number } {
  const mutations = mutationsComptees(c);
  return {
    phys: mutations.filter((m) => m.kind === 'physique').length,
    ment: mutations.filter((m) => m.kind === 'mentale').length,
    limitePhys: bonusDe(c, 'endurance', undefined, cat),
    limiteMent: bonusDe(c, 'force-mentale', undefined, cat),
  };
}

/** Limites de Corruption franchies (`limitesDeMutation`). LDB 19 l.87. */
export function mutationLimitExceeded(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const { phys, ment, limitePhys, limiteMent } = limitesDeMutation(c, cat);
  return phys > limitePhys || ment > limiteMent;
}

/** `charMod` à plancher résolu en delta FIGÉ sur la base PERMANENTE du porteur (`characteristics` +
 *  `passiveCharSum`, hors pool volatil) par `modEntreBornes`. EDO 82 l.21 ; #1853. */
function resoudrePlancher(c: Combatant, op: NonNullable<Mutation['passive']>[number], cat: Catalogue): NonNullable<Mutation['passive']>[number] {
  if (op.op !== 'charMod' || op.min == null) return op;
  const { min, ...fige } = op;
  const base = c.characteristics[op.characteristic] + passiveCharSum(c, op.characteristic, cat);
  return { ...fige, mod: modEntreBornes(op.mod, { min }, base) };
}

/** Les tables de Cibles que tire l'attache de `m`, une par tirage, dans l'ordre de ses `grantTrait`, puis celles de ses
 *  Localisations. EDOC 084 l.27, l.166, l.183 ; LDB 19 l.124, l.131 */
export function tablesDeCiblesDe(m: Pick<Mutation, 'passive' | 'localisations'>): TableDAttache[] {
  return [
    ...(m.passive ?? []).flatMap((op) => (op.op === 'grantTrait' ? tablesDuTirage(op) : [])),
    ...Array.from({ length: m.localisations ?? 0 }, () => 'localisations' as const),
  ];
}

/** Les Localisations tirées à l'attache de `m`, les dernières de ses `cibles` ; `undefined` pour une mutation qui n'en tire pas. */
export const localisationsDeLaMutation = (m: Pick<Mutation, 'cibles' | 'localisations'>): HitLocation[] | undefined =>
  (m.localisations ? (m.cibles ?? []).slice(-m.localisations).flatMap((id) => LOCALISATIONS_DE_COUP.find((l) => l === id) ?? []) : undefined);

/** Le libellé `label` d'une mutation, suivi des Localisations `lieux` qu'elle a tirées, chacune une fois. */
export const avecSesLocalisations = (label: string, lieux: readonly HitLocation[] | undefined, shape?: BodyShape): string =>
  (lieux?.length ? `${label} (${[...new Set(lieux)].map((l) => locationLabel(l, shape)).join(', ')})` : label);

/** `cibles`, les Localisations que tire `m` rendues distinctes quand elle le demande (`localisationsDistinctes`) : une déjà prise
 *  cède la place à la suivante du Tableau des Localisations. EDOC 084 l.27 */
function avecDesLocalisationsDistinctes(m: Pick<Mutation, 'localisations' | 'localisationsDistinctes'>, cibles: readonly string[]): string[] {
  if (!m.localisationsDistinctes) return [...cibles];
  const debut = cibles.length - (m.localisations ?? 0);
  const prises: string[] = [];
  for (const tiree of cibles.slice(debut)) {
    const depart = LOCALISATIONS_DE_COUP.findIndex((l) => l === tiree);
    const libre = LOCALISATIONS_DE_COUP.map((_, i) => LOCALISATIONS_DE_COUP[(depart + i) % LOCALISATIONS_DE_COUP.length]).find((l) => !prises.includes(l));
    prises.push(garanti(libre, tiree, 'Localisation libre'));
  }
  return [...cibles.slice(0, debut), ...prises];
}

/** Pose sur `c` les Traits et Traits psychologiques que la mutation attachée `m` accorde, à ses `cibles`, la mutation
 *  pour provenance : à l'attache (`attachMutation`), puis à chaque projection d'une bête (`projeterLaBete`). `grantTrait`
 *  (résolution PARTAGÉE `traitsOctroyes`, le mutant pour lanceur) et `grantPsychTrait` (noyau PARTAGÉ
 *  `grantedTraits.ts`) : MÊME chemin que l'op homonyme de `applyOps`, sans `ActiveEffect` porteur. Mute `c`. */
export function poserLesTraitsDeLaMutation(c: Combatant, m: Mutation, cat: Catalogue = catalogueDuProcessus()): void {
  const src: EffectSource = { kind: 'mutation', id: m.id };
  const cibles = m.cibles ?? [];
  let tirees = 0;
  for (const op of m.passive ?? []) {
    if (op.op === 'grantTrait') {
      const n = tablesDuTirage(op).length;
      for (const t of traitsOctroyes(op, { lanceur: c, porteur: c, cibles: cibles.slice(tirees, tirees += n), src }, cat)) grantTrait(c, t, undefined, cat);
    } else if (op.op === 'grantPsychTrait') {
      const { type, cible } = traitOctroye(op);
      grantPsychTrait(c, type, cible, src);
    }
  }
}

/** Attache une mutation au personnage : donnée + traits dérivés (créature/psychologie). Les Cibles
 *  (`grantTrait.cible`, EDOC 084 l.166, l.183), une par table de `tablesDeCiblesDe`, arrivent tirées (`cibles`).
 *  Un `charMod` à plancher (`min`) est FIGÉ sur l'instance en son delta (`resoudrePlancher`).
 *  Ses Traits : `poserLesTraitsDeLaMutation`. `grantTalent` : `acquerirTalent` (engine/acquisitionTalents.ts), les
 *  passifs d'une mutation ne passant pas par `applyOps`. Rend l'instance attachée. */
export function attachMutation(
  c: Combatant, tiree: Mutation, cibles: readonly string[], cat: Catalogue = catalogueDuProcessus(),
): Mutation {
  const m = structuredClone(tiree); // #2097
  if (m.passive) m.passive = m.passive.map((op) => resoudrePlancher(c, op, cat));
  const talentsAcquis: RefDesignee[] = [];
  delete m.cibles;
  if (cibles.length) m.cibles = avecDesLocalisationsDistinctes(m, cibles);
  poserLesTraitsDeLaMutation(c, m, cat);
  for (const op of m.passive ?? []) {
    if (op.op === 'grantTalent' && acquerirTalent(c, op.talent, cat)) talentsAcquis.push(op.talent);
  }
  delete m.talentsAcquis;
  if (talentsAcquis.length) m.talentsAcquis = talentsAcquis;
  c.mutations = [...(c.mutations ?? []), m];
  return m;
}

/** INVERSE structurel d'`attachMutation` : retire l'instance de `c.mutations` (ses passifs charMod/moveMod/
 *  ap/skillMod/grantNaturalWeapon/apparence — lus EN DIRECT sur `c.mutations` par passiveMods/le
 *  loadout — disparaissent avec elle) et RÉVERSE les grants STRUCTURELS posés à l'attache (Trait, Trait psy,
 *  Talent). Sert la mutation TEMPORISÉE de l'op `rollMutation` (Allure démoniaque « pour toute la durée du
 *  Sort », EDOC 103 l.15) ; le chemin CORRUPTION (corruptionFlow → `attacherLaMutation`, sans effet
 *  actif porteur) reste PERMANENT, jamais détaché. Armes, PA et Blessures dérivés se rapprochent chez l'appelant
 *  (`rapprocherDesMutations`, `engine/items/usure.ts`), comme à l'attache. Mute `c`. */
export function detachMutation(c: Combatant, m: Mutation, cat: Catalogue = catalogueDuProcessus()): void {
  const list = c.mutations ?? [];
  let i = -1;
  for (let k = list.length - 1; k >= 0; k--) if (list[k].id === m.id && (list[k].roll ?? null) === (m.roll ?? null)) { i = k; break; }
  if (i < 0) return;
  const attachee = list[i];
  c.mutations = [...list.slice(0, i), ...list.slice(i + 1)];
  for (const talent of attachee.talentsAcquis ?? []) retirerTalent(c, talent);
  // Retrait PAR PROVENANCE (`src` posé par `attachMutation`) : la Cible tirée (`cible`) n'est pas dans
  // l'op, et un Trait natif identique n'est pas celui de la mutation. Autant d'instances retirées par op
  // qu'elle en a accordé (une par tirage).
  const deLaMutation = (src: EffectSource | undefined): boolean => src?.kind === 'mutation' && src.id === attachee.id;
  for (const op of attachee.passive ?? []) {
    if (op.op === 'grantTrait') {
      for (let n = op.target?.pick ?? 1; n > 0; n--) {
        const k = dernierIndex(c.traits ?? [], (t) => t.id === op.trait.id && deLaMutation(t.src));
        if (k >= 0) removeGrantedTrait(c, c.traits![k], cat);
      }
    } else if (op.op === 'grantPsychTrait') {
      const { type, cible } = traitOctroye(op);
      const identite = identiteDeCiblage(type, cible);
      const j = dernierIndex(c.psychTraits ?? [], (x) => identiteDeCiblage(x.type, x.cible) === identite && deLaMutation(x.src));
      if (j >= 0) c.psychTraits = [...c.psychTraits!.slice(0, j), ...c.psychTraits!.slice(j + 1)];
      if (c.psychTraits && !c.psychTraits.length) delete c.psychTraits;
    }
  }
}

/** Détache les mutations portées par les ActiveEffect EXPIRÉS (op `rollMutation` temporisée) — MIROIR de
 *  `dropExpiredGrantedTraits`, appelé aux MÊMES coutures d'expiration (fin de Round / horloge / dissipation).
 *  L'appelant s'y rapproche (`rapprocherDesMutations`, `engine/items/usure.ts`). */
export function dropExpiredGrantedMutations(c: Combatant, expired: { grantedMutation?: Mutation }[], cat: Catalogue = catalogueDuProcessus()): void {
  for (const e of expired) if (e.grantedMutation) detachMutation(c, e.grantedMutation, cat);
}

// ---------------------------------------------------------------------------
// Lecture des effets (à la volée, comme les Traumatismes)
// ---------------------------------------------------------------------------

/** PA de la mutation `m` à `loc` : somme de ses ops `ap` chiffrées (loc absent = toutes les Localisations, ou celles qu'elle a tirées, `localisationsDeLaMutation`),
 *  celles marquées `noDeviation` (EDO 82 l.27) à part, moins son `usure` à `loc`, prise sur les PA
 *  déviables d'abord, bornée à 0. */
function paDeLaMutation(m: Mutation, loc: HitLocation): { deviables: number; horsDeviation: number } {
  const pa = { deviables: 0, horsDeviation: 0 };
  const tirees = localisationsDeLaMutation(m);
  for (const op of m.passive ?? []) {
    if (op.op !== 'ap' || (op.localisation != null ? op.localisation !== loc : tirees !== undefined && !tirees.includes(loc)) || typeof op.amount !== 'number') continue;
    pa[op.noDeviation === true ? 'horsDeviation' : 'deviables'] += op.amount;
  }
  const usure = m.usure?.[loc] ?? 0;
  const surDeviables = Math.min(usure, Math.max(0, pa.deviables));
  return { deviables: Math.max(0, pa.deviables - surDeviables), horsDeviation: Math.max(0, pa.horsDeviation - (usure - surDeviables)) };
}

/** PA naturels de mutation à `loc` (Peau d'acier, Écailles épineuses, Cornes…), additifs. LDB 19 */
export function mutationArmourBonus(c: Pick<Combatant, 'mutations'>, loc: HitLocation): number {
  return (c.mutations ?? []).reduce((n, m) => { const pa = paDeLaMutation(m, loc); return n + pa.deviables + pa.horsDeviation; }, 0);
}

/** PA de mutation à `loc` marqués hors Déviation Critique, à soustraire du PA sacrifiable
 *  (`deviatableArmourAt`) ; le Trait Armure n'en porte aucun. EDO 82 l.27 */
export function nonDeviatableMutationAP(c: Combatant, loc: HitLocation): number {
  return (c.mutations ?? []).reduce((n, m) => n + paDeLaMutation(m, loc).horsDeviation, 0);
}

/** 1 PA de mutation de moins à `loc` : l'`usure` à `loc` de la mutation qui porte encore un PA y croît de 1, une
 *  mutation à PA déviable d'abord. L'appelant re-dérive l'armure. LDB 63 l.19 ; EDO 82 l.27 */
export function userLePADeMutation(c: Combatant, loc: HitLocation, protection: 'deviable' | 'toute' = 'toute'): boolean {
  const mutations = c.mutations ?? [];
  const deviable = mutations.find((m) => paDeLaMutation(m, loc).deviables > 0);
  const source = deviable ?? (protection === 'toute' ? mutations.find((m) => paDeLaMutation(m, loc).horsDeviation > 0) : undefined);
  if (!source) return false;
  source.usure = { ...source.usure, [loc]: (source.usure?.[loc] ?? 0) + 1 };
  return true;
}
