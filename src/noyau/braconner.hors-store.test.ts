/**
 * BRACONNER SUR LES TERRES D'UN SEIGNEUR (MyEdO/game#7466) : une chasse d'interlude dont chaque prise est un délit ; la ronde se
 * tire après chaque Test tant que le chasseur en répond, pris il ne chasse plus, rentré sans être vu son délit s'éteint.
 * DSLF 122 l.9-11 ; DSLF 131 l.79-83 ; DSLF 132 l.87
 *
 * Activités, gibier, rendement, milieux, tables et carte DÉCLARÉS par la suite : Hameau (prairie), où nul gibier noble ne vit,
 * et ses deux tables à la forme des tables livrées.
 */
import { describe, expect, it } from 'vitest';
import { EXTENUE, resolution } from '../engine/resolution.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE, VILLE } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { garanti } from '../lib/garanti';
import type { Casier } from '../engine/justice';
import { avecLaPosition, placeDuHeros } from './compagnies';
import { carteEcrite } from './worldMap';
import { refusDuChoix } from './choixDeFenetre';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import type { CascadeRoll } from './pendings/cascade';
import { cibleDe, evaluateTest } from '../engine/tests';
import type { EntreeDuJournal } from '../engine/journal';
import { testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'deft-steps-light-fingers', page: 141 };
const [CHASSE_DE_VOYAGE, CHASSER, BRACONNER] = ['chasse-de-voyage-de-fixture', 'chasser-de-fixture', 'braconner-de-fixture'];
const [ARC, CERF, LAPIN, TENUE] = ['arc-de-fixture', 'cerf-de-fixture', 'lapin-de-fixture', 'tenue-de-fixture'];
const [RONDE, PEINE] = ['ronde-de-fixture', 'peine-de-fixture'];
const [GARDE, CHIEN, NOBLE] = ['garde-de-fixture', 'chien-de-fixture', 'noble-de-fixture'];
const REFUS = 'Aucun Guet de fixture.';
const ARC_REQUIS = { motif: 'accesReserve', texte: 'Il faut un arc.' };
const ENJEU = [{ genre: 'reussite', titre: 'Réussite', effet: 'Une prise de fixture.' }];
const objet = (id: string, extra: object = {}) => ({
  type: 'trappings', id, label: `Objet ${id}`, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...extra,
});
const rendement = { aLaReussite: 2, parDR: { every: 1, amount: 2 } };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: liste } });
const rien = { kind: 'sequence', etapes: [] };
const COUPABLE = { op: 'delitSolde', issue: 'coupable' };
const CRITIQUE = { op: 'blessureCritique', lieu: 'aleatoire' };
const oppose = (skill: object, attacker: string, attackerSkill: string, adversaire: string) =>
  ({ skill, difficulty: 'intermediaire', opposed: { attacker, attackerSkill: { id: attackerSkill }, adversaire: { id: adversaire } } });
const profil = (id: string, skill: string) => ({
  id, type: 'creatures', label: id, titre: null, folder: 'Fixture', source, traits: [], optionals: [], talents: [], trappings: [], spells: [], skills: [{ id: skill, value: 40 }],
  char: { M: 4, 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, B: 12 },
  appearance: { species: 'humain' }, grantGroups: ['humain'], milieux: [CONIFERES], provenanceDesMilieux: { maison: 'fixture' },
});

