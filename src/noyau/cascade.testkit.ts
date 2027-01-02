/**
 * Kit de TEST pour `cascade.ts` — `spyApplier` mutualise le motif dupliqué des suites de cascade : un
 * applier de fixture (posé par `avecLesTables`) qui PUSH une entrée dérivée de l'étape validée dans un
 * tableau `applied` puis renvoie une conséquence (`applique`/`insert`/…) optionnelle. N'importer que depuis l'outillage de test,
 * suite ou kit au sens d'`estSuiteVitest`/`estKitDeTest` (`scripts/guards/lib/fichierVitest.mjs`) —
 * module de test, pas de périmètre runtime.
 */
import { t } from '../i18n';
import { applierDe, type CascadeApplier } from './cascade';
import { deStepResolved, roulerDeEtape } from './jetDeLEtape';
import { rollTableStep, roulerLeDeNu, tableStepResolved } from './tableDEtape';
import { stepInteraction } from './interactionDEtape';
import type { Get, Set } from './flowTypes';
import type { RNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { lectureDuTotal } from './jetsEnVue';
import type { Jeu } from './etat';
import type { BatchParticipant, CascadeStep, PendingCascade } from './pendings/cascade';
import { modificateurDeDifficulte, type Difficulty } from '../engine/types';
import type { ModLine } from '../engine/combat';
import { refDeRegle } from '../engine/reglesChiffrees';
import { lignesDe } from '../engine/modLine.testkit';
import type { TestDesigne } from '../engine/skills';
import type { IdDeCombattant } from './designations';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { lesDesA } from './battleRng.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { GENRES_D_ETAPE } from './combat/initiativeDeCombat';
import { garanti } from '../lib/garanti';
import { etapeDAttaqueCourante } from './etapeDAttaque';
import { withActingSeat } from './netOwnership';
import { siegeDe } from './sieges';
import { candidatsDeLEtape } from './jetDeGroupe';

/** Joue l'étape de Maladresse courante : son dé, tiré ou posé à `die`, puis sa validation. LDB 14 l.21-30 */
export function jouerLaMaladresse(get: () => Jeu, die?: number): void {
  const p = get().pendingCascade;
  const st = p?.participants[p.cursor];
  if (st?.kind !== 'jetDeMaladresse') throw new Error(`l’étape courante « ${st?.kind} » n’est pas une Maladresse`);
  if (die !== undefined) get().jetImposerLeResultat('cascadeTirage', die, st.id);
  else if (!st.table?.result) get().jetLancer('cascadeTirage', st.id);
  get().jetValider('cascade');
}

/** Retient les participants du Test de l'étape courante (réglage `participants`). LDB 12 l.193-198 */
export function retenirLesParticipants(get: () => Jeu, ids: readonly IdDeCombattant[]): void {
  const p = get().pendingCascade;
  const cur = p?.participants[p.cursor];
  if (!cur) throw new Error('retenirLesParticipants : aucune étape courante');
  get().jetRegler('cascade', 'participants', ids, cur.id);
}

/** Qui jette à l'étape `e` : ses rangées, sinon son acteur. */
export const jeteursDe = (e: CascadeStep): (string | undefined)[] => e.participants?.map((r) => r.id) ?? [e.actorId];

/** Qui jette le Test de l'étape courante (`retenu`), et qui le groupe peut désigner à sa place (`candidats`). LDB 12 l.189 */
export function jeteursAuChoix(get: () => Jeu): { retenu: string | undefined; candidats: string[] } {
  const p = get().pendingCascade;
  const cur = p?.participants[p.cursor];
  return { retenu: cur?.actorId, candidats: (candidatsDeLEtape(cur) ?? []).map((c) => c.id).sort() };
}

/** Ce que teste une étape ou une rangée de fixture qui ne juge que le dé contre sa cible (calque de `JET_DE_TEST`). */
export const TESTE_DE_TEST: TestDesigne = { characteristic: 'capacite-de-combat' };

/** UNE séquence de test, seule fabrique des fixtures de `PendingCascade` : son compteur d'identité
 *  (`seq`, #1508) vaut le nombre d'étapes poussées, comme pour une séquence ouverte par le code. */
export function cascadeDeTest(
  participants: CascadeStep[],
  champs: Partial<Omit<PendingCascade, 'participants' | 'seq'>> = {},
): PendingCascade {
  return { title: t('jet.test'), purpose: 'test', cursor: 0, ...champs, participants, seq: participants.length };
}

/** Ce qu'il faut porter pour être JUGEABLE par `inexplique` — les quatre grandeurs d'une ligne de jet,
 *  toutes optionnelles. STRUCTUREL, jamais un type de porteur : `CascadeStep`, `BatchParticipant`,
 *  `RollBreakdown`/`PendingRoll` et les `Pending*` du combat les portent chacun à leur façon. */
export interface LigneJugeable { base?: number; mods?: ModLine[]; target?: number; difficulty?: Difficulty; difficultyCombined?: number; clamped?: number }

/**
 * CLIQUET « zéro chip anonyme » (#1117/#1153) : la part de l'écart base→cible qu'une étape n'explique
 * PAS. Tout ce que la ligne SAIT dire s'en retire — la Difficulté (texte de la ligne), ses
 * modificateurs NOMMÉS (`mods` : Soutien, États, passifs, malus RAW) et l'écrêtage MESURÉ (`clamped`,
 * rendu « plafond 99 »). Reste ≠ 0 ⇒ le réconciliateur de `RollLine` avouera une chip « autres » : un
 * fait que personne ne nomme. À asserter `toBe(0)` sur toute étape-jet produite par un flux.
 */
export function inexplique(st: LigneJugeable): number {
  return (st.target ?? 0) - (st.base ?? 0)
    - (st.difficultyCombined ?? (st.difficulty ? modificateurDeDifficulte(st.difficulty, '4e') : 0))
    - (st.mods ?? []).reduce((sum, m) => sum + m.value, 0)
    - (st.clamped ?? 0);
}

/** Rangées d'un Test d'équipage qui ne jouent PAS leur Test individuel à la Difficulté `d`, cible expliquée
 *  (`inexplique`) ; une étape sans rangée en rend une fictive. `[]` attendu. MDG 72 l.9 */
export function membresHorsDifficulte(st: { participants?: readonly BatchParticipant[] }, d: Difficulty): string[] {
  const rangees = st.participants ?? [];
  if (!rangees.length) return ['(aucune rangée)'];
  return rangees.filter((p) => p.difficulty !== d || inexplique(p) !== 0).map((p) => p.id);
}

/** LIGNE DE JET d'une étape : la RANGÉE du porteur quand l'étape est une BANDE (#1117 L3 — les jets
 *  de nuit vivent sur les rangées), l'étape elle-même sinon. `heroId` absent ⇒ la 1ʳᵉ rangée. Rendu
 *  STRUCTUREL (`LigneJugeable` + le libellé de Compétence), pour que les cliquets de ligne
 *  (`inexplique`, `soutienDe`) jugent la même chose des deux formes. */
export function jetDe(st: CascadeStep, heroId?: string): LigneJugeable & { label?: string } {
  const rows = st.participants;
  if (!rows?.length) return { ...st, label: st.rollLabel };
  return (heroId ? rows.find((r) => r.id === heroId) : rows[0]) ?? rows[0];
}

/** Le Soutien (LDB 12) porté par une ligne, tel qu'il s'AFFICHE : la ou les lignes de mod identifiées
 *  par leur RÈGLE (`soutienMod` — `ref`), jamais par leur libellé. `0` si la ligne n'en porte pas. */
export function soutienDe(st: LigneJugeable): number {
  return lignesDe(st.mods, refDeRegle('soutien')).reduce((sum, m) => sum + m.value, 0);
}

/** Dé NATUREL que le banc POSE sur une rangée de Test (étape mono, ou `rangee` d'une bande), sur la TABLE
 *  ou sur le DÉ NU d'une étape (#1508) — par l'option « Dés fixés » (`jetImposerLeResultat('cascade')` /
 *  `jetImposerLeResultat('cascadeEnBande')` / `jetImposerLeResultat('cascadeTirage')`), le geste d'un
 *  joueur. `undefined` = le dé est lancé ; `null` = le banc REFUSE de lancer le dé de TABLE ou de DÉ NU,
 *  qui ne tombe alors que si le socle le résout lui-même (sur une rangée de Test, `null` vaut `undefined`).
 *  L'étape suffit à dire quel dé : `jetteLeDe` LÈVE sur une étape qui porte à la fois `table` et `de`, si
 *  bien qu'aucune étape à deux porteurs ne se joue en taisant l'un d'eux. */
export type PoseDe = (etape: CascadeStep, rangee?: BatchParticipant) => number | null | undefined;

/** POSE `valeur` sur tout dé de TABLE ou dé NU non tombé ; un dé résolu d'office reste le sien. */
export const poseSurDeNonTombe = (valeur: number): PoseDe => (etape) =>
  ((etape.table && !etape.table.result) || (etape.de && !etape.de.result) ? valeur : undefined);

/** Le dé de la première rangée SANS EFFET (ni op ni conséquence) de la table d'effets `tableId`, lue dans la donnée ;
 *  `undefined` : chaque rangée a le sien. */
const rangeeSansEffet = (tableId: string): number | undefined =>
  findEffectTableById(tableId, catalogueDuProcessus()).entries.find((e) => e.ops.length === 0 && !('consequence' in e && e.consequence))?.min;

/** `rangeeSansEffet` d'une table qui en a une ; lève sinon. */
export function jetSansEffet(tableId: string): number {
  const n = rangeeSansEffet(tableId);
  if (n === undefined) throw new Error(`${tableId} : aucune rangée sans effet`);
  return n;
}

/** Pose, sur chaque dé de table non tombé dont les rangées déclarent leurs effets (une table d'effets du catalogue), la
 *  rangée sans effet de sa table (`rangeeSansEffet`) ; le dé d'une autre table, ou d'une table dont chaque rangée a son
 *  effet, est lancé. */
export const poseSansEffet: PoseDe = (e) =>
  (e.table && !e.table.result && entreeDe('effectTables', e.table.tableId, catalogueDuProcessus()) ? rangeeSansEffet(e.table.tableId) : undefined);

/** Clé que le banc TRANCHE sur une étape de choix, ou voie qu'il RETIENT sur une étape qui en offre (`voies`), avant son dé —
 *  le geste d'un joueur. `undefined` = le défaut authoré (`defaultChoice`, sinon la première option), la voie présélectionnée. */
export type ChoisitCle = (etape: CascadeStep) => string | undefined;

/** Retient, à chaque étape à voies, celle dont la clé contient `voie`. */
export const parLaVoie = (voie: string | undefined): ChoisitCle => (etape) =>
  (voie === undefined ? undefined : Object.keys(etape.voies ?? {}).find((cle) => cle.includes(voie)));

/** Le dé d'une TABLE ou d'un DÉ NU, jumeaux (#1508) : POSÉ si le banc le fixe (« Dés fixés » — le dé posé
 *  remplace aussi un dé résolu d'office), LAISSÉ si le banc le refuse, LANCÉ sinon s'il n'est pas tombé. */
function jetteLeDe(get: () => Jeu, cur: CascadeStep, poser?: PoseDe): void {
  if (cur.table && cur.de) throw new Error(`étape « ${cur.id} » : elle porte à la fois une \`table\` et un \`de\` — le kit ne sait quel dé jouer`);
  const de = cur.table ?? cur.de;
  if (!de) return;
  const n = poser?.(cur);
  if (n === null) return;
  if (n !== undefined) get().jetImposerLeResultat('cascadeTirage', n, cur.id);
  else if (!de.result) get().jetLancer('cascadeTirage', cur.id);
}

/** Chaque siège qui tient une rangée de la bande `etape` la valide à son tour : il renonce à ce qu'il pouvait y payer. #1055 */
function renoncerAuxAutresSieges(get: () => Jeu, etape: CascadeStep): void {
  const sieges = new Set(etape.participants!.map((r) => siegeDe(get(), r.id)));
  for (const siege of sieges) {
    const p = get().pendingCascade;
    if (p?.participants[p.cursor]?.id === etape.id) withActingSeat(siege, () => get().jetValider('cascade'));
  }
}

/**
 * JOUE UNE ÉTAPE de la cascade active, comme un joueur : sa voie RETENUE par `choisir` s'il la nomme, elle est LANCÉE (bande → chaque rangée non
 * roulée ; table ou dé nu → son dé ; jet → son dé — chacun POSÉ par `poser` s'il le fixe), TRANCHÉE
 * (choix → `choisir`, sinon son défaut authoré), puis VALIDÉE ; le jet d'un flux (incantation, Test de scène) se tire et
 * s'applique par ses verbes (`jetLancer(jet)`, `jetValider(jet)`). `auDeTombe` lit la fenêtre entre les dés et
 * la validation. Rend le `kind` de l'étape jouée (`undefined` si aucune cascade active).
 *
 * Pilote CANONIQUE de la cascade en test (#1426) : une copie par fichier dérive, et c'est ainsi qu'un
 * flux refondu se voit reproché SA refonte par un pilote périmé. Garde : `src/noyau/pilote-cascade.test.ts`.
 *
 * Une table que le socle a résolue lui-même (cadence déférée à un automate, `cascade.poserLeCurseur`)
 * se présente ici en `'affichage'` : rien à lancer, on valide — le kit n'a AUCUNE branche pour la
 * politique du socle, il joue ce que la fenêtre offre.
 */
export function avanceEtapeCascade(get: () => Jeu, poser?: PoseDe, choisir?: ChoisitCle, auDeTombe?: () => void): string | undefined {
  const enCours = (): CascadeStep | undefined => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
  if (!get().pendingCascade) return undefined;
  const offerte = enCours();
  const voie = offerte?.voies && !offerte.result ? choisir?.(offerte) : undefined;
  if (voie !== undefined) get().jetRegler('cascade', 'voie', voie, offerte!.id);
  const cur = enCours();
  if (cur) {
    if ((cur.meta?.coup && !cur.meta.coup.result) || (cur.meta?.incantation && !cur.meta.incantation.result)) get().jetLancer('cascade', cur.id);
    // ORDRE de `stepInteraction` (chaîne de PRIORITÉ), jamais un `else if` : une étape porte une table
    // ET un choix (la sévérité d'un Critique se tire DANS la fenêtre de Déviation) — le dé se lance
    // d'abord, le choix se tranche ensuite, sur la MÊME étape. En exclusif, le choix resterait non
    // tranché et la validation drainerait à vide.
    if (cur.target != null && !cur.result) {
      get().jetLancer('cascade', cur.id);
      const n = poser?.(cur);
      if (n != null) get().jetImposerLeResultat('cascade', n, cur.id);
    }
    if (cur.participants) {
      for (const part of cur.participants) {
        if (part.result) continue;
        get().jetLancer('cascadeEnBande', part.id);
        const n = poser?.(cur, part);
        if (n != null) get().jetImposerLeResultat('cascadeEnBande', n, part.id);
      }
    }
    jetteLeDe(get, cur, poser);
    const apres = enCours();
    if (apres?.options && apres.chosen == null) get().jetRegler('cascade', 'choix', choisir?.(apres) ?? apres.defaultChoice ?? apres.options[0].key, apres.id);
  }
  auDeTombe?.();
  if (cur) {
    get().jetValider('cascade');
    if (cur.participants && enCours()?.id === cur.id) renoncerAuxAutresSieges(get, cur);
  } else get().fenetreFermer('cascade');
  return cur?.kind;
}

/** Renonce à l'étape au curseur, si elle s'annule et que son rang (le nombre qui finit son id) passe `rounds` ; rend s'il y a
 *  renoncé. */
export function renonceApres(get: () => Jeu, rounds: number): boolean {
  const p = get().pendingCascade;
  const cur = p?.participants[p.cursor];
  if (!cur?.annulable || !(Number(/-(\d+)$/.exec(cur.id)?.[1]) > rounds)) return false;
  get().jetAnnuler('cascade');
  return true;
}

/** Fait naître les PNJ de la scène à la face de leur graine, dés fixés ou non ; sans naissance ouverte, rien. #7589 */
export function naitreDOffice(get: () => Jeu): void {
  while (get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind === 'naissance') avanceEtapeCascade(get);
}

/** Applique `step` puis, dans l'ordre, chaque étape de MONDE que ses appliers insèrent, ses dés lus sur `rng` (derrière
 *  les étapes `avant` du jour) ; rend les étapes résolues, ce que leurs applications ont dit, et les étapes insérées
 *  qui attendent un joueur. */
export function appliquerEnChaine(get: Get, set: Set, step: CascadeStep, rng: RNG, { hero, avant = [] }: { hero?: Combatant; avant?: CascadeStep[] } = {}): { etapes: CascadeStep[]; applique: EntreeDuJournal[]; ouvertes: CascadeStep[] } {
  const file = [step];
  const etapes: CascadeStep[] = [];
  const ouvertes: CascadeStep[] = [];
  const applique: EntreeDuJournal[] = [];
  for (let cur = file.shift(); cur; cur = file.shift()) {
    if (cur !== step && !cur.worldOwner && !cur.table && !cur.de) { ouvertes.push(cur); continue; }
    const etape = cur.table ? tableStepResolved(cur, cur.table, rollTableStep(cur.table, rng, { get }), get)
      : cur.de ? deStepResolved(cur, cur.de, roulerLeDeNu(cur.de, rng))
        : cur.target != null && !cur.result ? { ...cur, result: roulerDeEtape(cur as Parameters<typeof roulerDeEtape>[0], rng) } : cur;
    etapes.push(etape);
    const sortie = applierDe(etape.kind!)!(get, set, etape, hero, { steps: [...avant, etape], index: avant.length });
    applique.push(...(sortie?.applique ?? []));
    file.unshift(...(sortie?.insert ?? []));
  }
  return { etapes, applique, ouvertes };
}

/** DRAINE la cascade active jusqu'à sa clôture (ou `max` étapes — garde d'emballement), en jouant
 *  chaque étape par `avanceEtapeCascade` (`auDeTombe` compris). Rend les étapes jouées, telles que la fenêtre les OFFRAIT, dans
 *  l'ordre. */
export function draineEtapes(get: () => Jeu, max = 200, poser?: PoseDe, choisir?: ChoisitCle, auDeTombe?: () => void): CascadeStep[] {
  const etapes: CascadeStep[] = [];
  for (let i = 0; i < max && get().pendingCascade; i++) {
    const p = get().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur) etapes.push(cur);
    avanceEtapeCascade(get, poser, choisir, auDeTombe);
  }
  return etapes;
}

