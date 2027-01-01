/**
 * L'ADHÉSION D'UN HÉROS À UN ÉTABLISSEMENT (`EtatDeLEtablissement.membres`, MyEdO/game#5361) : le rejoindre dans sa ville, d'un seul
 * à la fois ; son quota, une pièce de son Échelon par niveau et par mois commencé, payé à la clôture de l'interlude ou resté
 * dû, puis effacé par son travail ; et le receleur qui écoule ses objets à la moitié de leur valeur, dans la limite du mois.
 * Sorte, Activités, carrières, objets, carte et héros DÉCLARÉS par la suite. DSLF 061 l.5-13 ; DSLF 066 l.19-21, l.31-35 ;
 * MCLB 45 l.80-88
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaPosition, compagnieParId, ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { interludeEnVue } from './interludeEnVue';
import { reglageDuChoixDeFenetre, refusDuChoix } from './choixDeFenetre';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { devisDeVente } from './merchantFlow';
import { type MerchantState } from './etalDuMarchand';
import { placeServiceMerchantId, type PlaceService } from './worldMap';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass, type StatusTier } from '../engine/money';
import { fromDate, rangDuMois } from '../engine/clock';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { findTrappingById } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';

const BANDE = 'bande-de-fixture';
const [FONDER, REJOINDRE, TRAVAILLER] = ['fonder-de-fixture', 'rejoindre-de-fixture', 'travailler-de-fixture'];
const [HEROS, AUTRE] = ['heros', 'autre'];
const [TAUDIS, PORT, CAMPAGNE] = [lieuDeTest('taudis'), lieuDeTest('port-de-la-ville'), lieuDeTest('campagne')];
const [LEURS, RIVALE, LOIN] = [etablissementDeTest('bande'), etablissementDeTest('rivale'), etablissementDeTest('bande')];
const [NOEUD, NOEUD_RIVAL, NOEUD_LOIN] = [{ lieu: TAUDIS, etablissement: LEURS }, { lieu: PORT, etablissement: RIVALE }, { lieu: CAMPAGNE, etablissement: LOIN }];
const VILLE = 'ville-de-test';
const FACTION = { faction: { id: 'faction-de-fixture' } };
/** La valeur que le receleur écoule par mois, au niveau 1 puis au niveau 2, en sous de cuivre. */
const RECELS = [1000, 2000];
const PIECES: Record<StatusTier, number> = { bronze: 1, argent: 12, or: 240 };
const source = { book: 'deft-steps-light-fingers', page: 63 };
const RIEN = { kind: 'sequence', etapes: [] };
const sorte = { id: BANDE };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: liste } });
const adhesion = (a: 'aRejoindre' | 'enDette') => ({ kind: 'etablissements', sortes: [BANDE], min: 1, adhesion: a });
const activite = (id: string, flow: object, when?: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source, temps: { activites: 1 }, flow, ...(when ? { when, refus: { texte: `Refus ${id}` } } : {}) });
/** Le refus que l'Activité `id` déclare. */
const refusAuthore = (id: string) => ({ motif: 'accesReserve', texte: `Refus ${id}` });
const objet = (id: string, brass: number) => ({ ...findTrappingById('dague'), id, label: id, price: { gold: 0, silver: 0, brass } });
const carriere = (tier: StatusTier) => `carriere-${tier}`;
const TIERS: StatusTier[] = ['bronze', 'argent', 'or'];
const CATALOGUE = catalogueAvec({
  'lieux-services.json': [{ id: BANDE, type: 'lieux-services', label: 'Bande de fixture', icon: 'objet/dague', source, bienDeHeros: true, quotaParNiveau: 1,
    niveaux: RECELS.map((recel) => ({ price: { montant: { brass: 100 }, payeur: 'heros' }, recel, source })) } as never],
  'activities.json': [
    activite(FONDER, { kind: 'effet', effet: { type: 'batir', sortes: [BANDE] } }),
    activite(REJOINDRE, { kind: 'test', test: { skill: { id: 'ragot' }, difficulty: 'facile' }, reussite: ops({ op: 'adherer', sorte }), echec: RIEN }, adhesion('aRejoindre')),
    activite(TRAVAILLER, ops({ op: 'quotaAcquitte', sorte }), adhesion('enDette')),
  ] as never,
  'factions.json': [{ id: 'faction-de-fixture', type: 'factions', label: 'Faction de fixture', source }] as never,
  'trappings.json': [objet('objet-a', 600), objet('objet-b', 500), objet('objet-c', 400)] as never,
  'careers.json': TIERS.map((tier) => ({ id: carriere(tier), type: 'careers', label: tier, desc: 'Fixture.', source: { book: 'livre-de-base', page: 1 }, class: { id: 'citadins' } })) as never,
  'careerLevels.json': TIERS.map((tier) => ({ id: `${carriere(tier)}-1`, type: 'careerLevels', label: tier, source: { book: 'livre-de-base', page: 1 }, carriere: { id: carriere(tier) }, niveau: 1, skills: [], talents: [], characteristics: [], statut: { tier, standing: 3 }, trappings: [] })) as never,
}, { coeur: '4e', regles: { 'argent-a-gaspiller': true } }); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const SORTE = idDeFixtureSousCatalogue('serviceDeLieu', BANDE, undefined, CATALOGUE);

