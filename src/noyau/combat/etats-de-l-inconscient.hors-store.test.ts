/**
 * En combat, l'Inconscient en vie subit encore la fin de Round de ses États, héros comme adversaire ; le Test qui sauve un
 * empoisonné Inconscient échoit au Bonus d'Endurance en Rounds après sa chute.
 * LDB 16 l.74-76, l.84, l.105 ; CRB 042 l.41, l.53, l.101-105
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { hasCondition, sortirDeLaRencontre } from '../../engine/conditions';
import { poserLEtat } from '../../engine/poseDesEtats';
import { stacks } from '../../engine/pionsDEtat';
import type { Coeur } from '../../engine/modeleDeProgression';
import type { Combatant } from '../../engine/types';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceJusquAuGenre, draineCascade } from '../cascade.testkit';
import { advanceTurn } from './passageDuTour';
import { etatDeTourNeuf } from './tour';
import { emptyScene } from '../monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ graine: 1, desFixes: true }); });

const lu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const finirLeRound = () => {
  if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
  banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.length - 1 } });
  advanceTurn(banc.getState, banc.setState);
};

/** Le combat, au dernier tour du Round 1, d'un héros et de son compagnon contre deux adversaires, `id` portant `etats`. */
function enCombat(coeur: Coeur, id: 'heros' | 'adverse', ...etats: string[]): Catalogue {
  const cat = catalogueAvec({}, { regles: {}, coeur });
  banc.recomposer(cat);
  const [h, a, e, f] = [['heros', 'groupe'], ['compagnon', 'groupe'], ['adverse', 'ennemis'], ['second', 'ennemis']]
    .map(([nom, camp]) => combattantDeTest({ id: nom, camp: camp as Combatant['camp'], wounds: blessuresDeBase(30) }));
  for (const etat of etats) poserLEtat(id === 'heros' ? h : e, etat, 1, cat, { auteur: null });
  const order = [e.id, f.id, a.id, h.id];
  banc.setState({
    party: [h, a], mode: 'battle', scene: emptyScene('inconscient'),
    battle: { ...etatDeTourNeuf(), combatants: [h, a, e, f], order, baseOrder: [...order], turn: 3, round: 1, log: [], over: null },
  });
  return cat;
}

describe.each<[Coeur]>([['4e'], ['5e']])('au cœur %s', (coeur) => {
  it.each([['empoisonne', 1], ['hemorragique', 1]] as const)('le héros Inconscient perd la Blessure de l’État %s', (etat, perte) => {
    enCombat(coeur, 'heros', etat, 'inconscient');
    finirLeRound();
    draineCascade(banc.getState, 200, () => 98);
    expect(30 - lu('heros').wounds.current).toBe(perte);
  });

  it('En flammes le brûle au dé', () => {
    enCombat(coeur, 'heros', 'en-flammes', 'inconscient');
    finirLeRound();
    draineCascade(banc.getState, 200, () => 9);
    expect(lu('heros').wounds.current).toBeLessThan(30);
  });

  it('le Test qui ôte l’Empoisonné est offert au joueur du héros Inconscient, et joué d’office pour l’adversaire', () => {
    enCombat(coeur, 'heros', 'empoisonne', 'inconscient');
    finirLeRound();
    const tests = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'testDeclenche');
    expect(tests.map((s) => [s.actorId, s.teste])).toEqual([['heros', { skill: { id: 'resistance' } }]]);
    expect(avanceJusquAuGenre(banc.getState, 'testDeclenche', () => 5)).toBeTruthy();
    draineCascade(banc.getState, 20, () => 5);
    expect(hasCondition(lu('heros'), 'empoisonne')).toBe(false);

    enCombat(coeur, 'adverse', 'empoisonne', 'inconscient');
    lu('adverse').characteristics.endurance = 200;
    finirLeRound();
    expect(stacks(lu('adverse'), 'empoisonne')).toBe(0);
  });

  it('ni le mort ni le sorti de la rencontre ne subissent plus rien', () => {
    const cat = enCombat(coeur, 'heros', 'empoisonne', 'inconscient');
    lu('heros').dead = true;
    poserLEtat(lu('adverse'), 'empoisonne', 1, cat, { auteur: null });
    poserLEtat(lu('adverse'), 'inconscient', 1, cat, { auteur: null });
    sortirDeLaRencontre(lu('adverse'), 'fuite', null, [], cat);
    finirLeRound();
    draineCascade(banc.getState, 200, () => 98);
    expect([lu('heros').wounds.current, lu('adverse').wounds.current]).toEqual([30, 30]);
  });

  it('empoisonné deux Rounds avant sa chute, il ne risque sa mort qu’au Bonus d’Endurance en Rounds après elle', () => {
    const cat = enCombat(coeur, 'heros', 'empoisonne');
    lu('heros').characteristics.endurance = 35;
    const round = (): number => {
      finirLeRound();
      const n = banc.getState().pendingCascade?.participants.filter((s) => s.kind === 'testDeclenche' && s.actorId === 'heros').length ?? 0;
      draineCascade(banc.getState, 200, () => 98);
      return n;
    };
    const avant = [round(), round()];
    poserLEtat(lu('heros'), 'inconscient', 1, cat, { auteur: null });
    expect([avant, round(), round(), !!lu('heros').dead, lu('heros').mortEnSuspens]).toEqual([[1, 1], 1, 1, false, undefined]);
    expect(round()).toBe(2);
    expect(!!lu('heros').dead || !!lu('heros').mortEnSuspens).toBe(true);
  });
});
