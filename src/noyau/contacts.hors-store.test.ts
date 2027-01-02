/**
 * LES CONTACTS D'UN HÉROS (`Combatant.contacts`, MyEdO/game#7420) : en établir un contre le prix de son Statut et un Test,
 * que son établissement ou un autre Contact lui facilite ; le retrouver ou resserrer leur relation ; le voir évoluer à chaque
 * interlude ; l'Événement qui en retourne ou en tue un ; écouler ses objets par lui ; et l'avocat que fournit son établissement. Sortes, tables, Activités, objets,
 * carte et héros DÉCLARÉS par la suite. DSLF 050 l.5-11 ; DSLF 052 l.7-18 ; DSLF 053 l.9-29 ; DSLF 066 l.27-35
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { confirmerLeTestDuFlow, pratiquer } from './interlude.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { avecLaPosition, ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { conditionCtxDe } from './bourseFlow';
import { reglageDuChoixDeFenetre, refusDuChoix, COUTS_DE_L_INTERLUDE } from './choixDeFenetre';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { tableDIntermede } from './verdictsDInterlude/tirage';
import { jouerLaRangee } from './rangeesDeTable';
import { garanti } from '../lib/garanti';
import { activityById } from '../engine/activities';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { devisDeVente } from './merchantFlow';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { fromDate, MINUTES_PER_DAY, rangDuMois } from '../engine/clock';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { contactAuxCrans, type Contact } from '../engine/contacts';
import { poserLesContactsDeDepart } from './contacts';
import { brouillonComplet, engage } from './creation/engagement.testkit';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Casier } from '../engine/justice';
import type { Gravite } from '../data/schemas/grammaire/justice';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { findTrappingById } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { testOuvert } from './testDeScene.testkit';

const BANDE = 'bande-de-fixture';
const [FOURGUE, MOUCHE] = ['fourgue-de-fixture', 'mouche-de-fixture'];
const [ETABLIR, PROTECTEUR] = ['etablir-de-fixture', 'protecteur-de-fixture'];
const HEROS = 'heros';
const [TAUDIS, PORT, BOURG, HAMEAU] = [lieuDeTest('taudis'), lieuDeTest('port-de-la-ville'), lieuDeTest('bourg'), lieuDeTest('hameau')];
const LEURS = etablissementDeTest('bande');
const VILLE = 'ville-de-test';
const source = { book: 'deft-steps-light-fingers', page: 50 };
const RIEN = { kind: 'sequence', etapes: [] };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: liste } });
const etabli = ops({ op: 'etablirUnContact', sortes: [FOURGUE, MOUCHE] });
/** Les évolutions jouées, chacune seule rangée de la table de sa sorte. */
const EVOLUTIONS: Record<string, object> = {
  progres: { op: 'contactEvolue', service: 1 },
  brouille: { op: 'contactEvolue', relation: -1 },
  absence: { op: 'contactEvolue', absence: { times: { of: { dice: { n: 1, sides: 10 } }, facteur: 8 } } },
  ailleurs: { op: 'contactEvolue', depart: 'ailleurs' },
  perdu: { op: 'contactEvolue', depart: 'perdu' },
  mort: { op: 'contactEvolue', depart: 'mort' },
  prise: { op: 'emprisonner', geole: 'poste', terme: { jours: 30, puis: [] } },
};
const table = (id: string, op?: object) => ({ id, type: 'tables', kind: 'tiree', label: id, source, stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } }, die: { n: 1, sides: 10 }, entries: [{ id: `rangee-${id}`, min: 1, max: 10, label: id, ops: [], ...(op ? { consequence: ops(op) } : {}) }] });
const sorteDe = (id: string, evolution: string, plus: object = {}) => ({ id, type: 'contacts', label: id, source, statut: { tier: 'argent', standing: 2 }, profil: { id: 'bandit' }, evenementDInterlude: { table: { id: evolution } }, ...plus });
const RECEL = [100, 300, 600, 1200, 2400];
const objet = (id: string, brass: number) => ({ ...findTrappingById('dague'), id, label: id, price: { gold: 0, silver: 0, brass } });
const CATALOGUE = catalogueAvec({
  'contacts.json': [
    sorteDe(FOURGUE, 'calme', { recel: RECEL }), sorteDe(MOUCHE, 'calme', { statut: { tier: 'bronze', standing: 3 } }),
    ...Object.keys(EVOLUTIONS).map((e) => sorteDe(`sorte-${e}`, e)),
  ] as never,
  'tables.json': [table('calme'), ...Object.entries(EVOLUTIONS).map(([id, op]) => table(id, op))] as never,
  'lieux-services.json': [{ id: BANDE, type: 'lieux-services', label: 'Bande de fixture', icon: 'objet/dague', source, bienDeHeros: true, quotaParNiveau: 1,
    niveaux: [{ contacts: [FOURGUE], avocat: 'modere' }, { contacts: [FOURGUE, MOUCHE], avocat: 'grave' }].map((n) => ({ price: { montant: { brass: 100 }, payeur: 'heros' }, ...n, source })) } as never],
  'activities.json': [{ type: 'activities', id: ETABLIR, label: ETABLIR, contexts: ['interlude'], source, temps: { activites: 1 },
    flow: { kind: 'test', test: { skill: { id: 'ragot' }, difficulty: 'complexe', difficultyBy: [{ when: { kind: 'soutien', contacts: [FOURGUE, MOUCHE] }, crans: 2 }, { when: { kind: 'contact', sortes: [MOUCHE], service: 'correct' }, crans: 1 }] },
      reussite: etabli, echec: RIEN } },
  { type: 'activities', id: PROTECTEUR, label: PROTECTEUR, contexts: ['interlude'], source, temps: { activites: 1 }, when: { kind: 'contact', sortes: [FOURGUE], relation: 'solide' }, refus: { texte: 'Nul protecteur.' },
    enGeole: { seulement: true, graviteMax: 'grave' }, flow: ops({ op: 'liberer' }) }] as never,
  'trappings.json': [objet('objet-a', 500), objet('objet-b', 200)] as never,
}, { coeur: '4e', regles: {} }); // ids de fixture hors de l'index des ids (`catalogueAvec`)

