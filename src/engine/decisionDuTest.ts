/**
 * LA DÉCISION d'un `FlowTest` (#1874) : joué ou non, Difficulté EFFECTIVE, cause d'allègement, sujet du
 * jet. Seul lecteur de `when`, `onlyGroups`, `exceptGroups`, `difficultyBy`, `easierIf` et `difficulty` (garde
 * `src/decision-du-test-guard.test.ts`) : les ouvreurs (`openSkillTest`, `simpleTriggeredTestStep`, bandes),
 * l'annonce de dialogue (`testAnnonce`) et la voie inline la consomment. PUR.
 */
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from './types';
import { evalCondition, type ConditionCtx } from './conditionsDuFlux';
import { type FlowTest } from './flowCore';
import { groupMatch, groupesDe } from './groups';
import { actorHasSkill } from './skills';
import { hasTalent, testInterdit } from './canauxDeMagie';
import { contexteDuJet, easeDifficulty, type ContexteDuJet } from './tests';
import { statutAuTest } from './social';
import type { SujetDeLaLigneTests } from './talentsPossedes';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { JetDecidable } from '../data/schemas/grammaire/mecanique/tests';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from './catalogueDu';
import { isWeatherWarded, voletDuContexte } from './exposure';
import { peutLancerLeTest } from './structures';
import { dosageDe, dosesALaTaille, tailleCourante } from './size';
import { garanti } from '../lib/garanti';

/** Qui jette le Test `ft` d'un Flow joué sur `cible` : l'auteur du Flow quand le Test le désigne (`jeteur`), sinon la cible.
 *  #7491 */
export const jeteurDuTest = (ft: Pick<FlowTest, 'jeteur'>, cible: Combatant, auteur: Combatant | undefined): Combatant =>
  (ft.jeteur === 'auteur' ? garanti(auteur, cible.id, 'auteur du Test') : cible);

/** Ce que la décision lit d'un Test : le jet et sa décision, son soutien, sa menace et ses doses. */
type TestAResoudre = JetDecidable & Pick<FlowTest, 'noSupport' | 'menace' | 'doses' | 'contexte' | 'opposed' | 'psychGroups' | 'etat' | 'value' | 'modificateurs'>;

/** Ce que la décision lit hors du Test. */
export interface ContexteDuTest {
  /** Évalue `when` et chaque `difficultyBy[].when`. */
  cc: ConditionCtx;
  /** Le catalogue de la partie (#5069), lu par `catalogueDu`. */
  catalogue?: Catalogue;
  /** Celui qui jette, quand la voie le connaît avant la décision : ses Groupes décident `onlyGroups`/`exceptGroups`.
   *  Absent : les Groupes ne ferment pas le Test. */
  sujet?: Combatant;
  /** Celui dont le Test s'oppose à celui du sujet (`FlowTest.opposed`). */
  adversaire?: Combatant;
  /** Les membres dont un vivant allège un Test que le sujet ne subit pas (`easierIf`). Absent : le sujet seul. */
  groupe?: readonly Combatant[];
}

/** Ce qui a permis l'allègement, en ids stables (le libellé se résout à l'affichage). */
export type CauseDAllegement = { skill: RefDesignee } | { talent: string };

/** La décision entière d'un `FlowTest` dans un contexte (`resoudreFlowTest`). */
export interface DecisionDuTest {
  /** Le Test a-t-il lieu ? Faux : ni jet ni branche, la suite du Flow continue. */
  joue: boolean;
  /** Difficulté EFFECTIVE du jeteur. */
  difficulty: Difficulty;
  /** Difficulté DÉCLARÉE (LDB 12 l.166) : celle de l'attaquant figé d'un Test opposé. */
  declaree: Difficulty;
  allegePar?: CauseDAllegement;
  /** Ce que le jet teste (LDB 12 l.7), son contexte, ses modificateurs de situation et sa menace. CRB 021 l.105, l.612 */
  sujet: SujetDeLaLigneTests & Pick<ContexteDuJet, 'vsStatus' | 'competenceAdverse'> & Pick<FlowTest, 'modificateurs'>;
}

/** Ceux dont la possession allège : le sujet seul sur un Test subi (LDB 12 l.197), sinon le groupe vivant. */
function allegeurs(ft: TestAResoudre, ctx: ContexteDuTest): readonly Combatant[] {
  const seul = ctx.sujet ? [ctx.sujet] : [];
  if (ft.noSupport === true || !ctx.groupe) return seul;
  return ctx.groupe.filter((c) => !c.dead);
}

