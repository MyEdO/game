/**
 * LE VÉHICULE POSSÉDÉ SUR LA ROUTE : les gestes qui attellent et dételent, ce qui l'empêche de rouler, ses allures, sa
 * charge, ses bêtes sous les Tests de la route, et le même attelage au passage payé, à la poursuite, à la sauvegarde.
 * Joué sur un véhicule attelé, un véhicule à moteur et deux bêtes de fixture. EDOC 043 l.5-11, EDOC 044 l.48-72 ; SWC 05 l.11-13, l.63-65, l.161 ; #6875 ; #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, livreAugmente, type Composition } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { faitsDe } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ecrireLeCorpsDeLaBete, type Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { attelageDuTrajet, betesAttelees, naitreLAttelageLoue } from './attelage';
import { lesDesA } from './battleRng.testkit';
import { verserEnBourse } from './bourse.testkit';
import { livreDeLaBete, BETE_DE_FIXTURE } from './betesDeFixture.testkit';
import { trajetsDepuis } from './carteEnVue';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { positionDuGroupe } from './compagnies';
import { mouvementDeCourse } from './coureurs';
import { courseEnPointsOf } from './etapesDeLaPoursuite';
import { ouvrirLaPoursuite } from './pursuitFlow';
import { laBeteEnJeu } from './monde/combatants';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { dossierDuBien } from './possessionsEnVue';
import { refusDeDepart } from './travelFlow';
import { devisDeTrajet } from './devisDeTrajet';
import type { TravelMode } from '../engine/travel';
import type { MapRouteTrace, WorldMap } from './worldMap';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

const PATACHE = idDeFixture('vehicle', 'patache-de-fixture');
const AUTOCHAR = idDeFixture('vehicle', 'autochar-de-fixture');
const TROTTEUR = idDeFixture('creature', 'trotteur-de-fixture');
const SANS_PROFIL = idDeFixture('creature', 'sans-profil-de-fixture');
const MENUE = idDeFixture('creature', 'menue-de-fixture');

let banc: Banc;
const g = () => banc.getState();

/** Le catalogue du banc, ses règles `regles`, un véhicule que tirent une à deux bêtes, un véhicule à moteur, une bête qui
 *  trotte, une bête sans ligne à `montures.json` et une bête trop petite. */
function avecLesFixtures(regles: Composition['regles'] = { 'voyage-allures': true }): void {
  const fond = g().catalogue;
  const v = (id: string) => entreeDe('vehicles', id, fond)!;
  const { 'creatures.json': [bete], 'montures.json': [monture], ...reste } = livreDeLaBete({ M: 4, endurance: 20 }) as Required<ReturnType<typeof livreDeLaBete>>;
  banc.recomposer(catalogueDeTest({
    ...livreDe(fond), regles: { ...fond.composition.regles, ...regles },
    ...livreAugmente(fond, {
      ...reste,
      'creatures.json': [bete, { ...bete, id: TROTTEUR, label: 'Trotteur' }, { ...bete, id: SANS_PROFIL, label: 'Bête sans profil' }, { ...bete, id: MENUE, label: 'Bête menue', traits: [{ id: 'taille' as const, arg: 'petite' }] }],
      'montures.json': [monture, { ...monture, id: 'trotteur-de-fixture', creatureIds: [TROTTEUR], trot: true, e: 40 }],
      'vehicles.json': [
        { ...v('charrette'), id: PATACHE, label: 'Patache de fixture', traction: { par: 'animaux' as const, min: 1, max: 2, part: 0.1 }, propulsions: [{ propulsion: { id: 'attelage' as const }, betes: { min: 1, max: 2 } }] },
        { ...v('draisine-miniere'), id: AUTOCHAR, label: 'Autochar de fixture', propulsions: [{ propulsion: { id: 'machine-a-vapeur-roulante' as const }, m: 5, crew: 1 }] },
      ],
    }),
  }));
}
beforeEach(() => { banc = ouvrirLeBanc(); avecLesFixtures(); });

const hero = (id = 'h', p: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, label: id, camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 20 }], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], movement: 4, ...p,
} as Combatant);

const bete = (uid: string, ref: string = BETE_DE_FIXTURE, p: object = {}): Possession =>
  ({ uid, ownerId: 'h', nature: 'bete', ref: { id: ref }, label: uid, sansCavalier: true, location: { kind: 'avec-son-proprietaire' }, items: [], ...p }) as Possession;