const MARS = fromDate({ annee: 2512, mois: 'pflugzeit', jour: 1, heure: 8, minute: 0 }, CATALOGUE);
const CE_MOIS = rangDuMois(MARS, CATALOGUE);
const contact = (sorte: string, plus: Partial<Contact> = {}): Contact => ({ sorte, lieu: TAUDIS, service: 'correct', relation: 'moyenne', suiviJusqua: MARS, ...plus });

interface Montage { catalogue?: Catalogue; contacts?: Contact[]; ici?: typeof TAUDIS; brass?: number; niveau?: number; casier?: Casier; interlude?: boolean; objets?: string[] }
/** Le héros au lieu `ici` d'une carte où deux quartiers font une ville et où un bourg a son Guet ; une bande qu'il tient au
 *  niveau `niveau` dans les taudis (aucune sans lui) ; un interlude ouvert, ses étapes jouées. */
function monter({ contacts, ici = TAUDIS, brass = 1000, niveau, casier, interlude = true, objets = [], catalogue = CATALOGUE }: Montage = {}): Banc {
  const items = objets.map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, CATALOGUE)!);
  const heros = withBourseMoney(combattantDeTest({ id: HEROS, label: HEROS, camp: 'groupe', items, ...(contacts ? { contacts } : {}), ...(casier ? { casier } : {}) }), fromBrass(brass), idsDeTest);
  const banc = ouvrirLeBanc({ catalogue, graine: 3, desFixes: true, etat: { party: [heros], gameTime: MARS } });
  const lieu = (id: typeof TAUDIS, plus: object = {}) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, ...plus });
  const route = (from: typeof TAUDIS, to: typeof TAUDIS, km: number) => ({ id: `${from}-${to}`, a: { id: from }, b: { id: to }, km });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', regions: [{ id: VILLE, label: 'Ville', plan: { pos: { x: 0, y: 0 } } }], routes: [route(TAUDIS, HAMEAU, 5), route(HAMEAU, BOURG, 5)],
      places: [
        lieu(TAUDIS, { region: { id: VILLE }, presenceDuGuet: 2, ...(niveau ? { services: [{ id: LEURS, kind: { id: BANDE }, niveau }] } : {}) }),
        lieu(PORT, { region: { id: VILLE }, presenceDuGuet: 2 }), lieu(HAMEAU), lieu(BOURG, { presenceDuGuet: 1 }),
      ] } as never,
    tenants: (niveau ? { [cleDuNoeud({ lieu: TAUDIS, etablissement: LEURS })]: { heros: { id: HEROS } } } : {}) as never,
    ...avecLaPosition(s, { lieu: ici }),
    ...(interlude ? { screen: 'interlude' as const } : {}),
  }));
  if (interlude) banc.actions.ouvrirLInterlude(1);
  return banc;
}
/** Le même banc, les étapes d'ouverture de son interlude jouées ; rend les sortes d'étape rencontrées. */
const ouvert = (m: Montage): [Banc, string[]] => {
  const banc = monter(m);
  return [banc, draineEtapes(banc.getState).map((e) => e.kind)];
};
const siens = (banc: Banc): Contact[] => [...(banc.getState().party[0].contacts ?? [])];
const bourse = (banc: Banc): number => toBrass(bourseOf(banc.getState().party[0]));
/** Le héros prend l'Activité pour un Contact de la sorte `sorte`, son Test réussi ou raté ; rend la Difficulté de ce Test. */
function etablir(banc: Banc, sorte: string, reussi = true): string | undefined {
  pratiquer(banc.getState, HEROS, ETABLIR, { contact: sorte });
  const difficulte = testOuvert(banc.getState())?.difficulty;
  confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
  draineCascade(banc.getState);
  return difficulte;
}

