/**
 * RÉCUPÉRER et RECUEILLIR DES INFORMATIONS en voyage (EDOC 053 l.27, l.50) : l'Étape de celui qui prend soin de lui compte
 * pour une journée de repos dans la guérison de ses Blessures (LDB 18 l.294 ; CRB 038 l.13), sauf s'il a souffert d'un État
 * Exténué pendant elle ; celui qui recueille des informations apprend une rumeur de marché (MSRC 40 l.176), gardée par sa
 * compagnie.
 */
import { stacks } from '../engine/pionsDEtat';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { campaignStart, dawnMinute, MINUTES_PER_DAY } from '../engine/clock';
import { bonus, effectiveChar } from '../engine/characteristics';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { entreeDeSansObjet } from '../engine/journal';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { nomDe } from '../engine/nom';
import { avecLesProfils } from '../engine/profilsDeVoyageDeTest.testkit';
import { cloreLEtapeDeRepos, journeesDeRepos } from '../engine/rest';
import type { Combatant } from '../engine/types';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes } from './cascade.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { documentDeProjet, parseProject } from './documentDeProjet';
import { type WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const JOUR = 7;
const cat = catalogueDuBanc();

describe('l’Étape de repos couvre ses jours, de son ouverture à sa fin (EDOC 053 l.50)', () => {
  let h: Combatant;
  const couverts = () => [JOUR - 1, JOUR, JOUR + 1, JOUR + 2].filter((jour) => journeesDeRepos(h, { jour }, cat) > 0).map((j) => j - JOUR);
  beforeEach(() => { h = { ...blesseDeTest(1, { id: 'h', camp: 'groupe' }), etapeDeRepos: { du: JOUR } }; });

  it('en cours, elle dure ; finie, elle garde son dernier jour', () => {
    expect(couverts(), 'l’Étape dure').toEqual([0, 1, 2]);
    cloreLEtapeDeRepos(h, JOUR + 1);
    cloreLEtapeDeRepos(h, JOUR + 2);
    expect(couverts(), 'finie le lendemain').toEqual([0, 1]);
  });

  it('finie avant la fin de son premier jour, elle le couvre', () => {
    cloreLEtapeDeRepos(h, JOUR - 1);
    expect(couverts()).toEqual([0]);
  });

  it('un État Exténué souffert pendant elle l’annule, dissipé ou non ; après elle, il n’y change rien', () => {
    const finie = { ...h, conditions: [], etapeDeRepos: { du: JOUR, au: JOUR } };
    for (const c of [h, finie]) {
      poserLEtat(c, 'extenue', 1, cat);
      retirerLEtat(c, 'extenue', 'tous', cat);
    }
    expect([h.etapeDeRepos, finie.etapeDeRepos]).toEqual([undefined, { du: JOUR, au: JOUR }]);
  });

  it('un autre État ne l’annule pas', () => {
    poserLEtat(h, 'aveugle', 1, cat);
    expect(h.etapeDeRepos).toEqual({ du: JOUR });
  });

  it('sans Étape de repos, seul un repos déclaré avant l’aube du jour compte (LDB 18 l.294 ; CRB 038 l.13)', () => {
    delete h.etapeDeRepos;
    const aube = JOUR * MINUTES_PER_DAY + dawnMinute(cat);
    expect([aube, aube + 1, undefined].map((reposDepuis) => journeesDeRepos(h, { jour: JOUR, reposDepuis }, cat))).toEqual([1, 0, 0]);
  });
});

const depart = emptyScene('depart-recuperer', 10, 10);
const arrivee = emptyScene('arrivee-recuperer', 10, 10);
const carte = (km: number, marche: boolean, etapes: number | undefined): WorldMap => ({
  id: 'recuperer', label: 'Récupérer', params: { perilDie: 0 },
  places: [
    { id: lieuDeTest('depart'), label: 'Départ', pos: { x: 0, y: 0 }, scene: { id: depart.id } },
    { id: lieuDeTest('arrivee'), label: 'Arrivée', pos: { x: 5, y: 5 }, scene: { id: arrivee.id }, ...(marche ? { taille: 3, richesse: 3, market: { produits: [] } } : {}) },
  ],
  routes: [{ id: 'route', a: { id: lieuDeTest('depart') }, b: { id: lieuDeTest('arrivee') }, km, modes: ['pied'], ...(etapes ? { etapes, provenances: { etapes: { maison: 'Banc.' } } } : {}) }],
});

/** `heros` partis à pied sur `km` km, chacun au poste `poste`, jusqu'à la halte ou à l'arrivée ; tout dé qui a une cible
 *  tombe sur `de`. */
function enRoute(heros: Combatant[], poste: string, { km = 5, de = 1, coeur = '4e' as '4e' | '5e', marche = false, etapes = undefined as number | undefined, hoursPerDay = undefined as number | undefined } = {}) {
  const catalogue = composer(livreDe(avecLesProfils(catalogueDuBanc())), { coeur, regles: { 'voyage-etapes': true, 'voyage-attraper-froid': false } });
  const banc = ouvrirLeBanc({ catalogue, etat: { gameTime: campaignStart(catalogue) } });
  const { getState: get } = banc;
  setDesFixes(true);
  onTestFinished(resetDesFixes);
  get().fixerLeGroupe(heros);
  const identite = { type: 'projet', id: 'recuperer', label: 'Récupérer', versionContenu: 1, maison: 'Banc.' } as const;
  const projet = parseProject(documentDeProjet(identite, [depart, arrivee], { worldMap: carte(km, marche, etapes), narratif: emptyNarratif() }));
  get().chargerLeProjet({ scenes: projet.scenes, entryId: depart.id, worldMap: projet.worldMap, projet });
  for (const h of heros) get().affecterAuRoleDeMarche(h.id, { activityId: poste });
  get().partirEnVoyage('route', 'pied', { cadence: 'jourParJour', ...(hoursPerDay && { hoursPerDay }) });
  const derouler = (valeur: number, parGenre: Record<string, number> = {}) => draineEtapes(get, 60, ({ kind }) => parGenre[kind] ?? valeur);
  derouler(de);
  return { banc, get, derouler, hero: () => get().party[0] };
}

const blesse = () => blesseDeTest(1, { id: 'h', label: 'Blessé', camp: 'groupe', items: [0, 1, 2].map(() => itemFromTrappingById('ration', idsDeTest)!) });
const be = (h: Combatant) => bonus(effectiveChar(h, 'endurance', cat));

describe('Récupérer rend le Bonus d’Endurance d’une journée de repos (EDOC 053 l.50 ; LDB 18 l.294)', () => {
  it.each([
    { poste: 'recuperer', coeur: '4e' }, { poste: 'rester-aux-aguets', coeur: '4e' },
    { poste: 'recuperer', coeur: '5e' }, { poste: 'rester-aux-aguets', coeur: '5e' },
  ] as const)('$coeur, $poste : la nuit de la halte, Test de récupération raté', ({ poste, coeur }) => {
    const { get, derouler, hero } = enRoute([blesse()], poste, { km: 60, coeur });
    expect(get().pendingRest, 'la halte de nuit').not.toBeNull();
    get().fenetreValider('repos');
    const jets = derouler(100);
    expect(jets.filter((e) => e.kind === 'recuperation')).toHaveLength(1);
    expect(hero().wounds.current - 1).toBe(poste === 'recuperer' ? be(hero()) : 0);
  });

  it.each([{ poste: 'recuperer', journees: 2 }, { poste: 'rester-aux-aguets', journees: 1 }])('$poste, deux nuits dormies à l’arrivée, Tests ratés : $journees journée(s) de repos', ({ poste, journees }) => {
    const { get, hero } = enRoute([blesse()], poste);
    expect(get().travelPlan, 'arrivé').toBeNull();
    lesDesA(10, 100, () => { get().reposerLeGroupe(2); draineEtapes(get); });
    expect(hero().wounds.current - 1).toBe(journees * be(hero()));
  });

  it.each([{ marche: 1, gains: [1, 1] }, { marche: 100, gains: [0, 0] }])('une Étape de plusieurs jours, la marche forcée du premier à $marche : les nuits gagnent $gains journée(s) de repos', ({ marche, gains }) => {
    const { get, derouler, hero } = enRoute([blesse()], 'recuperer', { km: 200, etapes: 1, hoursPerDay: 8 });
    const nuits = [marche, 1].map((de) => {
      const avant = hero().wounds.current;
      get().fenetreValider('repos');
      const jets = derouler(100, { 'marche-forcee': de, campement: 1 });
      expect(jets.map((e) => e.kind)).toEqual(expect.arrayContaining(['marche-forcee', 'recuperation']));
      return hero().wounds.current - avant;
    });
    expect(nuits).toEqual(gains.map((g) => g * be(hero())));
  });

  it('l’Exténué d’une marche forcée ratée se dissipe dans la nuit, dormeur blessé ou non (LDB 51 l.195 ; LDB 16 l.92)', () => {
    const indemne = combattantDeTest({ id: 'i', label: 'Indemne', camp: 'groupe', items: [0, 1, 2].map(() => itemFromTrappingById('ration', idsDeTest)!) });
    const { get, derouler } = enRoute([blesse(), indemne], 'rester-aux-aguets', { km: 200, etapes: 1, hoursPerDay: 8 });
    get().fenetreValider('repos');
    const jets = derouler(1, { 'marche-forcee': 100 });
    expect(jets.filter((e) => e.kind === 'marche-forcee').flatMap((e) => e.participants?.map((p) => p.id) ?? [e.actorId])).toEqual(['h', 'i']);
    expect(get().party.map((h) => stacks(h, 'extenue', cat))).toEqual([0, 0]);
  });

  it('un Exténué souffert après l’arrivée n’annule pas l’Étape finie', () => {
    const { hero, get } = enRoute([blesse()], 'recuperer');
    poserLEtat(hero(), 'extenue', 1, cat);
    lesDesA(10, 100, () => { get().reposerLeGroupe(1); draineEtapes(get); });
    expect(hero().wounds.current - 1).toBe(be(hero()));
  });

  it('Exténué pendant l’Étape, il ne récupère pas : le motif au journal, aucune Étape de repos', () => {
    const h = blesse();
    poserLEtat(h, 'extenue', 1, cat);
    const { get, hero } = enRoute([h], 'recuperer');
    expect(hero().etapeDeRepos).toBeUndefined();
    expect(get().journal).toContainEqual(entreeDeSansObjet(nomDe(h), { motif: 'etatPendantLEtape', etat: { id: 'extenue' }, activite: 'Récupérer' }));
  });
});

describe('Recueillir des informations en route apprend une rumeur de marché (EDOC 053 l.27 ; MSRC 40 l.176)', () => {
  const bavard = () => combattantDeTest({ id: 'h', label: 'Bavard', camp: 'groupe', skills: [{ id: 'ragot', characteristic: 'sociabilite', advances: 20 }] });

  it('sur un succès, la compagnie garde la rumeur, sa piste au journal', () => {
    const { get } = enRoute([bavard()], 'recueillir-informations', { marche: true });
    const { rumeurs, compagnieDuGroupe, journal } = get();
    expect(rumeurs).toMatchObject([{ porteur: compagnieDuGroupe, placeId: 'arrivee' }]);
    expect(journal).toContainEqual(expect.objectContaining({ sorte: 'piste', piste: expect.objectContaining({ genre: 'rumeur', lieu: { id: 'arrivee', nom: 'Arrivée' } }) }));
  });

  it('sans autre marché connu, il l’apprend au journal ; raté, aucune rumeur', () => {
    const sans = enRoute([bavard()], 'recueillir-informations');
    expect([sans.get().rumeurs, sans.get().journal]).toEqual([[], expect.arrayContaining([expect.objectContaining(entreeDeSansObjet(nomDe(bavard()), { motif: 'sansRumeurNeuve' }))])]);
    expect(enRoute([bavard()], 'recueillir-informations', { marche: true, de: 100 }).get().rumeurs).toEqual([]);
  });
});
