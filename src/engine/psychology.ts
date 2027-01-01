/**
 * Psychologie WFRP4 (Livre de base `21 - Psychologie.md`). Cœur PUR : déclenchement et résolution
 * des Tests de Calme / Psychologie. Difficulté par défaut : `DIFFICULTE_PAR_DEFAUT` (LDB 12 l.166).
 * P1 = Peur (Indice) / Terreur (Indice). Cf. spec :
 * docs/superpowers/specs/2026-06-07-psychologie-design.md
 */
import type { IconId } from '../data/schemas/icons';
import { Combatant, DIFFICULTE_PAR_DEFAUT, type Difficulty, type EffectSource, type TerreurSubie } from './types';
import { refCouvre, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import { idsDeLaSousListe } from '../data/schemas/catalogue/ids';
import { CIBLE_D_APPARTENANCE } from '../data/schemas/grammaire/sousListes';
import { extendedTestStep } from './tests';
import { getTestPolicy } from './testPolicy';
import { bonus, effectiveChar } from './characteristics';
import { testValue, type TestDesigne } from './skills';
import { dataLabel } from '../data/schemas/dataLabel';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { testDeRegle } from './reglesChiffrees';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  offertASonEdition,
  regle,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { nomDe } from './nom';
import { estUneDesCreatures } from '../data/schemas/catalogue/porteurs';
import type { Relatif } from '../data/schemas/defs/creatures/groups';
import { isEngagedWith } from './engagement';
import { isVehicle } from './coque';
import type { PlayerText } from '../i18n/playerText';
import { ciblePsy, ciblePsyLue, estCibleType, identiteDeCiblage, selonCible, type CiblePsy } from './psych/ciblage';
import { opPsy, traitsPsyProjetes } from './psych/opsPsy';
import { SizeCategory, sizeGap, tailleCourante } from './size';
import { isInanimate } from './structures';
import { COND, hasCondition, isOutOfAction, removeActiveEffects } from './conditions';
import { attaqueImposee } from './tourImpose';
import { groupMatch, groupesDe, groupesPercus, racesDe, selonLOrdreDesGroupes, type PorteurDeGroupes } from './groups';
import { campOf, relationBetween } from './relations';
import { bellicosePsychImmune, immunitesPsyAvecElan, traitCapability } from './traits/dispatch';
import { elanDe } from './elan';
import { featuresOf, talentFearIndice } from './combatFeatures/dispatch';
import { diseasePsychTraits } from './disease';
import {
  effectiveTalents,
  varierLaReserve,
  traitsPortes,
} from './talentEffects';
import { opsDuPorteur, passifsHorsDesEtats, passifsSubis } from './trauma';
import type { OpPassive, GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from './ops/passifs';
import { applyActiveEffect } from './effetsActifs';
import { parsePsychTraits, psychologieOfferte, PSY } from './psych/registry';
import type { Flow } from './flowCore';
import { entreeDeFait, type Applique, type FaitDeReserve } from './faits';
import {
  effetsAgissants,
  traitSuspendu,
} from './suspension';

export { PSY } from './psych/registry';

/** Trait psychologique POSSÉDÉ (Animosité(Elfes), Phobie(Serpents), capacité de Frénésie…). */
export interface PsychTrait {
  type: string;
  cible?: CiblePsy;
  indice?: number;
  /** PROVENANCE d'un Trait ACCORDÉ (`grantPsychTrait`) — absente sur un Trait natif. */
  src?: EffectSource;
}

/** Affliction psychologique ACTIVE en combat, posée après un Test de Psychologie raté. Conservée
 *  pour la rencontre (évite le re-déclenchement) ; « sous Peur » : `sousPeur`. */
export interface PsychAffliction {
  type: string;
  /** Créature source (Peur/Terreur) ou groupe ciblé. */
  sourceId?: string;
  /** L'action de la source qui l'a causée (`actions.json`), absente d'une pose de Trait, de Test ou de donnée. LDB 09 l.204,
   *  l.287 */
  cause?: Id<'action'>;
  cible?: CiblePsy;
  /** Indice de Peur à surmonter (Test étendu de Calme), lu par `indiceDePeur`. */
  indice?: number;
  /** DR cumulé du Test ÉTENDU de Calme (Peur), vers l'Indice. */
  calmeDR?: number;
  /** Peur SURMONTÉE : le Test étendu a atteint l'Indice, ou Sans Peur (Ennemi) l'a ignorée. LDB 21 l.25 ;
   *  LDB 10 l.1047. Lu par `sousPeur`. */
  surmontee?: boolean;
  /** N° de Round du dernier Test de Calme (le Test étendu est UNE fois par Round). */
  lastTestRound?: number;
  /** Trait CIBLÉ (Animosité/Haine/Préjugé/Amour/Camaraderie/Phobie) : `true` = affliction non résistée
   *  (effets actifs, re-testable pour y mettre fin) ; `false` = testé et résisté (marqueur inerte
   *  empêchant le re-déclenchement ce rencontre). */
  active?: boolean;
  /** Instance NÉE d'un Test de Psychologie (posée par `psychBranchOps`, l'une ou l'autre branche) — par
   *  opposition à une pose AUTHORÉE (op `beginPsych` d'un effet). Seules les premières sont bornées à leur
   *  rencontre (`endEncounterPsych`, LDB 21 l.9). La Peur HÉRITÉE d'une Terreur ne le porte pas : elle est
   *  la mémoire « déjà affrontée » (l.54), pas l'affliction du Test. */
  fromTest?: boolean;
}

/** Libellés (icône + nom) des Traits psy ciblés — DÉRIVÉS de `psychology.json` (SOURCE UNIQUE, comme
 *  `etats.json` pour les États — même champ `icon` du registre `<Icon>`, id `famille/nom`). Partagé
 *  par les modales psy (combat + rencontre) et la narration. */
export const cibleLabel = (type: string, cat: Catalogue = catalogueDuProcessus()): { icon?: IconId; label: string } | undefined => {
  const p = entreeDe('psychologies', type, cat);
  return p?.targets ? { ...(p.icon ? { icon: p.icon } : {}), label: p.label } : undefined;
};

/** Ce qui peut déclencher, ou subir, un Trait psy ciblé : un combattant, l'interlocuteur d'un Test social
 *  décrit par ses Groupes (`FlowTest.vsGroups`), ou l'étiquette d'un lieu (`Scene.groups`). #3045 */
export type SourcePsy =
  | { genre: 'combattant'; c: Combatant }
  | { genre: 'interlocuteur'; groups: readonly string[] }
  | { genre: 'etiquette'; id: string; label: string; groups: readonly string[] };

/** Une source présente à la rencontre, identifiée par son id : un combattant, ou une étiquette. #3045 */
export type SourceEnVue = Extract<SourcePsy, { genre: 'combattant' | 'etiquette' }>;

/** Le combattant `c` en source. */
export const sourceCombattant = (c: Combatant): SourceEnVue => ({ genre: 'combattant', c });

/** L'interlocuteur d'un Test social décrit par ses Groupes `groups` (`FlowTest.vsGroups`), en source. */
export const sourceInterlocuteur = (groups: readonly string[]): SourcePsy => ({ genre: 'interlocuteur', groups });

/** L'id de la source, que portent `PsychAffliction.sourceId` et les déclenchements. */
export const idDeSource = (s: SourceEnVue): string => (s.genre === 'combattant' ? s.c.id : s.id);

/** Le nom de la source dans un texte joueur : un combattant par `nomDe` (#4017), une étiquette par son libellé de donnée. */
export const libelleDeSource = (s: SourceEnVue): PlayerText => (s.genre === 'combattant' ? nomDe(s.c) : dataLabel(s.label));

/** `self` a-t-il déjà affronté la source `id` : une affliction de régime Peur ou Terreur la porte, Peur héritée
 *  d'une Terreur comprise ? Une affliction ciblée née de la même source n'en dit rien, ni une Peur qu'une action de la
 *  source a causée (`cause`). LDB 21 l.25, l.54 ; LDB 09 l.287 ; #3045 */
export const sourceDejaAffrontee = (self: Combatant, id: string): boolean =>
  (self.psychState ?? []).some((p) => (p.type === PSY.peur || p.type === PSY.terreur) && p.sourceId === id && p.cause === undefined);

/** Ce qu'un lecteur regarde de la source : ce qu'elle EST (`groupesDe`), ou ce que l'observateur en
 *  PERÇOIT (`groupesPercus`). #3045 */
type Lecture = 'appartenance' | 'percu';

/** Les Groupes de la source selon la `lecture` ; un interlocuteur ou une étiquette n'a que ceux qu'il déclare. */
const groupesLus = (s: SourcePsy, lecture: Lecture, cat: Catalogue): readonly string[] =>
  s.genre !== 'combattant' ? s.groups : lecture === 'appartenance' ? groupesDe(s.c, cat) : groupesPercus(s.c, cat);

/** Les Groupes que l'observateur perçoit de la source. GMB 23 l.23 */
export const groupesDeSource = (s: SourcePsy, cat: Catalogue = catalogueDuProcessus()): readonly string[] => groupesLus(s, 'percu', cat);

/** Les Groupes que `porteur` perçoit des sources `visible` que vise la Cible `cible`. GMB 23 l.23 */
export const groupesDesVises = (cible: CiblePsy, visible: readonly SourceEnVue[], porteur: Combatant, cat: Catalogue = catalogueDuProcessus()): readonly string[] =>
  [...new Set(visible.filter((v) => vise(cible, v, 'percu', porteur, cat)).flatMap((v) => groupesDeSource(v, cat)))];

/** La source est-elle le porteur lui-même ? */
const estLePorteur = (s: SourcePsy, porteur: Combatant): boolean => s.genre === 'combattant' && s.c.id === porteur.id;

/** La source est-elle visée par un lien du porteur, un Trait qui le fait venir en aide à sa Cible menacée
 *  (`triggerOn: 'threatened'`) ? Un lien à Cible relative ne compte pas. LDB 21 l.75, l.81 ; #3045 */
const lieAuPorteur = (s: SourcePsy, porteur: Combatant, lecture: Lecture, cat: Catalogue): boolean =>
  effectivePsychTraits(porteur, cat).some((t) => t.cible !== undefined && entreeDe('psychologies', t.type, cat)?.triggerOn === 'threatened' && viseSelon(t.cible, s, lecture, porteur, false, cat));

/** La lecture de chaque Groupe relatif (`GroupData.relatif`), rapportée au porteur. #3045 */
const RELATIFS: Record<Relatif, (s: SourcePsy, porteur: Combatant, lecture: Lecture, cat: Catalogue) => boolean> = {
  // LDB 85 l.282 ; Q12 B, #3045
  engagesAvecPorteur: (s, porteur, _lecture, cat) => s.genre === 'combattant' && isEngagedWith(porteur, s.c, cat),
  // Q15 A, #3045
  etrangersAuPorteur: (s, porteur, lecture, cat) =>
    !lieAuPorteur(s, porteur, lecture, cat) &&
    (s.genre !== 'combattant' || relationBetween({ id: s.c.id, camp: campOf(s.c) }, { id: porteur.id, camp: campOf(porteur) }) === 'adversaire'),
  // CRB 074 l.91
  alliesDuPorteur: (s, porteur) =>
    s.genre === 'combattant' && !estLePorteur(s, porteur) && relationBetween({ id: s.c.id, camp: campOf(s.c) }, { id: porteur.id, camp: campOf(porteur) }) === 'allie',
  // LDB 19 l.152 ; EDOC 084 l.168 ; #3045
  autresRacesQueLePorteur: (s, porteur, lecture, cat) => {
    const siennes = racesDe(groupesDe(porteur, cat), cat);
    return !estLePorteur(s, porteur) && !racesDe(groupesLus(s, lecture, cat), cat).some((r) => siennes.includes(r));
  },
};

/** `vise`, les Groupes relatifs lus ou non (`relatifs`). */
function viseSelon(cible: CiblePsy, s: SourcePsy, lecture: Lecture, porteur: Combatant, relatifs: boolean, cat: Catalogue): boolean {
  return selonCible(cible, {
    groupe: (id) => {
      const g = entreeDe('groups', id, cat);
      // Une étiquette n'est visée ni par un Groupe relatif ni par un joker. #3045
      if (s.genre === 'etiquette' && (g?.relatif || g?.matchesAll)) return false;
      return g?.relatif ? relatifs && RELATIFS[g.relatif](s, porteur, lecture, cat) : groupMatch(id, groupesLus(s, lecture, cat), cat);
    },
    individu: (id) => s.genre === 'combattant' && s.c.id === id,
  });
}

/** La Cible `cible` d'un Trait psy de `porteur` vise-t-elle la source `s`, selon la `lecture` du lecteur ?
 *  Seul prédicat de ciblage d'un Trait psy : les jokers se résolvent par `groupMatch`, les Groupes relatifs
 *  par rapport au porteur (`RELATIFS`), un individu par l'id du combattant. #3045 */
export function vise(cible: CiblePsy, s: SourcePsy, lecture: Lecture, porteur: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return viseSelon(cible, s, lecture, porteur, true, cat);
}

/** Sujet à la Peur. LDB 21 l.25 */
export function sousPeur(p: PsychAffliction): boolean {
  return p.type === PSY.peur && !p.surmontee;
}

/** L'Indice d'une Peur portée, seul lecteur du champ ; absent, la Peur n'ouvre aucun Test étendu de Calme. LDB 21 l.25 ;
 *  LDB 09 l.204 ; M1 de #6901 */
export function indiceDePeur(p: PsychAffliction): number | undefined {
  return p.indice;
}

/** « Si la créature est considérée comme AGRESSIVE » (LDB 85 l.383) : porte de la Peur/Terreur de
 *  TAILLE, lue ENVERS `cible`. Deux ADVERSAIRES DÉCLARÉS (camps opposés dont aucun n'est neutre) le
 *  sont par défaut. Dès qu'un NEUTRE est en jeu, le camp ne dit rien : seul le COMPORTEMENT tranche,
 *  comme entre membres d'un même camp — le lien Engagé, posé par la résolution d'une attaque de mêlée
 *  et SYMÉTRIQUE (LDB 13 l.169-171), ou la trace ORIENTÉE d'une attaque portée ce Round
 *  (`attackedThisRound`, `markAttacked`) : hors mêlée aucun texte ne pose de réciprocité, la victime
 *  d'un tir n'est donc pas rendue agressive envers son tireur.
 *  Pur : ne lit que les camps, l'Engagement et les attaques du Round. */
export function agressifEnvers(
  source: Pick<Combatant, 'id' | 'camp' | 'engagedWith' | 'attackedThisRound'>,
  cible: Pick<Combatant, 'id' | 'camp' | 'engagedWith'>,
): boolean {
  if (source.id === cible.id) return false;
  const [cs, cc] = [campOf(source), campOf(cible)];
  if (cs !== 'neutre' && cc !== 'neutre' && relationBetween({ id: source.id, camp: cs }, { id: cible.id, camp: cc }) === 'adversaire') return true;
  return !!source.engagedWith?.includes(cible.id)
    || !!cible.engagedWith?.includes(source.id)
    || !!source.attackedThisRound?.includes(cible.id);
}

const porteLeTalent = (c: Combatant, ref: RefDesignee, cat: Catalogue): boolean =>
  effectiveTalents(c, cat).some((x) => refCouvre(ref, { id: x.talentId, spec: x.spec }));

/** L'op `peurInspiree` vise-t-elle `self` : par sa créature ou par ses Groupes, quiconque quand elle n'en nomme pas, et hors du
 *  porteur du Talent qu'elle excepte ? ZI 49 l.71 ; LDB 43 l.129 ; VDM 69 l.37 */
const effraie = (o: Extract<OpPassive, { op: 'peurInspiree' }>, self: Combatant, cat: Catalogue): boolean =>
  ((!o.creatures && !o.groupes) || estUneDesCreatures(self.creatureId, o.creatures ?? [], cat) || !!o.groupes?.some((g) => groupMatch(g, groupesDe(self, cat), cat)))
  && !(o.saufTalent && porteLeTalent(self, o.saufTalent, cat));

/** Source de Peur/Terreur que la source `s` représente pour `self` — TROIS portes distinctes : la Taille
 *  (LDB 85 l.381-383), l'Indice inspiré au statbloc (`causesPeur`/`causesTerreur`, LDB 85 l.264-266), et le Trait psy CIBLÉ de
 *  `self` déclaré `targetCauses` (Phobie, LDB 21 l.87). Elles DIFFÈRENT : le Trait de statbloc ne connaît ni
 *  camp ni condition, sauf d'une coque, la Taille d'un corps et le Talent Effrayant (LDB 10 l.396 ; CRB 021 l.290) passent par `agressifEnvers`, la Phobie vit sur l'OBSERVATEUR et matche le
 *  Groupe de `s`. Terreur prime ; sinon le plus haut Indice. Pur. Sans Peur se lit au Test (`sansPeurVs`). LDB 10 l.1047 */
export function fearSourceFor(self: Combatant, s: SourcePsy, selfSizeForSize: SizeCategory | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): { kind: string; indice: number } | null {
  const inspire = psyInspiree(self, s, selfSizeForSize, cat);
  return inspire && canalSubi(self, s, inspire, cat);
}

/** La Peur qu'inspire la source `s` passe-t-elle l'immunité de `self` (op `peurInspiree` à `malgreLImmunite`) ? CRB 067 l.69 */
export const forceLImmunite = (self: Combatant, s: SourcePsy, cat: Catalogue): boolean =>
  s.genre === 'combattant' && passifsSubis(s.c, cat).some(({ op }) => op.op === 'peurInspiree' && !!op.malgreLImmunite && effraie(op, self, cat));

/** Ce que `self` subit du canal `inspire` par la source `s` : un canal immunisé cède à ce qu'il devient, au même Indice
 *  (Terreur → Peur), sinon à rien. LDB 21 l.41, l.75 ; CRB 041 l.43, l.45 ; VDM 57 l.115 ; A56 de #6165 */
export function canalSubi(self: Combatant, s: SourcePsy, inspire: { kind: string; indice: number }, cat: Catalogue = catalogueDuProcessus()): { kind: string; indice: number } | null {
  let subi: { kind: string; indice: number } | null = inspire;
  while (subi) {
    const kind: string = subi.kind;
    const immunise = psychImmuneToFrom(self, s, kind as Id<'psychology'>, cat);
    const devient: string | undefined = immunise ? psychResolution(kind, cat).becomes : opsDuPorteur(self, 'psychDevient', cat).find((o) => o.de.id === kind)?.vers.id;
    if (!immunise && devient === undefined) return subi;
    subi = devient === undefined ? null : { kind: devient, indice: subi.indice };
    if (!immunise) return subi;
  }
  return null;
}

/** Ce que la source `s` inspire à `self` avant toute immunité (`fearSourceFor`). */
function psyInspiree(self: Combatant, s: SourcePsy, selfSizeForSize: SizeCategory | undefined, cat: Catalogue): { kind: string; indice: number } | null {
  const cands: { kind: string; indice: number }[] = [];
  // Taille et statbloc n'existent que pour une personne. #3045
  if (s.genre === 'combattant') {
    const foe = s.c;
    // AA 86 l.25
    // LDB 85 l.383 ; EW 19 l.114
    const agressif = agressifEnvers(foe, self), coque = isVehicle(foe);
    const size = agressif && !isInanimate(foe) ? peurTerreurFromSize(tailleCourante(foe), selfSizeForSize ?? tailleCourante(self), cat) : null;
    if (size) cands.push(size);
    const inspire = foe.traits?.some((t) => traitSuspendu(foe, t.id)) ? parsePsychTraits(foe.traits.filter((t) => !traitSuspendu(foe, t.id)), cat) : foe;
    if (inspire.causesTerreur && (agressif || !coque)) cands.push({ kind: PSY.terreur, indice: inspire.causesTerreur });
    const peur = Math.max(inspire.causesPeur ?? 0, agressif ? talentFearIndice(foe, cat) : 0, ...passifsSubis(foe, cat).map(({ op }) => (op.op === 'peurInspiree' && effraie(op, self, cat) ? op.indice : 0))) // ZI 49 l.71 ; VDM 69 l.37
      + (foe.traits ?? []).reduce((n, t) => (t.sAjoute && entreeDe('traits', t.id, cat)?.capabilities?.psychType === PSY.peur ? n + (t.value ?? 0) : n), 0); // DPG 34 l.33
    if (peur) cands.push({ kind: PSY.peur, indice: peur });
  }
  // Trait psy ciblé `targetCauses` de l'observateur. LDB 21 l.87
  cands.push(...targetCausedSourcesFor(self, s, cat));
  if (!cands.length) return null;
  const terr = cands.filter((c) => c.kind === PSY.terreur);
  return (terr.length ? terr : cands).reduce((a, b) => (b.indice > a.indice ? b : a));
}

/** Mode de RÉSOLUTION d'un état psy + ses conséquences d'échec, lus en DONNÉES (`psychology.json`) — SOURCE
 *  UNIQUE de l'applier `psychologieDeCombat` et du picker de Round. */
export function psychResolution(kind: string, cat: Catalogue = catalogueDuProcessus()): { mode?: 'etendu' | 'terreur' | 'simple'; failCondition?: string; failAmount?: { base?: 'indice' | number; perDegreeOfFailure?: number; apresLePremier?: true }; becomes?: string } {
  const d = entreeDe('psychologies', kind, cat);
  return { mode: d?.resolution, failCondition: d?.failCondition?.id, failAmount: d?.failAmount, becomes: d?.becomes?.id };
}

/** Le Test de Psychologie d'un état, lu en DONNÉES (`psychology.json` `test`) — SOURCE UNIQUE du Test de
 *  combat, de la bande de rencontre, de l'IA et de la puce d'état ; défauts : en-tête de ce module.
 *  `sansPeur` : celui de sa règle (`ignorer-la-peur`). LDB 10 l.1047 */
export function psychTest(kind: string, sansPeur = false, cat: Catalogue = catalogueDuProcessus()): { skill: RefDesignee; difficulty: Difficulty } {
  const td = entreeDe('psychologies', kind, cat)?.test;
  return { skill: td?.skill ?? { id: 'calme' }, difficulty: sansPeur ? testDeRegle('ignorer-la-peur', 'ignorer', cat).difficulty : td?.difficulty ?? DIFFICULTE_PAR_DEFAUT };
}

/** Une affliction psy est-elle ACTIVE ? Ciblé : drapeau `active` ; sinon `sousPeur`. */
export function isAfflictionActive(p: PsychAffliction, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (estCibleType(p.type, cat)) return p.active === true;
  return sousPeur(p);
}

/** Une affliction agit-elle ? Active (`isAfflictionActive`), ou sans Cible ni Test qui la règle (`resolution`) : tant qu'elle est
 *  portée. LDB 21 l.33 */
export function isPsychAfflictionActive(p: PsychAffliction, cat: Catalogue = catalogueDuProcessus()): boolean {
  const d = entreeDe('psychologies', p.type, cat);
  return isAfflictionActive(p, cat) || (!!d && !d.resolution && !estCibleType(p.type, cat));
}

/** SIÈGE UNIQUE des immunités psy portées par une affliction ACTIVE de `self`, pour un CANAL donné —
 *  LDB 21 l.41 (Haine, `immuneToFromTarget` : seulement contre un membre de sa Cible, « mais pas
 *  Terreur ») et l.75 (Amour, `immuneWhileActive`, hors-groupe). Pour ce second canal, « tant que vous
 *  défendez les êtres aimés » est PORTÉ PAR `active` : `refreshDefendedPsych` (seul détenteur du
 *  roster) l'éteint dès qu'aucun aimé n'est présent et en état d'être défendu. Aucun roster n'est donc
 *  requis ICI — les 3 résolutions d'attaque (`combineOpposed`/`resolveMeleePassive`/`resolveRanged`)
 *  n'en ont aucun en portée et lisent pourtant le MÊME verdict que `fearSourceFor`/`psychologieDeRencontre`.
 *  Une entrée `enversLaCibleToujours` (Haine au cœur 5e, CRB 041 l.39) immunise dès que le Trait est possédé.
 *  Data-driven : aucune entité nommée, aucun canal codé. */
export function psychImmuneToFrom(self: Combatant, s: SourcePsy, channel: Id<'psychology'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (channel === PSY.peur && forceLImmunite(self, s, cat)) return false;
  for (const p of self.psychState ?? []) {
    if (p.active !== true) continue;
    const d = entreeDe('psychologies', p.type, cat);
    if (d?.immuneWhileActive?.includes(channel)) return true;
    if (d?.immuneToFromTarget?.includes(channel) && p.cible && vise(p.cible, s, 'appartenance', self, cat)) return true;
  }
  // CRB 115 l.19 ; CRB 021 l.258
  if (elanDe(self) > 0 && immunitesPsyAvecElan(self.traits, cat).includes(channel)) return true;
  // ADE II 21 l.482 ; CRB 021 l.258 ; ZI 49 l.53
  if (passifsSubis(self, cat).some((m) => m.op.op === 'immunitePsy' && m.op.psychTypes.includes(channel) && specVise(m.spec, s, self, cat) && specVise(m.op.groupe?.id, s, self, cat))) return !changeeEn(self, s, channel, cat);
  return traitsToujoursEnvers(self, s, cat).some((d) => d.immuneToFromTarget?.includes(channel));
}

/** Ce que `s` inspire à `self` lui vient-il sous la forme `channel` d'un autre canal (op `psychDevient`), dont rien ne
 *  l'immunise ? VDM 57 l.115 */
function changeeEn(self: Combatant, s: SourcePsy, channel: string, cat: Catalogue): boolean {
  const inspiree = psyInspiree(self, s, undefined, cat)?.kind;
  return inspiree !== undefined && opsDuPorteur(self, 'psychDevient', cat).some((o) => o.vers.id === channel && o.de.id === inspiree)
    && !psychImmuneToFrom(self, s, inspiree as Id<'psychology'>, cat);
}

/** Les Traits psy ciblés sans effet sous les passifs `mods` : ceux d'un `immunitePsy` que ne restreint ni Groupe ni
 *  spécialisation. LDB 48 l.804 */
export const psychologiesMuettes = (mods: readonly PassiveMod[], cat: Catalogue): ReadonlySet<string> =>
  new Set(mods.flatMap((m) => (m.op.op === 'immunitePsy' && m.spec == null && !m.op.groupe ? m.op.psychTypes.filter((p) => estCibleType(p, cat)) : [])));

/** Les afflictions de `c` qui jouent : toutes, hors celles que taisent ses passifs (`psychologiesMuettes`). LDB 48 l.804 */
export function afflictionsDe(c: Combatant, cat: Catalogue = catalogueDuProcessus()): readonly PsychAffliction[] {
  const portees = c.psychState ?? [];
  if (!portees.some((p) => p.cible !== undefined)) return portees;
  const muettes = psychologiesMuettes(passifsHorsDesEtats(c, cat), cat);
  return muettes.size ? portees.filter((p) => !muettes.has(p.type)) : portees;
}

/** La spécialisation `spec` d'un Talent vise-t-elle la source `s` : toute source sans spécialisation, sinon la source
 *  du groupe ou l'individu qu'elle nomme. LDB 10 l.1047 ; CRB 021 l.258 ; AA 40 l.33 */
function specVise(spec: string | undefined, s: SourcePsy, self: Combatant, cat: Catalogue): boolean {
  if (spec == null) return true;
  const cible = ciblePsyLue(spec, cat);
  return cible !== undefined && vise(cible, s, 'percu', self, cat);
}

/** Les entrées des Traits psy POSSÉDÉS par `self` qui jouent toujours envers leur Cible (`enversLaCibleToujours`) et dont
 *  la Cible vise la source `s` en appartenance, affliction contenue comprise. CRB 041 l.39 */
export function traitsToujoursEnvers(self: Combatant, s: SourcePsy, cat: Catalogue = catalogueDuProcessus()): EntreeDuDataset<'psychologies'>[] {
  const out: EntreeDuDataset<'psychologies'>[] = [];
  for (const tr of effectivePsychTraits(self, cat)) {
    const d = entreeDe('psychologies', tr.type, cat);
    if (d?.enversLaCibleToujours && tr.cible && !out.includes(d) && vise(tr.cible, s, 'appartenance', self, cat)) out.push(d);
  }
  return out;
}

/** LDB 21 l.75 — « tant que vous DÉFENDEZ les êtres aimés » : une affliction déclarée `immuneWhileActive`
 *  (Amour) cesse d'être ACTIVE dès qu'aucun membre de sa Cible n'est PRÉSENT et en état d'être défendu
 *  (ni mort ni hors de combat : on ne défend pas un cadavre). Cette fonction n'ÉTEINT que : l'allumage
 *  reste l'exclusivité de la branche d'ÉCHEC du Test de Psychologie — rallumer ici ressusciterait le
 *  marqueur d'un Test RÉUSSI (`active:false`), qui partage la même entrée (upsert type+cible).
 *  Appelée par les détenteurs du roster (ouverture de Round, purge de mort, ouverture de rencontre) pour
 *  que `active` porte le fait, et que tous les consommateurs purs le lisent sans le recalculer. Mute `c`,
 *  rend `true` si le verdict a changé. Data-driven : aucune entité nommée. */
export function refreshDefendedPsych(c: Combatant, present: Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  let changed = false;
  for (const p of c.psychState ?? []) {
    if (p.active !== true || !p.cible || !entreeDe('psychologies', p.type, cat)?.immuneWhileActive) continue;
    const defendable = present.some((v) => v.id !== c.id && !v.dead && !isOutOfAction(v, cat) && vise(p.cible!, sourceCombattant(v), 'appartenance', c, cat));
    if (!defendable) { p.active = false; changed = true; }
  }
  return changed;
}

/** Les Cibles des afflictions ACTIVES de `porteur` à pulsion d'attaque (`attaqueSaCible`), que son vivier d'attaque vise
 *  en priorité. LDB 21 l.21, l.41 ; CRB 041 l.17, l.37 ; #3045 */
export function ciblesAPulsion(porteur: Combatant, cat: Catalogue = catalogueDuProcessus()): CiblePsy[] {
  return afflictionsDe(porteur, cat).flatMap((p) => (p.active && p.cible !== undefined && entreeDe('psychologies', p.type, cat)?.attaqueSaCible ? [p.cible] : []));
}

/** Les combattants en action, de TOUT `kind`, que vise en appartenance une Cible à pulsion de `porteur`
 *  (`ciblesAPulsion`), ou tous sous l'attaque qu'un effet impose parmi `tous` (`attaqueImposee`) : son vivier d'attaque
 *  s'étend à eux, alliés compris. LDB 21 l.21, l.41 ; PDTC 27 l.383 ; #3045 */
export function ciblesDePulsion(porteur: Combatant, combattants: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const cibles = ciblesAPulsion(porteur, cat);
  const tous = attaqueImposee(porteur, cat, combattants)?.parmi === 'tous';
  if (!cibles.length && !tous) return [];
  return combattants.filter((c) => c.id !== porteur.id && !c.dead && !isOutOfAction(c, cat) && (tous || cibles.some((cb) => vise(cb, sourceCombattant(c), 'appartenance', porteur, cat))));
}

/** `c` est-il d'un Groupe que la créature `porteur` attaque de préférence (`CreatureData.proies`) ? LSS 55 l.45 */
export const estSaProie = (porteur: Combatant, c: Combatant, cat: Catalogue): boolean =>
  !!entreeDe('creatures', porteur.creatureId, cat)?.proies?.some((id) => vise(ciblePsy.groupe(id), sourceCombattant(c), 'appartenance', porteur, cat));

/** Ceux de `combattants` que `porteur` attaque sans trêve (op `tourImpose`, `acharne`), ses adversaires tombés : les êtres conscients,
 *  alliés compris. VDM 78 l.109 */
export function ciblesDeLAcharne(porteur: Combatant, combattants: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const imposee = attaqueImposee(porteur, cat, combattants);
  return imposee?.acharne && imposee.parmi === 'tous' ? ciblesDePulsion(porteur, combattants, cat).filter((c) => !isInanimate(c)) : [];
}

/** `refreshDefendedPsych` pour TOUT un roster (chacun mesuré contre l'ensemble) — forme appelée par les
 *  détenteurs du roster : ouverture de Round, purge de mort/hors-combat, ouverture de rencontre. */
export function refreshAllDefendedPsych(all: Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  let changed = false;
  for (const c of all) if (refreshDefendedPsych(c, all, cat)) changed = true;
  return changed;
}

/** BORNE DE RENCONTRE (LDB 21 l.9, verbatim) : « Sur un succès, les effets sont annulés jusqu'à la fin de
 *  la rencontre, même si d'autres Tests peuvent être nécessaires si les circonstances changent. » — les
 *  afflictions NÉES D'UN TEST (`fromTest`, marqué à l'INSTANCE par `psychBranchOps`) sont bornées à LEUR
 *  rencontre : ni l'affliction subie, ni le marqueur de Test réussi ne survivent à la suivante, où la même
 *  source se re-teste. Ne sont PAS balayés : les Traits POSSÉDÉS (`psychTraits`), les poses AUTHORÉES
 *  (op `beginPsych` d'un effet — elles suivent leur propre règle), et la Peur HÉRITÉE d'une Terreur, qui
 *  porte la mémoire « déjà affrontée » lue par `collectRoundStartPsych` (LDB 21 l.54 : « pour la
 *  première fois », pas « une fois par scène »). Mute `c`, rend le fait de sortie de chaque affliction active close.
 *  (En combat, la borne existe déjà : `carryOverState` ne reporte pas `psychState`.) */
export function endEncounterPsych(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Applique {
  const closes = (c.psychState ?? []).filter((p) => p.fromTest);
  if (!closes.length) return [];
  c.psychState = c.psychState!.filter((p) => !p.fromTest);
  return closes.filter((p) => isPsychAfflictionActive(p, cat)).map((p) => entreeDeFait(c, { genre: 'psychologie', cible: c.id, camp: campOf(c), id: p.type, valeur: -1 }));
}

/** Les Traits psy CIBLÉS de `self` déclarés `targetCauses`, résolus en Cible + régime + Indice ; l'Indice
 *  de l'instance possédée l'emporte sur le défaut de la donnée. LDB 21 l.87 ; LDB 85 l.122 ; #3045 */
function targetCausesEntries(self: Combatant, cat: Catalogue): { cible: CiblePsy; kind: string; indice: number }[] {
  const out: { cible: CiblePsy; kind: string; indice: number }[] = [];
  for (const tr of effectivePsychTraits(self, cat)) {
    const tc = entreeDe('psychologies', tr.type, cat)?.targetCauses;
    if (!tc || !tr.cible) continue;
    const indice = tr.indice ?? tc.indice;
    if (indice >= 0) out.push({ cible: tr.cible, kind: tc.kind, indice });
  }
  return out;
}

/** Les sources de Peur/Terreur que la source `s` représente pour `self` du seul fait de ses Traits `targetCauses`
 *  (LDB 21 l.87). Consommé par `fearSourceFor` (combat). Data-driven, pur. */
export function targetCausedSourcesFor(self: Combatant, s: SourcePsy, cat: Catalogue = catalogueDuProcessus()): { kind: string; indice: number }[] {
  return targetCausesEntries(self, cat)
    .filter((e) => vise(e.cible, s, 'percu', self, cat))
    .map((e) => ({ kind: e.kind, indice: e.indice }));
}

/** Le Test dû à `self` du fait d'un Trait `targetCauses` face aux entités `visible` (LDB 21 l.87) —
 *  MÊME forme de retour que `targetedTrigger`, pour la porte HORS COMBAT (`psychologieDeRencontre`) : l'objet de
 *  la Phobie ouvre la bande du régime qu'il CAUSE (Peur), pas un Test propre. Une source déjà affrontée
 *  (affliction portant son `sourceId`) ne se re-déclenche pas, et les immunités du canal s'appliquent
 *  ICI aussi — MÊME verdict que `fearSourceFor` sur la même situation (l.41/l.75). Pur. */
export function targetCausedTrigger(self: Combatant, visible: readonly SourceEnVue[], cat: Catalogue = catalogueDuProcessus()): { kind: string; indice: number; sourceId: string; cible: CiblePsy } | null {
  const dus = targetCausesEntries(self, cat).flatMap((e) => {
    const m = visible.find(
      (v) =>
        !estLePorteur(v, self) &&
        !sourceDejaAffrontee(self, idDeSource(v)) &&
        (e.kind !== PSY.peur || !psychImmuneToFrom(self, v, PSY.peur, cat)) &&
        vise(e.cible, v, 'percu', self, cat),
    );
    return m ? [{ kind: e.kind, indice: e.indice, sourceId: idDeSource(m), cible: e.cible }] : [];
  });
  const [premier] = dus;
  if (!premier) return null;
  // Un régime à Test unique se teste au plus haut Indice. CRB 041 l.23, l.43
  if (!entreeDe('psychologies', premier.kind, cat)?.testUniqueAuPlusHaut) return premier;
  return dus.filter((d) => d.kind === premier.kind).reduce((a, b) => (b.indice > a.indice ? b : a));
}

/** Les afflictions `endedByOtherPsych` (Animosité, Préjugé) de `c` qu'éclipse une autre affliction active DOMINANTE (qui
 *  n'est pas elle-même `endedByOtherPsych`) : désactivées, chacune rendue par son fait de sortie, à la source de la
 *  dominante. MUTE `psychState`. LDB 21 l.21 */
export function psychologiesEclipsees(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Applique {
  const dominantes = (c.psychState ?? []).filter((o) => isAfflictionActive(o, cat) && !entreeDe('psychologies', o.type, cat)?.endedByOtherPsych);
  const out: Applique = [];
  for (const p of c.psychState ?? []) {
    if (p.active !== true || !entreeDe('psychologies', p.type, cat)?.endedByOtherPsych) continue;
    const dominante = dominantes.find((o) => o !== p);
    if (!dominante) continue;
    p.active = false;
    out.push(entreeDeFait(c, { genre: 'psychologie', cible: c.id, camp: campOf(c), id: p.type, valeur: -1 }, { entite: { kind: 'psychologie', id: dominante.type } }));
  }
  return out;
}

/** `self` porte-t-il « Sans Peur » (possédé, ou accordé sans spécialisation) contre la source `s` qu'il
 *  RENCONTRE ? Éligibilité au Test allégé, jamais une immunité. LDB 10 l.1047 ; #3045 */
export function sansPeurVs(self: Combatant, s: SourcePsy, cat: Catalogue = catalogueDuProcessus()): boolean {
  return featuresOf(self, cat).some(({ def, ctx }) => !!def.fearImmune && specVise(ctx.spec, s, self, cat));
}

/** `sansPeurVs` face à une source NOUVELLE de Peur/Terreur (`kind` non ciblé, aucune Peur déjà posée par
 *  `s`) : le Test allégé de la rencontre, pour les deux portes héros (combat, rencontre). LDB 10 l.1047 */
export function sansPeurFace(self: Combatant, kind: string, s: SourceEnVue, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (estCibleType(kind, cat)) return false;
  return !sourceDejaAffrontee(self, idDeSource(s)) && sansPeurVs(self, s, cat);
}

/** Psychologie DATA-DRIVEN (Peur/Terreur/Immunité + ciblés Animosité/Haine/Préjugé/Amour/Camaraderie/
 *  Phobie/Effrayé) : `parsePsychTraits` lit `TraitData.capabilities` (`psychType`/`psychImmune`/
 *  `psychIndice` de `traits.json`) + l'instance structurée. SOURCE UNIQUE = la DONNÉE (éditable au
 *  Codex), aucun fichier de code par trait. */
export { parsePsychTraits } from './psych/registry';

/** Retire les Traits psy de la fiche de `c` et apaise ses afflictions (`psychState`) ; rend les Traits retirés, que
 *  porte l'effet de suppression. LDB 43 l.70 */
export function suppressPsychTraits(c: Combatant): PsychTrait[] {
  const traits = c.psychTraits ?? [];
  c.psychTraits = [];
  c.psychState = [];
  return traits;
}

/** Restitue les Traits psy suspendus par les effets EXPIRÉS (fin de Round OU échéance d'horloge). */
export function restoreSuppressedPsych(c: Combatant, expired: { suppressedPsych?: PsychTrait[] }[]): void {
  for (const e of expired) {
    if (e.suppressedPsych?.length) c.psychTraits = [...(c.psychTraits ?? []), ...e.suppressedPsych];
  }
}

/** Les afflictions ciblées ouvertes de `c` suivent le Trait changé : chacune du Trait `de`, que `c` ne porte plus pour la
 *  même Cible (`effectivePsychTraits`), devient de `vers`. RM 48 l.19 */
export function changerLesAfflictions(c: Combatant, changements: readonly { de: string; vers: string }[], cat: Catalogue): void {
  if (!changements.length || !c.psychState) return;
  const portes = effectivePsychTraits(c, cat);
  for (const { de, vers } of changements) {
    const portee = (cible: CiblePsy): boolean => portes.some((t) => t.type === de && t.cible && identiteDeCiblage(de, t.cible) === identiteDeCiblage(de, cible));
    c.psychState = c.psychState.map((p) => (p.type === de && p.cible && !portee(p.cible) ? { ...p, type: vers } : p));
  }
}

/** La Psychologie inspirée par la Taille, du point de vue de `self` face à `foe` : la règle de la capacité
 *  `psychParTaille` des Traits du catalogue au plus grand écart minimal que l'écart atteint. `foe` plus petit ou égal →
 *  rien. LDB 85 l.381-383 ; CRB 115 l.234 */
export function peurTerreurFromSize(foe: SizeCategory | undefined, self: SizeCategory | undefined, cat: Catalogue = catalogueDuProcessus()): { kind: string; indice: number } | null {
  const gap = sizeGap(foe, self, cat); // > 0 si `foe` est plus grand
  const regle = collectionDuCatalogue('traits', cat)
    .flatMap((t) => t.capabilities?.psychParTaille ?? [])
    .filter((r) => gap >= r.ecartMin)
    .reduce<{ ecartMin: number; psychType: { id: string }; indice: 'ecart' | number } | undefined>((a, r) => (!a || r.ecartMin > a.ecartMin ? r : a), undefined);
  return regle ? { kind: regle.psychType.id, indice: regle.indice === 'ecart' ? gap : regle.indice } : null;
}

/**
 * Immunité à la Psychologie — PRÉDICAT CENTRAL (toute source d'immunité passe par ici) :
 * - trait « Immunité (Psychologie) » (`psychImmune`, LDB 85 l.179) ;
 * - objet inanimé (`isInanimate`) ;
 * - Frénésie active (LDB 21 l.33) ;
 * - Détermination « immunisé à Psychologie jusqu'à la fin du prochain Round » (LDB 17 l.59), via le
 *   compteur `psychImmuneRoundsLeft` (décrémenté au passage de Round) → l'immunité ne fait que RETARDER :
 *   à expiration, les déclencheurs/effets reprennent (sauf si la source est morte entre-temps).
 * Round-indépendant : utilisable autant dans les déclencheurs (collectRoundStartPsych/collectRoundEndPsych…) que
 * dans les modificateurs purs (attackModifiers). Futurs Talents/effets d'immunité psy : ajouter ICI.
 */
export function isPsychImmune(c: Combatant, foesMaxAdvantage: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  // Belliqueux (LDB 85 l.51) : « Tant qu'elle a plus d'Avantages que son adversaire, elle gagne
  // Immunité Psychologique » — `foesMaxAdvantage` = le meilleur Avantage de ses adversaires ENGAGÉS
  // (fourni par les appelants qui ont le contexte de bataille ; absent ⇒ trait inerte).
  if (foesMaxAdvantage != null && bellicosePsychImmune(c, foesMaxAdvantage, cat)) return true;
  // Immunité par DONNÉE : trait « Immunité (Psychologie) » (`c.psychImmune`), Détermination temporaire
  // (`ActiveEffect.psychImmune`), OU un état psy porté qui l'accorde (Frénésie → `psychology.json`
  // `psychImmune:true`, LDB 21 l.33) — lu GÉNÉRIQUEMENT, jamais par-nom.
  return !!c.psychImmune || isInanimate(c)
    || effetsAgissants(c).some((e) => e.psychImmune)
    || (c.psychState ?? []).some((p) => entreeDe('psychologies', p.type, cat)?.psychImmune);
}

const EFFET_IMMUNITE_PSY = 'determination-psych';

/** Détermination (LDB 17 l.59) : immunité à la Psychologie jusqu'à la fin du prochain Round. Portée par un
 *  `ActiveEffect` à durée 2 Rounds (système de Durée unifié : décrémenté/expiré au passage de Round). Rend le fait du
 *  point dépensé, `null` sans point à dépenser. */
export function spendResolveForPsychImmunity(c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): FaitDeReserve | null {
  const depense = varierLaReserve(c, 'determination', -1);
  if (!depense) return null;
  removeActiveEffects(c, (e) => e.effectId === EFFET_IMMUNITE_PSY, a, cat);
  applyActiveEffect(c, { label: 'Détermination (immunité psy)', effectId: EFFET_IMMUNITE_PSY, bonus: 0, duration: { scale: 'rounds', left: 2 }, psychImmune: true }, a, cat);
  return depense;
}

/** Retire de TOUS les combattants les afflictions générées par la créature `deadId`, hors d'action : Peur, Terreur et
 *  famille défense (`triggerOn: 'threatened'`), hors `immuneWhileActive` que juge `refreshDefendedPsych`. Les États
 *  déjà acquis restent. Une autre affliction ciblée finit par sa donnée (`endPsych`). Rend le fait de sortie de chaque
 *  affliction active retirée. LDB 21 l.25 ; #3045 */
export function clearPsychOf(all: Combatant[], deadId: string, cat: Catalogue = catalogueDuProcessus()): Applique {
  const sorties: Applique = [];
  for (const c of all) {
    if (!c.psychState?.length) continue;
    c.psychState = c.psychState.filter((p) => {
      if (p.sourceId !== deadId) return true;
      const d = entreeDe('psychologies', p.type, cat);
      if ((estCibleType(p.type, cat) && d?.triggerOn !== 'threatened') || d?.immuneWhileActive) return true;
      if (isPsychAfflictionActive(p, cat)) sorties.push(entreeDeFait(c, { genre: 'psychologie', cible: c.id, camp: campOf(c), id: p.type, valeur: -1 }));
      return false;
    });
  }
  return sorties;
}

/** Ce qu'un porteur voit encore de la Cible de son affliction : un membre `present`, un membre `hostile`. Lu par
 *  la Condition `cibleEnVue`. LDB 21 l.19, l.39, l.48 ; #3045 */
export interface CibleEnVue { present: boolean; hostile: boolean }

/** Combattant hors d'action, sauf Inconscient resté dans la rencontre ; une étiquette ne disparaît pas. LDB 21 l.39, l.48 ; #3045 */
const disparu = (s: SourcePsy, cat: Catalogue): boolean => s.genre === 'combattant' && isOutOfAction(s.c, cat) && (s.c.dead === true || s.c.outOfRencontre === true || !hasCondition(s.c, COND.inconscient, cat));

/** Combattant en action, pas Brisé, agressif envers le porteur ; une étiquette n'est jamais hostile. LDB 21 l.19 ; Q11 A, #3045 */
const hostile = (s: SourcePsy, porteur: Combatant, cat: Catalogue): boolean => s.genre === 'combattant' && !isOutOfAction(s.c, cat) && !hasCondition(s.c, COND.brise, cat) && agressifEnvers(s.c, porteur);

/** Le verdict `cibleEnVue` de l'instance `affliction` de `porteur`, parmi les `sources` en Ligne de Vue, lui
 *  exclu. Pur. LDB 21 l.19, l.39, l.48 ; #3045 */
export function cibleEnVue(porteur: Combatant, affliction: PsychAffliction, sources: readonly SourcePsy[], cat: Catalogue = catalogueDuProcessus()): CibleEnVue {
  const cible = affliction.cible;
  const membres = cible === undefined ? [] : sources.filter((s) => !disparu(s, cat) && vise(cible, s, 'percu', porteur, cat));
  return { present: membres.length > 0, hostile: membres.some((s) => hostile(s, porteur, cat)) };
}

/** Les psychologies que taisent les effets `ignoreAnimosity` de `c`. LDB 09 l.478 ; HEPG 09 l.154-160 */
export function psychologiesIgnorees(c: Combatant): readonly string[] {
  return effetsAgissants(c).flatMap((e) => (e.ignoreAnimosity === true ? [PSY.animosite, PSY.prejuge] : (e.ignoreAnimosity ?? [])));
}

/** Le combattant peut-il entrer en Frénésie : Trait porté (`traitsPortes`), ou Trait psy effectif ; jamais
 *  sous un effet de suppression des Traits psy. LDB 21 l.31 ; LDB 10 l.504 ; LDB 43 l.70 */
export function isFrenzyCapable(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (psySuspendue(c) || psychologiesIgnorees(c).includes(PSY.frenesie)) return false;
  return traitCapability(traitsPortes(c, cat), 'frenzyCapable', cat)
    || effectivePsychTraits(c, cat).some((p) => p.type === PSY.frenesie);
}

/** Le combattant porte-t-il l'état psy `frenesie` (`psychState`) ? LDB 21 l.33 */
export function isFrenzied(c: Combatant): boolean {
  return (c.psychState ?? []).some((p) => p.type === PSY.frenesie);
}

/** LDB 21 l.31 */
export function difficulteDEntreeEnFrenesie(cat: Catalogue = catalogueDuProcessus()): Difficulty {
  return regle('frenesie-difficulte', cat);
}

export const CALME: TestDesigne = { skill: { id: 'calme' } };

/** Valeur de Test de Calme (`testValue`, États compris, LDB 16 l.125). */
export function calmeValue(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return testValue(c, CALME, undefined, cat);
}

/** Un pas du Test ÉTENDU de Calme contre la Peur, depuis le DR cumulé `prevDR` ; la tentative qui `echoue` laisse la
 *  Peur et repart de 0. LDB 21 l.25 ; LDB 10 l.1047 ; CRB 041 l.23 ; CRB 076 l.113 ; lecture A31 de #6165. Seule
 *  arithmétique de la Peur (`resolveCombatPsychRow`, `resolvePsychRow`). */
export function pasDePeur(
  prevDR: number,
  r: { success: boolean; sl: number; isDouble: boolean },
  indice: number,
  sansPeur = false,
  cat: Catalogue = catalogueDuProcessus(),
): { calmeDR: number; surmontee: boolean; echoue: boolean } {
  if (sansPeur && r.success) return { calmeDR: Math.max(prevDR, indice), surmontee: true, echoue: false };
  const step = extendedTestStep(prevDR, r, indice, getTestPolicy(cat));
  return { calmeDR: step.echoue ? 0 : step.total, surmontee: step.done, echoue: step.echoue };
}

/** Libellé du Talent qui porte `fearImmune` (Sans Peur). LDB 10 l.1047 ; fiche `user-doctrine-ids-stables-labels-affichage` */
export function sansPeurLabel(cat: Catalogue = catalogueDuProcessus()): PlayerText {
  const talent = collectionDuCatalogue('talents', cat).find((x) => x.combat?.fearImmune);
  if (!talent) throw new Error('sansPeurLabel : aucun Talent ne porte `combat.fearImmune`');
  return refLabel('talents', { id: talent.id }, undefined, cat);
}

/** La Peur héritée d'une Terreur naît-elle surmontée ? LDB 21 l.56 ; LDB 10 l.1047 */
function peurHeriteeSurmontee(r: { success: boolean; sansPeur?: boolean }): boolean {
  return !!r.sansPeur && r.success;
}

/** Un effet de suppression des Traits psy (`suppressedPsych`, même vide) est-il actif sur `c` ? LDB 43 l.70 */
export const psySuspendue = (c: Combatant): boolean => (c.activeEffects ?? []).some((e) => e.suppressedPsych !== undefined);

/** Les Traits psy que les Traits `psychReciproque` du catalogue, offerts à l'édition de la partie, font porter à `c`
 *  membre de leur `psychCible` : leur `psychType` envers chacun de leurs `grantGroups`. CRB 115 l.160-166 ;
 *  MDG 34 l.56 ; EDOC 104 l.131 ; lecture de l'objection 8 de #6165 */
function psychReciproques(c: Combatant, cat: Catalogue): PsychTrait[] {
  const siens = groupesDe(c, cat);
  return reciproquesDu(cat).flatMap((r) => (siens.includes(r.membres) ? r.traits : []));
}

/** Par catalogue, les Traits `psychReciproque` offerts à son édition : le Groupe de leurs membres, les Traits psy portés. */
const reciproquesParCatalogue = new WeakMap<Catalogue, { membres: string; traits: PsychTrait[] }[]>();
function reciproquesDu(cat: Catalogue): { membres: string; traits: PsychTrait[] }[] {
  let r = reciproquesParCatalogue.get(cat);
  if (!r) {
    r = collectionDuCatalogue('traits', cat).flatMap((t) => {
      const caps = t.capabilities;
      if (!caps?.psychReciproque || !caps.psychType || !caps.psychCible || !offertASonEdition(t, coeurDeLaPartie(cat), cat)) return [];
      const type = caps.psychType;
      return [{ membres: caps.psychCible, traits: (caps.grantGroups ?? []).map((g): PsychTrait => ({ type, cible: ciblePsy.groupe(g) })) }];
    });
    reciproquesParCatalogue.set(cat, r);
  }
  return r;
}

/** Les Traits ciblés de `traits` dont aucun de `deja` n'a l'identité (`identiteDeCiblage`). */
const horsDe = (traits: PsychTrait[], deja: readonly PsychTrait[]): PsychTrait[] =>
  traits.filter((p) => !deja.some((q) => q.cible && p.cible && identiteDeCiblage(q.type, q.cible) === identiteDeCiblage(p.type, p.cible)));

/** Traits psy EFFECTIFS de `c`, seul point de lecture : ceux de sa fiche (`c.psychTraits`), plus ceux DÉRIVÉS à
 *  la lecture des maladies actives (`diseasePsychTraits`) et des Talents (`traitsPortes`) et des auras subies (`traitsPsyProjetes`), que masque un effet
 *  de suppression actif ; sans les psychologies que tait `ignoreAnimosity`, ni Trait hors de l'édition de la partie
 *  (`psychologieOfferte`) ; ni celui que tait `immunitePsy` (`psychologiesMuettes`) ; un Trait qu'un effet change (`psychDevient`) y est celui qu'il devient. LDB 43 l.70 ; LDB 48 l.804 ; LDB 09 l.478 ; LDB 10 l.546 ; #1816 ; RM 48 l.19 */
export function effectivePsychTraits(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PsychTrait[] {
  const propres = psySuspendue(c) ? [] : [...diseasePsychTraits(c, cat), ...(parsePsychTraits(traitsPortes(c, cat).filter((t) => !c.traits?.includes(t)), cat).psychTraits ?? [])];
  const derived = psySuspendue(c) ? [] : [...propres, ...horsDe(psychReciproques(c, cat), [...(c.psychTraits ?? []), ...propres])];
  const projetes = psySuspendue(c) ? [] : horsDe(traitsPsyProjetes(c.passifsProjetes), [...(c.psychTraits ?? []), ...derived]);
  const devenus = opsDuPorteur(c, 'psychDevient', cat);
  const joue = (p: PsychTrait): PsychTrait => {
    const devenu = devenus.find((o) => o.de.id === p.type);
    return devenu ? { ...p, type: devenu.vers.id } : p;
  };
  const portes = derived.length || projetes.length ? [...(c.psychTraits ?? []), ...derived, ...projetes] : (c.psychTraits ?? []);
  const muettes = portes.length ? psychologiesMuettes(passifsHorsDesEtats(c, cat), cat) : undefined;
  const all = (devenus.length ? portes.map(joue) : portes).filter((p) => psychologieOfferte(p.type, cat) && !muettes?.has(p.type));
  const ignores = psychologiesIgnorees(c);
  return ignores.length ? all.filter((p) => !ignores.includes(p.type)) : all;
}

/** Un combattant `v` qu'un TIERS de `visible` (ni `self`, ni une étiquette) menace ; une étiquette n'est jamais
 *  menacée. LDB 21 l.75, l.81 ; #3045 */
const menacee = (v: SourceEnVue, visible: readonly SourceEnVue[], self: Combatant): boolean =>
  v.genre === 'combattant' && visible.some((a) => a.genre === 'combattant' && a.c.id !== self.id && agressifEnvers(a.c, v.c));

/** Traits psy CIBLÉS de `self` déclenchés ce Round, un par Trait : un membre du groupe `cible` est VISIBLE dans la
 *  SITUATION que l'entrée déclare (`triggerOn`, `psychology.json`) et le trait n'est pas déjà en affliction
 *  active. Aucun filtre de CAMP : les textes ne parlent que du Groupe-Cible (Animosité LDB 21 l.19 « un
 *  groupe de personnes ou de créatures », Haine l.39, Préjugé l.45, Amour l.75, Camaraderie l.81).
 *  `triggerOn:'threatened'` (Amour l.75 « Vous devez venir en aide à quelqu'un que vous aimez s'il se
 *  retrouve menacé », Camaraderie l.81) exige en plus qu'un TIERS visible soit agressif envers ce membre —
 *  jamais `self` : on ne se porte pas au secours contre soi-même. La menace se mesure par `agressifEnvers`,
 *  donc un membre NEUTRE de la Cible n'est « menacé » que par un comportement constaté (Engagement ou
 *  attaque du Round), là où un membre du camp joueur l'est déjà par la présence d'un hostile déclaré.
 *  `visible` = sources en vue (combattants en Ligne de Vue, étiquette de la scène), filtrées par l'appelant. Une Cible indéfinie
 *  (« un au choix ») est inerte. Pur.
 *  Un Trait déclaré `targetCauses` (Phobie, LDB 21 l.87) n'a PAS de Test propre : son objet est une source
 *  de Peur (`fearSourceFor`), et c'est le régime de la Peur qui l'ouvre — jamais une seconde bande. */
export function targetedTriggers(self: Combatant, visible: readonly SourceEnVue[], cat: Catalogue = catalogueDuProcessus()): { type: string; cible: CiblePsy; sourceId: string; indice?: number }[] {
  const out: { type: string; cible: CiblePsy; sourceId: string; indice?: number }[] = [];
  for (const tr of effectivePsychTraits(self, cat)) {
    if (!tr.cible) continue; // « un au choix » → inerte
    const d = entreeDe('psychologies', tr.type, cat);
    if (d?.targetCauses) continue; // résolu par le régime de la Peur
    const identite = identiteDeCiblage(tr.type, tr.cible);
    if ((self.psychState ?? []).some((p) => identiteDeCiblage(p.type, p.cible) === identite)) continue; // déjà testé/actif
    const needsThreat = d?.triggerOn === 'threatened';
    const m = visible.find(
      (v) =>
        !estLePorteur(v, self) &&
        vise(tr.cible!, v, 'percu', self, cat) &&
        (!needsThreat || menacee(v, visible, self)),
    );
    if (m && !out.some((o) => identiteDeCiblage(o.type, o.cible) === identite)) out.push({ type: tr.type, cible: tr.cible, sourceId: idDeSource(m), indice: tr.indice });
  }
  return out;
}

/** Le premier de `targetedTriggers`, pour la porte hors combat (`psychologieDeRencontre`). */
export function targetedTrigger(self: Combatant, visible: readonly SourceEnVue[], cat: Catalogue = catalogueDuProcessus()): { type: string; cible: CiblePsy; sourceId: string; indice?: number } | null {
  return targetedTriggers(self, visible, cat)[0] ?? null;
}

/** Les termes de `failAmount` résolus pour un Indice donné, quantité d'État infligée par un Test BINAIRE raté
 *  (résolution `'terreur'`) : la part FIXE (l'Indice via `'indice'`, ou un nombre) et la part PAR DEGRÉ d'échec, au-delà
 *  du premier s'il le dit, que la dérivation en ops (`psychBranchOps`) rend en `valueParDR{enCasDEchec}`. Défauts
 *  `{ base:'indice', perDegreeOfFailure:1 }`. LDB 21 l.54 ; CRB 041 l.43 */
function failAmountSpec(
  spec: { base?: 'indice' | number; perDegreeOfFailure?: number; apresLePremier?: true } | undefined,
  indice: number,
): { base: number; perDeg: number; apresLePremier?: true } {
  return {
    base: spec?.base === undefined || spec.base === 'indice' ? indice : spec.base,
    perDeg: spec?.perDegreeOfFailure ?? 1,
    ...(spec?.apresLePremier ? { apresLePremier: spec.apresLePremier } : {}),
  };
}

/** L'entrée de Psychologie MISE EN JEU par un Test, telle que la déclarent les deux sites (bande de
 *  rencontre `psychologieDeRencontre`, bande de combat `psychologieDeCombat`) : l'entrée affrontée, sa source, sa
 *  Cible et son Indice. */
export interface PsychStake {
  kind: string;
  sourceId?: string;
  /** L'action qui a causé l'entrée affrontée (`PsychAffliction.cause`). */
  cause?: Id<'action'>;
  cible?: CiblePsy;
  indice: number;
}

/**
 * CONSÉQUENCES d'un Test de Psychologie, en `GameOp[]` — SOURCE UNIQUE des deux appliers (rencontre
 * et combat). DÉRIVÉE de l'entrée `psychology.json` (`resolution`/`failCondition`/`failAmount`/
 * `becomes`) : aucune conséquence n'est rédigée par entrée.
 *
 * · résolution `'terreur'` (LDB 21 l.54-56) — échec : `failCondition` à la quantité déclarée (part
 *   fixe en `value`, part par degré d'échec en `valueParDR{enCasDEchec}` — résolue par `applyOps` avec
 *   le DR du jet) ; PUIS l'entrée `becomes` posée à PLEIN Indice, quel que soit le résultat (#1190),
 *   surmontée d'emblée si `sansPeur` a réussi (`peurHeriteeSurmontee`).
 * · Traits CIBLÉS — l'entrée est posée `active` selon l'issue : subie sur un échec, marqueur inerte
 *   (non re-déclenchable) sur une réussite.
 * · Peur (Test ÉTENDU, l.25) — l'entrée porte son Indice ; `calmeDR` et `surmontee` n'existent qu'à la
 *   RÉSOLUTION (le site les calcule, `pasDePeur`, et les passe ici) ; l'op qui les omet les fait
 *   retomber (upsert de `beginPsych`, `ops/esprit.ts`).
 *
 * `round` : n° de Round du Test (combat), absent hors combat. `autreSource` : l'issue que le Test unique vaut pour une
 * autre source, sans l'échec ni la marque de réussite de sa source. CRB 041 l.23, l.43. PURE.
 */
export function psychBranchOps(
  stake: PsychStake,
  outcome: { success: boolean; calmeDR?: number; surmontee?: boolean; sansPeur?: boolean; round?: number; autreSource?: true },
  cat: Catalogue = catalogueDuProcessus(),
): GameOp[] {
  const res = psychResolution(stake.kind, cat);
  const anchor = {
    ...(stake.sourceId != null ? { sourceId: stake.sourceId } : {}),
    ...(stake.cause != null ? { cause: { id: stake.cause } } : {}),
    ...(outcome.round != null ? { lastTestRound: outcome.round } : {}),
  };
  if (res.mode === 'terreur') {
    const ops: GameOp[] = [];
    const { base, perDeg, apresLePremier } = failAmountSpec(res.failAmount, stake.indice);
    if (!outcome.success && !outcome.autreSource && res.failCondition && (base > 0 || perDeg > 0)) {
      ops.push({
        op: 'condition', id: { id: res.failCondition }, value: base,
        ...(perDeg ? { valueParDR: { every: 1, amount: perDeg, enCasDEchec: true, ...(apresLePremier ? { apresLePremier } : {}) } } : {}),
      });
    }
    // `becomes` SANS `fromTest` : la Peur héritée n'est pas l'affliction du Test, c'est la mémoire
    // « cette créature a déjà inspiré sa Terreur » (l.54) — elle traverse la borne de rencontre.
    // Sans `lastTestRound` : seul un Test de la Peur l'estampille. LDB 21 l.25, l.56
    if (res.becomes) {
      ops.push(opPsy.pose(res.becomes, {
        indice: stake.indice, calmeDR: 0, surmontee: peurHeriteeSurmontee(outcome),
        ...(stake.sourceId != null ? { sourceId: stake.sourceId } : {}),
      }));
    }
    // Réussi, le Test pose l'entrée active, sans source, bornée à la rencontre, quand elle immunise tant qu'elle l'est.
    // CRB 041 l.43 ; A56 de #6165
    if (outcome.success && !outcome.autreSource && entreeDe('psychologies', stake.kind, cat)?.immuneWhileActive?.length) {
      ops.push(opPsy.pose(stake.kind, { active: true, fromTest: true }));
    }
    return ops;
  }
  if (estCibleType(stake.kind, cat)) {
    return [opPsy.pose(stake.kind, {
      active: !outcome.success, fromTest: true, ...(stake.cible != null ? { cible: stake.cible } : {}), ...anchor,
    })];
  }
  return [opPsy.pose(stake.kind, {
    indice: stake.indice, fromTest: true,
    ...(outcome.calmeDR != null ? { calmeDR: outcome.calmeDR } : {}),
    ...(outcome.surmontee != null ? { surmontee: outcome.surmontee } : {}), ...anchor,
  })];
}

/** Les MÊMES conséquences, en branche de Flow — ce que l'étape SÉRIALISE dans son `meta`
 *  (`onSuccess`/`onFail`). */
export function psychBranchFlow(stake: PsychStake, success: boolean, cat: Catalogue = catalogueDuProcessus()): Flow {
  return { kind: 'effet', effet: { type: 'ops', on: 'target', ops: psychBranchOps(stake, { success }, cat) } };
}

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

