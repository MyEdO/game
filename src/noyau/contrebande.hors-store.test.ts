/**
 * LA CONTREBANDE À LA HALLE (#7473) : chercher sous le manteau, acheter au coût de son statut, vendre ailleurs à l'acheteur de
 * rencontre ou à l'acheteur connu, et les attentes de toute cargaison. Salzenmund 71 ; MSRC 40 l.138, l.140
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { acheterAuMarche, auPortDeTest, deDuMarchandeur, etapeCourante, NAVIRE_DE_TEST, trancher } from './cargaison.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { seedBattleRng } from './battleRng';
import { createHero, skillCharacteristicById } from '../engine/character';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { CargoLot } from '../engine/cargo';
import type { RumeurDePrix } from '../engine/landCargo';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { toBrass, PA_PER_CO } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { persistCarriersCargo, partyCarriers } from './carriers';
import { avecLaPosition } from './compagnies';
import type { MapPlace, WorldMap } from './worldMap';
import { marcheEnVue } from './marcheEnVue';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { emptyScene } from './monde/sceneNeuve';

const CONVOI = 'convoi-1';
const [A, B] = [lieuDeTest('A'), lieuDeTest('B')];
type Trafic = NonNullable<NonNullable<MapPlace['market']>['trafic']>;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const reprendre = () => banc.reprendreLesEnAttente();

function marchand(): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Artur', seed: 11, id: 't-artur' });
  const skills = ['ragot', 'marchandage', 'charme'].map((id) => ({ id, characteristic: skillCharacteristicById(id), advances: 40 }));
  return { ...h, talents: [], skills: [...h.skills.filter((x) => !skills.some((y) => y.id === x.id)), ...skills] as Combatant['skills'] };
}

/** Le groupe à la ville A, son convoi vide et 5000 CO ; A et B tiennent un marché, `trafic` celui de A. */
function preparer(trafic?: Trafic): void {
  seedBattleRng(7);
  const h = marchand();
  const place = (id: typeof A, x: number, scene: string, trafics?: Trafic): MapPlace =>
    ({ id, label: `Ville ${id}`, pos: { x, y: 0 }, scene: { id: scene }, taille: 4, richesse: 4, market: { produits: ['commerce-terre'], ...(trafics ? { trafic: trafics } : {}) } });
  const worldMap: WorldMap = { id: 'm', label: 'Reik', places: [place(A, 0, 'ville-a', trafic), place(B, 90, 'ville-b')], routes: [] };
  set({
    party: [h], worldMap, ...avecLaPosition(get(), { lieu: A }), gameTime: 8 * 60, landMarket: null, rumeurs: [], journal: [],
    possessions: [{ uid: CONVOI, ownerId: h.id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }],
    scene: { ...emptyScene('ville-a', 2, 2), label: 'Ville', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
  });
  verserEnBourse(get, set, h.id, { gold: 5000, silver: 0, brass: 0 });
}

/** Joue l'étape courante au d100 `d100`, `des` tombant ensuite dans l'ordre à ce que sa validation tire. */
function jouer(d100: number, ...des: number[]): void {
  const { id } = etapeCourante(get);
  get().jetLancer('cascade', id);
  get().jetImposerLeResultat('cascade', d100, id);
  imposerLesD100(...des);
  get().jetValider('cascade');
  reprendre();
  vi.restoreAllMocks();
}

/** Ouvre la halle du lieu `lieu` par son geste, son étal validé, son Ragot manqué. */
function ouvrirLaHalle(lieu: typeof A): void {
  set({ ...avecLaPosition(get(), { lieu }), landMarket: null });
  get().ouvrirLeMarche();
  get().jetValider('cascade');
  jouer(99);
}

/** Cherche sous le manteau, le Ragot réussi, l'étal du milieu tiré aux d100 `des` (chacun à la fraction de son dé). */
function chercher(...des: number[]): void {
  get().chercherLaContrebande();
  jouer(1, ...des);
  get().jetValider('cascade');
}

const offreDuMilieu = () => get().landMarket!.offers.find((o) => o.statut !== undefined);
const cale = (): CargoLot[] => partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === CONVOI)!.cargo;
const bourse = () => toBrass(partyMoneyTotal(get));
const refusDit = () => get().refus?.raison;
const vendre = (uid: string) => get().fenetreChoisir('marcheDeTerre', 'vendre', uid);
/** Présence, statut taxé courant, le métal, 80 Enc (d100 de quantité à 5). */
const DU_METAL = [10, 10, 60, 5] as const;

/** Achète toute l'offre du milieu au prix demandé ; rend le lot chargé et ce qu'il a coûté, en sous de cuivre. */
function acheterLOffre(): { lot: CargoLot; cout: number } {
  const offre = offreDuMilieu()!;
  const avant = bourse();
  expect(acheterAuMarche(get, 'marcheDeTerre', CONVOI, offre.id, offre.enc)).toBeNull();
  if (get().pendingCascade) trancher(get, 'acheter');
  reprendre();
  return { lot: cale()[0], cout: avant - bourse() };
}

