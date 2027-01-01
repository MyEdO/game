/** Ce qui tombe du ciel : l'impact d'un tir indirect ou d'un objet lâché. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { Pt } from '../monde/path';
import type { FaitAccompli, LaissezPasser } from '../../engine/actesReconnus';
import { journaliser } from '../combatLog';
import { changerLesZones } from '../effets/echeances';
import { inBattleId } from '../monde/combatants';
import { entreeDeConsequencePerdue, entreeDeSansObjet } from '../../engine/journal';
import { casesDeLaZdE, entreeDeZone, zoneEpuisee } from '../monde/zones';
import { EVT, bus } from '../bus';
import { domaineDe } from './incantation';
import {
  type ZoneAImpact,
  choixDUneIssue,
  faitsDuGuidage,
  frappesParLImpact,
  issuesDImpact,
  memePoint,
  zoneAImpact,
} from './zoneDuSort';
import { bordQuiSepare } from '../monde/shipPostes';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { leverParLaTrahison } from './coup';
import { toucherLesCouverts } from './sortSurCible';
import { detruireLesHordes } from './vortex';
import { dataLabel } from '../../data/schemas/dataLabel';
import { franchirLaPorte, sortSEnPrendA } from '../infraction';
import { jouerLAgression } from '../triggeredEffects';
import { touchActors } from '../combatOrParty';
import { checkBattleOver } from './finDeCombat';
import type { SignalDeSuite } from '../effets/marche';
import type { CoupRetenu } from '../pendings/gels';
import { coupNonParti } from './porterLeCoup';
import type { BuiltCascadeStep } from '../stepBrand';
import { garanti } from '../../lib/garanti';
import { distanceDeDispersion } from '../../engine/scatter';
import { isOutOfAction } from '../../engine/conditions';
import { choiceStep, idDansLaSequence, monoStep } from '../rollSeam';
import { type Combatant } from '../../engine/types';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { CascadeStep } from '../pendings/cascade';
import type { Suite } from '../pendings/cloture';
import { ouvrirLaDispersion } from './crochets';
import { valeurSansTirage } from '../../engine/formule';
import { porteeEnCases } from '../../engine/grid';
import { echelleDe } from '../../geometry/grid';
import { confierLaSuiteDeLEtape } from './attaque';
import { voiesDuTestAuChoix } from '../../engine/voiesDuTest';


/** L'impact de la zone `zoneId` tombe à la case `point` : la zone part, le lancer figé touche chaque occupant de l'aire
 *  (`toucherLesCouverts`) ; `guide` : le lanceur l'y a porté, et s'en prend à eux. LDB 48 l.149 ; CRB 071 l.239 ; LDB 40 l.25-31 */