const TABLES = [
  { id: RONDE, type: 'tables', kind: 'tiree', label: 'Ronde', source, die: { n: 1, sides: 10 }, entries: [
    { id: 'personne-de-fixture', min: 1, max: 5, label: 'Personne', ops: [] },
    { id: 'garde-en-ronde-de-fixture', min: 6, max: 10, label: 'Un garde', ops: [], consequence: { kind: 'test', test: oppose({ id: 'discretion', spec: 'rurale' }, 'initiative', 'perception', GARDE), reussite: rien,
      echec: { kind: 'si', condition: { kind: 'all', of: [{ kind: 'casier', gravite: 'grave' }, { kind: 'not', of: { kind: 'talent', id: NOBLE } }] },
        alors: ops({ op: 'tirageCommun', table: { id: PEINE }, target: 'heros' }), sinon: ops({ op: 'delitSolde', issue: 'ignore' }) } } },
  ] },
  { id: PEINE, type: 'tables', kind: 'tiree', label: 'Peine', source, die: { n: 1, sides: 10 }, entries: [
    { id: 'doigt-de-fixture', min: 1, max: 6, label: 'Doigt', ops: [], consequence: ops({ op: 'amputer', sequels: ['doigt-ampute'], partieDuBras: 'main' }, COUPABLE) },
    { id: 'culte-de-fixture', min: 7, max: 8, label: 'Culte', ops: [], consequence: ops({ op: 'emprisonner', geole: 'poste', terme: { jours: 30, puis: [{ op: 'liberer', auTerme: true }] } }, COUPABLE) },
    { id: 'chiens-de-fixture', min: 9, max: 9, label: 'Chiens', ops: [], consequence: { kind: 'sequence', etapes: [ops(COUPABLE), { kind: 'test', test: oppose({ id: 'athletisme' }, 'agilite', 'athletisme', CHIEN), reussite: rien, echec: ops(CRITIQUE) }] } },
    { id: 'nuit-de-fixture', min: 10, max: 10, label: 'Nuit', ops: [], consequence: { kind: 'sequence', etapes: [ops(COUPABLE), { kind: 'test', test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'difficile' }, reussite: rien, echec: ops(CRITIQUE) }] } },
  ] },
];

const interludeDe = (id: string, reste: object, effet: object = {}) => ({
  type: 'activities', id, label: id, contexts: ['interlude'], source, temps: { activites: 1 }, stake: ENJEU, stakeForm: 'descripteur', ...reste,
  flow: { kind: 'effet', effet: { type: 'chasser', activite: { id: CHASSE_DE_VOYAGE }, tests: 3, ...effet } },
});
const composition = { ...catalogueDuProcessus().composition, coeur: '4e' as const };
const { variants: _, ...fourrage } = garanti(catalogueDuProcessus('bibliotheque')['regles.json']?.find((r) => r.id === 'trouver-de-la-nourriture'), 'trouver-de-la-nourriture', 'fiche du fourrage');
const CATALOGUE = catalogueAvec({
  ...LIVRE_DES_MILIEUX,
  'regles.json': [{ ...fourrage, fourrage: { recherche: rendement, chasse: rendement, piegeage: rendement } }],
  'trappings.json': [
    objet(ARC),
    objet(TENUE, { subType: { id: 'vetements-et-accessoires' }, passive: [{ op: 'skillDRBonus', skill: { id: 'discretion' }, milieux: [FORET], bonus: 2 }] }),
    objet(CERF, { gibier: { jours: 3, difficulty: 'difficile', noble: true }, milieux: [CONIFERES] }),
    objet(LAPIN, { gibier: { jours: 1, difficulty: 'intermediaire' }, milieux: [PRAIRIE] }),
  ],
  'talents.json': [{ type: 'talents', id: NOBLE, label: 'Noble', source, max: 1, specs: [] }],
  'creatures.json': [profil(GARDE, 'perception'), profil(CHIEN, 'athletisme')],
  'tables.json': TABLES,
  'activities.json': [
    { type: 'activities', id: CHASSE_DE_VOYAGE, label: 'Chasse de voyage', contexts: ['voyage'], source, fourrage: 'chasse',
      when: { kind: 'hasItem', objet: { id: ARC } }, refus: { texte: 'Il faut un arc.' }, resolution: resolution({ skill: { id: 'survie-en-exterieur' }, difficulty: 'intermediaire' }, [], [[EXTENUE]]) },
    interludeDe(CHASSER, {}),
    interludeDe(BRACONNER, { when: { kind: 'presenceDuGuet' }, refus: { texte: REFUS } }, { terresGardees: { crans: 1, delit: 'mineur', delitNoble: 'grave', ronde: { id: RONDE } } }),
  ],
} as never, composition);

