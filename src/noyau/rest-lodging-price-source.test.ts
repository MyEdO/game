/**
 * Prix de la nuit de repos (`restFlow.restCost`, LDB 66 l.12-16) VS le catalogue `trappings.json`
 * (`chambre-commune-nuit`/`chambre-privee-nuit`/`repas-auberge`, tarifs de SERVICE — cf.
 * `src/noyau/service-trappings.hors-store.test.ts`). Convergence #343 : `restCost` RÉSOUT ces
 * ids au catalogue (`PRIX_DU_LIVRE` dérivé de `findTrappingById`, restFlow.ts), lus par `prixDeLOffre` — SOURCE
 * UNIQUE partagée avec le hub de ville. Ce test verrouille l'égalité pour qu'une dérive du tarif
 * RAW dans le catalogue reste répercutée partout (et casse la CI si un chemin la contournait).
 */
import { describe, it, expect } from 'vitest';
import { offresDeLAubergeDeScene } from './worldMap';
import { fixtureText } from '../i18n/fixtureText';
import { itemFromTrappingById } from '../engine/items';
import { restCost, type PendingRest } from './restFlow';
import { findTrappingById } from '../data';
import { fromBrass, toBrass, priceToMoney } from '../engine/money';
import type { Combatant } from '../engine/types';
import { withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { emptyNarratif } from './monde/campaignNarratif';
import { emptyScene } from './monde/scene';
import { reposEnVue } from './reposEnVue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

const hero = (id: string): Combatant => ({ id, name: id, items: [], wounds: { current: 10, max: 10 }, conditions: [] } as unknown as Combatant);

const basePending = (perHero: PendingRest['perHero']): PendingRest =>
  ({ places: { auberge: true }, offres: offresDeLAubergeDeScene(), lieu: { nom: fixtureText('Auberge') }, quality: 'normale', days: 1, perHero, phase: 'setup' });

describe('restCost (restFlow) résout les MÊMES prix que le catalogue trappings (LDB 66 l.12-16)', () => {
  it('chambre commune/nuit : restCost == price du trapping "chambre-commune-nuit"', () => {
    const h = hero('a');
    const cost = restCost(basePending({ a: { lodging: 'commune', food: 'rien' } }), [h]);
    expect(toBrass(cost)).toBe(toBrass(priceToMoney(findTrappingById('chambre-commune-nuit')!.price)));
  });

  it('chambre privée/nuit (2 convives) : restCost == price du trapping "chambre-privee-nuit"', () => {
    const a = hero('a'); const b = hero('b');
    const cost = restCost(basePending({ a: { lodging: 'chambre-1', food: 'rien' }, b: { lodging: 'chambre-1', food: 'rien' } }), [a, b]);
    expect(toBrass(cost)).toBe(toBrass(priceToMoney(findTrappingById('chambre-privee-nuit')!.price)));
  });

  it('repas, auberge : restCost == price du trapping "repas-auberge"', () => {
    const h = hero('a');
    const cost = restCost(basePending({ a: { lodging: 'dehors', food: 'repas' } }), [h]);
    expect(toBrass(cost)).toBe(toBrass(priceToMoney(findTrappingById('repas-auberge')!.price)));
  });

  it.each([
    ['bourg', undefined, 2],
    ['hors-region', undefined, 1],
    ['bourg', 7.25, 2],
    ['bourg', 0, 2],
  ] as const)('tarife et débite la même note de repos depuis %s pour le prix de repas %s', (lieu, prixAuteur, facteur) => {
    const bourg = emptyScene('bourg', 2, 2);
    const hors = emptyScene('hors-region', 2, 2);
    const h = withBourseMoney(combattantDeTest({ id: 'mara', kind: 'heros' }), fromBrass(240), idsDeTest);
    const banc = ouvrirLeBanc({ etat: {
      party: [h], scene: lieu === bourg.id ? bourg : hors,
      campaignDoc: {
        scenes: [bourg, hors], regions: { reikland: ['Reikland', [bourg.id]], ostland: ['Ostland', [hors.id]] },
        startSceneId: bourg.id, narratif: emptyNarratif(), projet: null,
      },
      modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: 'reikland', prixDesAlimentsPct: 100 }],
    } });
    const offres = [
      { id: 'commune' as const },
      { id: 'repas' as const, ...(prixAuteur === undefined ? {} : { prix: { brass: prixAuteur } }) },
    ];
    const auteur = structuredClone(offres);
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Auberge') }, places: { auberge: true }, quality: 'pietre', offres });
    banc.getState().fenetreChoisir('repos', 'couchage', 'commune', h.id);
    banc.getState().fenetreChoisir('repos', 'pitance', 'repas', h.id);

    const tarifDuLivre = (id: 'chambre-commune-nuit' | 'repas-auberge') => toBrass(priceToMoney(findTrappingById(id)!.price));
    const prixRepas = prixAuteur === undefined
      ? Math.ceil(tarifDuLivre('repas-auberge') * facteur / 2)
      : Math.round(prixAuteur * facteur);
    const total = tarifDuLivre('chambre-commune-nuit') / 2 + prixRepas;
    expect(toBrass(reposEnVue(banc.getState())!.note!.cout)).toBe(total);
    expect(offres).toEqual(auteur);
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreValider('repos');
    expect(avant - toBrass(partyMoneyTotal(banc.getState))).toBe(total);
  });

  it.each([
    ['bourg', 6, 12],
    ['autre-bourg', 6, 6],
    [undefined, 6, undefined],
    [undefined, 0, 0],
  ] as const)('tarife le repas à %s (prix de départ %s, prix de halte %s)', (ancre, prix, prixRepas) => {
    const bourg = emptyScene('bourg', 2, 2);
    const autre = emptyScene('autre-bourg', 2, 2);
    const h = withBourseMoney(combattantDeTest({ id: 'mara', kind: 'heros' }), fromBrass(240), idsDeTest);
    const route = {
      id: 'route', a: { id: lieuDeTest('depart') }, b: { id: lieuDeTest('arrivee') }, km: 24, modes: ['pied' as const],
      inns: true, ...(ancre === undefined ? {} : { ancreRegionaleDesHaltes: { id: ancre } }),
    };
    const banc = ouvrirLeBanc({ etat: {
      party: [h], scene: bourg,
      worldMap: {
        id: 'carte', label: 'Carte', routes: [route],
        places: [
          { id: lieuDeTest(route.a.id), label: 'Départ', scene: { id: bourg.id }, pos: { x: 0, y: 0 } },
          { id: lieuDeTest(route.b.id), label: 'Arrivée', scene: { id: bourg.id }, pos: { x: 1, y: 1 } },
        ],
      },
      travelPlan: {
        routeId: route.id, fromPlaceId: lieuDeTest(route.a.id), toPlaceId: lieuDeTest(route.b.id), mode: 'pied',
        hoursPerDay: 1, km: route.km, kmDone: 6, interrupted: false,
      },
      campaignDoc: {
        scenes: [bourg, autre], regions: { reikland: ['Reikland', [bourg.id]], ostland: ['Ostland', [autre.id]] },
        startSceneId: bourg.id, narratif: emptyNarratif(), projet: null,
      },
      modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: 'reikland', prixDesAlimentsPct: 100 }],
    } });

    banc.getState().offrirLeRepos({
      lieu: { route: { de: lieuDeTest(route.a.id), vers: lieuDeTest(route.b.id) } },
      places: { auberge: true }, travelHalt: true,
      offres: [{ id: 'commune', prix: { brass: 5 } }, { id: 'repas', prix: { brass: prix } }],
    });

    const vue = reposEnVue(banc.getState())!;
    expect(vue.dormeurs[0].pitance.valeurs.some(({ valeur }) => valeur === 'repas')).toBe(prixRepas !== undefined);
    banc.getState().fenetreChoisir('repos', 'couchage', 'commune', h.id);
    banc.getState().fenetreChoisir('repos', 'pitance', prixRepas === undefined ? 'rien' : 'repas', h.id);
    const total = 5 + (prixRepas ?? 0);
    expect(toBrass(reposEnVue(banc.getState())!.note!.cout)).toBe(total);
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreValider('repos');
    expect(avant - toBrass(partyMoneyTotal(banc.getState))).toBe(total);
  });

  it.each([false, true])('en région inconnue le repos reste ouvert (repas gratuit : %s)', (gratuit) => {
    const ration = itemFromTrappingById('ration', idsDeTest)!;
    const h = withBourseMoney(combattantDeTest({ id: 'mara', kind: 'heros', items: [ration] }), fromBrass(240), idsDeTest);
    const banc = ouvrirLeBanc({ etat: {
      party: [h], scene: emptyScene('sans-region', 2, 2),
      modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: 'reikland', prixDesAlimentsPct: 100 }],
    } });
    banc.getState().offrirLeRepos({
      lieu: { nom: fixtureText('Auberge') }, places: { auberge: true, maison: true },
      offres: [{ id: 'commune' }, { id: 'repas', ...(gratuit ? { prix: { brass: 0 } } : {}) }],
    });
    const vue = reposEnVue(banc.getState())!;
    expect(vue.dormeurs[0].couchage.valeurs.map(({ valeur }) => valeur)).toContain('commune');
    expect(vue.dormeurs[0].pitance.valeurs.map(({ valeur }) => valeur)).toEqual(gratuit
      ? ['repas', 'maison', 'ration', 'rien']
      : ['maison', 'ration', 'rien']);
    const motif = expect.objectContaining({
      sorte: 'donnee', cible: { category: 'effectTableRows', id: 'mauvaise-recolte' },
      detail: { nature: 'prixDesAlimentsSansRegion' },
    });
    if (gratuit) expect(banc.getState().journal).not.toContainEqual(motif);
    else expect(banc.getState().journal).toContainEqual(motif);

    banc.getState().fenetreChoisir('repos', 'couchage', 'commune', h.id);
    banc.getState().fenetreChoisir('repos', 'pitance', gratuit ? 'repas' : 'maison', h.id);
    const chambre = toBrass(priceToMoney(findTrappingById('chambre-commune-nuit')!.price));
    expect(toBrass(reposEnVue(banc.getState())!.note!.cout)).toBe(chambre);
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreValider('repos');
    expect(avant - toBrass(partyMoneyTotal(banc.getState))).toBe(chambre);
  });
});
