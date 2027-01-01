/**
 * Un véhicule sous la surface, sans code qui le nomme : plonger, avancer, remonter, qui l'atteint, sa coque sous la pression, sa
 * traversée par pas de dix minutes. DPG 30 l.107-119 ; MDG 69 l.15 ; MDG 82 l.17 ; #7491
 */
import { libelleDAltitude } from '../hote/etatsEnPuces';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { MINUTES_PER_DAY } from '../engine/clock';
import { rangeBandId } from '../engine/modificateursDAttaque';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etatDeLaJauge } from '../engine/jauges';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import type { Combatant } from '../engine/types';
import { bord } from '../hote/bord';
import { fixtureText } from '../i18n/fixtureText';
import { garanti } from '../lib/garanti';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { offresDeLActif } from './verbesDeLaBarre';
import { planEnMer } from './aubeDeVoyage.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade, draineEtapes } from './cascade.testkit';
import { humanizeRefus } from './codex/refus';
import { applyLeafOps } from './effets/ops';
import { attackPlan } from './combat/resolution';
import { castTargetBlock } from './combat/incantation';
import { finalizeBattle } from './combat/victoire';
import { runEnemyAI } from './combat/tourDeLIA';
import { donnerUnTourNeuf, MELEE } from './combatDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { type Scene } from './monde/scene';
import { motifDeSeparation, poserLAltitude } from './monde/shipPostes';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { millesDeCroisiere } from './voyageEnMer/traversee';
import { persistHullWounds } from './voyageEnMer/coque';
import { propulsionEnJeu } from './conseilDeBord';
import { manoeuvrerParLeBarreur } from './shipManeuver';
import { sortDeTest } from './sortDeTest.testkit';
import { placeAPrendre } from './stationABord';
import { batteryBlock } from './apercusDuCiblage';
import type { MapRoute, WorldMap } from './worldMap';
import { manoeuvreEnCours } from './equipageEnCombat.testkit';
import { emptyScene } from './monde/sceneNeuve';

const [NAUTILE, NEF, CANON, TORPILLE] = ['nautile-de-test', 'nef-de-test', 'canon-de-test', 'torpille-de-test'];
const SURE = 90;
const LIVRE = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc(SANS_DEROUTE)));
const navire = (id: string) => ({
  ...vehiculeDuLivreDeTest(id), manoeuvre: 0, hull: { char: { endurance: 40, B: 300 }, bodyShape: 'vehicule' as const },
  ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 6, crew: 1 }],
});
const TRAIT = sortDeTest('trait-de-plongee', { missile: true, damage: 4, range: { kind: 'distance', value: 200, unite: 'm' }, target: { kind: 'count', n: 1 }, effects: { kind: 'sequence', etapes: [] } });
const PIECE = garanti(LIVRE['siege-engines.json']!.find((e) => e.id === 'baliste'), 'baliste', 'pièce livrée');
const CAT = catalogueDeTest({
  ...LIVRE,
  'spells.json': [...LIVRE['spells.json']!, TRAIT],
  'siege-engines.json': [...LIVRE['siege-engines.json']!, { ...PIECE, id: CANON, label: 'Canon' }, { ...PIECE, id: TORPILLE, label: 'Torpille', sousLEau: true as const }],
  'vehicles.json': [...LIVRE['vehicles.json']!, navire(NEF), {
    ...navire(NAUTILE), voies: [{ voie: { id: 'maritime' } }, { voie: { id: 'sous-marin' }, m: 2 }], profondeurSure: SURE, reserve: { id: 'air' },
  }],
} as LivreDeTest);