const [H, AMI] = ['braconnier', 'compagnon'];
interface Montage { guet?: boolean; carte?: boolean; noble?: boolean; second?: boolean; casier?: Casier; milieu?: typeof FORET; tenues?: number; auberge?: boolean }
/** Un interlude ouvert au Hameau, où le Guet veille sauf `guet` faux, pour le chasseur et son compagnon sans arc, qui le
 *  précède au groupe si `second` ; le Hameau est au terrain `milieu`, le chasseur porte `tenues` tenues de
 *  feuillage, et la dernière scène du groupe est une auberge si `auberge`. */
function interlude({ guet = true, carte = true, noble, second, casier, milieu = PRAIRIE, tenues = 0, auberge }: Montage = {}): Banc {
  const h = combattantDeTest({
    id: H, label: 'Braconnier', camp: 'groupe', talents: noble ? [{ talentId: NOBLE, times: 1 }] : [], ...(casier ? { casier } : {}),
    items: [ARC, ...Array<string>(tenues).fill(TENUE)].map((id) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, CATALOGUE), id, 'objet de fixture'), ...(id === TENUE ? { equipped: true } : {}) })),
  });
  const ami = combattantDeTest({ id: AMI, label: 'Compagnon', camp: 'groupe' });
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, desFixes: true, etat: { party: second ? [ami, h] : [h, ami], screen: 'interlude', ...(auberge ? { scene: { ...emptyScene('auberge', 5, 5), ambiance: 'interieur' } } : {}) } });
  if (carte) banc.setState((s) => ({ ...avecLaPosition(s, { lieu: lieuDeTest('hameau') }), worldMap: carteEcrite({
    id: 'carte', label: 'Carte', params: { hoursPerDay: 6 }, routes: [],
    regions: [{ id: 'pres', label: 'pres', milieux: [milieu], provenanceDesMilieux: { maison: 'fixture' } }],
    places: [{ id: 'hameau', label: 'hameau', pos: { x: 0, y: 0 }, scene: { id: 'hameau' }, region: { id: 'pres' }, ...(guet ? { presenceDuGuet: 0 } : {}) }],
  }) }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}
function braconne(m?: Montage, activite = BRACONNER): Banc {
  const banc = interlude(m);
  pratiquer(banc.getState, H, activite);
  return banc;
}
const heros = (banc: Banc) => garanti(placeDuHeros(banc.getState(), H), H, 'héros placé').heros;
const casier = (banc: Banc) => heros(banc).casier ?? {};
const etape = (banc: Banc) => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
const options = (banc: Banc) => (etape(banc)?.kind === 'chasse' ? etape(banc)?.options ?? [] : []);
const reste = (banc: Banc) => etape(banc)?.meta?.chasse?.tests;
const sac = (banc: Banc) => (heros(banc).items ?? []).flatMap((i) => (i.trappingId && i.trappingId !== ARC ? [i.trappingId] : []));
const choisir = (banc: Banc, cle: string) => avanceEtapeCascade(banc.getState, undefined, () => cle);
/** Pose `valeur` au dé de table ouvert ; l'adversaire du Test qu'il ouvre rate le sien. */
function poserLeDe(banc: Banc, valeur: number): void {
  expect(etape(banc)?.options, 'un dé de table, aucun choix').toBeUndefined();
  lesDesA(1, 90, () => avanceEtapeCascade(banc.getState, poseSurDeNonTombe(valeur)));
}
/** Joue le Test opposé ouvert, sur `skill`, gagné ou perdu. */
function opposer(banc: Banc, skill: object, gagne: boolean): void {
  expect(etape(banc)?.teste).toMatchObject({ skill });
  avanceEtapeCascade(banc.getState, () => (gagne ? 1 : 95));
}
const DISCRETION = { id: 'discretion', spec: 'rurale' };
/** Chasse `cle`, Test réussi à 0 DR ou raté. */
function tenter(banc: Banc, cle: string, succes = true): void {
  choisir(banc, cle);
  confirmerLeTestDuFlow(banc, succes, succes ? 0 : -2);
}
const [PERSONNE, UN_GARDE] = [5, 6];
/** Un cerf pris, un garde en ronde, qui voit le chasseur : la peine tirée à `d10`. */
function prisAuCerf(d10: number, m?: Montage): Banc {
  const banc = braconne(m);
  tenter(banc, CERF);
  poserLeDe(banc, UN_GARDE);
  opposer(banc, DISCRETION, false);
  poserLeDe(banc, d10);
  return banc;
}
const finie = (banc: Banc) => [banc.getState().pendingCascade, testOuvert(banc.getState())];

describe('le domaine et ses prises', () => {
  it('offre le petit gibier et le gibier noble hors de son terrain, plus facile d’un cran, chacun à son délit', () => {
    const banc = braconne();
    const offertes = new Map(options(banc).map((o) => [o.key, o.label]));
    expect([offertes.has(LAPIN), offertes.get('petitGibier'), offertes.get(CERF), offertes.get('rentrer')])
      .toEqual([false, expect.stringMatching(/délit mineur$/), expect.stringMatching(/délit grave$/), expect.not.stringContaining('délit')]);
    choisir(banc, CERF);
    expect(testOuvert(banc.getState())?.difficulty).toBe('complexe');
  });

  it('une prise est un délit, Mineur au petit gibier, Grave au cerf ; un Test raté n’en ajoute aucun ni ne tire de ronde', () => {
    const banc = braconne();
    tenter(banc, 'petitGibier', false);
    expect([casier(banc), reste(banc)]).toEqual([{}, 2]);
    tenter(banc, 'petitGibier');
    expect(casier(banc)).toEqual({ gravite: 'mineur' });
    poserLeDe(banc, PERSONNE);
    tenter(banc, CERF);
    expect([casier(banc), sac(banc)]).toEqual([{ gravite: 'grave' }, ['ration', 'ration', CERF]]);
  });

  it('un Test raté sous un délit déjà pris tire encore la ronde', () => {
    const banc = braconne();
    tenter(banc, CERF);
    poserLeDe(banc, PERSONNE);
    tenter(banc, CERF, false);
    expect(reste(banc)).toBeUndefined();
    poserLeDe(banc, PERSONNE);
    expect([reste(banc), casier(banc)]).toEqual([1, { gravite: 'grave' }]);
  });
});

describe('la ronde du garde-chasse', () => {
  it('l’interlude ne se clôt pas sur une chasse en cours', () => {
    const banc = braconne();
    banc.actions.fenetreValider('interlude');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'jetFerme', fermeture: 'actionEngagee' });
    expect(banc.getState().interlude).not.toBeNull();
  });

  it('sans personne, ou le chasseur caché, il chasse encore ; après le dernier Test le délit s’éteint', () => {
    const banc = braconne();
    tenter(banc, CERF);
    poserLeDe(banc, PERSONNE);
    expect(reste(banc)).toBe(2);
    tenter(banc, CERF);
    poserLeDe(banc, UN_GARDE);
    opposer(banc, DISCRETION, true);
    expect(reste(banc)).toBe(1);
    tenter(banc, CERF);
    poserLeDe(banc, PERSONNE);
    expect([casier(banc), sac(banc), ...finie(banc)]).toEqual([{}, [CERF, CERF, CERF], null, null]);
  });

  it('rentré sans avoir été vu, son casier est net et sa prise lui reste', () => {
    const banc = braconne();
    tenter(banc, 'petitGibier');
    poserLeDe(banc, PERSONNE);
    choisir(banc, 'rentrer');
    expect([casier(banc), sac(banc), ...finie(banc)]).toEqual([{}, ['ration', 'ration'], null, null]);
  });

  it('pris au petit gibier, il est relâché sans condamnation, et ne chasse plus', () => {
    const banc = braconne();
    tenter(banc, 'petitGibier');
    poserLeDe(banc, UN_GARDE);
    opposer(banc, DISCRETION, false);
    expect([casier(banc), ...finie(banc)]).toEqual([{}, null, null]);
  });

  it('noble, il est relâché sans condamnation, et ne chasse plus', () => {
    const banc = braconne({ noble: true });
    tenter(banc, CERF);
    poserLeDe(banc, UN_GARDE);
    opposer(banc, DISCRETION, false);
    expect([casier(banc), ...finie(banc)]).toEqual([{}, null, null]);
  });

  it('la partie sauvée sous un délit rouvre le choix, le domaine et le casier', () => {
    const banc = braconne();
    tenter(banc, CERF);
    poserLeDe(banc, PERSONNE);
    const save = sauverLeBanc(banc);
    choisir(banc, 'rentrer');
    chargerSurLeBanc(banc, save);
    banc.recomposer(CATALOGUE);
    expect([reste(banc), casier(banc)]).toEqual([2, { gravite: 'grave' }]);
    choisir(banc, 'rentrer');
    expect(casier(banc)).toEqual({});
  });
});