/** Le héros détenu à BOURG pour un délit `gravite`, un compagnon libre dans les taudis, l'interlude ouvert et ses étapes jouées. */
function detenir(m: Montage, gravite: Gravite): Banc {
  const banc = monter({ interlude: false, ...m });
  banc.setState((s) => ({
    party: [combattantDeTest({ id: 'libre', label: 'libre', camp: 'groupe' })], screen: 'interlude' as const,
    detenus: [{ heros: s.party[0], compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, lieu: { lieu: BOURG }, geole: 'poste', gravite, depuis: MARS }],
  }));
  banc.actions.ouvrirLInterlude(1);
  draineEtapes(banc.getState);
  return banc;
}

beforeEach(() => resetSceneRegistry());

describe('établir un Contact', () => {
  it('le Test réussi l’établit là où il est, de la seule sorte choisie ; raté, rien ; le prix de son Statut est payé dans les deux cas', () => {
    const [reussi, rate] = [ouvert({})[0], ouvert({})[0]];
    const [avant, avantRate] = [bourse(reussi), bourse(rate)];
    expect([etablir(reussi, FOURGUE), etablir(rate, FOURGUE, false)]).toEqual(['complexe', 'complexe']);
    expect(siens(reussi)).toEqual([contact(FOURGUE, { service: expect.any(String), relation: expect.any(String) })]);
    expect([siens(rate), avant - bourse(reussi), avantRate - bourse(rate)]).toEqual([[], 24, 24]);
  });

  it('chaque sorte s’offre avec son prix ; sans choix, sans argent ou hors de tout lieu, refusé', () => {
    const [banc] = ouvert({ brass: 10 });
    pratiquer(banc.getState, HEROS, ETABLIR);
    const valeurs = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'contact', HEROS).valeurs ?? [];
    expect(valeurs.map((v) => [v.valeur, v.refus === null])).toEqual([[FOURGUE, false], [MOUCHE, true]]);
    expect([...COUTS_DE_L_INTERLUDE.contact!(banc.getState(), HEROS)].map(([id, c]) => [id, 'prix' in c ? toBrass(c.prix) : null])).toEqual([[FOURGUE, 24], [MOUCHE, 3]]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, HEROS)).toEqual({ motif: 'choixAFaire', choix: 'contact' });
    banc.setState((s) => ({ ...avecLaPosition(s, null as never) }));
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, HEROS)).toEqual({ motif: 'horsDesLieux' });
  });

  it('plus facile quand son établissement présente cette sorte à son niveau, ou par un Contact de service suffisant', () => {
    const mouche = (service: Contact['service'], lieu = PORT) => [contact(MOUCHE, { service, lieu })];
    const teste = (m: Montage, sorte: string) => etablir(ouvert(m)[0], sorte);
    expect([teste({ niveau: 1 }, FOURGUE), teste({ niveau: 1 }, MOUCHE), teste({ niveau: 2 }, MOUCHE)]).toEqual(['accessible', 'complexe', 'accessible']);
    expect([teste({ contacts: mouche('correct') }, FOURGUE), teste({ contacts: mouche('mediocre') }, FOURGUE), teste({ contacts: mouche('excellent', BOURG) }, FOURGUE)]).toEqual(['intermediaire', 'complexe', 'complexe']);
  });

  it('déjà connu en ville : leur relation monte d’un cran, refusé si elle est Solide ; absent, il est retrouvé tel quel', () => {
    const connu = (plus: Partial<Contact>) => {
      const [banc] = ouvert({ contacts: [contact(FOURGUE, { lieu: PORT, ...plus })] });
      etablir(banc, FOURGUE);
      return siens(banc);
    };
    expect(connu({})).toEqual([contact(FOURGUE, { lieu: PORT, relation: 'bonne' })]);
    expect(connu({ relation: 'solide', absentJusqua: MARS + 90 * MINUTES_PER_DAY, suiviJusqua: MARS + 90 * MINUTES_PER_DAY })).toEqual([contact(FOURGUE, { lieu: PORT, relation: 'solide' })]);
    const [banc] = ouvert({ contacts: [contact(FOURGUE, { lieu: PORT, relation: 'solide' })] });
    pratiquer(banc.getState, HEROS, ETABLIR);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'contact', HEROS).valeurs?.map((v) => [v.valeur, v.refus?.motif])).toEqual([[FOURGUE, 'contactDejaSolide'], [MOUCHE, undefined]]);
  });
});

