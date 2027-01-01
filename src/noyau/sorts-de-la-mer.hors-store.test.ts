/**
 * DES SORTS JETÉS À LA MER : l'Humeur de Manann, l'albatros, le bourbier, les Détroits et les Tourbillons. MDG 11 ; MDG 10 ; MDG 11 ; MDG 67 l.37-78
 */
import { describe, expect, it } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { avecLaPosition } from './compagnies';
import { apaiserLeCourant, entrerDansLeTourbillon } from './voyageEnMer/perils';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { finalizePortArrivalTo, startFastVoyage } from './voyageEnMer/journee';
import { applyCast } from './combat/resolutionDuSort';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { refusDeLaCibleNommee, refusDuLancer } from './combat/incantation';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { matsDuNavire } from '../engine/coque';
import { effectiveMovement } from '../engine/encumbrance';
import { navalTestTypeDR } from '../engine/navalTraits';
import { degatsReduits } from '../engine/mitigation';
import { scoreDuMoral } from '../engine/crewMorale';
import { createHero } from '../engine/character';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { scoreDHumeur } from '../engine/seaVoyage';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { auCombat } from './optionsDeSurincantation.testkit';
import { E, lancer as incanterEn, passerLeRound, perdues, zones, type Combat } from './sortJoue.testkit';
import type { MapRoute } from './worldMap';
import * as joue from './sortsJoues.testkit';
import { tempeteDuLieu } from './meteoDuLieu';
import { mountablesNear } from './mount';
import { effectiveArmourAt } from '../engine/characteristics';
import { suffocationAuRound } from '../engine/suffocation';
import { dispellableSpellsOn } from '../engine/dispel';
import { detourneDe } from '../engine/engagement';
import { incantationEnCours } from './etapeDIncantation';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { force: 50, 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, { talents: [{ talentId: 'invocation', times: 1 }] as never, ...plus });
const coque = (plus: object = {}) => combattantDeTest({ id: 'nef', label: 'nef', camp: 'groupe', bodyShape: 'vehicule', creatureId: 'cogue', pos: { x: 9, y: 5 }, conditions: [], weapons: [], navireDeCampagneUid: 'n', ...plus } as Partial<Combatant>);
const HUMEUR = 'humeur-de-manann';

/** Le navire de campagne à l'Humeur `humeur`, `tous` au combat ou, sans adversaire, le groupe à son bord. */
function enMer(tous: Combatant[], humeur = 0, enCombat = false): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1 }, gameTime: 720, enSceneDepuis: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe' && !c.creatureId),
    vessel: { uid: 'n', vehicleId: 'cogue', jauges: { [HUMEUR]: { score: humeur } }, crew: [] } as never, travelPlan: { vehicle: coque() } as never,
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes, chaque d10 à `d10`. */
function lancer(b: Banc, id: string, { sur = [], dr = 0, d10 = 1 }: { sur?: string[]; dr?: number; d10?: number } = {}): void {
  const auteur = lu(b, 'mage');
  lesDesA(d10, 50, () => {
    const vises = sur.length || b.getState().battle ? sur.map((x) => lu(b, x)) : [b.getState().travelPlan!.vehicle!];
    applyCast(b.getState, b.setState, PASSE, auteur, vises, effectiveSpellOf({ spellId: id } as never, auteur, cat(b))!, jet(dr), false, undefined, {});
    draineCascade(b.getState, 200);
  });
}
const humeur = (b: Banc) => scoreDHumeur(b.getState().vessel!.jauges, cat(b));

