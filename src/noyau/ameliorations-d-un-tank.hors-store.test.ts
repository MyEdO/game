/**
 * Ce que chaque Amélioration d'un tank change au combat : ses pièces, ses places, son abri, sa chaudière ; et les quatre tanks nommés qui
 * en portent. Joué par les gestes du noyau sur le tank du catalogue équipé de chacune. EW 04 l.13-30 ; EW 16 l.13-15 ; EW 18 l.35 ; EW 20 ; #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { ligneDeLocalisationVisee } from '../engine/modificateursDAttaque';
import { etatDeLaJauge, jaugesTenues, sureteDe } from '../engine/jauges';
import { ficheDeLaCoque } from '../engine/navalTraits';
import type { Combatant, LigneDeModificateur, Weapon } from '../engine/types';
import { offresDeLActif } from './verbesDeLaBarre';
import type { Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { attackEnv, firedAttackBlock } from './combat/environnement';
import { MELEE } from './combatDeTest.testkit';
import { apaiser, avancer, corpsDuBanc, homme, lancerLEngin, tourDe, type Mise } from './enginQuiEperonne.testkit';
import { bordQuiSepare } from './monde/shipPostes';
import { structureIsDown } from './monde/scene';

const NU = 'tank-a-vapeur-au-triple-canon';
const POSES = {
  proue: ['proue-renforcee'], canon: ['canon-a-vapeur-de-tank'], bague: ['bague-bazalgette'], tourelle: ['tourelle-otee'], plateforme: ['plate-forme-de-tank'],
  ouvert: ['toit-ouvert'], pierriers: ['toit-ouvert', 'pierriers-de-tank'], event: ['event-d-urgence'], appoint: ['chaudiere-d-appoint'], fusion: ['autodestruction'],
} as const;
const tank = (pose: keyof typeof POSES): string => `tank-${pose}-de-test`;
poserLeDataset('vehicles', (l) => {
  const nu = l.find((v) => v.id === NU)!;
  return [...l, ...(Object.keys(POSES) as (keyof typeof POSES)[]).map((pose) => ({ ...nu, id: tank(pose), label: pose, upgrades: POSES[pose].map((id) => ({ id })) }))];
});

const COMPETENCES: Combatant['skills'] = [
  { id: 'metier', spec: 'ingenieur', characteristic: 'intelligence', advances: 40 },
  { id: 'projectiles', spec: 'ingenierie', characteristic: 'capacite-de-tir', advances: 10 },
];
const HALLEBARDE: Weapon = { ...MELEE, label: 'Hallebarde', uid: 'hallebarde', reach: 'Longue' };
const ARC: Weapon = { label: 'Arc', uid: 'arc', type: 'distance', range: 60, damage: { flat: 3, plusBF: false }, qualities: [] };

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const lu = (id: string): Combatant => corpsDuBanc(banc, id);
const lancer = (mise: Mise): void => { banc = lancerLEngin({ competences: COMPETENCES, ...mise }); draineCascade(banc.getState); apaiser(banc); };
const pertes = (id: string): number => lu(id).wounds.max - lu(id).wounds.current;
const score = (): number => { const c = lu('char'); return etatDeLaJauge(c.jauges, jaugesTenues(c, cat())[0]).score; };
const dit = (l: LigneDeModificateur): string => `${l.ref?.id} ${'value' in l ? l.value : ''}`;
/** Arme `de`, le pose en `pos` s'il est à pied, et rend le refus et les lignes de son attaque sur `a`. */
function viser(de: string, a: string, arme: Weapon) {
  lu(de).weapons = [{ ...arme, hand: 'main' }];
  const { env, blocked } = attackEnv(banc.getState, lu(de), lu(a), lu(de).weapons[0]);
  return { blocked, dites: env.map(dit), geste: firedAttackBlock(banc.getState, lu(de), lu(a))?.motif };
}

