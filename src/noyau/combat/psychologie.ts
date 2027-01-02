import { t } from '../../i18n';
import type { Id } from '../../data/schemas/grammaire/ref';
import { nomDe } from '../../engine/nom';
import type { IconId } from '../../data/schemas/icons';
import type { PlayerText } from '../../i18n/playerText';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep, BatchParticipant } from '../pendings/cascade';
import type { Combatant } from '../../engine/types';
import { evLines, prolonger } from '../combatLog';
import type { Applique } from '../../engine/faits';
import { engagesDe } from '../../engine/engagement';
import { elanDe } from '../../engine/elan';
import { applyOps } from '../../engine/ops';
import { isDoubleRoll, hydrateTR, cibleBrute, cibleMesuree, estJete } from '../../engine/tests';
import type { EchecSansJet, JetPose } from '../../engine/tests';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { inBattleId } from '../monde/combatants';
import { nomDIndividu } from '../monde/sceneNpc';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { campOf } from '../../engine/relations';
import { isInanimate } from '../../engine/structures';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { issueDeTest } from '../../engine/issueDeTest';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { riderFearSize } from '../mount';
import { sourcePsyAuCombat, sourcesPsyEnVue } from '../monde/porteurs';
import {
  fearSourceFor,
  groupesDeSource,
  groupesDesVises,
  idDeSource,
  libelleDeSource,
  sourceDejaAffrontee,
  refreshAllDefendedPsych,
  sansPeurFace,
  sansPeurVs,
  afflictionsDe,
  forceLImmunite,
  isPsychImmune,
  targetedTriggers,
  psychResolution,
  psychBranchFlow,
  cibleLabel,
  PSY,
  psychTest,
  sousPeur,
  indiceDePeur,
  vise,
  pasDePeur,
  psychImmuneToFrom,
  sourceCombattant,
} from '../../engine/psychology';
import type { SourceEnVue, PsychAffliction } from '../../engine/psychology';
import { subirLaTerreur } from '../cibleAcquise';
import { appliquerLaBrancheDePsychologie, reussirLePremierTest } from '../encounterPsychFlow';
import { opPsy } from '../../engine/psych/opsPsy';
import { estCibleType, identiteDeCiblage, libelleDePsy } from '../../engine/psych/ciblage';
import type { CiblePsy } from '../../engine/psych/ciblage';
import { voileDuLieu } from '../meteoDuLieu';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { valeurDuChefDeGuerre } from '../monde/commandTeam';
import { drDuJetDeCascade, traceDeLaRangee } from '../jetDeLEtape';
import { marquerLeChefDeGuerre } from '../cascade';
import { inversionDOffice } from '../../engine/reverseToken';
import { rollStep } from '../jetMonte';
import { surfaceRow } from '../surfaceDesJets';
import { openSequence } from '../rollSeam';
import { makeBandFactory } from '../bandes';
import { stepPsych, stepSansPeur } from '../libellesDeJet';
import type { EntreeDuJournal } from '../../engine/journal';
import { recapDe } from '../recapLine';
import { tempsSuspendu } from '../../engine/suspension';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Un Test de Psychologie de combat DÛ (cumul `prevDR` = 0 sauf Peur étendue), allégé par Sans Peur
 *  (`sansPeurFace`) face à une source neuve ; `groupes`, ceux de sa source. */
type PsychDue = { kind: string; sourceId: string; cause?: Id<'action'>; groupes: readonly string[]; sourceName: PlayerText; indice: number; prevDR: number; cible?: CiblePsy; sansPeur: boolean };

/** Une source de Peur ou de Terreur en vue, neuve pour le porteur (`sourceDejaAffrontee` faux). */
export type SourceNeuve = { source: SourceEnVue; id: string; label: PlayerText; kind: string; indice: number };