describe('l’Humeur de Manann', () => {
  it.each([[0, 6], [3, 3], [9, -3]])('Navigation bénie à %i Points de Péché : 2d10 (6) font %i', (sinPoints, gagne) => {
    const b = enMer([mage({ sinPoints })]);
    lancer(b, 'navigation-benie', { d10: 3 });
    expect(humeur(b)).toBe(gagne);
  });

  // [dé, Péché, Humeur d'avant, Humeur d'après] ; 5d10 au même dé.
  it.each([
    [1, 0, -20, 0], [4, 0, 30, 0], [4, 1, -40, -20], [5, 0, 30, 5], [5, 0, -30, -5], [8, 0, 10, -30], [8, 0, 0, 0], [9, 0, 12, 12], [8, 1, 12, 12], [9, 1, 12, -33], [10, 6, 12, -38],
  ])('Faire fi de l’Humeur : dé %i, Péché %i, de %i à %i', (d10, sinPoints, avant, apres) => {
    const b = enMer([mage({ sinPoints })], avant);
    lancer(b, 'faire-fi-de-l-humeur-de-manann', { d10 });
    expect(humeur(b)).toBe(apres);
  });

  it('tenue à 0 cinq jours (BF 5), l’Humeur varie dessous et revient ; la sauvegarde la garde', () => {
    const b = enMer([mage()], -20);
    lancer(b, 'faire-fi-de-l-humeur-de-manann', { d10: 2 });
    b.setState({ vessel: JSON.parse(JSON.stringify(b.getState().vessel)) });
    lancer(b, 'navigation-benie', { d10: 4 });
    b.getState().avancerLeTemps(5 * 1440 - 1);
    expect(humeur(b)).toBe(0);
    b.getState().avancerLeTemps(1);
    expect(humeur(b)).toBe(-12);
  });

  it.each([[-1, 'n', 12], [0, 'n', 10], [-1, 'autre', 10]])('Malédiction de la mer : Humeur %i, coque « %s », un humain du bord subit %i', (score, uid, degats) => {
    const b = enMer([mage(), coque({ navireDeCampagneUid: uid }), pion('marin', 'groupe', 9), pion('gob', 'groupe', 9, { groups: ['gobelins-et-snotlings', 'peau-verte'] as never }), pion('loin', 'ennemis', 29)], score, true);
    lancer(b, 'malediction-de-la-mer', { sur: ['nef'] });
    const subis = (id: string) => degatsReduits(lu(b, id), 10, { types: [], magique: false, provenance: 'melee' }, cat(b)).degats;
    expect([subis('marin'), subis('gob'), subis('mage')]).toEqual([degats, 12, 10]);
  });

  it('l’albatros tué, le Moral perd 1d10, l’Humeur 2d10, et la coque peut couler', () => {
    const b = enMer([mage(), coque(), pion('loin', 'ennemis', 29)], 0, true);
    const hull = () => lu(b, 'nef');
    const auteur = lu(b, 'mage');
    lesDesA(4, 50, () => {
      applyCast(b.getState, b.setState, PASSE, auteur, [hull()], effectiveSpellOf({ spellId: 'benediction-de-l-albatros' } as never, auteur, cat(b))!, jet(0), false, undefined, {});
      draineCascade(b.getState, 200);
    });
    const protegee = () => (hull().activeEffects ?? []).some((e) => e.spell?.spellId === 'benediction-de-l-albatros');
    const moral = () => scoreDuMoral(b.getState().vessel!.jauges, cat(b));
    const [avant, gardee] = [moral(), protegee()];
    const oiseau = b.getState().battle!.combatants.find((c) => c.creatureId === 'albatros-de-manann')!;
    lesDesA(4, 50, () => {
      applyOps(oiseau, [{ op: 'kill' }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) });
      constaterLesMisesHorsDeCombat(b.getState, b.setState);
      draineCascade(b.getState, 200);
    });
    expect([gardee, moral() - avant, humeur(b), protegee()]).toEqual([true, -4, -8, false]);
  });

  it('l’albatros appelé hors combat vole en scène, rejoint le combat, et sa mort y coûte autant', () => {
    const b = enMer([mage()]);
    lancer(b, 'benediction-de-l-albatros');
    const vole = b.getState().scene!.entities.filter((e) => e.creature?.id === 'albatros-de-manann').map((e) => e.id);
    const protegee = () => (b.getState().travelPlan!.vehicle!.activeEffects ?? []).some((e) => e.spell?.spellId === 'benediction-de-l-albatros');
    expect([vole.length, protegee()]).toEqual([1, true]);
    b.setState((s) => ({ scene: { ...s.scene!, entities: [...s.scene!.entities, { id: 'brute', kind: 'personnage', creature: { id: 'loup' }, pos: { x: 20, y: 5 } } as never], encounters: [{ id: 'enc', members: [{ entityId: { id: 'brute' } }] }] as never } }));
    b.getState().lancerLeCombat('enc');
    const oiseau = b.getState().battle!.combatants.find((c) => c.id === vole[0])!, moral = () => scoreDuMoral(b.getState().vessel!.jauges, cat(b)), avant = moral();
    expect(oiseau.camp).toBe('groupe');
    lesDesA(4, 50, () => {
      applyOps(oiseau, [{ op: 'kill' }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) });
      constaterLesMisesHorsDeCombat(b.getState, b.setState);
      draineCascade(b.getState, 200);
    });
    expect([moral() - avant, humeur(b), protegee()]).toEqual([-4, -8, false]);
  });

  it.each(['mer-evenement-de-bord', 'mer-voyage-rapide', 'mer-evenement-de-port'])('Navigation bénie s’offre au calcul de l’Humeur de « %s », qui la lit, et nulle part ailleurs', (tirage) => {
    const pretre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'pretre', label: 'Prêtre', seed: 1, careerTalent: { id: 'beni', spec: 'manann' } }, catalogueDuBanc(SANS_DEROUTE));
    const b = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), graine: 4, desFixes: true, etat: {
      party: [{ ...pretre, characteristics: { ...pretre.characteristics, sociabilite: 90 }, spells: ['navigation-benie'], talents: [{ talentId: 'invocation', spec: 'manann', times: 1 }] as never }], scene: emptyScene('port-a', 2, 2), worldMap: carteDeMer,
      ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }), gameTime: 160 * 1440 + 480, lastUpkeepDay: 160,
      vessel: { uid: 'n', vehicleId: 'cogue', jauges: moralDeTest(), daysToEvent: 1 },
    } });
    const g = b.getState;
    const refus = () => refusDuLancer(g(), g().party[0], g().travelPlan!.vehicle!, entreeDe('spells', 'navigation-benie', g().catalogue)!)?.motif;
    if (tirage === 'mer-voyage-rapide') startFastVoyage(g, b.setState, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0]);
    else g().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    if (tirage === 'mer-evenement-de-port') { b.setState({ pendingCascade: null }); finalizePortArrivalTo(g, b.setState, carteDeMer.places[1], true); }
    const [avant, mods] = [refus(), [] as (number | undefined)[]];
    let offres = 0;
    for (let i = 0; i < 60 && g().pendingCascade && !mods.length; i++) {
      const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
      if (incantationEnCours(g())) { imposerLesD100(21); avanceEtapeCascade(g); continue; }
      if (etape?.kind === tirage) mods.push(etape.table?.mod);
      if (etape?.options?.some((o) => o.key === 'navigation-benie')) offres += 1;
      avanceEtapeCascade(g, (e) => (e.kind === 'mer-meteo' ? 3 : 1), (e) => (e.options?.some((o) => o.key === 'navigation-benie') ? 'navigation-benie' : undefined));
    }
    const score = humeur(b);
    expect([avant, offres, score > 0, mods.length, g().vessel!.humeurACalculer]).toEqual(['conditionDeLancement', 1, true, 1, undefined]);
    if (tirage === 'mer-evenement-de-bord') expect(mods).toEqual([score]);
  });
});

