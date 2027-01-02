/**
 * LE TEST DE BARRE (`testDeBarre.ts`) : derrière chaque Test de Navigation pour diriger une coque à safran, la Force du même barreur.
 * MSRC 39 l.57 ; MDG 72 l.9-15 ; LDB 18 l.344
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { setCadence } from '../engine/cadence';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { Combatant, NavalTraitRef } from '../engine/types';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { startCascade } from './cascade';
import { avanceEtapeCascade, retenirLesParticipants } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { runFlow } from './effets/effets';
import { inscritAuRole, type CascadeStep } from './pendings/cascade';
import { buildRiverDayCascade, subirLePeril } from './riverVoyageFlow';
import { manoeuvrerParLeBarreur } from './shipManeuver';
import type { MapRoute, WorldMap } from './worldMap';
import { t } from '../i18n';
import { buildVoyageCrewStep } from './voyageEnMer/equipage';
import { croiserLePeril } from './voyageEnMer/gestionDesPerils';
import { etapesDeLaCrise } from './voyageEnMer/jour';
import { reglerLeVirage } from './combat/manoeuvreDuNavire';
import { jouerLesTourbillons } from './combat/tourbillon';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); setCadence('manuel'); });
afterEach(() => { vi.restoreAllMocks(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const SAFRAN: NavalTraitRef[] = [{ id: 'safran' }];
const CARACTERISTIQUES = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

/** Un marin de Force 30, de Navigation 50 (`augmentations` à 10), de Natation 30. */
const marin = (id: string, augmentations = 10, plus: Partial<Combatant> = {}): Combatant => ({
  ...combattantDeTest({ id, label: id, camp: 'groupe', characteristics: CARACTERISTIQUES, wounds: blessuresDeBase(12), pos: { x: 5, y: 5 } }),
  skills: ['chaland', 'cogue', 'barge'].map((spec) => ({ id: 'voile', spec, characteristic: 'agilite', advances: augmentations })), ...plus,
} as Combatant);
const heros = (id: string) => get().party.find((h) => h.id === id)!;

/** Les dés naturels que le banc pose, par genre d'étape ; tout autre dé vaut `autre`. */
type Des = Partial<Record<string, number>>;
/** Joue la cascade ouverte, chaque dé posé à `des` ; rend les étapes jouées à leur validation. */
function jouer(des: Des, autre = 50): CascadeStep[] {
  const jouees: CascadeStep[] = [];
  for (let n = 0; get().pendingCascade; n++) {
    if (n > 60) throw new Error('cascade sans fin');
    const p = get().pendingCascade!;
    const { id } = p.participants[p.cursor];
    avanceEtapeCascade(get, (e) => (e.table || e.de ? undefined : des[e.kind] ?? autre), undefined, () => {
      const c = get().pendingCascade;
      const e = c?.participants.find((s) => s.id === id);
      if (e) jouees.push(structuredClone(e));
    });
  }
  return jouees;
}
const genres = (etapes: readonly CascadeStep[]) => etapes.map((e) => e.kind);
const BARRE = 'testDeBarre';
const dRReussi = 5; // Force 30 : +3 DR
const echecNormal = 45; // −1 DR
const stupefiant = 98; // −6 DR
const impressionnant = 84; // −5 DR
const maladresse = 44; // −1 DR, un double
const navigationManquee = 62; // Navigation 50 : −1 DR