/** Plus grand Avantage des Engagés de `c`, que lit Belliqueux. LDB 85 l.51 ; LDB 13 l.169-171 */
export function avantageDesEngages(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const adv = engagesDe(c, battle.combatants, cat).map((e) => elanDe(e));
  return adv.length ? Math.max(...adv) : undefined;
}

/** `c` ignore-t-il la Peur que le combattant `source` lui cause : immunisé à la Psychologie (`isPsychImmune`, Belliqueux
 *  compris) sans que la source la force (`forceLImmunite`), ou à la Peur de cette source (`psychImmuneToFrom`) ? LDB 85 l.179 ; LDB 21 l.33, l.41, l.75 ; CRB 067 l.69 */
export function immuniseALaPeurDe(battle: BattleState, c: Combatant, source: Combatant, cat: Catalogue): boolean {
  return (isPsychImmune(c, avantageDesEngages(battle, c, cat), cat) && !forceLImmunite(c, sourceCombattant(source), cat)) || psychImmuneToFrom(c, sourceCombattant(source), PSY.peur, cat);
}

/** Les Peurs auxquelles `c` est sujet, hors celles d'un combattant dont il ignore la Peur (`psychImmuneToFrom`). LDB 21 l.25, l.41 ;
 *  VDM 69 l.148 */
export function peursDe(battle: BattleState, c: Combatant, cat: Catalogue): PsychAffliction[] {
  return (c.psychState ?? []).filter((p) => {
    const source = inBattleId(battle, p.sourceId);
    return sousPeur(p) && !(source && psychImmuneToFrom(c, sourceCombattant(source), PSY.peur, cat));
  });
}

/** Les Peurs de `c` (`peursDe`) qui demandent un Test quand il s'approche de leur source ou qu'elle s'approche de lui
 *  (`calmeDApproche`) : aucune au cœur 5e. LDB 21 l.27 ; CRB 041 l.23-25 */
export const peursDApproche = (battle: BattleState, c: Combatant, cat: Catalogue): PsychAffliction[] =>
  (entreeDe('psychologies', PSY.peur, cat)?.calmeDApproche ? peursDe(battle, c, cat) : []);

/** Ce qu'une passe de Psychologie de combat lit de `c` : ses sources en vue (combattants en Ligne de Vue,
 *  étiquette de la scène) et ses sources neuves ; immunisé (Belliqueux compris), celles qui forcent son immunité (`forceLImmunite`), `null` sans
 *  elles. Pur de lecture. CRB 067 l.69 */
function lecturePsy(get: Get, c: Combatant): { battle: BattleState; sources: SourceEnVue[]; neuves: SourceNeuve[] } | null {
  const battle = get().battle;
  const scene = get().scene;
  if (!battle || !scene || !c.pos || isInanimate(c) || tempsSuspendu(c)) return null;
  const { campaignNarratif, catalogue: cat } = get();
  const immunise = isPsychImmune(c, avantageDesEngages(battle, c, cat), cat);
  const sources = sourcesPsyEnVue(battle, scene, voileDuLieu(get(), c), c, (v) => !isOutOfAction(v, cat), objetDuNarratif(campaignNarratif, cat), cat) // LDB 85 l.264-266
    .filter((source) => !immunise || forceLImmunite(c, source, cat));
  if (immunise && !sources.length) return null;
  const neuves = sources.flatMap((source): SourceNeuve[] => {
    const src = fearSourceFor(c, source, riderFearSize(battle, c, cat), cat); // AA 86 l.25
    const id = idDeSource(source);
    if (!src || sourceDejaAffrontee(c, id) || epargneParAlliance(c, source, src.kind, cat)) return [];
    return [{ source, id, label: libelleDeSource(source), ...src }];
  });
  return { battle, sources, neuves };
}

/** La source `s` est un combattant du camp de `c`, que le `genre` de Psychologie excepte (`saufAllies`). CRB 041 l.23, l.43 ; lecture A32 de #6165 */
export const epargneParAlliance = (c: Combatant, s: SourceEnVue, genre: string, cat: Catalogue): boolean =>
  s.genre === 'combattant' && campOf(s.c) === campOf(c) && !!entreeDe('psychologies', genre, cat)?.saufAllies;

