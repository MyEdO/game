/**
 * Tomber de sa monture (fiche `tomber-d-une-monture`) : les États du cavalier ou de sa monture qui le font tomber, d'office ou à
 * l'échec d'un Test, la chute à la hauteur de la monture, et ce que fait la monture laissée seule. AA 09 l.112-136
 */
import type { Combatant, EffectSource } from '../../engine/types';
import type { Applique } from '../../engine/faits';
import { hauteurDeSelle, SOURCE_DE_CHUTE } from '../../engine/movement';
import { COND, hasCondition, isOutOfAction, sortirDeLaRencontre, tenirEnSelle } from '../../engine/conditions';
import { EMPTY_FLOW, flowFromEffects, testFlow } from '../../engine/flowCore';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { entreeDe, regle, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { bus, EVT } from '../bus';
import { enfilerAuJournal } from '../combatEffects';
import { rentrerDansLOrdre } from '../combatFlow';
import type { Get, Set } from '../flowTypes';
import { libelleDeLEntite } from '../codex/humanize';
import { inBattleId } from '../monde/combatants';
import { chevaucher, dismount, mountOf, riderOf } from '../mount';
import { resolveRecoverTest } from './recover';
import { routeTriggeredTest, runCombatFlow } from './triggeredTest';

const FICHE = 'tomber-d-une-monture';
const SOURCE: EffectSource = { kind: 'regle', id: FICHE };
const op = (nom: 'desarconner' | 'tenirEnSelle' | 'quitterLaRencontre'): Flow => flowFromEffects<Effect>([{ type: 'ops', on: 'target', ops: [{ op: nom }] }]);

/** Celui des deux corps du couple dont la chute vient. */
export type CorpsDuCouple = 'cavalier' | 'monture';

/** `c`, à cheval ou chevauché, vient de subir l'État `etat` : chaque cause de la fiche que le couple vérifie le fait tomber, ou
 *  ouvre au cavalier le Test qui le tient en selle ; retenu, il s'accroche à sa monture. Un État que pose la chute du couple
 *  (`SOURCE_DE_CHUTE`) le défait sans chute de plus. AA 09 l.124-136 ; LDB 15 l.80 */
export function subirEnSelle(get: Get, set: Set, c: Combatant, etat: string, source?: EffectSource): void {
  const enChutant = source?.kind === SOURCE_DE_CHUTE.kind && source.id === SOURCE_DE_CHUTE.id;
  const { battle, catalogue: cat } = get();
  if (!battle || inBattleId(battle, c.id) !== c) return;
  const chute = entreeDe('regles', FICHE, cat)?.desarconnement;
  for (const [subiPar, autre] of [['cavalier', mountOf(battle, c)], ['monture', riderOf(battle, c)]] as const) {
    if (!autre) continue;
    const [cavalier, monture] = subiPar === 'cavalier' ? [c, autre] : [autre, c];
    for (const cause of chute?.causes ?? []) {
      if (cause.subiPar !== subiPar || cause.etat.id !== etat) continue;
      if (cause.montureAuTrait && !monture.traits?.some((t) => t.id === cause.montureAuTrait!.id)) continue;
      if (cause.saufPartage && hasCondition(autre, etat)) continue;
      if (!cause.test) return desarconner(get, set, cavalier, subiPar, enChutant);
      const test = { ...testDeRegle(FICHE, cause.test, cat), skill: chevaucher(monture, cat) };
      routeTriggeredTest(get, set, cavalier, cavalier, testFlow<Effect>(test, EMPTY_FLOW, op('desarconner')), { idNeuf: get().forgerUnId, auteurId: null, source: SOURCE });
    }
  }
  const monture = mountOf(battle, c);
  if (!chute || !monture || chute.accroche.etat.id !== etat || !c.conditions.some((e) => e.id === etat && !e.tenuEnSelle)) return;
  if (!resolveRecoverTest(c, etat, battle, cat)?.opposition?.jet.porteur) return;
  const test = { ...testDeRegle(FICHE, chute.accroche.test, cat), skill: chevaucher(monture, cat) };
  routeTriggeredTest(get, set, c, c, testFlow<Effect>(test, op('tenirEnSelle'), EMPTY_FLOW), { idNeuf: get().forgerUnId, auteurId: null, source: SOURCE });
}

/** `cavalier` retenu s'accroche à sa monture, tant que dure l'État qui le retient. AA 09 l.134 */
export function sAccrocher(get: Get, cavalier: Combatant): void {
  const etat = entreeDe('regles', FICHE, get().catalogue)?.desarconnement?.accroche.etat.id;
  if (etat) tenirEnSelle(cavalier, etat);
}

/** `cavalier` tombe de sa monture par le fait de `origine` : le lien défait, puis la chute, son dé à la porte. Sans effet à pied ;
 *  `dejaTombe`, il ne tombe pas une seconde fois ; d'une monture en vol, de la hauteur `vol-hauteur-de-chute`. La monture debout ou
 *  en vol rentre dans l'ordre du Round, et peut partir seule. AA 09 l.114-116, l.124 ; LDB 85 l.435 */
export function desarconner(get: Get, set: Set, cavalier: Combatant, origine: CorpsDuCouple, dejaTombe = false): void {
  const { battle, scene, catalogue: cat } = get();
  const monture = battle && mountOf(battle, cavalier);
  if (!battle || !scene || !monture) return;
  const lien: Applique = [];
  dismount(battle, scene, cavalier, lien);
  enfilerAuJournal(get, set, lien, cavalier.id);
  if (battle.order[battle.turn] === cavalier.id) Object.assign(battle, { action: null, reachable: new Map() });
  if (!monture.dead && (monture.enVol || !isOutOfAction(monture, cat))) rentrerDansLOrdre(battle, monture.id);
  bus.emit(EVT.SCENE_DIRTY);
  if (!cavalier.dead && !dejaTombe) runCombatFlow({ get, set, target: cavalier, caster: cavalier, label: libelleDeLEntite(SOURCE, cat), opsCtx: { source: SOURCE, auteurId: null } },
    flowFromEffects<Effect>([{ type: 'ops', on: 'target', ops: [{ op: 'fall', hauteur: { metres: monture.enVol ? regle('vol-hauteur-de-chute', cat) : hauteurDeSelle(monture.size, cat) } }] }]));
  if (origine === 'cavalier') laisserLaMonture(get, set, monture);
}

/** `monture`, dont le cavalier vient de tomber, le remarque-t-elle ? Sinon elle s'éloigne. AA 09 l.116 ; règle
 *  `monture-sans-cavalier-s-eloigne` */
function laisserLaMonture(get: Get, set: Set, monture: Combatant): void {
  const { catalogue: cat } = get();
  if (!regleActive('monture-sans-cavalier-s-eloigne', cat) || isOutOfAction(monture, cat) || hasCondition(monture, COND.aTerre) || hasCondition(monture, COND.empetre)) return;
  routeTriggeredTest(get, set, monture, monture, testFlow<Effect>(testDeRegle(FICHE, 'remarquer-la-chute', cat), EMPTY_FLOW, op('quitterLaRencontre')), { idNeuf: get().forgerUnId, auteurId: null, source: SOURCE });
}

/** `c` s'éloigne et sort de la rencontre. AA 09 l.116 */
export function quitterLaRencontre(get: Get, set: Set, c: Combatant): void {
  const { battle, catalogue: cat } = get();
  if (!battle || inBattleId(battle, c.id) !== c || isOutOfAction(c, cat) || c.riderId) return;
  const a: Applique = [];
  sortirDeLaRencontre(c, 'fuite', null, a, cat);
  enfilerAuJournal(get, set, a, c.id);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les couples que la mort de l'un ou l'inaction de la monture défait, hors des États qui les défont eux-mêmes (`subirEnSelle`) :
 *  le cavalier tombe, ou met pied à terre quand sa monture a quitté la rencontre vivante. Rend `true` si un couple s'est
 *  défait. AA 09 l.124 */
export function defaireLesCouples(get: Get, set: Set): boolean {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return false;
  const montes = battle.combatants.filter((c) => mountOf(battle, c));
  for (const cavalier of montes) {
    const monture = mountOf(battle, cavalier);
    if (!monture) continue;
    if (monture.outOfRencontre && !monture.dead) {
      if (cavalier.outOfRencontre) continue;
      const lien: Applique = [];
      dismount(battle, scene, cavalier, lien);
      enfilerAuJournal(get, set, lien, cavalier.id);
      bus.emit(EVT.SCENE_DIRTY);
    } else if (isOutOfAction(monture, cat)) desarconner(get, set, cavalier, 'monture');
    else if (cavalier.dead) desarconner(get, set, cavalier, 'cavalier');
  }
  return montes.some((c) => !mountOf(battle, c));
}
