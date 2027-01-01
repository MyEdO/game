/**
 * Frapper un véhicule au corps à corps, s'y défendre par les rênes, sauter à bord, le quitter en marche : joué par les
 * gestes du noyau sur les véhicules livrés et sur un second de fixture. EDOC 044 l.103, EDOC 047 l.5, l.17-21 ; SWC 05 l.49 ;
 * AA 77 l.5 ; MDG 68 l.47 ; #7491
 */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as skillsSchema } from '../data/schemas/defs/personnages/skills';
import skillsJson from '../data/skills.json';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { inanimateCombatant } from '../engine/inanimate';
import { structureCombatant } from '../engine/structures';
import type { Combatant, Weapon } from '../engine/types';
import { poserLElan } from '../engine/elan';
import { drFixe } from '../engine/tests.testkit';
import { vehicleCombatant } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel, MELEE, poser } from './combatDeTest.testkit';
import { bestDefenseMode } from './combat/choixDeDefense';
import {
  feinteDeLIA,
  resolveManeuver,
} from './combatManeuvers';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { fenetreDAttaque, lieuxVisables } from './fenetreDAttaque';
import { fenetreDeDefense } from './fenetreDeDefense';
import { incantationPosee } from './incantation.testkit';
import { PASSE } from './laissezPasser.testkit';
import { buildScene } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

const BANC = { id: idDeFixture('station', 'banc-de-test') };
const SOURCE = { book: 'LDB', page: 0 };
poserLeDataset('stations', (l) => [...l, { ...BANC, type: 'stations', label: 'Banc', desc: 'Fixture.', source: SOURCE }]);
const GRIFFE = 'griffe-de-test', TOUCHER = 'toucher-de-test', FEINTE = 'feinte-de-test';
poserLeDataset('maneuvers', (l) => [...l, { ...l.find((m) => m.id === 'morsure')!, id: GRIFFE, defense: 'auto', effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1 }] } } }] } as never]);
poserLeDataset('talents', (l) => [...l, { ...l.find((t) => t.id === 'feinte')!, id: FEINTE, variants: undefined, combat: { feinte: { id: 'intuition' } } }]);
poserLeDataset('spells', (l) => [...l, {
  id: TOUCHER, type: 'spells', label: 'Toucher', famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 0, range: { kind: 'touch' }, target: { kind: 'count', n: 1 },
  duration: { kind: 'rounds', value: 3 }, desc: '', source: SOURCE, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 30 }] } },
} as never]);
poserLeDataset('vehicles', (l) => [...l, ...['charrette', 'diligence'].map((de) => {
  const v = l.find((x) => x.id === de)!;
  return { ...v, id: de === 'diligence' ? 'patache-de-test' : 'carriole-de-test', label: 'Fixture', stations: [...v.stations!.filter((s) => ['conduite', 'attelage'].includes(s.station.id)), { station: BANC }] };
})]);

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
afterEach(() => { banc.abandonner(); });
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;

const aLEcran = () => zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 200, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), null, null, []);

