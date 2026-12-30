import { describe, it, expect } from 'vitest';
import { attackEnv, defenseEnv } from './combat/environnement';
import { previewAttack, previewDefense } from './combat/apercu';
import { resolveAttack } from './combat/resolution';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { battleRng, poserBattleRng, seedBattleRng } from './battleRng';
import { runFlow } from './effets/effets';
import { lireLePorteur } from './soldeDuJet';
import { initialNet } from './etat';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get } from './flowTypes';
import type { Scene } from './monde/scene';
import { ouvrirLeBanc } from './banc.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cibleDuTest } from '../engine/tests';
import { deFixe, desEnSuite, desDe } from '../engine/dice.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { resolveMelee } from '../engine/toucheResolue';
import { type RollBreakdown } from '../engine/modeDeCombat';
import type { Catalogue, Composition } from '../data/schemas/catalogue/catalogue';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { terrainDeTest } from './monde/sceneCatalogue.testkit';
import type { Combatant, LigneDeModificateur, Weapon } from '../engine/types';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';

/**
 * Le sol sous le combattant (`terrains.json › terrainDifficile`) et l'espace clos de sa case, par la production (`attackEnv` →
 * `attackModifiers` → jet ; `defenseEnv` → `defenseModifiers` → jet de défense ; les aperçus), aux deux cœurs.
 * LDB 14 l.68, l.74, l.82 ; CRB 036 l.151, l.167-168 ; LDB 10 « Combattant en espace clos », « Tireur d'élite »
 */
const MIDI = 12 * 60;
const source = { book: 'livre-de-base', page: 1 };
/** Les porteurs de la suite, déclarés en fixture : quatre sols (un mur, une dalle, un sol de boue, un sol profond) et
 *  deux Talents qui ignorent une règle chiffrée (`reglesIgnorees`). */
const talentDeTest = (id: string, regle: 'espace-clos' | 'taille-cible-au-tir') =>
  ({ id, type: 'talents' as const, label: id, source, max: 1, test: null, specs: [], combat: { reglesIgnorees: [regle] } });
const avecPorteurs = (composition: Composition) => catalogueAvec({
  'terrains.json': [
    terrainDeTest('muraille-du-banc', { walkable: false, opaque: true }),
    terrainDeTest('dalle-du-banc'),
    terrainDeTest('bourbier-du-banc', { terrainDifficile: 'boue' }),
    terrainDeTest('fondriere-du-banc', { terrainDifficile: 'profond' }),
  ],
  'talents.json': [talentDeTest('aguerri-du-banc', 'espace-clos'), talentDeTest('tireur-du-banc', 'taille-cible-au-tir')],
}, composition);
const CAT_4E = avecPorteurs({ regles: {} });
const CAT_5E = avecPorteurs({ regles: {}, coeur: '5e' });
const arme = (uid: string, reach: string): Weapon =>
  ({ label: uid, type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid, hand: 'main', hands: 1, reach }) as Weapon;
