/**
 * Scénario « Colonie de Lustrie » (MyEdO/game#5480) : le scénario lancé par le lanceur unique (`lancerLeScenario`),
 * l'interlude ouvert au lancement dans la colonie d'auteur, ses dés d'Événement posés sans effet, ses achats (le Port)
 * passés. Chaque Activité de la colonie est offerte sans refus au héros qui la porte, et la Construction navale se
 * joue de bout en bout.
 * Lustria 88 l.15-87
 */
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/colonie-de-lustrie';
import { refusDuChoix } from '../choixDeFenetre';
import { tirerSansEffet } from '../interlude.testkit';
import { bourseOf } from '../../engine/bourse';
import { toBrass } from '../../engine/money';

let banc: Banc;
const get = () => banc.getState();

beforeEach(() => {
  banc = ouvrirLeBanc();
  lancerLeScenario(get, banc.setState, lancementDuScenario(scenario, idsDeTest, get().catalogue));
  tirerSansEffet(get);
  get().fenetreValider('interlude');
});

describe('colonie-de-lustrie — les Activités de la colonie', () => {
  it('chacune est offerte sans refus, dès le lancement, au héros qui la porte', () => {
    const offertes: [string, string][] = [
      ['soldat-de-test', 'deforestation'], ['soldat-de-test', 'construction'], ['soldat-de-test', 'divertir-les-colons'], ['soldat-de-test', 'construction-navale'],
      ['soldat-de-test', 'rationnement'], ['soldat-de-test', 'financer-une-expedition'], ['pretre-de-test', 'communion-avec-les-anciens'],
    ];
    expect(offertes.map(([heros, activite]) => [activite, refusDuChoix(get(), 'interlude', 'activite', activite, heros)]))
      .toEqual(offertes.map(([, activite]) => [activite, null]));
  });

  it('la Construction navale se joue en quatre gestes (Activité, bateau, Bois, pratiquer) : le bateau est au soldat, au lieu, payé de sa bourse', () => {
    const avant = toBrass(bourseOf(get().party[0]));
    get().fenetreChoisir('interlude', 'activite', 'construction-navale', 'soldat-de-test');
    get().fenetreChoisir('interlude', 'possession', 'barque-fluviale', 'soldat-de-test');
    get().fenetreChoisir('interlude', 'montant', 0, 'soldat-de-test');
    get().fenetreChoisir('interlude', 'pratiquer', true, 'soldat-de-test');
    const navire = get().possessions.find((p) => p.nature === 'navire');
    expect([navire && { ownerId: navire.ownerId, vehicleId: navire.vehicleId, location: navire.location }, avant - toBrass(bourseOf(get().party[0]))])
      .toEqual([{ ownerId: 'soldat-de-test', vehicleId: 'barque-fluviale', location: { kind: 'au-lieu', ref: { lieu: 'colonie-de-lustrie' } } }, 6 * 240]);
  });
});
