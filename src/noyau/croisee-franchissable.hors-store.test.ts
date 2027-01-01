import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { type Scene } from './monde/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { placeCombatant } from './monde/spawn';
import { testScene } from '../scenes/scene.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import { aretesUtilisables } from './aretes';
import { verbesDInvite } from './intentionsDeSiege';
import { avecRencontres } from './monde/encounterAuthoring';
import { flowFromEffects } from './monde/flow';
import { finalizeBattle } from './combat/victoire';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { wallSegSchema } from '../data/schemas/grammaire/arete';
import { buildScene } from './mapSpec';
import { patchWall } from './sceneEdit/murs';
import { blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// Croisée FRANCHISSABLE (#700) : sauter par une fenêtre d'étage EST la chute volontaire (LDB 15 l.82,
// EDO 09 l.151) ; l'enjamber de plain-pied est un geste sans Test (LDB 15 l.55) qui paie l'allège de
// CETTE croisée (`WallSeg.allege`, arbitrage #700 du 2026-10-04). L'atterrissage d'exploration est un PAS du groupe (`deplacerLeGroupe`).

/** Déclencheur `once` sur la case (x,y) au rez : son drapeau prouve que `checkTriggers` a joué. */
const piege = (x: number, y: number): Scene['triggers'][number] =>
  ({ id: 'rue', rect: { x, y, w: 1, h: 1 }, once: true, flow: { kind: 'sequence', etapes: [] } });

/** 4×3 : la chambre (1,1) à la couche 1 (4 m), murée sur trois côtés ; croisée E de (1,1) couche 1
 *  sur la rue (2,1) au rez. */
function etage(crossable = true): Scene {
  const s = emptyScene('scene-test', 4, 3);
  const tiles = new Array(12).fill('vide') as Terrain[];
  tiles[1 * 4 + 1] = s.layers[0].tiles[0];
  const height = new Array(12).fill(0) as number[];
  height[1 * 4 + 1] = 4;
  s.layers.push({ z: 1, tiles, height });
  s.walls = [
    { x: 1, y: 1, side: 'E', z: 1, window: true, ...(crossable ? { crossable: true, allege: 1 } : {}) },
    { x: 0, y: 1, side: 'E', z: 1 }, { x: 1, y: 1, side: 'N', z: 1 }, { x: 1, y: 2, side: 'N', z: 1 },
  ];
  s.triggers = [piege(2, 1)];
  return s;
}

/** 4×3 de plain-pied : croisée E de (1,1) sur (2,1), d'allège `allege` m. */
function plainPied(crossable = true, allege = 1): Scene {
  const s = emptyScene('scene-test', 4, 3);
  s.walls = [{ x: 1, y: 1, side: 'E', window: true, ...(crossable ? { crossable: true, allege } : {}) }];
  s.triggers = [piege(2, 1)];
  return s;
}

const dedans = { x: 1, y: 1 };
const dehors = { x: 2, y: 1 };

function explorer(scene: Scene, pos: { x: number; y: number; z?: number }) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ battle: null, party: [hero], mode: 'exploration', partyPos: pos, scene, pendingCascade: null, flags: {} });
}

const courante = (): CascadeStep => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };

/** Le refus dit au joueur (`refuserGeste`) : la bannière en combat, le journal hors combat. */
const refusPose = (): RaisonDuRefus | undefined => banc.getState().refus?.raison;

describe('donnée : `WallSeg.allege`, portée par CHAQUE croisée franchissable (#700 issuecomment-5984719806)', () => {
  const issues = (v: unknown) => (wallSegSchema.safeParse(v).error?.issues ?? []).map((i) => [i.path.join('.'), i.message]);

  it('`crossable` sans `allege` → refusé au parse, à `allege`', () => {
    expect(issues({ x: 1, y: 1, side: 'E', window: true, crossable: true })).toEqual([
      ['allege', 'arête franchissable (`crossable`) sans hauteur d’allège (`allege`) — chaque arête franchissable porte la sienne'],
    ]);
  });

  it('`allege` sans `crossable` → refusé au parse, à `allege`', () => {
    expect(issues({ x: 1, y: 1, side: 'E', window: true, allege: 1 })).toEqual([
      ['allege', 'hauteur d’allège (`allege`) sans `crossable: true` — seule une arête franchissable s’enjambe'],
    ]);
  });

  it('croisée franchissable et son allège → admise, 0 m compris', () => {
    expect(issues({ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 1.2 })).toEqual([]);
    expect(issues({ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 0 })).toEqual([]);
  });

  it('MapSpec → Scene : l’allège voyage ; sans elle, `buildScene` refuse la croisée franchissable', () => {
    const s = buildScene({ id: 't', label: 't', size: [3, 3], walls: [{ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 0.8 }] });
    expect(s.walls?.find((w) => w.x === 1 && w.y === 1 && w.side === 'E')).toMatchObject({ window: true, crossable: true, allege: 0.8 });
    expect(() => buildScene({ id: 't', label: 't', size: [3, 3], walls: [{ x: 1, y: 1, side: 'E', window: true, crossable: true }] }))
      .toThrow('arête franchissable (`crossable`) sans hauteur d’allège (`allege`)');
  });

  it('`normWall` : l’allège suit `crossable`, et part avec lui', () => {
    const posee = patchWall(plainPied(false), 1, 1, 'E', 0, { crossable: true, allege: 1.5 });
    expect(posee.walls).toEqual([{ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 1.5 }]);
    expect(patchWall(posee, 1, 1, 'E', 0, { crossable: undefined }).walls).toEqual([{ x: 1, y: 1, side: 'E', window: true }]);
  });
});