describe('le Bourbier vivant', () => {
  /** Le mage au large jette le Bourbier à `dr` DR sur la coque où sert `marin` ; un Test réussi au dé 1 fait 8 DR. */
  const embourber = (creatureId: string, dr: number) => {
    const marin = pion('marin', 'groupe', 9, { skills: [{ id: 'voile', characteristic: 'force', advances: 30 }, { id: 'ramer', characteristic: 'force', advances: 30 }] as never });
    const b = enMer([marin, mage(), coque({ creatureId, crewIds: ['marin'] }), pion('loin', 'ennemis', 29)], 0, true);
    lancer(b, 'bourbier-vivant', { sur: ['nef'], dr });
    b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf() } }));
    return b;
  };
  const enlisee = (b: Banc) => [navalTestTypeDR(lu(b, 'nef'), 'manoeuvre', cat(b)), effectiveMovement(lu(b, 'nef'), cat(b))];
  const offre = (b: Banc, id = 'marin') => offresDesGestesOfferts(b.getState(), id).find((o) => o.ref.category !== 'regles');
  const couper = (b: Banc, d100: number) => lesDesA(5, d100, () => {
    const { geste } = offre(b)!;
    b.getState().jouerLeGesteOffert(...(geste.args as [string, string]));
    draineCascade(b.getState, 40);
  });
  it.each(['cogue', 'galere-de-guerre'])('« %s » : l’équipage seul coupe les algues, un Test par Round, jusqu’au BFM + DR du lancer', (creatureId) => {
    const libre = enlisee(enMer([mage(), coque({ creatureId }), pion('loin', 'ennemis', 29)], 0, true));
    const b = embourber(creatureId, 5);
    expect([enlisee(b), offre(b, 'mage'), offre(b)?.refus]).toEqual([[libre[0] - 3, libre[1] - 2], undefined, null]);
    couper(b, 1);
    expect([enlisee(b)[0], offre(b)?.refus?.motif]).toEqual([libre[0] - 3, 'actionSpent']);
    b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf() } }));
    expect(offre(b)?.refus?.motif).toBe('gesteOffertJoue');
    b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), round: 2 } }));
    couper(b, 1);
    expect([enlisee(b), offre(b)]).toEqual([libre, undefined]);
  });
});

