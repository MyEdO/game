/**
 * L'ÉLAN DU TEST OPPOSÉ DE COMBAT, quel que soit son geste : la seule couture qui le donne au vainqueur et l'ôte au vaincu, jouée au
 * goulot des étapes (`commitStep`) et au Test déclenché jeté sur place (`resolveFlowTest`). La passe d'armes a la sienne
 * (`avantageDuCoup`). LDB 14 l.206, l.217 ; AA 84 l.24 ; CRB 037 l.11, l.17
 */
import type { Combatant } from '../../engine/types';
import { estJete, type CeQueTeste } from '../../engine/tests';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import type { CascadeStep } from '../pendings/cascade';
import type { OpposedFreeze } from '../pendings/gels';
import type { Get } from '../flowTypes';
import { groupAdvantage } from '../../engine/advantagePool';
import { regleDElanJoue, type RegleDElan } from '../../engine/elan';
import { entreeDeFait } from '../../engine/faits';
import { CONTRE_SORT_KIND } from './contreSort';
import { inBattleId } from '../monde/combatants';
import { gagnerALOppose } from './advantagePool';
import { perdreToutLElan } from './tourPilote';
import { weaponSkillId } from '../../engine/modeDeCombat';

/** Un camp d'un Test opposé : son combattant, absent quand nulle fiche ne s'oppose, et ce qu'il teste. */
export interface CampDOppose { c: Combatant | undefined; teste: CeQueTeste | undefined }

const teste = ({ teste: t }: CampDOppose, kind: 'melee' | 'distance'): boolean => t?.skill?.id === weaponSkillId(kind);

/** Ce que l'opposition dit de son élan : qui la déclenche (`OpposedFreeze.defenderMustWin` : le jeteur, sinon l'adversaire)
 *  et si l'adversaire, qui frappe (`FreeAttackFreeze.sansElan`) ou manœuvre (`ManeuverDef.sansElan`) sans élan, n'y joue pas le sien. */
interface Opposition extends Pick<OpposedFreeze, 'defenderMustWin'> { sansElan?: boolean; source?: SourceDuFait }

/** La frappe gratuite que le Test décide se joue-t-elle sans élan pour qui la porte ? EW 18 l.37 */
export const frappeSansElan = (freeAttack: NonNullable<CascadeStep['meta']>['freeAttack']): boolean => !!freeAttack && 'sansElan' in freeAttack;

/** L'élan au verdict du Test opposé de `jeteur` contre `adversaire`, et ses faits ; aucun avant le premier Round. Qui se défend
 *  d'un tir n'y gagne qu'à `defenseContreUnTir`. LDB 13 l.67, l.125 ; LDB 14 l.206, l.217 ; AA 84 l.24 ; CRB 037 l.11, l.17 ;
 *  EW 18 l.37 */
export function departagerLElan(get: Get, jeteur: CampDOppose, adversaire: CampDOppose, issue: { success: boolean; statuQuo?: true }, { defenderMustWin, sansElan, source }: Opposition): EntreeDuJournal[] {
  const { battle, catalogue: cat } = get();
  if (!battle || battle.over || (battle.round === 1 && battle.turn < 0) || issue.statuQuo || jeteur.c?.id === adversaire.c?.id) return [];
  const declencheur = (defenderMustWin ? jeteur : adversaire).c;
  const [gagnant, perdant] = (issue.success ? [jeteur, adversaire] : [adversaire, jeteur]).map((camp) => ({ ...camp, joue: camp === adversaire && sansElan ? undefined : camp.c }));
  const gain = gagnant.joue && (!teste(perdant, 'distance') || regleDElanJoue('defenseContreUnTir', cat)) && (declencheur || !groupAdvantage(cat))
    ? gagnerALOppose(get, gagnant.joue, declencheur ?? gagnant.joue, teste(gagnant, 'melee') ? 'opposeDeMeleeGagne' : 'testOpposeGagne', perdant.c) : null;
  const perdre = (regle: RegleDElan) => (perdant.joue ? perdreToutLElan(perdant.joue, regle, cat, gagnant.c?.id) : []);
  const pertes = [...(groupAdvantage(cat) ? [] : perdre('opposeDeMeleePerdu')), ...(teste(perdant, 'melee') ? perdre('meleeRate') : [])];
  return [...(gain ? [entreeDeFait(gagnant.joue!, gain, source)] : []), ...pertes.map((e) => e.entree)];
}

/** Les genres d'étape dont un livre règle l'élan lui-même, et sa réf. */
const REGLES_PAR_LEUR_GENRE: ReadonlySet<string> = new Set([
  'coupDAvantage', // AA 84 l.33-34
  'esquiveDuJet', // EW 19 l.66 : une seule attaque, dont `avantageDuCoup` règle l'élan
]);

/** Les genres où le jeteur déclenche l'opposition d'un Test qui se jouait sans lui. AA 84 l.24 ; LDB 46 l.159 */
const OPPOSES_PAR_LE_JETEUR: ReadonlySet<string> = new Set([CONTRE_SORT_KIND]);

/** L'élan de l'opposition que porte l'étape jetée `step`, rangée par rangée quand chacune a son issue. */
export function elanDeLEtape(get: Get, step: Pick<CascadeStep, 'kind' | 'meta' | 'participants' | 'aggregate' | 'actorId' | 'result' | 'teste'>): EntreeDuJournal[] {
  const { battle } = get();
  const { opposed, source, freeAttack, defenseDeManoeuvre } = step.meta ?? {};
  if (!battle || !opposed || REGLES_PAR_LEUR_GENRE.has(step.kind)) return [];
  const adversaire: CampDOppose = { c: opposed.attackerId === undefined ? undefined : inBattleId(battle, opposed.attackerId), teste: opposed.test };
  const opposition: Opposition = {
    defenderMustWin: opposed.defenderMustWin || OPPOSES_PAR_LE_JETEUR.has(step.kind), sansElan: !!defenseDeManoeuvre?.def.sansElan || frappeSansElan(freeAttack), ...(source ? { source: { entite: source } } : {}),
  };
  const jets = step.participants && step.aggregate === 'none' ? step.participants : [{ id: step.actorId, result: step.result, teste: step.teste }];
  return jets.flatMap(({ id, result, teste: jetee }) => {
    const c = id === undefined ? undefined : inBattleId(battle, id);
    return c && estJete(result) ? departagerLElan(get, { c, teste: jetee }, adversaire, result, opposition) : [];
  });
}
