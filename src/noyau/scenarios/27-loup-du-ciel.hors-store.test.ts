import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { cargoTotalEnc } from '../../engine/cargo';
import { toBrass } from '../../engine/money';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { testScenarios } from '../../scenes/test-scenarios/index';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { seedBattleRng } from '../battleRng';
import { partyMoneyTotal } from '../bourseFlow';
import { draineCascade, type PoseDe } from '../cascade.testkit';
import { positionDuGroupe } from '../compagnies';
import { lancerLeScenario } from '../lancementDeScenario';
import { refusDeDepart } from '../travelFlow';

/** « Le Loup du Ciel » : le vol de Karak Skygg à Middenheim, le plein à l'escale, puis le retour. EER 014 l.7-45 */
const scen = testScenarios.find((s) => s.id === 'loup-du-ciel')!;
const ROUTE = 'karak-skygg-middenheim';
const NAVIRE = 'dirigeable-moyen';

let banc: Banc;
const get = () => banc.getState();
const soute = () => cargoTotalEnc(get().vessel?.cargo ?? [], 'charbon');

/** Réussit chaque Test, sans vent au départ. */
const beauTemps: PoseDe = (e) => (e.kind === 'volVentForce' ? 1 : e.target != null ? 3 : undefined);

function volerVers(lieu: string): void {
  get().partirEnVoyage(ROUTE, NAVIRE, { cadence: 'jourParJour' });
  for (let i = 0; i < 20 && get().travelPlan; i++) {
    if (get().pendingCascade) draineCascade(get, 200, beauTemps);
    else if (get().pendingRest) get().fenetreValider('repos');
  }
  expect(get().travelPlan).toBeNull();
  expect(positionDuGroupe(get())?.lieu).toBe(lieu);
  expect(get().vessel?.escale).toBe(lieu);
}

describe('Scénario Le Loup du Ciel', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
    lancerLeScenario(get, banc.setState, lancementDuScenario(scen, idsDeTest, get().catalogue));
    draineCascade(get, 200);
    seedBattleRng(7);
  });

  it('s’envole à deux pilotes, brûle son charbon jusqu’à Middenheim, y refait le plein et revient', () => {
    expect(refusDeDepart(get(), ROUTE, NAVIRE)).toBeNull();
    const plein = soute();
    volerVers('middenheim');
    const brule = plein - soute();
    expect(brule, 'au moins trois tranches de turbine').toBeGreaterThan(30);
    expect(get().travelRecap?.days.every((j) => j.air)).toBe(true);
    get().fenetreFermer('recitDeVoyage');

    const bourse = toBrass(partyMoneyTotal(get));
    get().avitaillerLeNavire({}, 0, { charbon: brule });
    expect(soute()).toBe(plein);
    expect(toBrass(partyMoneyTotal(get))).toBeLessThan(bourse);

    volerVers('karak-skygg');
  });
});