describe('frapper un objet inanimé', () => {
  const ARC: Weapon = { label: 'Arc', type: 'distance', uid: 'arc', hand: 'main', range: 30, damage: { plusBF: false, flat: 6 }, qualities: [] };
  const vehicule = (id: string) => garanti(vehicleCombatant(entreeDe('vehicles', id, cat())!, 'cible'), id, 'coque');
  const structure = (genre: 'porte' | 'mur') => structureCombatant(garanti(cat()['structures.json'].find((s) => s.kind === genre), genre, 'structure'), 'cible', cat());
  const CIBLES: Record<string, () => Combatant> = {
    mur: () => structure('mur'),
    porte: () => structure('porte'),
    engin: () => inanimateCombatant({ id: 'cible', label: 'Affût', refId: 'affut-de-test', bodyShape: 'engin', inert: true }, cat()),
    navire: () => vehicule('barque-fluviale'),
    charrette: () => vehicule('charrette'),
    carriole: () => vehicule('carriole-de-test'),
  };
  /** L'attaque déclarée contre la cible, au contact ou à trois cases de l'archer. */
  function declarer(cible: string, { allure = 0, tir = false }: { allure?: number; tir?: boolean } = {}): void {
    const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', pos: { x: tir ? 1 : 4, y: 5 }, weapons: [tir ? ARC : { ...MELEE, uid: 'epee', hand: 'main' }] });
    poser(banc, [h, { ...CIBLES[cible](), camp: 'ennemis', pos: { x: 5, y: 5 }, ...(allure ? { conduite: { allure } } : {}) }], 'h');
    cliquerSurLeCombattant(g, 'cible', { confirm: true });
  }
  const viser = () => g().jetRegler('cascade', 'localisation', garanti(lieuxVisables(lu('cible'), cat())[0].emplacement, 'cible', 'emplacement'), idDeLAttaque(g()));
  const vue = () => garanti(fenetreDAttaque(g()), 'attaque', 'fenêtre');
  const aJeter = (): number => { const { jet } = vue(); return garanti(jet && 'pending' in jet ? jet.pending.target : undefined, 'attaque', 'cible du jet'); };
  /** Le coup, son d100 à `d100`. */
  function jeter(d100: number) {
    lesDesA(5, d100, () => { lancerLAttaque(g()); });
    return garanti(attaqueEnCours(g())?.result, 'attaque', 'résultat');
  }

  it.each(['mur', 'porte', 'engin', 'navire', 'charrette', 'carriole'])('%s à l’arrêt : le jet raté touche, sans Coup critique ni DR perdu', (cible) => {
    declarer(cible);
    expect(vue().toucheDOffice).toBe('Touche d’office ; le jet décide des Dégâts.');
    expect(JSON.stringify(aLEcran()['fenetre.corps'])).toContain('Touche d’office');
    const { hit, attackerDetail, netSL, critical } = jeter(88);
    expect([hit, attackerDetail!.success, netSL, !!critical]).toEqual([true, false, 0, false]);
    expect(vue().toucheDOffice, 'dite avant le jet').toBeNull();
  });

  it.each([['charrette', false], ['carriole', false], ['navire', true]])('%s en marche : le jet raté touche ? %s', (cible, touche) => {
    declarer(cible, { allure: 4 });
    expect([vue().toucheDOffice !== null, jeter(88).hit]).toEqual([touche, touche]);
  });

  it('un emplacement visé à l’arrêt ne se touche pas d’office', () => {
    declarer('charrette');
    viser();
    expect([vue().toucheDOffice, jeter(88).hit]).toEqual([null, false]);
  });

  it.each(['charrette', 'carriole'])('%s : −20 en marche ou visée, une seule fois pour les deux, dite dans la fenêtre', (cible) => {
    declarer(cible);
    const libre = aJeter();
    viser();
    expect(aJeter(), 'visée à l’arrêt').toBe(libre - 20);
    declarer(cible, { allure: 4 });
    expect(aJeter(), 'en marche').toBe(libre - 20);
    const { jet } = vue();
    expect(jet && 'pending' in jet ? jet.pending.difficultyParts!.map((m) => [m.label, m.value]) : null).toContainEqual(['Véhicule en marche', -20]);
    viser();
    expect(aJeter(), 'visée en marche').toBe(libre - 20);
  });

  it('un tir contre un véhicule en marche ne prend que la visée', () => {
    declarer('charrette', { tir: true });
    const libre = aJeter();
    expect(vue().toucheDOffice).toBeNull();
    declarer('charrette', { allure: 4, tir: true });
    expect(aJeter()).toBe(libre);
    viser();
    expect(aJeter()).toBe(libre - 20);
    declarer('charrette', { tir: true });
    expect(jeter(88).hit, 'à l’arrêt, un tir raté rate').toBe(false);
  });
});

