/**
 * Le temps du lieu au combat (MyEdO/game#6498) : la portée où il borne la vue, et la poudre qu'il gâte.
 * EDOC 052 l.31, l.35 ; Lustria 83 l.48, l.56
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { findTrappingById, type TrappingData } from '../data';
import { setDataset } from '../data/overrides';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { loadWeapon } from '../engine/items/munitions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponLoaded } from '../engine/weaponLoad';
import { ouvrirLeBanc } from './banc.testkit';
import { buildAiInput } from './combat/vueIA';
import { castTargetSightBlocked } from './combat/deplacement';
import { gaterLaPoudreAuDebutDuCombat, estamperLeCiel } from './combat/meteo';
import { previewAttack } from './combat/apercu';
import { runEnemyAI } from './combat/tourDeLIA';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { testScene } from '../scenes/scene.testkit';
import { catalogueSousLesTempsDeTest, voyageSous } from './meteoDuLieu.testkit';
import { chooseEnemyAction } from './monde/ai';
import { applyShipPostes } from './monde/shipPostes';
import { type Scene } from './monde/scene';
import { footprintChebyshev, footprintN } from './monde/footprint';
import { sourcesEnVue } from './monde/porteurs';
import { voileDuLieu } from './meteoDuLieu';
import { batteryBlock } from './apercusDuCiblage';
import { computeStateVisible, perceivedTiles } from './visionState';
import { bordeeDeLIA } from './equipageEnCombat.testkit';
import { emptyScene } from './monde/sceneNeuve';

const POUDRE = 'poudre-de-banc';
const CORDE = 'corde-de-banc';
const REPETITION = 'repetition-de-banc';
const CHARGE = 'charge-de-banc';
const objet = (id: string, categorie: TrappingData['categorie'], groupe: string, reste: Partial<TrappingData> = {}): TrappingData => ({
  id, label: id, categorie, subType: { id: groupe }, enc: 0, availability: null, range: 100, damage: { plusBF: false, flat: 4 }, qualities: [], price: null,
  source: { book: 'livre-de-base', page: 1 }, ...reste,
});
const RECHARGE: TrappingData['qualities'] = [{ id: 'recharge', value: 2 }];

beforeEach(() => {
  const original = [...collectionDuCatalogue('trappings', catalogueDuProcessus())];
  onTestFinished(() => setDataset('trappings', original));
  setDataset('trappings', [
    ...original,
    objet(POUDRE, 'distance', 'poudre-noire', { qualities: RECHARGE, munitions: [CHARGE] }),
    objet(REPETITION, 'distance', 'poudre-noire', { qualities: [...RECHARGE!, { id: 'a-repetition', value: 2 }], munitions: [CHARGE] }),
    objet(CORDE, 'distance', 'arbalete', { qualities: RECHARGE, munitions: [CHARGE] }),
    objet(CHARGE, 'ammunition', 'poudre-noire', { packSize: 3 }),
  ]);
});

/** Un tireur du camp `camp` en (0, 0), l'arme `arme` chargée en main, sous le temps `temps` à l'heure `heure`, à deux
 *  mètres par case ; `pres` à six mètres, `loin` à dix, `geant` à six de son empreinte (quatre cases), et le combat ouvert
 *  sous ce temps, que porte la scène ou, `enVoyage`, le jour de voyage. */
function combatSous(temps: string, { heure = 6, arme = CORDE, camp = 'groupe', geant = false, enVoyage = false, etat }: { etat?: string; heure?: number; arme?: string; camp?: 'groupe' | 'ennemis'; geant?: boolean; enVoyage?: boolean } = {}) {
  const adverse = camp === 'groupe' ? 'ennemis' : 'groupe';
  const [main, munition] = [arme, CHARGE].map((id) => itemFromTrappingById(id, idsDeTest)!);
  if (etat) main.etat = { id: etat };
  const tireur = combattantDeTest({
    id: 'tireur', camp, pos: { x: 0, y: 0 }, items: [main, munition], loadouts: [{ id: 'tir', main: main.uid }], activeLoadoutId: 'tir', ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}),
  });
  recomputeLoadout(tireur);
  loadWeapon(findTrappingById, tireur, tireur.weapons.find((w) => w.uid === main.uid)!);
  const [pres, loin] = [['pres', 3], ['loin', 5]].map(([id, x]) => combattantDeTest({ id: id as string, camp: adverse, pos: { x: x as number, y: 0 } }));
  const combatants = geant ? [tireur, combattantDeTest({ id: 'geant', camp: adverse, size: 'monstrueuse', pos: { x: 3, y: 0 } })] : [tireur, pres, loin];
  const battle: BattleState = {
    combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const scene = { ...emptyScene('voile-du-temps'), ambiance: 'exterieur', metresPerTile: 2, ...(enVoyage ? {} : { meteo: { temps: { id: temps } } }) } as Scene;
  const banc = ouvrirLeBanc({ etat: { battle, mode: 'battle', party: combatants.filter((x) => x.camp === 'groupe'), scene, gameTime: heure * 60, lightLevel: 1, ...(enVoyage ? { travelPlan: voyageSous(temps as never) as unknown as Jeu['travelPlan'] } : {}) } });
  banc.recomposer(catalogueSousLesTempsDeTest(banc.getState().catalogue));
  estamperLeCiel(banc.getState, banc.setState, battle.order);
  gaterLaPoudreAuDebutDuCombat(banc.getState, banc.setState, battle.order);
  const c = (id: string) => banc.getState().battle!.combatants.find((x) => x.id === id)!;
  return { banc, c, qte: () => c('tireur').items!.find((i) => i.uid === munition.uid)?.qty, chargee: () => weaponLoaded(c('tireur'), c('tireur').weapons.find((w) => w.uid === main.uid)!) };
}