describe('chercher sous le manteau, acheter, vendre ailleurs (Salzenmund 71 l.43-81)', () => {
  it('trouvée par le Ragot du groupe, payée à 50 % de la liste, vendue dans une autre ville au prix payé + 10 %', () => {
    preparer();
    ouvrirLaHalle(A);
    chercher(...DU_METAL);
    const offre = offreDuMilieu()!;
    expect(offre).toMatchObject({ id: 'taxee-courante:metal', cargoId: 'metal', statut: 'taxee-courante', nature: 'taxee-courante', enc: 80 });
    jouer(99);
    const { lot, cout } = acheterLOffre();
    expect(cout).toBe(Math.round(80 * offre.basePrice * 0.5 * PA_PER_CO));
    expect(lot).toMatchObject({ nature: 'taxee-courante', basePriceGold: offre.basePrice, passe: A, achat: { lieu: A, jour: 0, prixGold: offre.basePrice / 2 } });

    ouvrirLaHalle(B);
    const enVue = marcheEnVue(get())!.cargaison[0].lots[0];
    expect([enVue.nature, enVue.enRegle, enVue.couverture, enVue.devis?.cible, enVue.devis?.braderie, enVue.brader.refus]).toEqual(['Taxée, courante', false, { illicite: 80, licite: 0, cachee: false }, 100, null, { motif: 'cargaisonIllicite', cargaison: { id: 'metal' } }]);
    const avant = bourse();
    vendre(lot.uid);
    expect(etapeCourante(get)).toMatchObject({ kind: 'acheteurATerre', target: 100 });
    jouer(1);
    trancher(get, 'marchander');
    jouer(deDuMarchandeur(etapeCourante(get), 1));
    expect(bourse() - avant).toBe(Math.round(cout * 1.1));
    expect(cale()).toEqual([]);
  });

  it('l’acheteur d’une rumeur du milieu est trouvé sans dé, paie la liste, et sa rumeur s’éteint', () => {
    preparer();
    ouvrirLaHalle(A);
    chercher(...DU_METAL);
    jouer(1);
    expect(etapeCourante(get).kind, 'un seul autre lieu : aucun dé de lieu').toBe('rumeurRangee');
    avanceEtapeCascade(get, () => 7); // la 7e rangée : « Marchandises bloquées par la taxe »
    expect(get().rumeurs).toMatchObject([{ placeId: B, table: 'contrebande.json', rangee: 'marchandises-bloquees', sens: 'demande' }]);
    const { lot, cout } = acheterLOffre();
    ouvrirLaHalle(B);
    expect(marcheEnVue(get())!.cargaison[0].lots[0].devis?.cible).toBeNull();
    const avant = bourse();
    vendre(lot.uid);
    expect(etapeCourante(get).kind).toBe('halle-vente-conclusion');
    trancher(get, 'conclure');
    expect(bourse() - avant).toBe(cout * 2);
    expect(get().rumeurs).toEqual([]);
  });

  it.each([[1, 1], [99, -1]])('le Charme choisi avant le Marchandage, au d100 %i, vaut %i DR au groupe (l.59)', (de, dr) => {
    preparer();
    ouvrirLaHalle(A);
    chercher(...DU_METAL);
    jouer(99);
    const { lot } = acheterLOffre();
    ouvrirLaHalle(B);
    vendre(lot.uid);
    jouer(1);
    trancher(get, 'charmer');
    expect(etapeCourante(get)).toMatchObject({ kind: 'contrebande-charme', difficulty: 'intermediaire' });
    expect(etapeCourante(get).meta?.opposed).toBeUndefined();
    jouer(de);
    expect(etapeCourante(get)).toMatchObject({ kind: 'halle-vente-marchandage', meta: { opposed: { bonusSL: dr } } });
  });

  it('un Marchandage de vente perdu baisse l’offre de 20 % (l.59), sans palier stupéfiant', () => {
    preparer();
    ouvrirLaHalle(A);
    chercher(...DU_METAL);
    jouer(99);
    const { lot, cout } = acheterLOffre();
    ouvrirLaHalle(B);
    const avant = bourse();
    vendre(lot.uid);
    jouer(1);
    trancher(get, 'marchander');
    jouer(100);
    expect(bourse() - avant).toBe(Math.round(cout * 0.8));
  });

  it('en Trahison, l’achat se conclut au prix demandé sans étape de Marchandage (l.81)', () => {
    preparer();
    ouvrirLaHalle(A);
    chercher(10, 100, 10, 5);
    jouer(99);
    const offre = offreDuMilieu()!;
    expect(offre.statut).toBe('trahison');
    const avant = bourse();
    acheterAuMarche(get, 'marcheDeTerre', CONVOI, offre.id, offre.enc);
    expect(get().pendingCascade).toBeNull();
    expect(cale()[0]).toMatchObject({ cargoId: offre.cargoId, nature: 'subversive' });
    expect(avant - bourse()).toBe(Math.round(offre.enc * offre.basePrice * 0.9 * PA_PER_CO));
  });

  it('le `trafic` du lieu remplace les cargaisons de son statut (l.47)', () => {
    preparer([{ statut: { id: 'taxee-courante' }, cargaisons: [{ cargo: { id: 'armement' }, nature: { id: 'subversive' } }] }] as Trafic);
    ouvrirLaHalle(A);
    chercher(10, 10, 5);
    expect(offreDuMilieu()).toMatchObject({ statut: 'taxee-courante', cargoId: 'armement', nature: 'subversive' });
  });

  it('au d100 de présence manqué, personne ne vend ; une rumeur d’offre tient lieu des dés de présence et de statut, puis s’éteint (l.43, l.98-113)', () => {
    preparer();
    const { worldMap } = get();
    set({ worldMap: { ...worldMap!, places: worldMap!.places.map((p) => ({ ...p, taille: 1, richesse: 1, market: { produits: [] } })) } });
    ouvrirLaHalle(A);
    chercher(100);
    expect(offreDuMilieu()).toBeUndefined();
    jouer(99);
    const offre: RumeurDePrix = { genre: 'prix', porteur: get().compagnieDuGroupe, placeId: B, biens: ['metal'], mult: 1, table: 'contrebande.json', rangee: 'mineurs-en-greve', sens: 'offre', jour: 0 };
    ouvrirLaHalle(B);
    set({ rumeurs: [offre] });
    chercher(5);
    expect(offreDuMilieu()).toMatchObject({ statut: 'interdite-courante', cargoId: 'metal', nature: 'interdite' });
    expect(get().rumeurs).toEqual([]);
  });

  it('un statut de plus au catalogue se tire et se paie sans code', () => {
    preparer();
    const livre = livreDe(catalogueDuProcessus());
    const doc = livre['contrebande.json']!;
    const [premier, ...autres] = doc.generateur.entries;
    banc.recomposer(catalogueDeTest({ ...livre, 'contrebande.json': { ...doc, generateur: { ...doc.generateur, entries: [
      { ...premier, max: 50 }, { ...premier, id: 'statut-de-test', label: 'Statut de test', min: 51, coutPct: 25 }, ...autres,
    ] } } } as Parameters<typeof catalogueDeTest>[0]));
    ouvrirLaHalle(A);
    chercher(10, 55, 60, 5);
    jouer(99);
    const offre = offreDuMilieu()!;
    expect(offre.statut).toBe('statut-de-test');
    expect(acheterLOffre().cout).toBe(Math.round(offre.enc * offre.basePrice * 0.25 * PA_PER_CO));
  });
});