const vehicule = (vehicleId: string, enc = 0, p: object = {}): Possession =>
  ({ uid: 'char', ownerId: 'h', nature: 'vehicule', vehicleId, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: enc ? [{ uid: 'lot', cargoId: 'charbon', enc, basePriceGold: 0 }] : [], ...p }) as Possession;

function carte(route: Partial<MapRouteTrace> = {}): WorldMap {
  const lieu = (id: string, label: string, x: number) => ({ id: lieuDeTest(id), label, pos: { x, y: 50 }, scene: { id: `scene-${id}` } });
  return {
    id: 'carte-test', label: 'Carte', places: [lieu('pa', 'Départ', 20), lieu('pb', 'Arrivée', 70)],
    routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], perilDie: 0, ...route }],
  };
}
function partie(possessions: Possession[], route: Partial<MapRouteTrace> = {}, party = [hero()]): void {
  banc.setState({ party });
  g().chargerLeProjet({ scenes: ['pa', 'pb'].map((id) => ({ ...emptyScene('scene-test', 10, 10), id: `scene-${id}`, label: id })), entryId: 'scene-pa', worldMap: carte(route), projet: null });
  banc.setState({ possessions });
  verserEnBourse(banc.getState, banc.setState, 'h', { gold: 9, silver: 0, brass: 0 });
}
const atteler = (...uids: string[]) => { for (const uid of uids) g().attelerLaBete(uid, 'char'); };
const attelees = () => betesAttelees(g(), 'char').map((b) => b.uid);
const motif = (geste: () => void) => ditParLeGeste(banc, geste).refus?.motif ?? null;
const refusAuJournal = (geste: () => void) => ditParLeGeste(banc, geste).journal.flatMap((e) => (e.sorte === 'refus' ? [e.raison.motif] : []));
const devis = (allure?: 'pas' | 'trot' | 'galop', mode: TravelMode = PATACHE as TravelMode) => devisDeTrajet(g(), 'groupe', g().worldMap!.routes[0], lieuDeTest('pa'), mode, { allure });
const refus = (mode: TravelMode = PATACHE as TravelMode) => refusDeDepart(g(), 'r1', mode)?.motif ?? null;
const arrive = () => positionDuGroupe(g())?.lieu === 'pb';
const enJeu = (uid: string) => laBeteEnJeu(g(), g().possessions.find((p) => p.uid === uid) as Possession & { nature: 'bete' });

describe('atteler et dételer', () => {
  it('une bête attelée le reste jusqu’à ce qu’on la dételle, sans changer de place', () => {
    partie([vehicule(PATACHE), bete('b1')]);
    atteler('b1');
    expect(attelees()).toEqual(['b1']);
    expect(g().possessions.find((p) => p.uid === 'b1')!.location).toEqual({ kind: 'avec-son-proprietaire' });
    g().detelerLaBete('b1');
    expect(attelees()).toEqual([]);
  });

  it('une bête morte de ses Blessures ou cédée quitte l’attelage ; le véhicule cédé libère ses bêtes', () => {
    partie([vehicule(PATACHE), bete('b1'), bete('b2')]);
    atteler('b1', 'b2');
    const laBete = (uid: string) => g().possessions.find((p) => p.uid === uid) as Possession & { nature: 'bete' };
    expect(ecrireLeCorpsDeLaBete(laBete('b1'), { ...enJeu('b1'), dead: true }, g().catalogue)).not.toHaveProperty('atteleeA');
    g().cederLaPossession('b1');
    expect([laBete('b1').atteleeA, laBete('b2').atteleeA]).toEqual([undefined, 'char']);
    g().cederLaPossession('char');
    expect(laBete('b2')).not.toHaveProperty('atteleeA');
  });

  it('chaque empêchement se dit : en selle, morte, trop petite, déjà attelée, véhicule sans attelage, attelage complet', () => {
    partie([vehicule(PATACHE), vehicule(AUTOCHAR, 0, { uid: 'moteur' }), bete('montee', 'cheval-de-monte', { sansCavalier: undefined }), bete('morte', BETE_DE_FIXTURE, { destroyed: true, corps: { dead: true } }),
      bete('menue', MENUE), bete('b1'), bete('b2'), bete('b3')]);
    const dits = [() => atteler('montee'), () => atteler('morte'), () => atteler('menue'), () => { atteler('b1'); atteler('b1'); }, () => g().attelerLaBete('b2', 'moteur'), () => atteler('b2', 'b3'), () => g().detelerLaBete('b3')].map(motif);
    expect(dits).toEqual(['beteEnSelle', 'beteMorte', 'tropPetitePourTirer', 'dejaAttelee', 'vehiculeSansAttelage', 'attelageAuComplet', 'pasAttelee']);
    expect(attelees()).toEqual(['b1', 'b2']);
  });
});

