/**
 * LES COUREURS D'UNE POURSUITE : qui court pour chaque camp, le siège qui le tient, son Mouvement et son Test, et le
 * dénouement que joue la règle de l'édition, par sa Distance (`pursuitFlow.ts`) ou par ses Obstacles
 * (`poursuiteParObstacles.ts`). LDB 15 l.88-108 ; CRB 032 l.79-126 ; MyEdO/game#7389
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs';
import { catalogueDu } from '../engine/catalogueDu';
import { cadenceAuto } from '../engine/cadence';
import { apportsDePoursuite } from '../engine/combatFeatures/dispatch';
import { effectiveMovement } from '../engine/encumbrance';
import type { RNG } from '../engine/dice';
import { campDuJet, entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { trouveDans } from '../engine/milieux';
import { nomDe } from '../engine/nom';
import { heroCombatMount } from '../engine/mountTravel';
import type { IssueDePoursuite, PursuitFoe, VerdictDePoursuite } from '../engine/pursuit';
import { campOf } from '../engine/relations';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { TestDesigne } from '../engine/skills';
import { rollTest, type TestResult } from '../engine/tests';
import { vehicleTravel } from '../engine/travel';
import type { Combatant, Difficulty, LigneDeDR } from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { battleRng } from './battleRng';
import { rollBatchParticipant } from './cascade';
import { jouerLesClotures } from './combatEffects';
import { porteurDuFlow } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { porteurParId } from './monde/combatants';
import { projeterLaBete } from './monde/spawn';
import { mountOf } from './mount';
import type { BatchParticipant, Cloture } from './pendings';
import { rollStep } from './rollSeam';
import type { SequenceDef } from './sequenceContract';
import { jetSurfaced } from './sieges';
import { ouSeTient } from './worldMap';

/** La partie que lit une poursuite, à son catalogue. */
export type JeuLu = Jeu & Partial<CatalogueDeLaPartie>;

/** Un coureur : un porteur de l'état, lu par son `id` (`porteurParId`), ou le figurant que porte sa fiche projetée ; `teste`, le
 *  Test qui lui tient lieu de Test de Mouvement. */
export interface CoureurDePoursuite { id: string; figurant?: PursuitFoe; teste?: TestDesigne }

/** Ce que joue le dénouement d'une poursuite, sur son verdict (`VerdictDePoursuite`). */
export type SuiteDePoursuite = ClotureDePoursuite extends infer C ? C extends ClotureDePoursuite ? Omit<C, 'verdict'> : never : never;
type ClotureDePoursuite = Extract<Cloture, { verdict: VerdictDePoursuite }>;

/** Les deux camps d'une poursuite, et ce que joue son dénouement. */
export interface CampsDePoursuite {
  /** Les coureurs encore en course de chaque camp. */
  fuyards: CoureurDePoursuite[];
  poursuivants: CoureurDePoursuite[];
  /** Les poursuivis sortis de la course avant son terme : laissés derrière, chacun face au poursuivant qui s'est arrêté
   *  pour lui (LDB 15 l.94), ou échappés sans les leurs (CRB 032 l.124). */
  abandonnes: VerdictDePoursuite['abandonnes'];
  /** La Compétence de Mouvement à pied. */
  skill: string;
  suite?: SuiteDePoursuite;
}

/** Difficulté d'un Test de Mouvement de poursuite : aucun livre n'en pose. LDB 15 l.92 ; CRB 032 l.81 */
export const DIFFICULTE_DE_LA_COURSE: Difficulty = 'intermediaire';

/** Les porteurs des coureurs `camp`, morts exclus. */
export const porteurs = (s: JeuLu, camp: readonly CoureurDePoursuite[]): Combatant[] =>
  camp.flatMap((c) => (c.figurant ? [] : garanti(porteurParId(s, c.id), c.id, 'coureur'))).filter((h) => !h.dead);

/** Un siège tient-il un coureur de `camp` (`jetSurfaced`) : c'est lui qui décide pour ce camp. LDB 15 l.94 */
export const tenuParUnSiege = (s: JeuLu, camp: readonly CoureurDePoursuite[]): boolean => porteurs(s, camp).some((h) => jetSurfaced(s, h));

/** Le rôle du camp que tient un siège dans la poursuite `p`, la fuite s'ils en tiennent un chacun ; sans siège, celui du
 *  camp du groupe. */