describe('un temps qui réduit la visibilité borne la vue du combat', () => {
  const vus = ({ banc, c }: ReturnType<typeof combatSous>) => ['pres', 'loin'].map((id) => ({
    tir: previewAttack(banc.getState, c('tireur'), c(id)).blocked,
    sort: castTargetSightBlocked(banc.getState, c('tireur'), c(id)),
    groupe: computeStateVisible(banc.getState()).has(`${c(id).pos!.x},0,0`),
    ennemi: perceivedTiles(banc.getState(), c(id)).has('0,0,0'),
  }));
  const VU = { tir: null, sort: false, groupe: true, ennemi: true };
  it('au-delà de sa portée, ni tir, ni sort, ni regard des deux camps', () => {
    expect(vus(combatSous('brume-du-matin'))).toEqual([VU, { tir: 'ligneDeVue', sort: true, groupe: false, ennemi: false }]);
  });
  it('hors de son créneau, la vue est libre', () => {
    expect(vus(combatSous('brume-du-matin', { heure: 12 }))).toEqual([VU, VU]);
  });
  it('un créneau qui se ferme en plein combat rend la vue', () => {
    const essai = combatSous('brume-du-matin');
    essai.banc.setState({ gameTime: 9 * 60 });
    expect(vus(essai)).toEqual([VU, VU]);
  });
  it('le temps que porte le jour de voyage borne aussi le regard de l’ennemi piloté', () => {
    for (const enVoyage of [false, true]) {
      const { banc, c } = combatSous('brume-du-matin', { camp: 'ennemis', enVoyage });
      const { perceived } = buildAiInput(c('tireur'), banc.getState);
      expect([enVoyage, perceived!().has('3,0,0'), perceived!().has('5,0,0')]).toEqual([enVoyage, true, false]);
    }
  });
  it('l’ennemi piloté tire sur un grand corps dont il voit le bord, l’ancre hors de vue', () => {
    const { banc, c } = combatSous('brume-du-matin', { camp: 'ennemis', geant: true });
    const [tireur, corps] = [c('tireur'), c('geant')];
    tireur.pos = { x: corps.pos!.x + footprintN(corps) + 2, y: 0 };
    const vue = buildAiInput(tireur, banc.getState);
    expect(vue.perceived!().has(`${corps.pos!.x},0,0`), 'prémisse : l’ancre est au-delà de la portée').toBe(false);
    expect(chooseEnemyAction(vue)).toMatchObject({ kind: 'tir', targetId: 'geant' });
  });
  it('un grand corps voit et se voit de son empreinte entière', () => {
    const { banc, c } = combatSous('brume-du-matin', { geant: true });
    const corps = c('geant');
    corps.pos = { x: 6, y: 0 };
    const petit = c('tireur');
    const cote = footprintN(corps);
    for (const [x, vu] of [[6 + cote + 2, true], [6 + cote + 3, false], [3, true], [2, false]] as const) {
      petit.pos = { x, y: 0 };
      const etat = banc.getState();
      expect([x, footprintChebyshev(petit.pos, 1, corps.pos, cote) <= 3]).toEqual([x, vu]);
      const enVue = (de: typeof petit) => [...sourcesEnVue(etat.battle!, etat.scene!, voileDuLieu(etat, de), de, () => true, etat.catalogue)].map(({ id }) => id);
      expect([x, castTargetSightBlocked(banc.getState, petit, corps), previewAttack(banc.getState, petit, corps).blocked, enVue(petit), enVue(corps), perceivedTiles(etat, corps).has(`${x},0,0`)])
        .toEqual(vu ? [x, false, null, ['geant'], ['tireur'], true] : [x, true, 'ligneDeVue', [], [], false]);
    }
  });
  it('à l’ouverture réelle, la carte ne se découvre pas au-delà de sa portée', () => {
    const banc = ouvrirLeBanc({ etat: { party: [combattantDeTest({ id: 'h', camp: 'groupe' })] } });
    banc.recomposer(catalogueSousLesTempsDeTest(banc.getState().catalogue));
    banc.setState({ gameTime: 6 * 60, lightLevel: 1 });
    banc.getState().lancerLaScene({ ...testScene(), ambiance: 'exterieur', metresPerTile: 2, meteo: { temps: { id: 'brume-du-matin' as string } } } as Scene);
    const scene = banc.getState().scene!.id;
    const avant = new Set(banc.getState().explored[scene]);
    banc.getState().lancerLeCombat('enc-mutants');
    const postes = banc.getState().battle!.combatants.filter((c) => c.camp === 'groupe').map((c) => c.pos!);
    const neuves = [...banc.getState().explored[scene]].filter((k) => !avant.has(k)).map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
    expect(postes.length).toBeGreaterThan(0);
    expect(neuves.filter((c) => postes.every((p) => footprintChebyshev(p, 1, c, 1) > 3))).toEqual([]);
  });
});