const EPEE = arme('epee', 'Moyenne');
const LANCE = arme('lance', 'Longue');
const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 100, qualities: [], uid: 'arc' } as Weapon;
const mk = (id: string, x: number, y: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, wounds: blessuresDeBase(12), characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40 }, ...over });
/** Une scène tracée par lignes : `#` mur, `.` dalle, `b` sol de boue, `n` sol profond. */
const plan = (...lignes: string[]): Scene => {
  const sol: Record<string, string> = { '#': 'muraille-du-banc', '.': 'dalle-du-banc', b: 'bourbier-du-banc', n: 'fondriere-du-banc' };
  return ({ id: 's', name: 's', dimensions: { w: lignes[0].length, h: lignes.length }, ambiance: 'interieur', metresPerTile: 2, ambientLight: 'jour',
    layers: [{ z: 0, tiles: lignes.join('').split('').map((c) => sol[c]) }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;
};
const etat = (cat: Catalogue, combattants: Combatant[], sc: Scene) =>
  (() => ({ scene: sc, party: [], compagnies: [], detenus: [], battle: { combatants: combattants, movementUsed: 0 }, facing: {}, gameTime: MIDI, catalogue: cat, net: initialNet(), suspendedCascades: [], ecrireAuJournal: () => {} })) as unknown as Get & (() => JeuDuNoyau);
const montants = (l: LigneDeModificateur[]) => l.map((x) => ('value' in x ? x.value : 'dr' in x ? `DR ${x.dr}` : x.sens));
/** Les lignes de la règle `regle` de l'attaque d'`attaquant` sur `cible`, de l'environnement au Test (`attackModifiers`). */
const lignes = (regle: string, cat: Catalogue, sc: Scene, attaquant: Combatant, cible: Combatant, w: Weapon): LigneDeModificateur[] => {
  const { env } = attackEnv(etat(cat, [attaquant, cible], sc), attaquant, cible, w, { tirImmobile: true });
  const m = w.type === 'distance'
    ? attackModifiers(attaquant, cible, w, { kind: 'distance', env }, cat)
    : attackModifiers(attaquant, cible, w, { kind: 'melee', env }, cat);
  return [...m.mods, ...m.modsDR, ...m.sources].filter((l) => l.ref?.id === regle);
};
/** Le détail d'attaquant et de défenseur d'une attaque résolue par la production (`resolveAttack`), dés posés. */
const resoudre = (cat: Catalogue, sc: Scene, attaquant: Combatant, cible: Combatant, w: Weapon, des: number[]): { a: RollBreakdown; d?: RollBreakdown } => {
  const rng = battleRng();
  poserBattleRng({ ...desEnSuite(des, { borne: true, ensuite: 1 }), graine: () => 0 });
  try {
    const { res } = resolveAttack(etat(cat, [attaquant, cible], sc), attaquant, cible, w, jeterLeD100)!;
    return { a: res.attackerDetail!, d: res.defenderDetail };
  } finally { poserBattleRng(rng); }
};

describe('le sol sous le combattant, aux deux cœurs', () => {
  const PLAINE = plan('.....', '.bn..', '.....');
  const TERRAIN = 'neige-eau-terrain-difficile';
  const cible = mk('c', 1, 0, { weapons: [EPEE] });

  it('l’attaquant dans la boue : rien au 4e (Intermédiaire), −1 DR au 5e en mêlée seulement (LDB 14 l.68 ; CRB 036 l.167)', () => {
    const embourbe = mk('a', 1, 1, { camp: 'groupe', weapons: [EPEE] });
    expect([montants(lignes(TERRAIN, CAT_4E, PLAINE, embourbe, cible, EPEE)), montants(lignes(TERRAIN, CAT_5E, PLAINE, embourbe, cible, EPEE))]).toEqual([[], ['DR -1']]);
    expect(montants(lignes(TERRAIN, CAT_5E, PLAINE, embourbe, mk('c', 4, 0), ARC)), 'au tir').toEqual([]);
  });

  it('l’attaquant dans la neige : Très Difficile au 4e, en mêlée comme au tir ; −1 DR au 5e en mêlée (LDB 14 l.82 ; CRB 036 l.167)', () => {
    const enneige = mk('a', 2, 1, { camp: 'groupe', weapons: [EPEE] });
    const auContact = mk('c', 2, 0);
    expect([montants(lignes(TERRAIN, CAT_4E, PLAINE, enneige, auContact, EPEE)), montants(lignes(TERRAIN, CAT_4E, PLAINE, enneige, mk('c', 4, 0), ARC))]).toEqual([[-30], [-30]]);
    expect([montants(lignes(TERRAIN, CAT_5E, PLAINE, enneige, auContact, EPEE)), montants(lignes(TERRAIN, CAT_5E, PLAINE, enneige, mk('c', 4, 0), ARC))]).toEqual([['DR -1'], []]);
    expect(montants(lignes(TERRAIN, CAT_4E, PLAINE, mk('a', 3, 1, { weapons: [EPEE] }), mk('c', 3, 0), EPEE)), 'sur la dalle').toEqual([]);
  });

  it('l’Esquive dans la neige : Très Difficile au 4e, rien au 5e ; la Parade et la boue, rien (LDB 14 l.82 ; CRB 036 l.151)', () => {
    const parMode = (cat: Catalogue, x: number, attaquant: Combatant | undefined) => {
      const defenseur = mk('d', x, 1);
      const { parade, esquive } = defenseEnv(etat(cat, [...(attaquant ? [attaquant] : []), defenseur], PLAINE)(), defenseur, attaquant, defenseur.weapons[0]);
      return { parade: montants(parade), esquive: montants(esquive) };
    };
    const assaillant = mk('a', 2, 0, { weapons: [EPEE] });
    expect(parMode(CAT_4E, 2, assaillant)).toEqual({ parade: [], esquive: [-30] });
    expect(parMode(CAT_4E, 2, undefined), 'sans attaquant (Désengagement)').toEqual({ parade: [], esquive: [-30] });
    expect(parMode(CAT_5E, 2, assaillant)).toEqual({ parade: [], esquive: [] });
    expect([parMode(CAT_4E, 1, assaillant), parMode(CAT_5E, 1, assaillant)]).toEqual([{ parade: [], esquive: [] }, { parade: [], esquive: [] }]);
  });

  it('le jet : au 4e, l’attaquant dans la neige vise 30 de moins, et l’Esquive dans la neige aussi ; l’aperçu annonce la même Difficulté (LDB 14 l.82)', () => {
    const sur = (x: number) => mk('a', x, 1, { camp: 'groupe', weapons: [EPEE] });
    const [pierre, neige] = [resoudre(CAT_4E, PLAINE, sur(3), mk('c', 3, 0), EPEE, [50, 50]), resoudre(CAT_4E, PLAINE, sur(2), mk('c', 2, 0), EPEE, [50, 50])];
    expect(pierre.a.target - neige.a.target).toBe(30);
    const apercu = previewAttack(etat(CAT_4E, [sur(2), mk('c', 2, 0)], PLAINE), sur(2), mk('c', 2, 0), undefined, { weapon: EPEE });
    expect([apercu.difficulty, apercu.target]).toEqual([neige.a.difficulty, neige.a.target]);
    const esquiveur = (x: number) => mk('d', x, 1, { characteristics: { 'capacite-de-combat': 10, agilite: 50 } });
    const assaillant = (x: number) => mk('a', x, 0, { weapons: [EPEE] });
    const [surPierre, surNeige] = [resoudre(CAT_4E, PLAINE, assaillant(3), esquiveur(3), EPEE, [50, 50]).d!, resoudre(CAT_4E, PLAINE, assaillant(2), esquiveur(2), EPEE, [50, 50]).d!];
    expect([surPierre.mode, surNeige.mode]).toEqual(['esquive', 'esquive']);
    expect(surPierre.target - surNeige.target).toBe(30);
    const d = esquiveur(2);
    const apercuDef = previewDefense(d, { mode: 'esquive', defenseEnv: defenseEnv(etat(CAT_4E, [assaillant(2), d], PLAINE)(), d, assaillant(2), d.weapons[0]) }, CAT_4E);
    expect([apercuDef.difficulty, apercuDef.difficultyParts]).toEqual([surNeige.difficulty, surNeige.difficultyParts]);
  });

  it('le jet : au 5e, l’attaquant dans la boue porte −1 DR à son détail, comme son aperçu (CRB 036 l.167)', () => {
    const embourbe = mk('a', 1, 1, { camp: 'groupe', weapons: [EPEE] });
    const { a } = resoudre(CAT_5E, PLAINE, embourbe, cible, EPEE, [50, 50]);
    expect(montants((a.modsDR ?? []).filter((l) => l.ref?.id === TERRAIN))).toEqual(['DR -1']);
    const apercu = previewAttack(etat(CAT_5E, [embourbe, cible], PLAINE), embourbe, cible, undefined, { weapon: EPEE });
    expect(montants(apercu.modsDR!.filter((l) => l.ref?.id === TERRAIN))).toEqual(['DR -1']);
  });
});

describe('l’espace clos de l’attaquant, aux deux cœurs', () => {
  const CLOS = 'espace-clos';
  const COULOIR = plan('#######', '.......', '#######');
  const SEUIL = plan('...#...', '...#...', '.......', '...#...', '...#...');
  const SALLE = plan('#####', '#...#', '#...#', '#...#', '#####');

  it('dans un couloir et sur un seuil de porte : Allonge Moyenne rien au 4e, −1 DR au 5e ; Longue −20 au 4e, −2 DR au 5e (LDB 14 l.74 ; CRB 036 l.168)', () => {
    for (const [nom, sc, a, c] of [['couloir', COULOIR, [3, 1], [4, 1]], ['seuil', SEUIL, [3, 2], [4, 2]]] as const) {
      const attaquant = (w: Weapon) => mk('a', a[0], a[1], { camp: 'groupe', weapons: [w] });
      const cible = mk('c', c[0], c[1]);
      const au = (cat: Catalogue, w: Weapon) => montants(lignes(CLOS, cat, sc, attaquant(w), cible, w));
      expect([au(CAT_4E, EPEE), au(CAT_4E, LANCE), au(CAT_5E, EPEE), au(CAT_5E, LANCE)], nom).toEqual([[], [-20], ['DR -1'], ['DR -2']]);
    }
  });

  it('dans un coin de salle, la case n’est pas close, même à la lance (LDB 14 l.74)', () => {
    const attaquant = mk('a', 1, 1, { camp: 'groupe', weapons: [LANCE] });
    expect([montants(lignes(CLOS, CAT_4E, SALLE, attaquant, mk('c', 2, 2), LANCE)), montants(lignes(CLOS, CAT_5E, SALLE, attaquant, mk('c', 2, 2), LANCE))]).toEqual([[], []]);
  });

  it('le jet : au 4e, la lance dans le couloir vise 20 de moins ; au 5e, son détail porte −2 DR (LDB 14 l.74 ; CRB 036 l.168)', () => {
    const [ouvert, couloir] = [plan('.......', '.......', '.......'), COULOIR];
    const a = mk('a', 3, 1, { camp: 'groupe', weapons: [LANCE] });
    const c = mk('c', 4, 1);
    expect(resoudre(CAT_4E, ouvert, a, c, LANCE, [50, 50]).a.target - resoudre(CAT_4E, couloir, a, c, LANCE, [50, 50]).a.target).toBe(20);
    expect(montants((resoudre(CAT_5E, couloir, a, c, LANCE, [50, 50]).a.modsDR ?? []).filter((l) => l.ref?.id === CLOS))).toEqual(['DR -2']);
  });

  it('le Talent Combattant en espace clos ignore la pénalité ; Tireur d’élite garde son effet sur la Taille au tir (LDB 10)', () => {
    const talent = (talentId: string) => [{ talentId, times: 1 }];
    const aguerri = mk('a', 3, 1, { camp: 'groupe', weapons: [LANCE], talents: talent('aguerri-du-banc') });
    expect([montants(lignes(CLOS, CAT_4E, COULOIR, aguerri, mk('c', 4, 1), LANCE)), montants(lignes(CLOS, CAT_5E, COULOIR, aguerri, mk('c', 4, 1), LANCE))]).toEqual([[], []]);
    const PLAINE = plan('..........', '..........');
    const souris = mk('s', 8, 0, { size: 'minuscule' });
    const archer = (talents: Combatant['talents'] = []) => mk('t', 0, 0, { camp: 'groupe', weapons: [ARC], talents });
    expect([montants(lignes('taille-cible-au-tir', CAT_4E, PLAINE, archer(), souris, ARC)), montants(lignes('taille-cible-au-tir', CAT_4E, PLAINE, archer(talent('tireur-du-banc')), souris, ARC))]).toEqual([[-30], []]);
  });
});

describe('la Parade en espace clos, à l’arme de parade en vigueur', () => {
  const CLOS = 'espace-clos';
  const COULOIR = plan('#######', '.......', '#######');
  const HALLEBARDE = arme('hallebarde', 'Longue');
  const DAGUE = arme('dague', 'Très courte');
  const assaillant = mk('a', 3, 1, { weapons: [EPEE] });
  /** Un pareur en (4, 1) : son Corps à corps passe son Esquive, sa meilleure défense est la Parade. */
  const pareur = (over: Parameters<typeof combattantDeTest>[0] = {}) =>
    mk('d', 4, 1, { weapons: [HALLEBARDE], characteristics: { 'capacite-de-combat': 50, agilite: 20 }, ...over });
  const parade = (cat: Catalogue, sc: Scene, defenseur: Combatant, armeDeParade: Weapon | undefined) =>
    montants(defenseEnv(etat(cat, [assaillant, defenseur], sc)(), defenseur, assaillant, armeDeParade).parade.filter((l) => l.ref?.id === CLOS));
  const clos = (d: RollBreakdown | undefined) => [d?.mode, ...[...(d?.mods ?? []), ...(d?.difficultyParts ?? [])].filter((l) => l.ref?.id === CLOS).map((l) => l.value)];

  it('au 4e, la Parade à la hallebarde dans un couloir est Difficile ; à la dague, ou en plein air, rien ; au 5e, rien (LDB 14 l.74 ; CRB 036 l.151)', () => {
    const d = pareur();
    expect([parade(CAT_4E, COULOIR, d, HALLEBARDE), parade(CAT_4E, COULOIR, d, DAGUE), parade(CAT_4E, plan('.......', '.......', '.......'), d, HALLEBARDE)]).toEqual([[-20], [], []]);
    expect(parade(CAT_5E, COULOIR, d, HALLEBARDE)).toEqual([]);
  });

  it('le jet : au 4e, la Parade à la hallebarde dans le couloir vise 20 de moins qu’en plein air (LDB 14 l.74)', () => {
    const [ouvert, couloir] = [resoudre(CAT_4E, plan('.......', '.......', '.......'), assaillant, pareur(), EPEE, [50, 30]).d!, resoudre(CAT_4E, COULOIR, assaillant, pareur(), EPEE, [50, 30]).d!];
    expect([ouvert.mode, couloir.mode]).toEqual(['parade', 'parade']);
    expect(ouvert.target - couloir.target).toBe(20);
    expect(clos(couloir)).toEqual(['parade', -20]);
  });

  it('le Talent Combattant en espace clos lève la pénalité de la Parade (LDB 10 « Combattant en espace clos »)', () => {
    expect(parade(CAT_4E, COULOIR, pareur({ talents: [{ talentId: 'aguerri-du-banc', times: 1 }] }), HALLEBARDE)).toEqual([]);
  });

  it('la fenêtre de défense : la hallebarde porte −20 à l’attente ; déclarée la dague, la ligne quitte l’attente et le jet (LDB 14 l.74)', () => {
    const ouvrir = () => {
      const banc = ouvrirLeBanc({ catalogue: CAT_4E });
      const heros = pareur({ camp: 'groupe', weapons: [HALLEBARDE, DAGUE] });
      const orque = mk('o', 3, 1, { weapons: [EPEE] });
      banc.setState({ party: [heros], mode: 'battle', scene: COULOIR, gameTime: MIDI, battle: { combatants: [orque, heros], order: [orque.id, heros.id], turn: 0, round: 1, movementUsed: 0, log: [] } as never });
      seedBattleRng(4);
      expect(ouvrirLaDefense(banc.getState, banc.setState, orque, heros, EPEE, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
      banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
      return banc;
    };
    const hallebarde = ouvrir();
    expect(montants(defenseEnCours(hallebarde.getState())!.defenseEnv.parade)).toEqual([-20]);
    hallebarde.getState().jetLancer('cascade', idDeLaDefense(hallebarde.getState()));
    expect(clos(defenseEnCours(hallebarde.getState())!.result!.defenderDetail), 'le jet à la hallebarde').toEqual(['parade', -20]);
    const dague = ouvrir();
    dague.getState().jetRegler('cascade', 'armeDeParade', 'dague', idDeLaDefense(dague.getState()));
    expect(montants(defenseEnCours(dague.getState())!.defenseEnv.parade), 'l’attente').toEqual([]);
    dague.getState().jetLancer('cascade', idDeLaDefense(dague.getState()));
    expect(clos(defenseEnCours(dague.getState())!.result!.defenderDetail), 'le jet à la dague').toEqual(['parade']);
  });
});

describe('la Parade contre un tir en espace clos, l’Esquive fût-elle la meilleure défense', () => {
  const HALLEBARDE = arme('hallebarde', 'Longue');
  /** Le tireur Engagé au contact (la Parade et le Bout portant s'ouvrent) d'un héros dont l'Esquive passe la Parade ; la
   *  fenêtre ouverte (`maybeOpenDefense`), le héros passe en Parade, déclare au besoin son arme, puis jette. */
  const parerLeTir = (sc: Scene, declarer: boolean) => {
    const banc = ouvrirLeBanc({ catalogue: CAT_4E });
    const heros = mk('d', 4, 1, { camp: 'groupe', weapons: [HALLEBARDE], characteristics: { 'capacite-de-combat': 30, agilite: 60 }, engagedWith: ['o'] });
    const orque = mk('o', 3, 1, { weapons: [ARC, EPEE], engagedWith: ['d'] });
    banc.setState({ party: [heros], mode: 'battle', scene: sc, gameTime: MIDI, battle: { combatants: [orque, heros], order: [orque.id, heros.id], turn: 0, round: 1, movementUsed: 0, log: [] } as never });
    seedBattleRng(4);
    expect(ouvrirLaDefense(banc.getState, banc.setState, orque, heros, ARC, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
    const ouverte = defenseEnCours(banc.getState())!;
    expect([ouverte.mode, ouverte.modes], 'l’Esquive est la meilleure défense, la Parade reste offerte').toEqual(['esquive', ['parade', 'esquive']]);
    banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
    if (declarer) banc.getState().jetRegler('cascade', 'armeDeParade', 'hallebarde', idDeLaDefense(banc.getState()));
    const attente = montants(defenseEnCours(banc.getState())!.defenseEnv.parade.filter((l) => l.ref?.id === 'espace-clos'));
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    const d = defenseEnCours(banc.getState())!.result!.defenderDetail!;
    return { attente, jet: [d.mode, ...[...(d.mods ?? []), ...(d.difficultyParts ?? [])].filter((l) => l.ref?.id === 'espace-clos').map((l) => l.value)], cible: d.target };
  };

  it('au 4e, la hallebarde pare le tir dans le couloir à −20, déclarée ou non ; en plein air, rien (LDB 14 l.74)', () => {
    const [couloir, declaree, ouvert] = [parerLeTir(plan('#######', '.......', '#######'), false), parerLeTir(plan('#######', '.......', '#######'), true), parerLeTir(plan('.......', '.......', '.......'), false)];
    expect([couloir.attente, couloir.jet]).toEqual([[-20], ['parade', -20]]);
    expect([declaree.attente, declaree.jet, declaree.cible], 'l’arme déclarée : la même Parade').toEqual([[-20], ['parade', -20], couloir.cible]);
    expect([ouvert.attente, ouvert.jet]).toEqual([[], ['parade']]);
    expect(ouvert.cible - couloir.cible).toBe(20);
  });
});

describe('la fenêtre de défense lit le sol sous le défenseur', () => {
  it('au 4e, l’Esquive d’un héros dans la neige porte −30 à l’ouverture de sa fenêtre (LDB 14 l.82)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_4E });
    const heros = mk('h', 2, 1, { camp: 'groupe', characteristics: { 'capacite-de-combat': 10, agilite: 50 } });
    const orque = mk('o', 2, 0, { weapons: [EPEE] });
    banc.setState({ party: [heros], mode: 'battle', scene: plan('.....', '.bn..', '.....'), gameTime: MIDI, battle: { combatants: [orque, heros], order: [orque.id, heros.id], turn: 0, round: 1, movementUsed: 0, log: [] } as never });
    expect(ouvrirLaDefense(banc.getState, banc.setState, orque, heros, EPEE, { passe: PASSE })).toBe(true);
    expect(montants(defenseEnCours(banc.getState())!.defenseEnv.esquive)).toEqual([-30]);
  });
});

describe('l’Esquive réussie du Talent Combattant en espace clos (LDB 10 l.19 ; #5848)', () => {
  const COULOIR = plan('#######', '.......', '#######');
  const PLACE = plan('.......', '.......', '.......');
  const ESQUIVE = { skill: { id: 'esquive' } };
  const agile = (over: Parameters<typeof mk>[3] = {}) => mk('d', 4, 1, { talents: [{ talentId: 'combattant-en-espace-clos', times: 2 }], ...over });
  const dr = (cat: Catalogue, scene: Scene | null, c: Combatant, partyPos = { x: 0, y: 0 }) =>
    lireLePorteur(ouvrirLeBanc({ catalogue: cat, etat: { scene, partyPos, party: [c] } }).getState(), { porteur: c.id, teste: ESQUIVE }, cibleDuTest(50)).reussite;

  it('au 4e, +1 DR par niveau sur une case close, rien ailleurs ni sans scène ; au 5e, rien', () => {
    expect([dr(CAT_4E, COULOIR, agile()), dr(CAT_4E, PLACE, agile()), dr(CAT_4E, null, agile()), dr(CAT_5E, COULOIR, agile())]).toEqual([2, 0, 0, 0]);
  });

  it('le Test joué : +1 DR par niveau à sa réussite sur une case close, rien à son échec ni ailleurs', () => {
    const joue = (cat: Catalogue, scene: Scene, de: number) => {
      const c = agile({ camp: 'groupe', pos: undefined, characteristics: { agilite: 40 } });
      const banc = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true, etat: { scene, partyPos: { x: 3, y: 1 }, party: [c] } });
      runFlow(banc.getState, banc.setState, { kind: 'test', test: { ...ESQUIVE, difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      banc.getState().jetImposerLeResultat('cascade', de, idDuTest(banc.getState()));
      const { success, sl } = testOuvert(banc.getState())!;
      return { success, sl };
    };
    const gain = (cat: Catalogue, de: number) => {
      const [clos, ouvert] = [joue(cat, COULOIR, de), joue(cat, PLACE, de)];
      expect(clos.success).toBe(ouvert.success);
      return [clos.success, clos.sl - ouvert.sl];
    };
    expect([gain(CAT_4E, 20), gain(CAT_4E, 80), gain(CAT_5E, 20)]).toEqual([[true, 2], [false, 0], [true, 0]]);
  });

  it('l’Esquive opposée à un coup : +1 DR par niveau à sa réussite sur une case close, rien à son échec ni ailleurs', () => {
    const esquive = (cat: Catalogue, scene: Scene, de: number) => {
      const [a, d] = [mk('a', 3, 1), agile({ camp: 'groupe', characteristics: { agilite: 50 } })];
      ouvrirLeBanc({ catalogue: cat, etat: { scene, party: [d], mode: 'battle', battle: { combatants: [a, d], order: [a.id, d.id], turn: 0, round: 1, movementUsed: 0, log: [] } as never } });
      return resolveMelee(a, d, EPEE, desDe(deFixe(de)), { defense: 'esquive' }, cat).defenderDetail!.sl;
    };
    const gain = (cat: Catalogue, de: number) => esquive(cat, COULOIR, de) - esquive(cat, PLACE, de);
    expect([gain(CAT_4E, 20), gain(CAT_4E, 80), gain(CAT_5E, 20)]).toEqual([2, 0, 0]);
  });

  it('hors du combat, le porteur est jugé sur la case du groupe', () => {
    const aPied = agile({ pos: undefined });
    expect([dr(CAT_4E, COULOIR, aPied, { x: 3, y: 1 }), dr(CAT_4E, PLACE, aPied, { x: 3, y: 1 })]).toEqual([2, 0]);
  });
});
