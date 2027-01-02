/**
 * Le pied pris dans l'étrier (fiche `traine-au-sol`) : ce qui suit toute chute de selle due à un Échec Stupéfiant, au plateau, en
 * route et en poursuite, et ce que subit le cavalier que sa monture traîne. EDOC 043 l.41-47
 */
import type { Combatant, EffectSource } from '../../engine/types';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { isOutOfAction, poserLEtat, retirerLEtat, sourceDeLEtat } from '../../engine/poseDesEtats';
import { syncDerivedConditions } from '../../engine/conditions';
import { seDeplace } from '../../engine/coque';
import { EMPTY_FLOW, flowFromEffects, testFlow } from '../../engine/flowCore';
import { isAstoundingFailure } from '../../engine/paliersDeTest';
import { getTestPolicy } from '../../engine/testPolicy';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { garanti } from '../../lib/garanti';
import { bus, EVT } from '../bus';
import { libelleDeLEntite } from '../codex/mots/noms';
import { enfilerAuJournal } from '../effets/journal';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set } from '../flowTypes';
import { inBattleId } from '../monde/combatants';
import type { Pt } from '../monde/path';
import { placeCombatant } from '../monde/spawn';
import { mountOf, nearestFreeFoot, noterLAllure } from '../mount';
import { courseEnPointsOf } from '../etapesDeLaPoursuite';
import { auPasEnCombat } from '../problemeDeVehicule';
import { routeTriggeredTest } from './testsSubis';
import { runCombatFlow } from './triggeredTest';

const FICHE = 'traine-au-sol';
const SOURCE: EffectSource = { kind: 'regle', id: FICHE };
const traineDe = (cat: Catalogue) => garanti(entreeDe('regles', FICHE, cat)?.traine, FICHE, 'cavalier traîné');

/** L'État du pied pris, si `c` le porte. EDOC 043 l.45 */
const piedPris = (c: Combatant, cat: Catalogue): string | undefined => {
  const pied = entreeDe('regles', FICHE, cat)?.traine?.pied.id;
  return c.conditions.find(({ id }) => id === pied)?.id;
};

/** `cavalier` vient de tomber de `monture`, son dé de chute ouvert, par le Test d'issue `issue` : un Échec Stupéfiant lui
 *  demande de sortir son pied de l'étrier, `auPas` si la monture hors du plateau n'allait pas plus vite. EDOC 043 l.45 */
export function risquerLEtrier(get: Get, set: Set, cavalier: Combatant, monture: Combatant, issue: Pick<IssueDeTest, 'reussi' | 'sl'> | undefined, auPas = false): void {
  const cat = get().catalogue;
  if (!issue || cavalier.dead || !isAstoundingFailure(issue.reussi, issue.sl, getTestPolicy(cat).paliers)) return;
  routeTriggeredTest(get, set, cavalier, monture, testFlow<Effect>(testDeRegle(FICHE, 'sortir-son-pied', cat), EMPTY_FLOW,
    flowFromEffects<Effect>([{ type: 'ops', on: 'target', ops: [{ op: 'prendreLePiedDansLEtrier', ...(auPas ? { auPas } : {}) }] }])), { idNeuf: get().forgerUnId, auteurId: monture.id, source: SOURCE });
}

/** Le pied de `cavalier` reste pris à `monture`. Hors du plateau, elle le traîne un Round puis s'arrête ; en route, il s'en
 *  dégage alors (`maison`). EDOC 043 l.45-47 */
export function prendreLePied(get: Get, set: Set, cavalier: Combatant, monture: Combatant, auPas: boolean): void {
  const { battle, catalogue: cat } = get();
  const { pied } = traineDe(cat);
  if (battle && inBattleId(battle, cavalier.id) === cavalier) {
    enfilerAuJournal(get, set, poserLEtat(cavalier, pied.id, 1, cat, { auteur: monture.id, source: { entite: SOURCE } }), cavalier.id);
    return;
  }
  trainer(get, set, cavalier, monture, auPas, [pied.id]);
  sArreter(get, set, cavalier);
  if (!courseEnPointsOf(get())) enfilerAuJournal(get, set, retirerLEtat(cavalier, pied.id, 'tous', cat), cavalier.id);
}