const HUMAIN = { type: 'statblock' as const, label: 'Homme', char: { M: 4, B: 40, initiative: 30, endurance: 60, force: 30, agilite: 30 } };
const homme = (id: string, x: number, y: number, station?: string): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...(station ? { station: { id: idDeFixture('station', station) } } : {}) });
interface Attelage { id: string; x: number; y: number; type?: string; gens: SceneEntity[]; nord?: true }
/** Un véhicule, ses gens et ses deux bêtes. */
const attelage = ({ id, x, y, type = 'patache-de-test', gens }: Attelage): SceneEntity[] => {
  const betes = [1, 2].map((n): SceneEntity => ({ id: `${id}-b${n}`, kind: 'personnage', creature: { id: 'cheval-de-trait' }, label: `${id}-b${n}`, pos: { x, y }, station: { id: 'attelage' } }));
  return [{ id, kind: 'personnage', vehicule: { id: type }, pos: { x, y }, facing: 'E', equipage: personnagesDeScene(...([...gens, ...betes].map((e) => e.id))) }, ...gens, ...betes];
};
/** Le combat lancé par le geste du jeu : `siens` du groupe, `adverses` en face, le héros à pied en (3, 10) ou à bord. */
function lancer({ siens = [], adverses = [homme('adversaire', 38, 22)], station }: { siens?: SceneEntity[]; adverses?: SceneEntity[]; station?: string }): void {
  const h: Combatant = { ...heroDuDuel(), ...(station ? { station } : {}) };
  banc.setState({ party: [h] });
  const enScene = station ? siens.map((e) => (e.id === 'char' ? { ...e, equipage: [...e.equipage ?? [], ...emplacementsDuGroupe(1)] } : e)) : siens;
  const personnages = (l: SceneEntity[], allie: boolean) => l.map((e) => ({ entityId: { id: e.id }, ...(allie ? { camp: 'groupe' as const } : {}) }));
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', heroStart: { x: 3, y: 20 }, entities: [...enScene, ...adverses],
    encounters: [{ id: 'e', members: [...personnages(siens, true), ...personnages(adverses, false)] }],
  }, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
}
const hero = (): string => g().party[0].id;
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const lance = (id: string, allure: number): void => { lu(id).conduite = { allure }; };
const vers = (id: string, x: number, y: number): void => { lu(id).pos = { x, y }; };
const etats = (id: string): string[] => lu(id).conditions.map((e) => e.id);
const offres = (action: string) => offresDeLActif({
  scene: g().scene, active: lu(g().battle!.order[g().battle!.turn]), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat(),
}).filter((o) => o.actionId === action);
const athlete = (id: string, valeur: number): void => {
  const c = lu(id);
  c.characteristics = { ...c.characteristics, agilite: valeur };
  c.skills = c.skills.filter((s) => s.id !== 'athletisme');
};
/** Le Test ouvert, son d100 à sa cible ou juste au-dessus, puis les dés de la chute à 5. */
function jouerLeTest(reussi: boolean, b: Banc = banc): void {
  const s = b.getState;
  lesDesA(5, testOuvert(s())!.target + (reussi ? 0 : 1), () => { s().jetLancer('cascade', idDuTest(s())); s().jetValider('cascade'); while (s().pendingCascade) avanceEtapeCascade(s, () => 5); });
  b.abandonner();
}
const test = () => testOuvert(g()) && [testOuvert(g())!.actorId, testOuvert(g())!.sujet.skill?.id, testOuvert(g())!.difficulty];

