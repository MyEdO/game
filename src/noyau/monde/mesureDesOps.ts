/**
 * MESURE de chaque op pour l'IA de combat, en Blessures-équivalent : positive quand l'op sert qui la subit, négative quand
 * elle le dessert. Table TOTALE : une op neuve sans mesure ne compile pas. Une op que la fiche montre (`fiche`) se joue sur
 * un clone de son sujet (`aiSpellValue.bienfaitDesOps`) ; une fonction chiffre ce que la fiche ne montre pas. PUR, sans dé.
 * #5042
 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { deDuTirage } from '../../engine/faitsDOp';
import { findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import { recoitLaCorruption } from '../../engine/corruption';
import { blessuresDExposition } from '../../engine/passifsDePrivation';
import { apercoit } from '../../engine/perception';
import { manqueDAir } from '../../engine/suffocation';
import { hasTrait } from '../../engine/traits/dispatch';
import { effectiveMovement } from '../../engine/encumbrance';
import { metresParPointDeMouvement } from '../../engine/movement';
import { bonusContreLesDegats } from '../../engine/mitigation';
import { hasCondition } from '../../engine/conditions';
import { estPeriodeDHorloge } from '../../engine/clock';
import { weaponSkillId } from '../../engine/modeDeCombat';
import { focalisationTestee } from '../../engine/magic';
import { testDuLancement } from '../../engine/canauxDeMagie';
import { PSY } from '../../engine/psych/registry';
import { groupMatch, groupesDe } from '../../engine/groups';
import { psychResolution, psychTest, sansPeurVs, sourceCombattant } from '../../engine/psychology';
import { groupAdvantage } from '../../engine/advantagePool';
import { elanDe, regleDElanJoue } from '../../engine/elan';
import { estUnAnimal } from '../../engine/healing';
import { sensibleAuCharme } from '../../engine/influence';
import type { SujetContextualise } from '../../engine/skills';
import { ciblePsy, refDeCible } from '../../engine/psych/ciblage';
import { effectivelyHostile } from '../../engine/relations';
import type { TriggeredEffect, Flow, FlowTest } from '../../engine/flowCore';
import { etatDeLaJauge, jaugesTenues, sureteDe } from '../../engine/jauges';
import type { DiceSpec } from '../../engine/dice';
import { metHorsDeCombat } from '../../engine/etatsHorsDeCombat';
import type { Formula } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { opIsBeneficial, type NomDOpDuCombattant } from '../../engine/polariteDesOps';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../../engine/types';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { COND } from '../../engine/etatsNommes';
import { voiesDuTestAuChoix } from '../../engine/voiesDuTest';

/** Un point de Mouvement gagné ou perdu pendant un Round : une cible atteinte un Round plus tôt tous les quelques points. */
export const POIDS_DU_MOUVEMENT = 0.25;
/** L'Action d'un lanceur sans arme qui la vaille : un Projectile de base manqué ou réussi. */
export const POIDS_DE_LINCANTATION = 2.5;
/** Une Blessure critique ou une fracture : ses Blessures et la séquelle qu'elle laisse jusqu'à la fin du combat. */
export const POIDS_DUN_CRITIQUE = 4;
/** Un point de Chance, de Destin, de Détermination ou de Résilience : un Test raté rattrapé, donc un coup donné ou évité. */
const POIDS_DUNE_RESSOURCE = 3;
/** La Corruption ou le Péché reçu, la noyade ou la perte d'un Sort appris : un mal qui dure sans coûter de Blessures ce Round. */
const POIDS_DUN_MAL_DURABLE = 2.5;
/** La part des combats où une garde contre un danger précis (un État, une peur, un Critique) sert avant sa fin. */
export const PART_DUNE_GARDE = 0.25;
/** Un Test réussi que tous les combats ne demandent pas : le mal évité ou l'effet gagné, à leur part. */
export const VALEUR_DUN_TEST = PART_DUNE_GARDE * POIDS_DUN_MAL_DURABLE;
/** La part d'un coup que rend une relance : la chance de rater, puis de réussir. */
const PART_DUNE_RELANCE = 0.25;
/** La chance qu'une touche atteigne qui se défend. */
const PART_DUNE_TOUCHE = 0.5;
/** La part de ses Actions qu'un Tour contraint ou détourné ôte à qui agit encore. */
const PART_DUN_TOUR_DETOURNE = 0.5;
/** La part des jets que font les doubles. */
const PART_DES_DOUBLES = 0.1;
/** Une arme ou une armure brisée, une Maladresse : un contretemps. */
const POIDS_DUN_CONTRETEMPS = 1;

/** Ce que lit une mesure : l'`auteur` et le `sujet` de l'op, l'`adverse` de référence de ce sujet, les Rounds que dure l'op
 *  (`rounds`), et les instruments d'`aiSpellValue`. */
export interface Mesurage {
  auteur: Combatant; sujet: Combatant; adverse: Combatant; rounds: number; cat: Catalogue;
  /** Le Sort dont l'effet se mesure. */
  juge?: string;
  /** Ce que vaut la meilleure case où une téléportation porte l'auteur (`OpEvalCtx.arrivee`). */
  arrivee: number;
  /** Combien de fois l'effet se rejoue pendant la mesure, dont le bienfait est celui d'une seule. */
  fois: number;
  /** Les Blessures que fait perdre la touche dont l'op est la suite. */
  perdues: number;
  /** Le sujet se tient-il hors de la zone que pose l'effet ? */
  horsDeSaZone: boolean;
  /** L'effet s'achève-t-il pendant le combat, faute d'échéance propre à l'op ? */
  acheveAuCombat: boolean;
  /** L'espérance d'une quantité et de sa part au DR. */
  attendu: (f: Formula, parDR?: { every: number; amount: number }) => number;
  /** L'espérance d'une quantité pour l'auteur, la réserve lue sur le véhicule sujet. EW 18 l.7-9 */
  auVehicule: (f: Formula) => number;
  /** Les Blessures espérées du meilleur coup d'une sorte, ou de toutes, de `de` sur `sur` en un Round. */
  coup: (de: Combatant, sur: Combatant, sorte?: 'melee' | 'distance') => number;
  /** Ce que vaut l'Action du sujet en un Round telle que sa fiche la permet : la meilleure, au seul corps à corps, ou sans lui. */
  action: (sorte?: 'melee' | 'distance') => number;
  /** Les Dégâts de l'op sur son sujet. */
  degats: (op: GameOp) => number;
  /** Le bienfait des `ops` pour `qui`, jouées sur sa fiche comme à leur mesure, chaque fois qu'elles se rejouent. */
  desOps: (ops: readonly GameOp[], qui?: Combatant, fois?: number) => number;
  /** Le bienfait des `passifs` que `qui` porte, joués sur sa fiche comme à leur mesure. */
  desPassifs: (passifs: readonly GameOp[], qui?: Combatant) => number;
  /** Ce que la fiche du sujet montre de l'op. */
  surLaFiche: (op: GameOp) => number;
  /** Le bienfait, pour le camp du sujet, du Flow qu'il joue contre `cible`, chaque issue à sa chance, à la suite d'une touche qui
   *  fait perdre `blessures`, chacune des `fois` qu'il se rejoue. */
  duFlow: (flow: Flow, on: 'soi' | 'victime', cible: Combatant, blessures?: number, fois?: number) => number;
  /** Un adversaire de la bataille inspire-t-il la Psychologie `id` au sujet ? */
  inspire: (id: string) => boolean;
  /** L'adversaire que le sujet n'aperçoit pas, et que l'op lui montrerait. */
  montrePar: (op: Extract<GameOp, { op: 'percer' }>) => Combatant | undefined;
  /** La chance que `jeteur` réussisse le Test `test` contre l'auteur. */
  reussite: (test: TestAJauger, jeteur: Combatant, difficulty: Difficulty) => number;
  /** La chance que `jeteur` joue la réussite du Test `test` de l'auteur, sa décision prise (`resoudreFlowTest`). */
  reussiteDuFlow: (test: FlowTest, jeteur: Combatant) => number;
  /** La Condition `si` tient-elle sur `qui`, à défaut le sujet ? */
  tient: (si: Extract<GameOp, { op: 'tantQue' }>['when'], qui?: Combatant) => boolean;
  /** Le sujet est-il dans le noir ? */
  dansLeNoir: () => boolean;
  /** Ce que vaut l'invocation que joue l'op, pour son auteur, en moins quand elle le combat. */
  invocation: (op: Extract<GameOp, { op: 'summon' }>) => number;
  /** Ce que rend ou coûte au sujet la fin de la magie que l'op dissipe. */
  dissipee: (op: Extract<GameOp, { op: 'dissiper' }>) => number;
  /** Ce que vaut au sujet la mutation que tire l'op, chacune à sa part des faces du dé. */
  mutationAttendue: (op: OpDe<'rollMutation'>) => number;
  /** La part de l'eau qui coule le sujet, un navire, qu'il a déjà embarquée. */
  partCoulee: () => number | undefined;
  /** Ceux qui montent le sujet, un navire. */
  equipage: () => Combatant[];
  /** L'objet du sujet que vise le Sort. */
  objet?: string;
  /** Ce que valent au camp de l'auteur les Rounds de contact que lui gagne le `terrain` posé sur la zone de l'effet, ceux de l'autre camp déduits. */
  routePar: (terrain: string) => number;
  /** De même, ceux que lui gagne la porte que pose l'effet. */
  routeParLaPorte: () => number;
  /** Ce que vaut au sujet un Avantage de la réserve de son camp. AA 84 l.37 */
  unAvantage: () => number;
  /** L'auteur voit-il l'adverse du sujet, que celui-ci ne voit pas ? */
  prevoitPourLui: () => boolean;
}

