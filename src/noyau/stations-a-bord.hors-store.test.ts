/**
 * Les stations à bord de tout véhicule en combat : ce qu'elles donnent, leur prise et leur descente, la case partagée d'un
 * véhicule sans ponts. Véhicules et stations de fixture, déclarés au seam des datasets. #7491
 */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { combattantDeTest, tombeDeTest } from '../engine/combattantDeTest.testkit';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import { ligneDe } from '../engine/modLine.testkit';
import { ligneDeRegle, refDeRegle } from '../engine/reglesChiffrees';
import { carryOverState } from '../engine/persistence';
import type { Combatant } from '../engine/types';
import { jouerLeCombat } from '../hote/combat';
import { ouvrirLeLancement } from '../hote/partie';
import { projeter } from '../hote/projection';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { testScenarios } from '../scenes/test-scenarios/index';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { heroDuDuel, donnerUnTourNeuf, MELEE } from './combatDeTest.testkit';
import { catalogueDuBanc, JEU_DE_TEST, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { actionGate } from './actionRegistry';
import { offresDeLActif } from './verbesDeLaBarre';
import { draineCascade } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { jouerDesOps } from './effets/ops';
import { reculPerturbant, displaceSmaller } from './combatPlacement';
import { attackEnv } from './combat/environnement';
import { crochetDePoussee } from './combat/poussee';
import { resolveMovement } from './combat/deplacement';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { buildScene } from './mapSpec';
import { attackGeomOfList, combatGeomOfList, corpsQuiPorte } from './mount';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { sauverLeBanc, chargerSurLeBanc } from './persistance/save.testkit';
import { refusDeCharge, refusDeCourse } from './refusDuTour';
import { resolveShipUnits } from './shipCrew';
import { validateScene } from './validateScene';
import type { SceneEntity } from './monde/scene';
import { attaqueEnCours } from './combat/attaqueEnCours';

const SOURCE = { book: 'LDB', page: 0 };
const TRAITS = ['conduite', 'tir', 'guet', 'banc'] as const;
const manoeuvre = (id: string) => ({
  id: `${id}-geste-de-test`, type: 'maneuvers', label: `Geste ${id}`, kind: 'technique', activation: 'free', coutEnAvantage: 0, ciblage: 'soi',
  effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' } }] } } }], rendu: null, source: SOURCE,
});
const donne = (id: string) => ({ op: 'grantTrait', trait: { id: `${id}-de-test` } });
const station = (id: string, plus: object) => ({ id: `${id}-de-test`, type: 'stations', label: `Station ${id}`, desc: 'Fixture.', source: SOURCE, ...plus });
const A_BORD = (...stations: [string, number?][]) => stations.map(([id, nombre]) => ({ station: { id: `${id}-de-test` }, ...(nombre ? { count: nombre } : {}) }));
const CHAR = 'char-de-test';
const FOURGON = 'fourgon-de-test';
const BARQUE = 'barque-de-test';
const [NEF, NEF_A_PONTS] = ['nef-de-test', 'nef-a-ponts-de-test'];

poserLeDataset('maneuvers', (l) => [...l, ...TRAITS.map(manoeuvre)] as never);
poserLeDataset('traits', (l) => [...l, ...TRAITS.map((id) => ({ id: `${id}-de-test`, type: 'traits', label: id, grantsManeuvers: [{ id: `${id}-geste-de-test` }], source: SOURCE }))] as never);
poserLeDataset('stations', (l) => [...l,
  station('conduite', { passive: [donne('conduite')] }),
  station('tir', { passive: [donne('tir'), { op: 'testMod', amount: 10 }, { op: 'incomingAttackMod', amount: -20 }], cover: 'totale' }),
  station('guet', { passive: [donne('guet')] }),
  station('banc', { passive: [donne('banc')] }),
  station('caisse', {}),
] as never);
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, ...charrette } = l.find((v) => v.id === 'charrette')!;
  const modele = { ...charrette, chargement: 100, hull: { ...charrette.hull, couvertPenalty: 'complexe' } };
  const { vues: _vuesDeNef, sommetDesVues: _sommetDeNef, postes: _postes, ...nef } = l.find((v) => v.id === 'gyrocoptere')!;
  return [...l,
    { ...modele, id: CHAR, label: 'Char de fixture', stations: A_BORD(['conduite', 1], ['tir', 1], ['guet']) },
    { ...modele, id: BARQUE, label: 'Barque de fixture', voies: l.find((v) => v.id === 'barque-a-fond-plat')!.voies, stations: A_BORD(['conduite', 1], ['guet']) },
    { ...modele, id: FOURGON, label: 'Fourgon de fixture', stations: A_BORD(['banc'], ['caisse']) },
    { ...nef, id: NEF, label: 'Nef de fixture', stations: A_BORD(['conduite', 1], ['tir', 1], ['guet']) },
    { ...nef, id: NEF_A_PONTS, label: 'Nef à ponts de fixture', ponts: l.find((v) => v.id === 'cogue')!.ponts },
  ] as never;
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const HUMAIN = { type: 'statblock' as const, label: 'Allié', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40 } };
const corps = (id: string, x: number, y: number, plus: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...plus }) as SceneEntity;
const vehicule = (type: string, equipage: string[], plus: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 5 }, facing: 'E', equipage: personnagesDeScene(...equipage), ...plus }) as SceneEntity;
const tient = (id: string): Partial<SceneEntity> => ({ station: { id: `${id}-de-test` } }) as unknown as Partial<SceneEntity>;
const sceneDe = (entites: SceneEntity[], allies = true) => buildScene({
  id: 's', label: 'S', size: [24, 16], terrain: 'herbe', heroStart: { x: 12, y: 8 }, entities: [...entites, corps('adversaire', 20, 12)],
  encounters: [{ id: 'e', members: [...entites.map((e) => ({ entityId: { id: e.id }, ...(allies ? { camp: 'groupe' as const } : {}) })), { entityId: { id: 'adversaire' } }] }],
} as never, cat());
/** Le combat de `entites` lancé par le geste du jeu, Round 1 ouvert. */
function lancer(entites: SceneEntity[], allies = true): void {
  banc.setState({ party: g().party.length ? g().party : [heroDuDuel()] });
  const scene = sceneDe(entites, allies);
  g().lancerLaScene(scene);
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
}
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const gestes = (): string[] => (projeter(g(), 0, 0, { autres: 0, offres: 200, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste.find((o) => o.id === 'manoeuvre-sur-soi-gratuite')?.candidats ?? []).map((k) => k.nom);
const offres = () => offresDeLActif({ scene: g().scene, active: lu(g().battle!.order[g().battle!.turn]), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat() });
const stationsOffertes = (): (string | undefined)[] => offres().filter((o) => o.actionId === 'prise-de-station').map((o) => o.args.stationId);
const effets = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.source?.kind === 'station');
const TROIS = () => [vehicule(CHAR, ['p', 'q', 'r']), corps('p', 5, 5, tient('conduite')), corps('q', 5, 5, tient('tir')), corps('r', 5, 5, tient('guet'))];

describe('un véhicule de fixture à trois stations joue un Round', () => {
  it('chacun n’a que ses gestes, qui n’en tient pas n’en a aucun', () => {
    lancer([...TROIS(), corps('s', 7, 5)]);
    for (const [id, attendu] of [['p', ['Geste conduite']], ['q', ['Geste tir']], ['r', ['Geste guet']], ['s', []]] as const) {
      aLui(id);
      expect(gestes(), id).toEqual(attendu);
    }
    aLui('q');
    g().manoeuvrerSurSoi('tir-geste-de-test');
    expect(lu('q').conditions.map((c) => c.id)).toContain('assourdi');
    expect(gestes(), 'jouée').toEqual([]);
  });

  it('un second véhicule, deux autres stations, sans code : seule celle qui donne un Trait ouvre un geste', () => {
    lancer([vehicule(FOURGON, ['p', 'q']), corps('p', 5, 5, tient('banc')), corps('q', 5, 5, tient('caisse'))]);
    aLui('p');
    expect(gestes()).toEqual(['Geste banc']);
    aLui('q');
    expect([gestes(), effets(lu('q'))]).toEqual([[], []]);
  });

  it('la station pose ses trois effets, à sa source, jusqu’à la fin de la rencontre', () => {
    lancer(TROIS());
    expect(effets(lu('q')).map((e) => [e.source?.id, e.finDeRencontre])).toEqual([['tir-de-test', true], ['tir-de-test', true], ['tir-de-test', true]]);
  });
});

describe('prendre une station', () => {
  it('au contact d’un véhicule de son camp ; la station pleine est refusée avec sa raison ; prendre une autre change l’effet', () => {
    lancer([...TROIS(), corps('s', 7, 5)]);
    aLui('s');
    expect(stationsOffertes()).toEqual(['conduite-de-test', 'tir-de-test', 'guet-de-test']);
    g().prendreLaStation('char', 'tir-de-test');
    expect(g().refus?.raison).toEqual({ motif: 'sansPlaceLibre' });
    expect([lu('s').station, lu('char').crewIds, g().battle!.movementUsed]).toEqual([undefined, ['p', 'q', 'r'], 0]);
    g().prendreLaStation('char', 'guet-de-test');
    expect([lu('s').station, lu('char').crewIds, lu('s').pos]).toMatchObject(['guet-de-test', ['p', 'q', 'r', 's'], { x: 5, y: 5 }]);
    expect(gestes()).toEqual(['Geste guet']);
    expect(actionGate('prise-de-station', { active: lu('s'), battle: g().battle!, scene: g().scene, gameTime: 0, catalogue: cat() } as never), 'au prix du Mouvement').toMatchObject({ ok: false });
    tombeDeTest(lu('p'));
    aLui('s');
    expect(stationsOffertes()).toEqual(['conduite-de-test', 'tir-de-test']);
    g().prendreLaStation('char', 'conduite-de-test');
    expect([lu('s').station, gestes(), lu('char').crewIds]).toEqual(['conduite-de-test', ['Geste conduite'], ['p', 'q', 'r', 's']]);
  });

  it('l’Aquaphobe ne monte sur un bateau qu’au Test de Calme réussi, jamais éprouvé par un char (VDM 61 l.21)', () => {
    const embarquer = (type: string, de: number) => {
      lancer([vehicule(type, ['p']), corps('p', 5, 5, tient('conduite')), corps('s', 7, 5)]);
      const { catalogue, forgerUnId } = g();
      const rangee = catalogue['tables.json'].flatMap((x) => ('entries' in x ? x.entries : [])).find((r) => r.id === 'marque-feu-aquaphobe')!;
      jouerDesOps(g, banc.setState, lu('s'), rangee.ops as never, { idNeuf: forgerUnId, auteurId: null, catalogue, now: 0, label: 'Marque', source: { kind: 'rangee', id: 'marque-feu-aquaphobe' } });
      aLui('s');
      g().prendreLaStation('char', 'guet-de-test');
      const test = g().pendingCascade?.participants[0]?.actorId;
      draineCascade(g, 1, () => de);
      banc.reprendreLesEnAttente();
      draineCascade(g);
      return [test, lu('s').station];
    };
    expect(embarquer(CHAR, 100)).toEqual([undefined, 'guet-de-test']);
    expect(embarquer(BARQUE, 1)).toEqual(['s', 'guet-de-test']);
    expect(embarquer(BARQUE, 100)).toEqual(['s', undefined]);
    aLui('s');
    expect(actionGate('prise-de-station', { active: lu('s'), battle: g().battle!, scene: g().scene, gameTime: g().gameTime, state: g(), catalogue: cat(), args: { shipId: 'char', stationId: 'guet-de-test' } } as never)).toMatchObject({ ok: false });
    g().prendreLaStation('char', 'guet-de-test');
    expect([g().refus?.raison, g().pendingCascade, lu('s').station]).toMatchObject([{ motif: 'nEntrePas', entree: 'eaux' }, null, undefined]);
  });

  it('un véhicule de l’autre camp, ou hors de portée, n’en offre aucune', () => {
    lancer([vehicule(CHAR, ['p']), corps('p', 5, 5, tient('conduite'))], false);
    const hero = g().party[0].id;
    lu(hero).pos = { x: 7, y: 5 };
    aLui(hero);
    expect(stationsOffertes()).toEqual([]);
    lu('char').camp = 'groupe';
    expect(stationsOffertes()).toHaveLength(3);
    lu(hero).pos = { x: 12, y: 8 };
    expect(stationsOffertes()).toEqual([]);
  });

  it('descendre quitte l’équipage, la pièce servie, la station et son effet, et prend le Mouvement', () => {
    const pierrier = { postes: [{ engin: { id: 'pierrier' }, side: 'proue', servants: personnagesDeScene('q') }] } as unknown as Partial<SceneEntity>;
    lancer([vehicule(CHAR, ['p', 'q'], pierrier), corps('p', 5, 5, tient('conduite')), corps('q', 5, 5, tient('tir'))]);
    expect([lu('q').pos, lu('q').mannedPoste !== undefined], 'l’artilleur reste à bord').toMatchObject([{ x: 5, y: 5 }, true]);
    aLui('q');
    g().mettrePiedATerre();
    const q = lu('q');
    expect([q.station, q.mannedPoste, effets(q), q.traits?.some((t) => t.id === 'tir-de-test')]).toEqual([undefined, undefined, [], false]);
    expect([lu('char').crewIds, lu('char').postes![0].crewIds]).toEqual([['p'], []]);
    expect(q.pos).not.toMatchObject({ x: 5, y: 5 });
    expect([combatGeomOfList(g().battle!.combatants, q).id, g().battle!.movementUsed > 0]).toEqual(['q', true]);
  });

  it('deux combats de suite : un seul Trait, aucun hors combat', () => {
    lancer(TROIS());
    const sorti = { ...lu('q'), ...carryOverState(lu('q'), [], cat()) } as Combatant;
    expect([effets(sorti), sorti.traits?.filter((t) => t.id === 'tir-de-test') ?? []]).toEqual([[], []]);
    const h = { ...heroDuDuel(), station: 'tir-de-test' };
    banc.setState({ battle: null, mode: 'exploration', party: [h] });
    const aBord = [vehicule(CHAR, [], { equipage: emplacementsDuGroupe(1) })];
    for (const n of [1, 2]) {
      lancer(aBord);
      expect([lu(h.id).pos, effets(lu(h.id)).length, lu(h.id).traits?.filter((t) => t.id === 'tir-de-test').length], `combat ${n}`).toMatchObject([{ x: 5, y: 5 }, 3, 1]);
      banc.setState({ battle: null, mode: 'exploration' });
      expect(g().party[0].traits?.some((t) => t.id === 'tir-de-test') ?? false, 'hors combat, rien').toBe(false);
    }
  });

  it('épinglée, elle est gardée par la sauvegarde et ne donne rien hors combat', () => {
    const h = heroDuDuel();
    banc.setState({ party: [h] });
    g().affecterALaStation(h.id, 'tir-de-test');
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect([relu.getState().party[0].station, effets(relu.getState().party[0])]).toEqual(['tir-de-test', []]);
  });
});

describe('à bord d’un véhicule sans ponts, on partage sa case', () => {
  beforeEach(() => lancer([...TROIS(), corps('s', 7, 5)]));
  const tous = () => g().battle!.combatants;

  it('le véhicule porte ses occupants : géométrie de combat et d’attaque', () => {
    expect([combatGeomOfList(tous(), lu('q')).id, attackGeomOfList(tous(), lu('q'), MELEE).id, corpsQuiPorte(tous(), lu('s')).id]).toEqual(['char', 'char', 's']);
  });

  it('on n’y marche pas, sans perdre la descente ni le changement de station', () => {
    aLui('r');
    expect(resolveMovement(banc.getState, { x: 9, y: 5 })).toEqual({ status: 'bloque', reason: 'piedATerreRequis' });
    const refus = { motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } };
    expect([refusDeCourse(g().scene, g().battle!, lu('r'), cat()), refusDeCharge(g().scene, g().battle!, lu('r'), cat())]).toEqual([refus, refus]);
    const parId = (id: string) => offres().find((o) => o.actionId === id)?.gate;
    expect([parId('mouvement'), parId('pied-a-terre'), parId('prise-de-station'), parId('manoeuvre-du-navire')]).toEqual([{ ok: false, reason: refus }, { ok: true }, { ok: true }, undefined]);
  });

  it('un recul, une poussée ou un plus grand ne l’en sort pas', () => {
    expect(reculPerturbant(g(), { ...lu('adversaire'), pos: { x: 7, y: 5 } }, lu('q'), 2, cat())).toBeNull();
    const { onPoussee } = crochetDePoussee(banc.getState, banc.setState);
    expect(onPoussee({ op: 'push', metres: 4 } as never, 4, lu('q'), { caster: { ...lu('adversaire'), pos: { x: 7, y: 5 } } } as never)).toMatchObject({ parcourus: 0 });
    const geant = combattantDeTest({ id: 'geant', camp: 'ennemis', size: 'monstrueuse', footprint: 3, pos: { x: 4, y: 4 } });
    tous().push(geant);
    displaceSmaller(banc.getState, banc.setState, geant);
    expect(['p', 'q', 'r'].map((id) => lu(id).pos)).toMatchObject([{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }]);
  });

  it('une chute qui le pose ailleurs l’en sort ; sur un navire, elle ne le retire pas de l’équipage', () => {
    const chuter = (id: string) => applyEffects(banc.getState, banc.setState, [{ type: 'fall', target: 'heros', heroId: id, metres: 2, to: { x: 10, y: 10 } }]);
    lu('q').camp = 'groupe';
    chuter('q');
    expect([lu('q').pos, lu('q').station, effets(lu('q')), lu('char').crewIds]).toMatchObject([{ x: 10, y: 10 }, undefined, [], ['p', 'r']]);
    lu('char').creatureId = 'cogue';
    lu('p').camp = 'groupe';
    lu('p').station = 'pont';
    chuter('p');
    expect([lu('p').pos, lu('p').station, lu('char').crewIds]).toMatchObject([{ x: 10, y: 10 }, 'pont', ['p', 'r']]);
  });

  it('les occupants ne se couvrent pas, chacun a le couvert de sa station, et l’on n’y tire pas en bougeant', () => {
    const arc = { ...MELEE, type: 'distance' as const, range: 60 };
    lu('adversaire').pos = { x: 15, y: 5 };
    lu('s').pos = { x: 9, y: 9 };
    const ligne = (a: string, c: string, regle: 'cible-sous-couverture' | 'tir-en-mouvement') => ligneDe(attackEnv(banc.getState, lu(a), lu(c), arc as never).env, refDeRegle(regle));
    aLui('adversaire');
    expect(ligne('adversaire', 'q', 'cible-sous-couverture'), 'station à couvert').toEqual(ligneDeRegle('cible-sous-couverture', 'totale', { canal: 'distance' }, cat()));
    expect(ligne('adversaire', 'r', 'cible-sous-couverture'), 'le couvert du véhicule seul').toEqual(ligneDeRegle('cible-sous-couverture', 'imparfaite', { canal: 'distance' }, cat()));
    aLui('r');
    expect(ligne('r', 'adversaire', 'tir-en-mouvement')).toBeUndefined();
    expect(ligne('r', 'adversaire', 'cible-sous-couverture'), 'aucun occupant ne couvre la cible').toBeUndefined();
    aLui('s');
    expect(ligne('s', 'adversaire', 'tir-en-mouvement'), 'témoin').toBeDefined();
  });

  it('le véhicule hors de combat fait descendre tous ses occupants', () => {
    aLui('s');
    poserLEtat(lu('char'), 'naufrage', 1, cat(), { auteur: null });
    g().terminerLeTour();
    g().terminerLeTour();
    expect(isOutOfAction(lu('char'))).toBe(true);
    for (const id of ['p', 'q', 'r']) expect([lu(id).station, effets(lu(id)).length, lu(id).pos!.x === 5 && lu(id).pos!.y === 5], id).toEqual([undefined, 0, false]);
    expect(lu('char').crewIds).toEqual([]);
  });
});