describe('capacités d’arête d’une croisée', () => {
  it('franchissable d’étage → `chute` (hauteur réelle au libellé)', () => {
    const a = aretesUtilisables({ scene: etage(), visible: new Set(['1,1,1', '2,1,1']), controleur: { ...dedans, z: 1 }, activeZ: 1 });
    expect(a.map((x) => [x.capacite, x.libelle])).toEqual([['chute', 'Sauter en bas (4 m)']]);
  });

  it('franchissable de plain-pied → `enjamber`', () => {
    const a = aretesUtilisables({ scene: plainPied(), visible: new Set(['1,1,0', '2,1,0']), controleur: { ...dedans, z: 0 }, activeZ: 0 });
    expect(a.map((x) => [x.capacite, x.libelle])).toEqual([['enjamber', 'Enjamber la fenêtre']]);
  });

  it('non franchissable → aucun geste, ni d’étage ni de plain-pied', () => {
    expect(aretesUtilisables({ scene: etage(false), visible: new Set(['1,1,1', '2,1,1']), controleur: { ...dedans, z: 1 }, activeZ: 1 })).toEqual([]);
    expect(aretesUtilisables({ scene: plainPied(false), visible: new Set(['1,1,0', '2,1,0']), controleur: { ...dedans, z: 0 }, activeZ: 0 })).toEqual([]);
  });
});

describe('sauter par la croisée d’étage — exploration', () => {
  beforeEach(() => explorer(etage(), { ...dedans, z: 1 }));

  it('ouvre la déclaration de la chute volontaire : 4 m, arrivée à la couche basse', () => {
    banc.getState().franchirLArete(dehors, 'chute');
    expect(courante()).toMatchObject({ kind: 'declaration-de-chute', meta: { chute: { metres: 4, to: { x: 2, y: 1, z: 0 } } } });
  });

  it('« Sauter » : l’atterrissage passe par `deplacerLeGroupe` — le déclencheur de la rue joue', () => {
    banc.getState().franchirLArete(dehors, 'chute');
    draineCascade(banc.getState, 200, undefined, () => 'sauter');
    expect(banc.getState().partyPos).toEqual({ x: 2, y: 1, z: 0 });
    expect(banc.getState().flags.__trigger_rue).toBe(true);
  });

  it('chute amortie à 0 m : l’atterrissage passe aussi par `deplacerLeGroupe`', () => {
    banc.getState().franchirLArete(dehors, 'chute');
    avanceEtapeCascade(banc.getState, undefined, () => 'tenter');
    expect(courante().kind).toBe('chute-volontaire');
    avanceEtapeCascade(banc.getState, () => 1);
    expect(banc.getState().pendingCascade, 'DR ≥ 4 : ni Dégâts ni 1d10').toBeNull();
    expect(banc.getState().partyPos).toEqual({ x: 2, y: 1, z: 0 });
    expect(banc.getState().flags.__trigger_rue).toBe(true);
  });
});