const DEPART = 480;
const MER: MapRoute = { a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, perilDie: 0, id: 'mer', modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' };
const CARTE: WorldMap = {
  id: 'm', label: 'Eaux', routes: [MER],
  places: [{ id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } }, { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } }],
};
const postes = (engin: string) => [{ engin: { id: engin }, side: 'tribord' as const }];
interface Mise { altitude?: number; piece?: string; adverse?: { type?: string; altitude?: number; piece?: string; pos?: { x: number; y: number } } }
/** Une mer de 24 cases : la coque du groupe en (10, 10) au cap E, l'adverse en (10, 13), un rocher émergé en (20, 10). */
const scene = ({ altitude, piece, adverse: a = {} }: Mise): Scene => {
  const tiles = Array.from({ length: 576 }, () => 'eau');
  tiles[10 * 24 + 20] = 'herbe';
  return {
    ...emptyScene('s', 24, 24, CAT), metresPerTile: 4, layers: [{ z: 0, tiles }],
    entities: [
      { id: 'coque', kind: 'personnage', vehicule: { id: NAUTILE }, pos: { x: 10, y: 10 }, facing: 'E', ...(altitude ? { altitude } : {}), ...(piece ? { postes: postes(piece) } : {}) },
      { id: 'adverse', kind: 'personnage', vehicule: { id: a.type ?? NEF }, pos: a.pos ?? { x: 10, y: 13 }, facing: 'O', equipage: personnagesDeScene('corsaire'), ...(a.altitude ? { altitude: a.altitude } : {}), ...(a.piece ? { postes: postes(a.piece) } : {}) },
      { id: 'corsaire', kind: 'personnage', creature: { id: 'gobelin' }, pos: a.pos ?? { x: 10, y: 13 } },
    ],
    encounters: [{ id: 'enc', members: [
      { entityId: { id: 'adverse' }, camp: 'ennemis' }, { entityId: { id: 'corsaire' }, camp: 'ennemis' }, { entityId: { id: 'coque' }, camp: 'groupe', navireDeCampagne: true },
    ] }],
  };
};

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);
const lu = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const trajet = (): Combatant => garanti(get().travelPlan?.vehicle, 'trajet', 'coque du trajet');
const air = (c: Pick<Combatant, 'jauges'>): number => etatDeLaJauge(c.jauges, entreeDe('jauges', 'air', CAT)!).score;
const heure = (): number => get().gameTime - DEPART;
const perdues = (): number[] => get().party.map((h) => h.wounds.max - h.wounds.current);

