/**
 * Les TÉNÈBRES d'un lieu (`regles.json › tenebres`) sur une cave de fixture : courir ou charger sans voir, porter la seule
 * lumière ; puis le combat dans un vrai boyau, sans lumière et à la torche. LSS 38 l.13-76
 */
import { describe, it, expect } from 'vitest';
import { attackEnv } from './combat/environnement';
import { declarerLaCharge } from './combat/gratuites';
import { poserBattleRng } from './battleRng';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import type { BattleState } from './etatDeBataille';
import type { Scene } from './monde/scene';
import { terrainDeTest } from './monde/sceneCatalogue.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { hasCondition } from '../engine/conditions';
import { testStatePenalty } from '../engine/porteeDUnTest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';

const source = { book: 'livre-de-base', page: 1 };
const A_TERRE = 'a-terre';
const CAVE = { id: 'cave-du-banc' as EntreeDuDataset<'regles'>['id'] };
const VIDE = { kind: 'sequence' as const, etapes: [] };
const lampe = (id: string, dirigee?: true) => ({ id, type: 'trappings', label: id, source, categorie: 'outils', enc: 0, passive: [{ op: 'light', radiusM: 4, ...(dirigee ? { dirigee } : {}) }] }) as never;
const CAT = catalogueAvec({
  'regles.json': [{
    id: CAVE.id, type: 'regles', label: 'Cave du banc', desc: 'Fixture.', source,
    tenebres: {
      course: { kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', drRequis: 3, noSupport: true }, reussite: VIDE, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: A_TERRE }, value: 1 }] } } },
      seulPorteur: [{ op: 'testMod', amount: -15, sense: 'vue' }, { op: 'incomingAttackMod', mode: 'distance', amount: 25 }],
    },
  }],
  'terrains.json': [terrainDeTest('dalle-du-banc')],
  'trappings.json': [lampe('lampe-du-banc'), lampe('lampe-dirigee-du-banc', true)],
}, { regles: {} });

const arme = (uid: string, type: 'melee' | 'distance'): Weapon =>
  ({ label: uid, type, damage: { plusBF: true, flat: 4 }, qualities: [], uid, hand: 'main', hands: 1, reach: 'Moyenne', ...(type === 'distance' ? { range: 60 } : {}) }) as unknown as Weapon;
const EPEE = arme('epee', 'melee');
const ARC = arme('arc', 'distance');
const eclaire = (id: string, cat: Catalogue): Pick<Combatant, 'items'> => ({ items: [{ ...itemFromTrappingById(id as never, () => id, undefined, undefined, cat)!, equipped: true } as ItemInstance] });
const mk = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', pos: { x, y: 0 }, movement: 4, weapons: [EPEE, ARC], wounds: blessuresDeBase(30), characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, agilite: 50, endurance: 30 }, ...over,
});
interface Lieu { regle?: { id: string }; sol?: string; lumiere?: string; cat?: Catalogue }
/** Le combat de `combattants` sur une rangée de `sol`, à la lumière ambiante `lumiere`, sous la règle `regle`. */
function ouvrir({ regle = CAVE, sol = 'dalle-du-banc', lumiere = 'tenebres', cat = CAT }: Lieu, ...combattants: Combatant[]): { banc: Banc; de: (id: string) => Combatant } {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const ids = combattants.map((c) => c.id);
  const scene = { id: 's', label: 's', dimensions: { w: 14, h: 1 }, ambiance: 'interieur', metresPerTile: 2, ambientLight: lumiere, layers: [{ z: 0, tiles: Array<string>(14).fill(sol) }],
    entities: [], dialogues: [], triggers: [], encounters: [], flags: {}, integrite: { rule: regle, score: 0 } } as unknown as Scene;
  const battle = { combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, acted: false, action: null, movementUsed: 0,
    movedPreAction: false, reachable: new Map(), log: [], over: null, zones: [] } as unknown as BattleState;
  banc.setState({ scene, mode: 'battle', party: combattants.filter((c) => c.camp === 'groupe'), pendingCascade: null, battle });
  return { banc, de: (id) => banc.getState().battle!.combatants.find((c) => c.id === id)! };
}
const des = (...faces: number[]) => poserBattleRng({ ...desEnSuite(faces, { borne: true, ensuite: 50 }), graine: () => 0 });
/** Les lignes de `a` contre `d`, à l'arme `w`. */
const lignes = ({ banc, de }: ReturnType<typeof ouvrir>, w: Weapon) => {
  const { env } = attackEnv(banc.getState, de('a'), de('d'), w);
  return attackModifiers(de('a'), de('d'), w, { kind: w.type === 'distance' ? 'distance' : 'melee', distanceTiles: 1, metresPerTile: 2, env } as never, banc.getState().catalogue).mods.map((m) => m.value);
};