/** Joue les dés d'Initiative et le départage des égalités qui ouvrent un combat, et laisse au curseur l'étape qui les suit. */
export function jouerLInitiative(get: () => Jeu): void {
  const genres: ReadonlySet<string> = new Set(GENRES_D_ETAPE);
  for (let p = get().pendingCascade; genres.has(p?.participants[p.cursor]?.kind ?? ''); p = get().pendingCascade) avanceEtapeCascade(get);
}

/** La plus haute face de tout dé nu non tombé. */
export const poseLeMaximum: PoseDe = ({ de }) => (de && !de.result ? de.spec.n * de.spec.sides : undefined);

/** Fait tomber les dés nus au curseur (`poser`, lancés par défaut) jusqu'à la première étape qui n'en est pas un. */
export function tomberLesDes(get: () => Jeu, poser?: PoseDe): void {
  for (let i = 0; i < 200; i++) {
    const p = get().pendingCascade;
    if (!p?.participants[p.cursor]?.de) return;
    avanceEtapeCascade(get, poser);
  }
}

/** Joue la cascade ouverte jusqu'au bout, le d100 de chaque risque de contagion posé à `de` ; rend les héros exposés à
 *  `maladie`, dans l'ordre des Tests de Contraction ouverts. */
export function exposesAuRisque(get: () => Jeu, maladie: string, de: number): string[] {
  return draineEtapes(get, 200, (e) => (e.kind === 'risque-de-contagion' ? de : undefined))
    .filter((e) => e.kind === 'contagion' && e.meta?.diseaseName === maladie)
    .flatMap((e) => e.participants?.map((r) => r.id) ?? []);
}