describe('le conducteur attaqué en mêlée', () => {
  /** Le cocher ennemi et son voyageur ; le héros au contact. */
  function face(allure: number): void {
    lancer({ adverses: attelage({ id: 'char', x: 5, y: 10, gens: [homme('cocher', 5, 10, 'conduite'), homme('voyageur', 5, 10, 'banc-de-test')] }) });
    lance('char', allure);
    for (const id of ['cocher', 'voyageur']) lu(id).skills = [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 40 }];
    vers(hero(), 4, 10);
    lu(hero()).weapons = [{ ...MELEE, uid: 'epee', hand: 'main' }];
  }
  /** Ce que `id`, que l'IA mène, a jeté contre la frappe du héros. */
  function defense(id: string): string | undefined {
    aLui(hero());
    cliquerSurLeCombattant(g, id, { confirm: true });
    if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', id);
    const annoncee = JSON.stringify(fenetreDAttaque(g())!.defense).includes('conduite-d-attelage');
    expect(attaqueEnCours(g())!.targetId).toBe(id);
    lesDesA(5, 30, () => { lancerLAttaque(g()); });
    const d = attaqueEnCours(g())!.result!.defenderDetail;
    expect(annoncee, 'annoncée comme elle se jette').toBe(d?.competenceSubstituee !== undefined);
    return d?.competenceSubstituee?.id ?? d?.mode;
  }

  it.each([[4, 'cocher', 'conduite-d-attelage'], [4, 'voyageur', 'parade'], [0, 'cocher', 'parade']])('à l’allure %i, l’IA défend le %s par %s', (allure, id, attendue) => {
    face(allure);
    expect(bestDefenseMode(lu(id), cat(), {}, g().battle!.combatants)).toBe(attendue === 'parade' ? 'parade' : 'substituee');
    expect(defense(id)).toBe(attendue);
  });

  it('en marche, une Conduite moins bonne ne se prend pas d’office', () => {
    face(4);
    lu('cocher').skills = [];
    lu('cocher').characteristics = { ...lu('cocher').characteristics, 'capacite-de-combat': 60 };
    expect(bestDefenseMode(lu('cocher'), cat(), {}, g().battle!.combatants)).toBe('parade');
  });

  /** L'étape où `hero()`, aux rênes à l'allure `allure`, se défend de ce que `coup` fait jouer à l'adversaire au contact. */
  function seDefendre(allure: number, coup: () => void) {
    lancer({ siens: attelage({ id: 'char', x: 5, y: 10, gens: [] }), adverses: [homme('adversaire', 4, 10)], station: 'conduite' });
    lance('char', allure);
    lu(hero()).skills = [...lu(hero()).skills.filter((s) => s.id !== 'conduite-d-attelage'), { id: 'conduite-d-attelage', characteristic: 'agilite', advances: 60 }];
    aLui('adversaire');
    lesDesA(5, 20, coup);
    return garanti(g().pendingCascade?.participants.find((e) => e.actorId === hero()), hero(), 'défense du héros');
  }
  const REUSSI = { roll: 10, target: 90, base: 90, success: true, sl: drFixe(5), isDouble: false, isCritical: false, isFumble: false } as never;
  const COUPS: Record<string, () => void> = {
    'une manœuvre à la défense libre': () => { resolveManeuver(g, banc.setState, PASSE, lu('adversaire'), entreeDe('maneuvers', GRIFFE, cat())!, 3, REUSSI, 0, lu(hero())); },
    'le contact d’un sort': () => {
      banc.setState(incantationPosee({ casterId: 'adversaire', targetId: hero(), spellId: TOUCHER, missile: false, result: { cast: true, roll: 32, target: 70, sl: drFixe(3), base: 70, isCritical: false, isFumble: false } }));
      g().jetValider('cascade');
    },
  };
  it.each(Object.keys(COUPS).flatMap((coup) => [[coup, 4, true], [coup, 0, false]] as const))('contre %s, à l’allure %i, le héros aux rênes oppose sa Conduite ? %s', (coup, allure, conduite) => {
    const { teste, rollLabel } = seDefendre(allure, COUPS[coup]);
    expect([teste?.skill?.id === 'conduite-d-attelage', rollLabel === 'Conduite d\'attelage']).toEqual([conduite, conduite]);
  });

  it.each([[4, { id: 'intuition' }], [0, undefined]])('à l’allure %i, l’IA feinte le cocher contre sa meilleure défense, celle des rênes comprise', (allure, prise) => {
    face(allure);
    lu('cocher').skills.push({ id: 'intuition', characteristic: 'initiative', advances: 20 });
    lu(hero()).talents = [{ talentId: FEINTE, times: 1 }] as never;
    poserLElan(lu(hero()), 1);
    expect(feinteDeLIA(g(), lu(hero()), lu('cocher'), lu(hero()).weapons[0])).toEqual(prise);
  });

  it.each([[4, 'conduite', true], [0, 'conduite', false], [4, 'banc-de-test', false]])('un héros, allure %i, à la station %s : la Conduite s’offre ? %s', (allure, station, offerte) => {
    lancer({ siens: attelage({ id: 'char', x: 5, y: 10, gens: [] }), adverses: [homme('adversaire', 4, 10)], station });
    lance('char', allure);
    lu(hero()).skills = [...lu(hero()).skills.filter((s) => s.id !== 'conduite-d-attelage'), { id: 'conduite-d-attelage', characteristic: 'agilite', advances: 60 }];
    mettreLeMJ(banc);
    aLui('adversaire');
    cliquerSurLeCombattant(g, hero(), { confirm: true });
    if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', hero());
    lesDesA(5, 20, () => { lancerLAttaque(g()); g().jetValider('cascade'); });
    const f = garanti(fenetreDeDefense(g()), 'défense', 'fenêtre');
    expect(f.reaction!.options.map((o) => o.valeur).includes('substituee:conduite-d-attelage')).toBe(offerte);
    expect(f.reaction!.choisie === 'substituee:conduite-d-attelage').toBe(offerte);
    if (!offerte) return;
    g().jetRegler('cascade', 'reaction', 'esquive', idDeLaDefense(g()));
    g().jetRegler('cascade', 'reaction', 'substituee:conduite-d-attelage', idDeLaDefense(g()));
    lesDesA(5, 20, () => { g().jetLancer('cascade', idDeLaDefense(g())); });
    expect(defenseEnCours(g())!.result!.defenderDetail!.competenceSubstituee).toEqual({ id: 'conduite-d-attelage' });
  });
});

