/**
 * ISSUE D'UNE ACTIVITÉ — source UNIQUE de ce qu'une Activité tenue applique à son acteur, à terre (postes
 * d’Étape, EDOC 048-054), en mer (chemin générique, MDG 80 l.3-37) comme sur un site (Lustria 84 l.44). Elle applique ce que la DONNÉE
 * déclare (`ActivityDef.reussite`, `issues`, `failExtenue`, `stageOutcome`) et rien d'autre : une Activité en mer
 * qui ne déclare pas `failExtenue` n'épuise personne, sans branche de contexte.
 */
import {
  activityById,
  applyTravelActivityResult,
  type SpecAuTest,
} from '../engine/activities';
import { travelActivitySpec, type ActivityDef, type TravelActivityResult, type TravelActivitySpec } from '../engine/equipageDEtape';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { dayIndex } from '../engine/clock';
import { type Applique } from '../engine/faits';
import { entreeDeRefus } from '../engine/journal';
import { issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import type { EchecSansJet, JetPose } from '../engine/tests';
import type { VoieDuTest } from '../engine/skills';
import type { Combatant, Difficulty } from '../engine/types';
import { jouerSurLeNavire } from './effets/feuille';
import { jouerDesOps } from './effets/ops';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import { trajetDEtape, voyageursDuHeros } from './voyageursDuTrajet';

/** Les voies au choix du Test d'une Activité, une par spec (`travelActivitySpecs`), chacune à sa Difficulté `difficulty` (la sienne
 *  par défaut), sous ses modificateurs et la valeur qu'elle pose. LDB 12 l.195 */
export const voiesDeLActivite = (specs: readonly SpecAuTest[], difficulty?: Difficulty): VoieDuTest[] =>
  specs.map((spec) => ({ test: spec.test, ...(spec.valeurPosee ? { valeur: spec.value } : {}), difficulty: difficulty ?? spec.difficulty, surLaCible: spec.mods }));

/** L'Activité que désigne l'étape `step` et la spec que `hero` en joue ; `undefined` sans héros, Activité ni spec. */
export function activiteDeLEtape(s: CatalogueDeLaPartie, step: Pick<CascadeStep, 'meta' | 'teste'>, hero: Combatant | undefined): { def: ActivityDef; spec: TravelActivitySpec } | undefined {
  const id = step.meta?.activityId;
  const def = typeof id === 'string' ? activityById(id, s.catalogue) : undefined;
  const spec = hero && def && travelActivitySpec(hero, def, { teste: step.teste }, s.catalogue);
  return def && spec ? { def, spec } : undefined;
}

/** Applique à `hero` l'issue de l'Activité `def` dont la spec et le jet (déjà résolu, sans jet, ou `null`
 *  pour une Activité sans Test) sont donnés. Rend l'issue PURE (`TravelActivityResult`, que l'agrégation
 *  d'Étape relit) et ce qu'elle a appliqué (`Applique`, #295, #4574) :
 *   - spec FERMÉE sans Test → son refus nommé (#2588) ;
 *   - `reussite` et ops des bandes `issues` du jet → appliqués par `jouerDesOps`, au bateau de sa compagnie par `jouerSurLeNavire` si
 *     l'Activité le répare (`repare`, Lustria 83 l.96) ;
 *   - `failExtenue` → op `condition` Exténué, ses faits appliqués (EDOC 053 l.7) ;
 *   - `reverseToken` → jeton d'inversion de la Compétence pratiquée (EDOC 053 l.46 ; décision de règle
 *     2026-11-03, #3059). */
export function appliquerIssueActivite(
  get: Get,
  set: Set,
  hero: Combatant,
  def: ActivityDef,
  spec: TravelActivitySpec,
  roll: JetPose | EchecSansJet | null,
): { result: TravelActivityResult; applique: Applique } {
  const r = applyTravelActivityResult({ ...spec, actorId: hero.id }, def, roll, get().catalogue);
  const applique: Applique = [];
  if (roll == null && spec.refus != null) applique.push(entreeDeRefus(spec.refus));
  const jetonDePratique: GameOp[] = r.success && r.stageOutcome === 'reverseToken' && spec.target != null && spec.test.skill
    ? [{ op: 'grantReverseToken', skill: spec.test.skill }]
    : [];
  const extenue: GameOp[] = r.extenue ? [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] : [];
  const issue = roll ? issueDeTest(roll, { requis: 0 }, get().catalogue) : undefined;
  if (def.repare && r.ops.length) jouerSurLeNavire(get, set, { type: 'ops', on: 'navire', ops: r.ops }, { ...contexteDeLActivite(get, hero, def), issue }, hero.id, undefined);
  applique.push(...applyOpsDeLActivite(get, set, hero, def, [...(def.repare ? [] : r.ops), ...jetonDePratique, ...extenue], issue));
  return { result: r, applique };
}

/** Applique à `hero` les ops `ops` que l'Activité `def` lui donne sur le Test d'issue `issue` (absente sans Test), sous le contexte de l'Activité : sa source et son
 *  libellé, l'horloge, et le trajet en cours de ses voyageurs (`voyageursDuHeros`, `trajetDEtape`), sa route et le jour de
 *  cette horloge (`dayIndex`), où naissent les objets qu'elle donne (`OpsCtx.trajet`) ; `vise`, l'objet
 *  qu'elle vise et la gravure qu'il reçoit. EDOC 053 l.35 ; MyEdO/game#7023 ; MyEdO/game#7127 */
export function applyOpsDeLActivite(get: Get, set: Set, hero: Combatant, def: ActivityDef, ops: readonly GameOp[], issue: IssueDeTest | undefined, vise: Pick<OpsCtx, 'objet' | 'gravure'> = {}): Applique {
  return jouerDesOps(get, set, hero, ops, { ...contexteDeLActivite(get, hero, def), issue, ...vise });
}

function contexteDeLActivite(get: Get, hero: Combatant, def: ActivityDef): OpsCtx {
  const { catalogue, forgerUnId, gameTime } = get();
  const route = trajetDEtape(get(), voyageursDuHeros(get(), hero.id))?.routeId;
  return { catalogue, idNeuf: forgerUnId, auteurId: null, label: def.label, source: { kind: 'activite', id: def.id }, ...(route === undefined ? {} : { trajet: { route, jour: dayIndex(gameTime) } }) };
}