type OpDe<K extends GameOp['op']> = Extract<GameOp, { op: K }>;
/** Ce qu'une op laisse d'un Tour à qui la subit : ce que son Action vaut encore, et son Mouvement. */
export interface ResteDuTour { action: number; immobile?: boolean }
/** Une op qui prend sur le Tour : ce qu'elle en laisse, lu sur la fiche que les autres ops ont changée, et son `reste` de bienfait. */
export interface PriseSurLeTour<O extends GameOp = GameOp> { tour: (op: O, m: Mesurage) => ResteDuTour; reste?: (op: O, m: Mesurage) => number }
/** `fiche` : la fiche du sujet montre l'effet ; `horsCombat` : aucun effet pendant un combat ; une prise sur le Tour se compte une
 *  fois par Round, au plus fort de celles qui durent (`aiSpellValue.priseSurLeTour`) ; sinon le bienfait mesuré, ou l'op que la fiche montre avec les autres. */
export type MesureDOp<K extends NomDOpDuCombattant> = 'fiche' | 'horsCombat' | PriseSurLeTour<OpDe<K>> | ((op: OpDe<K>, m: Mesurage) => number | GameOp);

/** `c` peut-il lancer un Sort ou une Prière, hors du Sort `juge`, dont l'effet se mesure ? */
export const incante = (c: Combatant, juge?: string): boolean => !!c.spells?.some((id) => id !== juge);

/** Ce que lit d'un Test la chance de le réussir. */
export type TestAJauger = SujetContextualise & Pick<FlowTest, 'opposed' | 'drAjoutes' | 'drRequis'>;
/** Un Test qu'un combat impose, ou qu'un geste y ouvre. */
type TestDuCombat = SujetContextualise & { skill: RefDesignee; difficulty?: Difficulty };
/** Le Test de la Psychologie `type` que `source` inspire, Peur écartée ou non. */
export function testDePsy(type: string, sansPeur: boolean, source: Combatant, cat: Catalogue): TestDuCombat & { difficulty: Difficulty } {
  const groupes = groupesDe(source, cat);
  return { ...psychTest(type, sansPeur, cat), contexte: 'psych', psych: type, vsGroups: groupes, psychGroups: groupes };
}
/** Ceux de `c` face à `adverse` : la Peur, la Résistance, l'influence qu'il subit, la dissipation entre lanceurs, et les gestes
 *  d'influence qui lui sont ouverts contre lui. LDB 09 l.101-108, l.217-219 */
export function testsDuCombat(c: Combatant, adverse: Combatant, cat: Catalogue): TestDuCombat[] {
  const magicien = incante(adverse);
  const de = (id: string, reste: Partial<TestDuCombat> = {}): TestDuCombat => ({ skill: { id }, vsGroups: groupesDe(adverse, cat), ...reste });
  return [testDePsy(PSY.peur, sansPeurVs(c, sourceCombattant(adverse), cat), adverse, cat), de('resistance', magicien ? { menace: 'magie' } : {}), de('calme', { contexte: 'influence' }),
    ...(magicien && incante(c) ? [de('langue', { skill: { id: 'langue', spec: 'magick' }, contexte: 'dissipation' })] : []), de('intimidation'), de('commandement'),
    ...(sensibleAuCharme(c, adverse, cat) ? [de('charme')] : []), ...(regleDElanJoue('empriseDuLDB', cat) && estUnAnimal(adverse, cat) ? [de('emprise-sur-les-animaux')] : [])];
}
/** Ce que vaut l'Action de `c` face à `contre` : son meilleur coup, ou une incantation. */
export const valeurDeLAction = (m: Pick<Mesurage, 'coup' | 'juge'>, c: Combatant, contre: Combatant): number =>
  Math.max(m.coup(c, contre), incante(c, m.juge) ? POIDS_DE_LINCANTATION : 0);

