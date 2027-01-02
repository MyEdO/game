/**
 * La pitance réglée au repos est le garde-manger du jour franchi pendant lui (#4770). LDB 18 l.335-341 ; MDG 76 l.5 ;
 * LDB 66 l.20 ; LDB 09 l.552
 */
import { describe, expect, it } from 'vitest';
import { lotsDeCale, quantitesDeCale } from '../engine/caleDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { feedFromMeal, rationCount } from '../engine/provisions';
import { fixtureText } from '../i18n/fixtureText';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import type { OpenRestOpts, RestFood } from './chambresDuRepos';
import { emptyScene } from './monde/sceneNeuve';

const VIVRE = 'ration-nourriture-preservee';
const [ANNA, BERT] = ['anna', 'bert'];

const heros = (id: string, rations: number) => combattantDeTest({
  id, label: id, camp: 'groupe', items: Array.from({ length: rations }, () => itemFromTrappingById('ration', idsDeTest)!),
});

/** Le banc au soir du premier jour, `rations` au sac de chacun ; en mer sur `cale` rations si elle est donnée. */
function auSoir(rations: Record<string, number>, cale?: number): Banc {
  const banc = ouvrirLeBanc();
  banc.setState({
    scene: emptyScene('scene-test', 10, 10), battle: null, gameTime: 20 * 60, lastUpkeepDay: 0, lastNightDay: 0,
    party: Object.entries(rations).map(([id, n]) => heros(id, n)),
  });
  if (cale !== undefined) {
    banc.setState((s) => ({
      vessel: { uid: 'navire-de-test', vehicleId: 'cogue', jauges: moralDeTest(), crew: [], waterLitres: 1000, provisions: lotsDeCale({ [VIVRE]: cale }, s.gameTime) } as never,
      travelPlan: { sea: {} } as never,
    }));
  }
  return banc;
}
const ouvrir = (banc: Banc, o: Pick<OpenRestOpts, 'places' | 'jours'> = { places: { camp: true } }) =>
  banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, ...o });
const pitances = (banc: Banc) => Object.fromEntries(Object.entries(banc.getState().pendingRest!.perHero).map(([id, { food }]) => [id, food]));
const offertes = (banc: Banc, id: string) => (['repas', 'maison', 'ration', 'rien'] as RestFood[]).filter((food) => {
  banc.getState().fenetreChoisir('repos', 'pitance', food, id);
  return pitances(banc)[id] === food;
});
/** Joue la nuit réglée jusqu'à l'aube, les Tests du camp au d100 `camp`, tout autre réussi. */
function dormir(banc: Banc, camp = 100): void {
  banc.getState().fenetreValider('repos');
  draineEtapes(banc.getState, 100, (e) => (e.kind.startsWith('campement') ? camp : 1));
  expect([banc.getState().pendingRest, banc.getState().pendingCascade]).toEqual([null, null]);
}
const etat = (banc: Banc) => banc.getState().party.map((h) => [h.id, rationCount(h), h.hunger?.days ?? 0]);

describe('la pitance du repos commande le repas du jour franchi (#4770)', () => {
  it('« rien » fait monter la Faim du seul qui l’a choisi, sac plein ; la ration par défaut se prend au sac', () => {
    const banc = auSoir({ [ANNA]: 3, [BERT]: 3 });
    ouvrir(banc);
    expect(pitances(banc)).toEqual({ [ANNA]: 'ration', [BERT]: 'ration' });
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', ANNA);
    dormir(banc);
    expect(etat(banc)).toEqual([[ANNA, 3, 1], [BERT, 2, 0]]);
  });

  it('le choix vaut pour chaque nuit du séjour', () => {
    const banc = auSoir({ [ANNA]: 5, [BERT]: 5 });
    ouvrir(banc, { places: { camp: true }, jours: 3 });
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', ANNA);
    dormir(banc);
    expect(etat(banc)).toEqual([[ANNA, 5, 3], [BERT, 2, 0]]);
  });

  it('le jour d’avant le repos garde son garde-manger', () => {
    const banc = auSoir({ [ANNA]: 5 });
    banc.setState({ gameTime: 20 * 60 + MINUTES_PER_DAY });
    ouvrir(banc);
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', ANNA);
    dormir(banc);
    expect(etat(banc)).toEqual([[ANNA, 4, 1]]);
  });

  it('un repas déjà pris couvre le jour de qui choisit « rien »', () => {
    const banc = auSoir({ [ANNA]: 2 });
    feedFromMeal(banc.getState().party[0]);
    ouvrir(banc);
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', ANNA);
    dormir(banc);
    expect(etat(banc)).toEqual([[ANNA, 2, 0]]);
  });

  it('sans ration offerte, « rien » laisse le garde-manger ouvert à celles que le camp rapporte à l’aube', () => {
    const banc = auSoir({ [ANNA]: 0 });
    ouvrir(banc, { places: { camp: true }, jours: 2 });
    expect([pitances(banc)[ANNA], offertes(banc, ANNA)]).toEqual(['rien', ['rien']]);
    dormir(banc, 1);
    expect(etat(banc)[0][2]).toBe(0);
  });

  it('en mer, la ration s’offre par défaut à qui n’en porte pas et se prend à la cale ; « rien » n’y prend rien', () => {
    const banc = auSoir({ [ANNA]: 0, [BERT]: 4 }, 10);
    ouvrir(banc, { places: { bord: true } });
    expect([pitances(banc), offertes(banc, ANNA)]).toEqual([{ [ANNA]: 'ration', [BERT]: 'ration' }, ['ration', 'rien']]);
    banc.getState().fenetreChoisir('repos', 'pitance', 'ration', ANNA);
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', BERT);
    dormir(banc);
    expect([etat(banc), quantitesDeCale(banc.getState().vessel!.provisions)]).toEqual([[[ANNA, 0, 0], [BERT, 4, 1]], { [VIVRE]: 9 }]);
  });

  it('en mer, cale vide : la ration du sac ne s’offre pas', () => {
    const banc = auSoir({ [ANNA]: 4 }, 0);
    ouvrir(banc, { places: { bord: true } });
    expect(offertes(banc, ANNA)).toEqual(['rien']);
  });
});