describe('une recherche par lieu et par jour (#7473)', () => {
  it('même manquée, elle vaut pour le jour ; le refus se dit au geste et à l’écran ; le lendemain, on cherche', () => {
    preparer();
    ouvrirLaHalle(A);
    get().chercherLaContrebande();
    jouer(99);
    expect(get().recherchesDuMilieu).toEqual({ [A]: 0 });
    get().chercherLaContrebande();
    expect([get().pendingCascade, refusDit()]).toEqual([null, { motif: 'milieuDejaCherche' }]);
    expect(boutonsDuVerbe(get(), 'chercherLaContrebande').map((b) => b.refus)).toEqual(['Le groupe a déjà cherché sous le manteau ici aujourd’hui.']);
    set({ gameTime: get().gameTime + MINUTES_PER_DAY });
    get().chercherLaContrebande();
    expect(etapeCourante(get).kind).toBe('contrebande-recherche');
  });

  it('se relit de la sauvegarde, sauf d’un jour à venir', () => {
    preparer();
    set({ recherchesDuMilieu: { [A]: 0 } });
    const save = snapshotSave(get(), '2026-12-23');
    const lue = lireSave(JSON.stringify(save), null, get().catalogue);
    if (typeof lue === 'string') throw new Error(lue);
    expect(chargerLaSave(lue, get().catalogue).etat.recherchesDuMilieu).toEqual({ [A]: 0 });
    const aVenir = { ...save, data: { ...save.data, recherchesDuMilieu: { [A]: 1 } } };
    expect(typeof lireSave(JSON.stringify(aVenir), null, get().catalogue)).toBe('string');
  });
});