/** Deux Tests dus d'un même Test : non ciblés, de même type, et de même source, ou de toute source sous
 *  `testUniqueAuPlusHaut`. LDB 21 l.25 ; CRB 041 l.23, l.43 ; M2 de #6901 */
function memeTest(a: Pick<PsychDue, 'kind' | 'sourceId' | 'cible'>, b: Pick<PsychDue, 'kind' | 'sourceId' | 'cible'>, cat: Catalogue): boolean {
  return !a.cible && !b.cible && a.kind === b.kind && (a.sourceId === b.sourceId || !!entreeDe('psychologies', a.kind, cat)?.testUniqueAuPlusHaut);
}

/** Les Tests dus d'un même Test (`memeTest`) réduits au seul de plus haut Indice, au cumul le plus avancé et face aux
 *  Groupes de toutes leurs sources ; les autres passent. LDB 21 l.25 ; CRB 041 l.23, l.43 */
function unTestAuPlusHaut(dues: PsychDue[], cat: Catalogue): PsychDue[] {
  return dues.flatMap((d) => {
    const memes = dues.filter((x) => memeTest(d, x, cat));
    const retenu = memes.reduce((a, b) => (b.indice > a.indice ? b : a));
    return retenu === d ? [{ ...d, prevDR: Math.max(...memes.map((x) => x.prevDR)), groupes: [...new Set(memes.flatMap((x) => x.groupes))] }] : [];
  });
}

/** Les autres entrées que vaut le Test `cp` de `c` (`memeTest`) : posées ou neuves, d'Indice égal ou inférieur, chacune
 *  avec sa cause. LDB 21 l.25 ; CRB 041 l.23, l.43 */
function autresSourcesDuTestUnique(get: Get, c: Combatant, cp: CombatPsychDecl): { sourceId: string; cause: Id<'action'> | undefined; sourceName: PlayerText; indice: number }[] {
  const cat = get().catalogue;
  if (cp.cible) return [];
  const l = lecturePsy(get, c);
  if (!l) return [];
  const posees = cp.kind === PSY.peur
    ? peursDe(l.battle, c, cat).flatMap((p) => {
      const indice = indiceDePeur(p);
      return indice !== undefined ? [{ sourceId: p.sourceId!, cause: p.cause, sourceName: nomDeLaSource(l, p.sourceId!, cat), indice }] : [];
    })
    : [];
  const neuves = l.neuves.filter((n) => n.kind === cp.kind).map((n) => ({ sourceId: n.id, cause: undefined, sourceName: n.label, indice: n.indice }));
  return [...posees, ...neuves].filter((x) => memeTest({ kind: cp.kind, sourceId: x.sourceId }, cp, cat) && (x.sourceId !== cp.sourceId || x.cause !== cp.cause) && x.indice <= cp.indice);
}

export function dueDeSource(c: Combatant, n: SourceNeuve, cat: Catalogue): PsychDue {
  return { kind: n.kind, sourceId: n.id, groupes: groupesDeSource(n.source, cat), sourceName: n.label, indice: n.indice, prevDR: 0, sansPeur: sansPeurFace(c, n.kind, n.source, cat) }; // LDB 10 l.1047
}

/** Le nom de la source `id` d'une Peur portée : parmi les sources de la passe, sinon au roster (combattant hors de
 *  vue, `nomDe`). */
function nomDeLaSource(l: { battle: BattleState; sources: readonly SourceEnVue[] }, id: string, cat: Catalogue): PlayerText {
  const s = l.sources.find((v) => idDeSource(v) === id);
  if (s) return libelleDeSource(s);
  return sourcePsyAuCombat(l.battle, id, cat).nom;
}

/** Les Groupes perçus des sources `ids` d'un même Test : chacune parmi les sources de la passe, sinon au roster (combattant
 *  hors de vue). GMB 23 l.23 */
