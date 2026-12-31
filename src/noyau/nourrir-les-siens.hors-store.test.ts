/**
 * LE TALENT QUI NOURRIT LES SIENS (MyEdO/game#7466) : au repas du jour, son porteur mange sans ration, puis ceux de sa
 * compagnie qui ont le moins de vivres ; les autres mangent leur sac, puis ceux de leur table (MyEdO/game#7827). LDB 10 l.860, l.911 ; LDB 18 l.336 ; CRB 021 l.270, l.324 ; DSLF 118 l.17
 *
 * Talents, outils, milieux et carte DÉCLARÉS par la suite : le Chasseur nourrit en route dans la forêt, l'arc au sac ; le
 * Pêcheur dans la prairie, sur la rivière ou sur la mer, en route ou à l'arrêt, la canne au sac.
 */
import { describe, expect, it } from 'vitest';
import { garanti } from '../lib/garanti';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Coeur } from '../engine/modeleDeProgression';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE, VILLE } from '../engine/milieuxDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { projeterLesEtats } from '../engine/conditions';
import { feedFromMeal, rationCount } from '../engine/provisions';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition, avecLaReserve, avecLaRouteFinie } from './compagnies';
import { milieuxAuSite, nourrisAuSite } from './milieuxDeLaCarte';
import { carteEcrite } from './worldMap';
import { baseHoursPerDay, vivresDuTrajet } from './devisDeTrajet';
import { verserEnBourse } from './bourse.testkit';
import { nourrisDuJour } from './entretien/journee';
import { runDailyUpkeep } from './upkeep';
import type { DeferredUpkeepTest } from './entretien/tests';
import { epreuvesDeFaimDeLEtape } from './travelPostes';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { heuresDuJour } from './voyageursDuTrajet';
import type { Jeu } from './etat';
import type { TrajetDuTour } from './tourDeCampagne/etat';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { defricheurs, jeuAccompagne, lancer, poserLeBancDeLExpedition, resoudreLeTour, rouverte } from '../bancDeLExpedition.testkit';
import { REGLAGE } from './tourDeCampagne.testkit';
import { RANGEES, carteAuSite } from './sites.testkit';
import { talentTestSLBonus } from '../engine/drDuPorteur.testkit';

const source = { book: 'livre-de-base', page: 142 };
const ARC = 'arc-de-fixture';
const CANNE = 'canne-de-fixture';
const CHASSEUR = 'chasseur-de-fixture';
const PECHEUR = 'pecheur-de-fixture';
const [RIVIERE, MER] = ['riviere-de-fixture', 'mer-de-fixture'].map((id) => idDeFixtureSousCatalogue('milieu', id, undefined, catalogueDeTest({})));

const objet = (id: string) => ({ type: 'trappings', id, label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source });
/** Un Talent qui nourrit une personne par niveau, ou autant que le Bonus d'Initiative au cœur 5e. */
const talent = (id: string, op: object) => ({
  id, type: 'talents', label: id, source, test: null, specs: [], max: { bonusOf: 'initiative' },
  passive: [{ op: 'nourrirLesSiens', autres: 1, ...op }],
  variants: [{ when: { coeur: '5e' }, source, max: 1, test: null, passive: [{ op: 'nourrirLesSiens', autres: { bonusOf: 'initiative' }, ...op }] }],
});
const catalogue = (coeur: Coeur, regles: Composition['regles'] = {}) => catalogueAvec({
  'milieux.json': [
    ...LIVRE_DES_MILIEUX['milieux.json'],
    { type: 'milieux', id: RIVIERE, label: 'Rivière', source, voie: { id: 'fluvial' } }, { type: 'milieux', id: MER, label: 'Mer', source, voie: { id: 'maritime' } },
  ],
  'trappings.json': [objet(ARC), objet(CANNE)],
  'talents.json': [talent(CHASSEUR, { milieux: [FORET], outils: [ARC], enRoute: true }), talent(PECHEUR, { milieux: [PRAIRIE, RIVIERE, MER], outils: [CANNE] })],
} as never, { ...catalogueDuProcessus().composition, coeur, regles: { ...catalogueDuProcessus().composition.regles, ...regles } }); // ids de fixture hors de l'index des ids (`catalogueAvec`)