describe('les Tourbillons en combat naval', () => {
  const enPleineMer = (x: number, plus: Partial<Combatant> = {}): Combat => {
    const c = auCombat(
      E('nef', x, { bodyShape: 'vehicule', creatureId: 'cogue', crewIds: ['barreur'], characteristics: { endurance: 10 } as never, ...plus }),
      E('barreur', x, { skills: [{ id: 'voile', characteristic: 'agilite', advances: 30 }] as never, characteristics: { agilite: 30 } as never }),
      E('nageur', 16), E('sirene', 15, { skills: [{ id: 'natation', characteristic: 'force', advances: 200 }] as never }));
    c.banc.setState((s) => ({
      scene: { ...s.scene!, layers: JSON.parse(JSON.stringify(s.scene!.layers).split(`"${s.catalogue['semences-de-scene.json'].terrain.id}"`).join('"eau"')) },
      battle: { ...s.battle!, combatants: s.battle!.combatants.map((q) => (q.id === 'l' ? { ...q, talents: [...q.talents ?? [], { talentId: 'invocation', spec: 'manann', times: 1 }] as never } : q)) },
    }));
    return c;
  };
  const CENTRE = { x: 14, y: 4 };
  const x = (c: Combat, id = 'nef') => c.qui(id).pos!.x;
  const avancer = (c: Combat) => { c.banc.setState((s) => ({ facing: { ...s.facing, nef: 'O' } })); return c.banc.getState().avancerLeNavire('nef', 1); };

  it('la rotation lente entraîne le navire de M 2 vers son centre, sauf Manœuvre réussie ; au centre, les Dégâts et l’Évasion', () => {
    const c = incanterEn(enPleineMer(10), 'tourbillon', { en: CENTRE });
    expect(zones(c)[0].tourbillon).toEqual({ id: 'rotation-lente', centre: CENTRE });
    passerLeRound(c, 1);
    expect([x(c), x(c, 'barreur')]).toEqual([10, 10]);
    passerLeRound(c, 99);
    expect([x(c), x(c, 'barreur'), perdues(c, 'nef')]).toEqual([12, 12, 0]);
  });

  it('le centre retient et endommage le navire jusqu’à 10 DR d’Évasion', () => {
    const c = incanterEn(enPleineMer(12), 'tourbillon', { en: CENTRE });
    passerLeRound(c, 99);
    expect([x(c), avancer(c), perdues(c, 'nef')]).toEqual([14, 0, 0]);
    passerLeRound(c, 1);
    expect([avancer(c), perdues(c, 'nef') > 0]).toEqual([0, true]);
    passerLeRound(c, 1);
    expect(avancer(c)).toBe(1);
  });

  it('qui nage rate une Natation Complexe et se noie ; ni l’équipage, ni le bon nageur', () => {
    const c = incanterEn(enPleineMer(12), 'tourbillon', { en: CENTRE });
    passerLeRound(c, 90);
    expect(['nageur', 'sirene', 'barreur'].map((id) => (c.qui(id).activeEffects ?? []).some((e) => e.suffocates === true))).toEqual([true, false, false]);
  });

  it('qui se tient hors de l’eau, au-dessus d’une fosse ou de la lave, n’y nage pas', () => {
    for (const terrain of ['fosse', 'lave', 'eau-noire']) {
      const c = incanterEn(enPleineMer(12), 'tourbillon', { en: CENTRE });
      c.banc.setState((s) => ({ scene: { ...s.scene!, layers: JSON.parse(JSON.stringify(s.scene!.layers).split('"eau"').join(`"${terrain}"`)) } }));
      passerLeRound(c, 90);
      expect((c.qui('nageur').activeEffects ?? []).some((e) => e.suffocates === true), terrain).toBe(terrain === 'eau-noire');
    }
  });

  it.each([['tourbillon', 5, 4], ['puissant-vortex', 8, 6], ['maelstrom', 13, 8], ['maelstrom-primordial', 21, 10]])('Surincantation : « %s » à %i DR, M %i', (id, sl, m) => {
    const c = incanterEn(enPleineMer(3, {}), 'tourbillon', { en: CENTRE, sl: sl + 6, prises: [id] });
    expect(zones(c).map((z) => z.tourbillon?.id)).toEqual([id]);
    passerLeRound(c, 99);
    expect(x(c)).toBe(3 + m);
  });

  it('apaisé, il n’entraîne plus et lâche qui il retenait, le temps du Miracle', () => {
    const c = incanterEn(enPleineMer(12), 'tourbillon', { en: CENTRE });
    passerLeRound(c, 99);
    incanterEn(c, 'apaiser-les-eaux');
    const libre = avancer(c);
    passerLeRound(c, 99);
    expect([libre, x(c), perdues(c, 'nef')]).toEqual([1, 13, 0]);
  });
});