export function groupesDesSources(l: { battle: BattleState; sources: readonly SourceEnVue[] }, ids: readonly string[], cat: Catalogue): readonly string[] {
  return [...new Set(ids.flatMap((id) => {
    const horsDeVue = inBattleId(l.battle, id);
    const s = l.sources.find((v) => idDeSource(v) === id) ?? (horsDeVue && sourceCombattant(horsDeVue));
    return s ? groupesDeSource(s, cat) : [];
  }))];
}

/** Re-tests des afflictions ciblées actives de `c` dus au `moment` du Round `round`, tant qu'un membre de
 *  leur Cible est en vue. LDB 21 l.19, l.39, l.48 */
function retestsCibles(c: Combatant, sources: readonly SourceEnVue[], round: number, moment: 'roundStart' | 'roundEnd', cat: Catalogue): PsychDue[] {
  return afflictionsDe(c, cat).flatMap((p): PsychDue[] => {
    const cible = p.cible;
    if (!p.active || !cible || !estCibleType(p.type, cat) || p.lastTestRound === round) return [];
    if ((entreeDe('psychologies', p.type, cat)?.retestAt ?? 'roundStart') !== moment) return [];
    const membre = sources.find((v) => vise(cible, v, 'percu', c, cat));
    if (!membre) return [];
    return [{ kind: p.type, sourceId: p.sourceId ?? '', groupes: groupesDesVises(cible, sources, c, cat), sourceName: libelleDeSource(membre), indice: 0, prevDR: 0, cible, sansPeur: false }];
  });
}

/** Tests de Psychologie dus à `c` au DÉBUT du Round `round`. Terreur : LDB 21 l.54-56 ; Peur neuve face à
 *  Sans Peur : LDB 10 l.1047, #3045 ; re-test : LDB 21 l.48 ; premier Test d'un Trait ciblé : LDB 21 l.9.
 *  Pur de lecture. */
export function collectRoundStartPsych(get: Get, c: Combatant, round: number): PsychDue[] {
  const l = lecturePsy(get, c);
  if (!l) return [];
  return [
    ...unTestAuPlusHaut(l.neuves.filter((n) => n.kind === PSY.terreur || sansPeurVs(c, n.source, get().catalogue)).map((n) => dueDeSource(c, n, get().catalogue)), get().catalogue),
    ...retestsCibles(c, l.sources, round, 'roundStart', get().catalogue),
    ...targetedTriggers(c, l.sources, get().catalogue).map((tt): PsychDue => ({ kind: tt.type, sourceId: tt.sourceId, groupes: groupesDesVises(tt.cible, l.sources, c, get().catalogue), sourceName: nomDeLaSource(l, tt.sourceId, get().catalogue), indice: 0, prevDR: 0, cible: tt.cible, sansPeur: false })),
  ];
}

/** Tests de Psychologie dus à `c` à la FIN du Round `round` : Test étendu de chaque Peur non surmontée pas
 *  encore testée ce Round (LDB 21 l.25), source apparue en cours de Round comprise (#3045) ; re-tests
 *  LDB 21 l.19, l.39. Pur de lecture. */
export function collectRoundEndPsych(get: Get, c: Combatant, round: number): PsychDue[] {
  const l = lecturePsy(get, c);
  if (!l) return [];
  return [
    ...unTestAuPlusHaut([
      ...l.neuves.filter((n) => n.kind === PSY.peur).map((n) => dueDeSource(c, n, get().catalogue)),
      ...peursDe(l.battle, c, get().catalogue).flatMap((p): PsychDue[] => {
        const indice = indiceDePeur(p);
        return indice !== undefined && p.lastTestRound !== round ? [{
          kind: PSY.peur, sourceId: p.sourceId!, ...(p.cause !== undefined ? { cause: p.cause } : {}), groupes: groupesDesSources(l, [p.sourceId!], get().catalogue), sourceName: nomDeLaSource(l, p.sourceId!, get().catalogue), indice, prevDR: p.calmeDR ?? 0, sansPeur: false,
        }] : [];
      }),
    ], get().catalogue),
    ...retestsCibles(c, l.sources, round, 'roundEnd', get().catalogue),
  ];
}