/** Le premier jour du mois `mois` (0-based) de l'année 2512. */
const jour = (mois: string, day = 1): number => fromDate({ annee: 2512, mois, jour: day, heure: 8, minute: 0 }, CATALOGUE);
const MARS = jour('pflugzeit');
const ICI_MARS = rangDuMois(MARS, CATALOGUE);

interface Pose { membres?: PlaceService['membres']; recels?: PlaceService['recels']; niveau?: number; tenant?: object }
interface Montage { bande?: Pose; rivale?: Pose; ailleurs?: Pose; ici?: typeof TAUDIS; brass?: number; tier?: StatusTier; mort?: true; now?: number; interlude?: boolean; objets?: string[] }

/** Le héros et un compagnon au lieu `ici`, au jour `now` ; une bande dans les taudis, tenue par une faction, une rivale au port
 *  de la même ville et une autre à la campagne quand le montage les pose ; un interlude ouvert, ses Événements tirés sans
 *  effet. */
function monter({ bande = {}, rivale, ailleurs, ici = TAUDIS, brass = 30000, tier = 'bronze', mort, now = MARS, interlude = true, objets = [] }: Montage = {}): Banc {
  const items = objets.map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, CATALOGUE)!);
  const heros = withBourseMoney(combattantDeTest({ id: HEROS, label: HEROS, camp: 'groupe', career: carriere(tier), careerLevel: 1, items, ...(mort ? { dead: true } : {}) }), fromBrass(brass), idsDeTest);
  const autre = withBourseMoney(combattantDeTest({ id: AUTRE, label: AUTRE, camp: 'groupe' }), fromBrass(30000), idsDeTest);
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 3, desFixes: true, etat: { party: [heros, autre], gameTime: now } });
  const pose = (id: typeof LEURS, p: Pose | undefined) => (p ? { services: [{ id, kind: { id: BANDE }, niveau: p.niveau ?? 2, ...(p.membres ? { membres: p.membres } : {}), ...(p.recels ? { recels: p.recels } : {}) }] } : {});
  const lieu = (id: typeof TAUDIS, region?: string) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, ...(region ? { region: { id: region } } : {}) });
  const tenants = [[NOEUD, bande], [NOEUD_RIVAL, rivale], [NOEUD_LOIN, ailleurs]] as const;
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [{ id: VILLE, label: 'Ville', plan: { pos: { x: 0, y: 0 } } }],
      places: [{ ...lieu(TAUDIS, VILLE), ...pose(LEURS, bande) }, { ...lieu(PORT, VILLE), ...pose(RIVALE, rivale) }, { ...lieu(CAMPAGNE), ...pose(LOIN, ailleurs) }] } as never,
    tenants: Object.fromEntries(tenants.flatMap(([ref, p]) => (p ? [[cleDuNoeud(ref), p.tenant ?? FACTION]] : []))) as never,
    ...avecLaPosition(s, { lieu: ici }),
    ...(interlude ? { screen: 'interlude' as const } : {}),
  }));
  if (interlude) {
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
  }
  return banc;
}
/** Les membres de chaque établissement de la carte, par clé de nœud : le héros et le mois de son quota, compté de mars. */
const membres = (banc: Banc) => Object.fromEntries(banc.getState().worldMap!.places.flatMap((p) => (p.services ?? []).flatMap((sv) =>
  (sv.membres ? [[cleDuNoeud({ lieu: p.id, etablissement: sv.id }), sv.membres.map((m) => [m.id, m.quota - ICI_MARS])]] : []))));