/** Un Round de `cavalier` traîné par `monture` : ses États, `pris` d'abord, et ses Dégâts. EDOC 043 l.47 */
function trainer(get: Get, set: Set, cavalier: Combatant, monture: Combatant, auPas: boolean, pris: readonly string[] = []): void {
  const cat = get().catalogue;
  const { enMouvement, degatsAuPas, degatsPlusVite } = traineDe(cat);
  runCombatFlow({ get, set, target: cavalier, caster: monture, label: libelleDeLEntite(SOURCE, cat), opsCtx: { source: SOURCE, auteurId: monture.id } }, flowFromEffects<Effect>([{
    type: 'ops', on: 'target', ops: [
      ...[...pris, ...enMouvement].map((id) => ({ op: 'condition' as const, id: { id }, value: 1 })),
      { op: 'wounds', amount: auPas ? degatsAuPas : degatsPlusVite, ignoreTB: false, ignoreAP: false, min: 1 },
    ],
  }]));
}

/** La monture de `cavalier` n'avance plus : il n'est plus traîné, son pied toujours pris. EDOC 043 l.45 */
function sArreter(get: Get, set: Set, cavalier: Combatant): void {
  const cat = get().catalogue;
  for (const id of traineDe(cat).enMouvement) if (entreeDe('etats', id, cat)?.retireAvec) enfilerAuJournal(get, set, retirerLEtat(cavalier, id, 'tous', cat), cavalier.id);
  enfilerAuJournal(get, set, syncDerivedConditions(cavalier, cat), cavalier.id);
}

/** Ceux dont le pied est pris à `monture`, en vie. */
export const trainesPar = (battle: Pick<BattleState, 'combatants'>, monture: Combatant, cat: Catalogue): Combatant[] =>
  battle.combatants.filter((c) => {
    const pied = piedPris(c, cat);
    return pied !== undefined && !c.dead && !c.outOfRencontre && sourceDeLEtat(c, pied) === monture.id;
  });

/** `c` et son couple viennent de suivre `chemin` : l'allure de sa monture (`noterLAllure`), et ceux qu'elle traîne à sa suite.
 *  EDOC 043 l.47 */
export function apresLaMarche(get: Get, c: Combatant, chemin: readonly Pt[]): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  const corps = mountOf(battle, c) ?? c;
  noterLAllure(battle, scene, corps, chemin, cat);
  for (const traine of trainesPar(battle, corps, cat)) {
    const depart = traine.pos && { ...traine.pos }, libre = nearestFreeFoot(battle, scene, corps, traine, cat);
    if (!depart || !libre) continue;
    placeCombatant(traine, scene, libre, cat, battle);
    bus.emit(EVT.ANIM_MOVE, { id: traine.id, path: [depart, libre] });
  }
}

/** Le Tour de `c` s'achève : sa monture, ou lui-même, a avancé, et traîne ceux dont le pied est pris ; sinon elle est à l'arrêt.
 *  EDOC 043 l.45-47 */
export function finirLaMarche(get: Get, set: Set, c: Combatant): void {
  const { battle, catalogue: cat } = get();
  const corps = battle && (mountOf(battle, c) ?? c);
  if (!battle || !corps || (!corps.mountable && !corps.riderId)) return;
  const avance = seDeplace(corps) && corps.conduite?.avanceAuRound === battle.round;
  if (!avance) corps.conduite = undefined;
  for (const traine of trainesPar(battle, corps, cat)) {
    if (avance) trainer(get, set, traine, corps, auPasEnCombat(corps, cat));
    else sArreter(get, set, traine);
  }
}

/** Ceux que leur monture morte ou hors de combat ne traîne plus, et ceux qu'une monture sortie de la rencontre laisse libres.
 *  EDOC 043 l.45 */
export function lacherLesTraines(get: Get, set: Set): void {
  const { battle, catalogue: cat } = get();
  if (!battle) return;
  for (const c of battle.combatants) {
    const pied = piedPris(c, cat);
    if (pied === undefined) continue;
    const monture = inBattleId(battle, sourceDeLEtat(c, pied) ?? undefined);
    if (c.dead || !monture || (monture.outOfRencontre && !monture.dead)) enfilerAuJournal(get, set, retirerLEtat(c, pied, 'tous', cat), c.id);
    else if (isOutOfAction(monture, cat)) { monture.conduite = undefined; sArreter(get, set, c); }
  }
}
