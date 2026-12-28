/**
 * L'attaque gratuite ou supplémentaire se marque où elle se jette (`AttackResult.dmgProxy`), que sa défense passe ou non par
 * la fenêtre du défenseur : la Taille n'ajoute ses Dégâts qu'à l'attaque normale. CRB 115 l.220 ; LDB 14 l.183
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE as EPEE, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { combatDeLElan, herosDeLElan, DUEL_5E } from './elanDuDuel.testkit';
import { lancerLAttaque } from './combat/enchainement';
import { resolveAttack } from './combat/resolution';
import { ouvrirLaDefense } from './defenseReactive.testkit';
import { dmgProxyDuCoup } from './mount';
import { sousLesTaillesDuCoup } from '../engine/tailles.testkit';
import { bonusDeForce } from '../engine/characteristics';
import { imposerLesD100, jeterLeD100 } from './battleRng.testkit';
import type { Combatant } from '../engine/types';
import type { AttaqueDue } from './pendings/attaque';
import type { SuiteDeCoup } from './pendings/coup';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee } from './attaque.testkit';

const CAT = sousLesTaillesDuCoup(DUEL_5E);
const GRATUITE = { gratuite: true };
const MELEE = { ...EPEE, sizeless: true };

let banc: Banc;
const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);
function duel(): { H: Combatant; E: Combatant } {
  banc = ouvrirLeBanc({ catalogue: CAT });
  banc.getState().ensemencerLeTirage(3);
  const { H: [H], E: [E] } = combatDeLElan(banc, testScene(), [herosDeLElan()], 1);
  for (const c of [H, E]) { vif(c).size = 'monstrueuse'; vif(c).weapons = [MELEE]; }
  return { H: vif(H), E: vif(E) };
}
/** Le résultat du jet de l'attaque en attente `pa` du héros. */
function jete(pa: Partial<AttaqueDue>, avant: (h: Combatant) => void = () => {}) {
  const { H, E } = duel();
  avant(H);
  banc.setState({ ...attaquePosee({ attackerId: H.id, targetId: E.id, location: null, result: null, ...pa } as AttaqueDue) });
  lancerLAttaque(banc.getState, banc.setState, jeterLeD100);
  return attaqueEnCours(banc.getState())!.result!;
}

describe('la marque de l’attaque gratuite ou supplémentaire', () => {
  it('attaque pilotée : absente de l’attaque normale, posée au balayage, à la seconde arme et à la gratuite tenue', () => {
    expect(jete({}).dmgProxy).toBeUndefined();
    expect([jete({ cleave: true }), jete({ dualSecond: true }), jete({ freeManeuverId: 'pietinement' })].map((r) => r.dmgProxy)).toEqual([GRATUITE, GRATUITE, GRATUITE]);
  });

  it('Frénésie : l’attaque d’Arme gratuite du tour, puis plus l’attaque de l’Action', () => {
    const frenetique = (depuis: number) => (h: Combatant) => { h.psychState = [{ type: 'frenesie', active: true } as never]; h.freeAttacksThisTurn = { arme: depuis }; };
    expect(jete({}, frenetique(0)).dmgProxy).toEqual(GRATUITE);
    expect(jete({}, frenetique(1)).dmgProxy).toBeUndefined();
  });

  it('attaque de la machine : la fenêtre du défenseur la porte selon la suite du coup', () => {
    const porte = (suite: SuiteDeCoup = { passe: PASSE }) => {
      const { H, E } = duel();
      expect(ouvrirLaDefense(banc.getState, banc.setState, E, H, MELEE, suite), 'la fenêtre s’ouvre').toBe(true);
      return defenseEnCours(banc.getState())!.dmgProxy;
    };
    expect(porte()).toBeUndefined();
    expect(porte({ passe: PASSE, gratuitesALaTouche: true, enchainement: { mode: 'auto' } })).toBeUndefined();
    expect([
      porte({ passe: PASSE, restitution: { prevActed: true } }), porte({ passe: PASSE, secondeFrappe: true }),
      porte({ passe: PASSE, enchainement: { mode: 'chaine', hitIds: [], n: 1, bcc: 1, fm: false } as never }),
    ]).toEqual([GRATUITE, GRATUITE, GRATUITE]);
  });

  it('à jets égaux, l’attaque normale fait deux Bonus de Force de plus que la gratuite', () => {
    const degats = (gratuite: boolean) => {
      const { H, E } = duel();
      imposerLesD100(11, 99);
      const r = resolveAttack(banc.getState, H, E, MELEE, jeterLeD100, 'corps', undefined, undefined, undefined, undefined, undefined, undefined, true, gratuite)!.res;
      return { r, bf: bonusDeForce(H, CAT) };
    };
    const normale = degats(false);
    expect(normale.r.hit).toBe(true);
    expect(normale.r.damage! - degats(true).r.damage!).toBe(2 * normale.bf);
  });

  it('la Charge montée garde son Bonus de Force et sa Taille, gratuite ou non ; à pied, la marque seule', () => {
    const { H, E } = duel();
    const monte = { ...H, mountId: E.id };
    const charge = dmgProxyDuCoup([monte, E], monte, { fromCharge: true }, CAT);
    expect(charge).toMatchObject({ size: 'monstrueuse' });
    expect(dmgProxyDuCoup([monte, E], monte, { fromCharge: true, gratuite: true }, CAT)).toEqual({ ...charge, gratuite: true });
    expect([dmgProxyDuCoup([H, E], H, {}, CAT), dmgProxyDuCoup([H, E], H, { gratuite: true }, CAT)]).toEqual([undefined, GRATUITE]);
  });
});