describe('courir sans voir (LSS 38 l.47)', () => {
  const courir = (lieu: Lieu, coureur: Combatant) => {
    const c = ouvrir(lieu, coureur);
    des(10, 60, 60);
    c.banc.getState().ouvrirLaCourse({ x: 9, y: 0 });
    for (let i = 0; i < 5 && c.banc.getState().pendingCascade; i++) avanceEtapeCascade(c.banc.getState, () => 21);
    return hasCondition(c.de(coureur.id), A_TERRE, c.banc.getState().catalogue);
  };
  it('au bout de sa Course dans le noir, il lui faut 3 DR pour ne pas tomber ; éclairé ou voyant dans l’obscurité, rien', () => {
    expect(courir({}, mk('h', 0)), 'un Athlétisme réussi à +3 DR passe').toBe(false);
    expect(courir({}, mk('h', 0, { characteristics: { agilite: 40 } })), 'à +2 DR, il tombe').toBe(true);
    expect(courir({ lumiere: 'jour' }, mk('h', 0, { characteristics: { agilite: 40 } }))).toBe(false);
    expect(courir({}, mk('h', 0, { characteristics: { agilite: 40 }, ...eclaire('lampe-du-banc', CAT) }))).toBe(false);
    expect(courir({}, mk('h', 0, { characteristics: { agilite: 40 }, traits: [{ id: 'vision-nocturne' }] as never })), 'aucune lueur pour sa Vision nocturne').toBe(true);
  });

  it('la Charge le demande aussi', () => {
    const { banc, de } = ouvrir({}, mk('e', 4, { camp: 'ennemis', aiControlled: true }), mk('d', 5));
    des(99, 99, 99);
    expect(declarerLaCharge(banc.getState, banc.setState, de('e'), de('d'), 1)).toBe(true);
    expect(hasCondition(de('e'), A_TERRE, CAT)).toBe(true);
  });

  it('y tomber risque le plafond du même lieu (LSS 38 l.110)', () => {
    const cat = catalogueDuProcessus();
    const { banc, de } = ouvrir({ regle: { id: 'souterrain' }, sol: 'pave', cat }, mk('e', 4, { camp: 'ennemis', aiControlled: true }), mk('d', 5));
    des(99, 99, 99);
    declarerLaCharge(banc.getState, banc.setState, de('e'), de('d'), 1);
    expect(hasCondition(de('e'), A_TERRE, cat)).toBe(true);
    expect(banc.getState().pendingCascade?.participants.map((e) => [e.kind, e.actorId])).toEqual([['perilDuLieu', 'e']]);
  });
});

describe('porter la seule lumière (LSS 38 l.76)', () => {
  const vue = (c: Combatant) => testStatePenalty(c, { id: 'perception' }, { sense: 'vue' }, CAT);
  it('elle éblouit son porteur et le désigne au tir', () => {
    const c = ouvrir({}, mk('a', 1), mk('d', 3, { camp: 'ennemis', ...eclaire('lampe-du-banc', CAT) }));
    expect([vue(c.de('a')), vue(c.de('d'))]).toEqual([0, -15]);
    expect([lignes(c, ARC).includes(25), lignes(c, EPEE).includes(25)]).toEqual([true, false]);
  });

  it.each([
    ['une seconde lampe brûle', {}, eclaire('lampe-du-banc', CAT), 'lampe-du-banc'],
    ['la lumière est dirigée', {}, {}, 'lampe-dirigee-du-banc'],
    ['le lieu a sa clarté', { lumiere: 'nuit' }, {}, 'lampe-du-banc'],
  ] as const)('sans effet quand %s', (_cas, lieu, autre, sienne) => {
    const c = ouvrir(lieu, mk('a', 1, autre), mk('d', 3, { camp: 'ennemis', ...eclaire(sienne, CAT) }));
    expect(vue(c.de('d'))).toBe(0);
    expect(lignes(c, ARC)).not.toContain(25);
  });

  it('en exploration, la lampe du groupe éblouit celui qui la tient', () => {
    const { banc } = ouvrir({}, mk('a', 1), mk('b', 2, eclaire('lampe-du-banc', CAT)));
    banc.setState({ battle: null, mode: 'exploration' });
    expect(banc.getState().party.map(vue)).toEqual([0, -15]);
  });
});

describe('un combat dans un boyau, sans lumière puis à la torche (LSS 38 l.13-76)', () => {
  const cat = catalogueDuProcessus();
  const LANCE = { ...EPEE, uid: 'lance', reach: 'Longue' } as Weapon;
  const dansLeBoyau = (porteur: Pick<Combatant, 'items'>) =>
    ouvrir({ regle: { id: 'souterrain' }, sol: 'boyau', cat }, mk('a', 1, { size: 'petite' }), mk('d', 2, { camp: 'ennemis', size: 'petite', ...porteur }));
  it('la torche lève le noir ; l’étroitesse reste, et qui la tient s’offre au tir', () => {
    const noir = dansLeBoyau({});
    const torche = dansLeBoyau(eclaire('torche', cat));
    expect([lignes(noir, LANCE), lignes(torche, LANCE)], 'noir −20, espace clos −20').toEqual([[-20, -20], [-20]]);
    expect([lignes(noir, ARC), lignes(torche, ARC)], 'tir dans le noir −30 ; cible porte-lumière +20').toEqual([expect.arrayContaining([-30]), expect.arrayContaining([20])]);
    expect(lignes(torche, ARC)).not.toContain(-30);
    expect(testStatePenalty(torche.de('d'), { id: 'perception' }, { sense: 'vue' }, cat)).toBe(-10);
  });

  it('la lampe tempête dirige sa lumière : son porteur n’en pâtit pas', () => {
    const c = dansLeBoyau(eclaire('lampe-tempete', cat));
    expect([testStatePenalty(c.de('d'), { id: 'perception' }, { sense: 'vue' }, cat), lignes(c, ARC).includes(20)]).toEqual([0, false]);
  });
});