/** Pose sans Test les Peurs neuves de `c` (Sans Peur excepté, testé par `collectRoundStartPsych`), chacune nommant
 *  sa source, et rend ce que leurs poses ont fait. LDB 21 l.25 ; #3045 */
function enregistrerLesPeursNeuves(get: Get, c: Combatant): EntreeDuJournal[] {
  const neuves = (lecturePsy(get, c)?.neuves ?? []).filter((n) => n.kind === PSY.peur && !sansPeurVs(c, n.source, get().catalogue));
  return neuves.length ? poserLesPeurs(get, c, neuves) : [];
}

/** Pose sans Test sur `c` les Peurs `neuves`, chacune nommant sa source, et rend ce que leurs poses ont fait. LDB 21 l.25 */
export function poserLesPeurs(get: Get, c: Combatant, neuves: readonly SourceNeuve[]): EntreeDuJournal[] {
  return neuves.flatMap((n) => applyOps(c, [opPsy.pose(PSY.peur, { indice: n.indice, sourceId: n.id, calmeDR: 0 })], { idNeuf: get().forgerUnId, auteurId: null, source: { kind: 'psychologie', id: PSY.peur }, label: n.label, catalogue: get().catalogue }));
}

/** Verse les lignes de Psychologie `psy` (`psychology.json`) de `c` au journal de combat, à défaut de combat au journal. */
export function journaliserPsy(get: Get, set: SetFn, c: Combatant, psy: string, lines: EntreeDuJournal[]): void {
  if (!lines.length) return;
  const b = touchActors(get()).battle;
  if (!b) { get().ecrireAuJournal(lines); return; }
  set({ battle: { ...b, log: prolonger(get(), b.log, evLines(lines, 'peur', c.id, undefined, { kind: 'psychologie', id: psy })) } });
}

/** DÉCLARATION COMMUNE d'une bande de Psychologie de combat — telle qu'elle vit sur l'ÉTAPE. */
type CombatPsychDecl = NonNullable<CascadeStep['psychologieDeCombat']>;

/** Ce qui DIVERGE d'un héros à l'autre DANS une bande (charge utile de RANGÉE, socle L0) : le DR déjà
 *  cumulé du Test étendu et l'allègement « Sans Peur ». */
interface CombatPsychRowMeta { prevDR: number; sansPeur: boolean }

/** Charge utile d'une RANGÉE, avec ses défauts neutres (aucun cumul, aucun allègement). */
export function psychRowMeta(part: BatchParticipant): CombatPsychRowMeta {
  return { prevDR: part.extendedDrDone ?? 0, sansPeur: !!part.meta?.sansPeur };
}

/** Un Test de Psychologie de combat DÛ par un héros, avant regroupement : la déclaration de règle qui
 *  l'appelle (clé de bande), sa RANGÉE, et la présentation qui en découle (commune à toute la bande). */
interface CombatPsychDue { decl: CombatPsychDecl; row: BatchParticipant; icon: IconId; label: PlayerText }

/** Le Test de Psychologie de combat `t` dû à `c` au Round `round`, sous forme de RANGÉE + déclaration de
 *  règle. */
