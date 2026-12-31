import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { flowFromEffects } from './monde/flow';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { type Scene } from './monde/scene';
import { type WallClimb } from './monde/escalade';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { placeCombatant } from './monde/spawn';
import { testScene } from '../scenes/scene.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import { estJete } from '../engine/tests';
import { t } from '../i18n';
import { blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

/**
 * Chute VOLONTAIRE (LDB 15 l.80-84 ; LDB 13 l.86 ; EDO 09 l.153), jouée dans la cascade : `franchirLArete` ouvre au but
 * `'test'` la chaîne des déclarations (une étape de choix par tombant tenu, l'une après l'autre), puis la bande des seuls
 * tombants qui tentent le Test d'Athlétisme ; son applier règle la chute de chacun, ses 1d10 dans la même séquence.
 */

// Falaise de 4 m entre le sommet (2,0) à 4 m et le pied (2,1) à 0 m ; l'arête N de (2,1) porte `climb` si fourni.
function cliffScene(climb?: WallClimb): Scene {
  const s = emptyScene('scene-test', 4, 4);
  const w = 4;
  const h = new Array(w * 4).fill(0) as number[];
  h[0 * w + 2] = 4;
  s.layers[0].height = h;
  if (climb) s.walls = [{ x: 2, y: 1, side: 'N', climb }];
  return s;
}
/** Le haut d'une escalade, de chaque genre. */
const GRIMPES: readonly { arete: string; climb: WallClimb }[] = [
  { arete: 'haut d’une échelle', climb: { kind: 'ladder' } },
  { arete: 'haut d’une paroi', climb: { kind: 'surface' } },
];
/** La falaise nue, puis le haut d'une escalade : la chute à dessein s'y offre pareil (LDB 15 l.82 ; CRB 032 l.41-43). */
const FALAISES: readonly { arete: string; climb?: WallClimb }[] = [{ arete: 'sans arête' }, ...GRIMPES];
const top = { x: 2, y: 0 };
const foot = { x: 2, y: 1 };

/** 4×3 : la chambre (1,1) à la couche 1 (4 m), murée sur trois côtés ; croisée E franchissable sur la rue (2,1) au rez,
 *  d'où l'on se suspend pour ne chuter que de `suspendu` m (EDO 09 l.153). */
function etage(suspendu: number): Scene {
  const s = emptyScene('scene-test', 4, 3);
  const tiles = new Array(12).fill('vide') as Terrain[];
  tiles[1 * 4 + 1] = s.layers[0].tiles[0];
  const height = new Array(12).fill(0) as number[];
  height[1 * 4 + 1] = 4;
  s.layers.push({ z: 1, tiles, height });
  s.walls = [
    { x: 1, y: 1, side: 'E', z: 1, window: true, crossable: true, allege: 1, suspendu },
    { x: 0, y: 1, side: 'E', z: 1 }, { x: 1, y: 1, side: 'N', z: 1 }, { x: 1, y: 2, side: 'N', z: 1 },
  ];
  return s;
}
const chambre = { x: 1, y: 1, z: 1 };
const rue = { x: 2, y: 1 };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();
const heros = (label: string, seed: number, extra: Partial<Combatant> = {}): Combatant =>
  ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed }), ...extra });
const aTerre = (h: Combatant): Combatant => blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: 0 } });
const courante = (): CascadeStep => { const p = g().pendingCascade!; return p.participants[p.cursor]; };
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernierRefus = () => g().refus?.raison;
/** Le tombant de l'étape courante déclare la voie `cle`. */
function declarer(cle: string): void {
  g().jetRegler('cascade', 'choix', cle, courante().id);
  g().jetValider('cascade');
}
/** Le Test d'Athlétisme de `id`, dans la bande courante, au dé naturel `sous` points sous sa cible (`de` absent) ou au
 *  dé `de` : rend son DR. */
