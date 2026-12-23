/**
 * La poursuite d'un groupe qui fuit le combat (MyEdO/game#511) : le dernier héros sorti, les adversaires qui le peuvent
 * le pourchassent ; semés, le combat est fui ; rattrapés, les fuyards y rentrent. LDB 15 l.88-108 ; AA 10 l.422-434
 */
import { describe, expect, it } from 'vitest';
import { COND, poserLEtat } from '../engine/conditions';
import { AVANCE_DE_RUPTURE } from '../engine/pursuit';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/test-fixture';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { engage } from './creation/engagement.testkit';
import { inBattleId } from './monde/combatants';
import { distanceDeCombat } from './monde/footprint';
import { pursuitOf } from './pursuitFlow';

const combattant = (banc: Banc, id: string): Combatant => inBattleId(banc.getState().battle, id)!;
const ennemis = (banc: Banc): Combatant[] => banc.getState().battle!.combatants.filter((c) => c.kind === 'ennemi');

/** `heros` au bord ouest du plateau, chacun sur sa case, face aux trois Mutants de la scène de banc. */
function rencontre(heros: string[]): Banc {
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: catalogueDuBanc(SANS_DEROUTE), etat: { tailleDuGroupe: heros.length } });
  banc.getState().lancerLaScene(testScene());
  for (const id of heros) banc.getState().recruterLeHeros(engage(id));
  banc.getState().lancerLeCombat('enc-mutants');
  heros.forEach((id, i) => { combattant(banc, id).pos = { x: 0, y: 4 + 2 * i }; });
  return banc;
}

/** Chaque héros quitte le combat à son tour. `avance` : l'avance que lui vaut la rupture de ce tour. */
function fuir(banc: Banc, heros: string[], avance?: number): void {
  for (const id of heros) {
    donnerUnTourNeuf(banc, id);
    banc.setState({ pendingCascade: null, suspendedCascades: [], pendingRoundStart: false, battle: { ...banc.getState().battle!, avance } } as never);
    banc.getState().quitterLeCombat();
  }
}

const poursuite = (banc: Banc) => pursuitOf(banc.getState());

/** Mène la poursuite jusqu'à sa fin : `distance` avant chaque manche, `choix` aux fenêtres de décision. */
function courir(banc: Banc, distance: number, choix = 'affronter'): void {
  const { chargeUtile, ...seq } = banc.getState().sequence as never as { chargeUtile: object };
  banc.setState({ sequence: { ...seq, chargeUtile: { ...chargeUtile, distance } } } as never);
  draineCascade(banc.getState, 200, undefined, (etape) => etape.options?.find((o) => o.key === choix)?.key ?? etape.options?.[0]?.key as never);
}

describe('fuir un combat ouvre une poursuite', () => {
  it('les fuyards contre les adversaires debout qui le peuvent, à leur écart sur le plateau', () => {
    const banc = rencontre(['h1', 'h2']);
    const [brise, immobile, coureur] = ennemis(banc);
    poserLEtat(brise, COND.brise, 1, banc.getState().catalogue);
    immobile.movement = 0;
    fuir(banc, ['h1']);
    expect(poursuite(banc), 'un héros encore au combat : aucune poursuite').toBeNull();
    fuir(banc, ['h2']);
    expect(poursuite(banc)).toMatchObject({ fuyards: [{ id: 'h1' }, { id: 'h2' }], poursuivants: [{ id: coureur.id }] });
    expect(poursuite(banc)!.distance).toBeGreaterThanOrEqual(1);
    expect(poursuite(banc)!.distance).toBeLessThanOrEqual(8);
    expect(banc.getState().battle!.over).toBeNull();
  });

  it('la rupture du tour donne l’avance de la table : AA 10 l.422-434', () => {
    const banc = rencontre(['h1']);
    fuir(banc, ['h1'], AVANCE_DE_RUPTURE.fuite);
    expect(poursuite(banc)!.distance).toBe(3);
  });

  it('semés, le combat est fui, sans autre poursuite', () => {
    const banc = rencontre(['h1', 'h2']);
    fuir(banc, ['h1', 'h2']);
    courir(banc, 60);
    expect(poursuite(banc)).toBeNull();
    expect(banc.getState().battle).toMatchObject({ over: 'fuite', semes: ['h1', 'h2'] });
  });

  it('rattrapés, ils rentrent dans le même combat, un poursuivant à leur contact', () => {
    const banc = rencontre(['h1', 'h2']);
    fuir(banc, ['h1', 'h2']);
    courir(banc, -60);
    const { battle, scene } = banc.getState();
    expect(poursuite(banc)).toBeNull();
    expect(battle!.over).toBeNull();
    for (const id of ['h1', 'h2']) expect(combattant(banc, id)).toMatchObject({ outOfRencontre: false, exitReason: undefined });
    expect(battle!.bandes!.groupe, 'la bande du groupe est dissoute').toBeUndefined();
    expect(ennemis(banc).some((e) => distanceDeCombat(scene, e, combattant(banc, 'h1')) <= 1)).toBe(true);
    expect(battle!.order[battle!.turn], 'le tour passe').not.toBe('h2');
  });

  it('un volontaire s’arrête : il rentre seul face à qui s’arrête, ou sème les siens', () => {
    const banc = rencontre(['h1', 'h2']);
    fuir(banc, ['h1', 'h2']);
    courir(banc, 0, 'laisser:h2');
    const { battle } = banc.getState();
    if (combattant(banc, 'h1').outOfRencontre) {
      expect(battle!.semes).toEqual(['h1']);
      expect(ennemis(banc).filter((e) => e.exitReason === 'poursuite').length).toBe(ennemis(banc).length - 1);
    }
    expect(combattant(banc, 'h2').outOfRencontre).toBe(false);
    expect(battle!.over).toBeNull();
  });
});
