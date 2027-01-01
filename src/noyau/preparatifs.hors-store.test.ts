/**
 * Les préparatifs d'un trajet (`preparatifsDuTrajet`), sur des objets, un profil et un temps de fixture.
 * LDB 18 l.324-336 ; EDOC 050 l.9, EDOC 052 l.9-41, EDOC 053 l.5, l.37 ; CRB 100 l.46 ; MyEdO/game#5602
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resolution } from '../engine/resolution.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CARTE_DE_FIXTURE, LIVRE_DE_LA_CARTE, ORIENTATION_A_LA_CARTE, meteoAuCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { catalogueSousLesTempsDeTest } from './meteoDuLieu.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { LIVRE_D_EXPOSITION } from '../engine/expositionDeTest.testkit';
import { regionDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, ItemInstance } from '../engine/types';
import type { WorldMap } from './worldMap';
import { preparatifsDuTrajet, type Preparatif, type SorteDePreparatif } from './preparatifs';

const PELISSE = 'pelisse-de-fixture';
const YOURTE = 'yourte-de-fixture';
const VIVRES = 'vivres-de-fixture';
const COMPAS = 'compas-de-fixture';
const PLUME = 'plume-de-fixture';
const ENCRE = 'encre-de-fixture';
const CROQUER = 'croquer-la-route-de-fixture';
const REGION = regionDeTest('jungle-de-test');

const source = { book: 'livre-de-base', page: 1 };
type Trapping = NonNullable<LivreDeTest['trappings.json']>[number];
const objet = (id: string, champs: Partial<Trapping>): Trapping => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: 'commune', qualities: [], price: { gold: 0, silver: 1, brass: 0 }, source, ...champs,
} as Trapping);

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  const { regles, ...livre } = livreDe(catalogueSousLesTempsDeTest(banc.getState().catalogue));
  const meteo = livre['weather.json']!;
  const catalogue = composer({
    ...livre,
    'trappings.json': [
      ...livre['trappings.json']!, LIVRE_DE_LA_CARTE.carte,
      objet(PELISSE, { capabilities: { weatherProtection: true } }), objet(YOURTE, { capabilities: { placesDAbri: 2 } }), objet(VIVRES, { capabilities: { isRations: true } }),
      objet(COMPAS, { passive: [{ op: 'skillDRBonus', skill: { id: 'orientation' }, bonus: 1 }] }), objet(PLUME, {}), objet(ENCRE, {}),
    ],
    'activities.json': [{
      id: CROQUER, type: 'activities', label: 'Croquer la route', icon: 'navigation/activite', contexts: ['voyage'], profils: [ORIENTATION_A_LA_CARTE], source,
      resolution: resolution({ skill: { id: 'perception' }, difficulty: 'intermediaire' }),
      when: { kind: 'all', of: [{ kind: 'hasItem', objet: { id: PLUME } }, { kind: 'hasItem', objet: { id: ENCRE } }] },
      refus: { texte: 'Il faut de quoi écrire.' },
    } as never],
    'regles.json': [...(livre['regles.json'] ?? []).filter((r) => r.id !== 'exposition'), ...LIVRE_D_EXPOSITION['regles.json'].map(({ variants: [{ rangees }], ...r }) => ({ ...r, rangees }))],
    'profils-de-voyage.json': [...livre['profils-de-voyage.json']!, LIVRE_DE_LA_CARTE.profil],
    'weather.json': meteoAuCalendrierDeFixture(meteo, [{ min: 1, max: null, temps: { id: 'neige' } }]),
  }, { regles: regles ?? {} });
  (banc.setState as (patch: object) => void)({ catalogue });
  banc.setState({ party: [heros('a'), heros('b')], worldMap: carte(), gameTime: 0 });
  reglerLaPartie('voyage-etapes', true);
  reglerLaPartie('voyage-attraper-froid', true);
});

const carte = (inns = false): WorldMap => ({
  id: 'carte-test', label: 'Carte de test', regions: [{ id: REGION, label: 'Jungle', profilDeVoyage: { id: ORIENTATION_A_LA_CARTE } }],
  places: [lieuDeTest('pa'), lieuDeTest('pb'), lieuDeTest('pc')].map((id, i) => ({ id, label: id, pos: { x: 20 * i, y: 50 }, scene: { id: 'scene-de-test' }, region: { id: REGION } })),
  routes: ([['r1', 'pa', 'pb'], ['r2', 'pb', 'pc']] as const).map(([id, a, b]) => ({ id, a: { id: lieuDeTest(a) }, b: { id: lieuDeTest(b) }, km: 24, modes: ['pied'], perilDie: 0, region: { id: REGION }, ...(inns ? { inns } : {}) })),
} as unknown as WorldMap);

let uid = 0;
const portant = (id: string, over: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...itemFromTrappingById(id, () => `u${uid++}`, undefined, undefined, banc.getState().catalogue)!, ...over });
const heros = (id: string, ...items: ItemInstance[]): Combatant => combattantDeTest({ id, camp: 'groupe', items });

const trajet = (...jours: number[]) => jours.map((j, i) => ({ route: banc.getState().worldMap!.routes[i], jours: j }));
const preparatifs = (...jours: number[]) => preparatifsDuTrajet(banc.getState(), 'groupe', trajet(...jours));
const de = (liste: readonly Preparatif[], sorte: SorteDePreparatif) => liste.filter((p) => p.sorte === sorte);
const equiper = (...groupe: Combatant[]) => banc.setState({ party: groupe });

describe('Les préparatifs d’un trajet (MyEdO/game#5602)', () => {
  it('des vivres pour chaque jour de chaque tronçon, chacun ce qui lui manque ; aucun sur une route à auberges', () => {
    equiper(heros('a', portant(VIVRES), portant(VIVRES)), heros('b'));
    const [vivres] = de(preparatifs(3, 2), 'vivres');
    expect({ requis: vivres.requis, present: vivres.present, manques: vivres.manques }).toEqual({ requis: 10, present: 2, manques: { a: 3, b: 5 } });
    expect(vivres.voies).toContainEqual([{ id: VIVRES }]);
    banc.setState({ worldMap: carte(true) });
    expect(de(preparatifs(3, 2), 'vivres')).toEqual([]);
  });

  it('des vivres assurés couvrent la route ; en expédition, leurs seules Étapes (Lustria 88 l.68)', () => {
    const requis = (assures: { etapes?: number }, etapes: number) => {
      equiper({ ...heros('a'), activeEffects: [{ label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: assures }] }, heros('b'));
      return de(preparatifsDuTrajet(banc.getState(), 'groupe', trajet(8, 4).map((t) => ({ ...t, etapes }))), 'vivres').map((p) => p.requis);
    };
    expect(requis({ etapes: 3 }, 2), 'hors expédition').toEqual([]);
    const { catalogue } = banc.getState();
    const { regles, ...livre } = livreDe(catalogue);
    const enExpedition = composer({ ...livre, 'profils-de-voyage.json': livre['profils-de-voyage.json']!.map((p) => (p.id === ORIENTATION_A_LA_CARTE ? { ...p, journeesResumees: true as const } : p)) }, { regles: regles ?? {} });
    (banc.setState as (patch: object) => void)({ catalogue: enExpedition });
    reglerLaPartie('voyage-etapes', true);
    expect([requis({}, 2), requis({ etapes: 3 }, 2), requis({ etapes: 1 }, 2)]).toEqual([[], [2 * 2], [2 * 8]]);
  });

  it('un vêtement chacun et un abri pour tous, contre le temps que la saison du profil peut lever', () => {
    equiper(heros('a', portant(PELISSE)), heros('b'));
    const [vetement] = de(preparatifs(2), 'vetement');
    expect([vetement.requis, vetement.present, vetement.manques]).toEqual([2, 1, { b: 1 }]);
    expect([de(preparatifs(2), 'abri')[0].requis, de(preparatifs(2), 'abri')[0].present]).toEqual([1, 0]);
    equiper(heros('a'), heros('b', portant(YOURTE)));
    expect(de(preparatifs(2), 'abri')[0].present).toBe(1);
    equiper(heros('a'), heros('b', portant(YOURTE)), heros('c'));
    expect(de(preparatifs(2), 'abri')[0].present, 'trois voyageurs sous une tente de deux').toBe(0);
    equiper(heros('a'), heros('b', portant(YOURTE)));
    reglerLaPartie('voyage-attraper-froid', false);
    expect(de(preparatifs(2), 'vetement'), 'une température que sa règle ferme ne demande rien').toEqual([]);
    expect([de(preparatifs(2), 'abri').length, de(preparatifs(1), 'abri').length], 'l’abri du camp, dès une nuit dehors (LDB 09 l.552)').toEqual([1, 0]);
    const terre = carte();
    banc.setState({ worldMap: { ...terre, routes: terre.routes.map((r) => ({ ...r, voie: { id: 'maritime' } })) } });
    expect(de(preparatifs(2), 'abri'), 'en mer, chacun dort à bord (MDG 15 l.9)').toEqual([]);
  });

  it('la carte du trajet, une fois pour les routes d’une même région, tenue par celle de la région', () => {
    const [carteDuTrajet, ...autres] = de(preparatifs(1, 1), 'carte');
    expect(autres).toEqual([]);
    expect([carteDuTrajet.voies, carteDuTrajet.present]).toEqual([[[{ id: CARTE_DE_FIXTURE, sujets: [REGION] }]], 0]);
    equiper(heros('a', portant(CARTE_DE_FIXTURE, { spec: 'r1' })), heros('b'));
    expect([de(preparatifs(1), 'carte')[0].present, de(preparatifs(1, 1), 'carte')[0].present], 'une carte de la première route ne couvre pas la seconde').toEqual([1, 0]);
    equiper(heros('a'), heros('b', portant(CARTE_DE_FIXTURE, { spec: REGION })));
    expect(de(preparatifs(1, 1), 'carte')[0].present).toBe(1);
  });

  it('l’objet qui sert la Compétence du Test au départ, et ce qu’exige une Activité de la route', () => {
    const compas = () => de(preparatifs(1), 'orientation').find((p) => p.voies.some(([o]) => o.id === COMPAS));
    expect(compas()).toMatchObject({ voies: [[{ id: COMPAS }]], present: 0, aide: { dr: 1 } });
    const [activite] = de(preparatifs(1), 'activite');
    expect([activite.activite, activite.voies, activite.present]).toEqual([CROQUER, [[{ id: PLUME }, { id: ENCRE }]], 0]);
    equiper(heros('a', portant(COMPAS), portant(PLUME), portant(ENCRE)), heros('b'));
    expect([compas()?.present, de(preparatifs(1), 'activite')[0].present]).toEqual([1, 1]);
  });

  it('sans le voyage par Étapes, ou sur une route sans Étape, seuls les vivres se demandent', () => {
    const carteSansEtape = carte();
    banc.setState({ worldMap: { ...carteSansEtape, routes: carteSansEtape.routes.map((r) => ({ ...r, etapes: 0 })) } });
    expect(preparatifs(2).map((p) => p.sorte)).toEqual(['vivres']);
    banc.setState({ worldMap: carteSansEtape });
    reglerLaPartie('voyage-etapes', false);
    expect(preparatifs(2).map((p) => p.sorte)).toEqual(['vivres']);
  });

  it('un couchage chacun, contre le froid d’un trajet qui passe la nuit dehors (CRB 100 l.46)', () => {
    expect([de(preparatifs(1), 'couchage'), de(preparatifs(2), 'couchage')[0].requis]).toEqual([[], 2]);
  });
});