function psychDueFor(get: Get, c: Combatant, t: PsychDue, round: number): CombatPsychDue {
  const isCible = estCibleType(t.kind, get().catalogue);
  const cl = isCible ? cibleLabel(t.kind, get().catalogue) : null;
  const { sansPeur } = t;
  const { skill, difficulty } = psychTest(t.kind, sansPeur, get().catalogue);
  const skillLabel = refLabel('skills', skill, undefined, get().catalogue);
  // LDB 21 l.25 ; LDB 12 l.174
  const extended = psychResolution(t.kind, get().catalogue).mode === 'etendu';
  const ligne = { actor: c, test: { skill, contexte: 'psych' as const, psych: t.kind, psychGroups: t.groupes }, combat: { kind: 'test' as const }, difficulty }; // LDB 21 l.9
  return {
    decl: { kind: t.kind, sourceId: t.sourceId, ...(t.cause !== undefined ? { cause: t.cause } : {}), sourceName: t.sourceName, indice: t.indice, cible: t.cible, round },
    row: {
      id: c.id, interactive: true, result: null,
      // Le Test allégé se lit SUR LA RANGÉE qui en profite (sa Difficulté, son libellé de ligne) : deux
      // héros face à la MÊME source ne partagent pas forcément le Talent.
      label: sansPeur ? stepSansPeur(skillLabel, get().catalogue) : skillLabel,
      teste: { skill: structuredClone(skill) }, difficulty, // #2097
      // Ligne montée par le monteur CANONIQUE (#1153), canal `combat` NON-attaque : base nue, pénalité d'États nommée et
      // comptée une fois dans la cible (LDB 16 l.13), bonus des Tests de Psychologie (LDB 09 l.126). La valeur du Chef de
      // guerre qui a commandé `c` y est fondue. CRB 021 l.720
      ...rollStep({ ...ligne, ...valeurDuChefDeGuerre(get().scene, get().battle?.combatants ?? [], ligne, t.kind, get().catalogue) }, get().catalogue),
      ...(extended ? { extendedDrTarget: t.indice, extendedDrDone: t.prevDR } : {}),
      ...(sansPeur ? { meta: { sansPeur: true } } : {}),
    },
    icon: cl?.icon ?? (t.kind === PSY.terreur ? 'creature/hurlement' : 'drapeau/peur'),
    label: cl ? libelleDePsy(t.kind, t.cible, nomDIndividu(get()), get().catalogue) : stepPsych(t.kind, t.indice),
  };
}

/**
 * BANDES de Psychologie de combat (#1117 L2) — la CLÉ d'une bande EST l'entrée de règle mise en jeu :
 * type psy + source + cible + Indice font UNE fenêtre, dont la DÉCLARATION vit sur l'ÉTAPE et dont les
 * héros appelés sont les RANGÉES (jets INDÉPENDANTS, `aggregate:'none'`). L'ordre des bandes est celui
 * de leur première rencontre en parcourant les combattants.
 *
 * DÉCLARATION au socle (`makeBandFactory`, #1262 V2) : Map keyée, dédoublement de clé, place réservée
 * et mint. La POSSESSION est celle du socle (`bandStep`) : plusieurs porteurs → `groupOwner`, un seul
 * → SON `actorId`. Les rangées sont déjà montées (`psychDueFor`) et leurs porteurs déjà SURFACÉS par
 * les collecteurs — c'est la seule chose que la bande ajoute.
 */
export const combatPsychBands = (cat: Catalogue) => makeBandFactory<CombatPsychDue>({
  cle: ({ decl: d }) => `${d.sourceId}|${d.cause ?? ''}|${identiteDeCiblage(d.kind, d.cible)}|${d.indice}`,
  rangee: (due) => due.row,
  situation: ({ decl: d, icon, label }, { index }) => ({
    id: `psych-${d.kind}-${index}`, kind: 'psychologieDeCombat', icon, label,
    psychologieDeCombat: d,
    contexte: 'psych', // ADE II 34 l.11 ; LDB 21 l.9
    // L'enjeu descend à l'AFFLICTION affrontée : ses conséquences lui sont propres (`psychResolution`
    // lit `failCondition`/`failAmount`/`becomes` de SON entrée), donc son texte vit sur SON entrée.
    stake: combatStakeRef('combat-psychologie', { entryId: d.kind, values: { indice: d.indice } }, cat),
    // Les DEUX issues, dérivées des ops que l'applier appliquera (`psychBranchOps`) : la surface
    // les rend en chips codex-liées avant le jet, et le verdict est le MÊME bloc filtré (#1117).
    meta: { onSuccess: psychBranchFlow(d, true, cat), onFail: psychBranchFlow(d, false, cat) },
  }),
});