describe('les Contacts d’une dotation de carrière', () => {
  const [DEPART] = [brouillonComplet().careerId];
  const CINQUIEME = 'voleur-5e';
  const personne = (nombre: number) => ({ label: 'Des amis de fixture', nature: 'personne' as const, contact: { id: FOURGUE as never }, count: { fixed: nombre } });
  /** Le catalogue de la suite où la carrière du brouillon donne deux Contacts d'emblée, et où CINQUIEME en veut deux au niveau suivant. */
  const DOTE = catalogueDeTest({ ...livreDe(CATALOGUE), 'careerLevels.json': collectionDuCatalogue('careerLevels', CATALOGUE).map((l) =>
    (l.carriere?.id === DEPART && l.niveau === 1 ? { ...l, trappings: [...l.trappings, personne(2)] } : l.carriere?.id === CINQUIEME && l.niveau === 2 ? { ...l, trappings: [personne(2)] } : l)) });

  it('la recrue a le premier où elle se tient, l’autre dans la ville gardée la plus proche, une seule fois', () => {
    const banc = monter({ interlude: false, catalogue: DOTE });
    banc.actions.recruterLeHeros(engage('recrue'));
    const elle = () => banc.getState().party.find((h) => h.id === 'recrue')!;
    const lus = elle().contacts;
    expect(lus?.map((c) => [c.sorte, c.lieu])).toEqual([[FOURGUE, TAUDIS], [FOURGUE, BOURG]]);
    expect(elle().mentions).toContainEqual({ label: 'Des amis de fixture', nature: 'personne', nombre: 2 });
    poserLesContactsDeDepart(banc.getState, banc.setState, 'recrue');
    expect(elle().contacts).toEqual(lus);
  });

  it('faute d’autre ville, leur relation se resserre', () => {
    const relation = (nombre: number) => {
      const banc = monter({ interlude: false, catalogue: DOTE });
      banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.filter((p) => p.id !== BOURG) }, party: s.party.map((h) => ({ ...h, mentions: [{ label: 'x', nature: 'personne' as const, contact: { id: FOURGUE as never }, nombre }] })) }));
      poserLesContactsDeDepart(banc.getState, banc.setState, HEROS);
      return siens(banc);
    };
    const [seul, deux] = [relation(1), relation(2)];
    expect(deux).toEqual([contactAuxCrans(seul[0], { relation: 1 })]);
  });

  it('en établir autant que la dotation du niveau suivant en veut coche sa case', () => {
    const cases = (contacts: Contact[]) => {
      const banc = monter({ interlude: false, contacts, catalogue: DOTE });
      banc.setState((s) => ({ screen: 'interlude' as const, party: s.party.map((h) => ({ ...h, progression: '5e' as const, career: CINQUIEME, careerLevel: 1 })) }));
      banc.actions.ouvrirLInterlude(1);
      draineEtapes(banc.getState);
      etablir(banc, FOURGUE);
      return banc.getState().party[0].casesDeCarriere?.[CINQUIEME]?.[1]?.dotations ?? [];
    };
    expect([cases([]), cases([contact(FOURGUE, { lieu: BOURG })])]).toEqual([[], ['#0']]);
  });
});

