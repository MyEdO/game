/**
 * Scénario `mercenaires-a-l-interlude` (MyEdO/game#7489) : le meneur engage chaque mercenaire à son tarif, sort de la
 * taverne, et l'interlude joue ce que chacun lui doit. LDB 75 l.5 ; LDB 23 l.5, l.197-232
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceEtapeCascade, draineCascade } from '../cascade.testkit';
import { bourse, participant, pratiquer, tirerSansEffet, activiteOuverte, idDeLActivite } from '../interlude.testkit';
import { lesDesA } from '../battleRng.testkit';
import { coutDeReputation } from '../verdictsDInterlude/periode';
import { lancerLeScenario } from '../lancementDeScenario';
import { validateScene } from '../validateScene';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/mercenaires-a-l-interlude';
import { idDuTest, testOuvert } from '../testDeScene.testkit';

const CAT = catalogueDuBanc();

function ouvrirLaTaverne(): { banc: Banc; meneur: string } {
  const banc = ouvrirLeBanc({ graine: 7489, desFixes: false });
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(scenario, idsDeTest, CAT));
  draineCascade(banc.getState);
  return { banc, meneur: banc.getState().party[0].id };
}
/** Le groupe marche jusqu'à la sortie de la taverne. */
function sortir(banc: Banc): void {
  banc.getState().cliquerLaCase({ x: 11, y: 4 });
  expect(banc.getState().interlude, 'témoin : la sortie ouvre l’interlude').not.toBeNull();
}

it('sa scène passe la validation', () => {
  expect(validateScene([scenario.construire(idsDeTest, CAT).scene], undefined, undefined, CAT).filter((w) => w.level === 'error')).toEqual([]);
});

describe('de l’offre à la phase d’Activités', () => {
  it.each([
    ['charlatan', 'mener-observer', 15, 'cible-avertie', 99],
    ['coureur', 'mener-nouvelles', 9, 'questions-reperees', 98],
  ])('%s, `%s` à %i sous : payé d’avance, jeté par lui, au revers `%s`, sans coûter d’Activité', (mercenaire, offre, prix, drapeau, roll) => {
    const { banc, meneur } = ouvrirLaTaverne();
    const avant = bourse(banc, meneur);
    banc.getState().jouerAction(mercenaire, offre);
    expect([avant - bourse(banc, meneur), banc.getState().pendingOrders.map((o) => o.heroId)]).toEqual([prix, [meneur]]);
    sortir(banc);
    const { left } = participant(banc, meneur);
    lesDesA(1, roll, () => avanceEtapeCascade(banc.getState));
    expect(banc.getState().flags[drapeau]).toBe(true);
    tirerSansEffet(banc.getState);
    expect([banc.getState().interlude?.phase, banc.getState().pendingOrders]).toEqual(['activities', []]);
    expect(participant(banc, meneur).left).toBe(left);
  });

  it('les deux aides, à 5 et 3 sous, valent une fois chacune à l’Activité que le héros prend', () => {
    const { banc, meneur } = ouvrirLaTaverne();
    const avant = bourse(banc, meneur);
    banc.getState().jouerAction('charlatan', 'aider-observer');
    banc.getState().jouerAction('coureur', 'aider-reputation');
    expect(avant - bourse(banc, meneur)).toBe(5 + 3);
    sortir(banc);
    tirerSansEffet(banc.getState);
    const cout = () => coutDeReputation(banc.getState(), garanti(banc.getState().party.find((h) => h.id === meneur), meneur, 'meneur'), 'reputation');
    const aide = cout();
    pratiquer(banc.getState, meneur, 'observer-une-cible', { cible: 'personne:test-mercenaires-a-l-interlude/marchand' });
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: meneur, mods: [{ label: 'Lothar Brandt', value: 20 }] });
    banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
    banc.actions.jetValider('cascade');
    expect(participant(banc, meneur).modificateurs?.length).toBe(1);
    const enBourse = bourse(banc, meneur);
    pratiquer(banc.getState, meneur, 'reputation');
    expect([activiteOuverte(banc.getState())?.heroId, enBourse - bourse(banc, meneur)]).toEqual([meneur, aide]);
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.actions.jetValider('cascade');
    expect(participant(banc, meneur).modificateurs).toEqual([]);
    expect(cout()).toBeGreaterThan(aide);
  });
});