const membre = (retard: number) => [{ id: HEROS, quota: ICI_MARS - retard }];
const refus = (banc: Banc, activiteId: string) => refusDuChoix(banc.getState(), 'interlude', 'activite', activiteId, HEROS);
/** Le héros prend l'Activité *Rejoindre*, son Test réussi ou raté, vers l'établissement de clé `vers`. */
function rejoindre(banc: Banc, reussi = true, vers?: string): void {
  pratiquer(banc.getState, HEROS, REJOINDRE, vers === undefined ? {} : { etablissement: vers });
  if (!banc.getState().pendingCascade) return;
  confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
  draineCascade(banc.getState);
}
const devis = (banc: Banc) => devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! });
const quotas = (banc: Banc) => devis(banc).quotas.map((q) => [q.heroId, q.montant, q.paye]);

beforeEach(() => resetSceneRegistry());

describe('rejoindre', () => {
  it('réussi : le héros est membre, le mois en cours n’est pas dû ; raté : non', () => {
    const [admis, rate] = [monter(), monter()];
    rejoindre(admis);
    rejoindre(rate, false);
    expect([membres(admis), quotas(admis), membres(rate)]).toEqual([{ [cleDuNoeud(NOEUD)]: [[HEROS, 0]] }, [], {}]);
  });

  it('plusieurs en ville, ceux d’ailleurs exclus : l’établissement se choisit, sinon rien', () => {
    const deux = () => monter({ rivale: {}, ailleurs: {} });
    const [muet, choisi] = [deux(), deux()];
    rejoindre(muet);
    rejoindre(choisi, true, cleDuNoeud(NOEUD_RIVAL));
    choisi.actions.fenetreChoisir('interlude', 'activite', REJOINDRE, HEROS);
    expect([membres(muet), membres(choisi)]).toEqual([{}, { [cleDuNoeud(NOEUD_RIVAL)]: [[HEROS, 0]] }]);
    expect(reglageDuChoixDeFenetre(choisi.getState(), 'interlude', 'etablissement', HEROS).valeurs?.map((v) => v.valeur), 'le sien ne s’offre plus').toEqual([cleDuNoeud(NOEUD)]);
  });

  it('un seul à la fois : en rejoindre un quitte l’autre, fût-il dans une autre ville, et sa dette', () => {
    const banc = monter({ ailleurs: { membres: membre(3) } });
    rejoindre(banc);
    expect(membres(banc)).toEqual({ [cleDuNoeud(NOEUD)]: [[HEROS, 0]] });
  });

  it('refusé à qui est déjà membre du seul de la ville, à qui en tient un où que ce soit, et hors de toute ville qui en a un', () => {
    const tenus = [monter({ bande: { membres: membre(0) } }), monter({ ailleurs: { tenant: { heros: { id: HEROS } } } }), monter({ ici: CAMPAGNE })];
    expect(tenus.map((b) => refus(b, REJOINDRE))).toEqual(tenus.map(() => refusAuthore(REJOINDRE)));
  });

  it('celui que tient un compagnon se rejoint comme un autre', () => {
    const banc = monter({ bande: { tenant: { heros: { id: AUTRE } } } });
    rejoindre(banc);
    expect(membres(banc)).toEqual({ [cleDuNoeud(NOEUD)]: [[HEROS, 0]] });
  });

  it('fonder le sien quitte celui dont on était membre', () => {
    const banc = monter({ ailleurs: { membres: membre(1) }, bande: {} });
    pratiquer(banc.getState, HEROS, FONDER, { batiment: SORTE });
    expect(membres(banc)).toEqual({});
  });
});