describe('les Détroits et les Tourbillons en voyage', () => {
  const HEROS = pion('barreur', 'groupe', 1, { skills: [{ id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 30 }] as never, characteristics: { agilite: 30, sociabilite: 40 } as never, talents: [{ talentId: 'invocation', spec: 'manann', times: 1 }] as never });
  const partir = (detroit?: Pick<MapRoute, 'detroit' | 'courantDuDetroit'>, kmDone = 0, fast = false, rythme?: number) => {
    const route = { ...carteDeMer.routes[0], ...detroit };
    const b = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), graine: 4, desFixes: true, etat: {
      party: [{ ...HEROS, id: 'mage' }], scene: emptyScene('port-a', 2, 2), worldMap: { ...carteDeMer, routes: [route] },
      ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }), gameTime: 160 * 1440 + 480, lastUpkeepDay: 160,
      vessel: { uid: 'n', vehicleId: 'cogue', jauges: moralDeTest(), daysToEvent: 9, crew: [{ role: 'mousse', count: 15 }] },
    } });
    b.getState().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour', fast, rythme });
    if (kmDone) b.setState((s) => ({ travelPlan: { ...s.travelPlan!, kmDone } }));
    return b;
  };
  /** Mène la journée jusqu'à l'étape `kind`, le Test de Navigation sinon ; ce que le courant a fait des milles, et les DR qu'elle perd. */
  const auTest = (b: Banc, kind = 'merProgressionNavigation') => {
    for (let i = 0; i < 40; i++) {
      const c = b.getState().pendingCascade;
      const etape = c?.participants[c.cursor];
      if (!etape || etape.kind === kind) return [b.getState().travelPlan!.kmDone, (etape?.modsDR ?? []).reduce((n, m) => n + m.dr, 0)];
      avanceEtapeCascade(b.getState, (e) => (e.kind.startsWith('mer-meteo') ? 3 : 1), (e) => (e.kind === 'merProgressionChoix' ? 'nav' : undefined));
    }
    return undefined;
  };
  it.each<[string, Pick<MapRoute, 'detroit' | 'courantDuDetroit'>, number, number[]]>([
    ['aucun', {}, 100, [100, 0]],
    ['faible, vers l’arrivée', { detroit: { id: 'faible' }, courantDuDetroit: 'est' }, 100, [172, -1]],
    ['fort, vers le départ', { detroit: { id: 'fort' }, courantDuDetroit: 'ouest' }, 300, [12, -3]],
    ['fort, en travers', { detroit: { id: 'fort' }, courantDuDetroit: 'nord' }, 300, [300, -3]],
  ])('Détroit %s : il entraîne le navire de son M avant la Progression et pèse sur la Navigation', (_nom, detroit, kmDone, attendu) => {
    expect(auTest(partir(detroit, kmDone))).toEqual(attendu);
  });

  it('la coque encrassée au niveau 5 perd 1 DR à la Navigation (MDG 62 l.49)', () => {
    const b = partir({}, 100);
    b.setState((s) => ({ vessel: { ...s.vessel!, fouling: { niveau: 5 } } }));
    expect(auTest(b)).toEqual([100, -1]);
  });

  it('forcer le rythme n’est pas un Test de Navigation : ni le Détroit ni les Salissures n’y pèsent (MDG 61 l.60)', () => {
    const b = partir({ detroit: { id: 'fort' }, courantDuDetroit: 'nord' }, 300, false, 1);
    b.setState((s) => ({ vessel: { ...s.vessel!, fouling: { niveau: 5 } } }));
    const [, perdus] = auTest(b, 'mer-forcer-le-rythme')!;
    expect([b.getState().pendingCascade?.participants.some((e) => e.kind === 'mer-forcer-le-rythme'), perdus]).toEqual([true, 0]);
  });

  // MDG 67 l.43 ; MDG 78 l.25
  it.each<[string, Pick<MapRoute, 'detroit' | 'courantDuDetroit'>, number | undefined]>([
    ['sans Détroit', {}, 7], ['un Détroit moyen l’accélère', { detroit: { id: 'moyen' }, courantDuDetroit: 'est' }, 3],
    ['un Détroit en travers ne la change pas', { detroit: { id: 'fort' }, courantDuDetroit: 'nord' }, 7], ['un Détroit que le navire ne remonte pas se joue au jour le jour', { detroit: { id: 'fort' }, courantDuDetroit: 'ouest' }, undefined],
  ])('traversée rapide, %s', (_nom, detroit, jours) => {
    const { sea } = partir(detroit, 0, true).getState().travelPlan!;
    expect([!!sea, sea?.fast?.days]).toEqual([true, jours]);
  });

  it('un Détroit apaisé n’entraîne ni ne gêne, ce jour-là', () => {
    const b = partir({ detroit: { id: 'fort' }, courantDuDetroit: 'est' }, 100);
    expect(apaiserLeCourant(b.getState, b.setState)).toBe(true);
    expect(auTest(b)).toEqual([100, 0]);
  });

  it('« Apaiser les eaux » ferme la crise du Tourbillon, ouverte à M 2 ; plus de Test ni de Dégâts', () => {
    const b = enMer([mage()]);
    b.setState({ worldMap: carteDeMer });
    b.setState({ travelPlan: { ...buildSeaPlan(b.getState, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! } });
    entrerDansLeTourbillon(b.getState, b.setState, 'rotation-lente', 'Tourbillon');
    const crise = () => b.getState().travelPlan!.sea!.crisis;
    expect(crise()).toMatchObject({ kind: 'tourbillon', whirlpoolId: 'rotation-lente', need: 10 });
    lancer(b, 'apaiser-les-eaux');
    expect(crise()).toBeUndefined();
  });
});

