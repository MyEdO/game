/**
 * LES COUREURS D'UNE POURSUITE : qui court pour chaque camp, le siège qui le tient, son Mouvement et son Test, et le
 * dénouement que joue la règle de l'édition, par sa Distance (`pursuitFlow.ts`) ou par ses Obstacles
 * (`poursuiteParObstacles.ts`) ou par la position de chacun (`poursuiteComplexe.ts`). LDB 15 l.88-108 ; CRB 032 l.79-126 ; MyEdO/game#7389
 */
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { catalogueDu } from '../engine/catalogueDu';
import { cadenceAuto } from '../engine/cadence';
import { apportsDePoursuite } from '../engine/combatFeatures/dispatch';
import { effectiveMovement } from '../engine/encumbrance';
import { entreeDeJalon } from '../engine/journal';
import { trouveDans } from '../engine/milieux';
import { nomDe } from '../engine/nom';
import { heroCombatMount } from '../engine/mountTravel';
import { carryOverState } from '../engine/persistence';
import type { IssueDePoursuite, VerdictDePoursuite } from '../engine/pursuit';
import { campOf } from '../engine/relations';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { TestDesigne } from '../engine/skills';
import { vehicleTravel } from '../engine/travel';
import type { Combatant, ContexteDeTest, Difficulty, LigneDeDR } from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { tractionDe, vehiculeDuGroupeEnRoute } from './attelage';
import { rangeeJetee } from './jetDeLEtape';
import { jouerLesClotures } from './effets/suites';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { milieuxDuPorteur } from './milieuxDeLaCarte';
import { porteurParId } from './monde/combatants';
import { laBeteHorsRencontre } from './monde/spawn';
import { mountOf } from './mount';
import type { BatchParticipant } from './pendings/cascade';
import type { Cloture } from './pendings/cloture';
import { rangeeDuPorteur } from './bandes';
import type { SequenceDef } from './sequenceContract';
import { jetSurfaced } from './sieges';

/** La partie que lit une poursuite, à son catalogue. */
export type JeuLu = Jeu & Partial<CatalogueDeLaPartie>;

/** Un coureur, lu par son `id` parmi les fiches de la course ou les porteurs de l'état (`porteurs`) ; `teste`, le Test qui
 *  lui tient lieu de Test de Mouvement. */
export interface CoureurDePoursuite { id: string; teste?: TestDesigne }

/** Ce que joue le dénouement d'une poursuite, sur son verdict (`VerdictDePoursuite`). */
export type SuiteDePoursuite = ClotureDePoursuite extends infer C ? C extends ClotureDePoursuite ? Omit<C, 'verdict'> : never : never;
type ClotureDePoursuite = Extract<Cloture, { verdict: VerdictDePoursuite }>;

/** Les deux camps d'une poursuite, et ce que joue son dénouement. */
export interface CampsDePoursuite {
  /** Les coureurs encore en course de chaque camp. */
  fuyards: CoureurDePoursuite[];
  poursuivants: CoureurDePoursuite[];
  /** Les adversaires sans porteur dans l'état, que la course héberge jusqu'à son verdict (`acteursEnJeu`,
   *  `VerdictDePoursuite.fiches`). */
  fiches?: Combatant[];
  /** Les poursuivis sortis de la course avant son terme : laissés derrière, chacun face au poursuivant qui s'est arrêté
   *  pour lui (LDB 15 l.94), ou échappés sans les leurs (CRB 032 l.124). */
  abandonnes: VerdictDePoursuite['abandonnes'];
  /** La Compétence de Mouvement à pied. */
  skill: string;
  suite?: SuiteDePoursuite;
}

/** Difficulté d'un Test de Mouvement de poursuite : aucun livre n'en pose. LDB 15 l.92 ; CRB 032 l.81 */
export const DIFFICULTE_DE_LA_COURSE: Difficulty = 'intermediaire';

/** Ce que lit d'une course la recherche de ses porteurs. */
type Course = Pick<CampsDePoursuite, 'fiches'>;

/** Les porteurs des coureurs `camp` de la course `p`, morts exclus. */
export const porteurs = (s: JeuLu, p: Course, camp: readonly CoureurDePoursuite[]): Combatant[] =>
  camp.map((c) => garanti(p.fiches?.find((f) => f.id === c.id) ?? porteurParId(s, c.id), c.id, 'coureur')).filter((h) => !h.dead);