describe('le terrain où la tenue de feuillage cache', () => {
  /** Le +DR de réussite du chasseur au Test de la ronde, après un cerf pris. */
  const ronde = (m: Montage) => {
    const banc = braconne(m);
    tenter(banc, CERF);
    poserLeDe(banc, UN_GARDE);
    expect(etape(banc)).toMatchObject({ kind: 'testOppose', teste: { skill: DISCRETION } });
    const { id } = etape(banc)!;
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', 1, id);
    const { result, ...ligne } = etape(banc)!;
    return (result as CascadeRoll).sl - evaluateTest(1, cibleDe({ ...ligne, target: ligne.target! })).sl;
  };

  it('en forêt, un milieu qu’elle contient compris, +2 DR au Test de la ronde ; en ville ou en prairie, rien', () => {
    expect([FORET, CONIFERES, VILLE, PRAIRIE].map((milieu) => ronde({ milieu, tenues: 1 }))).toEqual([2, 2, 0, 0]);
  });

  it('l’interlude ouvert depuis une auberge ne l’enferme pas', () => {
    expect(ronde({ milieu: FORET, tenues: 1, auberge: true })).toBe(2);
  });

  it('sans tenue, rien ; deux tenues portées valent une seule', () => {
    expect([0, 2].map((tenues) => ronde({ milieu: FORET, tenues }))).toEqual([0, 2]);
  });
});