const provenanceDesMilieux = { maison: 'fixture' };
const lieu = (id: string, x: number, region: string) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, region: { id: region } });
const route = (id: string, a: string, b: string, region: string, champs: object = {}) => ({ id, a: { id: a }, b: { id: b }, km: 200, perilDie: 0, modes: ['pied'], region: { id: region }, ...champs });
const CARTE = carteEcrite({
  id: 'carte', label: 'Carte', params: { hoursPerDay: 6 },
  regions: [
    { id: 'sylve', label: 'Sylve', milieux: [CONIFERES], provenanceDesMilieux },
    { id: 'pres', label: 'Prés', milieux: [PRAIRIE], provenanceDesMilieux },
    { id: 'lisiere', label: 'Lisière', milieux: [CONIFERES, VILLE], provenanceDesMilieux },
  ],
  places: [lieu('camp', 0, 'sylve'), lieu('etang', 10, 'pres'), lieu('ponton', 20, 'lisiere'), lieu('jetee', 30, 'lisiere'), lieu('amont', 40, 'sylve'), lieu('aval', 50, 'sylve')],
  routes: [
    route('court', 'camp', 'etang', 'sylve', { km: 12 }), route('long', 'camp', 'etang', 'sylve', { km: 32 }), route('ruisseau', 'etang', 'ponton', 'lisiere', { km: 12, voie: { id: 'fluvial' }, modes: ['pied', 'barge-fluviale'] }),
    route('pre-court', 'camp', 'etang', 'pres', { km: 12 }), route('nocturne', 'camp', 'etang', 'sylve', { km: 24 }), route('fleuve', 'amont', 'aval', 'sylve', { km: 5, voie: { id: 'fluvial' }, modes: ['barge-fluviale'] }),
    route('chenal', 'ponton', 'jetee', 'lisiere', { voie: { id: 'maritime' }, modes: ['mer'] }),
    route('sentier', 'camp', 'etang', 'sylve'), route('gue', 'camp', 'etang', 'pres'), route('faubourg', 'camp', 'etang', 'lisiere')],
});
const TRAJET = { fromPlaceId: lieuDeTest('camp'), toPlaceId: lieuDeTest('etang'), mode: 'pied', hoursPerDay: 6, km: 200, kmDone: 10, diseasesAtStart: [], interrupted: false } as const;

interface Voyageur { id: string; talent?: string; niveau?: number; outil?: string; rations?: number; initiative?: number; batelier?: true }
function voyageur({ id, talent: talentId, niveau = 1, outil, rations = 0, initiative = 30, batelier }: Voyageur, coeur: Coeur): Combatant {
  const cat = catalogue(coeur);
  const items = [...(outil ? [outil] : []), ...Array<string>(rations).fill('ration')].map((t, i) => (
    { ...garanti(itemFromTrappingById(t, idsDeTest, undefined, undefined, cat), t, 'objet de fixture'), uid: `${id}-${i}` }));
  return combattantDeTest({ id, label: id, camp: 'groupe', ...(coeur === '5e' && { progression: coeur }), characteristics: { initiative }, items, skills: batelier ? [{ id: 'ramer', characteristic: 'force', advances: 50 }, { id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 50 }] : [], talents: talentId ? [{ talentId, times: niveau }] : [] });
}

interface Journee { coeur?: Coeur; ou?: { lieu: string } | { route: string }; heures?: number; regles?: Composition['regles']; changer?: (party: Combatant[], cat: ReturnType<typeof catalogue>) => void }
/** Le banc du groupe `voyageurs` où il se tient, à la fin de son premier jour. */
function banc(voyageurs: Voyageur[], { coeur = '4e', ou = { route: 'sentier' }, heures = 6, regles, changer }: Journee = {}): Banc {
  const cat = catalogue(coeur, regles);
  const b = ouvrirLeBanc({ catalogue: cat });
  const party = voyageurs.map((v) => voyageur(v, coeur));
  changer?.(party, cat);
  b.setState((s) => ({
    party, worldMap: CARTE, gameTime: MINUTES_PER_DAY, lastUpkeepDay: 0, lastNightDay: 0, travelDayHours: { ...s.travelDayHours, day: 0, foot: heures },
    ...avecLaPosition(s, 'lieu' in ou ? { lieu: lieuDeTest(ou.lieu) } : null),
    travelPlan: 'route' in ou ? { ...TRAJET, routeId: ou.route } : null,
  }));
  return b;
}
/** La journée de `voyageurs` : les rations qui restent à chacun, ceux qui ont faim, et ce que dit le bilan des repas du Talent. */
function journee(voyageurs: Voyageur[], options: Journee = {}) {
  const b = banc(voyageurs, options);
  const differes: DeferredUpkeepTest[] = [];
  const dit = runDailyUpkeep(b.getState, b.setState, { onDeferTest: (x) => differes.push(x), onContagion: () => {}, onCamp: () => {} }).map(({ entree }) => entree).filter((e) => e.sorte === 'repasDuTalent');
  const { party } = b.getState();
  return { rations: party.map((h) => rationCount(h)), faim: party.filter((h) => (h.hunger?.days ?? 0) > 0).map((h) => h.id), dit };
}
/** L'entrée du bilan où `porteur` nourrit `siens`. */
const repas = (porteur: string, nourri: boolean, ...siens: string[]) => ({ sorte: 'repasDuTalent', porteur, nourri, siens });
const chasseur = (over: Partial<Voyageur> = {}): Voyageur => ({ id: 'Hans', talent: CHASSEUR, outil: ARC, rations: 2, ...over });
const pecheur = (over: Partial<Voyageur> = {}): Voyageur => ({ id: 'Greta', talent: PECHEUR, outil: CANNE, rations: 2, ...over });
const bouche = (id: string, rations: number): Voyageur => ({ id, rations });