function jeter(id: string, sous: number, de?: number): number {
  g().jetLancer('cascadeEnBande', id);
  const cible = courante().participants!.find((x) => x.id === id)!.target;
  g().jetImposerLeResultat('cascadeEnBande', de ?? cible - sous, id);
  const r = courante().participants!.find((x) => x.id === id)!.result;
  if (!estJete(r)) throw new Error(`rangée ${id} sans jet`);
  return r.sl;
}
/** DRAINE la séquence et rend chaque 1d10 de chute joué à la porte, et le but de sa séquence : `[tombant, mètres, but]`. */
function drainerChutes(): (readonly [string | undefined, unknown, string])[] {
  const vues = new Map<string, readonly [string | undefined, unknown, string]>();
  for (let i = 0; i < 50 && g().pendingCascade; i++) {
    const p = g().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur?.kind === 'chuteDe') vues.set(cur.id, [cur.actorId, cur.meta?.chuteMetres, p.purpose] as const);
    avanceEtapeCascade(g);
  }
  return [...vues.values()];
}

describe.each(FALAISES)('franchirLArete, chute — exploration, un tombant, $arete', ({ climb }) => {
  let H = '';
  beforeEach(() => {
    const hero = heros('H', 1);
    H = hero.id;
    banc.setState({ battle: null, party: [hero], mode: 'exploration', partyPos: top, scene: cliffScene(climb), pendingCascade: null, journal: [] });
  });

  it('ouvre au but `test` la déclaration du tombant : tenter ou sauter, Annuler offert à l’initiateur', () => {
    g().franchirLArete(foot, 'chute');
    expect(g().pendingCascade!.purpose).toBe('test');
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', actorId: H, defaultChoice: 'tenter', annulable: {} });
    expect(courante().options!.map((o) => [o.key, o.label])).toEqual([
      ['tenter', t('fall.option.tenter')],
      ['sauter', t('fall.option.sauter', { metres: 4 })],
    ]);
  });

  it('geste inapplicable (pas une falaise descendante) → refus NOMMÉ (la raison du plan `none`)', () => {
    banc.setState({ partyPos: foot });
    g().franchirLArete(top, 'chute');
    expect(g().pendingCascade).toBeNull();
    expect(dernierRefus()).toEqual({ motif: 'sansReceptionDuSaut' });
  });

  it('sans scène, le saut est refusé EN LE DISANT (porteur du geste, `gesteDArete`)', () => {
    banc.setState({ scene: null });
    g().franchirLArete(foot, 'chute');
    expect(g().pendingCascade).toBeNull();
    expect(dernierRefus()).toEqual({ motif: 'sansScene' });
  });

  it('« Sauter » : aucune bande, le groupe atterrit au pied, chute PLEINE dont le 1d10 suit dans la même séquence', () => {
    const avant = g().party[0].wounds.current;
    g().franchirLArete(foot, 'chute');
    expect(courante().stake).toMatchObject({ key: { kind: 'chute-choix' }, values: { metres: 4 } });
    declarer('sauter');
    expect(g().partyPos).toEqual({ ...foot, z: 0 });
    expect(g().party[0].wounds.current, 'rien n’est encaissé avant le dé').toBe(avant);
    expect(drainerChutes()).toEqual([[H, 4, 'test']]);
    expect(g().party[0].wounds.current).toBeLessThan(avant);
  });

  it('« Tenter » : la bande du Test d’Athlétisme, une rangée ; la chute retenue est la hauteur moins le DR positif (LDB 15 l.82)', () => {
    g().franchirLArete(foot, 'chute');
    declarer('tenter');
    expect(courante()).toMatchObject({ kind: 'chute-volontaire', actorId: H });
    expect(courante().participants!.map((x) => x.id)).toEqual([H]);
    expect(g().partyPos, 'rien ne bouge avant la bande').toEqual(top);
    expect(jeter(H, 10), 'dix sous la cible : DR +1').toBe(1);
    g().jetValider('cascade');
    expect(drainerChutes()).toEqual([[H, 3, 'test']]);
  });

  /** MUTATION : `entrepris` ôté de `[CHUTE_VOLONTAIRE_KIND]` (`gesteDArete.ts`) : rouge. */
  it.each([[5, 3], [97, 4]] as const)('aux Vapeurs, un Calme au dé %i précède le Test à DR 1 : chute de %i m (VDM 75 l.211)', (calme, metres) => {
    applyOps(g().party[0], [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    g().franchirLArete(foot, 'chute');
    declarer('tenter');
    expect(jeter(H, 10)).toBe(1);
    g().jetValider('cascade');
    expect(courante().teste).toEqual({ skill: { id: 'calme' } });
    avanceEtapeCascade(g, () => calme);
    expect(drainerChutes()).toEqual([[H, metres, 'test']]);
  });

  it('Test réduit à 0 m ou moins → AUCUN Dégât, ni 1d10', () => {
    const avant = g().party[0].wounds.current;
    g().franchirLArete(foot, 'chute');
    declarer('tenter');
    expect(jeter(H, 0, 1)).toBeGreaterThanOrEqual(4);
    g().jetValider('cascade');
    expect(g().partyPos).toEqual({ ...foot, z: 0 });
    expect(drainerChutes()).toEqual([]);
    expect(g().party[0].wounds.current).toBe(avant);
    expect(g().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDe(g().party[0]), raison: { motif: 'chuteSansDegat' }, deFixe: true });
  });

  it('Annuler la déclaration de l’initiateur : la chute n’a pas lieu (R4)', () => {
    g().franchirLArete(foot, 'chute');
    g().jetAnnuler('cascade');
    expect(drainerChutes()).toEqual([]);
    expect(g().pendingCascade).toBeNull();
    expect(g().partyPos).toEqual(top);
  });
});

describe('franchirLArete, chute — exploration, le groupe tombe (EDO 09 l.153)', () => {
  let A = '';
  let B = '';
  let C = '';
  beforeEach(() => {
    const [a, b, c] = [heros('A', 1), heros('B', 2), heros('C', 3)];
    [A, B, C] = [a.id, b.id, c.id];
    banc.setState({ battle: null, party: [a, b, c], mode: 'exploration', partyPos: top, scene: cliffScene(), pendingCascade: null, journal: [] });
  });

  it('un combat déclenché à la réception reprend une seule chute par tombant dans la nouvelle séquence', () => {
    const scene = testScene();
    const hauteur = new Array<number>(scene.dimensions.w * scene.dimensions.h).fill(0);
    hauteur[top.x] = 4;
    scene.layers[0].height = hauteur;
    scene.triggers = [{ id: 'pied', rect: { ...foot, w: 1, h: 1 }, once: true, flow: flowFromEffects([{ type: 'startCombat', encounter: { id: 'enc-mutants' } }]) }];
    banc.setState({ scene, party: g().party.slice(0, 2) });
    g().franchirLArete(foot, 'chute');
    declarer('sauter');
    declarer('sauter');
    expect(g().mode).toBe('battle');
    const blessures = (id: string) => g().battle!.combatants.find(c => c.id === id)!.wounds.current;
    const avant = [A, B].map(blessures);
    expect(g().pendingCascade!.participants.filter(e => e.kind === 'chuteDe').map(e => e.actorId)).toEqual([A, B]);
    expect(drainerChutes()).toEqual([[A, 4, 'combat'], [B, 4, 'combat']]);
    for (const [i, id] of [A, B].entries()) expect(blessures(id)).toBeLessThan(avant[i]);
    expect(g().pendingCascade).toBeNull();
  });

  it('les déclarations s’enchaînent une à une, l’initiateur d’abord, seul annulable ; la bande ne porte que les tentants', () => {
    banc.setState({ party: g().party.slice(0, 2) });
    g().franchirLArete(foot, 'chute');
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', actorId: A, annulable: {} });
    declarer('sauter');
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', actorId: B });
    expect(courante().annulable).toBeUndefined();
    declarer('tenter');
    expect(courante()).toMatchObject({ kind: 'chute-volontaire', actorId: B });
    expect(courante().participants!.map((x) => x.id)).toEqual([B]);
    expect(jeter(B, 10)).toBe(1);
    g().jetValider('cascade');
    expect(drainerChutes()).toEqual([[A, 4, 'test'], [B, 3, 'test']]);
  });

  it('personne ne tente : la dernière déclaration règle la chute, deux chutes pleines', () => {
    banc.setState({ party: g().party.slice(0, 2) });
    g().franchirLArete(foot, 'chute');
    declarer('sauter');
    declarer('sauter');
    expect(g().partyPos).toEqual({ ...foot, z: 0 });
    expect(drainerChutes()).toEqual([[A, 4, 'test'], [B, 4, 'test']]);
  });

  it('maison `refus` (défaut) : un membre vivant non debout → refus NOMMÉ du geste', () => {
    banc.setState({ party: g().party.map((h) => (h.id === C ? aTerre(h) : h)) });
    g().franchirLArete(foot, 'chute');
    expect(g().pendingCascade).toBeNull();
    expect(dernierRefus()).toEqual({ motif: 'sauteurPasDebout', qui: 'C' });
    expect(g().partyPos).toEqual(top);
  });

  it('cas canonique — arête suspendue, maison `chute-pleine` : A se suspend et tente, B saute, C non debout chute pleine sans étape', () => {
    banc.recomposer(catalogueDeTest({ ...livreDe(g().catalogue), regles: { 'chute-tombant-non-debout': 'chute-pleine' } }));
    banc.setState({ party: g().party.map((h) => (h.id === C ? aTerre(h) : h)), partyPos: chambre, scene: etage(2) });
    g().franchirLArete(rue, 'chute');
    expect(courante().options!.map((o) => o.key)).toEqual(['suspendreTenter', 'tenter', 'suspendreSauter', 'sauter']);
    expect(courante().options!.find((o) => o.key === 'suspendreTenter')!.label).toBe(t('fall.option.suspendreTenter', { metres: 2 }));
    declarer('suspendreTenter');
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', actorId: B });
    declarer('sauter');
    expect(courante()).toMatchObject({ kind: 'chute-volontaire', actorId: A });
    expect(courante().participants!.map((x) => x.id), 'une rangée : A').toEqual([A]);
    expect(jeter(A, 10)).toBe(1);
    g().jetValider('cascade');
    expect(g().partyPos).toEqual({ x: 2, y: 1, z: 0 });
    expect(drainerChutes(), 'hauteurs 2−DR, pleine, pleine').toEqual([[A, 1, 'test'], [B, 4, 'test'], [C, 4, 'test']]);
  });

  it('un tombant qu’aucun humain ne tient prend la voie dominante à sa naissance, sans étape (R5)', () => {
    banc.setState({ party: g().party.slice(0, 2).map((h) => (h.id === B ? { ...h, aiControlled: true } : h)) });
    g().franchirLArete(foot, 'chute');
    declarer('sauter');
    expect(courante(), 'B n’a pas d’étape : la bande suit').toMatchObject({ kind: 'chute-volontaire', actorId: B });
    expect(courante().participants!.map((x) => [x.id, x.interactive])).toEqual([[B, false]]);
  });
});

describe.each(FALAISES)('franchirLArete, chute — combat, $arete', ({ climb }) => {
  afterEach(() => {
    banc.abandonner();
  });

  function setup(atPos = top, maj: (h: Combatant) => Combatant = (h) => h) {
    banc.setState({ battle: null, party: [heros('H', 1)] });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    banc.abandonner();
    const sc = cliffScene(climb);
    const b = g().battle!;
    const H = maj(b.combatants.find((c) => c.camp === 'groupe')!);
    b.combatants.filter((c) => c.camp === 'ennemis').forEach((e) => (e.dead = true));
    H.engagedWith = [];
    placeCombatant(H, sc, atPos);
    banc.setState({ scene: sc, battle: { ...b, combatants: b.combatants.map((c) => (c.id === H.id ? H : c)), turn: b.order.indexOf(H.id), action: null, movementUsed: 0, acted: false, movedPreAction: false, reachable: new Map(), preview: null } });
    return { H };
  }
  const posDe = (id: string) => g().battle!.combatants.find((c) => c.id === id)!.pos;

  it('« Sauter » : l’actif seul déclare ; il atterrit au pied, l’Action N’EST PAS consommée', () => {
    const { H } = setup();
    g().franchirLArete(foot, 'chute');
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', actorId: H.id });
    declarer('sauter');
    drainerChutes();
    expect(posDe(H.id)).toMatchObject(foot);
    expect(g().battle!.acted).toBe(false);
  });

  it('« Tenter » : le Test consomme l’Action (LDB 13 l.86)', () => {
    const { H } = setup();
    g().franchirLArete(foot, 'chute');
    declarer('tenter');
    jeter(H.id, 10);
    g().jetValider('cascade');
    drainerChutes();
    expect(posDe(H.id)).toMatchObject(foot);
    expect(g().battle!.acted).toBe(true);
  });

  it('Action déjà prise : la voie « tenter » est refusée en le disant, « sauter » reste ouverte', () => {
    setup();
    banc.setState({ battle: { ...g().battle!, acted: true } });
    g().franchirLArete(foot, 'chute');
    const tenter = courante().options!.find((o) => o.key === 'tenter')!;
    expect(tenter.refus).toEqual({ motif: 'testSansAction', qui: 'H', test: 'chute' });
    expect(courante().defaultChoice).toBe('sauter');
  });

  it('aucun déclarant (l’actif non debout, maison `chute-pleine`) : la chute se règle d’emblée, sans étape (R3)', () => {
    banc.recomposer(catalogueDeTest({ ...livreDe(g().catalogue), regles: { 'chute-tombant-non-debout': 'chute-pleine' } }));
    const { H } = setup(top, aTerre);
    g().franchirLArete(foot, 'chute');
    expect(g().pendingCascade?.participants.some((e) => e.kind === 'declaration-de-chute' || e.kind === 'chute-volontaire') ?? false).toBe(false);
    drainerChutes();
    expect(posDe(H.id)).toMatchObject(foot);
    expect(g().battle!.acted).toBe(false);
  });

  it('geste inapplicable (pas de falaise adjacente) → refus NOMMÉ, aucune séquence', () => {
    setup(foot);
    g().franchirLArete(top, 'chute');
    expect(g().pendingCascade).toBeNull();
    expect(g().refus?.raison, 'combat : la bannière (`refuserGeste`)').toEqual({ motif: 'sansReceptionDuSaut' });
  });
});

describe.each(GRIMPES)('franchirLArete, escalade — du $arete, la descente n’ouvre aucune chute', ({ climb }) => {
  it('exploration : l’escalade descend, ni déclaration ni bande de chute', () => {
    banc.setState({ battle: null, party: [heros('H', 1)], mode: 'exploration', partyPos: top, scene: cliffScene(climb), pendingCascade: null, journal: [] });
    g().franchirLArete(foot, 'escalade');
    expect(g().pendingCascade?.participants.some((e) => e.kind === 'declaration-de-chute' || e.kind === 'chute-volontaire') ?? false).toBe(false);
    if (climb.kind === 'ladder') expect(g().partyPos).toMatchObject(foot);
    else expect(testOuvert(g())).toMatchObject({ sujet: { skill: { id: 'escalade' } } });
  });
});