const coque = (id: string, upgrades: NavalTraitRef[] | undefined, plus: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', pos: { x: 5, y: 5 }, conditions: [], weapons: [], wounds: blessuresDeBase(40), upgrades, ...plus });

describe('la barre d’un seul barreur, au combat', () => {
  /** Ouvre la manœuvre du navire que servent `equipage`, viré de deux crans. */
  function manoeuvrer(equipage: Combatant[], upgrades: NavalTraitRef[] | undefined = SAFRAN, party = equipage): void {
    set({
      battle: { combatants: [coque('ship', upgrades, { crewIds: equipage.map((c) => c.id) }), ...equipage], order: ['ship'], turn: 0, log: [] } as never,
      party, facing: { ship: 'N' }, scene: null as never, pendingCascade: null,
    });
    manoeuvrerParLeBarreur(get, set, 'ship', 2);
  }
  const cap = () => get().facing.ship;
  const auCombat = (id: string) => get().battle!.combatants.find((c) => c.id === id)!;

  it('le barreur choisi à la place du proposé jette aussi la Force', () => {
    manoeuvrer([marin('a'), marin('b', 40)]);
    retenirLesParticipants(get, ['a']);
    expect(jouer({ [BARRE]: dRReussi }).map((e) => [e.kind, e.actorId])).toEqual([['manoeuvre-du-barreur', 'a'], [BARRE, 'a']]);
  });

  it('Navigation −1 et Force +3 : la somme réussit, le navire vire', () => {
    manoeuvrer([marin('a')]);
    const [navigation, barre] = jouer({ 'manoeuvre-du-barreur': navigationManquee, [BARRE]: dRReussi });
    expect([navigation.result?.sl, navigation.result?.success, barre.result?.sl]).toEqual([-1, false, 3]);
    expect(cap()).toBe('E');
  });

  it('la conséquence attend la Force : rien ne vire à la Navigation seule', () => {
    manoeuvrer([marin('a')]);
    avanceEtapeCascade(get, () => 1);
    expect([cap(), get().pendingCascade!.participants.map((e) => e.kind)]).toEqual(['N', ['manoeuvre-du-barreur', BARRE]]);
    avanceEtapeCascade(get, () => echecNormal);
    expect(cap()).toBe('E');
  });

  it('sous le seuil du Stupéfiant et sans double, personne ne tombe', () => {
    manoeuvrer([marin('a')]);
    expect(jouer({ 'manoeuvre-du-barreur': 45, [BARRE]: impressionnant })[1].result?.sl).toBe(-5);
    expect(get().battle!.log.some((l) => l.entree.sorte === 'narration')).toBe(false);
  });

  it('un échec normal de la Force ne change rien ; une Navigation réussie ne se perd pas', () => {
    manoeuvrer([marin('a')]);
    jouer({ 'manoeuvre-du-barreur': navigationManquee, [BARRE]: echecNormal });
    expect(cap()).toBe('N');
    manoeuvrer([marin('a')]);
    jouer({ 'manoeuvre-du-barreur': 45, [BARRE]: echecNormal });
    expect(cap()).toBe('E');
  });

  it.each([['à −6', stupefiant, -6], ['sur un double', maladresse, -1]])('la Force ratée %s : la chute se dit après la manœuvre, puis le barreur nage et sort du combat', (_echec, jet, dr) => {
    manoeuvrer([marin('a')]);
    const etapes = jouer({ 'manoeuvre-du-barreur': 45, [BARRE]: jet, lutteContreLaNoyade: 1 });
    expect(etapes[1].result?.sl).toBe(dr);
    expect(genres(etapes)).toEqual(['manoeuvre-du-barreur', BARRE, 'lutteContreLaNoyade']);
    expect(etapes[2]).toMatchObject({ actorId: 'a', teste: { skill: { id: 'natation' } }, difficulty: 'intermediaire' });
    expect(cap()).toBe('E');
    const log = get().battle!.log.map((l) => l.entree);
    const chute = log.findIndex((e) => e.sorte === 'narration' && e.texte === t('step.testDeBarre.chute', { nom: 'a' }));
    expect(chute).toBeGreaterThan(log.findIndex((e) => e.sorte === 'geste'));
    const tombe = auCombat('a');
    expect([tombe.activeEffects ?? [], tombe.exitReason, tombe.wounds.current]).toEqual([[], 'parDessusBord', 12]);
  });

  it('au combat, chaque Natation ratée coûte une Blessure ; inconscient, un matelot du même camp plonge, jamais l’adversaire', () => {
    const nageur: Pick<Combatant, 'skills'> = { skills: [{ id: 'natation', characteristic: 'force', advances: 10 }] };
    const adverse = marin('z', 10, { ...nageur, camp: 'ennemis', characteristics: { ...CARACTERISTIQUES, force: 90 } });
    manoeuvrer([marin('a', 10, { wounds: blessuresDeBase(1) }), marin('b', 10, nageur)], SAFRAN);
    get().battle!.combatants.push(adverse);
    retenirLesParticipants(get, ['a']);
    let rounds = 0;
    const nageurs: (string | undefined)[] = [];
    for (; get().pendingCascade && rounds < 12; rounds++) {
      const p = get().pendingCascade!;
      const e = p.participants[p.cursor];
      if (e.kind === 'lutteContreLaNoyade') nageurs.push(e.actorId);
      avanceEtapeCascade(get, (x) => (x.kind === BARRE ? stupefiant : x.kind === 'lutteContreLaNoyade' && nageurs.length < 2 ? 99 : 1));
    }
    expect(nageurs).toEqual(['a', 'b']);
    expect([auCombat('a').exitReason, auCombat('a').dead ?? false, auCombat('b').exitReason]).toEqual(['parDessusBord', false, undefined]);
  });

  it('seul à bord, le barreur sans connaissance meurt noyé et ne quitte pas la rencontre vivant', () => {
    manoeuvrer([marin('a', 10, { wounds: blessuresDeBase(1), fate: 0 })]);
    jouer({ 'manoeuvre-du-barreur': 45, [BARRE]: stupefiant, lutteContreLaNoyade: 99 });
    expect([auCombat('a').dead, auCombat('a').exitReason]).toEqual([true, undefined]);
  });

  it('au cœur 5e, la somme se juge aussi', () => {
    banc.recomposer(composer(bibliothequeDe(get().catalogue), { regles: {}, coeur: '5e' }));
    const issue = (force: number) => {
      manoeuvrer([marin('a')]);
      const [navigation] = jouer({ 'manoeuvre-du-barreur': 55, [BARRE]: force });
      return [navigation.result?.success, cap()];
    };
    expect(issue(99)).toEqual([false, 'N']);
    expect(issue(2)).toEqual([false, 'E']);
  });

  it('la coque que mène l’IA jette la Force sans fenêtre', () => {
    imposerLesD100(navigationManquee, dRReussi);
    manoeuvrer([marin('a', 10, { camp: 'neutre' })], SAFRAN, []);
    expect(get().pendingCascade).toBeNull();
    expect(get().battle!.log.filter((l) => l.entree.sorte === 'jet')).toHaveLength(2);
    expect(cap()).toBe('E');
  });

  it('sans safran, un seul dé, et la même manœuvre', () => {
    imposerLesD100(navigationManquee, dRReussi);
    manoeuvrer([marin('a', 10, { camp: 'neutre' })], [], []);
    expect(get().battle!.log.filter((l) => l.entree.sorte === 'jet')).toHaveLength(1);
    expect(cap()).toBe('N');
  });

  it('la manœuvre d’un équipage : la Force du timonier se joue, et le navire ne vire qu’après', () => {
    const party = [marin('t', 10, { shipRole: 'timonier' })];
    set({
      battle: { combatants: [coque('ship', SAFRAN, { crewIds: ['t'] }), ...party], order: ['t'], turn: 0, acted: false, log: [] } as never,
      party, facing: { ship: 'N' }, scene: null as never, pendingCascade: null,
    });
    get().manoeuvrerLeNavire('t');
    reglerLeVirage(get, set, 2);
    avanceEtapeCascade(get, () => 1);
    expect([cap(), genres(get().pendingCascade!.participants)]).toEqual(['N', ['manoeuvreDuNavire', BARRE]]);
    avanceEtapeCascade(get, () => dRReussi);
    expect(cap()).toBe('E');
  });

  it.each([['au centre', { x: 5, y: 5 }, 'tourbillon-evasion'], ['au bord', { x: 9, y: 5 }, 'tourbillon-manoeuvre']])('dans un tourbillon, %s, la Force accompagne la barre', (_ou, centre, kind) => {
    const party = [marin('a')];
    set({
      battle: {
        combatants: [coque('ship', SAFRAN, { crewIds: ['a'] }), ...party], order: ['a'], turn: 0, log: [],
        zones: [{ id: 'z', label: 'Tourbillon', tiles: Array.from({ length: 121 }, (_, i) => ({ x: i % 11, y: Math.floor(i / 11) })), tourbillon: { id: 'rotation-lente', centre } }],
      } as never, party, facing: { ship: 'N' }, scene: emptyScene('mer', 12, 12), pendingCascade: null,
    });
    jouerLesTourbillons(get, set);
    expect(genres(jouer({}, 1)).slice(0, 2)).toEqual([kind, BARRE]);
  });

  it('au choc, le DR de la Force entre dans celui de la barre', () => {
    const blessures = (upgrades: NavalTraitRef[] | undefined, force: number) => {
      const barreur = marin('a');
      set({
        battle: { combatants: [
          coque('ship', upgrades, { creatureId: 'cogue', crewIds: ['a'], characteristics: { ...CARACTERISTIQUES, endurance: 45 }, wounds: blessuresDeBase(80) }),
          coque('other', undefined, { creatureId: 'knarr', pos: { x: 8, y: 5 }, characteristics: { ...CARACTERISTIQUES, endurance: 40 }, wounds: blessuresDeBase(80) }), barreur,
        ], order: ['a'], turn: 0, log: [] } as never, party: [barreur], facing: { ship: 'E', other: 'O' }, scene: null as never, pendingCascade: null,
      });
      get().avancerLeNavire('ship', 5);
      jouer({ 'choc-manoeuvre': 41, [BARRE]: force });
      return get().battle!.combatants.find((c) => c.id === 'other')!.wounds.current;
    };
    const nu = blessures(undefined, dRReussi);
    expect(blessures(SAFRAN, echecNormal)).toBe(nu);
    expect(blessures(SAFRAN, dRReussi)).toBeLessThan(nu);
  });
});

describe('la barre d’un équipage', () => {
  const noeud = {
    kind: 'test', reussite: EMPTY_FLOW, echec: EMPTY_FLOW,
    test: { crewTestType: 'manoeuvre', difficulty: 'intermediaire', stake: { key: { dataset: 'voyage', kind: 'equipage-affaler-ouragan', entryId: 'ouragan', entryCategory: 'effectTableRows' } } },
  };
  const drapeau = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
  /** Le navire de campagne en mer, mené par `party`, ses inscrits `crew`. */
  function prendreLaMer(party: Combatant[], upgrades: NavalTraitRef[] = SAFRAN, crew: { role: string; count: number }[] = []): void {
    set({
      party, battle: null, worldMap: carteDeMer, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), travelPlan: null, pendingCascade: null, suspendedCascades: [], journal: [], gameTime: 8 * 60,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), wounds: { current: 50, max: 50 }, upgrades, crew },
    } as never);
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
  }
  const timonier = marin('t', 10, { shipRole: 'timonier' });
  const capitaine = marin('c', 10, { shipRole: 'capitaine' });
  const ouvrir = (test = noeud) => runFlow(get, set, test as unknown as Flow, 'Manœuvre');
  /** Le DR du Test d'équipage, à la Navigation seule puis la Force au dé `force` passée ; la réparation temporaire garde la fenêtre ouverte. */
  const totaux = (force: number): (number | undefined)[] => {
    const bande = () => get().pendingCascade!.participants.find((e) => e.kind === 'testDEquipage')!.result?.sl;
    set({ vessel: { ...get().vessel!, conditions: [{ id: 'reparation-temporaire', value: 1 }] } } as never);
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
    ouvrir();
    avanceEtapeCascade(get, () => 45);
    const seule = bande();
    avanceEtapeCascade(get, () => force);
    return [seule, bande()];
  };

  it('la Force se pose sur la rangée du timonier, rôle essentiel compté double', () => {
    prendreLaMer([timonier, capitaine], SAFRAN, [{ role: 'cuisinier', count: 40 }]);
    const [seule, avecLaForce] = totaux(dRReussi);
    expect(avecLaForce! - seule!).toBe(6);
  });

  it('sans timonier, aucune Force', () => {
    prendreLaMer([capitaine]);
    ouvrir();
    expect(genres(jouer({}))).not.toContain(BARRE);
  });

  it('le timonier inscrit au bord jette comme porteur du monde', () => {
    prendreLaMer([capitaine], SAFRAN, [{ role: 'timonier', count: 1 }]);
    ouvrir();
    const etapes = jouer({ [BARRE]: dRReussi });
    expect(etapes.find((e) => e.kind === 'testDEquipage')!.participants!.map((r) => r.id)).toContain(inscritAuRole('timonier'));
    expect(etapes.find((e) => e.kind === BARRE)).toMatchObject({ worldOwner: true, result: { sl: expect.any(Number) } });
  });

  it('la suite du Flow se joue après la Force', () => {
    prendreLaMer([timonier]);
    ouvrir({ kind: 'sequence', etapes: [noeud, drapeau('suite')] } as never);
    avanceEtapeCascade(get, () => 45);
    expect(genres(get().pendingCascade!.participants)).toEqual(['testDEquipage', BARRE]);
    expect(get().flags.suite).toBeFalsy();
    jouer({});
    expect(get().flags.suite).toBeTruthy();
  });

  it('un Test d’équipage qui ne dirige pas (affaler) n’appelle aucune Force', () => {
    prendreLaMer([timonier, capitaine]);
    ouvrir({ ...noeud, test: { ...noeud.test, crewTestType: 'affaler' } });
    expect(genres(jouer({}))).not.toContain(BARRE);
  });

  it('la progression du jour n’appelle aucune Force ; l’évitement d’un péril, si', () => {
    prendreLaMer([timonier, marin('v', 10, { shipRole: 'vigie' })]);
    startCascade(get, set, { title: t('jet.test'), purpose: 'test', steps: [buildVoyageCrewStep(get, 'progression', 'equipage-progression')!] });
    avanceEtapeCascade(get, () => 1);
    expect(genres(get().pendingCascade?.participants ?? [])).not.toContain(BARRE);
    set({ pendingCascade: null });
    croiserLePeril(get, set, get().travelPlan!.vehicle!, get().catalogue['sea-perils.json'].hazards[0].id);
    expect(genres(jouer({}, 1)).slice(0, 3)).toEqual(['equipage-reperage-du-peril', 'equipage-evitement-du-peril', BARRE]);
  });

  it('dans un tourbillon, le barreur tombé nage à la Difficulté du tourbillon', () => {
    prendreLaMer([timonier]);
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { kind: 'tourbillon', whirlpoolId: 'maelstrom', need: 999, progress: 0, label: 'Maelström' } } } });
    startCascade(get, set, { title: t('jet.test'), purpose: 'test', steps: [etapesDeLaCrise(get)[0]] });
    const nage = jouer({ [BARRE]: stupefiant, lutteContreLaNoyade: 1 }).find((e) => e.kind === 'lutteContreLaNoyade')!;
    expect(nage).toMatchObject({ actorId: 't', teste: { skill: { id: 'natation' } }, difficulty: get().catalogue['sea-perils.json'].tourbillonSwim.test.difficulty });
  });
});