describe('la coque équipée (EW 16 l.13-15 ; EW 20 l.9-58)', () => {
  const mesure = (type: string) => {
    lancer({ type });
    const c = lu('char'), fiche = ficheDeLaCoque(c, cat())!;
    return [c.characteristics.endurance, c.wounds.max, c.postes?.map((p) => p.item.trappingId ?? p.item.label), fiche.bords?.map((b) => `${b.places}${b.closed ? ' clos' : ''}`)];
  };
  const [TRIPLE, VAPEUR] = ['triple-canon-feu-d-enfer', 'lance-vapeur'], CLOS = ['5 clos', '5'], SANS = ['4 clos', '6'];
  it.each([
    [NU, 80, 80, [TRIPLE, VAPEUR], CLOS],
    [tank('proue'), 90, 80, [VAPEUR], CLOS],
    [tank('canon'), 80, 80, [VAPEUR, 'canon-a-vapeur'], CLOS],
    [tank('bague'), 80, 80, [TRIPLE, 'fusillade-de-bazalgette'], CLOS],
    [tank('tourelle'), 80, 80, [TRIPLE], SANS],
    [tank('plateforme'), 80, 80, [TRIPLE], SANS],
    [tank('pierriers'), 60, 60, [TRIPLE, 'pierrier-de-tank', 'pierrier-de-tank'], ['4', '6']],
    ['tank-deliverance', 80, 80, ['canon-a-vapeur', VAPEUR], CLOS],
    ['tank-implacable', 60, 60, ['mortier-a-vapeur'], ['4', '6']],
    ['tank-von-zeppel', 80, 80, [TRIPLE], SANS],
    ['tank-miragliano', 80, 80, [TRIPLE, 'fusillade-de-bazalgette'], CLOS],
  ])('%s : Endurance %i, %i Blessures', (type, endurance, blessures, pieces, bords) => {
    expect(mesure(type)).toEqual([endurance, blessures, pieces, bords]);
  });
  it('la proue renforcée éperonne à +12', () => {
    const degats = (type: string) => { lancer({ type, reserve: 9, gens: [homme('proche', 12, 10)] }); avancer(banc, 5, 1, 99); draineCascade(banc.getState, 200, () => 50); return pertes('proche'); };
    const [nue, renforcee] = [degats(NU), degats(tank('proue'))];
    expect(nue).toBeGreaterThan(0);
    expect(renforcee - nue).toBeGreaterThanOrEqual(2);
  });
});

describe('la plate-forme de combat (EW 20 l.50-54)', () => {
  beforeEach(() => { lancer({ type: tank('plateforme'), heros: ['toit'] }); lu('adversaire').pos = { x: 4, y: 10 }; });
  it('contre un ennemi à pied, l’arme courte n’atteint pas, l’arme longue frappe à +20', () => {
    expect(viser('h0', 'adversaire', { ...MELEE, reach: 'Moyenne' })).toMatchObject({ blocked: 'allongeDuBord' });
    const longue = viser('h0', 'adversaire', HALLEBARDE);
    expect([longue.blocked, longue.dites]).toEqual([null, expect.arrayContaining(['plate-forme-d-un-tank 20'])]);
  });
  it('qui s’y tient a le couvert totale contre le tir et la mêlée venus du dehors ; le même toit nu, aucun', () => {
    const couvert = () => [ARC, HALLEBARDE].map((arme) => viser('adversaire', 'h0', arme).dites.filter((l) => l.includes('-30')).length);
    expect(couvert()).toEqual([1, 1]);
    lancer({ type: NU, heros: ['toit'] });
    lu('adversaire').pos = { x: 4, y: 10 };
    expect(couvert()).toEqual([0, 0]);
  });
});

describe('le toit ouvert (EW 20 l.56-58)', () => {
  it('l’équipage se frappe du dehors, sous –30 ; clos, il ne se frappe pas', () => {
    const conducteur = (type: string) => {
      lancer({ type, heros: ['locomotion'] });
      lu('adversaire').pos = { x: 4, y: 10 };
      return [!!bordQuiSepare(g().battle!.combatants, lu('adversaire'), lu('h0'), cat()), viser('adversaire', 'h0', MELEE).dites.filter((l) => l.includes('-30')).length];
    };
    expect([conducteur(tank('ouvert')), conducteur(NU)[0]]).toEqual([[false, 1], true]);
  });
});

/** `h1` purge deux points à la chaudière, son Test au dé `de`. EW 18 l.17-27 */
function purger(type: string, de: number): void {
  lancer({ type, heros: ['locomotion', 'chaudiere', 'toit'], reserve: 8 });
  lu('adversaire').pos = { x: 4, y: 10 };
  tourDe(banc, 'h1');
  g().manoeuvrerSurSoi('purger');
  const etape = () => g().pendingCascade!.participants[g().pendingCascade!.cursor];
  g().jetRegler('cascade', 'quantite', 2, etape().id);
  g().jetValider('cascade');
  avanceEtapeCascade(banc.getState, () => de);
  draineCascade(banc.getState, 60, (e) => (e.table ? undefined : 10));
}
describe('l’évent d’urgence (EW 20 l.64-66)', () => {
  const touches = () => ['adversaire', 'h2', 'h0', 'h1'].map((id) => pertes(id) > 0);
  it('la purge réussie ébouillante qui est à trois mètres ou dessus, jamais dedans', () => {
    purger(tank('event'), 1);
    expect([score() < 8, touches()]).toEqual([true, [true, true, false, false]]);
  });
  it('manquée, ou sans évent, personne', () => {
    purger(tank('event'), 99);
    expect(touches()).toEqual([false, false, false, false]);
    purger(NU, 1);
    expect(touches()).toEqual([false, false, false, false]);
  });
});