describe('le trajet du véhicule attelé', () => {
  it('sous son minimum de bêtes il ne part pas, et le dit ; attelé, il prend toute route ouverte à pied, sans billet', () => {
    partie([vehicule(PATACHE), bete('b1')]);
    expect(refus()).toBe('attelageSousLeMinimum');
    expect(motif(() => g().partirEnVoyage('r1', PATACHE as TravelMode))).toBe('attelageSousLeMinimum');
    atteler('b1');
    expect(refus()).toBeNull();
    expect(devis().passage).toBeNull();
    const t0 = g().gameTime;
    g().partirEnVoyage('r1', PATACHE as TravelMode);
    draineCascade(banc.getState);
    expect(arrive()).toBe(true);
    expect(g().gameTime - t0, '12 km au pas de la bête M 4, 6 km/h').toBe(120);
  });

  it.each([['le pas de chacune', [BETE_DE_FIXTURE, TROTTEUR], ['pas', 'galop'], 6], ['le trot de toutes', [TROTTEUR, TROTTEUR], ['pas', 'trot', 'galop'], 10], ['une bête sans profil va au pas', [SANS_PROFIL], ['pas', 'galop'], 6]] as const)(
    'les allures de la carte : %s', (_nom, refs, allures, kmh) => {
      partie([vehicule(PATACHE), ...refs.map((r, i) => bete(`b${i}`, r))]);
      atteler(...refs.map((_, i) => `b${i}`));
      const modes = trajetsDepuis(g(), g().worldMap!, g().worldMap!.places[0])[0].modes.filter((m) => m.mode.id === PATACHE);
      expect(modes.map((m) => m.allure)).toEqual(allures);
      expect(devis('trot').kmh, 'le trot refusé vaut le pas').toBe(kmh);
    });

  it.each([[0, 6, null], [70, 4.5, null], [150, 3, null], [230, 0, 'attelageTropCharge']])('chargé de %d, une seule bête le tire à %d km/h', (enc, kmh, dit) => {
    partie([vehicule(PATACHE, enc), bete('b1')]);
    atteler('b1');
    expect([devis().kmh, refus()]).toEqual([kmh, dit]);
  });

  it('la charge se partage entre deux bêtes : une de plus rend le pas entier', () => {
    partie([vehicule(PATACHE, 70), bete('b1'), bete('b2')]);
    atteler('b1');
    expect(devis().kmh).toBe(4.5);
    atteler('b2');
    expect(devis().kmh).toBe(6);
  });

  it('le trot au-delà de son endurance éprouve la bête attelée', () => {
    partie([vehicule(PATACHE), bete('b1', TROTTEUR)], { km: 200 });
    atteler('b1');
    g().partirEnVoyage('r1', PATACHE as TravelMode, { allure: 'trot' });
    const etapes = draineEtapes(banc.getState, 60, () => 60);
    expect(etapes.some((e) => e.actorId === 'b1' && e.kind.startsWith('montee')) || etapes.some((e) => e.actorId === 'b1'), 'la bête teste').toBe(true);
    expect(etapes.some((e) => e.actorId === 'h' && /cavalier|selle/i.test(e.kind)), 'aucun cavalier à désarçonner').toBe(false);
  });
});