/** `valeur` gagnée par l'auteur de l'op, vue de son sujet. */
const pourLAuteur = (m: Mesurage, valeur: number): number => (effectivelyHostile(m.auteur, m.sujet) ? -valeur : valeur);
/** Les Blessures qui manquent à `c`. */
export const manqueDe = (c: Combatant): number => Math.max(0, c.wounds.max - c.wounds.current);
const actionDuSujet = (m: Mesurage): number => valeurDeLAction(m, m.sujet, m.adverse);
const mouvementDuSujet = (m: Mesurage): number => POIDS_DU_MOUVEMENT * effectiveMovement(m.sujet, m.cat);
/** Le Mouvement que vaut un déplacement de `metres`, offert ou subi, un Round au plus. */
const valeurDuDeplacement = (m: Mesurage, metres: number): number => Math.min(mouvementDuSujet(m), POIDS_DU_MOUVEMENT * metres / metresParPointDeMouvement(m.cat).marche);
/** Ce que rend à un lanceur sa magie facilitée, par Round ; rien à qui n'incante pas. */
const magie = (m: Mesurage, c: Combatant, part: number): number => (incante(c, m.juge) ? POIDS_DE_LINCANTATION * part : 0);
/** La part des Blessures qui restent au sujet que l'adverse lui ôte pendant la mesure. */
const peril = (m: Mesurage): number => Math.min(1, (m.rounds * m.coup(m.adverse, m.sujet)) / Math.max(1, m.sujet.wounds.current));
/** Le mal de l'État `id` pour qui subit l'op. */
const menaceDeLEtat = (id: string, m: Mesurage): number => Math.max(0, -m.desOps([{ op: 'condition', id: { id } }]));
/** Ce que vaut d'écarter l'État `id` : celui qui met hors de combat, à la part des Blessures qui en est déjà menacée. */
const malEcarte = (id: string, m: Mesurage): number =>
  (metHorsDeCombat(id) && m.partCoulee() !== undefined ? m.partCoulee()! * m.sujet.wounds.max : PART_DUNE_GARDE * (metHorsDeCombat(id) ? peril(m) : 1) * menaceDeLEtat(id, m));
/** Le mal d'ôter le sujet du combat en lui prenant ses `blessures` : ses Tours perdus en plus, et au moins ce que vaut de
 *  l'arrêter. */
const coutDeLaMiseHorsDeCombat = (blessures: number, m: Mesurage): number =>
  (blessures > 0 ? -Math.max(blessures + m.rounds * (m.action() + mouvementDuSujet(m)), menaceDeLEtat(COND.inconscient, m)) : 0);
/** Le bienfait, négatif quand elle dessert, de la Psychologie `id` que l'adverse inspire à qui subit l'op. */
const psychologie = (id: string, m: Mesurage): number => m.desOps([{ op: 'beginPsych', psychType: { id }, sourceId: m.adverse.id }]);
/** Ce que vaut d'écarter la Psychologie `id` : son mal, à la chance qu'un adversaire l'inspire. */
const psychologieEcartee = (id: string, m: Mesurage): number => (m.inspire(id) ? 1 : PART_DUNE_GARDE) * Math.max(0, -psychologie(id, m));
const viseUnDesGroupes = (c: Combatant, groupes: readonly string[] | undefined, cat: Catalogue): boolean =>
  !groupes || groupes.some((g) => groupMatch(g, groupesDe(c, cat), cat));

/** Le soin de `rendues` Blessures : à chaque fois qu'il se rejoue, sa part de celles qui manquent et de celles que l'adverse fait
 *  perdre entre deux. */
const soin = (rendues: number, manque: number, m: Mesurage): number =>
  Math.min(rendues, m.fois > 1 ? (manque + (m.fois - 1) * m.coup(m.adverse, m.sujet)) / m.fois : manque);

/** Ce que fait éprouver la Psychologie que pose l'op : sa fiche, l'État de son Test raté, et celle qu'elle devient.
 *  LDB 21 l.54-56 */
function psychologiePosee(op: OpDe<'beginPsych'>, m: Mesurage): number | GameOp {
  const { failCondition, becomes, mode } = psychResolution(op.psychType.id, m.cat);
  if (!failCondition) return mode === 'etendu' ? { ...op, sourceId: op.sourceId ?? m.auteur.id } : op;
  const test = testDePsy(op.psychType.id, false, m.adverse, m.cat);
  return (1 - m.reussite(test, m.sujet, test.difficulty)) * m.desOps([{ op: 'condition', id: { id: failCondition }, value: op.indice ?? 1 }])
    + (becomes ? psychologie(becomes, m) : 0);
}

/** La part des faces du dé `de` que couvre la rangée `r`. */
export const partDesFaces = (r: { min: number; max: number }, { n, sides }: Pick<DiceSpec, 'n' | 'sides'>): number =>
  Math.max(0, Math.min(r.max, n * sides) - Math.max(r.min, n) + 1) / (n * sides - n + 1);

/** L'espérance des rangées d'une op `rollTable`, chacune à sa part des faces du dé. */
function rangeesTirees(op: OpDe<'rollTable'>, m: Mesurage): number {
  const de = deDuTirage(op, m.cat);
  const rangees: readonly { min: number; max: number; ops: readonly GameOp[] }[] = op.table ? findEffectTableById(op.table.id, m.cat).entries : op.entries;
  return rangees.reduce((total, r) => {
    const part = partDesFaces(r, de);
    return total + (part && r.ops.length ? part * m.desOps(r.ops) : 0);
  }, 0);
}

/** Les déclencheurs qu'un Round de combat tire, et combien de fois : à ses bords, ou à chaque coup reçu. */
const FOIS_PAR_ROUND: { readonly [T in TriggeredEffect['trigger']]?: (m: Mesurage) => number } = {
  onRoundStart: () => 1, onRoundEnd: () => 1, onTurnStart: () => 1, onTurnEnd: () => 1,
  onAttacked: (m) => (m.coup(m.adverse, m.sujet) > 0 ? 1 : 0),
  onHitTaken: (m) => (m.coup(m.adverse, m.sujet) > 0 ? PART_DUNE_TOUCHE : 0),
  onWoundLoss: (m) => (m.coup(m.adverse, m.sujet) > 0 ? PART_DUNE_TOUCHE : 0),
};
/** Combien de fois l'effet déclenché se tire en un Round. */
export const foisParRound = ({ trigger, tousLes }: TriggeredEffect, m: Mesurage): number =>
  (FOIS_PAR_ROUND[trigger]?.(m) ?? 0) / (typeof tousLes === 'number' ? tousLes : 1);
/** L'effet se tire-t-il à un moment que compte un Round de combat (`FOIS_PAR_ROUND`) ? */
export const tireAuRound = ({ trigger, tousLes }: TriggeredEffect): boolean => trigger in FOIS_PAR_ROUND && !estPeriodeDHorloge(tousLes);

/** La part des Rounds où l'effet déclenché de portée `on` trouve qui le subir : lui-même, son adversaire, ou qui le combat au
 *  corps à corps. */
const partDeLaPortee = (on: TriggeredEffect['on'], m: Mesurage): number =>
  (on === 'soi' || on === 'victime' ? 1 : on === 'engages' ? (m.sujet.engagedWith?.includes(m.adverse.id) ? 1 : PART_DUNE_GARDE) : 0);

/** Ce que valent pour le sujet ses `effets` que tire chaque Round (`tireAuRound`) ; ceux de sa touche sont de son coup. */
export const effetsDuRound = (effets: readonly TriggeredEffect[], m: Mesurage): number =>
  effets.reduce((n, effet) => {
    const { trigger, on, flow } = effet;
    const fois = m.rounds * foisParRound(effet, m) * partDeLaPortee(on, m);
    const blessures = trigger === 'onHitTaken' || trigger === 'onWoundLoss' ? m.coup(m.adverse, m.sujet) : 0;
    return n + (fois ? fois * m.duFlow(flow, on === 'soi' ? 'soi' : 'victime', on === 'soi' ? m.sujet : m.adverse, blessures, Math.max(1, fois)) : 0);
  }, 0);