describe('la chaudière d’appoint (EW 20 l.68-72)', () => {
  it('cinq points sûrs de plus, la moitié de la marche, et la chaudière se vise sans pénalité', () => {
    const lue = (type: string) => {
      lancer({ type, reserve: 9 });
      const c = lu('char'), { x } = c.pos!;
      const vise = ligneDeLocalisationVisee(lu('adversaire'), c, ARC, 'chaudiere', undefined, cat());
      avancer(banc, 4);
      return [sureteDe(c, jaugesTenues(c, cat())[0], cat())?.max, lu('char').pos!.x - x, vise === null];
    };
    expect([lue(NU), lue(tank('appoint'))]).toEqual([[10, 6, false], [15, 3, true]]);
  });
});

describe('l’autodestruction (EW 20 l.74-76)', () => {
  const FAIRE = 'autodetruire';
  const jouer = (de: number): void => {
    lancer({ type: tank('fusion'), heros: ['locomotion', 'chaudiere'], reserve: 5, gens: [homme('loin', 14, 10)] });
    lu('adversaire').pos = { x: 4, y: 10 };
    tourDe(banc, 'h1');
    g().manoeuvrerSurSoi(FAIRE);
    avanceEtapeCascade(banc.getState, () => de);
    draineCascade(banc.getState, 200, (e) => (e.de ? 9 : undefined));
  };
  it('offerte à qui sert la chaudière du tank qui la porte, et à lui seul', () => {
    const offerte = (type: string) => { lancer({ type, heros: ['locomotion', 'chaudiere'] }); return ['h0', 'h1'].map((id) => {
      tourDe(banc, id);
      return offresDeLActif({ scene: g().scene, active: lu(id), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g() }).some((o) => o.porteurId === FAIRE && o.gate.ok);
    }); };
    expect([offerte(tank('fusion')), offerte(NU)]).toEqual([[false, true], [false, false]]);
  });
  it('réussie : une épave, tous ceux du bord et des trois mètres touchés, pas au-delà', () => {
    jouer(1);
    expect([stacks(lu('char'), 'epave', cat()), ...['h0', 'h1', 'adversaire', 'loin'].map((id) => pertes(id) > 0)]).toEqual([1, true, true, true, false]);
  });
  it('manquée : rien', () => {
    jouer(99);
    expect([stacks(lu('char'), 'epave', cat()), pertes('adversaire')]).toEqual([0, 0]);
  });
});

describe('ce que le tank renverse (EW 18 l.35)', () => {
  const mur = (structure: 'mur-en-bois' | 'mur-de-chateau') => {
    lancer({ type: NU, reserve: 9, plus: { walls: Array.from({ length: 6 }, (_, i) => ({ x: 9, y: 7 + i, side: 'E' as const, structure })) } });
    const { x } = lu('char').pos!;
    avancer(banc, 6);
    draineCascade(banc.getState, 60);
    return [lu('char').pos!.x - x, g().scene!.walls!.filter((w) => structureIsDown(g().scene!, w)).map((w) => w.y), g().battle!.combatants.filter((c) => c.structureEdge).length];
  };
  it('un mur de bois cède sur sa largeur, sans le ralentir ; un mur de château l’arrête', () => {
    const [bois, chateau] = [mur('mur-en-bois'), mur('mur-de-chateau')];
    expect(bois[0]).toBe(9);
    expect([(bois[1] as number[]).length, bois[2]]).toEqual([2, 4]);
    expect([Number(chateau[0]) < 9, chateau[1], chateau[2]]).toEqual([true, [], 6]);
  });

  const sur = (decor: 'haie-vive' | 'barricade-de-fortune' | 'grand-chene'): [cases: number, debout: boolean] => {
    lancer({ type: NU, reserve: 9 });
    const { x, y } = lu('char').pos!, scene = g().scene!;
    banc.setState({ scene: { ...scene, entities: [...scene.entities, { id: 'obstacle', kind: 'prop', decor: { id: decor }, pos: { x: x + 5, y } }] } });
    avancer(banc, 6);
    draineCascade(banc.getState, 60);
    return [lu('char').pos!.x - x, g().scene!.entities.some((e) => e.id === 'obstacle')];
  };
  it('une haie, une barricade cèdent sans le ralentir ; un chêne l’arrête', () => {
    expect([sur('haie-vive'), sur('barricade-de-fortune')]).toEqual([[9, false], [9, false]]);
    const [cases, debout] = sur('grand-chene');
    expect([cases < 9, debout]).toEqual([true, true]);
  });

  it('les décombres ne le ralentissent pas, la boue si (EW 16 l.41)', () => {
    const surUnSolDe = (terrain: 'decombres' | 'boue'): number => {
      lancer({ type: NU, reserve: 9, plus: { terrainRects: [{ rect: [7, 0, 33, 24], terrain }] } });
      const { x } = lu('char').pos!;
      avancer(banc, 6);
      draineCascade(banc.getState, 60);
      return lu('char').pos!.x - x;
    };
    expect(surUnSolDe('decombres')).toBe(9);
    expect(surUnSolDe('boue')).toBeLessThan(9);
  });
});