describe('enjamber la croisée de plain-pied — exploration', () => {
  it('le pas du groupe passe par `deplacerLeGroupe` : position, déclencheur joué', () => {
    explorer(plainPied(), { ...dedans, z: 0 });
    banc.getState().franchirLArete(dehors, 'enjamber');
    expect(banc.getState().partyPos).toEqual({ x: 2, y: 1, z: 0 });
    expect(banc.getState().flags.__trigger_rue).toBe(true);
  });

  it('croisée non franchissable → rien ne bouge', () => {
    explorer(plainPied(false), { ...dedans, z: 0 });
    banc.getState().franchirLArete(dehors, 'enjamber');
    expect(banc.getState().partyPos).toEqual({ ...dedans, z: 0 });
  });

  it('croisée franchissable SANS allège authorée → ne s’enjambe pas : refus NOMMÉ, rien ne bouge', () => {
    const sc = plainPied();
    sc.walls = [{ x: 1, y: 1, side: 'E', window: true, crossable: true }];
    explorer(sc, { ...dedans, z: 0 });
    banc.getState().franchirLArete(dehors, 'enjamber');
    expect(banc.getState().partyPos).toEqual({ ...dedans, z: 0 });
    expect(refusPose()).toEqual({ motif: 'passageMure' });
  });

  it('aucun héros debout → refus NOMMÉ, rien ne bouge (`meneurDeboutDuMonde`)', () => {
    explorer(plainPied(), { ...dedans, z: 0 });
    const [h] = banc.getState().party;
    banc.setState({ party: [blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: 0 } })] });
    banc.getState().franchirLArete(dehors, 'enjamber');
    expect(banc.getState().partyPos).toEqual({ ...dedans, z: 0 });
    expect(refusPose()).toEqual({ motif: 'personneNePeutAgir' });
  });

  it('dialogue ouvert → rien ne bouge (garde de `stepPartyDir`)', () => {
    explorer(plainPied(), { ...dedans, z: 0 });
    banc.setState({ dialogue: {} as never });
    banc.getState().franchirLArete(dehors, 'enjamber');
    expect(banc.getState().partyPos).toEqual({ ...dedans, z: 0 });
    expect(banc.getState().flags.__trigger_rue).toBeUndefined();
    banc.setState({ dialogue: null });
  });
});

describe('enjamber la croisée — combat', () => {
  function setup(movementUsed = 0, tour: { acted?: boolean; movedPreAction?: boolean } = {}, sc = plainPied()) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const foes = b.combatants.filter((c) => c.camp === 'ennemis');
    foes.forEach((e) => (e.dead = true));
    H.engagedWith = [];
    placeCombatant(H, sc, dedans);
    banc.setState({ scene: sc, battle: { ...b, turn: b.order.indexOf(H.id), action: null, movementUsed, acted: false, movedPreAction: false, ...tour, reachable: new Map(), preview: null } });
    return { H, foe: foes[0] };
  }

  it('Mouvement seul : coût = 1 case + allège de 1 m à ½ vitesse (2 m/case → 1), Action intacte, aucun Test', () => {
    const { H } = setup();
    banc.getState().franchirLArete(dehors, 'enjamber');
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 2, y: 1 });
    expect(b.movementUsed).toBe(2);
    expect(b.acted).toBe(false);
    expect(b.movedPreAction).toBe(true);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('le coût suit l’allège de CETTE croisée : 3 m à ½ vitesse (2 m/case → 3), soit 1 + 3 cases', () => {
    const { H } = setup(0, {}, plainPied(true, 3));
    banc.getState().franchirLArete(dehors, 'enjamber');
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 2, y: 1 });
    expect(b.movementUsed).toBe(4);
  });

  it('Mouvement restant insuffisant → refus NOMMÉ, rien ne bouge', () => {
    const { H } = setup(3); // Marche 4 − 3 = 1 < 2
    banc.getState().franchirLArete(dehors, 'enjamber');
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 1, y: 1 });
    expect(b.movementUsed).toBe(3);
    expect(refusPose()).toEqual({ motif: 'mouvementInsuffisant', qui: nomDe(H), cout: 2, geste: 'enjamber' });
  });

  it('Mouvement → Action → enjamber : refus NOMMÉ (`refusDuMouvement`, `gesteDArete`), rien ne bouge', () => {
    const { H } = setup(1, { acted: true, movedPreAction: true }); // Marche 4 − 1 = 3 ≥ 2 : seul l'entrelacement refuse
    banc.getState().franchirLArete(dehors, 'enjamber');
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 1, y: 1 });
    expect(b.movementUsed).toBe(1);
    expect(refusPose()).toEqual({ motif: 'mouvementEntrelace', qui: nomDe(H) });
  });

  it('case d’arrivée occupée → refus NOMMÉ, rien ne bouge', () => {
    const { H, foe } = setup();
    foe.dead = false;
    placeCombatant(foe, banc.getState().scene, dehors);
    banc.getState().franchirLArete(dehors, 'enjamber');
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 1, y: 1 });
    expect(b.movementUsed).toBe(0);
    expect(refusPose()).toEqual({ motif: 'arriveeOccupee', qui: nomDe(H) });
  });
});

