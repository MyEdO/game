/**
 * DES SORTS JETÉS À LA MER : l'Humeur de Manann, l'albatros, le bourbier, les Détroits et les Tourbillons. MDG 02 ; MDG 10 ; MDG 11 ; MDG 13 l.501-537
 */
import { describe, expect, it } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { avecLaPosition } from './compagnies';
import { etatInitialDuJeu } from './etat';
import { apaiserLeCourant, entrerDansLeTourbillon } from './voyageEnMer/perils';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { finalizePortArrivalTo, startFastVoyage } from './voyageEnMer/journee';
import { applyCast } from './combat/resolutionDuSort';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { refusDuLancer } from './combat/incantation';
import { emptyScene } from './monde/scene';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CastResult } from '../engine/magic';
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
import { incantationEnCours } from './etapeDIncantation';

const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, kind: Combatant['kind'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, kind, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { force: 50, 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'heros', 5, { talents: [{ talentId: 'invocation', times: 1 }] as never, ...plus });
const coque = (plus: object = {}) => combattantDeTest({ id: 'nef', label: 'nef', kind: 'heros', bodyShape: 'vehicule', creatureId: 'cogue', pos: { x: 9, y: 5 }, conditions: [], weapons: [], navireDeCampagneUid: 'n', ...plus } as Partial<Combatant>);
const HUMEUR = 'humeur-de-manann';

/** Le navire de campagne à l'Humeur `humeur`, `tous` au combat ou, sans adversaire, le groupe à son bord. */
function enMer(tous: Combatant[], humeur = 0, enCombat = false): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1 }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.kind === 'heros' && !c.creatureId),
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
    const b = enMer([mage(), coque({ navireDeCampagneUid: uid }), pion('marin', 'heros', 9), pion('gob', 'heros', 9, { groups: ['peau-verte'] as never }), pion('loin', 'ennemi', 29)], score, true);
    lancer(b, 'malediction-de-la-mer', { sur: ['nef'] });
    const subis = (id: string) => degatsReduits(lu(b, id), 10, { types: [], magique: false, provenance: 'melee' }, cat(b)).degats;
    expect([subis('marin'), subis('gob'), subis('mage')]).toEqual([degats, 12, 10]);
  });

  it('l’albatros tué, le Moral perd 1d10, l’Humeur 2d10, et la coque peut couler', () => {
    const b = enMer([mage(), coque(), pion('loin', 'ennemi', 29)], 0, true);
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
    const marin = pion('marin', 'heros', 9, { skills: [{ id: 'voile', characteristic: 'force', advances: 30 }, { id: 'ramer', characteristic: 'force', advances: 30 }] as never });
    const b = enMer([marin, mage(), coque({ creatureId, crewIds: ['marin'] }), pion('loin', 'ennemi', 29)], 0, true);
    lancer(b, 'bourbier-vivant', { sur: ['nef'], dr });
    b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf() } }));
    return b;
  };
  const enlisee = (b: Banc) => [navalTestTypeDR(lu(b, 'nef'), 'manoeuvre', cat(b)), effectiveMovement(lu(b, 'nef'), cat(b))];
  const offre = (b: Banc, id = 'marin') => offresDesGestesOfferts(b.getState(), id)[0];
  const couper = (b: Banc, d100: number) => lesDesA(5, d100, () => {
    const { geste } = offre(b);
    b.getState().jouerLeGesteOffert(...(geste.args as [string, string]));
    draineCascade(b.getState, 40);
  });
  it.each(['cogue', 'galere-de-guerre'])('« %s » : l’équipage seul coupe les algues, un Test par Round, jusqu’au BFM + DR du lancer', (creatureId) => {
    const libre = enlisee(enMer([mage(), coque({ creatureId }), pion('loin', 'ennemi', 29)], 0, true));
    const b = embourber(creatureId, 5);
    expect([enlisee(b), offre(b, 'mage'), offre(b)?.refus]).toEqual([[libre[0] - 3, libre[1] - 2], undefined, null]);
    couper(b, 1);
    expect([enlisee(b)[0], offre(b).refus?.motif]).toEqual([libre[0] - 3, 'actionSpent']);
    b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf() } }));
    expect(offre(b).refus?.motif).toBe('gesteOffertJoue');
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
  const HEROS = pion('barreur', 'heros', 1, { skills: [{ id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 30 }] as never, characteristics: { agilite: 30, sociabilite: 40 } as never, talents: [{ talentId: 'invocation', spec: 'manann', times: 1 }] as never });
  const partir = (detroit?: Pick<MapRoute, 'detroit' | 'courantDuDetroit'>, kmDone = 0, fast = false) => {
    const route = { ...carteDeMer.routes[0], ...detroit };
    const b = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), graine: 4, desFixes: true, etat: {
      party: [{ ...HEROS, id: 'mage' }], scene: emptyScene('port-a', 2, 2), worldMap: { ...carteDeMer, routes: [route] },
      ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }), gameTime: 160 * 1440 + 480, lastUpkeepDay: 160,
      vessel: { uid: 'n', vehicleId: 'cogue', jauges: moralDeTest(), daysToEvent: 9 },
    } });
    b.getState().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour', fast });
    if (kmDone) b.setState((s) => ({ travelPlan: { ...s.travelPlan!, kmDone } }));
    return b;
  };
  /** Mène la journée jusqu'au Test de Navigation ; ce que le courant a fait des milles, et les DR qu'il retire. */
  const auTest = (b: Banc) => {
    for (let i = 0; i < 40; i++) {
      const c = b.getState().pendingCascade;
      const etape = c?.participants[c.cursor];
      if (!etape || etape.kind === 'merProgressionNavigation') return [b.getState().travelPlan!.kmDone, (etape?.modsDR ?? []).reduce((n, m) => n + m.dr, 0)];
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

  // MDG 13 l.507 ; MDG 15 l.25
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
