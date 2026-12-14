import { idsDeTest } from '../engine/idsDeTest.testkit';
import { resolveStake } from '../data';
import { describe, it, expect, beforeEach } from 'vitest';
import { emptyScene, type Scene } from './monde/scene';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { wallSegSchema } from '../data/schemas/grammaire/arete';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { placeCombatant } from './monde/spawn';
import { testScene } from '../scenes/test-fixture';
import { avanceEtapeCascade } from './cascade.testkit';
import { planFranchissement, defautDeSuspension } from './fallMove';
import type { CascadeStep } from './pendings';
import { scenePlanDefects } from './planDefects';
import { buildScene } from './mapSpec';
import { patchWall } from './sceneEdit';
import { resetRule, setRule } from '../engine/policy';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Se SUSPENDRE d'abord à la croisée (EDO 01 l.231) : `WallSeg.suspendu` = hauteur de chute de qui se
 * suspend, offerte par `planFranchissement` seulement sous la hauteur réelle ; axe HAUTEUR de chaque
 * rangée (`suspendre`), indépendant du Test (LDB 15 l.82) ; coûts en combat : l'allège de la croisée
 * (`WallSeg.allege`, LDB 15 l.55) et la hauteur descendue en se suspendant (maison `fenetre-suspension`, LDB 15 l.55,
 * LDB 15 l.57).
 */

const g = () => banc.getState();
const courante = (): CascadeStep => { const p = g().pendingCascade!; return p.participants[p.cursor]; };
const chambre = { x: 1, y: 1, z: 1 };
const rue = { x: 2, y: 1 };

/** 4×3 : la chambre (1,1) à la couche 1 (4 m), murée sur trois côtés ; croisée E de (1,1) couche 1 sur
 *  la rue (2,1) au rez, franchissable, `suspendu` posé si fourni. */
function etage(suspendu?: number, allege = 1): Scene {
  const s = emptyScene('scene-test', 4, 3);
  const tiles = new Array(12).fill('vide') as Terrain[];
  tiles[1 * 4 + 1] = s.layers[0].tiles[0];
  const height = new Array(12).fill(0) as number[];
  height[1 * 4 + 1] = 4;
  s.layers.push({ z: 1, tiles, height });
  s.walls = [
    { x: 1, y: 1, side: 'E', z: 1, window: true, crossable: true, allege, ...(suspendu !== undefined ? { suspendu } : {}) },
    { x: 0, y: 1, side: 'E', z: 1 }, { x: 1, y: 1, side: 'N', z: 1 }, { x: 1, y: 2, side: 'N', z: 1 },
  ];
  return s;
}

/** 4×3 de plain-pied : croisée franchissable E de (1,1) sur (2,1). */
function plainPied(suspendu: number): Scene {
  const s = emptyScene('scene-test', 4, 3);
  s.walls = [{ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 1, suspendu }];
  return s;
}

/** DRAINE la séquence et rend chaque 1d10 de chute joué à la porte : tombant → mètres. */
function drainerChutes(): Map<string | undefined, unknown> {
  const vues = new Map<string | undefined, unknown>();
  for (let i = 0; i < 50 && g().pendingCascade; i++) {
    const p = g().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur?.kind === 'chuteDe') vues.set(cur.actorId, cur.meta?.chuteMetres);
    avanceEtapeCascade(g);
  }
  return vues;
}

/** Ce que le joueur lit : le journal hors combat, la bannière de refus en combat (`refuserGeste`). */
const journalise = (): string => {
  const s = g() as unknown as { journal?: unknown[]; refus?: { texte: string } | null };
  return JSON.stringify(s.journal ?? []) + (s.refus?.texte ?? '');
};

describe('donnée : `WallSeg.suspendu`, sœur plate de `crossable`', () => {
  it('refusée au parse sans `crossable`, admise avec', () => {
    const r = wallSegSchema.safeParse({ x: 1, y: 1, side: 'E', window: true, suspendu: 2 });
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['suspendu', 'hauteur de suspension (`suspendu`) sans `crossable: true` — on ne se suspend qu’à une arête franchissable'],
    ]);
    expect(wallSegSchema.safeParse({ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 1, suspendu: 2 }).success).toBe(true);
  });

  it('muette sur une cloison oblique', () => {
    const r = wallSegSchema.safeParse({ x: 1, y: 1, side: '/', window: true, crossable: true, allege: 1, suspendu: 2 });
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path.join('.'))).toContain('suspendu');
  });

  it('MapSpec → Scene : la hauteur voyage ; sans `crossable`, `buildScene` refuse', () => {
    const s = buildScene({ id: 't', label: 't', size: [3, 3], walls: [{ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 1, suspendu: 2 }] });
    expect(s.walls?.find((w) => w.x === 1 && w.y === 1 && w.side === 'E')).toMatchObject({ window: true, crossable: true, allege: 1, suspendu: 2 });
    expect(() => buildScene({ id: 't', label: 't', size: [3, 3], walls: [{ x: 1, y: 1, side: 'E', window: true, suspendu: 2 }] }))
      .toThrow('hauteur de suspension (`suspendu`) sans `crossable: true`');
  });

  it('`normWall` : décocher « Franchissable » purge l’allège et la hauteur de suspension', () => {
    const apres = patchWall(plainPied(1), 1, 1, 'E', 0, { crossable: undefined });
    expect(apres.walls).toEqual([{ x: 1, y: 1, side: 'E', window: true }]);
  });
});

