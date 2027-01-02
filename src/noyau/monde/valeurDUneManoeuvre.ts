/** La valeur d’une manœuvre, d’un Avantage et d’un sort pour l’automate. */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import { type EffectSource, Combatant } from '../../engine/types';
import { effectiveChar } from '../../engine/characteristics';
import { sortDesVoisins } from '../../engine/testDeMagie';
import { garanti } from '../../lib/garanti';
import { groupAdvantage } from '../../engine/advantagePool';
import { maxBy } from '../../engine/pick';
import { formulaExpectation } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { caracDuCombattant, quantiteParDR, type DrsDuCtx, valeurSansTirage } from '../../engine/formule';
import { testDuContact } from '../../engine/sortDeContact';
import { EMPTY_FLOW, spellOps, type Flow, type NoeudDeRepartition, walkFlow } from '../../engine/flowCore';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { reecrireFlow } from '../../engine/marcheDuFlux';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { combatConditionCtx, optionsAdmises, reponseDeLaCible } from '../combat/flowEval';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { elanApresGain, elanDe, gainDeLaVictoire, plafondDElan, poserLElan } from '../../engine/elan';
import { deSaReserve } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { prixSurLElan } from '../../engine/creatureAttacks';
import { effectivelyHostile } from '../../engine/relations';
import { PART_DUNE_GARDE } from './mesureDesOps';
import { finite } from './chanceDeToucher';
import { chanceAuContact, MED_DR } from './chanceDuTest';
import {
  brancheOuverte,
  ceQueLitUneCondition,
  cloneSousLesOps,
  drsAttendus,
  expectedSpellOutput,
  faitsDeLaFrappe,
  type FlowDeSort,
  FRIENDLY_FIRE_AVERSION,
  HORIZON_DE_BENEFICE,
  horizonDuSort,
  type Lieu,
  missileComponent,
  objetViseSur,
  type OpEvalCtx,
  poidsDuMal,
  sortDeplie,
  type SpellData,
  type SpellEvalCtx,
  type SpellPlacement,
  type SuitesDeLaTouche,
  toutLEffet,
  uneFoisParDecision,
} from './pesees';
import {
  bestAttackEV,
  bienfaitDesOps,
  issuesDeLaManoeuvre,
  malDesOps,
  malDuDieu,
  type ManoeuvrePesee,
  type OpAttendue,
  parSujet,
  perteDeLObjetTenu,
  reserveDuCout,
  valeurDesAttendues,
} from './aiSpellValue';
import { sansMeriteAVaincre } from '../../engine/social';

/**
 * MAL total qu'un sort inflige à UNE cible (Blessures-équivalent) : le Projectile et ses effets sur elle, à la chance de chaque
 * issue. Sert la PÉNALITÉ DE TIR AMI d'une ZdE et la létalité attendue. HORS `on:caster` (effets du lanceur, pas un mal à la
 * cible) et hors escompte de réussite (l'appelant ×landProb).
 */
export function spellTargetHarm(caster: Combatant, target: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), drDOption: number = MED_DR, lieu?: Lieu): number {
  const drs = drsAttendus({ drDOption, catalogue: cat });
  const ctx: OpEvalCtx = { refEnemy: null, horizon: horizonDuSort(spell, caster, HORIZON_DE_BENEFICE, cat), catalogue: cat, drDOption, lieu, sourceSpellId: spell.id };
  const { effects } = sortDecide(caster, sortDeplie(caster, spell, target, cat, drs), [target], ctx);
  const frappe = missileComponent(caster, target, spell, cat, drs);
  const touchee = { ...ctx, ...faitsDeLaFrappe(frappe, target) };
  // Il ne désigne pas les siens à un mal.
  return frappe + Math.max(0, -bienfaitDesEffets(caster, target, issuesDesEffets(caster, target, effects, touchee), touchee, 'cible'))
    + (effectivelyHostile(caster, target) ? valeurDesRepartitions(caster, effects, [target], touchee) : 0);
}

/** La valeur attendue de la manœuvre `def` d'`auteur` sur les `cibles` qu'elle atteint, l'unité d'`opValue` : la somme de
 *  leurs issues à leur chance, moins le tort fait aux siens (`tortAuxSiens`) et l'Avantage qu'elle coûte. Une op nuisible au camp de l'auteur compte en moins dans une branche qui le dessert, et
 *  pour rien ailleurs (#6035) ; une frappe accordée, son espérance (`valeurDesFrappes`). `elan` : son Avantage dépensable ; `indice` : celui de la manœuvre. #7491 */