/** Une cascade de Round est-elle interdite (modale/cascade bloquante déjà ouverte) ? */
function roundCascadeBlocked(get: Get): boolean {
  const battle = get().battle;
  return !battle || !!battle.over || !!get().pendingCascade || !!get().pendingFateSave;
}

/** Une passe de Psychologie de combat du Round `round` : chaque Test dû à un combattant debout devient sa
 *  RANGÉE ; surfacée, elle rejoint les bandes rendues, sinon elle est jetée et résolue sur-le-champ, au même
 *  moment (`surfaceRow`, patron `deferInteractiveTest`). LDB 21 l.9, l.25 */
export function passeDePsy(get: Get, set: SetFn, collect: (get: Get, c: Combatant, round: number) => PsychDue[], round: number): CombatPsychDue[] {
  const surfacees: CombatPsychDue[] = [];
  for (const c of get().battle!.combatants) {
    if (isOutOfAction(c, get().catalogue)) continue;
    for (const t of collect(get, c, round)) {
      const due = psychDueFor(get, c, t, round);
      const reussi = reussirLePremierTest(get, c, due.decl, round);
      if (reussi) { journaliserPsy(get, set, c, t.kind, reussi); continue; }
      const row = surfaceRow(get, c.id, due.row);
      if (row.interactive) surfacees.push({ ...due, row });
      else resoudreEnLigne(get, set, c, due.decl, row);
    }
  }
  return surfacees;
}

/** Résout sur-le-champ la rangée jetée d'un porteur qu'aucune fenêtre ne montre, par la résolution des bandes :
 *  la voie Talent de l'inversion (À sang-froid compris) s'y prend d'office, celle qu'une rangée pilotée
 *  offre au clic ; le journal, seule surface du jet, en reçoit la trace avant la conséquence. LDB 85 l.13 ; #3045 */
function resoudreEnLigne(get: Get, set: SetFn, c: Combatant, decl: CombatPsychDecl, row: BatchParticipant): void {
  const jet = garanti(row.result, c.id, 'rangée de Psychologie jetée');
  const inv = estJete(jet)
    ? inversionDOffice(c, { skill: row.teste.skill, contexte: 'psych' }, jet.roll, cibleBrute(jet),
      (tr) => drDuJetDeCascade(row, hydrateTR({ ...cibleMesuree(jet), roll: tr.roll, sl: tr.sl, success: tr.success, base: row.base }, get().catalogue), undefined, get().catalogue), get().catalogue)
    : null;
  const r = inv && estJete(jet) ? { ...jet, ...inv } : jet;
  if (inv?.success) marquerLeChefDeGuerre(get, set, c.id, row.teste);
  const trace = traceDeLaRangee(get(), { ...row, result: r }, undefined, undefined, get().catalogue);
  journaliserPsy(get, set, c, decl.kind, [...(trace ? [trace] : []), ...recapDe(resolveCombatPsychRow(get, set, c, decl, psychRowMeta(row), r, false)).map((l) => l.entree)]);
}

/** Passe de Psychologie de DÉBUT de Round (LDB 21 l.9, l.25) : les Peurs neuves s'enregistrent, puis les
 *  Tests dus se jouent, une bande par entrée de règle pour les rangées surfacées. Appelée APRÈS
 *  `lancerLeRound` (acteur posé) ; la cascade suspend l'IA jusqu'à résolution. */