describe('une bête perdue en route', () => {
  it('morte d’épuisement, elle est nommée et dételée ; le voyage s’arrête et dit pourquoi ; une autre attelée, il reprend et arrive', () => {
    partie([vehicule(PATACHE), bete('Grisette', TROTTEUR), bete('b2')], { km: 150 });
    atteler('Grisette');
    const avant = g().journal.length;
    g().partirEnVoyage('r1', PATACHE as TravelMode, { allure: 'trot', hoursPerDay: 12 });
    draineEtapes(banc.getState, 80, (e) => (e.table ? 1 : 100));
    expect(g().pendingRest).toBeTruthy();
    const morte = g().possessions.find((p) => p.uid === 'Grisette')!;
    expect([morte.destroyed, 'atteleeA' in morte, attelees()]).toEqual([true, false, []]);
    expect(JSON.stringify(g().journal.slice(avant).filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession'))).toContain('Grisette');
    const dits = refusAuJournal(() => { g().fenetreValider('repos'); draineCascade(banc.getState); });
    expect(dits).toContain('attelageSousLeMinimum');
    expect(g().travelPlan?.interrupted).toBe(true);
    atteler('b2');
    g().reprendreLeVoyage();
    draineCascade(banc.getState);
    expect(arrive()).toBe(true);
  });
});

describe('le véhicule à moteur', () => {
  it('avance à sa marche, sans qu’aucune bête teste', () => {
    partie([vehicule(AUTOCHAR)]);
    expect([refus(AUTOCHAR as TravelMode), devis('galop', AUTOCHAR as TravelMode).allure, devis(undefined, AUTOCHAR as TravelMode).kmh]).toEqual([null, undefined, 5]);
    g().partirEnVoyage('r1', AUTOCHAR as TravelMode);
    expect(attelageDuTrajet(g())).toEqual([]);
    draineCascade(banc.getState);
    expect(arrive()).toBe(true);
  });
});

describe('l’allure forcée', () => {
  const forcer = (mode: TravelMode, d100: number) => {
    const des: Record<string, number> = { rythmeForceATerre: 90, rythmeForceATerreBete: d100, rythmeForceATerreBeteBlessures: 9 };
    const avant = g().journal.length;
    g().partirEnVoyage('r1', mode, { allure: 'galop' });
    const etapes = draineEtapes(banc.getState, 60, (e) => des[e.kind]);
    return { etapes: etapes.filter((e) => e.kind === 'rythmeForceATerreBete'), entrees: g().journal.slice(avant) };
  };

  it('chaque bête possédée passe son Test et garde ce qu’elle y perd', () => {
    partie([vehicule(PATACHE), bete('b1'), bete('b2')], { km: 60 });
    atteler('b1', 'b2');
    const pleines = enJeu('b1').wounds.current;
    const { etapes } = forcer(PATACHE as TravelMode, 100);
    expect(etapes.map((e) => [e.actorId, e.worldOwner])).toEqual([['b1', undefined], ['b2', undefined]]);
    expect(['b1', 'b2'].map((b) => enJeu(b).conditions.some((c) => c.id === COND.extenue))).toEqual([true, true]);
    expect(enJeu('b1').wounds.current).toBeLessThan(pleines);
  });

  it('au passage payé, les bêtes du transporteur passent le même Test, chacune nommée', () => {
    partie([], { km: 600, modes: ['diligence'] });
    const { etapes, entrees } = forcer('diligence', 50);
    const betes = naitreLAttelageLoue('diligence', g().catalogue);
    expect(etapes.map((e) => [e.worldOwner, e.meta?.beteLiee])).toEqual(betes.map((b) => [true, b.id]));
    expect(faitsDe(entrees).flatMap((f) => (f.genre === 'etat' && f.id === COND.extenue && betes.some((b) => b.id === f.cible) ? [f.cible] : []))).toEqual(betes.map((b) => b.id));
    expect(g().travelPlan?.attelage?.map((b) => b.conditions.length > 0)).toEqual(betes.map(() => true));
    g().fenetreValider('repos');
    draineEtapes(banc.getState, 200, (e) => (e.kind === 'rythmeForceATerre' ? 1 : undefined));
    expect(g().travelPlan?.attelage?.map((b) => b.conditions), 'le transporteur repart au matin avec des bêtes fraîches').toEqual(betes.map(() => []));
  });

  it('le véhicule cassé garde ses Blessures au registre, et le groupe finit à pied', () => {
    partie([vehicule(PATACHE), bete('b1')], { km: 60 }, [hero('h', { characteristics: { ...hero().characteristics, agilite: 1 } })]);
    atteler('b1');
    g().partirEnVoyage('r1', PATACHE as TravelMode, { allure: 'galop' });
    const des: Record<string, number> = { rythmeForceATerre: 100, rythmeForceATerreBete: 1 };
    lesDesA(5, 85, () => { draineEtapes(banc.getState, 60, (e) => des[e.kind]); });
    const char = g().possessions.find((p) => p.uid === 'char') as Possession & { nature: 'vehicule' };
    expect(char.wounds?.current).toBeLessThan(char.wounds!.max);
    expect(g().travelPlan?.mode).toBe('pied');
  });
});

describe('le même attelage ailleurs', () => {
  it('à la poursuite complexe, il court au Mouvement de ses bêtes, chacune nommée', () => {
    avecLesFixtures({ 'voyage-allures': true, 'poursuite-complexe': true });
    partie([vehicule(PATACHE), bete('b1'), bete('b2')], { km: 60 });
    atteler('b1', 'b2');
    g().partirEnVoyage('r1', PATACHE as TravelMode);
    ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: [{ id: 'h' }], poursuivants: [{ id: 'x' }], fiches: [hero('x', { camp: 'ennemis' })], distance: 5, skill: 'conduite-d-attelage' });
    expect(courseEnPointsOf(g())?.attelage).toEqual({ cocher: 'h', betes: ['b1', 'b2'], passagers: [] });
    expect(mouvementDeCourse(g(), g().party[0], 'fleeing', 'conduite-d-attelage')).toBe(4);
  });

  it('la save prise en route se relit : la bête reste à l’attelage, le voyage reprend', () => {
    partie([vehicule(PATACHE), bete('b1')], { km: 60 });
    atteler('b1');
    g().partirEnVoyage('r1', PATACHE as TravelMode);
    draineCascade(banc.getState);
    const plan = g().travelPlan;
    chargerSurLeBanc(banc, sauverLeBanc(banc), g().catalogue);
    expect([attelees(), g().travelPlan?.vehicle?.id, g().travelPlan?.kmDone]).toEqual([['b1'], 'char', plan?.kmDone]);
  });

  it('sous les Étapes de voyage comme sans elles, la coque du trajet est celle du véhicule', () => {
    for (const etapes of [false, true]) {
      avecLesFixtures({ 'voyage-allures': true, 'voyage-etapes': etapes });
      partie([vehicule(PATACHE, 0, { wounds: { current: 4, max: 10 } }), bete('b1')], { km: 60 });
      atteler('b1');
      g().partirEnVoyage('r1', PATACHE as TravelMode);
      expect([g().travelPlan?.vehicle?.id, g().travelPlan?.vehicle?.wounds.current]).toEqual(['char', 4]);
    }
  });
});

