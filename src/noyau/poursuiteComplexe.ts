/**
 * LA POURSUITE COMPLEXE, celle de la règle dont le catalogue porte la course (`regles.poursuite.courseComplexe`) : chaque
 * coureur a sa position, en points de Distance ; un Round le fait courir, franchir les Obstacles de sa route, rejoindre ou
 * semer un adversaire, en jeter un sur la route des siens, et s'épuiser. Les règles pures vivent chez
 * `engine/courseComplexe.ts`. AA 83 l.3-48, AA 83 l.50-123 ; MyEdO/game#451
 */
import { objetsAuMonde } from '../engine/capabilities';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef, derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { CourseComplexe, ObstacleDeCourse } from '../data/schemas/grammaire/poursuite';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { catalogueDu } from '../engine/catalogueDu';
import { carryOverState, sortieDeRencontre } from '../engine/persistence';
import { comparerEn4e } from '../engine/combat';
import { COND, conditionGating, isConditionLocked, estTerrasse, resserrerLEtreinte, retirerLEtat } from '../engine/conditions';
import { avanceDeRuptureComplexe, avancerLesCoureurs, DR_DU_COUP_RECU, drDeProgression, environnementDe, epreuveDEpuisement, obstacleDevant, obstaclesPossibles,
  pointsDeDepart, pointsDeLaRangee, pointsParRound, rangeeDeProgression, type ObstaclePose, type PositionsDeCourse,
} from '../engine/courseComplexe';
import { spellOps } from '../engine/flowCore';
import { itemLabel } from '../engine/items/don';
import { retirerLesUnites } from '../engine/items/inventaire';
import { entreeDeCompte, entreeDeGeste, entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { PursuitPolicy, RuptureDeCombat } from '../engine/pursuit';
import { testDeRegle } from '../engine/reglesChiffrees';
import { membreAuTest, peutTenter, testValue, type TestDesigne } from '../engine/skills';
import { reprendreSonSouffle, suffocationTick } from '../engine/suffocation';
import { getTestPolicy } from '../engine/testPolicy';
import { estJete, type JetPose } from '../engine/tests';
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import type { Combatant, Difficulty, EffectSource, ItemInstance, LigneDeDR, ModLine } from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { attelageDuTrajet } from './attelage';
import type { CascadeApplier } from './cascade';
import { risquerLEtrier } from './combat/etrier';
import { etapeDeRecuperation, issueDeLaRecuperation } from './combat/recover';
import { applyLeafOps } from './effets/ops';
import { MAIN_RENDUE } from './effets/marche';
import { touchActors } from './combatOrParty';
import { allurePayee, prixDeLAllure } from './conduiteDeCoque';
import {
  alaCourse, CONTEXTE_DE_LA_COURSE, competenceDe, drDePoursuite, FIN_DE_POURSUITE, milieuxDeLaCourse, monture, mouvementDeCourse, mouvementPar, porteurs, rangeeDeCourse,
  roleDansLaPoursuite, type CampsDePoursuite, type JeuLu,
} from './coureurs';
import type { Get, Set } from './flowTypes';
import { entrepris } from './gardesDuTest';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { spawnEnemy } from './monde/spawn';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { Cloture, Suite } from './pendings/cloture';
import {
  CONDUITE_D_ATTELAGE,
  DIFFICULTE_DE_REPRISE,
  infligerLeProbleme,
  suiteDuProbleme,
  finirAPied,
  userLesDelais,
  vehiculeAuPas,
  vehiculeForce,
  vehiculeHorsDUsage,
} from './problemeDeVehicule';
import { enjeuDuTirage } from './rangeesDeTable';
import { bandStep, choiceStep, dieStep, displayStep, groupeDUnSeul, idDansLaSequence, monoStep, sourceSansDe, stepPrecision, tableStep } from './rollSeam';
import {
  SEQUENCE_HARD_MAX_ROUNDS,
  type MancheClose,
  type SequenceCloseCtx,
  type SequenceDef,
  type SequenceRound,
  type SequenceState,
  type SequenceVerdict,
} from './sequenceContract';
import { cielSubiPar } from './meteoDuLieu';
import { setSequenceChargeUtile, startSequence } from './sequenceCore';
import { jetSurfaced, siegeDe } from './sieges';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { voiesDuTestAuChoix } from '../engine/voiesDuTest';

/** Ce qu'une fenêtre met en jeu, dans l'ordre où un Round les joue ; les rênes et la rupture ne s'ouvrent qu'au départ. */
const PHASES = ['attelage', 'rupture', 'tirage', 'allure', 'course', 'obstacles', 'creation', 'rattrapage', 'epuisement'] as const;
type Phase = (typeof PHASES)[number];

/** La charge utile d'une poursuite complexe. */
export interface CourseEnPoints extends CampsDePoursuite, PositionsDeCourse {
  phase: Phase;
  /** Le Round couru, 0 tant que la Fuite se teste. */
  round: number;
  /** La Distance qui sème. AA 83 l.11-24 */
  evasion: number;
  policy: PursuitPolicy;
  /** Le fuyard dont la Fuite se teste au départ, et si son adversaire l'a frappé. AA 83 l.123 */
  rompu?: { id: string; coup: boolean };
  /** Les coureurs qu'un Obstacle arrête jusqu'au Round suivant. AA 83 l.56 */
  arretes: string[];
  /** Les Rounds courus d'affilée. AA 83 l.72-74 */
  foulees: Record<string, number>;
  /** Ceux dont la bête n'a pas voulu repartir. AA 83 l.76 */
  auPas: string[];
  /** Ceux que leur véhicule brisé laisse à pied. EDOC 044 l.87 */
  aPied: string[];
  /** Les enlisés, sur quelle rangée d'Obstacle et depuis combien de Rounds. AA 83 l.88 */
  enlises: Record<string, { rangee: string; rounds: number }>;
  /** Les poursuivis que chaque poursuivant a dépassés. AA 83 l.42 */
  depasses: Record<string, string[]>;
  /** Le coureur qui mène le véhicule du trajet, les bêtes qui le tirent (`attelageDuTrajet`), et ceux qu'il transporte. AA 83 l.25 */
  attelage?: { cocher: string; betes: string[]; passagers: string[] };
  /** Les fiches hébergées qui ne courent pas : les passants. */
  figurants: string[];
  /** Le prochain numéro d'Obstacle. */
  prochain: number;
}

/** D'où part une poursuite que le plateau a mesurée : les mètres qui séparent chaque coureur de son adversaire le plus
 *  proche, et la rupture du dernier fuyard. AA 83 l.7-26, AA 83 l.113-123 */
export interface DepartDuPlateau { metres: Readonly<Record<string, number>>; rompu?: { id: string; rupture: RuptureDeCombat } }

/** Id de la définition de séquence d'une poursuite complexe (donnée : il est écrit dans les sauvegardes). */
export const POURSUITE_COMPLEXE = 'poursuiteComplexe';

declare module './sequenceContract' {
  interface SequenceFamilies {
    [POURSUITE_COMPLEXE]: CourseEnPoints;
  }
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'courseAttelage', 'courseAllure', 'courseRupture', 'courseRound', 'courseRelevement', 'courseLiberation', 'courseEtreinte', 'courseCalme', 'courseNoyade', 'courseVehicule', 'courseControle',
  'coursePerception', 'courseDevantLObstacle', 'courseFranchir', 'courseEpreuve', 'courseCasse', 'courseRattrapage', 'courseCreer', 'courseChercher', 'coursePoser', 'courseEpuisement',
  'courseRelancer', 'courseObstacle', 'courseDistance', 'courseTrouver',
] as const;

/** La règle qui exige les Tests de la course. */
const REGLE: EffectSource = { kind: 'regle', id: 'poursuite' };

/** La course de la règle lue, `undefined` quand la poursuite se joue autrement. */
export const regleDeLaCourse = (cat: Catalogue): CourseComplexe | undefined => entreeDe('regles', 'poursuite', cat)?.courseComplexe;

const regleLue = (s: JeuLu): CourseComplexe => garanti(regleDeLaCourse(catalogueDu(s)), 'poursuite', 'règle de la poursuite complexe');

/** La poursuite complexe en cours, ou `undefined`. */
export function courseEnPointsOf(s: Pick<JeuLu, 'sequence'>): CourseEnPoints | undefined {
  const seq = s.sequence as SequenceState<CourseEnPoints> | null;
  return seq?.definition === POURSUITE_COMPLEXE ? seq.chargeUtile : undefined;
}

const laCourse = (get: Get): CourseEnPoints => garanti(courseEnPointsOf(get()), 'poursuite', 'poursuite complexe en cours');

/** Écrit `patch` sur la course en cours. */
const changer = (get: Get, set: Set, patch: (p: CourseEnPoints) => Partial<CourseEnPoints>): void => {
  const p = laCourse(get);
  setSequenceChargeUtile<CourseEnPoints>(get, set, { ...p, ...patch(p) });
};

const sans = <T>(r: Readonly<Record<string, T>>, id: string): Record<string, T> => Object.fromEntries(Object.entries(r).filter(([k]) => k !== id));

// ── LES COUREURS ─────────────────────────────────────────────────────────────────────────────────

/** Un coureur de la course : son rôle, sa Compétence de Mouvement, ses `betes`, sa monture ou son attelage, et le corps
 *  qui porte la course : la plus mal en point d'entre elles, sinon lui. AA 83 l.25, AA 83 l.99-112 */
interface Coureur { h: Combatant; role: RoleDansLaPoursuite; allure: 'aPied' | 'enSelle' | 'attele'; skill: string; betes: Combatant[]; corps: Combatant; teste?: TestDesigne }

function coureurDe(s: JeuLu, p: CourseEnPoints, h: Combatant): Coureur {
  const base = p.aPied.includes(h.id) ? competenceDe(s, 'a-pied') : p.skill;
  const skill = mouvementPar(s, h, base);
  const allure = skill === competenceDe(s, 'en-selle') ? 'enSelle' : skill === competenceDe(s, 'a-l-attelage') ? 'attele' : 'aPied';
  const cat = catalogueDu(s);
  const montee = monture(s, h, base);
  const betes = montee ? [montee] : p.attelage?.cocher === h.id ? p.attelage.betes.flatMap((id) => porteurParId(s, id) ?? []) : [];
  const coureur = [...p.fuyards, ...p.poursuivants].find((c) => c.id === h.id);
  return {
    h, skill, allure, role: p.fuyards.some((c) => c.id === h.id) ? 'fleeing' : 'pursuing', betes,
    corps: betes.find((b) => estTerrasse(b, cat)) ?? betes.find((b) => entraves(b, cat).length) ?? betes[0] ?? h,
    ...(coureur?.teste ? { teste: coureur.teste } : {}),
  };
}

const camp = (s: JeuLu, p: CourseEnPoints, role: RoleDansLaPoursuite): Coureur[] => porteurs(s, p, role === 'fleeing' ? p.fuyards : p.poursuivants).map((h) => coureurDe(s, p, h));

const tous = (s: JeuLu, p: CourseEnPoints): Coureur[] => [...camp(s, p, 'fleeing'), ...camp(s, p, 'pursuing')];

/** Le coureur `id`, dans l'état tel qu'il est. */
const coureur = (get: Get, id: string | undefined): Coureur => coureurDe(get(), laCourse(get), garanti(porteurParId(get(), id ?? ''), id ?? '', 'coureur'));

/** Les États de `c` qui l'empêchent de se déplacer librement : au sol, sur place, ou sans Action. AA 83 l.47-49 ;
 *  LDB 16 l.35, l.66, l.125, l.135 ; EDOC 043 l.45 */
const entraves = (c: Combatant, cat: Catalogue): Combatant['conditions'][number][] =>
  c.conditions.filter((e) => { const g = entreeDe('etats', e.id, cat)?.gating; return g?.action === 'none' || g?.movement === 'crawl' || g?.movement === 'none'; });

/** L'État qui tient `c` en place et dont il se libère par un Test (`recover`). AA 83 l.47-49 ; LDB 16 l.66 */
const prise = (c: Combatant, cat: Catalogue): Combatant['conditions'][number] | undefined => entraves(c, cat).find((e) => entreeDe('etats', e.id, cat)?.recover);

/** `c` ne se déplace plus librement : un État l'entrave, chez lui ou sous lui. AA 83 l.47-49 */
const gene = ({ h, corps }: Coureur, cat: Catalogue): boolean =>
  [h, corps].some((c) => entraves(c, cat).length > 0);

/** `c` ne peut plus reprendre la course : terrassé, ou entravé par un État qu'aucun geste ne lève, ou par un effet qui le
 *  prive d'Action ou de Mouvement (`conditionGating`, États écartés). LDB 18 l.15 ; AA 83 l.47-49 */
const horsDeCourse = ({ h, corps }: Coureur, cat: Catalogue): boolean =>
  [h, corps].some((c) => {
    const { noAction, movement } = conditionGating(c, cat, () => true);
    return estTerrasse(c, cat) || noAction || movement === 'crawl' || movement === 'none' || entraves(c, cat).some((e) => isConditionLocked(e, c, cat));
  });

const libre = (c: Coureur, cat: Catalogue): boolean => !horsDeCourse(c, cat) && !gene(c, cat);

/** Les coureurs libres de leur Mouvement. */
const libres = (s: JeuLu, p: CourseEnPoints, role?: RoleDansLaPoursuite): Coureur[] => (role ? camp(s, p, role) : tous(s, p)).filter((c) => libre(c, catalogueDu(s)));

/** L'écart d'un poursuivi au plus proche des poursuivants qui ne l'ont pas dépassé, `Infinity` quand ils l'ont tous fait.
 *  AA 83 l.7, l.42 */
export const ecartAuPlusProche = (p: CourseEnPoints, proie: string): number =>
  Math.min(Infinity, ...p.poursuivants.filter((x) => !p.depasses[x.id]?.includes(proie)).map((x) => p.positions[proie] - p.positions[x.id]));

/** La Distance que dit la fenêtre : celle du poursuivi le plus près d'être rejoint. */
export const distanceDeLaCourse = (p: CourseEnPoints): number => Math.max(0, Math.min(p.evasion, ...p.fuyards.map((f) => ecartAuPlusProche(p, f.id))));

const obstacleDe = (s: JeuLu, rangee: string): ObstacleDeCourse => garanti(regleLue(s).obstacles.find((o) => o.id === rangee), rangee, 'Obstacle');

const milieux = (s: JeuLu, p: CampsDePoursuite): readonly string[] => milieuxDeLaCourse(s, porteurs(s, p, roleDansLaPoursuite(s, p) === 'fleeing' ? p.fuyards : p.poursuivants)[0]);

// ── LES CONSÉQUENCES ─────────────────────────────────────────────────────────────────────────────

/** Joue `ops` sur `c`, et rend ce qu'elles disent ; un dé qu'elles demandent s'ouvre en étape (`applyLeafOps`). */
function infliger(get: Get, set: Set, c: Combatant, ops: readonly GameOp[], label?: PlayerText): EntreeDuJournal[] {
  if (!ops.length) return [];
  const lignes = applyLeafOps(get, set, c, { type: 'ops', ops: [...ops], ...(label ? { label } : {}) }, { idNeuf: get().forgerUnId, auteurId: null, source: REGLE });
  set(touchActors(get()));
  return lignes === MAIN_RENDUE ? [] : lignes;
}

const A_TERRE: GameOp = { op: 'condition', id: { id: COND.aTerre }, value: 1 };

/** Une chute de `metres` mètres, à Terre au bout. AA 83 l.39 ; EDOC 043 l.43 */
const chute = (metres: number): GameOp[] => [{ op: 'fall', hauteur: { metres } }, A_TERRE];

/** Les ops d'un Obstacle que le corps subit ; les autres vont à qui le mène. */
const DU_CORPS: ReadonlySet<GameOp['op']> = new Set(['condition', 'fall', 'wounds', 'blessureCritique']);

/** Joue les conséquences `ops` d'un Obstacle : ce qui touche le corps va à la bête, et son cavalier tombe avec elle.
 *  AA 83 l.58, l.82-96 */
function subirLObstacle(get: Get, set: Set, id: string, ops: readonly GameOp[], label: PlayerText): EntreeDuJournal[] {
  const { h, corps, allure } = coureur(get, id);
  if (corps === h) return infliger(get, set, h, ops, label);
  const renverse = ops.some((o) => o.op === 'fall' || (o.op === 'condition' && 'id' in o.id && o.id.id === COND.aTerre));
  return [
    ...infliger(get, set, corps, ops.filter((o) => DU_CORPS.has(o.op)), label),
    ...infliger(get, set, coureur(get, id).h, [...ops.filter((o) => !DU_CORPS.has(o.op)), ...(renverse && allure === 'enSelle' ? chute(regleLue(get()).chuteDeSelle) : [])], label),
  ];
}

/** Le Test imposé au seul `actor`, sous le temps qu'il subit (`cielSubiPar`), sa `ligne` jointe. EDOC 052 l.33 */
const testDe = <L extends object>(get: Get, actor: Combatant, ligne?: L) =>
  ({ groupe: groupeDUnSeul(actor), ligne: { ciel: (h: Combatant) => cielSubiPar(get(), h.id), ...ligne } });

const stupefiant = (r: JetPose, cat: Catalogue): boolean => !r.success && r.sl <= -getTestPolicy(cat).paliers.stupefiant;
const impressionnant = (r: JetPose, cat: Catalogue): boolean => !r.success && r.sl <= -getTestPolicy(cat).paliers.impressionnant;

// ── L'OUVERTURE ──────────────────────────────────────────────────────────────────────────────────

/** Ceux de `bord` qui peuvent mener l'attelage. LDB 09 l.30 */
const cochers = (s: JeuLu, bord: readonly Combatant[]): Combatant[] => bord.filter((h) => peutTenter(alaCourse(h), CONDUITE_D_ATTELAGE, catalogueDu(s)));

/** Les occupants du véhicule de la course `p`, son cocher en tête. */
const occupants = (s: JeuLu, p: CourseEnPoints): Combatant[] =>
  (p.attelage ? [p.attelage.cocher, ...p.attelage.passagers] : []).flatMap((id) => porteurParId(s, id) ?? []);

/** La course `p`, l'attelage mené par `id` à la place de son cocher. */
function auxRenes(p: CourseEnPoints, id: string): CourseEnPoints {
  const { attelage } = p;
  if (!attelage || attelage.cocher === id) return p;
  const { cocher: avant, passagers } = attelage;
  const releve = <T extends { id: string }>(cs: T[]): T[] => cs.map((c) => (c.id === avant ? { ...c, id } : c));
  const { [avant]: position, ...positions } = p.positions;
  return {
    ...p, fuyards: releve(p.fuyards), poursuivants: releve(p.poursuivants), positions: { ...positions, [id]: position },
    auPas: p.auPas.map((x) => (x === avant ? id : x)), attelage: { ...attelage, cocher: id, passagers: [avant, ...passagers.filter((x) => x !== id)] },
  };
}

/** Le véhicule que mène le groupe en route : ses bêtes entrent dans la course, un cocher y court pour tous, le
 *  meilleur d'abord (`etapeDesRenes`).
 *  AA 83 l.25, AA 83 l.104-110 */
function atteler(s: JeuLu, camps: CampsDePoursuite): Pick<CourseEnPoints, 'fuyards' | 'poursuivants' | 'attelage'> {
  const cat = catalogueDu(s);
  const role = roleDansLaPoursuite(s, camps) === 'fleeing' ? 'fuyards' : 'poursuivants';
  const bord = s.travelPlan?.vehicle && camps.skill === competenceDe(s, 'a-l-attelage') ? porteurs(s, camps, camps[role]) : [];
  const cocher = membreAuTest(cochers(s, bord), CONDUITE_D_ATTELAGE, 'meilleur', cat);
  if (!cocher) return { fuyards: camps.fuyards, poursuivants: camps.poursuivants };
  return {
    fuyards: camps.fuyards, poursuivants: camps.poursuivants, [role]: camps[role].filter((c) => c.id === cocher.id),
    attelage: { cocher: cocher.id, betes: attelageDuTrajet(s, cat).flatMap(({ bete }) => (bete.dead ? [] : [bete.id])), passagers: bord.filter((h) => h !== cocher).map((h) => h.id) },
  };
}

/** Les Obstacles que la route peut encore réserver, ceux du lieu quand il n'en reste aucun devant la proie de tête. Valeur
 *  maison, #451. AA 83 l.54 */
function aSemer(s: JeuLu, p: CourseEnPoints): readonly ObstacleDeCourse[] {
  const devant = p.obstacles.some((o) => o.position > teteDeLaCourse(p));
  return devant ? [] : obstaclesPossibles(regleLue(s), milieux(s, p), catalogueDu(s));
}

const teteDeLaCourse = (p: CourseEnPoints): number => Math.max(...p.fuyards.map((c) => p.positions[c.id]));

/** Le Round `round` s'ouvre : les Obstacles que tous ont derrière eux sortent, puis la route se tire avant la course. */
function ouvrirLeRound(s: JeuLu, p: CourseEnPoints, round: number): CourseEnPoints {
  const dernier = Math.min(...[...p.fuyards, ...p.poursuivants].map((c) => p.positions[c.id]));
  const q: CourseEnPoints = { ...p, round, arretes: [], reste: {}, obstacles: p.obstacles.filter((o) => o.position >= dernier) };
  return aSemer(s, q).length ? { ...q, phase: 'tirage' } : courir(s, q);
}

/** La course du Round, après l'allure du véhicule endommagé quand elle se choisit. */
const courir = (s: JeuLu, p: CourseEnPoints): CourseEnPoints => ({ ...p, phase: FENETRES.allure.due(s, p) ? 'allure' : 'course' });

/** La course `p` part : par la Fuite de qui a rompu le combat, sinon par son premier Round. AA 83 l.123 */
const partir = (s: JeuLu, p: CourseEnPoints): CourseEnPoints => (p.rompu ? { ...p, phase: 'rupture', round: 0 } : ouvrirLeRound(s, p, 1));

/** Les deux dés de la route : l'Obstacle qui attend, et à combien de points devant la proie de tête. */
function etapesDeLaRoute(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const de = (kind: 'courseObstacle' | 'courseDistance', label: PlayerText, sides: number) =>
    dieStep({ ...carte(get, kind, String(p.round)), label, spec: { n: 1, sides }, worldOwner: true, stake: enjeu(catalogueDu(s)) });
  return [de('courseObstacle', t('step.course.route'), aSemer(s, p).length), de('courseDistance', t('step.course.routeDistance'), 10)];
}

/** L'Obstacle que les dés de la route ont tiré, posé devant la proie de tête. */
function semerLaRoute(s: JeuLu, p: CourseEnPoints, { participants }: MancheClose): CourseEnPoints {
  const tire = (kind: 'courseObstacle' | 'courseDistance') => garanti(participants.find((e) => e.kind === kind)?.de?.result, kind, 'dé de la route').total;
  const pose: ObstaclePose = { uid: p.prochain, rangee: aSemer(s, p)[tire('courseObstacle') - 1].id, position: teteDeLaCourse(p) + tire('courseDistance'), passes: [] };
  return { ...p, obstacles: [...p.obstacles, pose], prochain: p.prochain + 1 };
}

/** Ouvre une poursuite complexe entre les camps `camps`, partie de `depart` au plateau, sinon de la `distance` d'un seuil
 *  d'évasion `escapeAt`, à la même proportion du sien (valeur maison, #451). AA 83 l.3-26, AA 83 l.113-123 */
export function ouvrirLaPoursuiteComplexe(get: Get, set: Set, camps: CampsDePoursuite, { distance, escapeAt, policy, depart }: { distance: number; escapeAt: number; policy: PursuitPolicy; depart?: DepartDuPlateau }): void {
  const s = get();
  const regle = regleLue(s);
  const evasion = environnementDe(regle, milieux(s, camps), catalogueDu(s)).evasion;
  const avance = (n: number) => Math.max(1, Math.min(evasion - 1, Math.round(n)));
  const attelage = atteler(s, camps);
  const { rompu, metres = {} } = depart ?? {};
  const metresDe = (cs: CampsDePoursuite['fuyards']) => Object.fromEntries(cs.map((c) => [c.id, metres[c.id] ?? 0]));
  const premier = depart ? avance(Math.min(...Object.values(metresDe(camps.fuyards))) / regle.metresParPoint) : avance((distance * evasion) / escapeAt);
  const positions = { ...pointsDeDepart(regle, metresDe(attelage.fuyards), premier, 1), ...pointsDeDepart(regle, metresDe(attelage.poursuivants), 0, -1) };
  const parRupture = rompu && avanceDeRuptureComplexe(rompu.rupture);
  if (rompu && parRupture !== undefined) positions[rompu.id] = avance(parRupture);
  const p: CourseEnPoints = {
    ...camps, ...attelage, phase: 'course', round: 1, evasion, policy, positions, reste: {}, obstacles: [], arretes: [], foulees: {},
    auPas: [], aPied: [], enlises: {}, depasses: {},
    figurants: [], prochain: 1,
  };
  const partie: CourseEnPoints = rompu?.rupture.voie === 'fuite' ? { ...p, rompu: { id: rompu.id, coup: !rompu.rupture.sansCoup } } : p;
  const enRoute: CourseEnPoints = FENETRES.attelage.due(s, partie) ? { ...partie, phase: 'attelage' } : partir(s, partie);
  s.ecrireAuJournal(entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', role: roleDansLaPoursuite(s, p), distance: distanceDeLaCourse(p), evasion }));
  startSequence(get, set, { definition: POURSUITE_COMPLEXE, parametres: { maxRounds: SEQUENCE_HARD_MAX_ROUNDS }, chargeUtile: enRoute });
}

// ── LES FENÊTRES D'UN ROUND ──────────────────────────────────────────────────────────────────────

/** La carte que tient une étape : son id, unique dans la séquence, l'icône des courses, et `subi` pour qui fuit. VDM 75 l.211 */
const carte = (get: Get, kind: (typeof GENRES_D_ETAPE)[number], id: string, meta: CascadeStepMeta = {}) =>
  ({ id: idDansLaSequence(get, `${kind}-${id}`), kind, icon: 'voyage/a-pied' as const, meta: { coureur: id, ...(laCourse(get).fuyards.some((c) => c.id === id) ? { subi: true as const } : {}), ...meta } });

/** L'enjeu d'un Test que la règle de la poursuite exige. */
const enjeu = (cat: Catalogue) => derivedStake(REGLE, cat);

/** La Difficulté de course de `c` : celle de la règle, à pied celle de son Mouvement quand il est lent. AA 83 l.25-27 */
function difficulteDeCourse(s: JeuLu, c: Coureur, mouvement: number): Difficulty {
  const regle = regleLue(s);
  const lent = c.allure === 'aPied' ? [...regle.allures].sort((a, b) => a.movement - b.movement).find((a) => mouvement <= a.movement) : undefined;
  return lent?.difficulty ?? garanti(testDeRegle('poursuite', c.allure === 'aPied' ? 'a-pied' : c.allure === 'enSelle' ? 'en-selle' : 'a-l-attelage', catalogueDu(s)).difficulty, 'poursuite', 'Difficulté de la course');
}

const mouvementDe = (s: JeuLu, c: Coureur): number => mouvementDeCourse(s, c.h, c.role, c.skill);

/** Ce que fait de son Round un coureur entravé : se libérer, ou se relever. AA 83 l.47-49 ; EDOC 043 l.45 */
function etapeDeLEntrave(get: Get, c: Coureur): BuiltCascadeStep | undefined {
  const cat = catalogueDu(get());
  const nom = nomDe(c.h);
  const pris = [c.h, c.corps].find((x) => prise(x, cat));
  const etat = pris && prise(pris, cat);
  return etat ? etapeDeRecuperation(get, pris, etat.id, { ...carte(get, 'courseLiberation', c.h.id), label: t('step.course.libere', { nom: nomDe(pris) }) })
    : displayStep({ ...carte(get, 'courseRelevement', c.h.id), label: t('step.course.releve', { nom }), actorId: c.h.id });
}

/** La course du Round, par ordre d'Initiative : les entravés d'abord, puis le Test de tous les autres. AA 83 l.25-48 */
function etapesDeLaCourse(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const cat = catalogueDu(s);
  const ordre = tous(s, p).filter((c) => !horsDeCourse(c, cat)).sort((a, b) => comparerEn4e(a.h, b.h, cat));
  const rangees = ordre.filter((c) => libre(c, cat)).map((c) => rangeeDeCourse(s, c.h, c.role, c.skill, { ...(c.teste ? { voies: [c.teste] } : {}), difficulty: difficulteDeCourse(s, c, mouvementDe(s, c)) }));
  return [
    ...ordre.filter((c) => gene(c, cat)).map((c) => etapeDeLEntrave(get, c)),
    bandStep({
      ...carte(get, 'courseRound', String(p.round)), label: t('step.course.manche'),
      stake: combatStakeRef('poursuite-course', { values: { distance: distanceDeLaCourse(p), evasion: p.evasion } }, cat),
    }, rangees),
  ];
}

/** Les coureurs arrivés devant un Obstacle qu'ils n'ont pas derrière eux. AA 83 l.56 */
const devantUnObstacle = (s: JeuLu, p: CourseEnPoints): { c: Coureur; pose: ObstaclePose }[] =>
  libres(s, p).filter((c) => !p.arretes.includes(c.h.id)).flatMap((c) => { const pose = obstacleDevant(p, c.h.id); return pose ? [{ c, pose }] : []; });

/** Le Test qui négocie l'Obstacle `pose` ; en selle ou à l'attelage, la Compétence de Mouvement y tient lieu de la sienne.
 *  AA 83 l.58, l.82-96 */
function etapeQuiNegocie(get: Get, c: Coureur, pose: ObstaclePose, percu: boolean): BuiltCascadeStep | undefined {
  const s = get();
  const cat = catalogueDu(s);
  const o = obstacleDe(s, pose.rangee);
  const surLeDR = drDePoursuite(s, c.h, c.role, c.skill);
  return monoStep({
    ...carte(get, 'courseFranchir', c.h.id, { obstacle: pose.uid }), label: t('step.course.negocier', { nom: nomDe(c.h), obstacle: dataLabel(o.label) }), ...testDe(get, c.h, { surLeDR: () => surLeDR }), contexte: CONTEXTE_DE_LA_COURSE[c.role],
    test: { skill: c.allure === 'aPied' ? o.skill : { id: c.skill } }, difficulty: percu ? o.difficulty : o.inapercu ?? o.difficulty,
    stake: combatStakeRef('poursuite-negocier', { values: { obstacle: o.label } }, cat),
  }, cat);
}

/** Ce que fait le coureur `c` de l'Obstacle qu'il voit : le négocier, le contourner où les lieux s'y prêtent, ou s'arrêter ;
 *  qu'aucun siège ne tient, il le négocie. Inaperçu, il le négocie. AA 83 l.54-56 */
function etapeDevantLObstacle(get: Get, p: CourseEnPoints, c: Coureur, pose: ObstaclePose, percu: boolean): BuiltCascadeStep | undefined {
  const s = get();
  if (!percu || !jetSurfaced(s, c.h)) return etapeQuiNegocie(get, c, pose, percu);
  return choiceStep({
    ...carte(get, 'courseDevantLObstacle', c.h.id, { obstacle: pose.uid }), actorId: c.h.id,
    label: t('step.course.devantLObstacle', { nom: nomDe(c.h), obstacle: dataLabel(obstacleDe(s, pose.rangee).label) }),
    options: [
      { key: 'negocier', label: t('opt.course.negocier') },
      ...(p.evasion >= regleLue(s).contournerDes ? [{ key: 'contourner', label: t('opt.course.contourner'), detail: t('opt.course.contournerDetail') }] : []),
      { key: 'arreter', label: t('opt.course.arreter'), detail: t('opt.course.arreterDetail') },
    ],
    defaultChoice: 'negocier', stakeRule: { category: 'regles', id: 'poursuite' },
  });
}

function etapesDesObstacles(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const cat = catalogueDu(s);
  return devantUnObstacle(s, p).map(({ c, pose }) => {
    const { perception } = obstacleDe(s, pose.rangee);
    return perception ? monoStep({
      ...carte(get, 'coursePerception', c.h.id, { obstacle: pose.uid }), label: t('step.course.percevoir', { nom: nomDe(c.h) }), ...testDe(get, c.h),
      test: { skill: { id: 'perception' } }, difficulty: perception, stake: enjeu(cat),
    }, cat) : etapeDevantLObstacle(get, p, c, pose, true);
  });
}

/** Les poursuivis que `id` a rejoints et n'a pas dépassés. AA 83 l.42 */
const rejointsPar = (p: CourseEnPoints, id: string): string[] =>
  p.fuyards.filter((f) => p.positions[f.id] <= p.positions[id] && !p.depasses[id]?.includes(f.id)).map((f) => f.id);

/** Les poursuivants libres qui ont rejoint un poursuivi. */
const auContact = (s: JeuLu, p: CourseEnPoints): Coureur[] => libres(s, p, 'pursuing').filter((c) => rejointsPar(p, c.h.id).length);

/** Chaque poursuivant qui rejoint un poursuivi le charge, ou le dépasse pour un autre plus loin. Qu'aucun siège ne tient, il
 *  charge une proie que personne n'a encore chargée, une cible prioritaire de préférence, et dépasse les autres s'il en
 *  court une plus loin (valeur maison, #451). AA 83 l.42 */
function etapesDuRattrapage(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const pris: string[] = [];
  const voulues = p.policy.prioritaires ?? [];
  return auContact(s, p).map((c) => {
    const proies = rejointsPar(p, c.h.id);
    const plusLoin = p.fuyards.filter((f) => p.positions[f.id] > p.positions[c.h.id]).map((f) => f.id);
    const utile = (id: string) => !pris.includes(id) && (!voulues.length || voulues.includes(id) || !plusLoin.some((x) => voulues.includes(x)));
    const visee = proies.find((id) => utile(id) && voulues.includes(id)) ?? proies.find(utile) ?? (plusLoin.length ? undefined : proies[0]);
    if (visee !== undefined) pris.push(visee);
    return choiceStep({
      ...carte(get, 'courseRattrapage', c.h.id), actorId: c.h.id, label: t('step.course.rattrapage', { nom: nomDe(c.h) }),
      options: [
        ...proies.map((id) => ({ key: `charger:${id}`, label: t('opt.course.charger', { nom: nomDe(coureur(get, id).h) }), detail: t('opt.course.chargerDetail') })),
        ...(plusLoin.length ? [{ key: 'depasser', label: t('opt.course.depasser'), detail: t('opt.course.depasserDetail') }] : []),
      ],
      defaultChoice: visee === undefined ? 'depasser' : `charger:${visee}`, stakeRule: { category: 'regles', id: 'poursuite' },
    });
  });
}

/** Les objets de `h` dont la règle fait un Obstacle. AA 83 l.62-64 */
const objetsALacher = (s: JeuLu, h: Combatant): ItemInstance[] =>
  objetsAuMonde(h).filter((i) => i.trappingId !== undefined && regleLue(s).obstacles.some((o) => o.objets?.some((id) => id === i.trappingId)));

/** La Difficulté de trouver sur place de quoi faire un Obstacle, `undefined` où c'est impossible. AA 83 l.62-67 */
const trouverUnObstacle = (s: JeuLu, p: CourseEnPoints): Difficulty | undefined => environnementDe(regleLue(s), milieux(s, p), catalogueDu(s)).trouver;

/** Les poursuivis que nul n'a rejoints et qui peuvent jeter un Obstacle sur la route des leurs ; qu'aucun siège ne tient,
 *  celui que l'on serre à un point (valeur maison, #451). AA 83 l.62-64 */
const quiPeutCreer = (s: JeuLu, p: CourseEnPoints): Coureur[] =>
  libres(s, p, 'fleeing').filter((c) => ecartAuPlusProche(p, c.h.id) > 0 && (trouverUnObstacle(s, p) || objetsALacher(s, c.h).length) && (jetSurfaced(s, c.h) || ecartAuPlusProche(p, c.h.id) <= 1));

/** La fenêtre où un siège choisit qui des siens crée un Obstacle, `faits` ceux qui l'ont tenté ce Round. AA 83 l.62-64 */
function etapeQuiCree(get: Get, p: CourseEnPoints, siens: readonly Coureur[], faits: readonly string[]): BuiltCascadeStep | undefined {
  const s = get();
  const restants = siens.filter((c) => !faits.includes(c.h.id));
  if (!restants.length) return undefined;
  const cat = catalogueDu(s);
  const offres = restants.flatMap(({ h }) => [
    ...objetsALacher(s, h).map((i) => ({ key: `lacher:${h.id}:${i.uid}`, label: t('opt.course.lacher', { nom: nomDe(h), objet: itemLabel(i, cat) }) })),
    ...(trouverUnObstacle(s, p) ? [{ key: `chercher:${h.id}`, label: t('opt.course.chercher', { nom: nomDe(h) }) }] : []),
  ]);
  return choiceStep({
    ...carte(get, 'courseCreer', restants[0].h.id, { siens: siens.map((c) => c.h.id), faits: [...faits] }), actorId: restants[0].h.id, label: t('step.course.creer'),
    options: [{ key: 'rien', label: t('opt.course.rien') }, ...offres], defaultChoice: jetSurfaced(s, restants[0].h) ? 'rien' : offres[0].key,
    stakeRule: { category: 'regles', id: 'poursuite' },
  });
}

function etapesDeCreation(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const parSiege = new Map<number | string, Coureur[]>();
  for (const c of quiPeutCreer(s, p)) {
    const cle = jetSurfaced(s, c.h) ? siegeDe(s, c.h.id) : c.h.id;
    parSiege.set(cle, [...(parSiege.get(cle) ?? []), c]);
  }
  return [...parSiege.values()].map((siens) => etapeQuiCree(get, p, siens, []));
}

/** Les coureurs dont ce Round de course exige un Test de Résistance, de chaque bête qu'ils mènent ou d'eux-mêmes à pied. AA 83 l.74-112 */
const essouffles = (s: JeuLu, p: CourseEnPoints) => libres(s, p).flatMap((c) => {
  const epreuve = epreuveDEpuisement(regleLue(s).epuisement[c.allure], p.foulees[c.h.id] ?? 0);
  return epreuve ? (c.allure === 'aPied' ? [c.h] : c.betes).map((corps) => ({ c, corps, epreuve })) : [];
});

function etapesDEpuisement(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const cat = catalogueDu(s);
  return essouffles(s, p).map(({ c, corps, epreuve }) => {
    const pire: ModLine[] = epreuve.mod ? [{ label: t('ecran.jet.longueCourse'), value: epreuve.mod, famille: 'circonstance', ref: { category: 'regles', id: 'poursuite' } }] : [];
    return monoStep({
      ...carte(get, 'courseEpuisement', c.h.id, { subi: true, ...(corps === c.h ? {} : { beteLiee: corps.id }) }), ...(c.betes.length > 1 ? { id: idDansLaSequence(get, `courseEpuisement-${corps.id}`) } : {}),
      label: t('step.course.epuisement', { nom: nomDe(corps) }), ...testDe(get, corps, { surLaCible: pire }),
      test: { skill: { id: 'resistance' } }, difficulty: epreuve.difficulty, stake: enjeu(cat),
    }, cat);
  });
}

/** Le Test de la Fuite, qui dit l'avance du fuyard ; le coup reçu l'y aide. AA 83 l.123 */
function etapesDeLaRupture(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const cat = catalogueDu(s);
  const { id, coup } = garanti(p.rompu, 'poursuite', 'fuyard au départ');
  const c = coureur(get, id);
  const surLeDR: LigneDeDR[] = [
    ...drDePoursuite(s, c.h, c.role, c.skill),
    ...(coup ? [{ label: t('ecran.jet.coupRecu'), dr: DR_DU_COUP_RECU, famille: 'circonstance' as const, ref: { category: 'regles' as const, id: 'poursuite' } }] : []),
  ];
  return [monoStep({
    ...carte(get, 'courseRupture', id), label: t('step.course.rupture', { nom: nomDe(c.h) }), ...testDe(get, c.h, { surLeDR: () => surLeDR }), contexte: CONTEXTE_DE_LA_COURSE[c.role], test: { skill: { id: c.skill } },
    difficulty: difficulteDeCourse(s, c, mouvementDe(s, c)), stake: enjeu(cat),
  }, cat)];
}

/** Qui mène l'attelage de la course, parmi ses occupants qui le peuvent ; le cocher proposé en porte le choix. AA 83 l.25 */
function etapeDesRenes(get: Get, p: CourseEnPoints): BuiltCascadeStep | undefined {
  const s = get();
  const { cocher } = garanti(p.attelage, 'poursuite', 'attelage de la course');
  return choiceStep({
    ...carte(get, 'courseAttelage', cocher), actorId: cocher, label: t('step.course.renes'),
    options: cochers(s, occupants(s, p)).map((h) => ({ key: h.id, label: nomDe(h), detail: t('opt.course.renesDetail', { valeur: testValue(h, CONDUITE_D_ATTELAGE, undefined, catalogueDu(s)) }) })),
    defaultChoice: cocher, stakeRule: { category: 'regles', id: 'poursuite' },
  });
}

/** Le véhicule de la course `p`, endommagé et jamais forcé, que son cocher mène au pas. EDOC 044 l.99 */
const vehiculeRetenu = (s: JeuLu, p: CourseEnPoints): Combatant | undefined =>
  (p.attelage && s.travelPlan && vehiculeAuPas(s.travelPlan, catalogueDu(s)) && !vehiculeForce(s.travelPlan, catalogueDu(s)) ? s.travelPlan.vehicle : undefined);

/** Le coureur `id` est-il tenu au pas, par sa bête ou par son véhicule ? AA 83 l.76 ; EDOC 044 l.93 */
const auPas = (s: JeuLu, p: CourseEnPoints, id: string): boolean => p.auPas.includes(id) || (p.attelage?.cocher === id && !!vehiculeRetenu(s, p));

/** Le cocher ménage son véhicule endommagé, ou le lance au prix que dit son État (`allurePayee`). EDOC 044 l.99 */
function etapeDeLAllure(get: Get, p: CourseEnPoints): BuiltCascadeStep | undefined {
  const s = get();
  const { cocher } = garanti(p.attelage, 'poursuite', 'attelage de la course');
  const vehicule = garanti(vehiculeRetenu(s, p), cocher, 'véhicule endommagé');
  return choiceStep({
    ...carte(get, 'courseAllure', cocher), actorId: cocher, label: t('step.course.allure', { vehicule: nomDe(vehicule) }),
    options: [{ key: 'pas', label: t('opt.course.resterAuPas') }, { key: 'forcer', label: allurePayee(vehicule, t('opt.course.forcer'), catalogueDu(s)) }],
    defaultChoice: 'pas', stakeRule: { category: 'regles', id: 'poursuite' },
  });
}

/** Ce que chaque phase ouvre, et ce qui la rend due. */
const FENETRES: Record<Phase, { due: (s: JeuLu, p: CourseEnPoints) => boolean; etapes: (get: Get, p: CourseEnPoints) => (BuiltCascadeStep | undefined)[] }> = {
  attelage: {
    due: (s, p) => { const [cocher, ...autres] = occupants(s, p); return !!cocher && jetSurfaced(s, cocher) && cochers(s, autres).length > 0; },
    etapes: (get, p) => [etapeDesRenes(get, p)],
  },
  rupture: { due: () => false, etapes: etapesDeLaRupture },
  tirage: { due: () => false, etapes: etapesDeLaRoute },
  allure: {
    due: (s, p) => !!vehiculeRetenu(s, p) && !p.auPas.includes(p.attelage!.cocher) && libres(s, p).some((c) => c.h.id === p.attelage!.cocher && jetSurfaced(s, c.h)),
    etapes: (get, p) => [etapeDeLAllure(get, p)],
  },
  course: { due: () => true, etapes: etapesDeLaCourse },
  obstacles: { due: (s, p) => devantUnObstacle(s, p).length > 0, etapes: etapesDesObstacles },
  rattrapage: { due: (s, p) => auContact(s, p).length > 0, etapes: etapesDuRattrapage },
  creation: { due: (s, p) => p.round > 0 && quiPeutCreer(s, p).length > 0, etapes: etapesDeCreation },
  epuisement: { due: (s, p) => essouffles(s, p).length > 0, etapes: etapesDEpuisement },
};

function manche(get: Get, { chargeUtile: p }: SequenceState<CourseEnPoints>): SequenceRound<CourseEnPoints> | undefined {
  const steps = FENETRES[p.phase].etapes(get, p).filter((e) => e !== undefined);
  return steps.length ? {
    title: stepPrecision(p.round ? t('pursuit.titreRound', { n: p.round }) : t('pursuit.titreFuite'), t('pursuit.titreDistance', { distance: distanceDeLaCourse(p), evasion: p.evasion })), icon: 'voyage/a-pied', steps,
  } : undefined;
}

// ── LA CLÔTURE ───────────────────────────────────────────────────────────────────────────────────

/** Les coureurs que la course perd : les morts, les poursuivants qui ne peuvent plus courir, et les poursuivis assez loin de
 *  tous ceux qui ne les ont pas dépassés, échappés. AA 83 l.7-24, l.42 */
function sorties(s: JeuLu, p: CourseEnPoints, log: EntreeDuJournal[]): CourseEnPoints {
  const cat = catalogueDu(s);
  const vivants = (role: RoleDansLaPoursuite) => camp(s, p, role);
  const poursuivants = vivants('pursuing').filter((c) => !horsDeCourse(c, cat)).map((c) => c.h.id);
  const q: CourseEnPoints = { ...p, poursuivants: p.poursuivants.filter((c) => poursuivants.includes(c.id)), fuyards: p.fuyards.filter((f) => vivants('fleeing').some((c) => c.h.id === f.id)) };
  const echappes = q.fuyards.filter((f) => ecartAuPlusProche(q, f.id) >= q.evasion);
  if (!echappes.length) return q;
  const fuyards = q.fuyards.filter((f) => !echappes.includes(f));
  if (fuyards.length) log.push(...porteurs(s, p, echappes).map((h) => entreeDeGeste({ id: h.id, nom: nomDe(h) }, { verbe: 'laisserLesSiens' })));
  return { ...q, fuyards, abandonnes: [...q.abandonnes, ...echappes.map(({ id }) => ({ id }))] };
}

/** L'issue d'une course sans poursuivi : ceux qui ont échappé, ceux que chacun a chargés. AA 83 l.7, l.42 */
function issueDe(p: CourseEnPoints): SequenceVerdict<CourseEnPoints> & { suite: 'fin' } {
  const chargees = p.abandonnes.filter((x) => x.face !== undefined);
  const echappes = p.abandonnes.filter((x) => x.face === undefined);
  if (echappes.length) return { suite: 'fin', issue: 'escaped', chargeUtile: { ...p, fuyards: echappes.map(({ id }) => ({ id })), abandonnes: chargees } };
  return {
    suite: 'fin', issue: 'caught',
    chargeUtile: { ...p, fuyards: [...new Set(chargees.map((x) => x.id))].map((id) => ({ id })), poursuivants: [...chargees.map((x) => ({ id: x.face! })), ...p.poursuivants], abandonnes: [] },
  };
}

/** Clôt une fenêtre : ce qui reste à courir se court jusqu'au prochain Obstacle, puis la première phase due du Round s'ouvre,
 *  sinon le Round suivant, jusqu'à ce qu'aucun poursuivi ne coure plus. AA 83 l.7-48, AA 83 l.50-56 */
function clore({ get, seq, mancheClose }: SequenceCloseCtx<CourseEnPoints>): SequenceVerdict<CourseEnPoints> {
  const s = get();
  const log: EntreeDuJournal[] = [];
  let p = seq.chargeUtile;
  if (p.phase === 'attelage') return { suite: 'poursuivre', chargeUtile: partir(s, p) };
  if (p.phase === 'tirage') return { suite: 'poursuivre', chargeUtile: courir(s, semerLaRoute(s, p, mancheClose)) };
  if (p.phase === 'allure') return { suite: 'poursuivre', chargeUtile: { ...p, phase: 'course' } };
  if (p.phase === 'course' || p.phase === 'obstacles') {
    const deplaces = libres(s, p).map((c) => c.h.id).filter((id) => !p.arretes.includes(id));
    p = avancerLesCoureurs(p, deplaces);
    if (FENETRES.obstacles.due(s, p)) return { suite: 'poursuivre', chargeUtile: { ...p, phase: 'obstacles' } };
    log.push(entreeDeCompte({
      flux: 'poursuite', quoi: 'distances', round: p.round, evasion: p.evasion,
      distances: camp(s, p, 'fleeing').map(({ h }) => ({ qui: { id: h.id, nom: nomDe(h) }, distance: Math.max(0, Math.min(p.evasion, ecartAuPlusProche(p, h.id))) })),
    }));
  }
  const depuis = Math.max(PHASES.indexOf('obstacles'), PHASES.indexOf(p.phase));
  for (const phase of PHASES.slice(depuis + 1)) {
    p = sorties(s, p, log);
    if (!p.fuyards.length) return { ...issueDe(p), log };
    if (FENETRES[phase].due(s, p)) return { suite: 'poursuivre', chargeUtile: { ...p, phase }, log };
  }
  p = sorties(s, p, log);
  if (!p.fuyards.length) return { ...issueDe(p), log };
  return { suite: 'poursuivre', chargeUtile: ouvrirLeRound(s, p, p.round + 1), log };
}

/** Le groupe et ses montures laissent à la course, hors d'une bataille, ce qui ne sort pas d'une rencontre ; le véhicule possédé
 *  garde ce qu'elle lui a fait (`finirAPied`). LDB 16 l.35, l.66 */
function sortirDeLaCourse(get: Get, set: Set, p: CourseEnPoints): void {
  const s = get();
  const cat = catalogueDu(s);
  const duGroupe = new Set(s.party.map((h) => h.id));
  const applique: EntreeDuJournal[] = [];
  for (const h of porteurs(s, p, [...p.fuyards, ...p.poursuivants, ...p.abandonnes].filter((c) => duGroupe.has(c.id)))) {
    for (const bete of coureurDe(s, p, h).betes) Object.assign(bete, carryOverState(bete, applique, cat));
  }
  set(touchActors(get()));
  if (p.attelage) finirAPied(get, set);
  const sorties = new Map(get().party.map((h) => [h.id, sortieDeRencontre(h, h, applique, cat)]));
  set(ecrireActeur(get(), [...duGroupe], (h) => sorties.get(h.id) ?? h));
  if (applique.length) get().ecrireAuJournal(applique);
}

/** La course rendue à qui l'a ouverte : ses figurants en sortent, et les passagers partagent le sort de leur cocher. */
function rendre(p: CourseEnPoints): CourseEnPoints {
  const { cocher, passagers = [] } = p.attelage ?? {};
  const avecEux = <T extends { id: string }>(cs: T[]): T[] => cs.flatMap((c) => (c.id === cocher ? [c, ...passagers.map((id) => ({ ...c, id }))] : [c]));
  return {
    ...p, fuyards: avecEux(p.fuyards), poursuivants: avecEux(p.poursuivants),
    abandonnes: avecEux(p.abandonnes).flatMap((x) => (x.face === cocher && cocher !== undefined ? [x, ...passagers.map((face) => ({ ...x, face }))] : [x])),
    ...(p.fiches ? { fiches: p.fiches.filter((f) => !p.figurants.includes(f.id)) } : {}),
  };
}

const denouer: NonNullable<SequenceDef<CourseEnPoints>['denouer']> = (get, set, seq, issue) => {
  const p = seq.chargeUtile;
  for (const h of porteurs(get(), p, Object.keys(p.enlises).map((id) => ({ id })))) {
    for (const c of [h, ...coureurDe(get(), p, h).betes]) reprendreSonSouffle(c, REGLE);
  }
  set(touchActors(get()));
  if (!get().battle) sortirDeLaCourse(get, set, p);
  FIN_DE_POURSUITE.denouer(get, set, { ...seq, chargeUtile: rendre(p) }, issue);
};

// ── LES APPLIERS ─────────────────────────────────────────────────────────────────────────────────

/** Les coureurs que l'étape nomme sous `cle`. */
const idsDe = (step: CascadeStep, cle: 'siens' | 'faits'): string[] => garanti(step.meta?.[cle], step.id, cle);

/** Le coureur que porte l'étape. */
const idDuCoureur = (step: CascadeStep): string => garanti(step.meta?.coureur, step.id, 'coureur de l’étape');

/** L'Obstacle que porte l'étape, `undefined` quand un autre coureur vient de le défaire. */
const poseDe = (p: CourseEnPoints, step: CascadeStep): ObstaclePose | undefined => p.obstacles.find((o) => o.uid === step.meta?.obstacle);

/** Le coureur a l'Obstacle `uid` derrière lui. */
const passer = (get: Get, set: Set, id: string, uid: number): void =>
  changer(get, set, (p) => ({ obstacles: p.obstacles.map((o) => (o.uid === uid ? { ...o, passes: [...o.passes, id] } : o)) }));

const arreter = (get: Get, set: Set, id: string): void => changer(get, set, (p) => ({ arretes: [...p.arretes, id] }));

/** Un Round sans courir rompt l'élan de `id`. AA 83 l.72-74 */
const souffler = (get: Get, set: Set, id: string): void => changer(get, set, (p) => ({ foulees: sans(p.foulees, id) }));

/** Pose l'Obstacle `rangee` à la position `position`, `passes` l'ayant derrière eux. */
const poser = (get: Get, set: Set, rangee: string, position: number, passes: readonly string[]): void =>
  changer(get, set, (p) => ({ obstacles: [...p.obstacles, { uid: p.prochain, rangee, position, passes: [...passes] }], prochain: p.prochain + 1 }));

/** Les étapes à insérer, celles que la porte a montées. */
const inserer = (...etapes: (BuiltCascadeStep | undefined)[]): BuiltCascadeStep[] => etapes.filter((e) => e !== undefined);

/** Le véhicule du cocher `id` subit la rangée `rangee` avec ses occupants ; ses dés tombés, la poursuite en tient compte
 *  (`suivreLAttelage`), puis `suite`. EDOC 044 l.85-105 */
function briserLeVehicule(get: Get, set: Set, id: string, rangee: string, avant: readonly EntreeDuJournal[], suite: Suite) {
  const bord = [id, ...(laCourse(get).attelage?.passagers ?? [])];
  const applique = infligerLeProbleme(get, set, garanti(get().travelPlan?.vehicle, id, 'véhicule du trajet'), porteurs(get(), laCourse(get), bord.map((x) => ({ id: x }))), rangee, avant, coureur(get, id).h);
  return { applique, suite: [{ verbe: 'suivreLAttelage', cocher: id }, ...suite] satisfies Suite };
}

/** Le Problème de véhicule `tiree` du cocher `id`, mené au pas s'il est `lent` : ce qu'il subit, ou d'abord le Test qui l'en
 *  garde. EDOC 044 l.93-105 */
function subirLeProbleme(get: Get, set: Set, step: CascadeStep, id: string, tiree: string, lent: boolean, avant: readonly EntreeDuJournal[] = []): ReturnType<CascadeApplier> {
  const s = get();
  const cat = catalogueDu(s);
  const { h } = coureur(get, id);
  const { subie, aMaitriser, dites } = suiteDuProbleme(get, garanti(s.travelPlan?.vehicle, step.id, 'véhicule du trajet'), tiree, lent);
  const reprise = aMaitriser ? monoStep({
    ...carte(get, 'courseControle', id, { subi: true, subie }), id: `${step.id}-reprise`, label: t('step.reprendreControle'), ...testDe(get, h), test: CONDUITE_D_ATTELAGE, difficulty: DIFFICULTE_DE_REPRISE, stake: enjeu(cat),
  }, cat) : undefined;
  return reprise ? { applique: [...avant, ...dites], insert: [reprise] } : briserLeVehicule(get, set, id, subie, [...avant, ...dites], step.meta?.apresSuite ?? []);
}

/** Le véhicule de `cocher`, brisé, laisse ses occupants à pied. EDOC 044 l.85-105 */
function suivreLAttelage(get: Get, set: Set, { cocher: id }: Extract<Cloture, { verbe: 'suivreLAttelage' }>): void {
  const { passagers = [] } = laCourse(get).attelage ?? {};
  const plan = garanti(get().travelPlan, id, 'trajet du véhicule');
  const cat = catalogueDu(get());
  finirAPied(get, set);
  if (vehiculeHorsDUsage(plan.vehicle, cat)) {
    changer(get, set, (p) => {
      const cle = p.fuyards.some((c) => c.id === id) ? 'fuyards' : 'poursuivants';
      return {
        [cle]: [...p[cle], ...passagers.map((x) => ({ id: x }))], aPied: [...p.aPied, id, ...passagers], attelage: undefined,
        positions: { ...p.positions, ...tableTotale(passagers, () => p.positions[id]) },
      };
    });
  }
}

/** La chute que vaut la dernière rangée du tableau de progression : à pied, À Terre ; en selle ou du véhicule, de haut, et un
 *  Échec Stupéfiant y prend le pied dans l'étrier ou tire un Problème de véhicule. AA 83 l.39 ; EDOC 043 l.43-47, EDOC 044 l.72 */
function tomber(get: Get, set: Set, step: CascadeStep, id: string, r: JetPose): { lignes: EntreeDuJournal[]; suite?: BuiltCascadeStep } {
  const s = get();
  const cat = catalogueDu(s);
  const c = coureur(get, id);
  if (c.allure === 'aPied') return { lignes: infliger(get, set, c.h, [A_TERRE]) };
  const lignes = infliger(get, set, c.h, chute(regleLue(s).chuteDeSelle));
  if (c.allure === 'attele' && laCourse(get).attelage?.cocher === id && s.travelPlan?.vehicle && stupefiant(r, cat)) {
    return { lignes, suite: tableStep({ ...carte(get, 'courseVehicule', id), id: `${step.id}-probleme-${id}`, label: t('step.problemeDeVehicule'), actorId: id, table: { tableId: TABLES_DE_VOYAGE.vehicule }, stake: enjeuDuTirage(TABLES_DE_VOYAGE.vehicule, cat) }) };
  }
  if (c.allure === 'enSelle') risquerLEtrier(get, set, c.h, c.corps, { reussi: r.success, sl: r.sl }, auPas(s, laCourse(get), id));
  return { lignes };
}

/** Le Test, celui du coureur ou d'un passant, qu'un Obstacle raté impose encore. AA 83 l.93, l.95 */
function etapeDEpreuve(get: Get, set: Set, step: CascadeStep, id: string, o: ObstacleDeCourse): BuiltCascadeStep | undefined {
  if (!o.epreuve) return undefined;
  const cat = catalogueDu(get());
  const { test: { difficulty, ...sujet }, passant } = o.epreuve;
  let qui = coureur(get, id).h;
  if (passant) {
    qui = spawnEnemy({ ref: passant.id }, `passant-${step.id}`, undefined, sourceSansDe, undefined, cat);
    changer(get, set, (p) => ({ fiches: [...(p.fiches ?? []), qui], figurants: [...p.figurants, qui.id] }));
  }
  return monoStep({ ...carte(get, 'courseEpreuve', id, { subi: true, rangee: o.id }), id: `${step.id}-epreuve`, label: dataLabel(o.label), ...testDe(get, qui), test: sujet, difficulty, stake: enjeu(cat) }, cat);
}

/** Ce que l'échec de `c` fait de l'Obstacle `pose` : il devient autre chose devant lui, en laisse un autre derrière lui, le
 *  tient arrêté, ou se passe quand même. AA 83 l.82-96 */
function defaire(get: Get, set: Set, id: string, pose: ObstaclePose, o: ObstacleDeCourse): void {
  if (!o.devient && !o.laisse) return o.bloque ? arreter(get, set, id) : passer(get, set, id, pose.uid);
  changer(get, set, (p) => ({ obstacles: p.obstacles.filter((x) => x.uid !== pose.uid) }));
  if (o.laisse) return poser(get, set, o.laisse.id, pose.position, [...pose.passes, id]);
  for (const rangee of o.devient ?? []) poser(get, set, rangee, pose.position, pose.passes);
  arreter(get, set, id);
}

/** Le Test qui déploie l'Obstacle `rangee`. AA 83 l.66 */
function etapeQuiDeploie(get: Get, step: CascadeStep, id: string, rangee: string): BuiltCascadeStep | undefined {
  const cat = catalogueDu(get());
  const { deployer } = regleLue(get());
  const { h } = coureur(get, id);
  return monoStep({
    ...carte(get, 'coursePoser', id, { rangee }), id: `${step.id}-deployer`, label: t('step.course.deployer', { nom: nomDe(h), obstacle: dataLabel(obstacleDe(get(), rangee).label) }), ...testDe(get, h),
    test: { skill: deployer.skill }, difficulty: deployer.difficulty, stake: enjeu(cat),
  }, cat);
}

/** Les appliers d'une étape à Test : son résultat jeté et le coureur qu'elle porte, ses gardes passées. */
const auTest = (jouer: (get: Get, set: Set, step: CascadeStep, r: JetPose, id: string) => ReturnType<CascadeApplier>): CascadeApplier =>
  entrepris((get, set, step) => (estJete(step.result) && courseEnPointsOf(get()) ? jouer(get, set, step, step.result, idDuCoureur(step)) : {}));

/** Le porteur de l'Empêtré que l'étape libère. */
const prisDe = (get: Get, step: CascadeStep): Combatant => garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'coureur empêtré');

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** AA 83 l.25 */
    courseAttelage: (get, set, step) => {
      const { chosen } = step;
      if (chosen !== undefined) changer(get, set, (p) => auxRenes(p, chosen));
    },
    /** EDOC 044 l.99 */
    courseAllure: (get, set, step) => {
      const vehicule = step.chosen === 'forcer' && vehiculeRetenu(get(), laCourse(get));
      if (vehicule) return { applique: infliger(get, set, vehicule, prixDeLAllure(vehicule, catalogueDu(get())).flatMap(({ flow }) => spellOps(flow, 'target'))) };
    },
    /** AA 83 l.123 */
    courseRupture: auTest((get, set, step, r, id) => {
      const s = get();
      const p = laCourse(get);
      const c = coureur(get, id);
      const rangee = rangeeDeProgression(regleLue(s), drDeProgression(r));
      changer(get, set, () => ({ positions: { ...p.positions, [id]: pointsDeLaRangee(rangee, pointsParRound(regleLue(s), mouvementDe(s, c), false)) }, rompu: undefined }));
      if (!rangee.chute) return {};
      const { lignes, suite } = tomber(get, set, step, id, r);
      return { applique: lignes, insert: inserer(suite) };
    }),
    /** Les dés de la route se lisent à la clôture (`semerLaRoute`). AA 83 l.54 */
    courseObstacle: () => ({}),
    courseDistance: () => ({}),
    /** AA 83 l.29-42 */
    courseRound: entrepris((get, set, step) => {
      const applique: EntreeDuJournal[] = [];
      const insert: BuiltCascadeStep[] = [];
      for (const { id, result } of step.participants ?? []) {
        if (!estJete(result)) continue;
        const s = get();
        const rangee = rangeeDeProgression(regleLue(s), drDeProgression(result));
        const c = coureur(get, id);
        const lent = auPas(s, laCourse(get), id);
        changer(get, set, (p) => ({
          reste: { ...p.reste, [id]: pointsDeLaRangee(rangee, pointsParRound(regleLue(s), mouvementDe(s, c), lent)) },
          foulees: lent ? sans(p.foulees, id) : { ...p.foulees, [id]: (p.foulees[id] ?? 0) + 1 },
        }));
        if (!rangee.chute) continue;
        const { lignes, suite } = tomber(get, set, step, id, result);
        applique.push(...lignes);
        insert.push(...inserer(suite));
      }
      const cocher = laCourse(get).attelage?.cocher;
      const lent = cocher !== undefined && auPas(get(), laCourse(get), cocher);
      const vehicule = cocher === undefined ? undefined : get().travelPlan?.vehicle;
      const { journal = [], probleme } = vehicule ? userLesDelais(vehicule, catalogueDu(get())) : {};
      if (cocher === undefined || !probleme) return { applique: [...applique, ...journal], insert };
      // Le véhicule que son allure forcée brise n'a plus rien à tirer. EDOC 044 l.99
      const brise = subirLeProbleme(get, set, step, cocher, probleme, lent, [...applique, ...journal]);
      return { ...brise, insert: [...insert.filter((e) => e.kind !== 'courseVehicule'), ...(brise?.insert ?? [])] };
    }),
    /** AA 83 l.47-49 ; un pion par Round de l'État qui se cumule (Sonné, #6156) */
    courseRelevement: (get, set, step) => {
      const cat = catalogueDu(get());
      const { h, corps } = coureur(get, idDuCoureur(step));
      const applique = [...new Set([h, corps])].flatMap((c) => entraves(c, cat).flatMap((e) => (isConditionLocked(e, c, cat) ? [] : retirerLEtat(c, e.id, entreeDe('etats', e.id, cat)?.perStack ? 1 : 'tous', cat, { entite: REGLE }))));
      set(touchActors(get()));
      souffler(get, set, h.id);
      return { applique };
    },
    /** AA 83 l.47-49, AA 83 l.88 */
    courseLiberation: auTest((get, set, step, r, id) => {
      const s = get();
      const cat = catalogueDu(s);
      souffler(get, set, id);
      const applique = issueDeLaRecuperation(get, set, prisDe(get, step), { ...step, result: r });
      set(touchActors(get()));
      const enlise = laCourse(get).enlises[id];
      if (!enlise) return { applique };
      const o = obstacleDe(s, enlise.rangee);
      const { enlisement } = o;
      const pris = prisDe(get, step);
      if (!enlisement || !prise(pris, cat)) {
        reprendreSonSouffle(pris, REGLE);
        set(touchActors(get()));
        changer(get, set, (p) => ({ enlises: sans(p.enlises, id) }));
        return { applique };
      }
      const rounds = enlise.rounds + 1;
      changer(get, set, (p) => ({ enlises: { ...p.enlises, [id]: { ...enlise, rounds } } }));
      if (rounds < enlisement.rounds) {
        return { applique, insert: inserer(dieStep({ ...carte(get, 'courseEtreinte', id), id: `${step.id}-etreinte`, label: t('step.course.etreinte', { nom: nomDe(pris) }), actorId: pris.id, spec: enlisement.parRound, stake: enjeu(cat) })) };
      }
      const noyade = suffocationTick(pris, cat);
      if (noyade.length) {
        set(touchActors(get()));
        return { applique: [...applique, ...noyade] };
      }
      const { difficulty, ...sujet } = enlisement.epreuve;
      return { applique, insert: inserer(monoStep({ ...carte(get, 'courseCalme', id, { subi: true, rangee: o.id }), id: `${step.id}-calme`, label: t('step.course.calme', { nom: nomDe(pris) }), ...testDe(get, pris), test: sujet, difficulty, stake: enjeu(cat) }, cat)) };
    }),
    /** AA 83 l.88 */
    courseEtreinte: (get, set, step) => {
      resserrerLEtreinte(prisDe(get, step), COND.empetre, garanti(step.de?.result, step.id, 'dé de l’étreinte').total);
      set(touchActors(get()));
    },
    /** AA 83 l.88 */
    courseCalme: auTest((get, _set, step, r) => {
      if (r.success) return {};
      const cat = catalogueDu(get());
      const o = obstacleDe(get(), garanti(step.meta?.rangee, step.id, 'rangée'));
      const { difficulty, ...sujet } = garanti(o.enlisement, o.id, 'enlisement').noyade.test;
      const pris = prisDe(get, step);
      return { insert: inserer(monoStep({ ...carte(get, 'courseNoyade', garanti(step.meta?.coureur, step.id, 'coureur de l’étape'), { subi: true, rangee: o.id }), id: `${step.id}-noyade`, label: t('step.course.noyade', { nom: nomDe(pris) }), ...testDe(get, pris), test: sujet, difficulty, stake: enjeu(cat) }, cat)) };
    }),
    /** AA 83 l.88 */
    courseNoyade: auTest((get, set, step, r) => {
      if (r.success) return {};
      const o = obstacleDe(get(), garanti(step.meta?.rangee, step.id, 'rangée'));
      return { applique: infliger(get, set, prisDe(get, step), garanti(o.enlisement, o.id, 'enlisement').noyade.echec, dataLabel(o.label)) };
    }),
    /** EDOC 044 l.72-105 */
    courseVehicule: (get, set, step) => {
      const tiree = step.table?.result;
      const id = idDuCoureur(step);
      if (tiree) return subirLeProbleme(get, set, step, id, tiree.id, auPas(get(), laCourse(get), id));
    },
    /** EDOC 044 l.103 */
    courseControle: auTest((get, set, step, r, id) => (r.success ? {} : briserLeVehicule(get, set, id, garanti(step.meta?.subie, step.id, 'rangée subie'), [], step.meta?.apresSuite ?? []))),
    /** AA 83 l.54-56 */
    coursePerception: auTest((get, _set, step, r, id) => {
      const p = laCourse(get);
      const pose = poseDe(p, step);
      return pose ? { insert: inserer(etapeDevantLObstacle(get, p, coureur(get, id), pose, r.success)) } : {};
    }),
    /** AA 83 l.54-56 */
    courseDevantLObstacle: (get, set, step) => {
      const pose = poseDe(laCourse(get), step);
      const id = idDuCoureur(step);
      if (!pose) return;
      if (step.chosen === 'negocier') return { insert: inserer(etapeQuiNegocie(get, coureur(get, id), pose, true)) };
      if (step.chosen === 'contourner') {
        passer(get, set, id, pose.uid);
        changer(get, set, (p) => ({ reste: { ...p.reste, [id]: 0 } }));
      } else arreter(get, set, id);
    },
    /** AA 83 l.56-58, l.82-96 */
    courseFranchir: auTest((get, set, step, r, id) => {
      const s = get();
      const cat = catalogueDu(s);
      const pose = poseDe(laCourse(get), step);
      if (!pose) return {};
      if (r.success) return void passer(get, set, id, pose.uid);
      const o = obstacleDe(s, pose.rangee);
      const applique = subirLObstacle(get, set, id, [...o.echec, ...(impressionnant(r, cat) ? o.pireEchec ?? [] : [])], dataLabel(o.label));
      const { h } = coureur(get, id);
      if (o.siBlesse && h.wounds.current < h.wounds.max) applique.push(...infliger(get, set, h, o.siBlesse, dataLabel(o.label)));
      if (o.enlisement) changer(get, set, (p) => ({ enlises: { ...p.enlises, [id]: { rangee: o.id, rounds: 0 } } }));
      defaire(get, set, id, pose, o);
      return {
        applique,
        insert: inserer(
          etapeDEpreuve(get, set, step, id, o),
          o.casse && dieStep({ ...carte(get, 'courseCasse', id), id: `${step.id}-casse`, label: t('step.course.casse'), actorId: id, spec: o.casse, stake: enjeu(cat) }),
        ),
      };
    }),
    /** AA 83 l.93, l.95 */
    courseEpreuve: auTest((get, set, step, r) => {
      if (r.success) return {};
      const o = obstacleDe(get(), garanti(step.meta?.rangee, step.id, 'rangée'));
      return { applique: infliger(get, set, garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'porteur de l’épreuve'), o.epreuve?.echec ?? [], dataLabel(o.label)) };
    }),
    /** AA 83 l.88 */
    courseCasse: (_get, _set, step) => ({ applique: [entreeDeCompte({ flux: 'poursuite', quoi: 'casse', unites: garanti(step.de?.result, step.id, 'dé de la casse').total })] }),
    /** AA 83 l.42 ; LDB 15 l.94 */
    courseRattrapage: (get, set, step) => {
      const id = idDuCoureur(step);
      const p = laCourse(get);
      const { h } = coureur(get, id);
      const dire = (choix: 'affronter' | 'ignorer', proie: string) => {
        const c = garanti(porteurParId(get(), proie), proie, 'poursuivi');
        return entreeDeGeste({ id, nom: nomDe(h) }, { verbe: 'poursuite', choix, camp: jetSurfaced(get(), h) ? 'groupe' : 'adversaires', retardataire: { id: proie, nom: nomDe(c) } });
      };
      if (step.chosen?.startsWith('charger:')) {
        const proie = step.chosen.slice('charger:'.length);
        changer(get, set, () => ({ fuyards: p.fuyards.filter((c) => c.id !== proie), poursuivants: p.poursuivants.filter((c) => c.id !== id), abandonnes: [...p.abandonnes, { id: proie, face: id }] }));
        return { applique: [dire('affronter', proie)] };
      }
      const passes = rejointsPar(p, id);
      changer(get, set, () => ({ depasses: { ...p.depasses, [id]: [...(p.depasses[id] ?? []), ...passes] } }));
      return { applique: passes.map((proie) => dire('ignorer', proie)) };
    },
    /** AA 83 l.62-69 */
    courseCreer: (get, set, step) => {
      const [geste, id, uid] = (step.chosen ?? 'rien').split(':');
      if (geste === 'rien') return;
      const s = get();
      const cat = catalogueDu(s);
      const c = coureur(get, id);
      const siens = idsDe(step, 'siens').map((x) => coureur(get, x));
      const autres = etapeQuiCree(get, laCourse(get), siens, [...idsDe(step, 'faits'), id]);
      const encore = autres && { ...autres, id: `${step.id}-puis` };
      if (geste === 'chercher') {
        return {
          insert: inserer(monoStep({
            ...carte(get, 'courseChercher', id), id: `${step.id}-chercher`, label: t('step.course.chercher', { nom: nomDe(c.h) }), ...testDe(get, c.h), test: { skill: { id: 'perception' } },
            difficulty: garanti(trouverUnObstacle(s, laCourse(get)), step.id, 'Difficulté de trouver un Obstacle'), stake: enjeu(cat),
          }, cat), encore),
        };
      }
      const objet = garanti(c.h.items?.find((i) => i.uid === uid), uid, 'objet lâché');
      const rangee = garanti(regleLue(s).obstacles.find((o) => o.objets?.some((x) => x === objet.trappingId)), uid, 'Obstacle de l’objet').id;
      const applique: EntreeDuJournal[] = [];
      retirerLesUnites(c.h, { [uid]: 1 }, applique, { entite: REGLE }, cat);
      set(touchActors(get()));
      return { applique, insert: inserer(etapeQuiDeploie(get, step, id, rangee), encore) };
    },
    /** AA 83 l.62-69 */
    courseChercher: auTest((get, _set, step, r, id) => {
      const s = get();
      const possibles = obstaclesPossibles(regleLue(s), milieux(s, laCourse(get)), catalogueDu(s));
      if (!r.success || !possibles.length) return {};
      return { insert: inserer(dieStep({
        ...carte(get, 'courseTrouver', id), id: `${step.id}-trouver`, label: t('step.course.trouver', { nom: nomDe(coureur(get, id).h) }), actorId: id,
        spec: { n: 1, sides: possibles.length }, stake: enjeu(catalogueDu(s)),
      })) };
    }),
    /** AA 83 l.64 */
    courseTrouver: (get, _set, step) => {
      const s = get();
      const trouve = obstaclesPossibles(regleLue(s), milieux(s, laCourse(get)), catalogueDu(s))[garanti(step.de?.result, step.id, 'dé de la trouvaille').total - 1];
      return { insert: inserer(etapeQuiDeploie(get, step, idDuCoureur(step), trouve.id)) };
    },
    /** AA 83 l.66 */
    coursePoser: auTest((get, set, step, r, id) => {
      const s = get();
      const p = laCourse(get);
      const position = p.positions[id];
      if (r.success) return void poser(get, set, garanti(step.meta?.rangee, step.id, 'rangée'), position, Object.keys(p.positions).filter((x) => p.positions[x] >= position));
      const { deployer } = regleLue(s);
      changer(get, set, () => ({ positions: { ...p.positions, [id]: position - deployer.recul } }));
      return { applique: impressionnant(r, catalogueDu(s)) ? infliger(get, set, coureur(get, id).h, deployer.pireEchec) : [] };
    }),
    /** AA 83 l.76 ; EDOC 044 l.72 */
    courseEpuisement: auTest((get, set, step, r, id) => {
      if (r.success) return {};
      const s = get();
      const cat = catalogueDu(s);
      const { relancer, epuisement: { betes } } = regleLue(s);
      const { h, skill, allure } = coureur(get, id);
      const bete = step.meta?.beteLiee !== undefined;
      const corps = garanti(porteurParId(s, step.meta?.beteLiee ?? h.id), step.id, 'coureur éprouvé');
      const applique = infliger(get, set, corps, [
        { op: 'condition', id: { id: COND.extenue }, value: 1 }, ...(bete && impressionnant(r, cat) ? betes.pireEchec : []), ...(bete && stupefiant(r, cat) ? betes.stupefiant : []),
      ]);
      if (!bete || auPas(s, laCourse(get), id)) return { applique };
      const autre = competenceDe(s, allure === 'enSelle' ? 'a-l-attelage' : 'en-selle');
      const persuader = monoStep({
        ...carte(get, 'courseRelancer', id), id: `${step.id}-relancer`, label: t('step.course.relancer', { nom: nomDe(corps) }), ...testDe(get, coureur(get, id).h),
        test: voiesDuTestAuChoix(relancer).filter(({ test }) => test.skill?.id === skill || test.skill?.id !== autre), difficulty: relancer.difficulty, stake: enjeu(cat),
      }, cat);
      return { applique, insert: inserer(persuader) };
    }),
    /** AA 83 l.76 */
    courseRelancer: auTest((get, set, _step, r, id) => {
      if (r.success) return {};
      changer(get, set, (p) => ({ auPas: [...p.auPas, id] }));
      const { h } = coureur(get, id);
      return { applique: [entreeDeGeste({ id, nom: nomDe(h) }, { verbe: 'repasserAuPas' })] };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { suivreLAttelage },
  sequences: {
    [POURSUITE_COMPLEXE]: { manche, clore, ...FIN_DE_POURSUITE, denouer },
  },
} satisfies FragmentDeTables;
