/**
 * LES CONVOIS (MyEdO/game#7625) : la cargaison d'une compagnie, ce qu'elle demande de bras et de gardes, sa charge répartie
 * entre les sacs, et le négoce d'une compagnie de l'IA à la halle, par les verbes du joueur. Lieux, compagnies et cargaisons
 * de fixture.
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
import { toBrass } from '../engine/money';
import type { ItemInstance } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { totalDesBourses } from './bourseFlow';
import { jouerPourLIA } from './piloteDeCascade';
import { landBulkCarriers, vueDuMarche } from './carriers';
import { avecLaPosition, effectifDeLaCompagnie, porteurDeLaCompagnie } from './compagnies';
import { possessionCapacity } from '../engine/possession';
import {
  ballotsDe,
  besoinsDeLaCargaison,
  besoinsDuConvoi,
  cargaisonDe,
  donsDeLaCargaison,
  livraisonDe,
  livraisonsDe,
  lotsDe,
  placeDansLesSacs,
} from './convoi';
import { engage } from './creation/engagement.testkit';
import type { IdDeCompagnie } from './designations';
import { prendreLaCargaison } from './embuscade';
import { devisDAchatDeCargaison } from './marcheTerrestre/achat';
import { ecrireActeur } from './monde/combatants';
import { type Scene } from './monde/scene';
import { lieuxDuNegoce, negocier } from './negoceDesCompagnies';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { effectifNominal } from './shipCrew';
import type { MapRoute, WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const HALLE = lieuDeTest('halle');
const FLORISSANT = lieuDeTest('florissant');
const PAUVRE = lieuDeTest('pauvre');
const LIEUX = [HALLE, FLORISSANT, PAUVRE];
const BALLOT = 'marchandises';

/** Trois halles : l'une vend du métal, l'autre est florissante, la troisième pauvre. */
const carte = {
  id: 'carte', label: 'Carte', routes: [],
  places: [
    { id: HALLE, label: 'Halle', pos: { x: 0, y: 0 }, scene: { id: 'scene-halle' }, taille: 4, richesse: 3, market: { produits: ['metal'] } },
    { id: FLORISSANT, label: 'Florissant', pos: { x: 9, y: 0 }, scene: { id: 'scene-florissant' }, taille: 4, richesse: 5, market: { produits: ['subsistance'] } },
    { id: PAUVRE, label: 'Pauvre', pos: { x: 0, y: 9 }, scene: { id: 'scene-pauvre' }, taille: 1, richesse: 1, market: { produits: ['subsistance'] } },
  ],
} as unknown as WorldMap;

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 6, 6);
  return { ...s, id, label: id, entities: [...s.entities, { id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } }] };
}

let banc: Banc;
const g = () => banc.getState();

/** Le groupe au Pauvre ; la compagnie des marchands `m1`, `m2` à la Halle, à `or` couronnes, un chariot lourd à `m1`. */
function ouvrir(or = 100, catalogue = catalogueDuProcessus()): IdDeCompagnie {
  banc = ouvrirLeBanc({ catalogue });
  g().chargerLeProjet({ scenes: LIEUX.map((l) => scene(`scene-${l === HALLE ? 'halle' : l === FLORISSANT ? 'florissant' : 'pauvre'}`)), entryId: 'scene-pauvre', worldMap: carte, projet: null });
  g().recruterLeHeros(engage('a1'));
  g().creerLaCompagnie('Marchands');
  const { id } = garanti(g().compagnies[g().compagnies.length - 1], 'Marchands', 'compagnie');
  for (const m of ['m1', 'm2']) g().recruterLeHeros(engage(m), id);
  for (const [m, gold] of [['m1', or], ['m2', 0]] as const) banc.setState((s) => ecrireActeur(s, m, (h) => withBourseMoney(h, { gold, silver: 0, brass: 0 }, idsDeTest)));
  banc.setState({ possessions: [{ uid: 'chariot', ownerId: 'm1', nature: 'vehicule', vehicleId: 'chariot-lourd', location: { kind: 'avec-son-proprietaire' }, items: [] }] });
  placer(id, HALLE);
  return id;
}
const placer = (id: IdDeCompagnie, lieu: string) => banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest(lieu) }, id));
const membres = (id: IdDeCompagnie) => effectifDeLaCompagnie(g(), id);
const bourse = (id: IdDeCompagnie) => toBrass(totalDesBourses(membres(id)));
const ballots = (n: number): ItemInstance[] =>
  Array.from({ length: n }, (_, i) => ({ ...garanti(itemFromTrappingById(BALLOT, idsDeTest), BALLOT, 'ballot'), uid: `b${i}`, valeurDeMarche: { gold: 0, silver: 0, brass: 240 } }));