describe('l’évolution, à l’ouverture de l’interlude', () => {
  const evolue = (e: string, plus: Partial<Contact> = {}) => siens(ouvert({ contacts: [contact(`sorte-${e}`, plus)] })[0]);

  it('se tire une fois par Contact présent ; un absent attend', () => {
    const [, etapes] = ouvert({ contacts: [contact('sorte-progres'), contact('sorte-brouille', { lieu: BOURG }), contact(FOURGUE, { absentJusqua: MARS + 1 })] });
    expect(etapes.filter((k) => k === 'evolutionDuContact')).toHaveLength(2);
  });

  it('se tire une fois par trimestre écoulé depuis le dernier tirage, au moins une', () => {
    const tirages = (jours: number) => {
      const [banc, etapes] = ouvert({ contacts: [contact('sorte-progres', { service: 'execrable', suiviJusqua: MARS - jours * MINUTES_PER_DAY })] });
      return [etapes.filter((k) => k === 'evolutionDuContact').length, siens(banc)[0].service, (siens(banc)[0].suiviJusqua - MARS) / MINUTES_PER_DAY];
    };
    expect([30, 100, 200, 270].map(tirages)).toEqual([[1, 'mediocre', 0], [1, 'mediocre', -10], [2, 'correct', -20], [3, 'superieur', 0]]);
  });

  it('un Contact que son évolution éloigne n’en subit plus, ses trimestres échus compris', () => {
    const [banc, etapes] = ouvert({ contacts: [contact('sorte-absence', { suiviJusqua: MARS - 200 * MINUTES_PER_DAY })] });
    expect(etapes.filter((k) => k === 'operationsDuMondeDe')).toHaveLength(1);
    expect(siens(banc)[0].suiviJusqua).toBe(siens(banc)[0].absentJusqua);
  });

  it('un héros qu’elle mène en geôle tire encore les siennes, puis ses compagnons leur Événement', () => {
    const banc = monter({ interlude: false, contacts: [contact('sorte-prise'), contact('sorte-progres')] });
    banc.setState((s) => ({ party: [...s.party, combattantDeTest({ id: 'libre', label: 'libre', camp: 'groupe' })], screen: 'interlude' as const }));
    banc.actions.ouvrirLInterlude(1);
    draineEtapes(banc.getState);
    const { detenus, interlude } = banc.getState();
    expect([detenus.map((d) => d.heros.id), interlude!.contactsTires?.length]).toEqual([[HEROS], 2]);
    expect(Object.values(interlude!.perHero).map((h) => h.evenement !== undefined)).toEqual([true, true]);
  });

  it('un détenu la subit telle que la geôle la laisse', () => {
    expect(detenir({ contacts: [contact('sorte-brouille')] }, 'mineur').getState().detenus[0].heros.contacts).toEqual([contact('sorte-brouille')]);
  });

  it('déplace ses crans, bornés à leurs extrémités, et ne touche que lui', () => {
    expect([evolue('progres'), evolue('progres', { service: 'excellent' }), evolue('brouille'), evolue('brouille', { relation: 'froide' })].map(([c]) => [c.service, c.relation]))
      .toEqual([['superieur', 'moyenne'], ['excellent', 'moyenne'], ['correct', 'incertaine'], ['correct', 'froide']]);
    expect(siens(ouvert({ contacts: [contact(FOURGUE), contact('sorte-progres')] })[0])).toEqual([contact(FOURGUE), contact('sorte-progres', { service: 'superieur' })]);
  });

  it('l’éloigne pour un temps, l’établit dans la ville gardée la plus proche, le perd ou le tue', () => {
    const [absent] = evolue('absence');
    const jours = (absent.absentJusqua! - MARS) / MINUTES_PER_DAY;
    expect([absent.suiviJusqua, jours % 8, jours >= 8 && jours <= 80]).toEqual([absent.absentJusqua, 0, true]);
    expect([evolue('ailleurs'), evolue('perdu'), evolue('mort')]).toEqual([
      [contact('sorte-ailleurs', { lieu: BOURG })], [], [],
    ]);
  });
});