describe('la peine du braconnier', () => {
  /** La peine purgée, la chasse finie, et une Blessure critique sauf `indemne`. */
  const purgee = (banc: Banc, entrees: readonly EntreeDuJournal[], indemne: boolean) => {
    draineCascade(banc.getState);
    expect([casier(banc), ...finie(banc)]).toEqual([{ condamnations: 1 }, null, null]);
    expect(entrees.filter((e) => e.sorte === 'critique')).toHaveLength(indemne ? 0 : 1);
  };

  it.each([1, 6])('à %i, un doigt tranché', (d10) => {
    const banc = prisAuCerf(d10);
    draineCascade(banc.getState);
    expect([casier(banc), ...finie(banc)]).toEqual([{ condamnations: 1 }, null, null]);
    expect(JSON.stringify(heros(banc))).toContain('doigt-ampute');
  });

  it.each([7, 8])('à %i, trente jours au service du culte, d’où il revient', (d10) => {
    const banc = prisAuCerf(d10);
    expect(banc.getState().detenus).toMatchObject([{ heros: { id: H }, gravite: 'grave' }]);
    expect([casier(banc), ...finie(banc)]).toEqual([{ condamnations: 1 }, null, null]);
    expect(banc.getState().interlude?.perHero[H], 'sa ligne d’interlude lui reste').toBeDefined();
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', CHASSER, H)).toMatchObject({ motif: 'choixFerme' });
    banc.actions.avancerLHorloge(30 * 1440);
    expect([banc.getState().detenus, placeDuHeros(banc.getState(), H)?.ou]).toEqual([[], 'groupe']);
  });

  it.each([true, false])('à 9, les chiens : Athlétisme opposé, gagné %s, dont l’échec coûte une Blessure critique', (gagne) => {
    const banc = prisAuCerf(9);
    const entrees = capterLesEntrees(banc);
    opposer(banc, { id: 'athletisme' }, gagne);
    purgee(banc, entrees, gagne);
  });

  it.each([true, false])('à 10, la nuit en forêt : Survie en extérieur Difficile, réussie %s, dont l’échec coûte une Blessure critique', (reussi) => {
    const banc = prisAuCerf(10);
    const entrees = capterLesEntrees(banc);
    expect(testOuvert(banc.getState())).toMatchObject({ difficulty: 'difficile', sujet: { skill: { id: 'survie-en-exterieur' } } });
    confirmerLeTestDuFlow(banc, reussi, reussi ? 0 : -2);
    purgee(banc, entrees, reussi);
  });
});