/** Les passifs d'une aura, sur son porteur, l'équipage qu'il porte et l'adverse qu'elle atteint. */
export function auraPosee(op: Omit<OpDe<'aura'>, 'op'>, m: Mesurage): number {
  const surLui = op.porteurCompris || op.affects === undefined || op.affects === 'allies' ? m.equipage().concat(m.sujet).reduce((n, c) => n + m.desPassifs(op.passive, c), 0) : 0;
  const surLAdverse = op.affects === 'ennemis' || op.affects === 'tous' || op.affects === 'engages';
  return surLui - (surLAdverse && viseUnDesGroupes(m.adverse, op.groupes, m.cat) ? m.desPassifs(op.passive, m.adverse) : 0);
}

/** Les Compétences que teste `c` pour lancer ses Sorts et ses Prières, et les focaliser. */
const competencesDIncantation = (c: Combatant, cat: Catalogue): string[] => (c.spells ?? []).flatMap((id) => {
  const sort = entreeDe('spells', id, cat);
  const focalisee = sort?.cn ? focalisationTestee(c, sort, cat) : null;
  return sort ? [testDuLancement(c, sort, cat).teste.skill.id, ...(focalisee ? [focalisee.id] : [])] : [];
});

/** Ce qu'une relance de `competences` rend en un Round : un coup, une incantation, ou un autre Test du combat. */
function relance(competences: readonly string[] | undefined, m: Mesurage): number {
  const vise = (ids: readonly string[]): boolean => !competences || competences.some((c) => ids.includes(c));
  const coups = (['melee', 'distance'] as const).filter((sorte) => vise([weaponSkillId(sorte)])).map((sorte) => m.coup(m.sujet, m.adverse, sorte));
  return PART_DUNE_RELANCE * Math.max(0, ...coups, incante(m.sujet, m.juge) && vise(competencesDIncantation(m.sujet, m.cat)) ? POIDS_DE_LINCANTATION : 0,
    vise(testsDuCombat(m.sujet, m.adverse, m.cat).map(({ skill }) => skill.id)) ? VALEUR_DUN_TEST : 0);
}

/** Ce que l'atténuation des touches ôte aux coups reçus de l'adverse ; à la part d'une garde quand elle ne joue que contre certains
 *  Dégâts. */
function coupsAttenues(op: OpDe<'mitigateIncoming'>, m: Mesurage): number {
  const recu = m.coup(m.adverse, m.sujet);
  const ote = op.mode === 'nullify' ? recu : op.mode === 'diviser' ? recu * (1 - 1 / op.par)
    : op.mode === 'plafond' ? Math.max(0, recu - op.blessures) : op.mode === 'blessures' ? Math.min(recu, m.attendu({ dice: op.dice }))
      : op.mode === 'sauvegarde' ? recu * Math.max(0, Math.min(1, (11 - m.attendu(op.trait.value as Formula)) / 10))
        : op.mode === 'drSeul' ? recu * PART_DUNE_TOUCHE
        : op.mode === 'sansDR' ? recu * (1 - PART_DUNE_TOUCHE)
        : op.mode === 'sansPlancher' ? Math.min(recu, 1)
          : Math.min(recu, m.attendu(op.amount) * PART_DUNE_TOUCHE * (op.test ? m.reussite(op.test, m.sujet, op.test.difficulty) : 1));
  const ciblee = op.mode === 'diviser' ? !viseUnDesGroupes(m.adverse, [op.groupe.id], m.cat) : 'contre' in op && !!op.contre;
  return m.rounds * ote * (ciblee ? PART_DUNE_GARDE : 1);
}

/** Ce qu'ôte aux coups reçus de l'adverse l'immunité à un type de Dégâts qu'ils n'ont pas tous. */
export const nullifieUnType = (m: Mesurage): number => PART_DUNE_GARDE * m.rounds * m.coup(m.adverse, m.sujet);

/** Ce que rend la vue à qui se bat dans le noir. LDB 14 l.79 ; CRB 024 l.31 */
export const voirDansLeNoir = (m: Mesurage): number => (m.dansLeNoir() ? PART_DUNE_GARDE * m.rounds * m.coup(m.sujet, m.adverse) : 0);

/** Le Trait psychologique que l'op donne envers la personne choisie : un ami du sujet quand l'auteur lui est hostile, qui prend
 *  sa part de ses coups s'il n'y résiste pas ; sinon l'adverse. VDM 63 l.77-78 */
function enversLaPersonneChoisie(op: OpDe<'grantPsychTrait'>, m: Mesurage): number | GameOp {
  const { envers: _envers, resistanceSiAmis: resistance, ...trait } = op;
  if (!effectivelyHostile(m.auteur, m.sujet)) return { ...trait, target: refDeCible(ciblePsy.individu(m.adverse.id)) };
  const eprouve = resistance ? 1 - m.reussiteDuFlow(resistance, m.sujet) : 1;
  return -eprouve * m.rounds * PART_DUN_TOUR_DETOURNE * m.coup(m.sujet, m.adverse);
}

/** Ce que coûte une incantation empêchée ou gênée par l'op, sur ses Rounds : tous les Sorts du sujet, ou la part qu'elle nomme, et ce
 *  que ses doubles lui font. HEPG 42 l.121-125 */
function incantationGenee(op: OpDe<'castPenalty'>, m: Mesurage): number {
  if (op.doublesRates === 'horsMagie') return -m.rounds * PART_DES_DOUBLES * m.coup(m.sujet, m.adverse);
  const connus = m.sujet.spells?.filter((id) => id !== m.juge).length ?? 0;
  if (!connus) return 0;
  const part = op.spell ? 1 / connus : op.spells ? op.spells.filter((s) => m.sujet.spells?.includes(s)).length / connus : 1;
  const auDouble = (op.doublesImparfaits ? POIDS_DUN_MAL_DURABLE : 0) + (op.doublesRates ? VALEUR_DUN_TEST : 0);
  return m.rounds * (magie(m, m.sujet, part * (op.blocked || op.maxZeroDR ? -1 : (op.mod ?? 0) / 100)) - PART_DES_DOUBLES * auDouble);
}

/** L'abri que la zone donne au sujet qui s'y tient, ce qu'elle joue sur ceux qu'elle couvre se mesurant sur eux (`sortDansSaZone`) :
 *  les assauts que retient sa barrière ou que ralentit son sol, les tirs et les Sorts qu'arrête sa vue bouchée, les siens en
 *  moins, les coups que gênent ses ténèbres, et sa clarté ; où qu'il se tienne, la route que lui ouvre son sol. LDB 47 l.148-160,
 *  l.463 ; VDM 51 l.127-136 ; LDB 14 l.79 */
function abriDeLaZone(op: OpDe<'zone'>, m: Mesurage): number {
  const route = (op.sol?.terrain ? m.routePar(op.sol.terrain.id) : 0) + (op.jumelle ? m.routeParLaPorte() : 0);
  if (m.horsDeSaZone) return route;
  const { barriere, who: qui } = op;
  const aDistance = (de: Combatant, sur: Combatant): number => Math.max(m.coup(de, sur, 'distance'), magie(m, de, 1));
  const assaut = m.sujet.engagedWith?.includes(m.adverse.id) ? 0 : m.coup(m.adverse, m.sujet, 'melee');
  const test = barriere?.test;
  const retenu = barriere && !barriere.deuxSens && (!qui || m.tient(qui, m.adverse)) && (!barriere.when || m.tient(barriere.when, m.adverse))
    ? assaut * (test ? 1 - m.reussiteDuFlow(test, m.adverse) : 1) : 0;
  const ralenti = entreeDe('terrains', op.sol?.terrain?.id, m.cat)?.terrainDifficile ? assaut - m.coup(m.sujet, m.adverse, 'melee') : 0;
  const masque = op.blocksLoS || op.vueMaxM !== undefined ? aDistance(m.adverse, m.sujet) - aDistance(m.sujet, m.adverse) : 0;
  const noirci = op.lumiere === 'tenebres' && !m.dansLeNoir() ? m.coup(m.adverse, m.sujet) : 0;
  return route + PART_DUNE_GARDE * m.rounds * (retenu + Math.max(0, ralenti) + Math.max(0, masque) + noirci) + (typeof op.lumiere === 'object' ? voirDansLeNoir(m) : 0);
}