describe('la mer de Mathlann', () => {
  const nef = (vehicule: string) => combattantDeTest({ id: 'nef', label: 'nef', camp: 'groupe', bodyShape: 'vehicule', creatureId: vehicule, pos: { x: 9, y: 5 }, conditions: [], weapons: [] } as Partial<Combatant>);
  it('les mâts d’un navire sont ceux de sa fiche, sinon ceux que dresse son plan (HEPG 46 l.149)', () => {
    expect(['barge-fluviale', 'cogue', 'loup-imperial'].map((id) => matsDuNavire(nef(id), catalogueDuBanc()))).toEqual([1, 1, 3]);
  });
  /** Une rive d'eau dans les `n` premières colonnes. */
  const rive = (n: number) => { const vide = emptyScene('scene-test', 30, 11); return { layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map((t, i) => (i % 30 < n ? 'eau' : t)) }] }; };

  it.each([['barge-fluviale', 0, true], ['caraque', 0, false], ['caraque', 2, true], ['barque-tempete', 2, false], ['barque-tempete', 4, true]] as const)('Manteau, Brume et Armure sur « %s » à %i DR d’option : le navire couvert %s (HEPG 11 l.58 ; HEPG 46 l.149, l.191)', (vehicule, option, couvert) => {
    const pose = (sort: string) => {
      const b = joue.ouvrir('4e', [joue.mage(), nef(vehicule), joue.loin()]);
      joue.lancer(b, sort, { sur: ['nef'], option });
      return (joue.lu(b, 'nef').activeEffects ?? []).length > 0;
    };
    expect(['manteau-de-mathlann', 'brume-de-mathlann', 'armure-de-mathlann'].map(pose)).toEqual([couvert, couvert, couvert]);
  });

  it('Vague scélérate : dix Dégâts sous elle et cinq sur son chemin ; le Test raté emporte au plus loin dans l’eau (HCVM p.503)', () => {
    const b = joue.ouvrir('4e', [joue.mage(), joue.pion('chemin', 'ennemis', 12), joue.pion('dessous', 'ennemis', 22), joue.pion('ecart', 'ennemis', 12, { pos: { x: 12, y: 0 } }), joue.loin()], true, rive(4));
    const avant = joue.lu(b, 'dessous').wounds.current;
    lesDesA(5, 99, () => joue.lancer(b, 'vague-scelerate', { sur: ['dessous'], centre: { x: 22, y: 5 }, rayon: 4, dr: 6, de: 99 }));
    const perdues = (id: string) => avant - joue.lu(b, id).wounds.current;
    expect([perdues('dessous') - perdues('chemin'), perdues('ecart')]).toEqual([5, 0]);
    expect(['dessous', 'chemin'].map((id) => joue.lu(b, id).pos!.x < 4)).toEqual([true, true]);
    expect(joue.lu(b, 'ecart').pos).toEqual({ x: 12, y: 0 });
  });

  it.each([[true, false], [false, true]])('Poumons d’eau, un seau en main : %s, la cible étouffe à l’air : %s (Lustria 35 l.113)', (seau, etouffe) => {
    const b = joue.ouvrir('4e', [joue.mage(), joue.pion('noye', 'ennemis', 7, seau ? { items: [{ uid: 's', trappingId: 'seau', label: 'Seau', qty: 1, qualities: [] }] as never } : {}), joue.loin()]);
    joue.lancer(b, 'poumons-d-eau', { sur: ['noye'] });
    expect(suffocationAuRound(joue.lu(b, 'noye'), cat(b))).toBe(etouffe);
  });

  it('Poumons marins à +4 DR : l’air noie la cible, sinon l’eau lui est respirable (HEPG 46 l.229)', () => {
    const suffoque = (options: string[]) => {
      const b = joue.ouvrir('4e', [joue.mage({ jauges: { yenlui: { score: 1 } } } as never), joue.pion('a', 'ennemis', 7), joue.loin()]);
      joue.lancer(b, 'poumons-marins', { sur: ['a'], prises: options });
      return suffocationAuRound(joue.lu(b, 'a'), cat(b));
    };
    expect([suffoque([]), suffoque(['dr-4']), suffoque(['noyade-a-l-air'])]).toEqual([false, false, true]);
  });

  it.each([['monstre', { groups: ['monstres-marins'] }, true], ['homme', {}, false]] as const)('Brume de Mathlann : « %s » se vise, l’option prise : %s (HEPG 46 l.191)', (id, plus, admis) => {
    const b = joue.ouvrir('4e', [joue.mage({ jauges: { yenlui: { score: 1 } } } as never), joue.pion(id, 'ennemis', 7, plus as never), joue.loin()]);
    const spell = effectiveSpellOf({ spellId: 'brume-de-mathlann' } as never, joue.lu(b, 'mage'), cat(b))!;
    expect(refusDeLaCibleNommee(b.getState(), joue.lu(b, 'mage'), spell, joue.lu(b, id)) === null).toBe(admis);
  });

  it.each([['barge-fluviale', 0, 2], ['caraque', 0, 0], ['caraque', 2, 2]] as const)('Armure de Mathlann à +6 DR sur « %s », %i DR d’échelle : l’équipage gagne %i PA, contre les tirs seuls (HEPG 46 l.155)', (vehicule, option, n) => {
    const b = joue.ouvrir('4e', [joue.mage({ jauges: { yenlui: { score: 1 } } } as never), nef(vehicule), joue.pion('marin', 'groupe', 9), joue.pion('nageur', 'groupe', 15), joue.loin()]);
    const pa = (id: string, type: 'melee' | 'distance') => effectiveArmourAt(joue.lu(b, id), 'corps', cat(b), { type });
    joue.lancer(b, 'armure-de-mathlann', { sur: ['nef'], option, prises: ['dr-6'] });
    b.setState((s) => ({ battle: { ...s.battle!, combatants: [...s.battle!.combatants] } }));
    expect([pa('marin', 'distance'), pa('marin', 'melee'), pa('nageur', 'distance')]).toEqual([n, 0, 0]);
  });

  it('Fureur de l’océan : la tempête monte par tiers, puis retombe, sans Sort qui la tienne ; Sens des tempêtes la dit (HEPG 46 l.111, l.121)', () => {
    const b = joue.ouvrir('4e', [joue.mage()], false);
    joue.lancer(b, 'fureur-de-l-ocean');
    const a = (minutes: number) => tempeteDuLieu({ ...b.getState(), gameTime: 720 + minutes });
    expect([0, 5, 9, 13].map((m) => a(m)?.temps)).toEqual(['pluie-diluvienne', 'pluie-torrentielle', 'tempete-tropicale', undefined]);
    expect([a(0)?.evolution, a(9)?.evolution, a(0)?.magique, a(0)?.jusquA]).toEqual(['forcit', 'faiblit', undefined, 724]);
    joue.lancer(b, 'sens-des-tempetes');
    expect(b.getState().journal.flatMap((e) => (e.sorte === 'revelation' ? [e.revele.quoi] : []))).toEqual(['tempete']);
  });

  it.each([['linceul-de-brume', []], ['alarme-magique', ['alarme-magique']]])('%s : les Sorts que l’on peut dissiper sont %j (Lustria 35 l.135)', (sort, dissipables) => {
    const b = joue.ouvrir('4e', [joue.mage(), joue.loin()]);
    joue.lancer(b, sort, { sur: [], centre: { x: 20, y: 5 } });
    expect(b.getState().battle!.zones).toHaveLength(1);
    expect(dispellableSpellsOn(b.getState().battle!.combatants, b.getState().battle!.zones!, () => 1, cat(b)).map((x) => x.spellId)).toEqual(dissipables);
  });

  it('Sens des tempêtes, au beau temps : aucune (HEPG 46 l.111)', () => {
    const b = joue.ouvrir('4e', [joue.mage()], false);
    joue.lancer(b, 'sens-des-tempetes');
    expect(b.getState().journal.flatMap((e) => (e.sorte === 'revelation' ? [e.revele.quoi] : []))).toEqual(['aucuneTempete']);
  });

  it.each([[undefined, 'neutre', false], ['dr-5', 'groupe', false], ['dr-8', 'neutre', true]] as const)('Appel des mers, option %s : le wyrm vient au Round suivant, du camp « %s », et demeure : %s (HEPG 46 l.167, l.173)', (option, camp, demeure) => {
    const b = joue.ouvrir('4e', [joue.mage({ jauges: { yenlui: { score: 1 } } } as never), joue.loin()]);
    const wyrm = () => b.getState().battle!.combatants.find((c) => c.creatureId === 'wyrm-des-mers');
    joue.lancer(b, 'appel-des-mers', { prises: option ? [option] : [] });
    expect(wyrm()).toBeUndefined();
    joue.finDuRound(b);
    if (!wyrm()) joue.finDuRound(b);
    expect([wyrm()?.camp, wyrm()?.traits?.some((t) => t.id === 'creature-marine')]).toEqual([camp, true]);
    for (let i = 0; i < 6; i++) joue.finDuRound(b);
    expect(!!wyrm()).toBe(demeure);
  });

  it('Lien avec les poissons : la bête amie se laisse monter, l’hostile se détourne (HEPG 46 l.99)', () => {
    const MARINE = { traits: [{ id: 'creature-marine' }], size: 'grande' } as unknown as Partial<Combatant>;
    const b = joue.ouvrir('4e', [joue.mage(), joue.pion('amie', 'groupe', 6, MARINE), joue.pion('ennemis', 'ennemis', 9, MARINE), joue.loin()]);
    const montables = () => { const s = b.getState(); return mountablesNear(s, s.battle!, s.scene, joue.lu(b, 'mage')).map((m) => m.id); };
    expect(montables()).toEqual([]);
    joue.lancer(b, 'lien-avec-les-poissons', { sur: ['amie'] });
    joue.lancer(b, 'lien-avec-les-poissons', { sur: ['ennemis'] });
    expect([montables(), detourneDe(joue.lu(b, 'ennemis'), joue.lu(b, 'mage'), b.getState().battle!.combatants)]).toEqual([['amie'], true]);
  });
});