/** Les expositions que la cascade ouverte tient encore à un d100 : qui, quelle maladie. */
export const risquesDeContagion = (get: () => Jeu): [string, string][] => (get().pendingCascade?.participants ?? [])
  .flatMap((e) => (e.kind === 'risque-de-contagion' ? [[e.meta!.expositionDue!.porteurId, e.meta!.expositionDue!.diseaseName] as [string, string]] : []));

const LOCALISATIONS: ReadonlySet<string> = new Set(['localisationDuCoup', 'localisationDuCritiqueSansTouche']);

/** Joue chaque tirage de nouvelle Localisation que la cascade présente, son dé posé à `de` ou lancé. LDB 18 l.53 */
export function tirerLesLocalisations(get: () => Jeu, de?: number): void {
  for (let p = get().pendingCascade; p && LOCALISATIONS.has(p.participants[p.cursor]?.kind ?? ''); p = get().pendingCascade) {
    avanceEtapeCascade(get, () => de);
  }
}

/** Joue la frappe que la fenêtre d'attaque tient, ses d100 posés à `d100`. #1474 */
export function jouerLaFrappe(get: () => Jeu, d100: number): void {
  const etape = garanti(etapeDAttaqueCourante(get()), 'attaque', 'frappe tenue à jeter');
  lesDesA(5, d100, () => get().jetLancer('cascade', etape.id));
  get().jetValider('cascade');
}