describe('Trahison et L’étreinte de Morr : un Contact du héros tiré au hasard (LDB 22 l.20, l.79)', () => {
  const DEUX = [contact(FOURGUE, { relation: 'solide' }), contact(MOUCHE, { lieu: BOURG })];
  /** L'Événement `id` joué pour le héros aux Contacts `contacts`, le dé qui les départage posé à `de` ; ses Contacts, et les sortes d'étape jouées. */
  const subir = (id: string, contacts: Contact[], de: number) => {
    const [banc] = ouvert({ contacts });
    const rangee = garanti(tableDIntermede('tableau-des-evenements').entries.find((e) => e.id === id), id, 'Événement');
    jouerLaRangee(banc.getState, banc.setState, rangee, [banc.getState().party[0]], 'chaqueHeros');
    return [siens(banc), draineEtapes(banc.getState, 5, () => de).length, siens(banc)];
  };

  it('Trahison : la relation de celui que désigne le dé tombe à Froide, l’autre reste', () => {
    expect([1, 2].map((de) => subir('trahison', DEUX, de)[2])).toEqual([
      [contact(FOURGUE, { relation: 'froide' }), DEUX[1]], [DEUX[0], contact(MOUCHE, { lieu: BOURG, relation: 'froide' })],
    ]);
  });

  it('L’étreinte de Morr : il meurt', () => {
    expect([1, 2].map((de) => subir('l-etreinte-de-morr', DEUX, de)[2])).toEqual([[DEUX[1]], [DEUX[0]]]);
  });

  it('un seul Contact : lui, sans dé ; aucun : rien', () => {
    expect(['trahison', 'l-etreinte-de-morr'].map((id) => subir(id, [DEUX[0]], 1).slice(1))).toEqual([[0, [contact(FOURGUE, { relation: 'froide' })]], [0, []]]);
    expect(['trahison', 'l-etreinte-de-morr'].map((id) => subir(id, [], 1).slice(1))).toEqual([[0, []], [0, []]]);
  });
});