describe('la barre d’une descente', () => {
  const route: MapRoute = { id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 45, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0 };
  const carte = { id: 'm', label: 'Le Reik', places: [{ id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } }, { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } }], routes: [route] } as WorldMap;
  /** Descend le Reik, l'étape `kind` du jour ouverte seule, sous le vent `vent`. */
  function descendre(party: Combatant[], upgrades = SAFRAN, vent: { windForce?: string; windDir?: string } = {}) {
    set({ party, battle: null, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), pendingCascade: null, suspendedCascades: [], journal: [], worldMap: carte, vessel: null } as never);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), route, 'barge-fluviale')!;
    plan.vehicle!.upgrades = upgrades;
    set({ travelPlan: { ...plan, river: { ...plan.river, ...vent } } as never });
    return buildRiverDayCascade(get, set, route).steps;
  }
  const ouvrir = (steps: ReturnType<typeof descendre>, kind: string) =>
    startCascade(get, set, { title: t('jet.test'), purpose: 'test', steps: steps.filter((s) => s.kind === kind) });

  it('la Navigation du jour : Force réussie, le bateau ne dérive plus', () => {
    const derive = (force: number) => {
      ouvrir(descendre([marin('a')]), 'fleuveNavigation');
      jouer({ fleuveNavigation: 62, [BARRE]: force });
      return get().travelPlan!.river!.day!.forceDrift;
    };
    expect(derive(echecNormal)).toBe(true);
    expect(derive(dRReussi)).toBe(false);
  });

  it('chavirage et gréement n’appellent aucune Force ; le louvoyage, si', () => {
    const duVent = (windDir: string, kind: string) => {
      ouvrir(descendre([marin('a')], SAFRAN, { windForce: windDir === 'cote-fort' ? 'fort' : 'tres-fort', windDir: windDir === 'cote-fort' ? 'cote' : windDir }), kind);
      return genres(jouer({}, 1)).filter((k) => k === kind || k === BARRE);
    };
    expect(duVent('cote', 'fleuveChavirage')).toEqual(['fleuveChavirage']);
    expect(duVent('contraire', 'fleuveGreement')).toEqual(['fleuveGreement']);
    expect(duVent('cote-fort', 'fleuveVirementDeBord')).toEqual(['fleuveVirementDeBord', BARRE]);
  });

  it('la réparation temporaire ne teste qu’une fois, après la Force', () => {
    const steps = descendre([marin('a')]);
    poserSurLaCoqueDuTrajet(banc, 'reparation-temporaire');
    ouvrir(steps, 'fleuveNavigation');
    avanceEtapeCascade(get, () => 45);
    avanceEtapeCascade(get, () => dRReussi);
    const { participants } = get().pendingCascade!;
    expect(genres(participants)).toEqual(['fleuveNavigation', BARRE, 'fleuve-reparation-temporaire']);
    expect(participants[0].modsDR, 'la ligne de la Navigation nomme le safran').toContainEqual(expect.objectContaining({ dr: 3, ref: { category: 'navalTraits', id: 'safran' } }));
  });

  it('un péril s’évite à la Navigation accompagnée de la Force', () => {
    descendre([marin('a')]);
    const { id } = get().catalogue['river-perils.json'].perils.find((p) => p.kind === 'navigation' && p.echec)!;
    subirLePeril(get, set, id);
    expect(genres(jouer({}, 1)).slice(0, 2)).toEqual(['fleuvePerilNavigation', BARRE]);
  });

  describe('par-dessus bord', () => {
    const tomber = (natation: number, party = [marin('a')]) => {
      ouvrir(descendre(party), 'fleuveNavigation');
      const pv: number[] = [];
      const des: Des = { [BARRE]: stupefiant, lutteContreLaNoyade: natation, fleuveNavigation: 45 };
      const etapes: CascadeStep[] = [];
      for (let n = 0; get().pendingCascade && n < 8; n++) {
        const p = get().pendingCascade!;
        etapes.push(p.participants[p.cursor]);
        avanceEtapeCascade(get, (e) => des[e.kind] ?? 1);
        pv.push(heros('a').wounds.current);
      }
      return { etapes, pv };
    };

    it('la Natation réussie le ramène à bord, sans une Blessure, et l’eau l’expose', () => {
      const { etapes, pv } = tomber(1);
      expect(genres(etapes)).toEqual(['fleuveNavigation', BARRE, 'expositionHydrique', 'lutteContreLaNoyade']);
      expect(new Set(pv)).toEqual(new Set([12]));
      expect((heros('a').activeEffects ?? []).filter((e) => e.suffocates)).toEqual([]);
    });

    it('chaque Natation ratée coûte une Blessure, pas la vie, et le Round suivant s’ouvre', () => {
      const { etapes, pv } = tomber(99);
      expect(genres(etapes).slice(3)).toEqual(Array.from({ length: 5 }, () => 'lutteContreLaNoyade'));
      expect(pv.slice(2)).toEqual([12, 11, 10, 9, 8, 7]);
      expect(heros('a').dead).toBeFalsy();
    });
  });
});

it('sous un catalogue où le Trait ne demande rien, aucune Force', () => {
  const cat = get().catalogue;
  const livre = livreDe(cat);
  banc.recomposer(catalogueDeTest({ ...livre, 'naval-traits.json': livre['naval-traits.json']!.map((x) => ({ ...x, testDeBarre: undefined })) } as typeof livre));
  const a = marin('a');
  set({ battle: { combatants: [coque('ship', SAFRAN, { crewIds: ['a'] }), a], order: ['ship'], turn: 0, log: [] } as never, party: [a], facing: { ship: 'N' }, scene: null as never, pendingCascade: null });
  manoeuvrerParLeBarreur(get, set, 'ship', 2);
  expect(genres(jouer({}))).toEqual(['manoeuvre-du-barreur']);
});