describe('un objet préservé échappe au temps qu’il fait (ISS 14 l.19)', () => {
  it('la pluie diluvienne ne mouille pas sa poudre, ni à l’ouverture ni au tir ; le blizzard l’empêche toujours de tirer', () => {
    const sous = (temps: string, etat?: string) => { const s = combatSous(temps, { arme: POUDRE, etat }); return [s.chargee(), previewAttack(s.banc.getState, s.c('tireur'), s.c('pres')).blocked === 'temps']; };
    expect([sous('pluie-diluvienne'), sous('pluie-diluvienne', 'conserve'), sous('blizzard', 'conserve')]).toEqual([[false, true], [true, false], [true, true]]);
  });
});

describe('la bordée subit le temps du lieu', () => {
  /** Deux coques à `cases` cases de dix mètres, une pièce de poudre à tribord de `tireuse`, du camp `camp`, au cap
   *  `cap`, `baliste` à bâbord, `fumee` entre elles, le chef de pièce au bord de la cible en `vigie`,
   *  `mort` ou non, une seconde pièce de tribord sans chef si `aveugle`, sous le temps `temps`. */
  function coquesSous(temps: string, cases: number, { camp = 'groupe', baliste = false, fumee = false, cap = 'N', vigie = false, mort = false, aveugle = false }: { camp?: 'groupe' | 'ennemis'; baliste?: boolean; fumee?: boolean; cap?: 'N' | 'E'; vigie?: boolean; mort?: boolean; aveugle?: boolean } = {}) {
    const coque = (id: string, camp: 'groupe' | 'ennemis', x: number, reste: object = {}) => combattantDeTest({ id, camp, bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', pos: { x, y: 5 }, weapons: [], ...reste });
    const piece = (uid: string, side: string, arme: string) => ({ side, crewIds: ['canonnier'], item: { ...itemFromTrappingById(arme, idsDeTest)!, uid } });
    const postes = [piece('piece', 'tribord', POUDRE), ...(baliste ? [piece('baliste', 'babord', CORDE)] : []), ...(aveugle ? [{ ...piece('aveugle', 'tribord', POUDRE), crewIds: [] }] : [])];
    const tireuse = coque('tireuse', camp, 2, { crewIds: ['canonnier'], postes });
    const cible = coque('cible', camp === 'groupe' ? 'ennemis' : 'groupe', 2 + footprintN(tireuse) + cases - 1);
    const combatants = [tireuse, combattantDeTest({ id: 'canonnier', camp, pos: { x: vigie ? cible.pos!.x - 1 : 2, y: 5 }, skills: [{ id: 'voile', characteristic: 'agilite', advances: 60 }, { id: 'ramer', characteristic: 'force', advances: 60 }], ...(mort ? { dead: true } : {}) }), cible];
    applyShipPostes(combatants);
    const battle = { combatants, order: ['tireuse', 'cible'], turn: 0, round: 1, action: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, selectedSpellId: null,
      ...(fumee ? { zones: [{ id: 'fumee', kind: 'fumee', label: 'Fumée', tiles: Array.from({ length: 20 }, (_, y) => ({ x: cible.pos!.x - 1, y })), blocksLoS: true, rounds: 9 }] } : {}) } as unknown as BattleState;
    const scene = { ...emptyScene('mer-de-banc', 30, 20), ambiance: 'exterieur', metresPerTile: 10, meteo: { temps: { id: temps } } } as Scene;
    const banc = ouvrirLeBanc({ etat: { battle, mode: 'battle', party: [], scene, facing: { tireuse: cap }, gameTime: 6 * 60, lightLevel: 1 } });
    banc.recomposer(catalogueSousLesTempsDeTest(banc.getState().catalogue));
    const c = (id: string) => banc.getState().battle!.combatants.find((x) => x.id === id)!;
    return { banc, c };
  }
  function bordeeSous(...args: Parameters<typeof coquesSous>) {
    const { banc, c } = coquesSous(...args);
    const [a, b] = [c('tireuse'), c('cible')];
    const feu = batteryBlock(banc.getState, a, b);
    return { bloc: 'reason' in feu ? feu.reason : null, tire: bordeeDeLIA(banc, a, b.id) };
  }
  it('au-delà de la portée de la vue, ou la poudre mouillée, aucune pièce ne tire', () => {
    expect(bordeeSous('neige', 5)).toEqual({ bloc: null, tire: true });
    expect(bordeeSous('brume-du-matin', 5)).toEqual({ bloc: 'los', tire: false });
    for (const temps of ['pluie-diluvienne', 'blizzard']) expect(bordeeSous(temps, 5)).toEqual({ bloc: 'tirEmpecheParLeTemps', tire: false });
  });
  it('la vue de la pièce est celle de son chef posté (LDB 13 l.114)', () => {
    expect(bordeeSous('brume-du-matin', 5, { vigie: true })).toEqual({ bloc: null, tire: true });
    expect(bordeeSous('brume-du-matin', 5, { vigie: true, mort: true })).toEqual({ bloc: 'los', tire: false });
  });
  it('seules les pièces dont le chef voit la cible tirent (LDB 13 l.114)', () => {
    const { banc, c } = coquesSous('brume-du-matin', 5, { vigie: true, aveugle: true });
    expect(bordeeDeLIA(banc, c('tireuse'), 'cible')).toBe(true);
    expect(c('tireuse').postes!.map((p) => [p.item.uid, p.loaded !== false])).toEqual([['piece', false], ['aveugle', true]]);
  });
  it('la fumée entre les coques l’arrête (LDB 13 l.114)', () => {
    expect(bordeeSous('neige', 5, { fumee: true })).toEqual({ bloc: 'los', tire: false });
  });
  it('la coque pilotée présente le bord dont les pièces tirent encore', () => {
    seedBattleRng(7);
    const { banc, c } = coquesSous('pluie-diluvienne', 5, { camp: 'ennemis', baliste: true, cap: 'E' });
    const chargees = () => c('tireuse').postes!.map((p) => p.loaded !== false);
    for (let round = 1; round <= 12 && chargees()[1]; round++) {
      banc.setState((s) => ({ battle: { ...s.battle!, round, turn: 0, acted: false, movementUsed: 0, tourEnCours: undefined } }));
      c('cible').pos = { x: c('tireuse').pos!.x + footprintN(c('tireuse')) + 2, y: c('tireuse').pos!.y };
      runEnemyAI(banc.getState, banc.setState, 'tireuse');
      draineCascade(banc.getState);
    }
    expect(chargees()).toEqual([true, false]);
  });
});

describe('la poudre exposée est perdue à l’ouverture du combat', () => {
  it('l’arme à poudre tenue perd sa charge, munition comprise', () => {
    const { banc, qte, chargee } = combatSous('pluie-diluvienne', { arme: POUDRE });
    expect([chargee(), qte(), banc.getState().battle!.log.length]).toEqual([false, 2, 1]);
  });
  it('l’arme à répétition perd une munition par coup en chambre (LDB 62 l.227)', () => {
    const { qte, chargee } = combatSous('pluie-diluvienne', { arme: REPETITION });
    expect([chargee(), qte()]).toEqual([false, 1]);
  });
  it('l’arme sans poudre garde la sienne ; un temps qui épargne la poudre aussi', () => {
    for (const [temps, arme] of [['pluie-diluvienne', CORDE], ['pluie', POUDRE]]) {
      const { qte, chargee } = combatSous(temps, { arme });
      expect([temps, chargee(), qte()]).toEqual([temps, true, 3]);
    }
  });
  it('un adversaire perd la sienne comme un héros', () => {
    const { qte, chargee } = combatSous('pluie-diluvienne', { arme: POUDRE, camp: 'ennemis' });
    expect([chargee(), qte()]).toEqual([false, 2]);
  });
});