describe('sauter par la croisée : la rue lance une rencontre', () => {
  /** Les 1d10 de chute de la séquence en cours : `[tombant, mètres, but]`. */
  const desChute = () => {
    const p = banc.getState().pendingCascade;
    return (p?.participants ?? []).filter((e) => e.kind === 'chuteDe').map((e) => [e.actorId, e.meta?.chuteMetres, p!.purpose]);
  };

  /** Joue la séquence jusqu'au dernier dé de chute, sans entamer le combat qui la suit. */
  const tomber = () => {
    const due = () => banc.getState().pendingCascade?.participants.some((e) => e.kind === 'chuteDe' && !e.committed);
    for (let i = 0; i < 20 && due(); i++) avanceEtapeCascade(banc.getState);
  };

  it('la rencontre s’ouvre AVANT le dé de chute : la perte frappe le combattant, reportée au groupe en fin de combat', () => {
    const sc = avecRencontres(etage(), [{ id: 'enc-rue', enemies: [{ creature: { id: 'mutant' }, pos: { x: 3, y: 0 } }] }]);
    sc.triggers = [{ ...piege(2, 1), flow: flowFromEffects([{ type: 'startCombat', encounter: { id: 'enc-rue' } }]) }];
    explorer(sc, { ...dedans, z: 1 });
    const hero = banc.getState().party[0];
    const avant = hero.wounds.current;
    banc.getState().franchirLArete(dehors, 'chute');
    avanceEtapeCascade(banc.getState, undefined, () => 'sauter');
    expect(banc.getState().battle, 'la rencontre est ouverte').not.toBeNull();
    expect(desChute(), 'le dé de chute attend, dans la séquence du combat').toEqual([[hero.id, 4, 'combat']]);
    expect(banc.getState().battle!.combatants.find((c) => c.id === hero.id)!.wounds.current, 'rien n’est encaissé avant le dé').toBe(avant);
    tomber();
    const s = banc.getState();
    expect(s.battle).not.toBeNull();
    const enBataille = s.battle!.combatants.find((c) => c.id === hero.id)!.wounds.current;
    expect(enBataille).toBeLessThan(avant); // le dé a frappé le combattant — vérité du combat (`touchActors`)
    expect(s.party.find((h) => h.id === hero.id)!.wounds.current).toBe(avant); // le groupe attend le report
    finalizeBattle(banc.getState, banc.setState);
    expect(banc.getState().party.find((h) => h.id === hero.id)!.wounds.current).toBe(enBataille);
  });

  it('à DEUX tombants : la rencontre s’ouvre AVANT les dés, et CHAQUE combattant subit SA chute', () => {
    const sc = avecRencontres(etage(), [{ id: 'enc-rue', enemies: [{ creature: { id: 'mutant' }, pos: { x: 3, y: 0 } }] }]);
    sc.triggers = [{ ...piege(2, 1), flow: flowFromEffects([{ type: 'startCombat', encounter: { id: 'enc-rue' } }]) }];
    explorer(sc, { ...dedans, z: 1 });
    const second = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'K', seed: 2 });
    banc.setState({ party: [...banc.getState().party, second] });
    const [a, b] = banc.getState().party;
    banc.getState().franchirLArete(dehors, 'chute');
    avanceEtapeCascade(banc.getState, undefined, () => 'sauter');
    expect(banc.getState().battle, 'une déclaration due : pas encore de rencontre').toBeNull();
    avanceEtapeCascade(banc.getState, undefined, () => 'sauter');
    expect(banc.getState().battle, 'la rencontre est ouverte').not.toBeNull();
    expect(desChute(), 'les deux dés de chute attendent, dans la séquence du combat').toEqual([[a.id, 4, 'combat'], [b.id, 4, 'combat']]);
    tomber();
    const s = banc.getState();
    expect(s.battle).not.toBeNull();
    for (const h of [a, b]) {
      expect(s.battle!.combatants.find((c) => c.id === h.id)!.wounds.current, h.label).toBeLessThan(h.wounds.current);
      expect(s.party.find((x) => x.id === h.id)!.wounds.current, `${h.label} : le groupe attend le report`).toBe(h.wounds.current);
    }
  });
});

describe('réseau', () => {
  it('`franchirLArete` est un intent d’invité (possession de l’actif)', () => {
    expect(verbesDInvite().has('franchirLArete')).toBe(true);
    expect(typeof banc.getState().franchirLArete).toBe('function');
  });
});
