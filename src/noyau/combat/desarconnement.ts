/**
 * Tomber de sa monture (fiche `tomber-d-une-monture`) : les États du cavalier ou de sa monture qui le font tomber, d'office ou à
 * l'échec d'un Test, la chute à la hauteur de la monture, et ce que fait la monture laissée seule. AA 69 l.7-31
 */
import type { Combatant, EffectSource } from '../../engine/types';
import type { Applique } from '../../engine/faits';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { TestDe } from '../../engine/ruleRefs';
import { hauteurDeSelle, SOURCE_DE_CHUTE } from '../../engine/movement';
import { tenirEnSelle } from '../../engine/pionsDEtat';
import { hasCondition, sortirDeLaRencontre } from '../../engine/conditions';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { EMPTY_FLOW, flowFromEffects, testFlow } from '../../engine/flowCore';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { issueAgregee } from '../../engine/tests';
import { entreeDe, regle, regleActive, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { bus, EVT } from '../bus';
import { enfilerAuJournal } from '../effets/journal';
import { rentrerDansLOrdre, sortirDeLOrdre } from './tour';
import type { Get, Set } from '../flowTypes';
import { libelleDeLEntite } from '../codex/mots/noms';
import { inBattleId } from '../monde/combatants';
import { chevaucher, dismount, enLAir, mountOf, mountUp, riderOf, sansTourPropre } from '../mount';
import { isSkittishMount, hasTraitKey } from '../../engine/traits/dispatch';
import { garanti } from '../../lib/garanti';
import { risquerLEtrier, trainesPar } from './etrier';
import { resolveRecoverTest } from './recover';
import { routeTriggeredTest } from './testsSubis';
import { runCombatFlow } from './triggeredTest';
import { COND } from '../../engine/etatsNommes';
import { tailleCourante } from '../../engine/size';

const FICHE = 'tomber-d-une-monture';
const SOURCE: EffectSource = { kind: 'regle', id: FICHE };
const SAUT = 'sauter-en-marche';
const op = (nom: 'desarconner' | 'tenirEnSelle' | 'quitterLaRencontre' | 'prendreLaSelle'): Flow => flowFromEffects<Effect>([{ type: 'ops', on: 'target', ops: [{ op: nom }] }]);

/** Celui des deux corps du couple dont la chute vient. */
export type CorpsDuCouple = 'cavalier' | 'monture';

/** `c`, à cheval ou chevauché, vient de subir l'État `etat` : chaque cause de la fiche que le couple vérifie le fait tomber, ou
 *  ouvre au cavalier le Test qui le tient en selle ; retenu, il s'accroche à sa monture. Un État que pose la chute du couple
 *  (`SOURCE_DE_CHUTE`) le défait sans chute de plus. AA 69 l.19-31 ; LDB 15 l.80 */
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
      if (cause.montureAuTrait && !hasTraitKey(monture, cause.montureAuTrait.id)) continue;
      if (cause.saufPartage && hasCondition(autre, etat, cat)) continue;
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

/** `cavalier` retenu s'accroche à sa monture, tant que dure l'État qui le retient. AA 69 l.29 */
export function sAccrocher(get: Get, cavalier: Combatant): void {
  const etat = entreeDe('regles', FICHE, get().catalogue)?.desarconnement?.accroche.etat.id;
  if (etat) tenirEnSelle(cavalier, etat);
}

/** `cavalier` tombe de sa monture par le fait de `origine` : le lien défait, puis la chute, son dé à la porte, et l'étrier au Test
 *  d'issue `issue` qui l'a fait tomber (`risquerLEtrier`). Sans effet à pied ; `dejaTombe`, il ne tombe pas une seconde fois ; d'une monture en l'air, de la hauteur de vol. La monture debout rentre dans l'ordre du Round, et peut partir seule. AA 69 l.9-11, l.19 ; LDB 85 l.435 */
export function desarconner(get: Get, set: Set, cavalier: Combatant, origine: CorpsDuCouple, dejaTombe = false, issue?: IssueDeTest): void {
  const { battle, catalogue: cat } = get();
  const monture = battle && mountOf(battle, cavalier);
  if (!monture) return;
  viderLaSelle(get, set, cavalier, monture, dejaTombe ? null : enLAir(battle, monture) ? regle('hauteur-de-vol', cat) : hauteurDeSelle(tailleCourante(monture), cat), SOURCE, issue);
  if (origine === 'cavalier') laisserLaMonture(get, set, monture);
}

/** `cavalier` quitte la selle de `monture`, et en tombe de `metres`, dit par `source`. AA 69 l.9-11 ; EDOC 043 l.45, EDOC 047 l.19 */
function viderLaSelle(get: Get, set: Set, cavalier: Combatant, monture: Combatant, metres: number | null, source: EffectSource, issue: Pick<IssueDeTest, 'reussi' | 'sl'> | undefined): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  const lien: Applique = [];
  dismount(battle, scene, cavalier, lien, cat);
  enfilerAuJournal(get, set, lien, cavalier.id);
  if (battle.order[battle.turn] === cavalier.id) Object.assign(battle, { action: null, reachable: new Map() });
  if (!monture.dead && (enLAir(battle, monture) || !isOutOfAction(monture, cat))) rentrerDansLOrdre(battle, monture.id, cat);
  bus.emit(EVT.SCENE_DIRTY);
  if (!cavalier.dead && metres !== null) runCombatFlow({ get, set, target: cavalier, caster: cavalier, label: libelleDeLEntite(source, cat), opsCtx: { source, auteurId: null } }, chuteDe(metres));
  risquerLEtrier(get, set, cavalier, monture, issue);
}