export function valeurDeLaManoeuvre(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number }): number {
  const cat = catalogueDu(ctx);
  const prix = prixSurLElan(def, ctx.elan);
  return attenduDeLaManoeuvre(def, auteur, cibles, ctx.elan - prix, ctx, valeurDesAttendues(auteur, ctx)) - tortAuxSiens(def, auteur, cibles, ctx) - valeurDeLElan(auteur, prix, ctx, cat);
}

/** La somme de `mesure` sur les ops que la manœuvre `def` d'`auteur` joue sur chacune des `cibles`, chaque issue à sa chance,
 *  et chaque touche à celle de passer la défense qu'elle rencontre. */
function attenduDeLaManoeuvre(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], elan: number, ctx: OpEvalCtx, mesure: (ops: readonly OpAttendue[]) => number): number {
  const cat = catalogueDu(ctx);
  return cibles.reduce((total, cible) => total + (def.defense && def.stat ? chanceAuContact(auteur, cible, cat) : 1)
    * issuesDeLaManoeuvre(def, auteur, cible, elan, cat, ctx).reduce((n, { poids, ops }) => n + poids * mesure(ops), 0), 0);
}

/** Le tort attendu (`malDesOps`) que la manœuvre `def` d'`auteur` fait à ceux des siens qu'elle atteint parmi `cibles`, hors
 *  de lui-même. CRB 115 l.374 */
function tortAuxSiens(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number }): number {
  const siens = cibles.filter((c) => c.id !== auteur.id && !effectivelyHostile(auteur, c));
  return attenduDeLaManoeuvre(def, auteur, siens, ctx.elan - prixSurLElan(def, ctx.elan), ctx, (ops) => parSujet(ops).reduce((n, { sujet, ops: siennes }) => n + (sujet.id === auteur.id ? 0 : malDesOps(auteur, sujet, siennes, { ...ctx, refEnemy: null })), 0));
}

/** Le prix de l'Action supplémentaire. AA 84 l.37 */
const prixDeLAction = (cat: Catalogue): number =>
  garanti(entreeDe('actions', 'action-supplementaire', cat)?.coutEnAvantage, 'action-supplementaire', 'coût en Avantage');

/** Ce que vaut à `c`, contre `foe`, un Avantage de la réserve de son camp : la part d'une frappe qu'achète l'Action supplémentaire,
 *  gardée pour plus tard (`PART_DUNE_GARDE`) ; 0 hors du mode groupe. AA 84 l.37 */
export const valeurDUnAvantage = (c: Combatant, foe: Combatant | null, cat: Catalogue): number =>
  (groupAdvantage(cat) ? PART_DUNE_GARDE * bestAttackEV(c, foe, cat) / prixDeLAction(cat) : 0);

/** Ce que vaut à `c` de vaincre `vaincu` (`gainDeLaVictoire`) : en mode groupe, ce que valent les Avantages gagnés (`valeurDUnAvantage`) ;
 *  sinon les frappes espérées qu'ils ajoutent, sur l'horizon d'un buff. LDB 14 l.205 ; AA 84 l.23 */
export function valeurDeLaVictoire(c: Combatant, vaincu: Combatant, cat: Catalogue): number {
  const gain = sansMeriteAVaincre(c, vaincu, cat) ? 0 : gainDeLaVictoire(vaincu);
  if (!gain || groupAdvantage(cat)) return gain && gain * valeurDUnAvantage(c, null, cat);
  const apres = structuredClone(c);
  poserLElan(apres, elanApresGain(elanDe(c), gain, plafondDElan(c, cat), 'victoire', c, cat));
  return HORIZON_DE_BENEFICE * Math.max(0, bestAttackEV(apres, null, cat) - bestAttackEV(c, null, cat));
}

/** Ce que coûte à `c`, contre `foe`, de prendre `n` Avantages aux `reserve` de son camp : ce qu'ils valent (`valeurDUnAvantage`), et la
 *  frappe de l'Action supplémentaire de ce Tour, s'il ne l'a pas achetée, qu'ils lui ôtent. AA 84 l.37 */
export function prixALaReserve(c: Combatant, foe: Combatant | null, n: number, reserve: number, cat: Catalogue): number {
  const [point, cout] = [valeurDUnAvantage(c, foe, cat), prixDeLAction(cat)];
  const otee = c.sansGainDElan !== 'tour' && reserve >= cout && reserve - n < cout;
  return n * point + (otee ? Math.max(0, bestAttackEV(c, foe, cat) - cout * point) : 0);
}