describe('le quota', () => {
  it.each(TIERS)('une pièce de l’Échelon %s par niveau et par mois commencé', (tier) => {
    expect([1, 2].map((niveau) => quotas(monter({ bande: { niveau, membres: membre(3) }, tier })))).toEqual([[[HEROS, 3 * PIECES[tier], true]], [[HEROS, 6 * PIECES[tier], true]]]);
  });

  it('payé à la clôture, avant ce qui se gaspille ; le récapitulatif l’annonce', () => {
    const banc = monter({ bande: { membres: membre(1) }, brass: 100 });
    const perdu = devis(banc).gaspillages.find((g) => g.heroId === HEROS);
    expect([interludeEnVue(banc.getState())?.quotas.map((q) => [toBrass(q.montant), q.paye]), perdu?.brass]).toEqual([[[2, true]], 98]);
    clore(banc);
    expect(membres(banc)).toEqual({ [cleDuNoeud(NOEUD)]: [[HEROS, 0]] });
  });

  it('une bourse trop courte ne paie rien : tout reste dû, et s’accumule', () => {
    const banc = monter({ bande: { membres: membre(2) }, brass: 3 });
    expect(quotas(banc)).toEqual([[HEROS, 4, false]]);
    clore(banc);
    expect(membres(banc)).toEqual({ [cleDuNoeud(NOEUD)]: [[HEROS, -2]] });
  });

  it('travailler pour l’établissement efface toute la dette, dans sa ville ; sans dette, l’Activité est refusée', () => {
    const [endette, quitte, loin] = [monter({ bande: { membres: membre(5) }, brass: 0 }), monter({ bande: { membres: membre(0) } }), monter({ bande: { membres: membre(5) }, ici: CAMPAGNE })];
    pratiquer(endette.getState, HEROS, TRAVAILLER);
    draineCascade(endette.getState);
    expect([membres(endette), quotas(endette), refus(quitte, TRAVAILLER), refus(loin, TRAVAILLER)])
      .toEqual([{ [cleDuNoeud(NOEUD)]: [[HEROS, 0]] }, [], refusAuthore(TRAVAILLER), refusAuthore(TRAVAILLER)]);
  });

  it('un mort ne doit rien ; en réserve, son dû attend son retour', () => {
    const absent = monter({ bande: { membres: membre(2) } });
    absent.setState((s) => ({ party: s.party.filter((h) => h.id !== HEROS) }));
    expect([quotas(monter({ bande: { membres: membre(2) }, mort: true })), quotas(absent), membres(absent)]).toEqual([[], [], { [cleDuNoeud(NOEUD)]: [[HEROS, -2]] }]);
  });
});