export function openRoundStartPsych(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  // « tant que vous défendez les êtres aimés » (LDB 21 l.75) : le Round est l'un des DEUX seuls
  // détenteurs du roster — il rafraîchit ici le verdict de présence porté par `active`, que les
  // résolutions d'attaque (sans roster) liront ensuite.
  if (refreshAllDefendedPsych(battle.combatants, get().catalogue)) set(touchActors(get()));
  for (const c of battle.combatants) if (!isOutOfAction(c, get().catalogue)) journaliserPsy(get, set, c, PSY.peur, enregistrerLesPeursNeuves(get, c));
  const dues = passeDePsy(get, set, collectRoundStartPsych, battle.round);
  if (!dues.length || roundCascadeBlocked(get)) return; // Maladresse = étape de pendingCascade (déjà couverte)
  openSequence(get, set, { title: t('fenetre.sangFroid'), icon: 'ressource/determination', purpose: 'combat', steps: combatPsychBands(get().catalogue)(dues) });
}

/**
 * Conséquence d'un Test de Calme de COMBAT POUR UNE RANGÉE : pose/met à jour le `psychState` du héros par la
 * branche réalisée (`appliquerLaBrancheDePsychologie`) et rend ce qu'elle a fait, et l'entrée `etendu` de la Peur qui
 * tient. La résolution kind-agnostique (`rollTest(Calme)`) est faite par `FLOWS.cascadeEnBande` ; ici on interprète le
 * résultat avec la déclaration COMMUNE de la bande (`cp`) et ce qui est PROPRE au héros (`rm` : DR déjà cumulé, Sans Peur).
 * LDB 21 l.25 ; CRB 076 l.113
 * SOURCE UNIQUE de la résolution par héros — l'applier de bande l'appelle pour CHACUNE de ses rangées.
 */
export function resolveCombatPsychRow(get: Get, set: SetFn, hero: Combatant, cp: CombatPsychDecl, rm: CombatPsychRowMeta, r: JetPose | EchecSansJet, immune: boolean): Applique {
  const battle = get().battle;
  // LDB 17 l.59
  if (immune) return [];
  const res = psychResolution(cp.kind, get().catalogue);
  // LDB 21 l.25 ; LDB 10 l.1047
  const pas = res.mode === 'terreur' || estCibleType(cp.kind, get().catalogue) ? undefined : pasDePeur(rm.prevDR, { ...r, isDouble: r.roll != null && isDoubleRoll(r.roll) }, cp.indice, rm.sansPeur, get().catalogue);
  // CONSÉQUENCES de la branche réalisée, en ops dérivées de `psychology.json` — les MÊMES que la
  // surface annonce (`meta.onSuccess`/`onFail`). Le DR du jet est versé au contexte : la quantité
  // d'État de l'échec (`valueParDR{enCasDEchec}`) s'y résout. LDB 21 l.54-56
  const issue = { success: r.success, calmeDR: pas?.calmeDR, surmontee: pas?.surmontee, sansPeur: rm.sansPeur, round: cp.round };
  // CRB 041 l.23, l.43 ; M2 de #6901
  const autres = autresSourcesDuTestUnique(get, hero, cp);
  const duJet = issueDeTest(r, { requis: 0 }, get().catalogue);
  const applique = appliquerLaBrancheDePsychologie(get, hero, cp, issue, duJet, cp.sourceName);
  const valentPourLesAutres = autres.flatMap((a) => appliquerLaBrancheDePsychologie(get, hero, { ...cp, ...a }, { ...issue, autreSource: true }, duJet, a.sourceName));
  const phobie = res.mode === 'terreur' ? subirLaTerreur(get, set, hero, applique, inBattleId(battle, cp.sourceId)) : null;
  const progres: EntreeDuJournal[] = [];
  if (pas && !pas.surmontee) {
    const commun = { sorte: 'etendu', test: 'peur', porteur: nomDe(hero), objet: cp.sourceName, cumul: pas.calmeDR, cible: cp.indice } as const;
    progres.push(pas.echoue ? { ...commun, echoue: true } : commun);
  }
  return [...applique, ...valentPourLesAutres, ...progres, ...(phobie ? [phobie] : [])];
}