/** Ce que coûte à `c` la perte de `avantage` : en mode groupe, le prix à la réserve qu'il entame (`prixALaReserve`) ; sinon la frappe
 *  espérée qu'il lui retire, sur l'horizon d'un buff. */
function valeurDeLElan(c: Combatant, avantage: number, ctx: OpEvalCtx, cat: Catalogue): number {
  if (avantage <= 0) return 0;
  if (groupAdvantage(cat)) return prixALaReserve(c, ctx.refEnemy, avantage, elanDe(c), cat);
  const sans = structuredClone(c);
  poserLElan(sans, Math.max(0, elanDe(c) - avantage));
  return ctx.horizon * Math.max(0, bestAttackEV(c, ctx.refEnemy, cat) - bestAttackEV(sans, ctx.refEnemy, cat));
}

/** La probabilité, déterministe, que le Sort `spell` de `caster` passe les Tests que sa cible lui oppose : celui de Contact
 *  (`testDuContact`), la Capacité de Combat du lanceur contre la meilleure de la CC et de l'Agilité de la cible, ou seule
 *  quand il est simple ; et la résistance de la cible (`opposed`), une chance sur deux tant que sa garde est ouverte, comme à
 *  `oppositionDue` (`contactDuSort.ts`). LDB 46 l.106-108 ; #6035 */
export function oppositionDiscount(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue, lieu?: Lieu): number {
  return chanceDeToucher(spell, caster, target, cat) * (resisteAuSort(spell, caster, target, cat, lieu) ? 0.5 : 1);
}

function resisteAuSort({ opposed }: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue, lieu?: Lieu): boolean {
  return !!opposed && (!opposed.garde || !target || evalCondition(opposed.garde, combatConditionCtx(target, { caster, catalogue: cat }, lieu), cat));
}

function chanceDeToucher(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  const test = target && testDuContact(caster, target, spell, cat);
  if (!test) return 1;
  return test === 'simple' ? Math.max(0.1, Math.min(0.95, effectiveChar(caster, 'capacite-de-combat', cat) / 100)) : chanceAuContact(caster, target, cat);
}

/** Le mal que les suites d'un Projectile sur `subject` font au camp adverse, moins celui qu'elles font au sien. LDB 48 l.250 ;
 *  CRB 071 l.207 ; CRB 070 l.443, l.467 ; LDB 47 l.338, l.505 */
function valeurDesSuites(caster: Combatant, spell: SpellData, subject: Combatant, suites: SuitesDeLaTouche, cat: Catalogue, lieu?: Lieu): number {
  let total = suites.souffle ?? 0;
  if (spell.voisins) for (const v of suites.voisins ?? []) {
    const sort = sortDesVoisins(spell, spell.voisins);
    total += poidsDuMal(caster, v) * uneFoisParDecision([caster, v], ['mal', sort], { lieu }, () => spellTargetHarm(caster, v, sort, cat, undefined, lieu));
  }
  const chaine = spellOps(spell.effects, 'caster').find((o): o is Extract<GameOp, { op: 'chain' }> => o.op === 'chain');
  if (!chaine || !suites.rebond) return total;
  const sauts = finite(formulaExpectation(chaine.maxBounces, caster, cat), 0);
  const touchees = [subject.id];
  for (let i = 0, de = subject, sort = spell; i < sauts; i++) {
    const blessuresRecues = Math.round(expectedSpellOutput(caster, de, sort, cat));
    const apres = { ...de, wounds: { ...de.wounds, current: Math.max(0, de.wounds.current - blessuresRecues) } };
    if (!evalCondition(chaine.when, combatConditionCtx(apres, { caster, blessuresRecues, catalogue: cat }, lieu), cat)) break;
    const suivante = suites.rebond(de, touchees);
    if (!suivante) break;
    sort = { ...sort, damage: valeurSansTirage(sort.damage ?? 0, caster, cat) + (chaine.degatsParSaut ?? 0) };
    total += poidsDuMal(caster, suivante) * expectedSpellOutput(caster, suivante, sort, cat);
    touchees.push(suivante.id);
    de = suivante;
  }
  return total;
}

/** Le Flow hors de ses répartitions, que le lanceur désigne au lancer (`valeurDesRepartitions`). */
const horsDesRepartitions = memoParIdentite((flow: FlowDeSort): FlowDeSort => reecrireFlow(flow, (n): FlowDeSort => (n.kind === 'repartition' ? EMPTY_FLOW : n)));