/** Tire la sévérité d'une Blessure critique que sa fenêtre porte, son dé posé à `de` ou lancé ; rend l'étape, dont les
 *  voies s'offrent. LDB 63 l.30 */
export function tirerLaSeverite(get: () => Jeu, de?: number): CascadeStep {
  const etape = (): CascadeStep | undefined => get().pendingCascade?.participants.find((e) => e.kind === 'deviation' && !e.committed);
  const st = etape();
  if (!st || stepInteraction(st) !== 'table') throw new Error('[cascade de test] aucune sévérité à tirer');
  if (de === undefined) get().jetLancer('cascadeTirage', st.id);
  else get().jetImposerLeResultat('cascadeTirage', de, st.id);
  return etape()!;
}

/** Tire la sévérité de la Blessure critique sous le curseur, son dé posé à `de` ou lancé, et la fait subir. LDB 63 l.30 */
export function subirLaSeverite(get: () => Jeu, de?: number): void {
  tirerLaSeverite(get, de);
  avanceEtapeCascade(get, undefined, (e) => e.options?.find((o) => o.key === 'subir')?.key);
}

/** Joue les étapes de la cascade ouverte, dés posés par `poser`, jusqu'à la première du genre `kind`, qu'il rend. */
export function avanceJusquAuGenre(get: () => Jeu, kind: string, poser?: PoseDe, max = 200): CascadeStep {
  for (let i = 0; i < max; i++) {
    const p = get().pendingCascade;
    if (!p) break;
    const cur = p.participants[p.cursor];
    if (cur?.kind === kind) return cur;
    avanceEtapeCascade(get, poser);
  }
  throw new Error(`[cascade de test] aucune étape « ${kind} » à venir`);
}