/** Un siège tient-il un coureur de `camp` (`jetSurfaced`) : c'est lui qui décide pour ce camp. LDB 15 l.94 */
export const tenuParUnSiege = (s: JeuLu, p: Course, camp: readonly CoureurDePoursuite[]): boolean => porteurs(s, p, camp).some((h) => jetSurfaced(s, h));

/** Le rôle du camp que tient un siège dans la poursuite `p`, la fuite s'ils en tiennent un chacun ; sans siège, celui du
 *  camp du groupe. */
export const roleDansLaPoursuite = (s: JeuLu, p: Pick<CampsDePoursuite, 'fuyards' | 'poursuivants' | 'fiches'>): RoleDansLaPoursuite =>
  (tenuParUnSiege(s, p, p.fuyards) || (!tenuParUnSiege(s, p, p.poursuivants) && porteurs(s, p, p.fuyards).some((h) => campOf(h) === 'groupe')) ? 'fleeing' : 'pursuing');

/** La Compétence du Test `cle` de la règle de la poursuite. LDB 15 l.92 */
export const competenceDe = (s: JeuLu, cle: Parameters<typeof testDeRegle<'poursuite'>>[1]): string => testDeRegle('poursuite', cle, catalogueDu(s)).skill!.id;

/** La monture dont `h` mène la course par `skill`, à pied ou en selle : celle qu'il monte en bataille, sinon celle qu'il y
 *  monterait (`heroCombatMount`). LDB 15 l.92 ; CRB 032 l.81 */
export function monture(s: JeuLu, h: Combatant, skill: string): Combatant | undefined {
  const cat = catalogueDu(s);
  const bete = s.battle ? undefined : heroCombatMount(h, s.possessions, cat);
  const montee = s.battle ? mountOf(s.battle, h) : bete && laBeteHorsRencontre(bete, cat);
  return montee && [competenceDe(s, 'a-pied'), competenceDe(s, 'en-selle')].includes(skill) ? montee : undefined;
}

/** Le Mouvement du véhicule que mène `h`, du groupe en route, quand la course se fait par la Compétence `skill` de
 *  l'attelage. LDB 15 l.92 ; CRB 032 l.81 */
function mouvementDuVehicule(s: JeuLu, h: Combatant, skill: string): number | undefined {
  if (!s.travelPlan || campOf(h) !== 'groupe' || skill !== competenceDe(s, 'a-l-attelage')) return undefined;
  const possede = vehiculeDuGroupeEnRoute(s);
  return possede ? tractionDe(s, possede).marche : vehicleTravel(s.travelPlan.mode, catalogueDu(s))?.movement;
}

/** La Compétence dont `h` court : celle de sa monture en selle, celle d'une course à pied pour qui n'est pas du véhicule que
 *  mène le groupe, sinon `skill`. LDB 15 l.92 ; CRB 032 l.81 ; AA 83 l.25 */
export function mouvementPar(s: JeuLu, h: Combatant, skill: string): string {
  if (monture(s, h, skill)) return competenceDe(s, 'en-selle');
  return skill === competenceDe(s, 'a-l-attelage') && campOf(h) !== 'groupe' ? competenceDe(s, 'a-pied') : skill;
}

/** Les milieux où court `h` (`milieuxDuPorteur`). */
export const milieuxDeLaCourse = (s: JeuLu, h: Pick<Combatant, 'id'> | undefined): readonly string[] =>
  milieuxDuPorteur(s, h?.id);

/** Ce que les Talents de `h` apportent à sa course au rôle `role` (`apportsDePoursuite`). */
const apportsDe = (s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string) => apportsDePoursuite(
  h, { role, mouvementPar: mouvementPar(s, h, skill), surTerrain: (milieux) => trouveDans(milieuxDeLaCourse(s, h), milieux, catalogueDu(s)) }, catalogueDu(s),
);

/** Le DR que les Talents de `h` ajoutent à ses Tests de poursuite. */
export const drDePoursuite = (s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string): LigneDeDR[] => apportsDe(s, h, role, skill).drs;

/** Le Mouvement de `h` dans la course : celui de sa monture en selle ou de l'attelage qu'il mène, sinon le sien, plus ce que ses
 *  Talents apportent.
 *  LDB 14 l.177 ; LDB 15 l.104-108 ; CRB 032 l.81 */