/** Ce que valent pour `caster` les répartitions de `flow`, désignées parmi `sujets`. */
function valeurDesRepartitions(caster: Combatant, flow: FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  let valeur = 0;
  if (flow) walkFlow(flow, (n) => {
    if (n.kind !== 'repartition') return undefined;
    if (n.effects) valeur += valeurDeLaRepartition(caster, { ...n, effects: n.effects }, sujets, ctx);
    return 'ignorer';
  });
  return valeur;
}

/** Les issues des effets `flow` de `caster` sur `sujet`, hors de ses répartitions. */
const issuesDesEffets = (caster: Combatant, sujet: Combatant, flow: FlowDeSort | undefined, ctx: OpEvalCtx): ReturnType<typeof issuesDeLaManoeuvre> =>
  issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow: horsDesRepartitions(flow ?? EMPTY_FLOW) as Flow }] }, caster, sujet, elanDe(caster), catalogueDu(ctx), ctx);

/** Le bienfait pour qui les subit des `issues` des effets de `caster` sur `sujet`, chacune à sa chance : ceux de leur `passe` de
 *  cible, ou de celle du lanceur. */
const bienfaitDesEffets = (caster: Combatant, sujet: Combatant, issues: ReturnType<typeof issuesDeLaManoeuvre>, ctx: OpEvalCtx, passe: 'cible' | 'lanceur'): number =>
  issues.reduce((n, { poids, ops }) => n + poids * bienfaitDesOps(caster, passe === 'lanceur' ? caster : sujet, ops.filter((o) => o.duLanceur === (passe === 'lanceur')).map((o) => o.op), ctx), 0);

/** Valeur des effets `flow` joués par `caster` sur `sujets`, ses ops « au lanceur » et ses répartitions comptées une fois : le
 *  bienfait de chacun, compté en moins sur un adversaire. #6035 */
function valeurDesEffets(caster: Combatant, flow: FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  const opCtx: OpEvalCtx = { ...ctx, catalogue: catalogueDu(ctx) };
  const issues = sujets.map((s) => issuesDesEffets(caster, s, flow, opCtx));
  return sujets.reduce((n, s, i) => n + (effectivelyHostile(caster, s) ? -1 : 1) * bienfaitDesEffets(caster, s, issues[i], opCtx, 'cible'), valeurDesRepartitions(caster, flow, sujets, opCtx))
    + bienfaitDesEffets(caster, sujets[0] ?? caster, issues[0] ?? issuesDesEffets(caster, caster, flow, opCtx), opCtx, 'lanceur');
}

/** Les effets `flow` tels qu'une cible `sujet` désignée par `caster` les reçoit : ses choix tranchés, chaque `si` réduit à la
 *  branche qu'il joue. */
const effetsSurLaDesignee = (caster: Combatant, flow: FlowDeSort, sujet: Combatant, ctx: OpEvalCtx): FlowDeSort => {
  const cat = catalogueDu(ctx);
  const cc = ceQueLitUneCondition(sujet, caster, drsAttendus(ctx), ctx, cat);
  return reecrireFlow(garanti(effetsDecides(caster, flow, [sujet], ctx), 'repartition', 'effets sur la cible désignée'),
    brancheOuverte(cc, cat));
};

/** De `cibles`, celle où les effets `flow` d'une répartition valent le plus pour `caster`, la première à égalité ; aucune s'ils
 *  n'y valent rien. */
export function meilleureCible(caster: Combatant, flow: FlowDeSort, cibles: readonly Combatant[], ctx: OpEvalCtx): Combatant | undefined {
  const entier = toutLEffet(ctx);
  const mieux = maxBy(cibles, (c) => valeurDesEffets(caster, effetsSurLaDesignee(caster, flow, c, entier), [c], entier));
  return mieux && mieux.value > 0 ? mieux.item : undefined;
}

/** Combien de fois `lanceur` désigne, à la répartition `n` d'un lancer de DR `drs`. VDM 39 l.186 */
export function nombreDeDesignations(n: Pick<NoeudDeRepartition<unknown>, 'count' | 'parDR'>, drs: DrsDuCtx, lanceur: Combatant, cat: Catalogue): number {
  const referent = caracDuCombattant(lanceur, cat);
  return Math.floor(formulaExpectation(n.count ?? 0, lanceur, cat) + quantiteParDR(n.parDR, drs, referent, cat));
}