describe('le repas du Talent (LDB 10 l.860, l.911)', () => {
  it('en route dans son terrain, le chasseur et un compagnon par niveau mangent, rations intactes ; le bilan le dit', () => {
    const niveau1 = journee([chasseur(), bouche('Bert', 2), bouche('Carl', 3)]);
    expect(niveau1).toEqual({ rations: [2, 2, 2], faim: [], dit: [repas('Hans', true, 'Bert')] });
    expect(journee([chasseur({ niveau: 2 }), bouche('Bert', 2), bouche('Carl', 3)]).rations).toEqual([2, 2, 3]);
  });

  it('plus de bouches que de places : ceux qui ont le moins de vivres d’abord, quel que soit leur rang au groupe ; les autres mangent au sac, puis à celui qui a de trop', () => {
    expect(journee([bouche('Anna', 4), bouche('Bert', 1), chasseur(), bouche('Carl', 0)])).toMatchObject({ rations: [3, 0, 2, 0], faim: [] });
    expect(journee([bouche('Anna', 0), bouche('Bert', 0), chasseur()])).toMatchObject({ rations: [0, 0, 1], faim: [] });
  });

  it('au cœur 5e, il nourrit autant de compagnons que son Bonus d’Initiative (CRB 021 l.324)', () => {
    const groupe = [bouche('Anna', 1), bouche('Bert', 1), bouche('Carl', 1), bouche('Dora', 2)];
    expect(journee([chasseur({ initiative: 32 }), ...groupe], { coeur: '5e' }).rations).toEqual([2, 1, 1, 1, 1]);
    expect(journee([chasseur({ initiative: 15 }), ...groupe], { coeur: '5e' }).rations).toEqual([2, 1, 0, 0, 1]);
  });

  it.each([
    ['à l’arrêt', { ou: { lieu: 'camp' } }, chasseur()],
    ['hors de son terrain', { ou: { route: 'gue' } }, chasseur()],
    ['un jour de marche forcée', { heures: 8 }, chasseur()],
    ['sans son outil', {}, chasseur({ outil: undefined })],
    ['l’outil d’un autre Talent au sac', {}, chasseur({ outil: CANNE })],
  ] as const)('%s, le chasseur ne nourrit personne : chacun mange sa ration', (_, options, porteur) => {
    expect(journee([porteur, bouche('Bert', 2)], options)).toEqual({ rations: [1, 1], faim: [], dit: [] });
  });

  it.each([
    ['à l’arrêt', { ou: { lieu: 'etang' } }, [2, 2]],
    ['en route', { ou: { route: 'gue' } }, [2, 2]],
    ['un jour de marche forcée', { ou: { route: 'gue' }, heures: 8 }, [2, 2]],
    ['sur une route fluviale', { ou: { route: 'ruisseau' } }, [2, 2]],
    ['sur une route de mer', { ou: { route: 'chenal' } }, [2, 2]],
    ['au bout d’une route de mer', { ou: { lieu: 'jetee' } }, [2, 2]],
    ['loin de l’eau', { ou: { lieu: 'camp' } }, [1, 1]],
  ] as const)('le pêcheur, %s', (_, options, rations) => {
    expect(journee([pecheur(), bouche('Bert', 2)], options).rations).toEqual(rations);
    expect(journee([pecheur(), bouche('Bert', 2)], { ...options, coeur: '5e' }).rations).toEqual(rations);
  });

  it('un porteur mort ou inconscient ne nourrit personne', () => {
    const inconscient = journee([chasseur(), bouche('Bert', 2)], { changer: ([h]) => projeterLesEtats(h, [{ id: 'inconscient', value: 1 }]) });
    const mort = journee([chasseur(), bouche('Bert', 2)], { changer: ([h]) => { h.dead = true; } });
    expect([inconscient.rations, inconscient.dit, mort.rations, mort.dit]).toEqual([[1, 1], [], [2, 1], []]);
  });

  it('deux porteurs se nourrissent chacun et ajoutent leurs places', () => {
    const bouches = [bouche('Bert', 1), bouche('Carl', 1), bouche('Dora', 1)];
    const { rations, dit } = journee([chasseur(), chasseur({ id: 'Ilse' }), ...bouches]);
    expect([rations, dit]).toEqual([[2, 2, 1, 1, 0], [repas('Hans', true, 'Bert'), repas('Ilse', true, 'Carl')]]);
  });

  it('le bilan nomme le porteur seul, ou les siens seuls quand il a déjà mangé', () => {
    expect(journee([chasseur()]).dit).toEqual([repas('Hans', true)]);
    expect(journee([chasseur(), bouche('Bert', 1)], { changer: ([hans]) => { feedFromMeal(hans); } }).dit).toEqual([repas('Hans', false, 'Bert')]);
  });

  it('des vivres assurés nourrissent toute la compagnie, réserviste non logé compris, sans repas du Talent (Lustria 88 l.68)', () => {
    const b = banc([pecheur({ rations: 0 }), bouche('Bert', 0)], { ou: { lieu: 'etang' }, changer: ([greta]) => {
      greta.activeEffects = [{ label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: {} }];
    } });
    b.setState((s) => ({ compagnies: avecLaReserve(s.compagnies, s.compagnieDuGroupe, () => [{ heros: voyageur(bouche('Rolf', 1), '4e'), lieu: null }]) }));
    const dit = runDailyUpkeep(b.getState, b.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} }).map(({ entree }) => entree).filter((e) => e.sorte === 'repasDuTalent');
    const { party, compagnies } = b.getState();
    expect([...party, ...compagnies.flatMap((c) => c.reserve.map(({ heros }) => heros))].map((h) => [h.id, rationCount(h), h.hunger?.days ?? 0])).toEqual([['Greta', 0, 0], ['Bert', 0, 0], ['Rolf', 1, 0]]);
    expect(dit).toEqual([]);
  });

  it('l’eau trouvée pour des jours désaltère le réserviste non logé, sans le nourrir (LSS 36 l.15)', () => {
    const soifDeRolf = (eau: boolean) => {
      const b = banc([bouche('Greta', 1)], { regles: { 'penurie-d-eau': true }, changer: ([greta]) => {
        if (eau) greta.activeEffects = [{ label: 'Eau', bonus: 0, duration: { scale: 'adventure' }, eauAssuree: true }];
      } });
      b.setState((s) => ({ compagnies: avecLaReserve(s.compagnies, s.compagnieDuGroupe, () => [{ heros: voyageur(bouche('Rolf', 0), '4e'), lieu: null }]) }));
      runDailyUpkeep(b.getState, b.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
      const [rolf] = b.getState().compagnies.flatMap((c) => c.reserve.map(({ heros }) => heros));
      return [rolf.hunger?.days ?? 0, rolf.thirst?.days ?? 0];
    };
    expect([soifDeRolf(true), soifDeRolf(false)]).toEqual([[1, 0], [1, 1]]);
  });

  it('qui choisit « rien » au repos ne mange ni du Talent ni des vivres assurés, et ne prend aucune place (#4770)', () => {
    const groupe = [pecheur(), bouche('Bert', 1), bouche('Carl', 2)];
    const auMatin = (changer?: Journee['changer']) => {
      const b = banc(groupe, { ou: { lieu: 'etang' }, changer });
      b.setState({ gameTime: 20 * 60 });
      b.getState().offrirLeRepos({ lieu: { nom: fixtureText('Étang') }, places: { camp: true } });
      b.getState().fenetreChoisir('repos', 'pitance', 'rien', 'Bert');
      b.getState().fenetreValider('repos');
      draineEtapes(b.getState, 60, (e) => (e.kind.startsWith('campement') ? 100 : 1));
      return b.getState().party.map((h) => [h.id, rationCount(h), h.hunger?.days ?? 0]);
    };
    const attendu = [['Greta', 2, 0], ['Bert', 1, 1], ['Carl', 2, 0]];
    expect(auMatin()).toEqual(attendu);
    expect(auMatin(([greta]) => {
      greta.activeEffects = [{ label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: {} }];
    })).toEqual(attendu);
  });

  it('qui a déjà mangé ne prend aucune place', () => {
    expect(journee([chasseur(), bouche('Bert', 0), bouche('Carl', 1)], { changer: ([, bert]) => { feedFromMeal(bert); } })).toMatchObject({ rations: [2, 0, 1], faim: [] });
  });
});