describe('le receleur', () => {
  /** Le marchand de la ville ouvert au héros, ses objets au panier de vente. */
  function vendre(m: Montage): Banc {
    const banc = monter({ interlude: false, objets: ['objet-a', 'objet-b'], ...m });
    const objets = (banc.getState().party[0].items ?? []).filter((i) => i.trappingId?.startsWith('objet-'));
    banc.setState({ merchant: { entityId: 'm', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', resaleRate: 0.5, stock: [], cart: [], bargainLocked: false,
      sellCart: objets.map((i) => ({ uid: i.uid, heroId: HEROS })) } });
    return banc;
  }
  const gains = (banc: Banc) => {
    const s = banc.getState();
    return devisDeVente(s.merchant!, s, trappingDuCatalogue(CATALOGUE), CATALOGUE).lignes.map((l) => toBrass(l.gain));
  };

  it('écoule les objets du héros à moitié prix dans toute la ville, au plafond de son service', () => {
    const par = (plus: Partial<Contact>, m: Montage = {}) => gains(vendre({ contacts: [contact(FOURGUE, plus)], ...m }));
    expect([par({ service: 'superieur' }), par({}), par({ service: 'mediocre' }), par({ service: 'execrable' }), par({ service: 'superieur' }, { ici: PORT })])
      .toEqual([[250, 100], [250, 50], [125, 100], [125, 50], [250, 100]]);
    expect([par({ absentJusqua: MARS + 1 }), par({}, { ici: BOURG }), gains(vendre({ contacts: [contact(MOUCHE)] }))]).toEqual([[125, 50], [125, 50], [125, 50]]);
  });

  it('la vente se compte sur lui, au mois', () => {
    const banc = vendre({ contacts: [contact(FOURGUE, { service: 'superieur' })] });
    banc.actions.fenetreChoisir('marchand', 'vendre', true);
    expect(siens(banc)).toEqual([contact(FOURGUE, { service: 'superieur', recel: { mois: CE_MOIS, brass: 700 } })]);
    const recel = (mois: number) => gains(vendre({ contacts: [contact(FOURGUE, { service: 'superieur', recel: { mois, brass: 1000 } })] }));
    expect([recel(CE_MOIS), recel(CE_MOIS - 1)]).toEqual([[125, 100], [250, 100]]);
  });
});

describe('l’avocat de son établissement', () => {
  it('le défend jusqu’à la gravité de son niveau, où que soit le héros', () => {
    const defendu = (niveau: number | undefined, gravite?: Gravite, ici = TAUDIS) =>
      evalCondition({ kind: 'soutien', avocat: true } as Condition, conditionCtxDe(monter({ interlude: false, ici, ...(niveau ? { niveau } : {}), ...(gravite ? { casier: { gravite } } : {}) }).getState()));
    expect([defendu(1, 'mineur'), defendu(1, 'modere'), defendu(1, 'grave'), defendu(2, 'grave'), defendu(2, 'odieux'), defendu(1), defendu(undefined, 'mineur'), defendu(1, 'modere', BOURG)])
      .toEqual([true, true, false, true, false, false, false, true]);
  });
});

describe('le protecteur', () => {
  it('est un Contact Solide de la ville de la geôle, pour un délit au plus de la gravité admise, jugé ou non', () => {
    const refus = (gravite: Gravite, lieu = BOURG, relation: Contact['relation'] = 'solide') => {
      const s = detenir({ contacts: [contact(FOURGUE, { lieu, relation })], casier: { condamnations: 1 } }, gravite).getState();
      return refusDeLActivite(s, HEROS, activityById(PROTECTEUR, CATALOGUE)!)?.motif;
    };
    expect([refus('grave'), refus('odieux'), refus('grave', TAUDIS), refus('grave', BOURG, 'bonne')]).toEqual([undefined, 'accesReserve', 'accesReserve', 'accesReserve']);
  });
});

describe('la sauvegarde', () => {
  const relue = (change: (contacts: Record<string, unknown>[]) => void) => {
    const banc = monter({ interlude: false, contacts: [contact(FOURGUE, { recel: { mois: CE_MOIS, brass: 5 } })] });
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { party: { contacts: Record<string, unknown>[] }[] } };
    change(save.data.party[0].contacts);
    return lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
  };
  it('garde les Contacts', () => {
    expect(relue(() => {})).toEqual(expect.any(Object));
  });
  it.each<[string, (contacts: Record<string, unknown>[]) => void]>([
    ['une sorte inconnue', ([c]) => { c.sorte = 'absente'; }],
    ['un lieu hors de la carte', ([c]) => { c.lieu = 'absent'; }],
    ['un service inconnu', ([c]) => { c.service = 'absent'; }],
    ['un recel nul', ([c]) => { c.recel = { mois: CE_MOIS, brass: 0 }; }],
    ['deux de la même sorte au même lieu', (cs) => { cs.push({ ...cs[0] }); }],
  ])('refuse %s', (_, change) => {
    expect(relue(change)).toBe('sceneInvalide');
  });
});