export const roleDansLaPoursuite = (s: JeuLu, p: Pick<CampsDePoursuite, 'fuyards' | 'poursuivants'>): RoleDansLaPoursuite =>
  (tenuParUnSiege(s, p.fuyards) || (!tenuParUnSiege(s, p.poursuivants) && porteurs(s, p.fuyards).some((h) => campOf(h) === 'groupe')) ? 'fleeing' : 'pursuing');

/** La Compétence du Test `cle` de la règle de la poursuite. LDB 15 l.92 */
const competenceDe = (s: JeuLu, cle: Parameters<typeof testDeRegle<'poursuite'>>[1]): string => testDeRegle('poursuite', cle, catalogueDu(s)).skill!.id;

/** La monture dont `h` mène la course par `skill`, à pied ou en selle : celle qu'il monte en bataille, sinon celle qu'il y
 *  monterait (`heroCombatMount`). LDB 15 l.92 ; CRB 032 l.81 */
function monture(s: JeuLu, h: Combatant, skill: string): Combatant | undefined {
  const cat = catalogueDu(s);
  const bete = s.battle ? undefined : heroCombatMount(h, s.possessions, cat);
  const montee = s.battle ? mountOf(s.battle, h) : bete && projeterLaBete(bete, undefined, cat);
  return montee && [competenceDe(s, 'a-pied'), competenceDe(s, 'en-selle')].includes(skill) ? montee : undefined;
}

/** Le Mouvement du véhicule que mène le groupe en route, quand la course se fait par la Compétence `skill` de l'attelage.
 *  LDB 15 l.92 ; CRB 032 l.81 */
const mouvementDuVehicule = (s: JeuLu, skill: string): number | undefined =>
  (s.travelPlan && skill === competenceDe(s, 'a-l-attelage') ? vehicleTravel(s.travelPlan.mode, catalogueDu(s))?.movement : undefined);

/** La Compétence dont `h` court : celle de sa monture en selle, sinon `skill`. LDB 15 l.92 ; CRB 032 l.81 */
export const mouvementPar = (s: JeuLu, h: Combatant, skill: string): string => (monture(s, h, skill) ? competenceDe(s, 'en-selle') : skill);

/** Les milieux du site où court `h` (`milieuxAuSite`). */
export const milieuxDeLaCourse = (s: JeuLu, h: Pick<Combatant, 'id'> | undefined): readonly string[] =>
  milieuxAuSite(s.worldMap, ouSeTient(s, porteurDuFlow(s, h?.id)?.compagnie), catalogueDu(s));

/** Ce que les Talents de `h` apportent à sa course au rôle `role` (`apportsDePoursuite`). */
const apportsDe = (s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string) => apportsDePoursuite(
  h, { role, mouvementPar: mouvementPar(s, h, skill), surTerrain: (milieux) => trouveDans(milieuxDeLaCourse(s, h), milieux, catalogueDu(s)) }, catalogueDu(s),
);

/** Le DR que les Talents de `h` ajoutent à ses Tests de poursuite. */
export const drDePoursuite = (s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string): LigneDeDR[] => apportsDe(s, h, role, skill).drs;

/** Le Mouvement de `h` dans la course : celui de sa monture en selle ou de l'attelage qu'il mène, sinon le sien, plus ce que ses
 *  Talents apportent.
 *  LDB 14 l.179 ; LDB 15 l.104-108 ; CRB 032 l.81 */
export const mouvementDeCourse = (s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string): number =>
  (mouvementDuVehicule(s, skill) ?? effectiveMovement(monture(s, h, skill) ?? h, catalogueDu(s))) + apportsDe(s, h, role, skill).mouvement;

/** La rangée du Test de Mouvement de `h`, celui de `propre` sinon de sa Compétence de Mouvement, ses Talents comptés au
 *  DR. Le coureur qu'un siège tient (`jetSurfaced`) la joue ; tout autre, et chacun en cadence automatique, naît avec son
 *  résultat. LDB 15 l.92 ; CRB 032 l.81 */