/** La cause qui allège `ft` dans ce contexte, ou rien. */
function causeDAllegement(ft: TestAResoudre, ctx: ContexteDuTest, cat: Catalogue): CauseDAllegement | undefined {
  const e = ft.easierIf;
  if (!e) return undefined;
  const pool = allegeurs(ft, ctx);
  if (e.hasSkill && pool.some((c) => actorHasSkill(c, e.hasSkill!, cat))) return { skill: { id: e.hasSkill.id, ...(e.hasSkill.spec ? { spec: e.hasSkill.spec } : {}) } };
  if (e.hasTalent && pool.some((c) => hasTalent(c, e.hasTalent!, cat))) return { talent: e.hasTalent };
  return undefined;
}

/** Les Groupes du sujet ouvrent-ils le Test (`onlyGroups`/`exceptGroups`) ? Sans sujet imposé, rien à juger. */
function groupesOuvrent(ft: TestAResoudre, sujet: Combatant | undefined, cat: Catalogue): boolean {
  if (!sujet) return true;
  const siens = groupesDe(sujet, cat);
  if (ft.onlyGroups && !ft.onlyGroups.some((g) => groupMatch(g, siens, cat))) return false;
  return !ft.exceptGroups?.some((g) => groupMatch(g, siens, cat));
}

/** Les doses de sa menace que `ft` résiste sur le sujet, comptées au dosage de sa Taille quand le cœur dose cette menace,
 *  une sinon. CRB 040 l.11, l.15-21 */
function dosesResistees(ft: TestAResoudre, sujet: Combatant | undefined, cat: Catalogue): number {
  const dosage = ft.menace && dosageDe(cat);
  return dosage && ft.menace === dosage.menace ? dosesALaTaille(ft.doses ?? 1, sujet && tailleCourante(sujet), dosage, cat) : 1;
}

/** Le contexte de qui s'oppose à un Test de `sujet`, selon ce que sollicite sa Compétence, et, quand `jeteur` jette ce Test
 *  contre `opposant`, cette Compétence et son Statut à ce Test. VDM 27 l.175-177 ; DSLF 024 l.27 */
export const contexteDeQuiSOppose = ({ skill }: SujetDuJet, cat: Catalogue, jeteur?: Combatant, opposant?: Combatant): { contexte?: 'influence' } & Pick<ContexteDuJet, 'vsStatus' | 'competenceAdverse'> => {
  const sollicite = entreeDe('skills', skill?.id, cat)?.sollicitation;
  return {
    ...(sollicite === 'attrait' || sollicite === 'menace' ? { contexte: 'influence' } : {}),
    ...(skill && jeteur ? { competenceAdverse: skill.id, vsStatus: statutAuTest(jeteur, skill.id, cat, opposant && groupesDe(opposant, cat)) } : {}),
  };
};

/** LDB 16 l.54 · LDB 12 l.166 · LDB 12 l.197 · LDB 23 l.195 · CRB 040 l.11 */
export function resoudreFlowTest(ft: TestAResoudre, ctx: ContexteDuTest): DecisionDuTest {
  const cat = catalogueDu(ctx);
  const declaree = ft.difficulty ?? DIFFICULTE_PAR_DEFAUT;
  const ligne = ft.difficultyBy?.find((d) => evalCondition(d.when, ctx.cc, cat));
  const doses = dosesResistees(ft, ctx.sujet, cat);
  const parLigne = !ligne ? declaree : 'crans' in ligne ? easeDifficulty(declaree, ligne.crans) : ligne.difficulty;
  const dynamique = doses > 1 ? easeDifficulty(parLigne, 1 - doses) : parLigne;
  const allegePar = causeDAllegement(ft, ctx, cat);
  const volet = voletDuContexte(ft.contexte);
  const adverse: ContexteDuJet = ft.opposed ? { contexte: 'oppose' as const, ...contexteDeQuiSOppose({ skill: ft.opposed.attackerSkill }, cat, ctx.adversaire, ctx.sujet) } : {};
  return {
    joue: doses >= 1 && !(ctx.sujet && volet && isWeatherWarded(ctx.sujet, volet, cat)) && (ft.when == null || evalCondition(ft.when, ctx.cc, cat)) && groupesOuvrent(ft, ctx.sujet, cat) && (!ctx.sujet || (peutLancerLeTest(ctx.sujet, ft) && !testInterdit(ctx.sujet, ft.skill, cat))),
    difficulty: allegePar ? easeDifficulty(dynamique, ft.easierIf?.steps ?? 1) : dynamique,
    declaree,
    ...(allegePar ? { allegePar } : {}),
    sujet: { ...(ft.skill ? { skill: structuredClone(ft.skill) } : {}), ...(ft.characteristic ? { characteristic: ft.characteristic } : {}), ...(ft.value === undefined ? {} : { value: ft.value }), ...contexteDuJet({ ...adverse, ...ft, contexte: ft.contexte ?? adverse.contexte }), ...(ft.psychGroups ? { psychGroups: ft.psychGroups } : {}), ...(ft.modificateurs ? { modificateurs: ft.modificateurs } : {}) }, // #2097
  };
}