describe('les vivres du trajet (`vivresDuTrajet`)', () => {
  const vivres = (voyageurs: Voyageur[], trajet: string) => {
    const s = banc(voyageurs, { ou: { lieu: 'camp' } }).getState();
    return vivresDuTrajet(s, 'groupe', { route: garanti(CARTE.routes.find((r) => r.id === trajet), trajet, 'route'), jours: 1 }, 'pied', baseHoursPerDay(garanti(s.worldMap, 'carte', 'carte du banc')));
  };
  it('ceux que le Talent nourrit n’entament pas les vivres de la table, quand toute la route est de son terrain', () => {
    const groupe = [chasseur(), bouche('Bert', 1), bouche('Carl', 3)];
    expect(vivres(groupe, 'sentier'), 'Hans et Bert nourris, Carl seul aux six rations de la table').toBe(6);
    expect(vivres(groupe, 'faubourg'), 'une part de la route hors de son terrain : six rations pour trois').toBe(2);
    expect(vivres([chasseur(), bouche('Bert', 1)], 'sentier'), 'tous nourris').toBeNull();
    expect([vivres([pecheur()], 'ruisseau'), vivres([chasseur()], 'ruisseau')], 'l’eau longe toute la route fluviale, sans rien ôter ni donner au chasseur').toEqual([null, 2]);
  });
});

