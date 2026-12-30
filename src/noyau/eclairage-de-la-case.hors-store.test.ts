import { describe, it, expect } from 'vitest';
import { attackEnv, defenseEnv } from './combat/environnement';
import { openAttackCascade } from './combat/attaque';
import { previewDefense } from './combat/apercu';
import { resolveAttack } from './combat/resolution';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { battleRng, poserBattleRng, seedBattleRng } from './battleRng';
import { initialNet } from './etat';
import { jetsEnVue } from './index';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get } from './flowTypes';
import type { Scene } from './monde/scene';
import { ouvrirLeBanc } from './banc.testkit';
import { computeLightField, eclairageDeLaCase, rayonEnCases, type Viewer } from './monde/vision';
import { sceneLightField, spectateurDe, type VisionInput } from './visionState';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { terrainDeTest } from './monde/sceneCatalogue.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { type RollBreakdown } from '../engine/modeDeCombat';
import { refDeRegle } from '../engine/reglesChiffrees';
import { composer, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { talentMaxById } from '../engine/acquisitionTalents';
import type { Combatant, LigneDeModificateur, Weapon } from '../engine/types';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { AUCUN_VOYAGE } from './meteoDuLieu.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque, offrePosee } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

/**
 * L'éclairage de la case (`eclairageDeLaCase`) : la primitive, sur le catalogue de fixture de l'ambiance, puis l'attaque
 * de production (`attackEnv` → `attackModifiers` → jet) aux deux cœurs. LDB 14 l.75, l.79, l.85 ; LDB 74 l.58 ;
 * LDB 11 l.176 ; LDB 85 l.191 ; CRB 024 l.31 ; CRB 036 l.160 ; CRB 021 l.432
 */
const MIDI = 12 * 60;
const MINUIT = 23 * 60;

describe('eclairageDeLaCase — la primitive (catalogue de fixture)', () => {
  const CAT = catalogueDeTest(LIVRE_D_AMBIANCE);
  /** Une scène de plein air de `w` cases sur 3, à 2 m par case, sous le niveau de lumière `ambientLight` (horloge sans lui). */
  const scene = (w: number, ambientLight?: string, entities: unknown[] = []): Scene => ({
    id: 's', name: 's', dimensions: { w, h: 3 }, ambiance: 'exterieur', metresPerTile: 2, ambientLight,
    layers: [{ z: 0, tiles: new Array(w * 3).fill('herbe') }], entities, dialogues: [], triggers: [], encounters: [],
  }) as unknown as Scene;
  const ICI = { x: 0, y: 1 };
  /** L'éclairage de la case à `cases` cases à l'est pour `porteur`, posé en `ICI`, sous la lumière de production de la scène. */
  const eclairage = (s: Scene, porteur: Combatant, cases: number, gameTime = MIDI) => {
    const regard = spectateurDe(s, gameTime, [porteur], ICI, CAT);
    const vision: VisionInput = { catalogue: CAT, scene: s, battle: { combatants: [porteur] }, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: ICI, gameTime, lightLevel: null };
    return eclairageDeLaCase({ x: cases, y: 1 }, sceneLightField(vision, CAT, regard.extensionTiles).light, regard, CAT);
  };
  const nu = combattantDeTest({ id: 'nu', pos: ICI });
  const nocturne = (niveau: number) => combattantDeTest({ id: `nv${niveau}`, pos: ICI, talents: [{ talentId: 'vision-nocturne', times: niveau }] });

  it('le jour, une case à 42 cases est en pleine lumière : le rayon de vue n’y entre pas', () => {
    expect(eclairage(scene(50, 'jour'), nu, 42)).toBe('plein');
  });

  it('une lanterne de 20 m dans les ténèbres : pleine lumière sur tout son rayon, à 18 m comme au bord ; noir au-delà (LDB 74 l.58)', () => {
    const s = scene(30, 'tenebres');
    const light = computeLightField(s, 0, [{ pos: ICI, radiusTiles: rayonEnCases(20, 2) }], [], undefined, CAT);
    const regard: Viewer = { pos: ICI, radiusTiles: 0, darkTiles: 0 };
    expect([9, 10, 11].map((x) => eclairageDeLaCase({ x, y: 1 }, light, regard, CAT))).toEqual(['plein', 'plein', 'noir']);
  });

  it('la nuit et le crépuscule sans source : pénombre à toute distance ; les ténèbres : noir', () => {
    for (const niveau of ['nuit', 'crepuscule']) expect([1, 4, 40].map((x) => eclairage(scene(50, niveau), nu, x)), niveau).toEqual(['penombre', 'penombre', 'penombre']);
    expect([1, 40].map((x) => eclairage(scene(50, 'tenebres'), nu, x))).toEqual(['noir', 'noir']);
  });

  it('la nuit de l’horloge en plein air est une pénombre ; une scène posée `jour` reste en pleine lumière à minuit', () => {
    expect(eclairage(scene(10), nu, 3, MINUIT)).toBe('penombre');
    expect(eclairage(scene(10, 'jour'), nu, 3, MINUIT)).toBe('plein');
  });

  it('l’Infravision voit en pleine lumière dans les ténèbres (LDB 85 l.191)', () => {
    expect(eclairage(scene(50, 'tenebres'), combattantDeTest({ id: 'iv', pos: ICI, traits: [{ id: 'infravision' }] }), 40)).toBe('plein');
  });

  it('la Vision nocturne voit clairement à 20 m par Niveau sous une faible lumière (LDB 11 l.176)', () => {
    expect([10, 11].map((x) => eclairage(scene(50, 'nuit'), nocturne(1), x))).toEqual(['plein', 'penombre']);
    expect([20, 21].map((x) => eclairage(scene(50, 'nuit'), nocturne(2), x))).toEqual(['plein', 'penombre']);
  });

  it('la Vision nocturne étend de 20 m par Niveau le rayon de toute source (LDB 11 l.176)', () => {
    const feu = scene(40, 'tenebres', [{ id: 'f', kind: 'prop', pos: ICI, decor: { id: 'feu-camp' } }]);
    expect([5, 6].map((x) => eclairage(feu, nu, x)), 'le feu de 10 m seul').toEqual(['plein', 'noir']);
    expect([15, 16].map((x) => eclairage(feu, nocturne(1), x))).toEqual(['plein', 'noir']);
    expect([25, 26].map((x) => eclairage(feu, nocturne(2), x))).toEqual(['plein', 'noir']);
  });

  it('le trait Vision nocturne accorde le Talent : 20 m clairs et 20 m d’extension, 10 cases à 2 m ; deux Niveaux, 20 (LDB 11 l.176 ; LDB 85 l.191)', () => {
    const regard = (porteur: Combatant) => {
      const { darkTiles, extensionTiles } = spectateurDe(scene(30, 'nuit'), MIDI, [porteur], ICI, CAT);
      return [darkTiles, extensionTiles];
    };
    expect(regard(combattantDeTest({ id: 'g', pos: ICI, traits: [{ id: 'vision-nocturne' }] }))).toEqual([10, 10]);
    expect(regard(nocturne(2))).toEqual([20, 20]);
    expect(regard(nu)).toEqual([0, 0]);
  });

  it('sous le cœur 5e, le Talent Vision nocturne ne se prend qu’une fois (CRB 021 l.430-432)', () => {
    const CAT_5E = composer(LIVRE_D_AMBIANCE, { regles: {}, coeur: '5e' });
    const porteur = combattantDeTest({ id: 'p', pos: ICI, characteristics: { initiative: 40 } });
    expect([talentMaxById(porteur, 'vision-nocturne', undefined, CAT), talentMaxById(porteur, 'vision-nocturne', undefined, CAT_5E)]).toEqual([4, 1]);
  });

  it('la Vision nocturne ne voit rien sous un ambiant nul sans source (LDB 11 l.176 ; CRB 021 l.432)', () => {
    expect([1, 10].map((x) => eclairage(scene(20, 'tenebres'), nocturne(2), x))).toEqual(['noir', 'noir']);
  });
});

/** Les fixtures de production : une plaine de 60 cases sur 20, à 2 m par case, sous `ambientLight` ; l’état du combat. Ses
 *  porteurs sont déclarés en fixture : la pelouse de la plaine, et un Trait qui accorde un Talent de Vision nocturne. */
const avecPorteurs = (composition: Composition) => catalogueAvec({
  'terrains.json': [terrainDeTest('pelouse-du-banc')],
  'traits.json': [{ id: 'yeux-du-banc', type: 'traits', label: 'Yeux du banc', source: { book: 'livre-de-base', page: 1 }, passive: [{ op: 'grantTalent', talent: { id: 'nyctalope-du-banc' } }] }],
  'talents.json': [{ id: 'nyctalope-du-banc', type: 'talents', label: 'Nyctalope du banc', source: { book: 'livre-de-base', page: 1 }, max: 1, test: null, specs: [], passive: [{ op: 'visionNocturne', rangeM: 20, extensionM: 20 }] }],
}, composition);
const CAT_4E = avecPorteurs({ regles: {} });
const CAT_5E = avecPorteurs({ regles: {}, coeur: '5e' });
const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 100, qualities: [], uid: 'arc' } as Weapon;
const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'epee', hand: 'main', hands: 1 } as Weapon;
const mk = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y: 5 }, wounds: blessuresDeBase(12), characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40 }, ...over });
const scene = (ambientLight?: string): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 60, h: 20 }, ambiance: 'exterieur', metresPerTile: 2, ambientLight,
     layers: [{ z: 0, tiles: new Array(60 * 20).fill('pelouse-du-banc') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;
const etat = (cat: Catalogue, combattants: Combatant[], sc: Scene, gameTime = MIDI) =>
  (() => ({ suspendedCascades: [], scene: sc, battle: { combatants: combattants, movementUsed: 0 }, facing: {}, gameTime, catalogue: cat, net: initialNet(), ecrireAuJournal: () => {} })) as unknown as Get & (() => JeuDuNoyau);
const montants = (l: LigneDeModificateur[]) => l.map((x) => ('value' in x ? x.value : 'dr' in x ? `DR ${x.dr}` : x.sens));

describe('l’éclairage de la cible à l’attaque, par la production, aux deux cœurs', () => {
  const tireur = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
  const cibleAuTir = mk('c', 25);
  const cibleAuContact = mk('m', 6);
  /** Les lignes de `cible-dissimulee` de l'attaque de `tireur` sur `cible`, de l'environnement au Test (`attackModifiers`). */
  const lignes = (cat: Catalogue, sc: Scene, cible: Combatant, w: Weapon, gameTime = MIDI): LigneDeModificateur[] => {
    const { env } = attackEnv(etat(cat, [tireur, cible], sc, gameTime), tireur, cible, w, { tirImmobile: true });
    const m = w.type === 'distance'
      ? attackModifiers(tireur, cible, w, { kind: 'distance', env }, cat)
      : attackModifiers(tireur, cible, w, { kind: 'melee', env }, cat);
    return [...m.mods, ...m.modsDR, ...m.sources].filter((l) => l.ref?.id === 'cible-dissimulee');
  };
  const ref = refDeRegle('cible-dissimulee');

  it('au 4e : pleine lumière sans ligne ; pénombre −20 au tir et rien en mêlée ; noir −30 au tir et −20 en mêlée (LDB 14 l.75, l.79, l.85)', () => {
    expect([montants(lignes(CAT_4E, scene('jour'), cibleAuTir, ARC)), montants(lignes(CAT_4E, scene('jour'), cibleAuContact, EPEE))]).toEqual([[], []]);
    expect([montants(lignes(CAT_4E, scene('nuit'), cibleAuTir, ARC)), montants(lignes(CAT_4E, scene('nuit'), cibleAuContact, EPEE))]).toEqual([[-20], []]);
    expect([montants(lignes(CAT_4E, scene('tenebres'), cibleAuTir, ARC)), montants(lignes(CAT_4E, scene('tenebres'), cibleAuContact, EPEE))]).toEqual([[-30], [-20]]);
  });

  it('au 4e, le crépuscule et la nuit de l’horloge sont une pénombre : −20 au tir, rien en mêlée ; une scène `jour` à minuit, rien', () => {
    expect(montants(lignes(CAT_4E, scene('crepuscule'), cibleAuTir, ARC))).toEqual([-20]);
    expect([montants(lignes(CAT_4E, scene(), cibleAuTir, ARC, MINUIT)), montants(lignes(CAT_4E, scene(), cibleAuContact, EPEE, MINUIT))]).toEqual([[-20], []]);
    expect(montants(lignes(CAT_4E, scene('jour'), cibleAuTir, ARC, MINUIT))).toEqual([]);
  });

  it('au 5e : pénombre −1 DR au tir sans Désavantage ; noir −3 DR au tir et la source au tir comme en mêlée (CRB 024 l.31 ; CRB 036 l.160)', () => {
    expect([montants(lignes(CAT_5E, scene('nuit'), cibleAuTir, ARC)), montants(lignes(CAT_5E, scene('nuit'), cibleAuContact, EPEE))]).toEqual([['DR -1'], []]);
    expect(lignes(CAT_5E, scene('tenebres'), cibleAuTir, ARC)).toEqual([
      { label: 'Noir complet', famille: 'circonstance', ref, dr: -3 },
      { label: 'Obscurité', famille: 'circonstance', ref, sens: 'desavantage', cause: 'regles/cible-dissimulee/obscurite' },
    ]);
    expect(montants(lignes(CAT_5E, scene('tenebres'), cibleAuContact, EPEE))).toEqual(['desavantage']);
  });

  it('la lanterne en main éclaire la cible de son halo : plus aucune ligne dans les ténèbres (LDB 74 l.58)', () => {
    const lanterne = { uid: 'l', trappingId: 'lanterne-du-banc', equipped: true, passive: [{ op: 'light' as const, radiusM: 20 }] };
    const porteur = mk('t', 5, { camp: 'groupe', weapons: [ARC], items: [lanterne] as unknown as Combatant['items'] });
    const { env } = attackEnv(etat(CAT_4E, [porteur, cibleAuContact], scene('tenebres')), porteur, cibleAuContact, EPEE);
    expect(env.filter((l) => l.ref?.id === 'cible-dissimulee')).toEqual([]);
  });

  it('le jet : au 4e, le noir rabat la cible de 30 ; au 5e, sa source fait de 19 un 91 (LDB 14 l.85 ; CRB 024 l.50-54)', () => {
    const tirer = (cat: Catalogue, sc: Scene, d: number) => {
      const rng = battleRng();
      poserBattleRng({ ...desEnSuite([d], { borne: true, ensuite: 1 }), graine: () => 0 });
      try { return resolveAttack(etat(cat, [tireur, cibleAuTir], sc), tireur, cibleAuTir, ARC, jeterLeD100, undefined, undefined, false, true)!.res.attackerDetail!; } finally { poserBattleRng(rng); }
    };
    expect(tirer(CAT_4E, scene('jour'), 15).target - tirer(CAT_4E, scene('tenebres'), 15).target).toBe(30);
    ouvrirLeBanc({ catalogue: CAT_5E });
    const [clair, noir] = [tirer(CAT_5E, scene('jour'), 19), tirer(CAT_5E, scene('tenebres'), 19)];
    expect([noir.roll, noir.sources?.map((s) => s.cause)]).toEqual([91, ['regles/cible-dissimulee/obscurite']]);
    expect(clair.target).toBe(noir.target);
  });

  it('l’attaquant à Vision nocturne voit clairement sa cible la nuit, pas dans les ténèbres (LDB 11 l.176 ; LDB 14 l.75, l.79 ; CRB 021 l.432 ; CRB 024 l.31 ; CRB 036 l.160)', () => {
    const heros = mk('h', 12, { camp: 'groupe' });
    const au = (cat: Catalogue, sc: Scene, tireurDe: Combatant, cible: Combatant, w: Weapon) =>
      montants(attackEnv(etat(cat, [tireurDe, cible], sc), tireurDe, cible, w, { tirImmobile: true }).env.filter((l) => l.ref?.id === 'cible-dissimulee'));
    const gobelin = mk('g', 5, { traits: [{ id: 'yeux-du-banc' }], weapons: [ARC] });
    const archer = mk('a', 5, { weapons: [ARC] });
    expect([au(CAT_4E, scene('nuit'), gobelin, heros, ARC), au(CAT_4E, scene('nuit'), archer, heros, ARC)]).toEqual([[], [-20]]);
    expect([au(CAT_5E, scene('nuit'), gobelin, heros, ARC), au(CAT_5E, scene('nuit'), archer, heros, ARC)]).toEqual([[], ['DR -1']]);
    const auContact = mk('c', 6, { camp: 'groupe' });
    expect([au(CAT_4E, scene('tenebres'), gobelin, auContact, EPEE), au(CAT_5E, scene('tenebres'), gobelin, auContact, EPEE)]).toEqual([[-20], ['desavantage']]);
  });
});

describe('la défense dans le noir, de `defenseEnv` au jet, aux deux cœurs', () => {
  const assaillant = mk('a', 5, { camp: 'groupe', weapons: [EPEE] });
  const archer = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
  /** Un pareur : son Corps à corps passe son Esquive, sa meilleure défense est la Parade. */
  const pareur = (over: Parameters<typeof combattantDeTest>[0] = {}) =>
    mk('d', 6, { weapons: [EPEE], characteristics: { 'capacite-de-combat': 50, agilite: 20 }, ...over });
  /** Les lignes de contexte de la défense de `defenseur` contre `attaquant` (`defenseEnv`), en montants, par mode. */
  const parMode = (cat: Catalogue, sc: Scene, attaquant: Combatant | undefined, defenseur = pareur()) => {
    const { parade, esquive } = defenseEnv(etat(cat, [...(attaquant ? [attaquant] : []), defenseur], sc)(), defenseur, attaquant, defenseur.weapons[0]);
    return { parade: montants(parade), esquive: montants(esquive) };
  };
  /** Le détail du jet de défense d'une attaque d'`assaillant` résolue par la production (`resolveAttack`), dés posés. */
  const defendre = (cat: Catalogue, sc: Scene, des: number[], defenseur = pareur()) => {
    const rng = battleRng();
    poserBattleRng({ ...desEnSuite(des, { borne: true, ensuite: 1 }), graine: () => 0 });
    try { return resolveAttack(etat(cat, [assaillant, defenseur], sc), assaillant, defenseur, EPEE, jeterLeD100)!.res.defenderDetail!; } finally { poserBattleRng(rng); }
  };

  it('au 4e, la Parade contre un attaquant dans le noir est Difficile ; ni l’Esquive, ni la pleine lumière, ni la pénombre (LDB 14 l.79)', () => {
    expect(parMode(CAT_4E, scene('tenebres'), assaillant)).toEqual({ parade: [-20], esquive: [] });
    expect(parMode(CAT_4E, scene('tenebres'), archer), 'contre un tir aussi').toEqual({ parade: [-20], esquive: [] });
    expect(parMode(CAT_4E, scene('jour'), assaillant)).toEqual({ parade: [], esquive: [] });
    expect(parMode(CAT_4E, scene('nuit'), assaillant)).toEqual({ parade: [], esquive: [] });
  });

  it('au 5e, la Parade dans le noir porte la source de Désavantage, l’Esquive non (CRB 024 l.31 ; CRB 036 l.72-74)', () => {
    expect(parMode(CAT_5E, scene('tenebres'), assaillant)).toEqual({ parade: ['desavantage'], esquive: [] });
    expect(parMode(CAT_5E, scene('tenebres'), archer)).toEqual({ parade: ['desavantage'], esquive: [] });
    expect(parMode(CAT_5E, scene('jour'), assaillant)).toEqual({ parade: [], esquive: [] });
  });

  it('l’Esquive d’un cavalier garde sa ligne ; sans attaquant (Désengagement), l’Esquive seule, même dans le noir (LDB 14 l.182 ; LDB 15 l.49)', () => {
    const cavalier = pareur({ mountId: 'h' });
    expect(parMode(CAT_4E, scene('jour'), assaillant, cavalier)).toEqual({ parade: [], esquive: [-20] });
    expect(parMode(CAT_4E, scene('tenebres'), assaillant, cavalier)).toEqual({ parade: [-20], esquive: [-20] });
    expect(parMode(CAT_4E, scene('tenebres'), undefined, cavalier)).toEqual({ parade: [], esquive: [-20] });
    expect(parMode(CAT_5E, scene('tenebres'), undefined)).toEqual({ parade: [], esquive: [] });
  });

  it('le jet : au 4e, la Parade dans le noir vise 20 de moins ; l’aperçu annonce la même Difficulté (LDB 14 l.79 ; LDB 13 l.118)', () => {
    const [clair, noir] = [defendre(CAT_4E, scene('jour'), [50, 30]), defendre(CAT_4E, scene('tenebres'), [50, 30])];
    expect([clair.mode, noir.mode]).toEqual(['parade', 'parade']);
    expect(clair.target - noir.target).toBe(20);
    const defenseur = pareur();
    const sc = scene('tenebres');
    const apercu = previewDefense(defenseur, { mode: 'parade', parryWeapon: EPEE, vsWeapon: EPEE, defenseEnv: defenseEnv(etat(CAT_4E, [assaillant, defenseur], sc)(), defenseur, assaillant, EPEE) }, CAT_4E);
    expect([apercu.difficulty, apercu.difficultyParts]).toEqual([noir.difficulty, noir.difficultyParts]);
  });

  it('le jet : au 5e, la source de la Parade dans le noir fait de 19 un 91, et l’aperçu la porte (CRB 024 l.31, l.50-54)', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const [clair, noir] = [defendre(CAT_5E, scene('jour'), [50, 19]), defendre(CAT_5E, scene('tenebres'), [50, 19])];
    expect([clair.roll, clair.sources]).toEqual([19, undefined]);
    expect([noir.roll, noir.sources?.map((s) => s.cause)]).toEqual([91, ['regles/cible-dissimulee/obscurite']]);
    const defenseur = pareur();
    const apercu = previewDefense(defenseur, { mode: 'parade', parryWeapon: EPEE, vsWeapon: EPEE, defenseEnv: defenseEnv(etat(CAT_5E, [assaillant, defenseur], scene('tenebres'))(), defenseur, assaillant, EPEE) }, CAT_5E);
    expect(apercu.sources?.map((s) => s.cause)).toEqual(['regles/cible-dissimulee/obscurite']);
  });

  it('la fenêtre de défense fige les lignes à son ouverture : la lumière revenue, le jet et la Résilience lisent encore le noir (LDB 14 l.79 ; LDB 17 l.68)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_4E });
    const heros = pareur({ camp: 'groupe', resilience: 1 });
    const orque = mk('o', 5, { weapons: [EPEE] });
    banc.setState({ party: [heros], mode: 'battle', scene: scene('tenebres'), gameTime: MIDI, battle: { combatants: [orque, heros], order: [orque.id, heros.id], turn: 0, round: 1, movementUsed: 0, log: [] } as never });
    seedBattleRng(4);
    expect(ouvrirLaDefense(banc.getState, banc.setState, orque, heros, EPEE, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
    expect(montants(defenseEnCours(banc.getState())!.defenseEnv.parade)).toEqual([-20]);
    banc.setState({ scene: scene('jour') });
    const noir = (d: RollBreakdown | undefined) => [...(d?.mods ?? []), ...(d?.difficultyParts ?? [])].filter((l) => l.ref?.id === 'cible-dissimulee').map((l) => l.value);
    banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    expect(noir(defenseEnCours(banc.getState())!.result!.defenderDetail), 'le jet').toEqual([-20]);
    banc.getState().jetForcerLaReussite('cascade', idDeLaDefense(banc.getState()));
    expect(noir(defenseEnCours(banc.getState())!.result!.defenderDetail), 'la Résilience').toEqual([-20]);
  });

  it('au 5e, la ligne du défenseur de la fenêtre porte la source de la Parade dans le noir, avant le jet (CRB 024 l.31, l.50-54)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    const heros = pareur({ camp: 'groupe' });
    const orque = mk('o', 5, { weapons: [EPEE] });
    banc.setState({ party: [heros], mode: 'battle', scene: scene('tenebres'), gameTime: MIDI, battle: { combatants: [orque, heros], order: [orque.id, heros.id], turn: 0, round: 1, movementUsed: 0, log: [] } as never });
    seedBattleRng(4);
    ouvrirLaDefense(banc.getState, banc.setState, orque, heros, EPEE, { passe: PASSE });
    banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
    const ligne = jetsEnVue(banc.getState()).find((v) => v.flux === 'cascade')?.lignes.find((l) => l.genre === 'test' && l.qui === heros.id);
    expect(ligne && 'sources' in ligne ? ligne.sources?.map((l) => l.cause) : null).toEqual(['regles/cible-dissimulee/obscurite']);
  });

  it('la 2ᵉ frappe à deux armes fige les lignes de défense de son jet : après +1 DR, la Parade du défenseur reste Difficile dans le noir (LDB 10 l.769 ; LDB 14 l.79 ; LDB 12 l.40)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_4E });
    const arme = (uid: string, hand: 'main' | 'secondaire'): Weapon => ({ ...EPEE, uid, label: uid, hand });
    const heros = mk('h', 5, { camp: 'groupe', weapons: [arme('m', 'main'), arme('o', 'secondaire')], fortune: 2, engagedWith: ['f'], characteristics: { 'capacite-de-combat': 50, agilite: 30 } });
    const pareurEngage = pareur({ id: 'f', engagedWith: ['h'], characteristics: { 'capacite-de-combat': 60, agilite: 10 } });
    seedBattleRng(1);
    banc.setState({ party: [heros], mode: 'battle', scene: scene('tenebres'), gameTime: MIDI,
      battle: { combatants: [heros, pareurEngage], order: ['h', 'f'], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, loadoutSwapped: false, reachable: new Map() } as never,
      pendingDualStrike: { attackerId: 'h', offWeaponUid: 'o', jet: 30 } as never,
      ...offrePosee('h') });
    banc.getState().frapperDeLaSecondeArme('f');
    const noir = (d: RollBreakdown | undefined) => [d?.mode, ...[...(d?.mods ?? []), ...(d?.difficultyParts ?? [])].filter((l) => l.ref?.id === 'cible-dissimulee').map((l) => l.value)];
    expect(noir(attaqueEnCours(banc.getState())!.result!.defenderDetail), 'le jet').toEqual(['parade', -20]);
    banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    expect(noir(attaqueEnCours(banc.getState())!.result!.defenderDetail), 'après +1 DR').toEqual(['parade', -20]);
  });

  it('l’attaque pilotée fige les lignes de défense de son jet, et la défense surfacée les reprend, la lumière revenue (LDB 14 l.79 ; LDB 13 l.123)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_4E });
    const heros = pareur({ camp: 'groupe' });
    const orque = mk('o', 5, { weapons: [EPEE] });
    banc.setState({ party: [heros], mode: 'battle', scene: scene('tenebres'), gameTime: MIDI, net: { ...banc.getState().net, gmSeat: 0 },
      battle: { combatants: [orque, heros], order: [orque.id, heros.id], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, reachable: new Map() } as never });
    seedBattleRng(4);
    openAttackCascade(banc.getState, banc.setState, { attackerId: orque.id, targetId: heros.id, location: null, result: null, weaponUid: EPEE.uid }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(banc.getState());
    expect(montants(attaqueEnCours(banc.getState())!.defenseEnv!.parade), 'figées au jet').toEqual([-20]);
    banc.setState({ scene: scene('jour') });
    banc.getState().jetValider('cascade');
    expect(montants(defenseEnCours(banc.getState())!.defenseEnv.parade), 'reprises par la fenêtre').toEqual([-20]);
  });
});