it.each([[{ role: 'defense', gate: 'enMarche' }, false], [{ role: 'defense', gate: 'peur', station: { id: 'conduite' } }, false], [{ role: 'defense', gate: 'enMarche', station: { id: 'banc-de-test' } }, true]])(
  'la station se nomme avec l’accès « en marche », et avec lui seul : %j', (combatSubstitute, admis) => {
    const fiche = skillsJson.map((s) => (s.id === 'conduite-d-attelage' ? { ...s, combatSubstitute } : s));
    expect((parserSousCatalogue(skillsSchema, fiche, cat()).error?.issues ?? []).some((i) => i.message.includes('accès « enMarche »'))).toBe(!admis);
  });

describe('sauter à bord', () => {
  const monter = () => g().prendreLaStation('char', 'conduite');
  /** Le héros à pied contre le véhicule sans conducteur, à l'allure dite, son Athlétisme à 60. */
  function auBord(allure: number): void {
    lancer({ siens: attelage({ id: 'char', x: 5, y: 10, gens: [] }) });
    lance('char', allure);
    vers(hero(), 4, 10);
    athlete(hero(), 60);
    aLui(hero());
  }

  it('à l’arrêt : sans Test, sans rien annoncer', () => {
    auBord(0);
    expect(offres('prise-de-station').map((o) => o.candidat)).toEqual(['Conduite', 'Banc']);
    monter();
    expect([testOuvert(g()), lu(hero()).station, lu(hero()).pos]).toEqual([null, 'conduite', { x: 5, y: 10 }]);
  });

  it('en marche, depuis l’arrêt : −20, dit avant de confirmer ; réussi, il tient sa place', () => {
    auBord(4);
    expect(offres('prise-de-station').map((o) => o.candidat)).toEqual(['Conduite', 'Banc'].map((s) => `${s} — en marche : Athlétisme Difficile (−20), sinon chute de 2 m`));
    expect(JSON.stringify(aLEcran())).toContain('sinon chute de 2 m');
    monter();
    expect(test()).toEqual([hero(), 'athletisme', 'difficile']);
    jouerLeTest(true);
    expect([lu(hero()).station, lu(hero()).pos, etats(hero())]).toEqual(['conduite', { x: 5, y: 10 }, []]);
  });

  it('manqué : il tombe de 2 mètres à côté, sans place, son geste dépensé', () => {
    auBord(4);
    const avant = lu(hero()).wounds.current, be = Math.floor(lu(hero()).characteristics.endurance / 10);
    monter();
    jouerLeTest(false);
    const h = lu(hero());
    expect([h.station, lu('char').crewIds!.includes(hero()), g().battle!.movementUsed > 0]).toEqual([undefined, false, true]);
    expect(Math.max(5 - h.pos!.x, h.pos!.x - 6, 10 - h.pos!.y, h.pos!.y - 11), 'contre le véhicule').toBe(1);
    expect(avant - h.wounds.current, '3 par mètre et le dé, moins le Bonus d’Endurance').toBe(2 * 3 + 5 - be);
    monter();
    expect([lu(hero()).station, testOuvert(g())]).toEqual([undefined, null]);
  });

  it.each([[4, 'intermediaire'], [2, 'intermediaire'], [8, 'difficile'], [0, 'difficile']])('depuis un véhicule à l’allure %i, l’autre à 4 : %s', (sienne, difficulte) => {
    lancer({ siens: [...attelage({ id: 'char', x: 5, y: 10, gens: [] }), ...attelage({ id: 'autre', x: 5, y: 8, gens: [homme('sauteur', 5, 8, 'banc-de-test')] })] });
    lance('char', 4);
    lance('autre', sienne);
    mettreLeMJ(banc);
    aLui('sauteur');
    monter();
    expect(test()).toEqual(['sauteur', 'athletisme', difficulte]);
    const avant = lu('sauteur').wounds.current;
    jouerLeTest(false);
    expect([lu('sauteur').station, lu('autre').crewIds!.includes('sauteur'), lu('sauteur').wounds.current < avant], 'tombé entre les deux').toEqual([undefined, false, true]);
  });

  it('changer de place à bord ne demande aucun Test', () => {
    lancer({ siens: attelage({ id: 'char', x: 5, y: 10, gens: [] }), station: 'banc-de-test' });
    lance('char', 4);
    aLui(hero());
    monter();
    expect([testOuvert(g()), lu(hero()).station]).toEqual([null, 'conduite']);
  });

  it('relue d’une sauvegarde au milieu du Test, la chute se joue à l’identique', () => {
    auBord(4);
    monter();
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    const vu = (b: Banc) => b.getState().battle!.combatants.map((c) => [c.id, c.pos, c.station, c.crewIds, c.wounds.current, c.conditions.map((e) => e.id)]);
    for (const b of [banc, relu]) jouerLeTest(false, b);
    expect(vu(relu)).toEqual(vu(banc));
    expect(relu.getState().battle!.combatants.find((c) => c.id === hero())!.station).toBeUndefined();
  });

  describe('un ennemi que l’IA joue', () => {
    function seul(allure: number, agilite: number, d100: number): void {
      lancer({ adverses: [...attelage({ id: 'char', x: 5, y: 10, gens: [] }), homme('brigand', 4, 10)] });
      vers(hero(), 30, 20);
      lance('char', allure);
      athlete('brigand', agilite);
      lesDesA(5, d100, () => { jouerLeTourDeLIA(banc, hero(), 'brigand'); });
    }
    it('saute aux rênes vides de son véhicule en marche', () => {
      seul(4, 80, 20);
      expect([lu('brigand').station, lu('char').crewIds!.includes('brigand')]).toEqual(['conduite', true]);
    });
    it('manque, tombe et reste à pied', () => {
      seul(4, 80, 90);
      expect([lu('brigand').station, lu('brigand').wounds.current < lu('brigand').wounds.max]).toEqual([undefined, true]);
    });
    it('ne saute pas à moins d’une chance sur deux, ni ne monte à l’arrêt', () => {
      seul(4, 60, 20);
      expect(lu('brigand').station).toBeUndefined();
      seul(0, 80, 20);
      expect(lu('brigand').station).toBeUndefined();
    });
  });
});