/** `draineEtapes`, réduit aux `kind` rencontrés. */
export function draineCascade(get: () => Jeu, max = 200, poser?: PoseDe, choisir?: ChoisitCle): string[] {
  return draineEtapes(get, max, poser, choisir).map((e) => e.kind);
}

/**
 * DRAINE la séquence active et RASSEMBLE tout ce que le joueur a LU : LES DEUX SURFACES DE JOURNAL —
 * le `journal` d'exploration ET le `battle.log` (un combat ouvert route là ses conséquences,
 * `combatLog.journaliser` : c'est la surface que le joueur regarde en combat, le journal d'exploration
 * n'y étant pas ouvrable) — ENTIERS (les lignes d'avant la séquence comptent : un flux en écrit avant
 * d'ouvrir), ET celles que portent ses ÉTAPES — le dé lu contre son seuil, conséquences (`outcome`) et charge de
 * révélation (`reveal.lines`). Ce qu'une fenêtre montre ne passe pas par le journal : une révélation
 * porte SES lignes sur SON étape, et les lire au journal ne prouverait rien de ce que le joueur voit.
 *
 * Les étapes sont relues à CHAQUE pas (une étape apparaît en cours de route, une autre reçoit sa
 * conséquence à son commit) et indexées par id — jamais deux fois la même ligne. `lire` : le lecteur d'une entrée,
 * celui de l'hôte (`texteRedige`, `hote/journal.testkit.ts`) pour ce que le joueur lit.
 */