/** Le groupe `voyageurs` part de `depuis` à l'heure `depart` du jour 1 par les routes `trajets`, l'une après l'autre, à toute
 *  heure (`voyage-heure-de-depart` levée), arrive le jour `arrivee`, puis passe `jours` jours à son arrivée. */
function voyage(voyageurs: Voyageur[], trajets: string | string[], { depuis = 'camp', mode = 'pied', heures = 6, jours = 1, depart = 8, arrivee = 1 } = {}) {
  const b = banc(voyageurs, { ou: { lieu: depuis }, heures: 0, regles: { 'voyage-heure-de-depart': false } });
  b.setState({ gameTime: MINUTES_PER_DAY + depart * 60, lastUpkeepDay: 1, lastNightDay: 1 });
  verserEnBourse(b.getState, b.setState, voyageurs[0].id, { gold: 5, silver: 0, brass: 0 });
  for (const trajet of [trajets].flat()) {
    b.actions.partirEnVoyage(trajet, mode as never, { cadence: 'jourParJour', hoursPerDay: heures } as never);
    for (let i = 0; i < 200 && b.getState().pendingCascade; i++) avanceEtapeCascade(b.getState, (etape, rangee) => (rangee || etape.target != null ? 30 : etape.table || etape.de ? 1 : undefined));
    const { travelPlan, refus, compagnies } = b.getState();
    expect([travelPlan, refus, compagnies[0].position !== null], `prémisse : arrivé par ${trajet}`).toEqual([null, null, true]);
  }
  expect(dayIndex(b.getState().gameTime), 'prémisse : le jour de l’arrivée').toBe(arrivee);
  b.actions.avancerLeTemps(jours * MINUTES_PER_DAY);
  return b.getState().party.map((h) => [h.id, rationCount(h), h.hunger?.days ?? 0]);
}