describe('l’accès', () => {
  const refus = (m: Montage, id = BRACONNER) => refusDuChoix(interlude(m).getState(), 'interlude', 'activite', id, H);

  it('sans Guet au lieu, ou sans carte, l’Activité se ferme avec sa raison ; « Chasser » reste ouverte', () => {
    expect([refus({}), refus({ guet: false }), refus({ carte: false })]).toEqual([null, { motif: 'accesReserve', texte: REFUS }, { motif: 'accesReserve', texte: REFUS }]);
    expect(refus({ guet: false }, CHASSER)).toBeNull();
  });

  it('qui répond déjà d’un délit ne braconne pas, et son casier reste ; une vieille condamnation ne l’empêche pas', () => {
    const anterieur: Casier = { gravite: 'odieux', condamnations: 1 };
    expect(refus({ casier: anterieur })).toMatchObject({ motif: 'repondDUnDelit' });
    const banc = braconne({ casier: anterieur });
    expect([casier(banc), ...finie(banc)]).toEqual([anterieur, null, null]);
    expect(refus({ casier: { condamnations: 1 } })).toBeNull();
  });

  it('le délit et l’arc se jugent sur le chasseur, pas sur un autre du groupe', () => {
    const autre = (casier?: Casier) => interlude({ casier, second: true });
    const anterieur: Casier = { gravite: 'odieux' };
    const verdict = (banc: Banc, id: string, qui: string) => refusDuChoix(banc.getState(), 'interlude', 'activite', id, qui);
    expect([verdict(autre(anterieur), BRACONNER, H), verdict(autre(), BRACONNER, H)]).toEqual([expect.objectContaining({ motif: 'repondDUnDelit' }), null]);
    expect([BRACONNER, CHASSER].map((id) => verdict(autre(), id, AMI))).toEqual([ARC_REQUIS, ARC_REQUIS]);
  });

  it('« Chasser » n’offre que le gibier du terrain, sans délit ni ronde', () => {
    const banc = braconne({}, CHASSER);
    expect(options(banc).map((o) => o.key)).toEqual(['petitGibier', LAPIN, 'rentrer']);
    expect(options(banc).filter((o) => o.label.includes('délit'))).toEqual([]);
    tenter(banc, LAPIN);
    expect([casier(banc), reste(banc)]).toEqual([{}, 2]);
  });
});