describe('planificateur : la suspension n’est offerte que sous la hauteur réelle', () => {
  it('croisée d’étage (4 m), suspendu 2 → offerte, saut PAR une croisée', () => {
    expect(planFranchissement(etage(2), chambre, rue)).toEqual({ kind: 'fall', metres: 4, to: { x: 2, y: 1, z: 0 }, suspendu: 2, allege: 1 });
    expect(defautDeSuspension(etage(2), chambre, rue)).toBeUndefined();
  });

  it('NEUTRALISATION : suspendu ≥ hauteur réelle → aucun axe hauteur, défaut d’auteur `trop-haute`', () => {
    expect(planFranchissement(etage(4), chambre, rue)).toEqual({ kind: 'fall', metres: 4, to: { x: 2, y: 1, z: 0 }, allege: 1 });
    expect(defautDeSuspension(etage(4), chambre, rue)).toBe('trop-haute');
  });

  it('croisée de plain-pied portant `suspendu` → on l’enjambe, défaut `plain-pied`', () => {
    expect(planFranchissement(plainPied(1), { x: 1, y: 1 }, rue)).toEqual({ kind: 'enjamber', to: { x: 2, y: 1, z: 0 }, allege: 1 });
    expect(defautDeSuspension(plainPied(1), { x: 1, y: 1 }, rue)).toBe('plain-pied');
  });

  it('`planDefects` : la hauteur jamais offerte remonte à l’auteur, à l’arête ; la hauteur valable, non', () => {
    const fautifs = scenePlanDefects(etage(4)).filter((d) => d.family === 'suspension-hors-saut');
    expect(fautifs.map((d) => d.at)).toEqual([{ kind: 'edge', x: 1, y: 1, side: 'E', z: 1 }]);
    expect(fautifs[0].message).toContain('pas inférieure à la hauteur réelle');
    expect(scenePlanDefects(plainPied(1)).filter((d) => d.family === 'suspension-hors-saut').map((d) => d.message))
      .toEqual([expect.stringContaining('de plain-pied')]);
    expect(scenePlanDefects(etage(2)).filter((d) => d.family === 'suspension-hors-saut')).toEqual([]);
  });
});

describe('exploration : chaque tombant déclare SA hauteur', () => {
  let A = '';
  let B = '';
  beforeEach(() => {
    const a = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    const b = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 2 });
    A = a.id;
    B = b.id;
    banc.setState({ party: [a, b], partyPos: chambre, scene: etage(2) });
  });

  it('l’étape offre l’axe : `suspendu` porté, les quatre voies au premier tombant, aucun tombant déclaré', () => {
    g().franchirLArete(rue, 'chute');
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', actorId: A });
    expect(courante().meta!.chute).toMatchObject({ metres: 4, suspendu: 2, allege: 1, tombants: [{ id: A }, { id: B }] });
    expect(courante().options!.map((o) => o.key)).toEqual(['suspendreTenter', 'tenter', 'suspendreSauter', 'sauter']);
  });

  it('A se suspend (chute de 2 m), B saute de toute la hauteur (4 m)', () => {
    g().franchirLArete(rue, 'chute');
    avanceEtapeCascade(g, undefined, () => 'suspendreSauter');
    avanceEtapeCascade(g, undefined, () => 'sauter');
    expect(g().partyPos).toEqual({ x: 2, y: 1, z: 0 });
    const chutes = drainerChutes();
    expect(chutes.get(A), 'A s’est suspendu').toBe(2);
    expect(chutes.get(B), 'B a sauté').toBe(4);
  });

  it('deux tentants à des hauteurs différentes lisent chacun leur hauteur avant la réduction par les DR', () => {
    g().franchirLArete(rue, 'chute');
    avanceEtapeCascade(g, undefined, () => 'suspendreTenter');
    avanceEtapeCascade(g, undefined, () => 'tenter');
    const annonce = resolveStake(courante().stake!).text;
    expect(annonce).toContain(t('eff.chuteDeLaCible', { name: 'A', m: 2 }));
    expect(annonce).toContain(t('eff.chuteDeLaCible', { name: 'B', m: 4 }));
    avanceEtapeCascade(g, (_e, rangee) => rangee ? rangee.target - 10 : undefined);
    expect(drainerChutes()).toEqual(new Map([[A, 1], [B, 3]]));
  });

  it('se suspendre PUIS tenter : le Test réduit la hauteur de suspension (LDB 15 l.82)', () => {
    g().franchirLArete(rue, 'chute');
    avanceEtapeCascade(g, undefined, () => 'suspendreTenter');
    avanceEtapeCascade(g, undefined, () => 'sauter');
    expect(courante()).toMatchObject({ kind: 'chute-volontaire', actorId: A });
    expect(courante().stake).toMatchObject({ key: { kind: 'chute-test' }, values: { metres: 2 } });
    const cible = courante().participants!.find((x) => x.id === A)!.target!;
    avanceEtapeCascade(g, (_e, rangee) => (rangee ? cible - 10 : undefined));
    const chutes = drainerChutes();
    expect(chutes.get(A), 'dix sous la cible : DR +1, 2 − 1 m').toBe(1);
    expect(chutes.get(B)).toBe(4);
  });
});