const charger = (heroId: string, ...items: ItemInstance[]) => banc.setState((s) => ecrireActeur(s, heroId, (h) => ({ ...h, items: [...(h.items ?? []), ...items] })));
const when = { kind: 'all', of: [{ kind: 'hasItem', objet: { id: BALLOT }, count: 20 }, { kind: 'position', lieu: { lieu: { id: FLORISSANT } } }] } as never;
/** Pose à la compagnie `id` la livraison des ballots au Florissant. */
const livrer = (id: IdDeCompagnie) => banc.setState((s) => ({ objectives: [...s.objectives, { id: 'livraison', titre: 'Livrer.', texte: 'Livrer.', when, porteur: porteurDeLaCompagnie(s, id) } as never] }));

describe('la cargaison d’une compagnie', () => {
  it('une livraison détient des objets à un lieu ; toute autre Condition n’en est pas une', () => {
    expect(livraisonDe(when)).toEqual({ objet: BALLOT, nombre: 20, vers: FLORISSANT });
    expect(livraisonDe({ kind: 'position', lieu: { lieu: { id: FLORISSANT } } } as never)).toBeUndefined();
    expect(livraisonDe(undefined)).toBeUndefined();
  });

  it('sans rien à livrer ni lot, aucune ; les lots d’un chariot valent leur prix de base (MSRC 40 l.140)', () => {
    const id = ouvrir();
    expect(cargaisonDe(g(), id)).toBeNull();
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, cargo: [{ uid: 'l', cargoId: 'metal', enc: 20, basePriceGold: 0.8 }] })) }));
    expect(cargaisonDe(g(), id)).toEqual({ enc: 20, valeur: 20 * 0.8 * 240, vers: [], excedent: 0, porteurs: 0, vehicules: 1, equipage: 0 });
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, vehicleId: 'charrette-a-bras' })) }));
    expect(cargaisonDe(g(), id), 'une charrette à bras se pousse, sans conducteur (EDOC 044 l.32)').toMatchObject({ enc: 20, excedent: 0, vehicules: 0 });
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, vehicleId: 'petite-litiere', cargo: [{ uid: 'l', cargoId: 'metal', enc: 100, basePriceGold: 0.8 }] })) }));
    const place = placeDansLesSacs(g(), id);
    const poids = 100 + garanti(entreeDe('vehicles', 'petite-litiere', g().catalogue)?.enc, 'petite-litiere', 'Encombrement');
    expect(cargaisonDe(g(), id), 'une litière pèse tout son poids à ses porteurs (EDOC 044 l.68)').toMatchObject({ excedent: poids - place, porteurs: 0, vehicules: 0 });
  });

  it('en cale, elle ne part qu’à flot, et demande les mains que son équipage n’a pas (MDG 54 l.21)', () => {
    ouvrir();
    const { compagnieDuGroupe: id, catalogue } = g();
    const coque = { uid: 'barge', vehicleId: 'barge-fluviale', jauges: {}, crew: [], cargo: [{ uid: 'l', cargoId: 'metal', enc: 20, basePriceGold: 0.8 }] };
    banc.setState({ vessel: coque });
    expect(cargaisonDe(g(), id)).toBeNull();
    const mains = effectifNominal(coque, catalogue);
    expect(mains).toBeGreaterThan(0);
    expect(cargaisonDe(g(), id, true)).toMatchObject({ enc: 20, vehicules: 0, equipage: mains });
    expect(besoinsDuConvoi(g(), id, true).find(({ def }) => def.convoi!.mesure === 'equipage')).toMatchObject({ requis: mains });
  });

  it('à flot, la cale à quai prend ce que les sacs laissent, et tout l’équipage escorte (MDG 54 l.21-37)', () => {
    const id = ouvrir(0);
    livrer(id);
    charger('m2', ...ballots(20));
    for (const m of ['m1', 'm2']) banc.setState((s) => ecrireActeur(s, m, (h) => ({ ...h, skills: [] })));
    const dEscorte = (aFlot: boolean) => garanti(besoinsDuConvoi(g(), id, aFlot).find(({ def }) => def.convoi!.mesure === 'valeur'), 'valeur', 'poste de convoi');
    const excedent = cargaisonDe(g(), id)!.excedent;
    expect(excedent).toBeGreaterThan(0);
    expect(cargaisonDe(g(), id, true)!.excedent, 'sans navire').toBe(excedent);
    banc.setState({ possessions: [{ uid: 'nef', ownerId: 'm1', nature: 'navire', vehicleId: 'cogue', jauges: {}, location: { kind: 'au-lieu', ref: { lieu: HALLE } }, items: [] }] });
    expect([cargaisonDe(g(), id)!.excedent, cargaisonDe(g(), id, true)!.excedent]).toEqual([excedent, 0]);
    const presquePleine = (uid: string) => ({ uid, ownerId: 'm1', nature: 'navire', vehicleId: 'cogue', jauges: {}, location: { kind: 'au-lieu', ref: { lieu: HALLE } }, items: [], cargo: [{ uid: `lot-${uid}`, cargoId: 'metal', enc: contenance - 1, basePriceGold: 0.8 }] });
    const contenance = garanti(possessionCapacity({ ...garanti(g().possessions[0], 'nef', 'navire') }, g().catalogue), 'nef', 'contenance');
    banc.setState({ possessions: ['nef', 'jumelle'].map(presquePleine) as never });
    expect(cargaisonDe(g(), id, true)!.excedent, 'elle ne part que sur l’une des deux').toBe(excedent - 1);
    banc.setState({ possessions: [{ ...presquePleine('nef'), cargo: [] }] as never });
    expect([false, true].map((aFlot) => dEscorte(aFlot).qui.length)).toEqual([0, membres(id).length]);
  });

  it('un porteur pour dix points de trop, un conducteur par véhicule, un garde pour une part de valeur, deux pour quatre, trois pour neuf (LDB 75 l.17-23)', () => {
    const cat = g().catalogue;
    const requis = (excedent: number, valeur: number, vehicules = 0, porteurs = 0) => besoinsDeLaCargaison({ enc: 1, vers: [], excedent, porteurs, valeur, vehicules, equipage: 0 }, [], cat).map(({ def, requis: n }) => [def.convoi!.mesure, n]);
    const part = (mesure: string) => garanti(besoinsDeLaCargaison({ enc: 1, vers: [], excedent: 1, porteurs: 0, valeur: 1, vehicules: 1, equipage: 1 }, [], cat).find(({ def }) => def.convoi!.mesure === mesure), mesure, 'poste de convoi').def.convoi!.part;
    expect(requis(0, 0)).toEqual([]);
    expect(requis(part('excedent') + 1, 0)).toEqual([['excedent', 2]]);
    expect(requis(0, 0, 2)).toEqual([['vehicules', 2]]);
    expect(requis(0, 0, 0, 2)).toEqual([['excedent', 2]]);
    expect([1, 4, 9].map((k) => requis(0, k * part('valeur')))).toEqual([[['valeur', 1]], [['valeur', 2]], [['valeur', 3]]]);
  });

  it('la livraison prise par le joueur, sans porteur, charge la compagnie du groupe', () => {
    ouvrir();
    const { compagnieDuGroupe } = g();
    livrer(compagnieDuGroupe);
    charger('a1', ...ballots(2));
    expect(cargaisonDe(g(), compagnieDuGroupe)).toMatchObject({ enc: 2, vers: [FLORISSANT] });
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, items: h.items?.map((i) => (i.trappingId === BALLOT ? { ...i, inside: 'sac' } : i)) })));
    expect(cargaisonDe(g(), compagnieDuGroupe), 'rangée dans un sac, elle pèse autant').toMatchObject({ enc: 2 });
  });

  it('la livraison ne compte que ce qu’elle demande, l’objet qu’on porte équipé en dernier', () => {
    const id = ouvrir();
    livrer(id);
    charger('m1', { ...ballots(1)[0], uid: 'en-main', equipped: true });
    charger('m2', ...ballots(20));
    const portes = () => ballotsDe(membres(id), livraisonsDe(g(), id)).map(({ objet }) => objet.uid);
    expect(portes()).toEqual(ballots(20).map(({ uid }) => uid));
    banc.setState((s) => ecrireActeur(s, 'm2', (h) => ({ ...h, items: h.items?.filter((i) => i.uid !== 'b0') })));
    expect(portes()).toContain('en-main');
  });

  it('les ballots d’un membre trop chargé passent à qui garde de la place', () => {
    const id = ouvrir();
    livrer(id);
    const [m1] = membres(id);
    const libre = maxEncumbrance(m1, g().catalogue) - totalEncumbrance(m1, g().catalogue);
    charger('m1', ...ballots(libre + 2));
    expect(donsDeLaCargaison(g(), id)).toEqual(['b0', 'b1'].map((uid) => ({ uid, vers: 'm2' })));
    expect(cargaisonDe(g(), id)).toMatchObject({ enc: libre + 2, vers: [FLORISSANT], excedent: 0 });
  });
});