/** Valeur des désignations d'une répartition parmi `sujets` : la somme des meilleures valeurs marginales, chacune jugée sur la
 *  cible telle que les précédentes la laissent. */
function valeurDeLaRepartition(caster: Combatant, n: NoeudDeRepartition<unknown> & { effects: FlowDeSort }, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  const total = nombreDeDesignations(n, drs, caster, cat);
  let restants = sujets.filter((s) => !n.parmi || evalCondition(n.parmi, combatConditionCtx(s, { ...drs, caster, catalogue: cat }, ctx.lieu), cat));
  let somme = 0;
  for (let rang = 0; rang < total; rang++) {
    const cible = meilleureCible(caster, n.effects, restants, ctx);
    if (!cible) break;
    const joues = effetsSurLaDesignee(caster, n.effects, cible, ctx);
    somme += valeurDesEffets(caster, joues, [cible], ctx);
    restants = [...restants.filter((s) => s !== cible), ...(n.distinctes ? [] : [cloneSousLesOps(cible, spellOps(joues, 'target'), undefined, cat, drs)])];
  }
  return somme;
}

/** De `options`, celle dont les effets (`flowDe`) valent le plus pour `caster` sur `sujets` ; à égalité, la première. */
export function meilleureOption<O>(caster: Combatant, options: readonly O[], flowDe: (o: O) => FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): O {
  const entier = toutLEffet(ctx);
  const valeur = (o: O): number => valeurDesEffets(caster, effetsDecides(caster, flowDe(o), sujets, entier), sujets, entier);
  return garanti(maxBy(options, valeur)?.item ?? options[0], 'choix', 'option ouverte');
}

/** L'option que l'automate prend parmi les `payables` d'un choix joué sur `cible` : d'un sort, d'une Prière ou d'une action, celle qui vaut le plus (`meilleureOption`) ; d'une réaction offerte, la première. SOURCE UNIQUE de l'estimation et du jeu. #3045 */
export const optionDeLAutomate = <O>(genre: EffectSource['kind'] | undefined, auteur: Combatant, payables: readonly O[], flowDe: (o: O) => Flow | undefined, cible: Combatant, lieu: Lieu | undefined, cat: Catalogue): O | undefined => (payables.length && (genre === 'sort' || genre === 'priere' || genre === 'action') ? meilleureOption(auteur, payables, flowDe, [cible], { refEnemy: effectivelyHostile(auteur, cible) ? cible : null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, lieu }) : payables[0]);

const porteUnChoix = (flow: FlowDeSort): boolean => !walkFlow(flow, (n) => (n.kind === 'choix' ? 'stop' : undefined));

/** Les effets `flow`, chaque nœud `choix` réduit à la meilleure de ses options admises, ou à celle que prend la cible qui le
 *  tranche ; chacun jugé sur les `sujets` tels que les choix précédents d'une même séquence les laissent. */
function effetsDecides<F extends FlowDeSort>(caster: Combatant, flow: F | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): F | undefined {
  if (flow?.kind === 'sequence') {
    let courants = sujets;
    return { ...flow, etapes: flow.etapes.map((etape, i) => {
      const decidee = effetsDecides(caster, etape, courants, ctx) ?? EMPTY_FLOW;
      if (porteUnChoix(etape) && flow.etapes.slice(i + 1).some(porteUnChoix)) courants = courants.map((s) => cloneSousLesOps(s, spellOps(decidee, 'target'), undefined, catalogueDu(ctx), drsAttendus(ctx)));
      return decidee;
    }) } as F;
  }
  return flow && reecrireFlow(flow as FlowDeSort, (n) => {
    if (n.kind !== 'choix') return n;
    const admises = optionsAdmises(n.options, caster, sujets[0], catalogueDu(ctx), ctx.lieu);
    const payable = ({ cout }: (typeof admises)[number]): boolean => cout?.en !== 'focalisation' && !deSaReserve(cout) || (typeof cout?.points === 'number' && cout.points <= reserveDuCout(sujets[0], cout));
    return (n.par && sujets[0] ? reponseDeLaCible(admises.filter(payable), caster, sujets[0]) : meilleureOption(caster, admises, (o) => o.flow, sujets, ctx)).flow ?? EMPTY_FLOW;
  }) as F;
}

/** Le sort `spell` sous les décisions de `caster` sur `sujets` (`effetsDecides`). */
const sortDecide = (caster: Combatant, spell: SpellData, sujets: readonly Combatant[], ctx: OpEvalCtx): SpellData =>
  ({ ...spell, effects: effetsDecides(caster, spell.effects, sujets, ctx) });