function armer(mise: Mise = {}, n = 60): void {
  banc = ouvrirLeBanc({ catalogue: CAT });
  get().lancerLaScene(scene(mise));
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 2).map((h) => ({ ...h, skills: [...h.skills, { id: 'metier', spec: 'ingenieur', characteristic: 'dexterite' as const, advances: 20 }] })), battle: null, travelPlan: null, worldMap: CARTE, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
    gameTime: DEPART, lastUpkeepDay: 0, lastNightDay: 0, vessel: { uid: 'nef-1', vehicleId: NAUTILE, jauges: { ...moralDeTest(), air: { score: n } } },
  });
}
function combattre(mise: Mise = {}, n?: number): void {
  armer(mise, n);
  get().lancerLeCombat('enc', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  donnerUnTourNeuf(banc, 'coque', { movedPreAction: false });
}
const finDuRound = (): void => { franchirLeRound(banc, ['coque']); lancerLeRoundDu(banc); donnerUnTourNeuf(banc, 'coque', { movedPreAction: false }); };
const offertes = (): string[] => {
  const s = get();
  return offresDeLActif({ scene: s.scene, active: lu('coque'), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.gate.ok).map((o) => o.actionId).filter((id) => id === 'plongee' || id === 'remontee');
};
const altitudes = () => ['coque', ...get().party.map((h) => h.id)].map((id) => lu(id).altitude);

beforeEach(() => armer());

describe('plonger et remonter en bataille (DPG 30 l.107-115)', () => {
  it('l’ordre coûte l’Action et prend effet en fin de Round ; la coque avance à M2, puis remonte', () => {
    combattre();
    expect([offertes(), propulsionEnJeu(get, lu('coque')).m]).toEqual([['plongee'], 6]);
    get().plonger();
    expect([get().battle!.acted, ...altitudes(), offertes()]).toEqual([true, undefined, undefined, undefined, []]);
    finDuRound();
    expect([...altitudes(), propulsionEnJeu(get, lu('coque')).m, offertes()]).toEqual([-SURE, -SURE, -SURE, 2, ['plongee', 'remontee']]);
    expect(faitsDe(get().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'jauge' && f.jauge === 'altitude')).toMatchObject([{ valeur: -SURE, total: -SURE }]);
    get().remonter();
    expect(lu('coque').altitude).toBe(-SURE);
    finDuRound();
    expect([...altitudes(), propulsionEnJeu(get, lu('coque')).m, get().battle!.profondeurs]).toEqual([undefined, undefined, undefined, 6, undefined]);
  });

  it.each([['à la surface', undefined, 3], ['sous l’eau', -SURE, 1]])('sa manœuvre réussie, %s, l’avance de son Mouvement', (_nom, altitude, cases) => {
    combattre({ altitude });
    const { x, y } = lu('coque').pos!;
    lesDesA(5, 30, () => { manoeuvrerParLeBarreur(get, set, 'coque', 0); draineCascade(get); });
    expect(lu('coque').pos).toMatchObject({ x: x + cases, y });
  });

  it('nul ne monte à bord d’une coque en plongée', () => {
    combattre({ altitude: -SURE, adverse: { pos: { x: 11, y: 10 } } });
    const station = entreeDe('stations', 'pont', CAT)!;
    const place = () => placeAPrendre(get(), get().battle!, get().scene, lu('corsaire'), { vehicule: lu('coque'), station }, CAT);
    expect(place()).toEqual({ refus: { motif: 'coqueEnPlongee', qui: 'nautile-de-test' } });
    poserLAltitude(get().battle!.combatants, lu('coque'), 0);
    expect(place()).not.toHaveProperty('refus');
  });

  it.each([
    ['une terre sous la coque', () => { lu('coque').pos = { x: 20, y: 10 }; }, { motif: 'sansEauSousLaCoque', qui: 'nautile-de-test' }],
    ['un ennemi sur le pont', () => { lu('coque').crewIds = [...lu('coque').crewIds!, 'corsaire']; }, { motif: 'pontOccupe' }],
    ['des lignes d’abordage', () => set({ battle: { ...get().battle!, amarrages: [{ coque: 'coque', cible: 'adverse', cordes: [], reunies: true }] } }), { motif: 'navireAmarre' }],
  ])('%s refuse la plongée, avec sa raison, sans prendre l’Action', (_nom, poser, raison) => {
    combattre();
    poser();
    get().plonger();
    expect([get().refus?.raison, get().battle!.acted, get().battle!.profondeurs]).toMatchObject([raison, false, undefined]);
  });

  it('un navire que sa voie ne porte pas sous l’eau n’a pas l’offre', () => {
    combattre();
    lu('coque').creatureId = NEF;
    expect(offertes()).toEqual([]);
    get().plonger();
    expect([get().refus?.raison, get().battle!.acted]).toEqual([{ motif: 'notAtHelm' }, false]);
  });

  it('elle passe sous une coque de surface, et remonte à la place libre la plus proche', () => {
    combattre({ altitude: -SURE });
    const { x, y } = lu('adverse').pos!;
    lu('coque').pos = { x, y };
    get().remonter();
    finDuRound();
    expect(lu('coque').altitude).toBeUndefined();
    expect(lu('coque').pos).not.toMatchObject({ x, y });
    expect(lu('adverse').pos).toMatchObject({ x, y });
  });

  it('un effet la ramène à la surface sur-le-champ, son ordre oublié', () => {
    combattre({ altitude: -SURE });
    get().plonger();
    applyLeafOps(get, set, lu('coque'), { type: 'ops', on: 'target', ops: [{ op: 'remonterEnSurface' }] }, { auteurId: null, idNeuf: get().forgerUnId, catalogue: CAT });
    expect([lu('coque').altitude, get().battle!.profondeurs?.coque]).toEqual([undefined, undefined]);
    finDuRound();
    expect(lu('coque').altitude).toBeUndefined();
  });
});

describe('ce que l’eau sépare (DPG 30 l.115)', () => {
  const EAU = 'enPlongee';
  it.each([
    ['surface vers surface', undefined, undefined, CANON, undefined],
    ['surface vers plongée', undefined, -SURE, CANON, EAU],
    ['plongée vers surface', -SURE, undefined, CANON, EAU],
    ['plongée vers plongée', -SURE, -SURE, CANON, EAU],
    ['surface vers plongée, sous l’eau', undefined, -SURE, TORPILLE, undefined],
    ['plongée vers surface, sous l’eau', -SURE, undefined, TORPILLE, undefined],
    ['plongée vers plongée, sous l’eau', -SURE, -SURE, TORPILLE, undefined],
    ['plongée vers vol, sous l’eau', -SURE, 90, TORPILLE, EAU],
  ])('%s', (_nom, moi, lui, piece, attendu) => {
    combattre({ altitude: moi, piece });
    poserLAltitude(get().battle!.combatants, lu('adverse'), lui ?? 0);
    const poste = garanti(lu('coque').postes?.[0], piece, 'pièce montée');
    expect(motifDeSeparation(get().battle!.combatants, lu('coque'), lu('adverse'), CAT, poste.item.uid)).toBe(attendu);
    const bordee = batteryBlock(banc.getState, lu('coque'), lu('adverse'));
    expect('refus' in bordee ? bordee.refus : undefined).toEqual(attendu && { motif: attendu });
  });

  it('un Sort et un coup se refusent dans les deux sens ; qui vit sous l’eau atteint la coque', () => {
    combattre({ altitude: -SURE, adverse: { pos: { x: 11, y: 10 } } });
    const [hero] = get().party.map((h) => lu(h.id));
    const [corsaire, coque] = [lu('corsaire'), lu('coque')];
    const refus = { motif: EAU }, sort = entreeDe('spells', TRAIT.id, CAT)!;
    expect([castTargetBlock(banc.getState, hero, sort, corsaire), castTargetBlock(banc.getState, corsaire, sort, coque)]).toMatchObject([{ refus }, { refus }]);
    corsaire.weapons = [{ ...MELEE, uid: 'griffes' }];
    donnerUnTourNeuf(banc, 'coque');
    expect(attackPlan(banc.getState, corsaire, coque)).toMatchObject({ kind: 'bloque', reason: refus });
    lu('adverse').crewIds = [];
    corsaire.traits = [...(corsaire.traits ?? []), { id: 'creature-marine' }];
    expect(attackPlan(banc.getState, corsaire, coque).kind).not.toBe('bloque');
    expect(attackPlan(banc.getState, corsaire, hero)).toMatchObject({ kind: 'bloque', reason: refus });
    expect(humanizeRefus({ motif: EAU }, CAT)).toMatch(/sous l’eau/);
  });

  it('une cible sous la surface ne prend pas le cran de portée d’une cible en vol', () => {
    const bande = (altitude?: number) => rangeBandId(4, 20, 4, {}, { altitude }, CAT);
    expect([bande(-SURE) === bande(), bande(SURE) === bande()]).toEqual([true, false]);
  });
});

describe('la coque sous la pression (DPG 30 l.119)', () => {
  it.each([[90, 0], [91, 1]])('à %i pieds, %i Test au bout de dix minutes, 30 Blessures s’il échoue', (pieds, tests) => {
    combattre({ altitude: -pieds });
    lesDesA(5, 96, () => {
      for (let i = 0; i < 9; i++) finDuRound();
      expect(lu('coque').wounds.current).toBe(300);
      finDuRound();
    });
    expect(lu('coque').wounds.current).toBe(300 - 30 * tests);
  });

  it.each([[91, 0], [181, -10], [271, -20], [361, -30]])('à %i pieds, le Test se joue à %i', (pieds, malus) => {
    combattre({ altitude: -pieds });
    const cible = 40 + malus;
    lesDesA(5, cible, () => { for (let i = 0; i < 10; i++) finDuRound(); });
    expect(lu('coque').wounds.current, 'à la cible').toBe(300);
    combattre({ altitude: -pieds });
    lesDesA(5, cible + 1, () => { for (let i = 0; i < 10; i++) finDuRound(); });
    expect(lu('coque').wounds.current, 'un de plus').toBe(270);
  });

  const passerLaLimite = (de: number): string[] => {
    combattre({ altitude: -SURE });
    const genres: string[] = [];
    lesDesA(5, de, () => {
      get().plonger();
      franchirLeRound(banc, ['coque']);
      for (let i = 0; i < 40 && get().pendingCascade; i++) {
        const etape = get().pendingCascade!.participants[get().pendingCascade!.cursor];
        if (etape && !genres.includes(etape.kind)) genres.push(etape.kind);
        avanceEtapeCascade(get, undefined, (e) => (e.kind === 'choixDeRemonter' ? 'remonter' : undefined));
      }
    });
    return genres.filter((k) => k === 'limiteALaBarre' || k === 'limiteALaMachine' || k === 'choixDeRemonter');
  };
  it('les deux Tests d’équipage réussis disent la limite et offrent de remonter avant le Test de la coque', () => {
    expect(passerLaLimite(1)).toEqual(['limiteALaBarre', 'limiteALaMachine', 'choixDeRemonter']);
    expect([lu('coque').altitude, lu('coque').wounds.current]).toEqual([undefined, 300]);
  });
  it('la barre qui manque le sien ne sent rien', () => {
    expect(passerLaLimite(98)).toEqual(['limiteALaBarre']);
    expect(lu('coque').altitude).toBe(-2 * SURE);
  });
});

describe('l’équipage sans ingénieur', () => {
  it('ne sent pas la limite, et ne jette aucun dé pour rien', () => {
    combattre({ altitude: -SURE });
    for (const c of get().battle!.combatants) c.skills = c.skills.filter((s) => s.id !== 'metier');
    get().plonger();
    franchirLeRound(banc, ['coque']);
    expect(get().pendingCascade?.participants.some((e) => e.kind === 'limiteALaBarre') ?? false).toBe(false);
  });
});

describe('en mer, par pas de dix minutes (DPG 30 l.107-119)', () => {
  const appareiller = (): void => {
    const plan = garanti(planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER), MER.id, 'traversée');
    set({ travelPlan: { ...plan, interrupted: true } });
  };
  /** Joue `choix` à chaque fenêtre de plongée, dans l'ordre, les Tests à `d100`. */
  const plongerEnMer = (choix: string[], d100 = 1): void => lesDesA(5, d100, () => {
    get().plongerEnMer();
    poursuivre(choix);
  });
  const poursuivre = (choix: string[]): void => {
    const reste = [...choix];
    draineCascade(get, 400, undefined, (e) => (e.kind === 'plongeeEnMer' ? reste.shift() ?? 'remonter' : e.kind === 'choixDeRemonter' ? 'rester' : undefined));
  };

  it('chaque pas prend dix minutes, dix d’air, et la route de M2 ; remontée, la coque reprend sa surface', () => {
    appareiller();
    const depart = get().travelPlan!.kmDone;
    plongerEnMer(['plonger', 'rester', 'remonter']);
    expect([heure(), air(trajet()), air(get().vessel!), trajet().altitude, ...perdues()]).toEqual([20, 40, 40, undefined, 0, 0]);
    expect(get().travelPlan!.kmDone - depart).toBeCloseTo((millesDeCroisiere(2, true, CAT) * 20) / MINUTES_PER_DAY, 6);
  });

  it('le pas dure les minutes de la pression de la voie (DPG 30 l.119)', () => {
    const voies = CAT['voies-de-deplacement.json'].map((v) => (v.id === 'sous-marin' ? JSON.parse(JSON.stringify(v).replace('"tousLes":{"minutes":10}', '"tousLes":{"minutes":20}')) as typeof v : v));
    set({ catalogue: { ...CAT, 'voies-de-deplacement.json': voies } });
    appareiller();
    plongerEnMer(['plonger', 'remonter']);
    expect([heure(), air(get().vessel!)]).toEqual([20, 40]);
  });

  it('une heure d’air, puis la minute de trop ; trois heures de surface la rendent', () => {
    appareiller();
    plongerEnMer(['plonger', ...Array.from({ length: 5 }, () => 'rester'), 'remonter']);
    expect([heure(), air(trajet()), ...perdues()]).toEqual([60, 0, 0, 0]);
    get().laisserPasserLeTemps(180);
    draineCascade(get);
    get().laisserPasserLeTemps(180 - (heure() - 60));
    draineCascade(get);
    expect([heure(), air(trajet())]).toEqual([240, 60]);
  });

  it('un repos sous l’eau s’arrête à l’épuisement, le voyage interrompu', () => {
    for (const dormir of [() => get().reposerLeGroupe(), () => { get().offrirLeRepos({ lieu: { nom: fixtureText('Bord') } }); get().fenetreValider('repos'); }]) {
      armer();
      appareiller();
      poserLAltitude([], trajet(), -SURE);
      persistHullWounds(get, set);
      dormir();
      draineCascade(get);
      expect([heure(), air(trajet()), get().travelPlan?.interrupted, ...perdues()]).toEqual([60, 0, true, 0, 0]);
    }
  });

  it('les minutes d’air d’un même pas se disent en une ligne', () => {
    appareiller();
    plongerEnMer(['plonger', 'rester', 'remonter']);
    const lignes = faitsDe(get().journal).flatMap((f) => (f.genre === 'jauge' && f.cible === trajet().id && typeof f.jauge === 'object' ? [[f.valeur, f.total]] : []));
    expect(lignes).toEqual([[-10, 50], [-10, 40]]);
  });

  it('sous la profondeur sûre, la coque passe son Test au bout du pas', () => {
    appareiller();
    plongerEnMer(['plonger', 'plonger', 'remonter'], 96);
    expect([heure(), trajet().wounds.current, get().vessel!.wounds?.current]).toEqual([20, 270, 270]);
  });

  /** MUTATION : `entrepris` ôté de `limiteALaBarre` ou de `limiteALaMachine` (`plongee.ts`) : rouge. */
  it.each([[[1, 1], 1], [[98, 1], 0], [[1, 98], 0]] as const)('aux Vapeurs, chaque Test de l’équipage passe son Calme, aux dés %j : %i offre de remonter (VDM 75 l.211)', (calmes, offres) => {
    appareiller();
    for (const h of get().party) applyOps(h, [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    get().plongerEnMer();
    const choix = ['plonger', 'plonger'];
    const des = [...calmes];
    const jouees = draineEtapes(get, 60, (e) => (e.target == null ? undefined : e.teste?.skill?.id === 'calme' ? des.shift() ?? 1 : 1), (e) => (e.kind === 'plongeeEnMer' ? choix.shift() ?? 'remonter' : e.kind === 'choixDeRemonter' ? 'rester' : undefined));
    expect(jouees.filter((e) => e.teste?.skill?.id === 'calme').length).toBe(calmes[0] === 98 ? 1 : 2);
    expect(jouees.filter((e) => e.kind === 'choixDeRemonter')).toHaveLength(offres);
  });

  it('relue au milieu, la plongée reprend où elle en était', () => {
    appareiller();
    get().plongerEnMer();
    avanceEtapeCascade(get, undefined, () => 'plonger');
    avanceJusquAuGenre(get, 'plongeeEnMer');
    const relu = ouvrirLeBanc({ catalogue: CAT });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    relu.setState({ catalogue: CAT });
    const suites = [banc, relu].map((b) => { banc = b; const alt = trajet().altitude; poursuivre(['rester', 'remonter']); return [alt, heure(), air(trajet()), trajet().altitude]; });
    expect(suites).toEqual([[-SURE, 20, 40, undefined], [-SURE, 20, 40, undefined]]);
  });

  it('la bataille ouvre la coque à sa profondeur, et la rend au trajet', () => {
    appareiller();
    poserLAltitude([], trajet(), -SURE);
    persistHullWounds(get, set);
    get().lancerLeCombat('enc', undefined, { noSurprise: true });
    lancerLeRoundDu(banc);
    expect(altitudes()).toEqual([-SURE, -SURE, -SURE]);
    poserLAltitude(get().battle!.combatants, lu('coque'), -2 * SURE);
    finalizeBattle(get, set);
    expect([trajet().altitude, get().party[0].altitude]).toEqual([-2 * SURE, undefined]);
  });

  it('l’écran dit la profondeur et ferme la plongée avec sa raison', () => {
    expect(bord(get(), false, 1)[0].elements.some((e) => e.id === 'plongee')).toBe(false);
    appareiller();
    const elements = () => Object.fromEntries(bord(get(), false, 1)[0].elements.map((e) => [e.id, e]));
    expect(elements()).toMatchObject({ profondeur: { valeur: 'À la surface' }, plongee: { refus: null } });
    get().plongerEnMer();
    expect(elements().plongee).toMatchObject({ refus: expect.stringMatching(/fenêtre/) });
    expect([libelleDAltitude(-SURE), libelleDAltitude(SURE)]).toEqual(['En plongée, 90 pieds', 'En vol, 90 pieds']);
  });
});

describe('l’IA sous la surface', () => {
  const tour = (): void => { donnerUnTourNeuf(banc, 'adverse', { movedPreAction: false }); runEnemyAI(banc.getState, banc.setState, 'adverse'); draineCascade(get); };
  it.each([
    ['sans pièce qui tire sous l’eau, elle remonte', undefined, 60, 0],
    ['sa torpille à portée et de l’air, elle reste', TORPILLE, 60, undefined],
    ['à sa dernière minute d’air, elle remonte', TORPILLE, 1, 0],
  ])('%s', (_nom, piece, reste, ordre) => {
    combattre({ adverse: { type: NAUTILE, altitude: -SURE, piece } });
    lu('adverse').jauges = { ...lu('adverse').jauges, air: { score: reste } };
    tour();
    expect(get().battle!.profondeurs?.adverse).toBe(ordre);
  });

  it('elle ne poursuit pas une coque qu’elle n’atteint pas', () => {
    combattre({ altitude: -SURE, adverse: { piece: CANON } });
    const avant = { ...lu('adverse').pos! };
    tour();
    expect([lu('adverse').pos, manoeuvreEnCours(get())]).toEqual([avant, undefined]);
  });
});

it('la scène n’admet une altitude négative que d’un véhicule qui plonge', () => {
  const admise = (id: string, altitude: number) => parserSousCatalogue(sceneEntitySchema, { id: 'v', kind: 'personnage', vehicule: { id }, pos: { x: 1, y: 1 }, altitude }, CAT).success;
  expect([admise(NAUTILE, -SURE), admise(NEF, -SURE), admise('ballon-de-guerre', -SURE), admise(NAUTILE, SURE), admise('ballon-de-guerre', SURE)]).toEqual([true, false, false, false, true]);
});

it('à plusieurs sièges, le siège du monde tient le tour de la coque, même invité, et lui seul la fait plonger', () => {
  combattre();
  const { net, party } = get();
  set({ net: { ...net, mode: 'hote', mySeat: 0, gmSeat: 1, seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' }, slots: [2, 0, 0, 0], ownership: { [party[0].id]: 2 } } });
  expect([0, 2, 1].map((siege) => appliquerLIntentionDUnSiege(get, siege, 'plonger', []))).toEqual(['refusee', 'refusee', 'appliquee']);
  finDuRound();
  expect(altitudes()).toEqual([-SURE, -SURE, -SURE]);
});
