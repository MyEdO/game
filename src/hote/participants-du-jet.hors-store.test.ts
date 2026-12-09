/**
 * Le réglage des participants d'un Test de groupe, à la fenêtre de l'hôte : une rangée de valeurs, chacune la liste
 * qu'un clic pose ; pressées, celles qui ôtent un participant retenu. LDB 12 l.189 ; #6561
 * Le réglage de la voie d'un Test « de X ou de Y » : chaque voie que le groupe peut tenter, nommée, la retenue pour valeur.
 * LDB 12 l.193 ; EDOC 08 l.27
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { runFlow } from '../noyau/combatEffects';
import { testFlow } from '../noyau/monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fenetreADessiner } from './gestes';
import { elementsDesGestes } from './elements';
import type { Appel, Bouton, Choix } from './elements';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const heros = (id: string, dexterite: number) => combattantDeTest({ id, label: id, kind: 'heros', characteristics: { dexterite } });

/** La rangée des participants que la fenêtre dessine. */
const rangee = (): Choix => {
  const gestes = (fenetreADessiner(banc.getState())?.gestes ?? []).filter((g) => g.ouvert && g.cle === 'jetRegler@test#participants');
  const [element] = elementsDesGestes(gestes);
  return element as Choix;
};
const lue = () => rangee().valeurs.map((b: Bouton) => [b.libelle, (b.jeu as Appel).args, b.presse, b.refus]);

describe('réglage des participants à la fenêtre', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingTest: null, party: [heros('h1', 55), heros('h2', 35)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  });

  it('une rangée de choix : chaque valeur pose sa liste, pressée quand elle ôte un participant retenu', () => {
    expect(rangee().type).toBe('choix');
    expect(lue()).toEqual([['h1', ['test', 'participants', ['h2']], true, null], ['h2', ['test', 'participants', ['h1']], true, null]]);
  });

  it('le clic joue la liste de sa valeur ; celle qui rajoute un membre n’est plus pressée', () => {
    const [h1] = rangee().valeurs;
    (banc.getState().jetRegler as (...a: unknown[]) => void)(...(h1.jeu as Appel).args);
    expect(banc.getState().pendingTest!.actorId).toBe('h2');
    expect(lue().map(([libelle, , presse]) => [libelle, presse])).toEqual([['h1', false], ['h2', true]]);
  });
});

describe('réglage de la voie à la fenêtre', () => {
  const savant = combattantDeTest({ id: 'savant', label: 'savant', kind: 'heros', skills: [{ id: 'savoir', spec: 'reikland', advances: 40 }] as never });
  const guide = combattantDeTest({ id: 'guide', label: 'guide', kind: 'heros', skills: [{ id: 'orientation', advances: 30 }] as never });
  /** L'argument `valeur` du réglage de la voie : la voie retenue, et chaque voie offerte, nommée. */
  const laVoie = () => {
    const geste = (fenetreADessiner(banc.getState())?.gestes ?? []).find((g) => g.cle === 'jetRegler@test#voie');
    const valeur = geste?.arguments.find((a) => a.nom === 'valeur');
    return [geste?.ouvert, valeur?.valeur, valeur?.valeurs?.map((v) => [v.valeur, v.libelle, v.refus])];
  };

  beforeEach(() => {
    banc.setState({ battle: null, pendingTest: null, party: [savant, guide] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'orientation' }, ou: [{ skill: { id: 'savoir', spec: 'reikland' } }], requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  });

  it('chaque voie que le groupe peut tenter, nommée ; la voie du meilleur, retenue', () => {
    expect(laVoie()).toEqual([true, 'savoir|reikland', [['orientation', 'Orientation', null], ['savoir|reikland', 'Savoir (Reikland)', null]]]);
  });

  it('la voie réglée est la valeur courante, et le jeteur de cette voie jette', () => {
    banc.getState().jetRegler('test', 'voie', 'orientation');
    expect([laVoie()[1], banc.getState().pendingTest?.actorId]).toEqual(['orientation', 'guide']);
  });
});