/**
 * Valeur d'un SORT lancé à `placement` : `(effets signés + composante missile) × landProb × oppositionDiscount`, chaque op sur
 * qui elle vise (`caster` → le lanceur ; `target` → le(s) sujet(s) du placement). Pour une ZdE, somme sur `covered`. PUR,
 * déterministe.
 */
export function spellActionValue(caster: Combatant, sort: SpellData, placement: SpellPlacement, ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  const targetSubjects = placement.kind === 'self' ? [caster]
    : placement.kind === 'unit' ? [placement.subject]
      : placement.covered;
  const spell = sortDeplie(caster, sort, targetSubjects[0] ?? null, cat, drsAttendus(ctx));
  const opCtx: OpEvalCtx = { ...ctx, catalogue: cat, sourceSpellId: spell.id, horizon: horizonDuSort(spell, caster, ctx.horizon, cat), ...(targetSubjects[0] ? { objet: objetViseSur(caster, targetSubjects[0], spell, cat)?.uid } : {}), horsDeSaZone: ctx.horsDeSaZone ?? !targetSubjects.some((s) => s.id === caster.id) };
  const decide = sortDecide(caster, spell, targetSubjects, opCtx);
  const touches = targetSubjects.filter((s) => effectivelyHostile(caster, s))
    .reduce((n, s) => n + missileComponent(caster, s, decide, cat, drsAttendus(ctx)) + (ctx.degatsSeuls ? 0 : perteDeLObjetTenu(caster, s, decide, opCtx.horizon, cat)) + malDuDieu(caster, s, decide, opCtx, cat), 0);
  const frappe = targetSubjects[0] ? missileComponent(caster, targetSubjects[0], decide, cat, drsAttendus(ctx)) : 0;
  const raw = touches + valeurDesEffets(caster, decide.effects, targetSubjects, { ...opCtx, ...(targetSubjects[0] ? faitsDeLaFrappe(frappe, targetSubjects[0]) : {}) })
    + (placement.kind === 'unit' ? valeurDesSuites(caster, decide, placement.subject, placement, cat, ctx.lieu) : 0);
  const primary = targetSubjects[0] ?? null;
  return raw * ctx.landProb * oppositionDiscount(spell, caster, primary, cat, ctx.lieu);
}

/** Le bienfait pour `sujet` des effets que `spell` joue sur lui. */
function bienfaitSur(caster: Combatant, sujet: Combatant, spell: SpellData, ctx: OpEvalCtx, cat: Catalogue): number {
  const deplie = sortDeplie(caster, spell, sujet, cat, drsAttendus(ctx));
  const opCtx: OpEvalCtx = { ...ctx, catalogue: cat, sourceSpellId: spell.id, horizon: horizonDuSort(spell, caster, ctx.horizon, cat) };
  return bienfaitDesEffets(caster, sujet, issuesDesEffets(caster, sujet, deplie.effects, opCtx), opCtx, 'cible');
}

/** Valeur NETTE d'une ZdE qui couvre `adverses` et `siens`, le lanceur compris : un Sort offensif vaut ce qu'il fait aux
 *  premiers et ce qu'il rend aux seconds, moins le mal qu'il leur fait (`spellTargetHarm`, `FRIENDLY_FIRE_AVERSION`) ; un Sort
 *  bénéfique vaut ce qu'il fait aux siens, moins ce qu'il rend aux adversaires. */
export function valeurNetteDeZone(caster: Combatant, spell: SpellData, adverses: Combatant[], siens: Combatant[], ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  if (!spellIsOffensive(spell, cat)) return spellActionValue(caster, spell, { kind: 'area', covered: [...siens, ...adverses] }, ctx);
  const decide = sortDecide(caster, spell, adverses, ctx);
  const surLesSiens = siens.reduce((n, a) => {
    const mal = finite(spellTargetHarm(caster, a, decide, cat, ctx.drDOption, ctx.lieu), 0);
    return n + (mal > 0 ? -FRIENDLY_FIRE_AVERSION * mal : Math.max(0, bienfaitSur(caster, a, decide, ctx, cat)));
  }, 0);
  return spellActionValue(caster, decide, { kind: 'area', covered: adverses }, { ...ctx, horsDeSaZone: !siens.some((a) => a.id === caster.id) }) + ctx.landProb * surLesSiens;
}