describe('combat : l’allège et la hauteur descendue en se suspendant se paient en Mouvement', () => {
  function setup(movementUsed = 0, sc = etage(2)) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = g().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    b.combatants.filter((c) => c.kind === 'ennemi').forEach((e) => (e.dead = true));
    H.engagedWith = [];
    placeCombatant(H, sc, chambre);
    banc.setState({ scene: sc, battle: { ...b, turn: b.order.indexOf(H.id), action: null, movementUsed, acted: false, movedPreAction: false, reachable: new Map(), preview: null } });
    return { H };
  }

  it('saut par une croisée, sans suspension : le pas + l’allège (1 m à ½ vitesse, 2 m/case → 1)', () => {
    const { H } = setup();
    g().franchirLArete(rue, 'chute');
    avanceEtapeCascade(g, undefined, () => 'sauter');
    drainerChutes();
    const b = g().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 2, y: 1 });
    expect(b.movementUsed).toBe(2);
  });

  it('saut par une croisée d’allège 3 m : le pas + CETTE allège (3 m à ½ vitesse → 3 cases), jamais une valeur globale', () => {
    const { H } = setup(0, etage(undefined, 3));
    g().franchirLArete(rue, 'chute');
    expect(courante().meta!.chute).toMatchObject({ metres: 4, allege: 3 });
    avanceEtapeCascade(g, undefined, () => 'sauter');
    drainerChutes();
    const b = g().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 2, y: 1 });
    expect(b.movementUsed).toBe(4);
  });

  it('en se suspendant (`descente-facile`) : + la hauteur descendue (4 − 2 = 2 m à ½ vitesse → 2 cases)', () => {
    setup();
    g().franchirLArete(rue, 'chute');
    avanceEtapeCascade(g, undefined, () => 'suspendreSauter');
    drainerChutes();
    expect(g().battle!.movementUsed).toBe(4);
    expect(g().battle!.acted).toBe(false);
  });

  it('Mouvement restant qui ne couvre pas la suspension → les voies suspendues refusées NOMMÉMENT, rien ne bouge', () => {
    const { H } = setup(1); // Marche 4 − 1 = 3 < 4
    g().franchirLArete(rue, 'chute');
    const refus = t('fall.suspension.mouvementInsuffisant', { name: nomDe(H), cout: 4 });
    expect(courante().options!.filter((o) => o.refus).map((o) => [o.key, o.refus])).toEqual([['suspendreTenter', refus], ['suspendreSauter', refus]]);
    g().jetRegler('cascade', 'choix', 'suspendreSauter', courante().id);
    expect(journalise()).toContain(refus);
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', actorId: H.id });
    expect(courante().chosen).toBeUndefined();
    expect(g().battle!.movementUsed).toBe(1);
  });

  it('Mouvement restant qui ne couvre pas l’allège → refus NOMMÉ au geste, aucune modale', () => {
    setup(3); // Marche 4 − 3 = 1 < 2
    g().franchirLArete(rue, 'chute');
    expect(g().pendingCascade).toBeNull();
    expect(journalise()).toMatch(/plus assez de Mouvement pour sauter par la fenêtre \(2 cases\)/);
  });

  it('mode `libre` : la suspension ne coûte rien de plus que le pas et l’allège', () => {
    setRule('fenetre-suspension', 'libre');
    try {
      setup();
      g().franchirLArete(rue, 'chute');
      avanceEtapeCascade(g, undefined, () => 'suspendreSauter');
      drainerChutes();
      expect(g().battle!.movementUsed).toBe(2);
    } finally {
      resetRule('fenetre-suspension');
    }
  });
});
