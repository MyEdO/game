/**
 * ISSUE D'UNE ACTIVITÉ — source UNIQUE de ce qu'une Activité tenue applique à son acteur, à terre (postes
 * d’Étape, EDOC 8), en mer (chemin générique, MDG 15 l.266-300) comme sur un site (Lustria 84 l.44). Elle applique ce que la DONNÉE
 * déclare (`ActivityDef.onSuccess`, `outcomes`, `failExtenue`, `stageOutcome`) et rien d'autre : une Activité en mer
 * qui ne déclare pas `failExtenue` n'épuise personne, sans branche de contexte.
 */
import { applyTravelActivityResult, type ActivityDef, type TravelActivityResult, type TravelActivitySpec } from '../engine/activities';
import { applyOps, type GameOp } from '../engine/ops';
import { dayIndex } from '../engine/clock';
import { type Applique } from '../engine/faits';
import { entreeDeRefus, ligneDeTexte } from '../engine/journal';
import { issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import type { EchecSansJet, JetPose } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { battleRng } from './battleRng';
import type { Get } from './flowTypes';
import { trajetDEtape, voyageursDuHeros } from './voyageursDuTrajet';
import { nomDe } from '../engine/nom';

/** Applique à `hero` l'issue de l'Activité `def` dont la spec et le jet (déjà résolu, sans jet, ou `null`
 *  pour une Activité sans Test) sont donnés. Rend l'issue PURE (`TravelActivityResult`, que l'agrégation
 *  d'Étape relit) et ce qu'elle a appliqué (`Applique`, #295, #4574) :
 *   - spec FERMÉE sans Test → son refus nommé (#2588) ;
 *   - `onSuccess` et ops des bandes `outcomes` du jet → appliqués par `applyOps` ;
 *   - `failExtenue` → op `condition` Exténué, ses faits appliqués (EDOC 8 l.133) ;
 *   - `reverseToken` → jeton d'inversion de la Compétence pratiquée (EDOC 8 l.172 ; décision de règle
 *     2026-11-03, #3059) ;
 *   - issues individuelles (`countsAsRest`/`gatherInfo`) → notes narratives. */
export function appliquerIssueActivite(
  get: Get,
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
  applique.push(...appliquerLesOpsDeLActivite(get, hero, def, [...r.ops, ...jetonDePratique, ...extenue], roll ? issueDeTest(roll, { requis: 0 }, get().catalogue) : undefined));
  if (r.success && r.stageOutcome === 'countsAsRest') applique.push(ligneDeTexte(t('tp.countsAsRest', { name: nomDe(hero) })));
  else if (r.success && r.stageOutcome === 'gatherInfo') applique.push(ligneDeTexte(t('tp.gatherInfo', { name: nomDe(hero) })));
  return { result: r, applique };
}

/** Applique à `hero` les ops `ops` que l'Activité `def` lui donne sur le Test d'issue `issue` (absente sans Test), sous le contexte de l'Activité : sa source et son
 *  libellé, l'horloge, et le trajet en cours de ses voyageurs (`voyageursDuHeros`, `trajetDEtape`), sa route et le jour de
 *  cette horloge (`dayIndex`), où naissent les objets qu'elle donne (`OpsCtx.trajet`). EDOC 08 l.161 ; MyEdO/game#7023 ;
 *  MyEdO/game#7127 */
export function appliquerLesOpsDeLActivite(get: Get, hero: Combatant, def: ActivityDef, ops: readonly GameOp[], issue: IssueDeTest | undefined): Applique {
  if (!ops.length) return [];
  const { catalogue, forgerUnId, gameTime } = get();
  const route = trajetDEtape(get(), voyageursDuHeros(get(), hero.id))?.routeId;
  return applyOps(hero, [...ops], {
    catalogue, idNeuf: forgerUnId, auteurId: null, label: def.label, rng: battleRng(), now: gameTime, issue,
    source: { kind: 'activite', id: def.id }, ...(route === undefined ? {} : { trajet: { route, jour: dayIndex(gameTime) } }),
  });
}