const chuteDe = (metres: number): Flow => flowFromEffects<Effect>([{ type: 'ops', on: 'target', ops: [{ op: 'fall', hauteur: { metres } }] }]);
const chuteDuSaut = (cat: Catalogue): number => garanti(entreeDe('regles', SAUT, cat)?.chuteDuSautManque, SAUT, 'chute du saut manqué');

/** `sauteur`, à terre, saute sur `monture` en marche, au Test `cle` : la selle d'une bête nerveuse se tient, celle d'un cavalier
 *  se gagne ; tout échec le fait tomber. EDOC 047 l.19-21 */
export function sauterEnSelle(get: Get, set: Set, sauteur: Combatant, monture: Combatant, cle: TestDe<'sauter-en-marche'>): void {
  const { battle, catalogue: cat } = get();
  const enPlace = battle && riderOf(battle, monture), chute = chuteDe(chuteDuSaut(cat)), assis = op('prendreLaSelle');
  const enSelle = (test: TestDe<'sauter-en-marche'>) => ({ ...testDeRegle(SAUT, test, cat), skill: chevaucher(monture, cat) });
  const suite = enPlace ? testFlow<Effect>({
    ...enSelle('monture-montee'),
    opposed: { attacker: garanti(entreeDe('skills', 'chevaucher', cat)?.characteristic, 'chevaucher', 'Caractéristique de la Compétence'), attackerSkill: { id: 'chevaucher' }, defenderMustWin: true },
  }, assis, chute)
    : isSkittishMount(monture, cat) ? testFlow<Effect>(enSelle('monture-nerveuse'), assis, chute) : assis;
  routeTriggeredTest(get, set, sauteur, enPlace ?? monture, testFlow<Effect>(testDeRegle(SAUT, cle, cat), suite, chute), { idNeuf: get().forgerUnId, auteurId: null, source: { kind: 'regle', id: SAUT } });
}

/** `sauteur` prend la selle de `porteur`, une monture, ou celle du cavalier `porteur`, que l'issue `issue` de leur Test opposé en
 *  éjecte. EDOC 047 l.19 */
export function prendreLaSelle(get: Get, set: Set, sauteur: Combatant, porteur: Combatant, issue: IssueDeTest | undefined): void {
  const { battle, catalogue: cat } = get();
  const monture = battle && (mountOf(battle, porteur) ?? porteur);
  if (!monture || sauteur.dead) return;
  const perdu = issue && issueAgregee(-issue.sl, false);
  if (monture !== porteur) viderLaSelle(get, set, porteur, monture, chuteDuSaut(cat), { kind: 'regle', id: SAUT }, perdu && { reussi: perdu.success, sl: perdu.sl });
  enfilerAuJournal(get, set, monterSur(get, set, sauteur, monture), sauteur.id);
}

/** `c` est en selle sur `monture`, qui quitte l'ordre du Round si elle n'y a pas de tour propre. LDB 14 l.180 ; CRB 115 l.274 */
export function monterSur(get: Get, set: Set, c: Combatant, monture: Combatant): Applique {
  const { battle, catalogue: cat } = get();
  const lien: Applique = [];
  mountUp(c, monture, lien, cat);
  if (battle && sansTourPropre(battle.combatants, monture, cat)) sortirDeLOrdre(get, set, battle, new Set([monture.id]));
  bus.emit(EVT.SCENE_DIRTY);
  return lien;
}

/** `monture`, dont le cavalier vient de tomber, le remarque-t-elle ? Sinon elle s'éloigne. AA 69 l.11 ; règle
 *  `monture-sans-cavalier-s-eloigne` */
function laisserLaMonture(get: Get, set: Set, monture: Combatant): void {
  const { catalogue: cat } = get();
  if (!regleActive('monture-sans-cavalier-s-eloigne', cat) || isOutOfAction(monture, cat) || hasCondition(monture, COND.aTerre, cat) || hasCondition(monture, COND.empetre, cat)) return;
  routeTriggeredTest(get, set, monture, monture, testFlow<Effect>(testDeRegle(FICHE, 'remarquer-la-chute', cat), EMPTY_FLOW, op('quitterLaRencontre')), { idNeuf: get().forgerUnId, auteurId: null, source: SOURCE });
}

/** `c` s'éloigne et sort de la rencontre, sauf si elle traîne son cavalier. AA 69 l.11 ; EDOC 043 l.47 */
export function quitterLaRencontre(get: Get, set: Set, c: Combatant): void {
  const { battle, catalogue: cat } = get();
  if (!battle || inBattleId(battle, c.id) !== c || isOutOfAction(c, cat) || c.riderId || trainesPar(battle, c, cat).length) return;
  const a: Applique = [];
  sortirDeLaRencontre(c, 'fuite', null, a, cat);
  enfilerAuJournal(get, set, a, c.id);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les couples que la mort de l'un ou l'inaction de la monture défait, hors des États qui les défont eux-mêmes (`subirEnSelle`) :
 *  le cavalier tombe, ou met pied à terre quand sa monture a quitté la rencontre vivante. Rend `true` si un couple s'est
 *  défait. AA 69 l.19 */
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
      dismount(battle, scene, cavalier, lien, cat);
      enfilerAuJournal(get, set, lien, cavalier.id);
      bus.emit(EVT.SCENE_DIRTY);
    } else if (isOutOfAction(monture, cat)) desarconner(get, set, cavalier, 'monture');
    else if (cavalier.dead) desarconner(get, set, cavalier, 'cavalier');
  }
  return montes.some((c) => !mountOf(battle, c));
}
