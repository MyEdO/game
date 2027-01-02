/** Le tir manqué qu'un héros corrompu laisse frapper un des siens. LDB 19 l.99-105 ; LDB 14 l.30 */
import { afterEach, describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deSelonLaPlage } from '../engine/dice.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { etatDeTourNeuf } from './combat/tour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { PASSE } from './laissezPasser.testkit';
import { SOMBRES_MURMURES } from './murmures';
import type { AttackResult } from '../engine/modeDeCombat';
import { emptyScene } from './monde/sceneNeuve';

const rngAvant = battleRng();
afterEach(() => poserBattleRng(rngAvant));

const arc = { uid: 'arc', label: 'Arc', kind: 'distance', qualities: [], enc: 1, damage: { plusBF: false, flat: 4 }, hands: 2, subType: 'arc', range: 50 } as unknown as ItemInstance;
const lame = { uid: 'lame', label: 'Lame', kind: 'melee', qualities: [], enc: 1, damage: { plusBF: false, flat: 4 }, hands: 1, subType: 'base' } as unknown as ItemInstance;
const manque = { hit: false, attackerRoll: 92, netSL: -5, location: 'corps', critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST } as unknown as AttackResult;

interface Tir { corruption?: number; entendue?: boolean; res?: AttackResult; arme?: ItemInstance; catalogue?: ReturnType<typeof catalogueDuBanc>; machine?: boolean; seul?: boolean }
/** Le tireur `h` manque `cible`, son allié `ami` à portée. */
function tirer({ corruption = 3, entendue = false, res = manque, arme = arc, catalogue = catalogueDuBanc(SANS_DEROUTE), machine = false, seul = false }: Tir = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', pos: { x: 1, y: 1 }, corruption, items: [structuredClone(arme)], loadouts: [{ id: 'main', main: arme.uid }] as Combatant['loadouts'], activeLoadoutId: 'main', ...(entendue ? { premiersDuJour: [SOMBRES_MURMURES] } : {}) });
  recomputeLoadout(h, catalogue);
  if (machine) h.camp = 'neutre';
  const ami = combattantDeTest({ id: 'ami', label: 'Ami', camp: machine ? 'neutre' : 'groupe', pos: { x: 2, y: 2 }, wounds: blessuresDeBase(40) });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 4, y: 1 }, wounds: blessuresDeBase(40) });
  const combatants = seul ? [h, cible] : [h, ami, cible], ordre = combatants.map((c) => c.id);
  banc.setState({
    battle: { combatants, order: ordre, baseOrder: ordre, turn: 0, round: 1, log: [], zones: [], ...etatDeTourNeuf() } as never,
    mode: 'battle', scene: emptyScene('s', 9, 9, catalogue), party: machine ? [] : seul ? [h] : [h, ami],
  });
  poserBattleRng(deDeLaPartie(deSelonLaPlage((min) => min)));
  const [tireur] = banc.getState().battle!.combatants;
  applyAttackResult(banc.getState, banc.setState, tireur, combatants[combatants.length - 1], tireur.weapons[0], res, { suite: { passe: PASSE } });
  return banc;
}
const de = (banc: Banc, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const voix = (banc: Banc) => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'murmuresDuTir');
/** Joue `choix` à la voix : les Blessures de l'allié, celles de la cible, la Corruption du tireur et ce que son jour retient. */
function ceder(banc: Banc, choix: string) {
  draineEtapes(banc.getState, 30, undefined, (e) => (e.kind === 'murmuresDuTir' ? choix : undefined));
  return [de(banc, 'ami').wounds.current, de(banc, 'cible').wounds.current, de(banc, 'h').corruption, de(banc, 'h').premiersDuJour];
}

describe('la voix du tir manqué', () => {
  it('montre au tireur corrompu les siens à portée, et ne touche personne d’office', () => {
    const etape = voix(tirer());
    expect(etape).toMatchObject({ actorId: 'h', defaultChoice: 'tenirBon' });
    expect(etape?.options?.map((o) => o.key)).toEqual(['tenirBon', 'ami']);
  });

  it('céder touche l’allié aux Dégâts de l’arme et au chiffre des unités du Test, contre 1 Point de Corruption (LDB 14 l.30)', () => {
    const banc = tirer();
    const { characteristics } = de(banc, 'ami');
    const degats = 4 + 2 - Math.floor(characteristics.endurance / 10);
    expect(ceder(banc, 'ami')).toEqual([40 - degats, 40, 2, [SOMBRES_MURMURES]]);
  });

  it('résister garde le Point, et la voix se tait pour le jour', () => {
    expect(ceder(tirer(), 'tenirBon')).toEqual([40, 40, 3, [SOMBRES_MURMURES]]);
  });

  it.each<[string, Tir]>([
    ['un héros sans Corruption', { corruption: 0 }],
    ['qui l’a déjà entendue ce jour', { entendue: true }],
    ['un tir qui touche', { res: { ...manque, hit: true, damage: 6, woundsLost: 2, advantageTo: 'attaquant' } as AttackResult }],
    ['un tir sans dé', { res: { ...manque, attackerRoll: 0 } }],
    ['un coup de mêlée', { arme: lame }],
    ['un tireur que nul ne tient', { machine: true }],
    ['un tireur sans allié', { seul: true }],
    ['la règle éteinte', { catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'sombres-murmures': false }) }],
    ['le cœur de la 5e', { catalogue: catalogueDuJeu5e(SANS_DEROUTE) }],
  ])('se tait devant %s', (_cas, tir) => {
    expect(voix(tirer(tir))).toBeUndefined();
  });
});