export const mouvementDeCourse = (s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string): number =>
  (mouvementDuVehicule(s, h, skill) ?? effectiveMovement(monture(s, h, skill) ?? h, catalogueDu(s))) + apportsDe(s, h, role, skill).mouvement;

/** `h` dans la course : la mêlée qu'il a quittée ne l'empêche pas d'y tenter ses Tests. LDB 15 l.88 */
export const alaCourse = (h: Combatant): Combatant => ({ ...h, outOfRencontre: false });

/** Le contexte des Tests de qui tient le rôle dans la poursuite. LDB 15 l.86-94 */
export const CONTEXTE_DE_LA_COURSE = { fleeing: 'fuite', pursuing: 'poursuite' } as const satisfies Record<RoleDansLaPoursuite, ContexteDeTest>;

/** La rangée du Test de Mouvement de `h`, au choix parmi `voies`, sinon de sa Compétence de Mouvement, ses Talents comptés au
 *  DR, avec ce que la manche y ajoute (`enPlus`) ; fuir le subit, poursuivre l'entreprend (`gardesDe`). Le coureur qu'un siège tient (`jetSurfaced`) la joue ; tout autre, et chacun en cadence automatique, naît avec son
 *  résultat. LDB 15 l.92 ; CRB 032 l.81 ; VDM 75 l.211 */
export function rangeeDeCourse(s: JeuLu, h: Combatant, role: RoleDansLaPoursuite, skill: string,
  { voies = [{ skill: { id: mouvementPar(s, h, skill) } }], difficulty = DIFFICULTE_DE_LA_COURSE, enPlus = [] }: { voies?: readonly TestDesigne[]; difficulty?: Difficulty; enPlus?: LigneDeDR[] } = {},
): BatchParticipant {
  const cat = catalogueDu(s);
  const surLeDR = [...drDePoursuite(s, h, role, skill), ...enPlus];
  const row: BatchParticipant = {
    ...garanti(rangeeDuPorteur({ actor: alaCourse(h), voies: voies.map((test) => ({ test })), ligne: { surLeDR: () => surLeDR, contexte: CONTEXTE_DE_LA_COURSE[role] } }, difficulty, cat), h.id, 'rangée du coureur'),
    ...(role === 'fleeing' ? { meta: { subi: true } } : {}),
  };
  if (!cadenceAuto() && jetSurfaced(s, h)) return row;
  return { ...row, interactive: false, result: row.result ?? rangeeJetee(row, undefined, cat) };
}

/** Un coureur dans la course : qui il est, son porteur s'il en a un, et son Mouvement. */
export interface CoureurEnCourse { id: string; label: PlayerText; movement: number; teste?: TestDesigne; porteur: Combatant }

/** Les coureurs du camp de rôle `role` dans la course `p`, morts exclus. */
export const enCourse = (s: JeuLu, p: CampsDePoursuite, role: RoleDansLaPoursuite): CoureurEnCourse[] =>
  p[role === 'fleeing' ? 'fuyards' : 'poursuivants'].flatMap((coureur) => porteurs(s, p, [coureur])
    .map((h) => ({ id: h.id, label: nomDe(h), movement: mouvementDeCourse(s, h, role, p.skill), teste: coureur.teste, porteur: h })));

/** Joue le dénouement `issue` de la poursuite `p` : son jalon au journal, puis sa suite, sur son verdict. Une fuite
 *  abandonnée fait face, une poursuite abandonnée laisse sa proie. LDB 15 l.94 ; CRB 032 l.118-126 */
export function denouerLaPoursuite(get: Get, set: Set, p: CampsDePoursuite, issue: IssueDePoursuite): void {
  const s = get();
  const role = roleDansLaPoursuite(s, p);
  s.ecrireAuJournal(entreeDeJalon({ flux: 'poursuite', moment: 'cloture', role, issue }));
  if (!p.suite) return;
  const ids = (camp: readonly CoureurDePoursuite[]) => camp.map((c) => c.id);
  const rejoints = issue === 'caught' || (issue === 'abandon' && role === 'fleeing');
  jouerLesClotures(get, set, [{ ...p.suite, verdict: { rejoints, fuyards: ids(p.fuyards), poursuivants: ids(p.poursuivants), abandonnes: p.abandonnes, ...(p.fiches ? { fiches: p.fiches.map((f) => ({ ...carryOverState(f, [], s.catalogue), id: f.id, movement: f.movement, wounds: f.wounds })) } : {}) } }]);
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
