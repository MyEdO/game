import { describe, it, expect } from 'vitest';
import { fixtureText } from '../i18n/fixtureText';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { couchagesDeLaNuit, restCost, type PendingRest } from './restFlow';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import { withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { carteEcrite } from './worldMap';
import type { ModificateurDuMarcheDIntermede } from './opsDIntermede';
import { emptyScene } from './monde/scene';
import { reposEnVue } from './reposEnVue';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { etatInitialDuJeu } from './etat';
import { avecLaPosition } from './compagnies';

const hero = (id: string): Combatant => ({ id, name: id, items: [], wounds: { current: 10, max: 10 }, conditions: [] } as unknown as Combatant);

const source = { book: 'livre-du-banc', page: 1 } as const;
const commune = 'chambre-commune-nuit';
const privee = 'chambre-privee-nuit';
const repas = 'repas-auberge';
const couchageCommun = { id: 'commune', source } as const;
const couchagePrive = { id: 'chambre', source } as const;
const couchageRepas = { id: 'repas', source } as const;

const tarif = (id: string, brass: number): NonNullable<LivreDeTest['trappings.json']>[number] => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: 'commune',
  damage: null, qualities: [], price: fromBrass(brass), source, service: true,
});

const tarifs = [tarif(commune, 34), tarif(privee, 55), tarif(repas, 17)];
/** LDB 66 l.5, l.28 ; TAV 18 l.29-31 */
const LA_NUIT: LivreDeTest['regles.json'] = [{
  type: 'regles', id: 'nuit-a-l-auberge', label: 'Nuit à l’auberge', source, nuitALAuberge: {
    qualites: { pietre: { prixPct: 50, courantePct: 10 }, normale: { prixPct: 100, courantePct: 0 }, grande: { prixPct: 200, courantePct: 0 } },
    chambres: { chambre: { lits: 2, prixPct: 100 }, grande: { lits: 4, prixPct: 200 }, belle: { lits: 2, prixPct: 200 } },
  },
}] as never;
const livreDesTarifs = catalogueDeTest({ 'trappings.json': tarifs, 'regles.json': LA_NUIT });

function sousLeLivreDuRepos(livre: LivreDeTest = {}): ReturnType<typeof catalogueDeTest> {
  const fond = catalogueDuBanc();
  const objetsDuRepos = livre['trappings.json'] ?? tarifs;
  const ids = new Set(objetsDuRepos.map(({ id }) => id));
  return catalogueDeTest({
    ...bibliothequeDe(fond), ...livre,
    'trappings.json': [...(fond['trappings.json'] ?? []).filter(({ id }) => !ids.has(id)), ...objetsDuRepos],
  });
}

/** Les régions des cartes de la suite, et la mauvaise récolte au Reikland. */
const REGIONS = [{ id: 'reikland', label: 'Reikland' }, { id: 'ostland', label: 'Ostland' }];
const RECOLTE_AU_REIKLAND: ModificateurDuMarcheDIntermede = { source: 'mauvaise-recolte', region: regionDeTest('reikland'), prixDesAlimentsPct: 100 };

const basePending = (perHero: PendingRest['perHero']): PendingRest => ({
  places: { auberge: true }, couchages: [couchageCommun, couchagePrive, couchageRepas],
  lieu: { nom: fixtureText('Auberge') }, quality: 'normale', jours: 1, perHero, phase: 'setup',
});