describe('les attentes de toute cargaison (MSRC 40 l.138, l.140)', () => {
  const lotLegal: CargoLot = { uid: 'lot-legal', cargoId: 'metal', enc: 40, basePriceGold: 1 };
  const semaine = () => joursParSemaine(get().catalogue);

  it('un lot légal acheté ici ne s’y revend qu’au terme d’une semaine, et s’y brade', () => {
    preparer();
    ouvrirLaHalle(A);
    const offre = get().landMarket!.offers[0];
    acheterAuMarche(get, 'marcheDeTerre', CONVOI, offre.id, 10);
    trancher(get, 'acheter');
    const [lot] = cale();
    expect(lot).toMatchObject({ achat: { lieu: A, jour: 0 }, passe: A });
    set({ gameTime: (semaine() - 1) * MINUTES_PER_DAY });
    vendre(lot.uid);
    expect([get().pendingCascade, refusDit()]).toEqual([null, { motif: 'venteAuLieuDAchat', cargaison: { id: offre.cargoId }, jour: semaine() }]);
    expect(marcheEnVue(get())!.cargaison[0].lots[0].brader.refus).toBeNull();
    set({ gameTime: semaine() * MINUTES_PER_DAY });
    vendre(lot.uid);
    expect(etapeCourante(get).kind).toBe('acheteurATerre');
  });

  it.each([
    ['la moitié déclinée', () => { jouer(100); trancher(get, 'renoncer'); }],
    ['la moitié sans acheteur', () => { jouer(100); trancher(get, 'moitie'); reprendre(); jouer(100); }],
    ['l’offre refusée', () => { jouer(1); trancher(get, 'renoncer'); }],
    ['le prix marchandé refusé', () => {
      jouer(1);
      trancher(get, 'marchander');
      const { id } = etapeCourante(get);
      get().jetLancer('cascade', id);
      get().jetRegler('cascade', 'choix', 'refuser', id);
      get().jetValider('cascade');
    }],
  ])('%s : le lot ne se repropose pas ici avant une semaine, et se propose ailleurs', (_cas, clore) => {
    preparer();
    set(persistCarriersCargo(get(), [{ carrierId: CONVOI, cargo: [lotLegal] }]));
    ouvrirLaHalle(A);
    vendre(lotLegal.uid);
    clore();
    reprendre();
    expect(cale()).toEqual([{ ...lotLegal, passe: A, refus: { lieu: A, jour: 0 } }]);
    vendre(lotLegal.uid);
    expect([get().pendingCascade, refusDit()]).toEqual([null, { motif: 'venteSansAcheteur', cargaison: { id: 'metal' }, jour: semaine() }]);
    ouvrirLaHalle(B);
    vendre(lotLegal.uid);
    expect(etapeCourante(get).kind).toBe('acheteurATerre');
  });
});

describe('un lot illicite et le grand jour (#7473)', () => {
  it('au port, il ne se vend ni ne se brade, papiers compris', () => {
    auPortDeTest(get, set, [marchand()]);
    const vessel = get().vessel!;
    const lot = { ...vessel.cargo![0], nature: 'taxee-courante', papiers: 'interdite' };
    set({ vessel: { ...vessel, cargo: [lot] } });
    const refus = { motif: 'cargaisonIllicite', cargaison: { id: 'bois-mer' } };
    for (const axe of ['vendre', 'jeter'] as const) {
      set({ refus: null });
      get().fenetreChoisir('port', axe, lot.uid);
      expect([axe, refusDit(), get().vessel!.cargo]).toEqual([axe, refus, [lot]]);
    }
    const enVue = marcheEnVue(get())!;
    expect([enVue.milieu, enVue.cargaison.find((c) => c.id === NAVIRE_DE_TEST)!.lots[0].enRegle]).toEqual([null, true]);
  });

  it('une rumeur légale ne double qu’une vente licite, celle du milieu ne sert qu’une vente illicite', () => {
    preparer();
    ouvrirLaHalle(A);
    const base = { genre: 'prix', porteur: get().compagnieDuGroupe, placeId: A, biens: ['metal'], sens: 'demande', jour: 0 } as const;
    set({
      rumeurs: [{ ...base, biens: ['metal'], mult: 2, table: 'land-cargo.json', rangee: 'x' }, { ...base, biens: ['metal'], mult: 1, table: 'contrebande.json', rangee: 'y' }],
      ...persistCarriersCargo(get(), [{ carrierId: CONVOI, cargo: [
        { uid: 'licite', cargoId: 'metal', enc: 10, basePriceGold: 1 }, { uid: 'illicite', cargoId: 'metal', enc: 10, basePriceGold: 1, nature: 'interdite' },
      ] }]),
    });
    const devis = Object.fromEntries(marcheEnVue(get())!.cargaison[0].lots.map((l) => [l.uid, [l.devis!.cible === null, toBrass(l.devis!.estimation) / PA_PER_CO]]));
    expect(devis).toEqual({ licite: [false, 10 * 1.05 * 2], illicite: [true, 10] });
  });
});