describe('à l’écran', () => {
  it('le trot choisi à la carte passe par les préparatifs et part au trot', () => {
    partie([vehicule(PATACHE), bete('b1', TROTTEUR)], { km: 200 });
    atteler('b1');
    const { geste } = trajetsDepuis(g(), g().worldMap!, g().worldMap!.places[0])[0].modes.find((m) => m.allure === 'trot')!;
    expect(geste).toEqual({ verbe: 'ouvrirLesPreparatifs', args: ['r1', PATACHE, 'pb', { allure: 'trot' }] });
    g().ouvrirLesPreparatifs('r1' as never, PATACHE as never, lieuDeTest('pb'), { allure: 'trot' });
    g().fenetreValider('preparatifs');
    expect(g().travelPlan).toMatchObject({ mode: PATACHE, allure: 'trot' });
  });

  it('le dossier du véhicule dit ses vitesses, chaque bête, sa charge et son palier, ou ce qui l’arrête', () => {
    partie([vehicule(PATACHE, 70), bete('b1', TROTTEUR)]);
    expect(dossierDuBien(g(), 'h', 'char')?.enRoute?.refus?.motif).toBe('attelageSousLeMinimum');
    expect(dossierDuBien(g(), 'h', 'b1')?.atteler?.choix.map((c) => c.geste)).toEqual([{ verbe: 'attelerLaBete', args: ['b1', 'char'] }]);
    atteler('b1');
    const lu = dossierDuBien(g(), 'h', 'char')!.enRoute!;
    expect(lu.vitesses).toEqual([{ allure: 'pas', kmh: 4.5 }, { allure: 'trot', kmh: 7.5 }, { allure: 'galop', kmh: 9 }]);
    expect(lu.betes.map((b) => [b.nom, b.palier, b.geste])).toEqual([['b1', 1, { verbe: 'detelerLaBete', args: ['b1'] }]]);
    const zones = JSON.stringify(zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), { fiche: { porteur: 'h', objet: 'bien/char/etat' } }, null, [])['fiche.objet']);
    for (const mot of ['4,5 km/h', 'Dételer', 'Surcharge']) expect(zones).toContain(mot);
  });
});