describe('restCost (restFlow) résout les MÊMES prix que le catalogue trappings (LDB 66 l.12-16)', () => {
  it('chambre commune/nuit : restCost == price du trapping "chambre-commune-nuit"', () => {
    const h = hero('a');
    const cost = restCost(basePending({ a: { lodging: 'commune', food: 'rien' } }), [h], livreDesTarifs);
    expect(toBrass(cost)).toBe(34);
  });

  it('belle chambre/nuit : deux lits, au double de la chambre (TAV 18 l.29-31)', () => {
    const p = { ...basePending({ a: { lodging: 'belle-1', food: 'rien' }, b: { lodging: 'belle-1', food: 'rien' } }), couchages: [{ id: 'belle', source } as const] };
    const troupe = [hero('a'), hero('b'), hero('c')];
    expect(toBrass(restCost(p, troupe, livreDesTarifs))).toBe(110);
    expect(couchagesDeLaNuit(p, troupe, 'c').flatMap(({ id, chambre, refus }) => (chambre ? [[id, chambre.lits, refus]] : [])))
      .toEqual([['belle-1', 2, { motif: 'chambrePleine' }], ['belle-2', 2, null]]);
  });

  it('chambre privée/nuit (2 convives) : restCost == price du trapping "chambre-privee-nuit"', () => {
    const a = hero('a'); const b = hero('b');
    const cost = restCost(basePending({ a: { lodging: 'chambre-1', food: 'rien' }, b: { lodging: 'chambre-1', food: 'rien' } }), [a, b], livreDesTarifs);
    expect(toBrass(cost)).toBe(55);
  });

  it('repas, auberge : restCost == price du trapping "repas-auberge"', () => {
    const h = hero('a');
    const cost = restCost(basePending({ a: { lodging: 'dehors', food: 'repas' } }), [h], livreDesTarifs);
    expect(toBrass(cost)).toBe(17);
  });

  it('refuse le tarif manquant et accepte la gratuité déclarée', () => {
    const sansTarif = catalogueDeTest({ 'regles.json': LA_NUIT });
    const h = hero('a');
    const nuit = basePending({ a: { lodging: 'commune', food: 'rien' } });
    expect(() => restCost(nuit, [h], sansTarif)).toThrow(commune);
    const gratuite = { ...nuit, couchages: [{ ...couchageCommun, price: { brass: 0 } }] };
    expect(toBrass(restCost(gratuite, [h], sansTarif))).toBe(0);
  });

  it.each([
    ['bourg', undefined, 2],
    ['hors-region', undefined, 1],
    ['bourg', 7.25, 2],
    ['bourg', 0, 2],
  ] as const)('tarife et débite la même note de repos depuis %s pour le prix de repas %s', (lieu, prixAuteur, facteur) => {
    const h = withBourseMoney(combattantDeTest({ id: 'mara', camp: 'groupe' }), fromBrass(240), idsDeTest);
    const banc = ouvrirLeBanc({ catalogue: sousLeLivreDuRepos(), etat: {
      party: [h], scene: emptyScene(lieu, 2, 2), ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest(lieu) }),
      worldMap: carteEcrite({
        id: 'carte', label: 'Carte', routes: [], regions: REGIONS,
        places: [
          { id: 'bourg', label: 'Bourg', scene: { id: 'bourg' }, pos: { x: 0, y: 0 }, region: { id: 'reikland' } },
          { id: 'hors-region', label: 'Hors région', scene: { id: 'hors-region' }, pos: { x: 1, y: 1 }, region: { id: 'ostland' } },
        ],
      }),
      modificateursDuMarcheDIntermede: [RECOLTE_AU_REIKLAND],
    } });
    const couchages = [
      { id: 'commune' as const },
      { id: 'repas' as const, ...(prixAuteur === undefined ? {} : { price: { brass: prixAuteur } }) },
    ];
    const auteur = structuredClone(couchages);
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Auberge') }, places: { auberge: true }, quality: 'pietre', couchages });
    banc.getState().fenetreChoisir('repos', 'couchage', 'commune', h.id);
    banc.getState().fenetreChoisir('repos', 'pitance', 'repas', h.id);

    const prixRepas = prixAuteur === undefined ? Math.ceil(17 * facteur / 2) : Math.round(prixAuteur * facteur);
    const total = 17 + prixRepas;
    expect(toBrass(reposEnVue(banc.getState())!.note!.cout)).toBe(total);
    expect(couchages).toEqual(auteur);
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreValider('repos');
    expect(avant - toBrass(partyMoneyTotal(banc.getState))).toBe(total);
  });

  it.each([
    ['reikland', 6, 12],
    ['ostland', 6, 6],
    [undefined, 6, undefined],
    [undefined, 0, 0],
  ] as const)('tarife le repas sur une route de %s (prix de départ %s, prix de halte %s)', (region, prix, prixRepas) => {
    const bourg = emptyScene('bourg', 2, 2);
    const h = withBourseMoney(combattantDeTest({ id: 'mara', camp: 'groupe' }), fromBrass(240), idsDeTest);
    const route = {
      id: 'route', a: { id: lieuDeTest('depart') }, b: { id: lieuDeTest('arrivee') }, km: 24, modes: ['pied' as const],
      inns: true, ...(region === undefined ? {} : { region: { id: region } }),
    };
    const banc = ouvrirLeBanc({ catalogue: sousLeLivreDuRepos(), etat: {
      party: [h], scene: bourg,
      worldMap: carteEcrite({
        id: 'carte', label: 'Carte', routes: [route], regions: REGIONS,
        places: [
          { id: route.a.id, label: 'Départ', scene: { id: bourg.id }, pos: { x: 0, y: 0 } },
          { id: route.b.id, label: 'Arrivée', scene: { id: bourg.id }, pos: { x: 1, y: 1 } },
        ],
      }),
      travelPlan: {
        routeId: route.id, fromPlaceId: lieuDeTest(route.a.id), toPlaceId: lieuDeTest(route.b.id), mode: 'pied',
        hoursPerDay: 1, km: route.km, kmDone: 6, diseasesAtStart: [], interrupted: false,
      },
      modificateursDuMarcheDIntermede: [RECOLTE_AU_REIKLAND],
    } });

    banc.getState().offrirLeRepos({
      lieu: { route: { de: lieuDeTest(route.a.id), vers: lieuDeTest(route.b.id) } },
      places: { auberge: true }, travelHalt: true,
      couchages: [{ id: 'commune', price: { brass: 5 } }, { id: 'repas', price: { brass: prix } }],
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
    const h = withBourseMoney(combattantDeTest({ id: 'mara', camp: 'groupe', items: [ration] }), fromBrass(240), idsDeTest);
    const banc = ouvrirLeBanc({ catalogue: sousLeLivreDuRepos(), etat: {
      party: [h], scene: emptyScene('sans-region', 2, 2),
      modificateursDuMarcheDIntermede: [RECOLTE_AU_REIKLAND],
    } });
    banc.getState().offrirLeRepos({
      lieu: { nom: fixtureText('Auberge') }, places: { auberge: true, maison: true },
      couchages: [{ id: 'commune' }, { id: 'repas', ...(gratuit ? { price: { brass: 0 } } : {}) }],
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
    expect(toBrass(reposEnVue(banc.getState())!.note!.cout)).toBe(34);
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreValider('repos');
    expect(avant - toBrass(partyMoneyTotal(banc.getState))).toBe(34);
  });
});

/** EDO 84 l.196-244 ; LDB 66 l.12-16 */
describe('La nuit d’auberge sous le Catalogue de la partie', () => {
  const repasOffert = { ...couchageRepas, price: { brass: 0 } };
  const catalogueDeLaNuit = (prix: number, aube: number, couchages: NonNullable<LivreDeTest['lieux-services.json']>[number]['couchages']) =>
    sousLeLivreDuRepos({
      'trappings.json': [tarif(commune, prix)],
      'calendarPhases.json': [{ id: 'aube', type: 'calendarPhases', label: 'Aube', seuil: aube, icon: 'temps/aube' }],
      'lieux-services.json': [{ id: 'auberge', type: 'lieux-services', label: 'Auberge du banc', hebergement: true, couchages }],
    });

  it.each(['offre de nuit', 'établissement du lieu'] as const)('lit les services, la note et le réveil de A et B depuis une %s', (ouverture) => {
    const scene = emptyScene('halte', 2, 2);
    const h = combattantDeTest({ id: 'mara', camp: 'groupe' });
    const avecBourse = (brass: number) => withBourseMoney(h, fromBrass(brass), idsDeTest);
    const etatAvantLaNuit = { party: [avecBourse(50)], gameTime: 30, lastUpkeepDay: 0, derniereAubeDeLaReserve: 0, pendingCascade: null };
    const cible = ouvrirLeBanc({ etat: {
      ...etatAvantLaNuit, scene,
      ...(ouverture === 'établissement du lieu' ? {
        ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('halte') }),
        worldMap: {
          id: 'carte', label: 'Carte', routes: [],
          places: [{
            id: lieuDeTest('halte'), label: 'Halte', scene: { id: scene.id }, pos: { x: 0, y: 0 },
            services: [{ id: etablissementDeTest('cerf'), kind: { id: 'auberge' } }],
          }],
        },
      } : {}),
    } });
    const ambiante = ouvrirLeBanc();
    const lire = cible.getState;
    const ouvrir = () => {
      if (ouverture === 'établissement du lieu') lire().ouvrirLeRepos('cerf');
      else lire().offrirLeRepos({ places: { auberge: true }, lieu: { nom: fixtureText('Auberge') } });
    };
    const cote = () => reposEnVue(lire())!;
    const solde = () => toBrass(partyMoneyTotal(lire));

    cible.recomposer(catalogueDeLaNuit(34, 350, [couchageCommun]));
    expect(lire().catalogue).not.toBe(ambiante.getState().catalogue);
    ouvrir();
    expect(lire().pendingRest?.couchages.map(({ id }) => id)).toEqual(['commune']);
    expect(toBrass(cote().note!.cout)).toBe(34);
    expect(cote().note?.couverte).toBe(true);
    lire().fenetreValider('repos');
    expect(lire().pendingRest).toBeNull();
    expect(lire().gameTime).toBe(350);
    expect(solde()).toBe(16);

    cible.setState(etatAvantLaNuit);
    cible.recomposer(catalogueDeLaNuit(71, 430, [couchageCommun, repasOffert]));
    ouvrir();
    expect(lire().pendingRest?.couchages.map(({ id }) => id)).toEqual(['commune', 'repas']);
    expect(cote().note, 'la nuit s’ouvre sans ce que la bourse ne paie pas').toBeNull();
    lire().fenetreChoisir('repos', 'couchage', 'commune', h.id);
    expect(toBrass(cote().note!.cout)).toBe(71);
    expect(cote().note?.couverte).toBe(false);
    lire().fenetreValider('repos');
    expect(lire().pendingRest?.phase).toBe('setup');
    expect(lire().gameTime).toBe(30);
    expect(solde()).toBe(50);

    cible.setState({ party: [avecBourse(100)] });
    expect(cote().note?.couverte).toBe(true);
    lire().fenetreValider('repos');
    expect(lire().pendingRest).toBeNull();
    expect(lire().gameTime).toBe(430);
    expect(solde()).toBe(29);
  });
});