describe('quitter un véhicule', () => {
  function aBord(allure: number, station: string, gens: SceneEntity[] = []): void {
    lancer({ siens: attelage({ id: 'char', x: 5, y: 10, gens }), station });
    lance('char', allure);
    athlete(hero(), 60);
    aLui(hero());
  }
  const descendreDit = () => offres('pied-a-terre').map((o) => o.cost);

  it.each([[true, false], [false, true]])('en marche, l’Athlétisme à −20 ; réussi ? %s, il chute ? %s', (reussi, chute) => {
    aBord(4, 'banc-de-test');
    const avant = lu(hero()).wounds.current;
    expect(descendreDit()).toEqual([expect.stringContaining('en marche : Athlétisme Difficile (−20), sinon chute de 2 m')]);
    g().mettrePiedATerre();
    expect(test()).toEqual([hero(), 'athletisme', 'difficile']);
    jouerLeTest(reussi);
    expect([lu(hero()).station, lu('char').crewIds!.includes(hero()), lu(hero()).wounds.current < avant]).toEqual([undefined, false, chute]);
  });

  it('à l’arrêt, sans Test ni annonce', () => {
    aBord(0, 'banc-de-test');
    expect(descendreDit()).toEqual([expect.not.stringContaining('en marche')]);
    g().mettrePiedATerre();
    expect([testOuvert(g()), lu(hero()).station]).toEqual([null, undefined]);
  });

  /** Le Round franchi, les dés à 5. */
  const round = () => lesDesA(5, 40, () => { franchirLeRound(banc, [hero()]); while (g().pendingCascade) avanceEtapeCascade(g, () => 5); lancerLeRoundDu(banc); });

  it('le conducteur laisse les rênes en marche : incontrôlable au franchissement du Round', () => {
    aBord(4, 'conduite');
    g().prendreLaStation('char', 'banc-de-test');
    expect(etats('char')).toEqual([]);
    round();
    expect(etats('char')).toEqual(['vehicule-incontrolable']);
  });

  it('un voyageur les prend avant : rien', () => {
    aBord(4, 'conduite', [homme('relais', 5, 10, 'banc-de-test')]);
    g().mettrePiedATerre();
    jouerLeTest(true);
    mettreLeMJ(banc);
    aLui('relais');
    g().prendreLaStation('char', 'conduite');
    round();
    expect([lu('relais').station, etats('char')]).toEqual(['conduite', []]);
  });

  it('à l’arrêt, les rênes se laissent sans dommage', () => {
    aBord(0, 'conduite');
    g().mettrePiedATerre();
    round();
    expect(etats('char')).toEqual([]);
  });
});