describe('les jours que l’entretien n’a pas jugés à l’arrivée se jugent aussi sur les routes finies (`Compagnie.routesFinies`)', () => {
  it('le chasseur nourrit les siens le jour où il arrive, pas le lendemain', () => {
    expect(voyage([chasseur({ rations: 0 }), bouche('Bert', 1)], 'court')).toEqual([['Hans', 0, 0], ['Bert', 1, 0]]);
    expect(voyage([bouche('Hans', 0), bouche('Bert', 1)], 'court'), 'témoin sans Talent : Bert garde sa part').toEqual([['Hans', 0, 1], ['Bert', 0, 0]]);
    expect(voyage([chasseur({ rations: 0 }), bouche('Bert', 1)], 'court', { jours: 2 })).toEqual([['Hans', 0, 1], ['Bert', 0, 0]]);
  });

  it('une arrivée en marche forcée ne nourrit pas', () => {
    expect(voyage([chasseur(), bouche('Bert', 2)], 'long', { heures: 8 })).toEqual([['Hans', 1, 0], ['Bert', 1, 0]]);
  });

  it('la route et le lieu d’arrivée ne nourrissent qu’une fois', () => {
    expect(voyage([pecheur(), bouche('Bert', 1), bouche('Carl', 2)], 'ruisseau', { depuis: 'etang' })).toEqual([['Greta', 2, 0], ['Bert', 1, 0], ['Carl', 1, 0]]);
  });

  it.each([
    ['descendu sur sa barge', 'fleuve', { depuis: 'amont', mode: 'barge-fluviale' }],
    ['venu à pied, de nuit', 'nocturne', { depart: 21 }],
  ])('arrivé après minuit, %s, le chasseur nourrit les siens la veille et le jour de l’arrivée', (_, trajet, options) => {
    expect(voyage([chasseur({ rations: 0, batelier: true }), bouche('Bert', 3)], trajet, { ...options, arrivee: 2 })).toEqual([['Hans', 0, 0], ['Bert', 3, 0]]);
    expect(voyage([chasseur({ rations: 0, batelier: true }), bouche('Bert', 3)], trajet, { ...options, arrivee: 2, jours: 2 }), 'le lendemain, au sac de Bert').toEqual([['Hans', 0, 0], ['Bert', 1, 0]]);
  });

  it.each([[['court', 'pre-court']], [['pre-court', 'court']]])('deux routes le même jour, %s : celle de son terrain nourrit', (trajets) => {
    expect(voyage([chasseur({ rations: 0 }), bouche('Bert', 1)], trajets)).toEqual([['Hans', 0, 0], ['Bert', 1, 0]]);
  });

  it('une arrivée retire les routes dont l’entretien a jugé le jour, et garde les autres', () => {
    const { compagnies, compagnieDuGroupe: id } = banc([chasseur()]).getState();
    const finie = (s: Pick<Jeu, 'compagnies'>, lastUpkeepDay: number, trajet: string, jour: number) => avecLaRouteFinie({ ...s, lastUpkeepDay }, id, trajet, (jour + 1) * MINUTES_PER_DAY);
    const deux = finie(finie({ compagnies }, 3, 'court', 3), 3, 'long', 4);
    expect([deux, finie(deux, 4, 'gue', 5)].map((s) => s.compagnies.find((c) => c.id === id)?.routesFinies)).toEqual([
      [{ route: 'court', jour: 3 }, { route: 'long', jour: 4 }], [{ route: 'long', jour: 4 }, { route: 'gue', jour: 5 }],
    ]);
  });
});

describe('la Faim à la fin d’une Étape aux vivres gâtés (`epreuvesDeFaimDeLEtape`, Lustria 83 l.119)', () => {
  /** Ceux qu'éprouve la fin de l'Étape, `ravitailles` par le fourrage, à la minute `minute`. */
  function testes(ravitailles: Record<string, string[]>, { heures = 6, minute = 20 * 60 } = {}): string[] {
    const b = banc([chasseur({ rations: 0 }), bouche('Bert', 0), bouche('Carl', 0)], { heures });
    b.setState((s) => ({
      gameTime: minute,
      travelPlan: { ...s.travelPlan!, etapes: 1, etapesOuvertes: 1, vivresGates: true, stage: { index: 0, weather: 'beau', season: 'ete', livingIds: ['Hans', 'Bert', 'Carl'], results: [], relevesDuCamp: [], ravitailles } },
    } as never));
    return epreuvesDeFaimDeLEtape(b.getState, 'groupe').flatMap((e) => (e.participants ?? []).map((p) => p.id));
  }

  it('le porteur ravitaillé nourrit toujours les siens et ne prend aucune place', () => {
    expect([testes({}), testes({ Hans: ['x'] }), testes({ Hans: ['x'], Bert: ['y'] })]).toEqual([['Carl'], ['Carl'], []]);
  });

  it('close après minuit, l’Étape se juge sur le jour de l’effort', () => {
    expect(testes({}, { heures: 8, minute: MINUTES_PER_DAY + 60 })).toEqual(['Hans', 'Bert', 'Carl']);
  });
});