describe('le receleur', () => {
  /** Le marchand de la ville ouvert au héros, sous le Marchandage de vente `bargainSell`, ses objets au panier de vente. */
  function vendre(m: Montage, etal: Partial<MerchantState> = {}): Banc {
    const banc = monter({ interlude: false, bande: { niveau: 1, membres: membre(0) }, objets: ['objet-a'], ...m });
    const objets = (banc.getState().party.find((h) => h.id === HEROS)!.items ?? []).filter((i) => i.trappingId?.startsWith('objet-'));
    banc.setState({ merchant: { entityId: 'm', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', resaleRate: 0.5, stock: [], cart: [], bargainLocked: false,
      sellCart: objets.map((i) => ({ uid: i.uid, heroId: HEROS })), ...etal } });
    return banc;
  }
  /** Ce que rend chaque objet du panier, en centièmes de sa valeur. */
  const parts = (banc: Banc) => {
    const s = banc.getState();
    return devisDeVente(s.merchant!, s, trappingDuCatalogue(CATALOGUE), CATALOGUE).lignes.map((l) => Math.round((100 * toBrass(l.gain)) / toBrass(l.it.trappingId === 'objet-a' ? fromBrass(600) : l.it.trappingId === 'objet-b' ? fromBrass(500) : fromBrass(400))));
  };

  it('rend la moitié de la valeur à un membre comme à celui qui le tient, le quart à tout autre', () => {
    const tenu = { niveau: 1, tenant: { heros: { id: HEROS } } };
    expect([vendre({}), vendre({ bande: tenu }), vendre({ bande: { niveau: 1 } })].map(parts)).toEqual([[50], [50], [25]]);
  });

  it('un receleur qu’un Sort indique rend la moitié, quoi qu’il ait déjà écoulé ce mois-ci (DSLF 018 l.25)', () => {
    const banc = vendre({ objets: ['objet-a', 'objet-b', 'objet-c'], bande: { niveau: 1 } });
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === HEROS ? { ...h, activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'clock', until: s.gameTime + 60 }, effectId: 'receleur-indique' }] } : h)) }));
    expect(parts(banc)).toEqual([50, 50, 50]);
    banc.actions.fenetreChoisir('marchand', 'vendre', true);
    expect(banc.getState().worldMap!.places[0].services![0].recels).toBeUndefined();
  });

  it('un objet qui dépasse le reste du mois ne passe pas, les suivants si', () => {
    const objets = ['objet-a', 'objet-b', 'objet-c'];
    expect([parts(vendre({ objets })), parts(vendre({ objets, bande: { niveau: 2, membres: membre(0) } }))]).toEqual([[50, 25, 50], [50, 50, 50]]);
  });

  it('la vente compte au mois ; le mois suivant repart de zéro', () => {
    const banc = vendre({});
    banc.actions.fenetreChoisir('marchand', 'vendre', true);
    const { recels } = banc.getState().worldMap!.places[0].services![0];
    expect([recels, toBrass(bourseOf(banc.getState().party[0]))]).toEqual([[{ id: HEROS, mois: ICI_MARS, brass: 600 }], 30300]);
    const [ensuite, apres] = [MARS, jour('sigmarzeit')].map((now) => parts(vendre({ now, bande: { niveau: 1, membres: [{ id: HEROS, quota: rangDuMois(now, CATALOGUE) }], recels } })));
    expect([ensuite, apres]).toEqual([[25], [50]]);
  });

  it('ne sert ni l’endetté, ni une autre ville ; un quartier de la même ville, si', () => {
    expect([vendre({ bande: { niveau: 1, membres: membre(1) } }), vendre({ ici: CAMPAGNE }), vendre({ ici: PORT })].map(parts)).toEqual([[25], [25], [50]]);
  });

  it('un Marchandage de vente gagné rend autant et n’entame pas le mois', () => {
    const banc = vendre({}, { bargainSell: { won: true, drNet: 2, negotiator: false } });
    expect(parts(banc)).toEqual([50]);
    banc.actions.fenetreChoisir('marchand', 'vendre', true);
    expect(banc.getState().worldMap!.places[0].services![0].recels).toBeUndefined();
  });

  it('ne sert pas à l’étal d’une autre compagnie', () => {
    const banc = vendre({ rivale: {} }, { entityId: placeServiceMerchantId(NOEUD_RIVAL) });
    banc.setState((s) => ({
      compagnies: [...s.compagnies, { ...compagnieParId(s, s.compagnieDuGroupe)!, id: 'c2', label: 'C2', reserve: [] }],
      tenants: { ...s.tenants, [cleDuNoeud(NOEUD_RIVAL)]: { compagnie: { id: 'c2' } } },
    }));
    expect(parts(banc)).toEqual([25]);
  });
});

describe('la sauvegarde', () => {
  type Service = { kind: { id: string }; membres?: object[]; recels?: object[] };
  const relue = (change: (bande: Service) => void) => {
    const banc = monter({ bande: { membres: membre(1), recels: [{ id: HEROS, mois: ICI_MARS, brass: 600 }] } });
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { worldMap: { places: { services: Service[] }[] } } };
    change(save.data.worldMap.places[0].services[0]);
    return lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
  };
  it('garde les membres et les recels', () => {
    const garde: unknown[] = [];
    expect(relue((b) => garde.push(b.membres, b.recels))).toEqual(expect.any(Object));
    expect(garde).toEqual([membre(1), [{ id: HEROS, mois: ICI_MARS, brass: 600 }]]);
  });
  it.each<[string, (bande: Service) => void]>([
    ['un quota qui n’est pas un mois', (b) => { b.membres = [{ id: HEROS, quota: 0.5 }]; }],
    ['un héros deux fois membre', (b) => { b.membres = [...membre(1), ...membre(2)]; }],
    ['un recel nul', (b) => { b.recels = [{ id: HEROS, mois: ICI_MARS, brass: 0 }]; }],
    ['des membres sur une sorte sans quota', (b) => { b.kind = { id: 'marche' }; delete b.recels; }],
  ])('refuse %s', (_, change) => {
    expect(relue(change)).toBe('sceneInvalide');
  });
});