export function rangeeDeCourse(s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string, propre?: TestDesigne): BatchParticipant {
  const cat = catalogueDu(s);
  const teste: TestDesigne = propre ?? { skill: { id: mouvementPar(s, h, skill) } };
  const surLeDR = drDePoursuite(s, h, role, skill);
  const row: BatchParticipant = {
    id: h.id, label: testSkillLabel(teste, cat), teste, difficulty: DIFFICULTE_DE_LA_COURSE, result: null, interactive: true,
    ...rollStep({ actor: h, test: teste, difficulty: DIFFICULTE_DE_LA_COURSE, ...(surLeDR.length ? { surLeDR } : {}) }, cat),
  };
  if (!cadenceAuto() && jetSurfaced(s, h)) return row;
  return { ...row, interactive: false, result: rollBatchParticipant(s, row, battleRng()) };
}

/** Un coureur dans la course : qui il est, son porteur s'il en a un, et son Mouvement. */
export interface CoureurEnCourse { id: string; label: PlayerText; movement: number; coureur: CoureurDePoursuite; porteur?: Combatant }

/** Les coureurs du camp `camp` dans la course, morts exclus. */
export const enCourse = (s: JeuLu, camp: readonly CoureurDePoursuite[], role: RoleDansLaPoursuite, skill: string): CoureurEnCourse[] =>
  camp.flatMap((coureur): CoureurEnCourse[] => (coureur.figurant
    ? [{ id: coureur.id, label: coureur.figurant.label, movement: coureur.figurant.movement, coureur }]
    : porteurs(s, [coureur]).map((h) => ({ id: h.id, label: nomDe(h), movement: mouvementDeCourse(s, h, role, skill), coureur, porteur: h }))));

/** Le Test de Mouvement du figurant `id`, que `log` rapporte : il n'a de rangée nulle part. LDB 15 l.92 ; CRB 032 l.81 */
export function jetDuFigurant(id: string, f: PursuitFoe, skill: string, rng: RNG, cat: Catalogue, log: EntreeDuJournal[]): TestResult {
  const teste = { skill: { id: skill } };
  const jet = rollTest({ porteur: id, teste }, f.skill, DIFFICULTE_DE_LA_COURSE, rng, 0, undefined, cat);
  log.push({ sorte: 'jet', camp: campDuJet(f.label, { teste, difficulte: DIFFICULTE_DE_LA_COURSE }, jet), reussi: jet.success });
  return { ...jet, base: f.skill };
}

/** Joue le dénouement `issue` de la poursuite `p` : son jalon au journal, puis sa suite, sur son verdict. Une fuite
 *  abandonnée fait face, une poursuite abandonnée laisse sa proie. LDB 15 l.94 ; CRB 032 l.118-126 */
export function denouerLaPoursuite(get: Get, set: Set, p: CampsDePoursuite, issue: IssueDePoursuite): void {
  const s = get();
  const role = roleDansLaPoursuite(s, p);
  s.ecrireAuJournal(entreeDeJalon({ flux: 'poursuite', moment: 'cloture', role, issue }));
  if (!p.suite) return;
  const ids = (camp: readonly CoureurDePoursuite[]) => camp.map((c) => c.id);
  const rejoints = issue === 'caught' || (issue === 'abandon' && role === 'fleeing');
  jouerLesClotures(get, set, [{ ...p.suite, verdict: { rejoints, fuyards: ids(p.fuyards), poursuivants: ids(p.poursuivants), abandonnes: p.abandonnes } }]);
}

/** La fin de la séquence d'une poursuite : son issue jouée (`denouerLaPoursuite`), la borne de manches valant les
 *  poursuivis semés (valeur maison, #511), et l'abandon qu'elle offre. LDB 15 l.94 */
export const FIN_DE_POURSUITE = {
  denouer: (get, set, seq, issue) => denouerLaPoursuite(get, set, seq.chargeUtile, issue === 'caught' || issue === 'abandon' ? issue : 'escaped'),
  abandon: (seq, { etat: s }) => {
    const poursuivant = roleDansLaPoursuite(s, seq.chargeUtile) === 'pursuing';
    return {
      label: t(poursuivant ? 'pursuit.abandonPoursuite' : 'pursuit.abandonFuite'),
      title: t(poursuivant ? 'pursuit.abandonPoursuiteTitre' : seq.chargeUtile.suite ? 'pursuit.abandonFuiteCombatTitre' : 'pursuit.abandonFuiteTitre'),
      issue: 'abandon',
    };
  },
} satisfies Pick<SequenceDef<CampsDePoursuite>, 'denouer' | 'abandon'>;