describe('la case partagée d’un véhicule adverse', () => {
  it('le clic propose les occupants puis le véhicule, et frappe celui qu’on choisit', () => {
    lancer(TROIS(), false);
    const hero = g().party[0].id;
    lu(hero).pos = { x: 7, y: 5 };
    aLui(hero);
    cliquerSurLeCombattant(banc.getState, 'p', { confirm: true });
    expect(g().pendingMountTarget?.ids).toEqual(['p', 'q', 'r', 'char']);
    g().fenetreChoisir('cibleDeMonture', 'cible', 'r');
    expect([g().pendingMountTarget, attaqueEnCours(g())?.targetId]).toEqual([null, 'r']);
  });
});

describe('l’équipage d’un appareil en vol est à bord dès l’entrée en combat (DPG 29 l.52 ; #7421)', () => {
  const bord = (...ids: string[]) => ids.map((id) => [lu(id).station, lu(id).pos!.x, lu(id).pos!.y, lu(id).altitude]);
  const equipe = (type: string, altitude?: number, plus: Partial<SceneEntity> = {}) =>
    [vehicule(type, ['p', 'q', 'r'], altitude ? { altitude } : {}), corps('p', 8, 5, plus), corps('q', 9, 5), corps('r', 10, 5)];

  it('qui n’a pas de station prend la première libre et sans couvert, avec son effet, sur la case de l’appareil ; dans les deux camps', () => {
    for (const allies of [true, false]) {
      lancer(equipe(NEF, 60), allies);
      expect(bord('p', 'q', 'r')).toEqual([['conduite-de-test', 5, 5, 60], ['guet-de-test', 5, 5, 60], ['guet-de-test', 5, 5, 60]]);
      expect([effets(lu('p')).length, effets(lu('q')).length]).toEqual([1, 1]);
    }
  });

  it('la station déclarée reste la sienne', () => {
    lancer(equipe(NEF, 60, tient('tir')));
    expect(bord('p', 'q')).toEqual([['tir-de-test', 5, 5, 60], ['conduite-de-test', 5, 5, 60]]);
  });

  it('un héros de l’équipage aussi, sauf hors de combat', () => {
    const hero = heroDuDuel();
    const entrer = (h: Combatant) => { banc.setState({ party: [h] }); lancer([vehicule('gyrocoptere', [], { equipage: emplacementsDuGroupe(1), altitude: 60 })]); return bord(h.id)[0]; };
    expect(entrer(hero)).toEqual(['pont', 5, 5, 60]);
    const assomme = heroDuDuel();
    poserLEtat(assomme, 'inconscient', 1, cat(), { auteur: null });
    expect(entrer(assomme)[0]).toBeUndefined();
  });

  it('l’appareil plein ne loge pas les suivants ; au sol, et à bord d’un navire à ponts, rien ne change', () => {
    lancer(equipe('gyrocoptere', 60));
    expect(bord('p', 'q', 'r')).toEqual([['pont', 5, 5, 60], [undefined, 9, 5, 60], [undefined, 10, 5, 60]]);
    for (const type of [CHAR, NEF]) {
      lancer(equipe(type));
      expect(bord('p', 'q')).toEqual([[undefined, 8, 5, undefined], [undefined, 9, 5, undefined]]);
    }
    lancer([{ ...vehicule(NEF_A_PONTS, ['p'], { altitude: 60 }), pos: { x: 12, y: 8 } }, corps('p', 12, 8)]);
    expect(bord('p').map(([station]) => station)).toEqual([undefined]);
  });
});