/** Le Tour de qui n'agit plus. */
const tourSansAction = (): ResteDuTour => ({ action: 0 });

/** La mesure de chaque op d'un combattant. */
export const MESURE_DES_OPS: { readonly [K in NomDOpDuCombattant]: MesureDOp<K> } = {
  charMod: 'fiche', testMod: 'fiche', skillMod: 'fiche', skillDRBonus: 'fiche', charDRBonus: 'fiche', ap: 'fiche', indiceMod: 'fiche',
  confereDesQualites: 'fiche', grantWeapon: 'fiche', grantNaturalWeapon: 'fiche', grantTrait: 'fiche',
  removeTrait: 'fiche', traitSuspendu: 'fiche', grantTalent: 'fiche', suppressTalents: 'fiche',
  removePsychTrait: 'fiche', ignoreStatePenalties: 'fiche', topUpAdvantage: 'fiche',
  incomingAttackMod: 'fiche', incomingAdvantage: 'fiche', polymorph: 'fiche', transform: 'fiche', endTransform: 'fiche', attrMod: 'fiche',
  bonusMod: 'fiche', vent: 'fiche', moveMod: 'fiche', moveScale: 'fiche', maxWeaponHands: 'fiche', handGate: 'fiche', detruireLObjet: 'fiche', objetPerdu: 'fiche',
  damageWornGear: 'fiche', armourPierce: 'fiche', weaponDamageMod: 'fiche', weaponRollMod: 'fiche', attackKeyword: 'fiche',
  ranimer: 'fiche', suspendreLObjet: 'fiche', multiplieLesBlessures: 'fiche', sansDefense: 'fiche', esquiveInterdite: 'fiche', restriction: 'fiche', senseLoss: 'fiche',
  charDamage: 'fiche', copierCaracteristique: 'fiche', amputer: 'fiche', fall: 'fiche', contractDisease: 'fiche', grantSymptom: 'fiche',
  etatTenace: 'fiche', suppressSymptom: 'fiche', condition: 'fiche', removeCondition: 'fiche', effetsDeclenches: 'fiche', peurInspiree: 'fiche',
  offTerrainMod: 'fiche', marcheSousEtat: 'fiche', mouvementOuAction: 'fiche', reussiteDOffice: 'fiche',
  teamCommander: 'fiche', endPsych: 'fiche', paliersDeCharge: 'fiche', penalitesDeStatutIgnorees: 'fiche',
  remiseEnPx: 'horsCombat', weatherWard: 'horsCombat', disponibiliteAuTroc: 'horsCombat', abregerLaFracture: 'horsCombat', cureDisease: 'horsCombat',
  sentinelle: 'horsCombat', retirerLIvresse: 'horsCombat', consacrerLeCorps: 'horsCombat', preventInfection: 'horsCombat',
  convalescenceAbregee: 'horsCombat', guerisonDuJour: 'horsCombat', aideMedicale: 'horsCombat', toilette: 'horsCombat', nourrir: 'horsCombat', noHunger: 'horsCombat', subsisterAvecPeu: 'horsCombat',
  nourriParLeFourrage: 'horsCombat', nourrirLesSiens: 'horsCombat', issueDeSeance: 'horsCombat', statutDouble: 'horsCombat', disponibilite: 'horsCombat', statutAuxTests: 'horsCombat',
  piecesMaintenues: 'horsCombat', deplacerLaZone: 'horsCombat', detournerLeSort: 'horsCombat', fermerLeGesteOffert: 'horsCombat', dissipeParForceMentale: 'horsCombat',
  dissipationSansPortee: 'horsCombat', decalageDuDe: 'horsCombat', trouvaillesAuMaximum: 'horsCombat', coursMajore: 'horsCombat', determinationAuTestEtendu: 'horsCombat', difficulteEnversLesFideles: 'horsCombat', donnerUnOrdre: 'horsCombat',
  agrandirLeDecor: 'horsCombat', bruit: 'horsCombat', fuiteDeCargaison: 'horsCombat', partagerLesTraitsPsy: 'horsCombat', plafondDeVol: 'horsCombat', porteDuDecor: 'horsCombat', piegeAlentour: 'horsCombat',
  poserLEtatDuLieu: 'horsCombat', meteoImposee: 'horsCombat', poserLEtatDeLObjet: 'horsCombat', prendreEnMain: 'horsCombat', ouvrageEnCours: 'horsCombat', penitenceAchevee: 'horsCombat', prolongerLEffet: 'horsCombat', sensDeLaMagie: 'horsCombat', reduceDiseaseDays: 'horsCombat', remedeDeMaladie: 'horsCombat',
  empriseDeLOccupant: 'horsCombat', sortDeLOccupant: 'horsCombat', regainDeFortune: 'horsCombat', fortuneCorruptrice: 'horsCombat', exposeDisease: 'horsCombat',
  plafondDActivites: 'horsCombat', ignoreAnimosity: 'horsCombat', tenirEnSelle: 'horsCombat', ralentirLaCharge: 'horsCombat', removeShipPoste: 'horsCombat', crewTestMod: 'horsCombat',
  statusMod: 'horsCombat', narrative: 'horsCombat', teinter: 'horsCombat', visionLointaine: 'horsCombat',
  demasquerLeFaux: 'horsCombat', serrureDuGraveur: 'horsCombat',
  chatieLesProfanateurs: 'horsCombat', chain: 'horsCombat', money: 'horsCombat', rabaisDIntermede: 'horsCombat', revelerLeDefaut: 'horsCombat', taillerLObjet: 'horsCombat', confisquer: 'horsCombat',
  ecouler: 'horsCombat', dette: 'horsCombat', identiteDEmprunt: 'horsCombat', prixFeint: 'horsCombat', horsDuMonde: 'horsCombat', feuDuDecor: 'horsCombat', reveler: 'horsCombat',
  concevoir: 'horsCombat', avancerLaCoque: 'horsCombat', conduire: 'horsCombat', jaugeSurete: 'horsCombat', prendreLaSelle: 'horsCombat', prendreLePiedDansLEtrier: 'horsCombat', remonterEnSurface: 'horsCombat', subirUnProbleme: 'horsCombat', attaquesSubies: 'horsCombat', lierLaBete: 'horsCombat', naitreLeFamilier: 'horsCombat', desapprendreLeTrait: 'horsCombat',
  desertionALaRelache: 'horsCombat', refusDeServir: 'horsCombat', competenceDeBase: 'horsCombat', sortOuvert: 'horsCombat', retraitParDetermination: 'horsCombat',
  vivresAssures: 'horsCombat',
  muerLaMaladie: 'horsCombat', scheduleRespawn: 'horsCombat', intoxicate: 'horsCombat', diseaseTestMod: 'horsCombat',
  incomingTestMod: 'horsCombat', sequelleRefusee: 'horsCombat', coupsDetournes: 'horsCombat', caracteristiqueNulle: 'horsCombat', poserLaSequelle: 'horsCombat', leverLEffetDurable: 'horsCombat', attenuateSymptom: 'horsCombat', aggravateSymptom: 'horsCombat', echecDExposition: 'horsCombat', grantCareerTalent: 'horsCombat', grantCareerSkill: 'horsCombat',
  ouvrirDesTalents: 'horsCombat', giveTrapping: 'horsCombat', assistance: 'horsCombat', competenceALaPlace: 'horsCombat',
  // Un objet posé hors d'un Sort n'est pas nommé à la mesure.
  poserDesQualites: (op, m) => (m.objet === undefined ? 0 : op),
  rollMutation: (op, m) => m.mutationAttendue(op),
  // Blessures et mort.
  wounds: (op, m) => -m.degats(op),
  reduceToZero: (op, m) => coutDeLaMiseHorsDeCombat(m.degats(op), m),
  banish: (op, m) => coutDeLaMiseHorsDeCombat(m.degats(op), m),
  kill: (_op, m) => coutDeLaMiseHorsDeCombat(Math.max(1, m.sujet.wounds.current), m),
  heal: (op, m) => soin(m.attendu(op.amount, op.parDR), op.perdues ? blessuresDExposition(m.sujet, op.perdues) : manqueDe(m.sujet), m),
  guerisonComplete: (_op, m) => manqueDe(m.sujet),
  healCaster: (op, m) => pourLAuteur(m, Math.min(m.attendu(op.amount), manqueDe(m.auteur))),
  lifeSteal: (op, m) => pourLAuteur(m, Math.min(m.perdues * op.num / op.den, manqueDe(m.auteur))),
  cureCriticalWound: (op) => POIDS_DUN_CRITIQUE * (op.count ?? 1),
  blessureCritique: () => -POIDS_DUN_CRITIQUE,
  fracturer: () => -POIDS_DUN_CRITIQUE,
  critiqueFatal: (_op, m) => -PART_DUNE_GARDE * Math.max(1, m.sujet.wounds.current),
  suffocate: () => -POIDS_DUN_MAL_DURABLE,
  corruption: (op, m) => (recoitLaCorruption(m.sujet, m.cat) && m.attendu(op.amount) > 0 ? -POIDS_DUN_MAL_DURABLE : 0),
  sinMod: (op, m) => (m.attendu(op.amount) > 0 ? -POIDS_DUN_MAL_DURABLE : 0),
  corruptionExposure: (op, m) => (op.easeSteps === undefined && !op.parade && recoitLaCorruption(m.sujet, m.cat) ? -POIDS_DUN_MAL_DURABLE : 0),
  // EW 18 l.7-23
  jauge: (op, m) => {
    const reserve = jaugesTenues(m.sujet, m.cat).find((j) => j.id === op.jauge.id && j.surete);
    const surete = reserve && sureteDe(m.sujet, reserve, m.cat);
    if (!surete || op.facteur !== undefined || (typeof op.delta === 'object' && 'sign' in op.delta)) return 0;
    const { score } = etatDeLaJauge(m.sujet.jauges, reserve);
    const apres = op.delta === undefined ? op.score : score + m.auVehicule(op.delta);
    return Math.max(0, Math.abs(surete.max - score) - Math.abs(surete.max - apres));
  },
  // États et Psychologie.
  beginPsych: psychologiePosee,
  grantPsychTrait: (op, m) => (op.envers === 'personneChoisie' ? enversLaPersonneChoisie(op, m) : op),
  suppressPsych: (op, m) => m.surLaFiche(op) + psychologieEcartee(PSY.peur, m),
  psychDevient: (op, m) => (m.inspire(op.de.id) ? 1 : PART_DUNE_GARDE) * (psychologie(op.vers.id, m) - psychologie(op.de.id, m)),
  transformerLObjet: (op) => ('matiere' in op.en ? op : 0),
  etatRetenu: (op, m) => (hasCondition(m.sujet, op.etat.id, m.cat) ? -PART_DUNE_GARDE * Math.max(0, m.desOps([{ op: 'removeCondition', id: op.etat, all: true }])) : 0),
  retraitDiffere: (op, m) => -PART_DUNE_GARDE * menaceDeLEtat(op.etat.id, m),
  // Gardes : ce qu'elles écartent, à la part des combats où elles servent.
  conditionWard: (op, m) => Math.max(0, ...op.etats.map((e) => malEcarte(e, m))),
  premierEvite: (op, m) => (op.quoi === 'testDePsy' ? psychologieEcartee(op.psychType.id, m) : PART_DUNE_GARDE * (op.quoi === 'etat' ? menaceDeLEtat(op.etat.id, m) : POIDS_DUN_CRITIQUE)),
  immunitePsy: (op, m) => Math.max(0, ...op.psychTypes.map((p) => psychologieEcartee(p, m))),
  severiteSubie: (op) => -Math.sign(op.amount) * PART_DUNE_GARDE * POIDS_DUN_CRITIQUE,
  critTwice: () => PART_DUNE_GARDE * POIDS_DUN_CRITIQUE,
  mitigateIncoming: coupsAttenues,
  deathWard: (_op, m) => PART_DUNE_GARDE * m.sujet.wounds.max * peril(m),
  arrowWard: (_op, m) => m.rounds * m.coup(m.adverse, m.sujet, 'distance'),
  parerLesTirs: (_op, m) => m.rounds * PART_DUN_TOUR_DETOURNE * m.coup(m.adverse, m.sujet, 'distance'),
  domeWard: (op, m) => m.rounds * ((11 - m.attendu(op.trait.value ?? 0)) / 10) * Math.max(m.coup(m.adverse, m.sujet, 'distance'), magie(m, m.adverse, 1)),
  inattaquable: (op, m) => (viseUnDesGroupes(m.adverse, op.groupes, m.cat) ? m.rounds * m.coup(m.adverse, m.sujet) : 0),
  attackWardFM: (op, m) => m.rounds * (1 - m.reussite({ characteristic: 'force-mentale' }, m.adverse, op.difficulty)) * m.coup(m.adverse, m.sujet),
  castWard: (op, m) => m.rounds * magie(m, m.adverse, Math.abs(op.mod) / 100),
  echecDuSortHostile: (op, m) => m.rounds * magie(m, m.adverse, op.chance / 100),
  incomingSpellDRMod: (op, m) => -m.rounds * magie(m, m.adverse, Math.max(-1, Math.min(1, m.attendu(op.amount) / 10))),
  premierCoupAmorti: (_op, m) => Math.min(m.coup(m.adverse, m.sujet), bonusContreLesDegats(m.sujet, m.cat)),
  briseALaPlaceDeLArmure: () => PART_DUNE_GARDE * POIDS_DUN_CONTRETEMPS,
  // La fiche ne montre que l'usure du corps : ailleurs, une touche sur quatre la trouve.
  damageArmour: (op, m) => Math.min(m.surLaFiche(op), op.matiere || op.objet ? -PART_DUNE_GARDE * PART_DUNE_TOUCHE * m.rounds : 0),
  assiseFerme: (_op, m) => PART_DUNE_GARDE * m.rounds * m.coup(m.adverse, m.sujet, 'melee'),
  noBreath: (_op, m) => (manqueDAir(m.sujet, m.cat) ? POIDS_DUN_MAL_DURABLE : 0),
  jetDeTraitDivise: (op, m) => (hasTrait(m.sujet, op.trait.id, m.cat) ? PART_DUNE_GARDE * manqueDe(m.sujet) : 0),
  martyr: (_op, m) => (m.auteur.wounds.current > m.sujet.wounds.current ? m.rounds * PART_DUN_TOUR_DETOURNE * m.coup(m.adverse, m.sujet) : 0),
  reportDesBlessures: (_op, m) => PART_DUNE_GARDE * m.rounds * m.coup(m.adverse, m.sujet),
  // Le coup qu'il évite, et le sien sur un adversaire Surpris.
  inapercu: (_op, m) => PART_DUN_TOUR_DETOURNE * (m.rounds * m.coup(m.adverse, m.sujet) + m.coup(m.sujet, m.adverse)),
  // Une main sur deux, faute de bras nommé. AA 46 l.75
  disarm: (op, m) => (op.localisation ? m.surLaFiche(op) : (m.surLaFiche({ ...op, localisation: 'brasD' }) + m.surLaFiche({ ...op, localisation: 'brasG' })) / 2),
  augmentWeapon: (op, m) => m.surLaFiche(op) + (op.severiteDesCritiques === undefined ? 0 : PART_DUNE_GARDE * POIDS_DUN_CRITIQUE),
  // Un seul Round : son tir la montre.
  invisibleJusquAuTir: (_op, m) => PART_DUN_TOUR_DETOURNE * m.coup(m.adverse, m.sujet),
  fuiteSansRiposte: (_op, m) => PART_DUNE_GARDE * m.coup(m.adverse, m.sujet, 'melee'),
  // Ce que chacun aperçoit de l'autre.
  percer: (op, m) => {
    const cache = m.montrePar(op);
    return cache ? (op.test ? m.reussite(op.test, m.sujet, op.test.difficulty ?? DIFFICULTE_PAR_DEFAUT) : 1) * m.rounds * PART_DUN_TOUR_DETOURNE * m.coup(m.sujet, cache) : 0;
  },
  revele: (_op, m) => (apercoit(m.adverse, m.sujet, m.cat, 'adversaire') ? 0 : -m.rounds * PART_DUN_TOUR_DETOURNE * m.coup(m.adverse, m.sujet)),
  regardDepuis: (op, m) => (op.corps === 'lanceur' && m.prevoitPourLui() ? PART_DUNE_GARDE * m.rounds * actionDuSujet(m) : 0),
  light: (_op, m) => voirDansLeNoir(m),
  visionNocturne: (_op, m) => voirDansLeNoir(m),
  // Magie.
  castPenalty: incantationGenee,
  castingNumberMod: (_op, m) => m.rounds * magie(m, m.sujet, PART_DUNE_RELANCE),
  multiplieLesSorts: (_op, m) => m.rounds * magie(m, m.sujet, PART_DUNE_RELANCE),
  imparfaiteMineureIgnoree: (_op, m) => magie(m, m.sujet, PART_DUNE_GARDE),
  gainFocus: (_op, m) => magie(m, m.sujet, PART_DUNE_RELANCE),
  interruptFocus: () => -POIDS_DE_LINCANTATION,
  oublierLeSort: () => -POIDS_DUN_MAL_DURABLE,
  incantationImparfaite: () => -POIDS_DUN_MAL_DURABLE,
  blessuresContreDR: (_op, m) => m.rounds * magie(m, m.sujet, PART_DUNE_GARDE),
  deitySkillMod: (op, m) => m.rounds * magie(m, m.sujet, op.mod / (op.unite === 'dr' ? 10 : 100)),
  oups: () => -POIDS_DUN_MAL_DURABLE,
  dissiper: (op, m) => (op.essai ? m.reussite({ skill: { id: 'langue', spec: 'magick' }, contexte: 'dissipation' }, m.auteur, DIFFICULTE_PAR_DEFAUT) : 1) * m.dissipee(op),
  augmentationsPerdues: () => -POIDS_DUN_MAL_DURABLE,
  perdreUnAcquis: () => -POIDS_DUN_MAL_DURABLE,
  drDeFocalisationDouble: (_op, m) => m.rounds * magie(m, m.sujet, PART_DUNE_RELANCE),
  fouleComptee: (op, m) => (op.isole || op.brutAuxImparfaites ? -1 : 1) * m.rounds * magie(m, m.sujet, PART_DUNE_GARDE),
  phenomene: (op, m) => (op.pose ? 1 : -1) * m.rounds * magie(m, m.sujet, PART_DUNE_GARDE),
  gardeDesCommandements: () => -VALEUR_DUN_TEST,
  magieSure: (op, m) => (op.contre === 'interruption' ? magie(m, m.sujet, PART_DUNE_GARDE) : 0),
  deuxJets: (_op, m) => -m.rounds * magie(m, m.sujet, PART_DUNE_RELANCE),
  deityBan: (_op, m) => -m.rounds * magie(m, m.sujet, 1),
  sansVoix: (_op, m) => -m.rounds * magie(m, m.sujet, 1),
  // Les ordres qu'il ne reçoit plus, ou ne donne plus.
  facteurDeTemps: () => 0,
  sonEtouffe: (op, m) => (op.sens === 'interieur' ? -m.rounds * magie(m, m.sujet, 1) : -VALEUR_DUN_TEST),
  // Les ordres qu'il donne plus loin.
  porteeDeVoix: () => VALEUR_DUN_TEST,
  amplifieLesLumieres: () => 0,
  defenseParCaracteristique: () => 0,
  // Les Talents qu'il tient de son familier au loin.
  porteeDuLien: () => VALEUR_DUN_TEST,
  ventsSurLesSorts: (_op, m) => -m.rounds * magie(m, m.sujet, PART_DUNE_GARDE),
  imposeLeDe: (op, m) => PART_DUNE_GARDE * (op.test === 'tirCritique' ? POIDS_DUN_CRITIQUE : magie(m, m.adverse, 1)),
  // Tests et réserves.
  issueDuTest: (op, m) => (op.contexte ? 0 : (opIsBeneficial(op, m.cat) ? 1 : -1) * m.rounds * relance(op.skills?.map((s) => s.id), m)),
  testInterdit: (op, m) => -m.rounds * relance([op.skill.id], m) / PART_DUNE_RELANCE,
  chanceInterdite: () => -PART_DUNE_GARDE * POIDS_DUNE_RESSOURCE,
  maladresseIgnoree: () => PART_DUNE_GARDE * POIDS_DUN_CONTRETEMPS,
  maladresseEvitable: () => PART_DUNE_GARDE * POIDS_DUN_CONTRETEMPS,
  gainMultiplie: (op, m) => PART_DUNE_GARDE * (op.etat ?? op.blessuresDe ? -menaceDeLEtat((op.etat ?? op.blessuresDe)!.id, m) : op.soin ? manqueDe(m.sujet) : 0),
  // Tour, camp et Actions.
  loseTurn: { tour: (op, m) => ({ action: op.what === 'movement' ? m.action() : 0, immobile: op.what !== 'action' }) },
  prayerForAction: { tour: tourSansAction },
  // Attaquer n'importe qui rend son Action à ses adversaires ; attaquer les siens ne coûte qu'à qui ferait mieux d'autre chose.
  tourImpose: { tour: (op, m) => ({ action: op.geste !== 'attaquer' ? 0 : op.parmi === 'tous' ? -m.action() : m.action('melee') }) },
  testDAgir: { tour: (op, m) => ({ action: m.action() * Math.max(0, ...voiesDuTestAuChoix(op.test).map(({ test, difficulty }) => m.reussite(test, m.sujet, difficulty))) }) },
  actionSupplementaire: (op, m) => (op.quoi === 'mouvement' ? valeurDuDeplacement(m, op.metres ?? Infinity) : actionDuSujet(m)),
  allegeance: { tour: (_op, m) => ({ action: effectivelyHostile(m.auteur, m.sujet) ? -m.action() : m.action() }) },
  detourneDeLAuteur: { tour: (_op, m) => ({ action: (1 - PART_DUN_TOUR_DETOURNE) * m.action() }) },
  retirerDuJeu: { tour: tourSansAction },
  tempsSuspendu: { tour: tourSansAction, reste: (_op, m) => m.rounds * m.coup(m.adverse, m.sujet) },
  quitterLaRencontre: { tour: tourSansAction },
  breakBlade: (_op, m) => -m.rounds * PART_DUN_TOUR_DETOURNE * m.coup(m.sujet, m.adverse, 'melee'),
  frappeEnDernier: { tour: (_op, m) => ({ action: (1 - PART_DUNE_GARDE) * m.action() }) },
  // La manœuvre offerte et ce qu'elle laisse, à la part des combats où elle sert.
  manoeuvreOfferte: (_op, m) => PART_DUNE_GARDE * m.action('melee'),
  grantFreeAttack: (op, m) => (op.when === 'available' ? m.rounds : 1) * m.coup(m.sujet, m.adverse),
  gainResource: (op, m) => POIDS_DUNE_RESSOURCE * m.attendu(op.amount, op.parDR),
  relanceTenue: (op, m) => m.rounds * relance(op.skills, m),
  freeReroll: (op, m) => (op.cadence === 'illimitee' ? m.rounds : 1) * relance(op.skills, m),
  grantReverseToken: (op, m) => (op.illimite ? m.rounds : 1) * relance(op.skill && [op.skill.id], m),
  relanceImposee: (_op, m) => -m.rounds * relance(undefined, m),
  reserveDeChance: () => PART_DUNE_GARDE * POIDS_DUNE_RESSOURCE,
  reserveFermee: () => -PART_DUNE_GARDE * POIDS_DUNE_RESSOURCE,
  // L'attaque et la Force opposée.
  localisationVisee: (_op, m) => PART_DUNE_GARDE * m.rounds * m.coup(m.sujet, m.adverse),
  localisationAbsente: (op, m) => m.rounds * m.coup(m.adverse, m.sujet) * op.localisations.length * PART_DUNE_GARDE / 2,
  critOnRoll: (op, m) => m.rounds * PART_DUNE_TOUCHE * POIDS_DUN_CRITIQUE / op.mod,
  gainAdvantage: (op, m) => (groupAdvantage(m.cat) ? m.attendu(op.amount) * m.unAvantage() : op),
  spendAdvantage: (op, m) => (groupAdvantage(m.cat) ? -Math.min(op.amount ?? Infinity, elanDe(m.sujet)) * m.unAvantage() : op),
  avantageCompte: (op, m) => (viseUnDesGroupes(m.adverse, op.envers && typeof op.envers === 'object' ? [op.envers.id] : undefined, m.cat) ? PART_DUNE_GARDE * m.rounds * op.amount : 0),
  initiativeContre: (op, m) => (viseUnDesGroupes(m.adverse, [op.groupe.id], m.cat) ? PART_DUNE_GARDE * actionDuSujet(m) : 0),
  tailleEnForceOpposee: (op, m) => PART_DUNE_GARDE * op.crans * menaceDeLEtat(COND.empetre, m),
  // Monde.
  summon: (op, m) => pourLAuteur(m, m.invocation(op)),
  teleport: (op, m) => (m.sujet.id === m.auteur.id ? m.arrivee : pourLAuteur(m, valeurDuDeplacement(m, m.attendu(op.metres)))),
  push: (op, m) => -valeurDuDeplacement(m, m.attendu(op.metres))
    - (op.impact ? PART_DUNE_GARDE * (op.impact.damage === 'distance' ? m.attendu(op.metres) : m.attendu(op.impact.damage)) : 0),
  traverserLesObstacles: (_op, m) => PART_DUNE_GARDE * m.rounds * mouvementDuSujet(m),
  altitude: { tour: (_op, m) => ({ action: m.action('distance') }), reste: (_op, m) => m.rounds * m.coup(m.adverse, m.sujet, 'melee') },
  forbidFlee: (_op, m) => -PART_DUNE_GARDE * m.rounds * mouvementDuSujet(m),
  ralentitLAssaut: (op, m) => -valeurDuDeplacement(m, op.metres),
  soulever: (_op, m) => -m.rounds * mouvementDuSujet(m),
  desarconner: (_op, m) => (m.sujet.mountId ? -menaceDeLEtat(COND.aTerre, m) : 0),
  aLAutreEnSelle: (op, m) => ((op.who === 'cavalier' ? m.sujet.riderId : m.sujet.mountId) ? -menaceDeLEtat(COND.aTerre, m) : 0),
  // Porteuses : la mesure de ce qu'elles portent.
  aura: auraPosee,
  tantQue: (op, m) => (m.tient(op.when) ? m.desPassifs(op.passive) : 0),
  effetDurable: (op, m) => (op.passive ? m.desPassifs(op.passive) : 0),
  perRound: (op, m) => m.rounds * m.desOps(op.ops, m.sujet, Math.max(1, m.rounds)),
  // Une échéance d'horloge tombe après le combat ; ce que rend une prière se partage entre les Actions qu'elle prend. LDB 43 l.97
  delayed: (op, m) => (op.afterRounds === undefined ? 0 : m.desOps(op.ops) / (op.interruptible === 'priere' ? Math.max(1, m.attendu(op.afterRounds)) : 1)),
  atExpiry: (op, m) => (op.surDissipation || op.durationHours !== undefined || (op.durationRounds === undefined ? !m.acheveAuCombat : m.attendu(op.durationRounds) > m.rounds) ? 0 : m.duFlow(op.flow, 'soi', m.sujet)),
  gesteOffert: (op, m) => Math.max(0, m.duFlow(op.flow, op.viseUnAdversaire ? 'victime' : 'soi', op.viseUnAdversaire ? m.adverse : m.sujet) - (op.cout === 'gratuit' ? 0 : actionDuSujet(m))),
  rollTable: rangeesTirees,
  rollThreshold: (op, m) => op.seuils.reduce((n, { atLeast, ops }) => n + ((op.sides - m.attendu(atLeast) + 1) / op.sides) * m.desOps(ops), 0),
  zone: abriDeLaZone,
};