export function draineEtLit(get: () => Jeu, lire: (e: EntreeDuJournal) => string, max = 200): string[] {
  const parEtape = new Map<string, string[]>();
  const capte = () => {
    for (const s of get().pendingCascade?.participants ?? []) {
      // Une révélation porte SES lignes deux fois (charge `reveal` + conséquence rendue) : c'est UN
      // rendu, pas deux — sans quoi « combien de fois le joueur l'a-t-il lu ? » compterait faux.
      const lignes = [...new Set([...(s.de?.seuil && s.de.result ? [lectureDuTotal(s.de, s.de.result.total)] : []), ...(s.outcome ?? []).map((l) => lire(l.entree)), ...(s.reveal?.lines ?? []).map((l) => lire(l))])];
      if (lignes.length) parEtape.set(s.id, lignes);
    }
  };
  capte();
  for (let i = 0; i < max && get().pendingCascade; i++) { avanceEtapeCascade(get, undefined, undefined, capte); capte(); }
  return [...get().journal.map((e) => lire(e)), ...(get().battle?.log ?? []).map((e) => lire(e.entree)), ...[...parEtape.values()].flat()];
}

/**
 * DRAINE une séquence dont la SUITE est DIFFÉRÉE (`enchainerEtape.chainStep` → timer 0) : chaque étape est
 * jouée par `avanceEtapeCascade`, puis l'appelant fait tourner son horloge (`avancerTimers`, typiquement
 * `() => vi.runAllTimers()` sous faux timers) pour que la continuation ouvre l'étape suivante.
 *
 * C'est le pilote des flux où un dé de MONDE commande la suite (vente terrestre : acheteur → mise à
 * prix → Marchandage) : sans l'horloge, le drainage rendrait la main entre deux maillons et le geste
 * du joueur paraîtrait sans effet. Le kit ne POSSÈDE pas l'horloge du test — il la demande.
 */
export function draineCascadeDifferee(get: () => Jeu, avancerTimers: () => void, max = 20, poser?: PoseDe, choisir?: ChoisitCle): string[] {
  const kinds: string[] = [];
  for (let i = 0; i < max && get().pendingCascade; i++) {
    const k = avanceEtapeCascade(get, poser, choisir);
    if (k !== undefined) kinds.push(k);
    avancerTimers();
  }
  return kinds;
}

/** Un applier-espion : `mapper(step)` alimente `applied`, `out(step)` (défaut : rien) fournit la
 *  conséquence renvoyée à `commitStep` (`applique`/`insert`/…). Se pose par `avecLesTables`. */
export function spyApplier<T>(
  applied: T[],
  mapper: (step: CascadeStep) => T,
  out?: (step: CascadeStep) => ReturnType<CascadeApplier>,
): CascadeApplier {
  return (_get, _set, step) => {
    applied.push(mapper(step));
    return out ? out(step) : undefined;
  };
}

/** Le dé au milieu de la dizaine qui donne le DR voulu contre la cible de la Course. */
export function deAuDR(st: { target?: number }, dr: number) {
  if (st.target == null) throw new Error('Test de Course sans cible');
  return (Math.floor(st.target / 10) - dr) * 10 + 5;
}