describe('la donnée d’auteur', () => {
  it('la pose à bord ne s’avertit pas ; la même case sans station, si', () => {
    const avis = (entites: SceneEntity[]) => validateScene([sceneDe(entites)], null, undefined, cat()).filter((w) => /non marchable/.test(w.message)).map((w) => w.refId);
    expect(avis(TROIS())).toEqual([]);
    expect(avis([vehicule(CHAR, ['p', 'q']), corps('p', 5, 5, tient('conduite')), corps('q', 5, 5)])).toEqual(['q']);
  });
});

describe('une coque de navire garde ses règles', () => {
  it('elle se prend quand son équipage tombe, un adversaire à son contact', () => {
    lancer([{ ...vehicule('cogue', ['p']), pos: { x: 8, y: 8 } }, corps('p', 8, 8, { station: { id: 'pont' } } as Partial<SceneEntity>)], false);
    const hero = g().party[0].id;
    lu(hero).pos = { ...lu('char').pos! };
    aLui(hero);
    expect(stationsOffertes(), 'on n’embarque pas chez l’adversaire').toEqual([]);
    expect(corpsQuiPorte(g().battle!.combatants, lu('p')).id, 'ses ponts ne le portent pas').toBe('p');
    poserLEtat(lu('p'), 'inconscient', 1, cat(), { auteur: null });
    resolveShipUnits(g().battle!.combatants, cat());
    expect([lu('char').outOfRencontre, lu('char').exitReason]).toEqual([true, 'prise']);
  });
});

describe('un combat naval à graine', () => {
  /** L'issue et le relevé de chaque pas du « Duel naval » joué par l'IA à la `graine`, `poser` retouchant son groupe. */
  const jouer = (poser: (party: Combatant[]) => Combatant[] = (p) => p) => {
    const lancement = lancementDuScenario(testScenarios.find((s) => s.id === 'duel-naval')!, idsDeTest, cat());
    const o = ouvrirLeLancement({ graine: 7, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({ ...lancement, projet: null, party: poser(lancement.party) }), () => {});
    try {
      const { issue, pas } = jouerLeCombat(o, [o.lancement]);
      return { issue, pas: pas.map((p) => JSON.stringify(p)) };
    } finally {
      o.partie.fermer();
    }
  };
  it('rejoue à l’identique, une station sans effet épinglée ne changeant aucun jet', () => {
    const temoin = jouer();
    expect(temoin.pas.length).toBeGreaterThan(5);
    expect(jouer((p) => p.map((h) => ({ ...h, station: 'pont' })))).toEqual(temoin);
  });
});