describe('au tour de campagne', () => {
  it('la dernière journée courte d’un trajet à 8 h par jour n’est pas une marche forcée', () => {
    const trajet = { route: 'sentier', mode: 'pied', depuis: { lieu: 'camp' }, vers: { lieu: 'etang' }, depart: 8 * 60, heures: 10, H: 8, arrivee: MINUTES_PER_DAY + 10 * 60 } as TrajetDuTour;
    const b = banc([chasseur()], { ou: { lieu: 'camp' }, heures: 0 });
    const cat = b.getState().catalogue;
    expect([0, 1, 2].map((jour) => heuresDuJour(trajet, jour, cat))).toEqual([8, 2, 0]);
    expect((['monture', 'diligence', 'mer'] as const).map((mode) => heuresDuJour({ ...trajet, mode }, 0, cat)), 'la route fatigue en selle et en voiture, pas à bord d’un bateau').toEqual([8, 8, 0]);
    b.setState((s) => ({ ...avecLaPosition(s, null), tourDeCampagne: { numero: 1, debut: 0, graine: 1, ordres: {}, rencontres: [], trajets: { [s.compagnieDuGroupe]: trajet } } }));
    const s = b.getState();
    expect([0, 1].map((jour) => [...nourrisDuJour(s, s.compagnieDuGroupe, s.party, jour).keys()])).toEqual([[], ['Hans']]);
  });

  describe('sur la carte de l’expédition', () => {
    poserLeBancDeLExpedition();
    it.each([['l’arc au sac', ['arc'], 0], ['sans arc', [], 1]] as const)('une compagnie arrivée dans la journée, son chasseur %s : %s', (_, objets, faim) => {
      const plan = carteAuSite({ rangee: RANGEES.profanee });
      const region = { id: 'bois-du-tour' } as never;
      const jeu = jeuAccompagne({ ...REGLAGE, duree: MINUTES_PER_DAY });
      const o = lancer({ ...plan, regions: [{ ...region as object, label: 'Bois', milieux: ['foret'], provenanceDesMilieux } as never], routes: plan.routes.map((r) => ({ ...r, region })) }, jeu);
      const c = defricheurs(o, false);
      const r = rouverte(o, jeu, (data) => ({
        ...data,
        compagnies: data.compagnies!.map((x) => (x.id !== c ? x : { ...x, reserve: x.reserve.map((m) => ({ ...m, heros: {
          ...m.heros, talents: [{ talentId: 'oeil-du-chasseur', times: 1 }],
          items: objets.map((id) => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'arc livré'), uid: `uid-${id}` })),
        } })) })),
      }));
      try {
        resoudreLeTour(r);
        const compagnie = garanti(r.partie.etat().compagnies.find((x) => x.id === c), c, 'compagnie arrivée');
        expect(compagnie.position, 'prémisse : arrivée').not.toBeNull();
        expect(compagnie.routesFinies).toMatchObject([{ route: plan.routes[0].id, heures: 1 }]);
        expect(compagnie.reserve[0].heros.hunger?.days ?? 0).toBe(faim);
      } finally {
        r.partie.fermer();
      }
    }, 120_000);
  });
});