export function faireTomberLImpact(get: Get, set: SetFn, zoneId: string, point: Pt, guide?: LaissezPasser): void {
  const { battle, scene } = get();
  const zone = battle?.zones?.find((z) => z.id === zoneId);
  if (!battle || !zone?.impact) return;
  const { forme, lancer, centre } = zone.impact;
  const { spell } = lancer;
  journaliser(get, set, changerLesZones(get, set, (battle.zones ?? []).filter((z) => z !== zone)), 'sort');
  const caster = inBattleId(battle, lancer.casterId);
  if (!caster) { journaliser(get, set, [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: spell.id } }, 'cible')], 'sort'); return; }
  const cases = casesDeLaZdE(forme, centre, point, centre.z, scene);
  bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...centre, x: point.x, y: point.y }, tiles: cases, sort: spell.id, ...domaineDe(spell) });
  const cibles = frappesParLImpact(get, { ...zone, impact: zone.impact }, point).filter((c) => !bordQuiSepare(battle.combatants, caster, c, get().catalogue));
  if (spellIsOffensive(spell, get().catalogue)) for (const cible of cibles) leverParLaTrahison(get, set, caster, cible);
  const lignes = [entreeDeZone(zone, 'tombee'), ...detruireLesHordes(get, set, cases), ...(cibles.length ? toucherLesCouverts(get, set, caster, lancer, cibles) : [entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansCible' })])];
  if (guide) lignes.push(...cibles.filter((c) => sortSEnPrendA(caster, c, spell, get().catalogue)).flatMap((c) => jouerLAgression(get, set, guide, caster, c)));
  journaliser(get, set, lignes, 'sort', { actorId: caster.id });
  set(touchActors(get()));
  checkBattleOver(get, set);
}

/** Laisse l'impact de `zoneId` tomber au point visé, sans guidage. LDB 48 l.147 */
export function laisserTomberLImpact(get: Get, set: SetFn, zoneId: string): undefined {
  const zone = zoneAImpact(get, zoneId);
  if (zone) faireTomberLImpact(get, set, zoneId, zone.impact.centre);
}

/** Le lanceur porte l'impact de `zoneId` à `point`, admis par la porte ; sa Conscience l'en empêche, l'impact tombe sans guidage.
 *  LDB 48 l.147 ; LDB 40 l.25-31 ; LDB 41 l.76 */
export function porterLImpact(get: Get, set: SetFn, zoneId: string, point: Pt): SignalDeSuite {
  const zone = zoneAImpact(get, zoneId);
  const caster = zone && inBattleId(get().battle, zone.impact.lancer.casterId);
  if (!zone || !caster || memePoint(point, zone.impact.centre)) return laisserTomberLImpact(get, set, zoneId);
  const faits = faitsDuGuidage(get, caster, zone, point, frappesParLImpact(get, zone, point));
  const coup: CoupRetenu = { mode: 'impact', zoneId, point };
  const passe = franchirLaPorte(get, set, caster, faits, coup);
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, caster, coup, passe);
  faireTomberLImpact(get, set, zoneId, point, passe);
  return undefined;
}

/** Les impacts dus au franchissement : la zone épuisée (`decayZones`). Le Test du lanceur guide le sien ; hors d'action, il
 *  ne guide rien et l'impact tombe au point visé (`impactDiffere.maison`). LDB 48 l.147 ; CRB 071 l.237 */
export function impactsDus(get: Get, set: SetFn): BuiltCascadeStep[] {
  const { battle, catalogue: cat } = get();
  const dues = (battle?.zones ?? []).filter((z): z is ZoneAImpact => !!z.impact && z.id !== undefined && zoneEpuisee(z, get().gameTime));
  return dues.flatMap((zone) => {
    const caster = inBattleId(get().battle, zone.casterId ?? '');
    const { lancer: { spell }, centre } = zone.impact;
    const attente = garanti(spell.impactDiffere, spell.id, 'impact différé');
    const step = caster && !isOutOfAction(caster, cat) ? monoStep({
      id: `guidageDeLImpact-${zone.id}`, kind: 'guidageDeLImpact', label: dataLabel(spell.label),
      groupe: { membres: [caster] },
      test: voiesDuTestAuChoix(attente.test), difficulty: attente.test.difficulty,
      stake: stakeRef('flux', 'impact-differe-test', undefined, cat),
      meta: { source: { kind: 'sort', id: spell.id }, zoneDImpact: zone.id },
    }, cat) : undefined;
    if (step) return [step];
    faireTomberLImpact(get, set, zone.id, centre);
    return [];
  });
}

/** Le Test du lanceur, au DR `sl`, guide l'impact : il le déplace où il veut dans la portée que donne son DR ; à DR négatif,
 *  l'impact dévie au hasard. LDB 48 l.147-149 ; CRB 071 l.239 */
export function guiderLImpact(get: Get, set: SetFn, etape: CascadeStep, zoneId: string, sl: number): { insert?: BuiltCascadeStep[]; suite?: Suite } {
  const { battle, scene, catalogue: cat } = get();
  const zone = zoneAImpact(get, zoneId);
  const caster = zone && inBattleId(battle, zone.casterId ?? '');
  if (!zone || !caster) return {};
  const { lancer: { spell }, centre } = zone.impact;
  const attente = garanti(spell.impactDiffere, spell.id, 'impact différé');
  if (sl < 0) {
    const parDR = attente.metresParDRNegatif;
    ouvrirLaDispersion(set, {
      depuis: centre, vers: centre, unite: 'm', chute: { genre: 'impact', zoneId },
      ...(typeof parDR === 'object' && 'sides' in parDR ? { distance: { n: -sl * parDR.n, sides: parDR.sides } } : { distance: distanceDeDispersion(cat), distancePosee: -sl * valeurSansTirage(parDR, caster, cat) }),
    }, cat);
    return {};
  }
  const faitsVers = (point: Pt, touches: readonly Combatant[]): FaitAccompli[] => faitsDuGuidage(get, caster, zone, point, touches);
  const issues = issuesDImpact(get, caster, centre, sl ? porteeEnCases(sl * valeurSansTirage(attente.metresParDR, caster, cat), echelleDe(scene)) : 0, (point) => frappesParLImpact(get, zone, point), faitsVers);
  const step = issues.length > 1 ? choiceStep({
    id: idDansLaSequence(get, 'pointDImpact'), kind: 'pointDImpact', label: dataLabel(spell.label), actorId: caster.id,
    ...choixDUneIssue(get, caster, issues, faitsVers),
    meta: { source: { kind: 'sort', id: spell.id }, zoneDImpact: zoneId },
  }) : undefined;
  if (step) return { insert: [step] };
  const signal = porterLImpact(get, set, zoneId, issues[0].point);
  return confierLaSuiteDeLEtape(set, etape, signal);
}
