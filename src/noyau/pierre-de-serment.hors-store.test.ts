/** La pierre de serment : posée au prix du Mouvement, elle ne sert qu'à qui se tient dessus. DPG 26 l.25-37 */
import { describe, expect, it } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { consommableDe } from '../engine/consumables';
import { defenseValue } from '../engine/modeDeCombat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setEngaged } from '../engine/engagement';
import { combatTestPenalty } from '../engine/porteeDUnTest';
import { effetAgit } from '../engine/suspension';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { EMPTY_FLOW } from '../engine/flowCore';
import { combatConditionCtx } from './combat/flowEval';
import { surnombreSubi } from './combat/surnombre';
import { simpleTriggeredTestStep, withDerivedStake } from './combat/jetDuTestDeclenche';
import { attackEnv } from './combat/environnement';
import { refusDeConsommer } from './verdictDeConsommation';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Scene } from './monde/scene';

const PIERRE = 'pierre-de-serment';
const DEBOUT = 'debout-sur-sa-pierre-de-serment';
const LAME = { uid: 'lame', trappingId: 'arme-simple', label: 'Lame', type: 'melee', damage: 4, qualities: [], group: 'base' };
const terrain = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 20, h: 20 }, ambiance: 'jour', metresPerTile: 2,
    layers: [{ z: 0, tiles: new Array(20 * 20).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;
const membre = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 3, pos: { x, y: 5 }, ...over });

/** Le Nain et sa pierre, un ennemi Engagé de chaque côté ; en combat, sauf `enPaix`. */
function dresser({ enPaix = false, movementUsed = 0 } = {}): Banc {
  const nain = membre('nain', 'groupe', 5, { items: [{ ...itemFromTrappingById(PIERRE, idsDeTest)!, uid: 'pierre' }] });
  const ennemis = [membre('devant', 'ennemis', 6, { weapons: [LAME as never] }), membre('dos', 'ennemis', 4, { weapons: [LAME as never] })];
  for (const e of ennemis) setEngaged(nain, e);
  const banc = ouvrirLeBanc();
  banc.setState({ scene: terrain(), party: [nain], partyPos: { x: 5, y: 5 }, facing: { nain: 'E' }, battle: enPaix ? null : { combatants: [nain, ...ennemis], order: ['nain', 'devant', 'dos'], turn: 0, round: 1, log: [], acted: false, movementUsed, movedPreAction: false, loadoutSwapped: false, reachable: new Map() } as never });
  return banc;
}
const vif = (banc: Banc, id = 'nain'): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Le verdict de l'offre et du verbe : `refusDeConsommer`. */
function refus(banc: Banc) {
  const s = banc.getState();
  const nain = s.battle ? vif(banc) : s.party[0];
  const pierre = nain.items![0];
  return refusDeConsommer(s, nain, pierre, consommableDe(pierre, trappingDuCatalogue(s.catalogue), s.catalogue)!);
}

describe('poser la pierre de serment (DPG 26 l.31)', () => {
  it('elle prend tout le Mouvement du Tour, pas l’Action, et reste au porteur', () => {
    const banc = dresser();
    expect(refus(banc)).toBeNull();
    banc.actions.utiliserLObjet('pierre');
    expect(banc.getState().battle).toMatchObject({ movementUsed: 3, acted: false });
    expect(effetAgit(vif(banc), DEBOUT)).toBe(true);
    expect(vif(banc).items!.map((i) => i.uid)).toEqual(['pierre']);
  });

  it('refusée hors combat, et une fois le Mouvement entamé', () => {
    expect(refus(dresser({ enPaix: true }))).toEqual({ motif: 'usageHorsCombat' });
    expect(refus(dresser({ movementUsed: 1 }))).toEqual({ motif: 'movementStarted' });
  });

  it('quittée, elle ne donne plus rien ; reposée ailleurs, elle y vaut de nouveau', () => {
    const banc = dresser();
    banc.actions.utiliserLObjet('pierre');
    const nain = vif(banc);
    nain.pos = { x: 5, y: 6 };
    expect(effetAgit(nain, DEBOUT)).toBe(false);
    nain.pos = { x: 5, y: 5 };
    expect(effetAgit(nain, DEBOUT)).toBe(true);
    nain.pos = { x: 5, y: 6 };
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0 } });
    expect(refus(banc)).toBeNull();
    banc.actions.utiliserLObjet('pierre');
    expect(effetAgit(vif(banc), DEBOUT)).toBe(true);
    expect(vif(banc).activeEffects!.filter((e) => e.effectId === DEBOUT)).toHaveLength(1);
  });
});

describe('se tenir sur la pierre de serment (DPG 26 l.33-35)', () => {
  it('ni Surnombre, ni attaque de dos', () => {
    const banc = dresser();
    const { catalogue } = banc.getState();
    const dos = () => attackEnv(banc.getState, vif(banc, 'dos'), vif(banc), vif(banc, 'dos').weapons[0]).env.filter((l) => l.ref?.id === 'attaque-de-flanc-ou-de-dos');
    const subi = () => surnombreSubi(banc.getState().battle!.combatants, vif(banc), catalogue);
    expect(subi()).not.toBeNull();
    expect(dos()).toHaveLength(1);
    banc.actions.utiliserLObjet('pierre');
    expect(subi()).toBeNull();
    expect(dos()).toEqual([]);
  });

  it('+20 contre la Terreur et pour tenir sa place, −20 en Esquive, rien ailleurs', () => {
    const banc = dresser();
    const { catalogue } = banc.getState();
    const mesures = () => {
      const c = vif(banc);
      return {
        terreur: combatTestPenalty(c, { contexte: 'psych', psych: 'terreur' }, catalogue),
        peur: combatTestPenalty(c, { contexte: 'psych', psych: 'peur' }, catalogue),
        tenir: combatTestPenalty(c, { contexte: 'tenirSaPlace' }, catalogue),
        brise: combatTestPenalty(c, { contexte: 'etatBrise' }, catalogue),
        nu: combatTestPenalty(c, {}, catalogue),
        esquive: defenseValue(c, 'esquive', undefined, undefined, catalogue),
      };
    };
    const avant = mesures();
    banc.actions.utiliserLObjet('pierre');
    expect(mesures()).toEqual({ terreur: avant.terreur + 20, peur: avant.peur, tenir: avant.tenir + 20, brise: avant.brise + 20, nu: avant.nu, esquive: avant.esquive - 20 });
  });

  it('un Test dont l’échec rend Brisé ou repousse se joue au contexte de la pierre', () => {
    const banc = dresser();
    banc.actions.utiliserLObjet('pierre');
    const { catalogue } = banc.getState();
    const cible = (op: GameOp) => simpleTriggeredTestStep(
      vif(banc), withDerivedStake({ skill: { id: 'calme' }, difficulty: 'intermediaire' }, { kind: 'trait', id: 'terreur' }, catalogue), combatConditionCtx(vif(banc), { catalogue }),
      { onSuccess: EMPTY_FLOW, onFail: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } } }, EMPTY_FLOW, () => false, {}, catalogue,
    )!.target!;
    const temoin = cible({ op: 'condition', id: { id: 'assourdi' } });
    expect(cible({ op: 'condition', id: { id: 'brise' } })).toBe(temoin + 20);
    expect(cible({ op: 'push', metres: 2 })).toBe(temoin + 20);
  });
});