describe('la cargaison prise par une bande', () => {
  it('victorieuse, elle emporte les ballots à livrer et le chariot chargé, rien d’autre', () => {
    const id = ouvrir();
    livrer(id);
    charger('m1', ...ballots(3));
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, cargo: [{ uid: 'l', cargoId: 'metal', enc: 20, basePriceGold: 0.8 }] })) }));
    g().creerLaCompagnie('Bande');
    const bande = garanti(g().compagnies[g().compagnies.length - 1], 'Bande', 'compagnie').id;
    g().recruterLeHeros(engage('v1'), bande);
    const avant = bourse(id);
    prendreLaCargaison(g, (e) => banc.setState(e), bande, id);
    expect([cargaisonDe(g(), id), bourse(id)]).toEqual([null, avant]);
    expect(membres(bande)[0].items?.filter((i) => i.trappingId === BALLOT)).toHaveLength(3);
    expect(lotsDe(g(), bande, g().catalogue).map((l) => l.enc)).toEqual([20]);
  });
});

describe('le négoce d’une compagnie de l’IA', () => {
  const par = (cout: number, ...routes: unknown[]) => () => ({ cout, routes: routes as MapRoute[] });
  const gratuit = par(0);

  it('elle achète où le lieu produit ce qu’elle revend plus cher ailleurs, sa route payée ; hors de sa bourse ou de profit, nulle part', () => {
    const id = ouvrir();
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, gratuit)).toEqual([HALLE]);
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, par(1_000_000)), 'la route mange le profit').toEqual([]);
    const pauvres = ouvrir(1);
    expect(lieuxDuNegoce(g(), pauvres, HALLE, LIEUX, gratuit), 'sans de quoi payer le lot minimal').toEqual([]);
  });

  it('son navire à quai est une cale : il se charge comme un chariot, et ne mène ses lots que par l’eau (MSRC 40 l.124-156 ; MDG 54 l.21-37)', () => {
    const id = ouvrir();
    const mer = { id: 'mer', voie: { id: 'maritime' }, modes: ['mer'] }, piste = { id: 'piste', modes: ['pied'] };
    const aQuai = (lieu: string) => banc.setState({ possessions: [{ uid: 'nef', ownerId: 'm1', nature: 'navire', vehicleId: 'cogue', jauges: {}, location: { kind: 'au-lieu', ref: { lieu: lieuDeTest(lieu) } }, items: [] }] });
    aQuai(PAUVRE);
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, gratuit), 'à quai ailleurs, il ne porte rien').toEqual([]);
    aQuai(HALLE);
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, par(0, mer, piste)), 'un bout de piste l’arrête').toEqual([]);
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, par(0, mer))).toEqual([HALLE]);
    lesDesA(5, 1, () => negocier(g, id, LIEUX, par(0, mer)));
    expect(garanti(g().possessions[0], 'nef', 'navire').cargo).toEqual([expect.objectContaining({ cargoId: 'metal' })]);
    expect([cargaisonDe(g(), id), cargaisonDe(g(), id, true)], 'elle ne part qu’à flot').toEqual([null, expect.objectContaining({ vehicules: 0 })]);
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, par(0, mer))).toEqual([FLORISSANT]);
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, par(0, piste))).toEqual([]);
  });

  it('la bourse d’un membre à gages n’y compte pas, sous la règle : ni affaire en vue, ni achat à la halle (MyEdO/game#7875)', () => {
    const { composition } = catalogueDuProcessus();
    for (const regle of [true, false]) {
      const id = ouvrir(0, catalogueAvec({}, { ...composition, regles: { ...composition.regles, 'solde-des-hommes-de-main': regle } }));
      banc.setState((s) => ecrireActeur(s, 'm2', (h) => withBourseMoney({ ...h, gages: { payeeJusqua: 99 } }, { gold: 100, silver: 0, brass: 0 }, idsDeTest)));
      expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, gratuit)).toEqual(regle ? [] : [HALLE]);
      jouerPourLIA(g, WORLD_STEP_OWNER, (actions) => actions.ouvrirLeMarche(id));
      const [porteur] = landBulkCarriers(vueDuMarche(g()), g().catalogue);
      expect(devisDAchatDeCargaison(g(), porteur.id, g().landMarket!.offers[0].id, undefined, g().catalogue).refus?.motif).toBe(regle ? 'bourseSousPlancher' : undefined);
    }
  });

  it('chargée, elle va où ses lots rapportent le plus', () => {
    const id = ouvrir();
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, cargo: [{ uid: 'l', cargoId: 'metal', enc: 20, basePriceGold: 0.8 }] })) }));
    expect(lieuxDuNegoce(g(), id, HALLE, LIEUX, gratuit)).toEqual([FLORISSANT]);
  });

  it('à la halle, elle charge son chariot et paie ; au Florissant, elle vend tout au-dessus de son achat, sans toucher à la bourse du groupe (MSRC 40 l.124-156)', () => {
    const id = ouvrir();
    const groupe = toBrass(totalDesBourses(g().party));
    const depart = bourse(id);
    lesDesA(5, 1, () => negocier(g, id, LIEUX, gratuit));
    const lots = lotsDe(g(), id, g().catalogue);
    expect(lots, 'un lot chargé').toEqual([expect.objectContaining({ cargoId: 'metal' })]);
    expect([g().landMarket, g().pendingCascade], 'la halle fermée').toEqual([null, null]);
    const paye = depart - bourse(id);
    expect(paye).toBeGreaterThan(0);
    placer(id, FLORISSANT);
    lesDesA(5, 1, () => negocier(g, id, LIEUX, gratuit));
    expect(lotsDe(g(), id, g().catalogue)).toEqual([]);
    expect(bourse(id)).toBeGreaterThan(depart);
    expect(toBrass(totalDesBourses(g().party))).toBe(groupe);
  });
});