describe('les deux Talents livrés, au catalogue livré', () => {
  const cat = catalogueDuProcessus();
  const livre = (talentId: string, outil: string): Combatant => combattantDeTest({
    id: talentId, label: talentId, camp: 'groupe', talents: [{ talentId, times: 2 }],
    items: [{ ...garanti(itemFromTrappingById(outil, idsDeTest), outil, 'outil livré'), uid: outil }],
  });
  const terre = (id: string, milieu: string) => ({ id, label: id, milieux: [milieu], provenanceDesMilieux });
  const carte = carteEcrite({
    id: 'livree', label: 'Livrée', regions: [terre('bois', 'foret-temperee'), terre('cimes', 'montagne')] as never,
    places: [lieu('camp', 0, 'bois'), lieu('etang', 10, 'cimes')],
    routes: [route('bois', 'camp', 'etang', 'bois'), route('cimes', 'camp', 'etang', 'cimes'), route('fleuve', 'camp', 'etang', 'cimes', { voie: { id: 'fluvial' } }), route('large', 'camp', 'etang', 'cimes', { voie: { id: 'maritime' } })],
  });
  const suivants = ['a', 'b', 'c'].map((id) => combattantDeTest({ id, label: id, camp: 'groupe' }));

  it.each([['oeil-du-chasseur', 'arc', [3, 0, 0, 0]], ['pecheur', 'canne-a-peche', [0, 0, 3, 3]]] as const)('%s nourrit son porteur et un des siens par niveau, sur ses routes', (talentId, outil, attendus) => {
    const groupe = [livre(talentId, outil), ...suivants];
    expect(['bois', 'cimes', 'fleuve', 'large'].map((id) => nourrisAuSite(carte, [{ route: id }], groupe, { marcheForcee: false }, cat).size)).toEqual(attendus);
  });

  it.each(['eau/lac', 'eau/riviere'] as const)('pecheur nourrit les siens au bord de l’eau que la carte dessine (%s, LDB 10 l.911)', (motif) => {
    const points = [{ x: 10, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 40 }];
    const dessinee = { ...carte, decor: { poses: [], zones: motif === 'eau/lac' ? [{ id: 'eau', motif, contour: points, graine: 1 }] : [], traces: motif === 'eau/riviere' ? [{ id: 'eau', motif, points }] : [] } };
    const nourris = (c: typeof carte, id: string) => nourrisAuSite(c, [{ lieu: lieuDeTest(id) }], [livre('pecheur', 'canne-a-peche'), ...suivants], { marcheForcee: false, partout: true }, cat).size;
    const seche = { ...dessinee, routes: carte.routes.filter((r) => !r.voie) };
    expect([nourris(seche, 'etang'), nourris(seche, 'camp'), nourris({ ...seche, decor: undefined }, 'etang')]).toEqual([3, 0, 0]);
  });

  it('oeil-du-chasseur nourrit les siens en forêt au bord d’un lac : l’eau n’est pas une terre sans gibier (LDB 10 l.860)', () => {
    const zone = (id: string, motif: 'eau/lac' | 'vegetation/feuillu', x: number) => ({ id, motif, graine: 1, contour: [{ x: 0, y: 0 }, { x, y: 0 }, { x, y: 90 }, { x: 0, y: 90 }] });
    const boisee = (...zones: ReturnType<typeof zone>[]) => carteEcrite({
      id: 'boisee', label: 'Boisée', places: ['camp', 'etang'].map((id, i) => ({ id, label: id, pos: { x: 10 * i, y: 0 }, scene: { id } })),
      routes: [{ id: 'sente', a: { id: 'camp' }, b: { id: 'etang' }, km: 20, modes: ['pied'] }], decor: { poses: [], traces: [], zones },
    });
    const nourris = (c: typeof carte) => nourrisAuSite(c, [{ route: 'sente' }], [livre('oeil-du-chasseur', 'arc'), ...suivants], { marcheForcee: false, partout: true }, cat).size;
    expect([nourris(boisee(zone('bois', 'vegetation/feuillu', 50), zone('lac', 'eau/lac', 5))), nourris(boisee(zone('lac', 'eau/lac', 50)))]).toEqual([3, 0]);
  });

  it.each([
    ['oeil-du-chasseur', { petitGibier: [2, 0, 0, 0], poisson: [0, 0, 0, 0], cerf: [2, 0, 0, 0] }],
    ['pecheur', { petitGibier: [2, 0, 2, 2], poisson: [2, 0, 2, 2], cerf: [0, 0, 0, 0] }],
  ] as const)('%s : le bonus de Chasser et pêcher suit le gibier et le terrain (DSLF 118 l.17, LDB 10 l.911)', (talentId, attendus) => {
    const h = livre(talentId, 'arc');
    const dr = (gibier: string | undefined, id: string, activite = 'chasser-et-pecher', competence = 'survie-en-exterieur') => talentTestSLBonus(h, { skill: { id: competence } },
      (cond) => evalCondition(cond, { flags: {}, gameTime: 0, activiteDuTest: { id: activite, gibier, milieux: milieuxAuSite(carte, { route: id }, cat) } }, cat), cat);
    const partout = (gibier?: string) => ['bois', 'cimes', 'fleuve', 'large'].map((id) => dr(gibier, id));
    expect({ petitGibier: partout(), poisson: partout('gibier-poisson'), cerf: partout('gibier-grand-cerf') }).toEqual(attendus);
    expect(dr(undefined, 'cimes', 'pieger', 'piegeage'), 'le piège n’est pas borné').toBe(talentId === 'pecheur' ? 0 : 2);
  });
});
