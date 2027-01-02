import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { type Scene } from './monde/scene';
import { type WallClimb } from './monde/escalade';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { initialNet } from './etat';
import { createHero } from '../engine/character';
import { placeCombatant } from './monde/spawn';
import { testScene } from '../scenes/scene.testkit';
import { engage, disengageFrom } from '../engine/engagement';
import { mountUp } from './mount';
import { computeMoveReach, resolveMovement } from './combat/deplacement';
import { intentAllowedFor } from './netOwnership';
import { appliquerLIntentionDUnSiege, verbesDInvite } from './intentionsDeSiege';
import { planFranchissement } from './fallMove';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { gesteDArete } from './gesteDArete';
import { gestesDuMobileDuTour } from './gestesDExploration';
import type { GesteDeplacant } from './aretes';
import { t } from '../i18n';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { chebyshev } from '../engine/grid';
import type { Pt } from './monde/path';
import type { BattleZone } from './monde/zones';
import { surLOccupant } from './monde/zones.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { humanizeRefus } from './codex/refus';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * PORTEUR d'un geste d'arête (#700, #2190) : UNE réponse pour `franchirLArete`, quelle que soit la capacité
 * de l'arête (`noyau/gesteDArete.ts`) — Engagé : LDB 15 l.43-49 ; cavalier : LDB 14 l.177 (#2205) ;
 * `from` falsifié (#2190). Chaque refus est NOMMÉ par `refuserGeste` (`noyau/refusVisible.ts`) : la bannière
 * `refus` en combat, le journal hors combat.
 */

const g = () => banc.getState();
const NET0 = initialNet();

/** Pied (2,1) au sol, sommet (2,0) à 4 m ; l'arête N de (2,1) porte `climb` si fourni. */
function falaise(climb?: WallClimb): Scene {
  const s = emptyScene('scene-test', 4, 4);
  const h = new Array(16).fill(0) as number[];
  h[2] = 4;
  s.layers[0].height = h;
  if (climb) s.walls = [{ x: 2, y: 1, side: 'N', climb }];
  return s;
}
/** Croisée franchissable de plain-pied, E de (1,1) sur (2,1). */
function croisee(): Scene {
  const s = emptyScene('scene-test', 4, 4);
  s.walls = [{ x: 1, y: 1, side: 'E', window: true, crossable: true, allege: 1 }];
  return s;
}
/** Croisée franchissable d'étage : (1,1) à la couche 1 (4 m) sur la rue (2,1) au rez. */
function croiseeDEtage(): Scene {
  const s = emptyScene('scene-test', 4, 3);
  const tiles = new Array(12).fill('vide') as Terrain[];
  tiles[1 * 4 + 1] = s.layers[0].tiles[0];
  const height = new Array(12).fill(0) as number[];
  height[1 * 4 + 1] = 4;
  s.layers.push({ z: 1, tiles, height });
  s.walls = [{ x: 1, y: 1, side: 'E', z: 1, window: true, crossable: true, allege: 1 }];
  return s;
}

const foot = { x: 2, y: 1 };
const top = { x: 2, y: 0 };

type CasGeste = { geste: GesteDeplacant; scene: () => Scene; de: Pt; vers: Pt; agir: (vers: Pt) => void };
const CAS: readonly CasGeste[] = [
  { geste: 'escalade', scene: () => falaise({ kind: 'ladder' }), de: foot, vers: top, agir: (vers) => g().franchirLArete(vers, 'escalade') },
  { geste: 'chute', scene: () => falaise(), de: top, vers: foot, agir: (vers) => g().franchirLArete(vers, 'chute') },
  { geste: 'enjamber', scene: croisee, de: { x: 1, y: 1 }, vers: { x: 2, y: 1 }, agir: (vers) => g().franchirLArete(vers, 'enjamber') },
];

/** Le refus du dernier geste, dit à l’écran en combat comme hors combat (`refuserGeste`). */
const dernierMot = (): RaisonDuRefus | undefined => g().refus?.raison;
const dit = (refus: object) => expect(dernierMot()).toEqual(refus);

/** Combat : héros actif posté en `pos` sur `scene`, ennemis hors d'action (sauf `foe`, rendu vivant à la demande). */
function combat(scene: Scene, pos: Pt, tour: { movementUsed?: number; acted?: boolean; movedPreAction?: boolean } = {}) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero], net: NET0 });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const foes = b.combatants.filter((c) => c.camp === 'ennemis');
  foes.forEach((e) => (e.dead = true));
  H.engagedWith = [];
  placeCombatant(H, scene, pos);
  banc.setState({ scene, journal: [], refus: null, pendingCascade: null, battle: { ...b, turn: b.order.indexOf(H.id), action: null, movementUsed: 0, acted: false, movedPreAction: false, ...tour, reachable: new Map(), preview: null } });
  return { H, foe: foes[0] };
}

/** La chute volontaire est-elle ouverte ? — une déclaration de chute dans la séquence en cours. */
const chuteOuverte = (): boolean => g().pendingCascade?.participants.some((e) => e.kind === 'declaration-de-chute') ?? false;

/** Le geste a-t-il agi ? — le mobile n'est plus sur `de`, ou la chute volontaire est ouverte. */
const aAgi = (id: string, de: Pt): boolean => {
  if (chuteOuverte()) return true;
  const p = g().battle!.combatants.find((c) => c.id === id)!.pos!;
  return p.x !== de.x || p.y !== de.y;
};

describe('une zone à l’arrivée prend qui y grimpe, y saute ou enjambe (LDB 47 l.15)', () => {
  const zoneEn = (vers: Pt): BattleZone => ({ label: 'Zone (fixture)', tiles: [{ ...vers }], duration: { scale: 'permanent' }, onCross: surLOccupant({ op: 'condition', id: { id: 'assourdi' }, durationRounds: 3 } as never) } as unknown as BattleZone);
  const poserLaZone = (vers: Pt): void => banc.setState((s) => ({ battle: { ...s.battle!, zones: [zoneEn(vers)] } }));
  const etatsDe = (id: string) => g().battle!.combatants.find((c) => c.id === id)!.conditions.map((c) => c.id);
  it.each(CAS)('$geste', ({ scene, de, vers, agir }) => {
    const { H } = combat(scene(), de);
    poserLaZone(vers);
    agir(vers);
    draineCascade(g);
    expect(etatsDe(H.id)).toContain('assourdi');
  });
  it('escalade à Test, réussie', () => {
    const { H } = combat(falaise({ kind: 'surface' }), foot);
    poserLaZone(top);
    g().franchirLArete(top, 'escalade');
    expect(etatsDe(H.id)).not.toContain('assourdi');
    g().jetLancer('cascade', idDuTest(g()));
    g().jetImposerLeResultat('cascade', 1, idDuTest(g()));
    g().jetValider('cascade');
    draineCascade(g);
    expect([g().battle!.combatants.find((c) => c.id === H.id)!.pos, etatsDe(H.id).includes('assourdi')]).toMatchObject([top, true]);
  });
  it('hors combat, une barrière refuse le geste avant son Test', () => {
    combat(falaise({ kind: 'surface' }), foot);
    banc.setState({ battle: null, mode: 'exploration', partyPos: foot });
    banc.setState((s) => ({ scene: { ...s.scene!, zonesPosees: [{ ...zoneEn(top), id: 'mur', barriere: {} }] } }));
    g().franchirLArete(top, 'escalade');
    dit({ motif: 'horsDePas' });
    expect([g().partyPos, testOuvert(g())]).toEqual([foot, null]);
  });
});

describe('Engagé (LDB 15 l.43-49) : les TROIS gestes refusent, et se rouvrent au Désengagement', () => {
  for (const c of CAS) {
    it(`${c.geste} : refus NOMMÉ engagé, puis permis après \`disengageFrom\``, () => {
      const { H, foe } = combat(c.scene(), c.de);
      foe.dead = false;
      engage(H, foe);
      c.agir(c.vers);
      expect(aAgi(H.id, c.de)).toBe(false);
      dit({ motif: 'doitSeDesengager', qui: H.label });
      expect(resolveMovement(g, c.vers)).toEqual({ status: 'bloque', reason: 'engage' }); // MÊME préfixe
      disengageFrom(H, foe);
      c.agir(c.vers);
      expect(aAgi(H.id, c.de)).toBe(true);
    });
  }
});

describe('#2190, #3611 — la case de départ se lit dans l’état : une destination sans arête franchissable depuis la case du mobile est refusée', () => {
  const ailleurs = { x: 0, y: 3 };
  const LOIN = { motif: 'caseNonVoisine' };

  for (const c of CAS) {
    it(`${c.geste} en combat : l’actif reste en place, refus NOMMÉ`, () => {
      const { H } = combat(c.scene(), ailleurs);
      c.agir(c.vers);
      expect(aAgi(H.id, ailleurs)).toBe(false);
      dit(LOIN);
    });
  }

  it('exploration : le groupe ne se téléporte pas', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    for (const c of CAS) {
      banc.setState({ battle: null, party: [hero], mode: 'exploration', partyPos: ailleurs, scene: c.scene(), pendingCascade: null, dialogue: null, journal: [] });
      c.agir(c.vers);
      expect(g().partyPos, c.geste).toEqual(ailleurs);
      expect(g().pendingCascade, c.geste).toBeNull();
      dit(LOIN);
    }
  });

  it('intent COOP : le siège reçoit le refus loin de l’arête et franchit ensuite l’arête depuis la case de départ', () => {
    const c = CAS[2];
    const { H } = combat(c.scene(), ailleurs);
    banc.setState({ net: { ...NET0, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    expect(verbesDInvite().has('franchirLArete')).toBe(true);
    expect(intentAllowedFor(g(), 1, 'franchirLArete', [c.vers, c.geste])).toBe(true);
    const recus: RaisonDuRefus[] = [];
    const recevoirLeRefus = (raison: RaisonDuRefus): void => { recus.push(raison); };
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'franchirLArete', [c.vers, c.geste], recevoirLeRefus)).toBe('appliquee');
    expect(aAgi(H.id, ailleurs)).toBe(false);
    expect(recus).toEqual([LOIN]);
    expect(g().refus).toBeNull();
    expect(g().journal).toEqual([]);
    const b = g().battle!;
    placeCombatant(b.combatants.find((x) => x.id === H.id)!, g().scene!, c.de);
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'franchirLArete', [c.vers, c.geste], recevoirLeRefus)).toBe('appliquee');
    expect(g().battle!.combatants.find((x) => x.id === H.id)!.pos).toMatchObject(c.vers);
    expect(recus).toEqual([LOIN]);
    expect(g().refus).toBeNull();
    expect(g().journal.map((e) => texteRedige(e))).not.toContain(t('refus.caseNonVoisine'));
  });
});

describe('#3611 — toute destination hostile se refuse, dite, sans lever ni déplacer', () => {
  it.each([
    ['la case même du mobile', { x: 2, y: 2 }, 'caseNonVoisine'],
    ['hors de la carte, loin', { x: 50, y: 50 }, 'caseNonVoisine'],
    ['en diagonale', { x: 3, y: 3 }, 'caseNonVoisine'],
    ['voisine, sans arête', { x: 2, y: 3 }, 'simplePas'],
    ['hors de la carte, coordonnée négative', { x: -3, y: 2 }, 'caseNonVoisine'],
  ] as const)('%s', (_cas, vers, motif) => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const scene = emptyScene('scene-test', 6, 6);
    banc.setState({ battle: null, party: [hero], mode: 'exploration', partyPos: { x: 2, y: 2 }, scene, pendingCascade: null, dialogue: null, journal: [] });
    expect(() => g().franchirLArete(vers, 'chute')).not.toThrow();
    expect(g().partyPos).toEqual({ x: 2, y: 2 });
    dit({ motif });
  });
});

describe('couple monté (LDB 14 l.177 ; CRB 032 l.53 ; #2205) : la chute à dessein se joue en selle, tout autre geste se refuse en désignant « Descendre »', () => {
  /** H en selle au sommet, sa monture `foe` sous lui. */
  const enSelle = (tour: Parameters<typeof combat>[2] = {}) => {
    const { H, foe } = combat(falaise(), top, tour);
    foe.dead = false;
    placeCombatant(foe, g().scene!, top);
    mountUp(H, foe, []);
    for (const c of [H, foe]) poserLesBlessures(c, blessuresDeBase(60, 60, c));
    return { H, foe };
  };

  it.each([['tenter', 'chevaucher'], ['sauter', null]] as const)('chute en selle, « %s » : le Test est Chevaucher, le couple tombe ensemble', (voie, skill) => {
    const { H, foe } = enSelle();
    expect(gestesDuMobileDuTour(g()).flatMap(({ gestes }) => gestes), 'offerte au tour').toContainEqual({ verbe: 'franchirLArete', args: [{ ...foot, z: 0 }, 'chute'] });
    g().franchirLArete(foot, 'chute');
    const declaration = g().pendingCascade!.participants[g().pendingCascade!.cursor];
    expect(declaration.options!.map((o) => o.key), 'nul ne se suspend en selle').toEqual(['tenter', 'sauter']);
    const bande = draineEtapes(g, 200, undefined, () => voie).find((e) => e.kind === 'chute-volontaire');
    expect(bande?.participants!.map((r) => r.teste.skill?.id) ?? null, 'un seul Test, celui du cavalier').toEqual(skill && [skill]);
    for (const c of [H, foe]) {
      const x = g().battle!.combatants.find((k) => k.id === c.id)!;
      expect([x.pos!.h ?? 0, chebyshev(x.pos!, foot)], `${c.id}, en bas, le cavalier désarçonné à côté`).toEqual([0, c === foe ? 0 : 1]);
      if (voie === 'sauter') expect(x.wounds.current, c.id).toBeLessThan(60);
    }
  });

  for (const c of CAS.filter(({ geste }) => geste !== 'chute')) {
    it(`${c.geste} : cavalier actif → piedATerreRequis`, () => {
      const { H, foe } = combat(c.scene(), c.de);
      foe.dead = false;
      placeCombatant(foe, g().scene!, c.de);
      mountUp(H, foe, []);
      c.agir(c.vers);
      expect(aAgi(H.id, c.de)).toBe(false);
      dit({ motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } });
      expect(humanizeRefus(dernierMot()!)).toContain('« Descendre »');
    });

  }

  for (const c of CAS) {
    it(`${c.geste} : monture active qui porte son cavalier (ennemi mené par le siège MJ) → piedATerreRequis`, () => {
      const { H, foe } = combat(c.scene(), c.de);
      foe.dead = false;
      placeCombatant(foe, g().scene!, c.de);
      mountUp(H, foe, []);
      banc.setState({ net: { ...NET0, gmSeat: 0 }, battle: { ...g().battle!, turn: g().battle!.order.indexOf(foe.id) } });
      c.agir(c.vers);
      expect(aAgi(foe.id, c.de)).toBe(false);
      expect(aAgi(H.id, c.de)).toBe(false);
      dit({ motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } });
    });
  }
});

describe('coûts et refus NOMMÉS (A4)', () => {
  it('échelle, combat : le Mouvement qui reste en gravit sa part, et l’on y reste accroché (LDB 15 l.55)', () => {
    const { H } = combat(falaise({ kind: 'ladder' }), foot, { movementUsed: 3 });
    g().franchirLArete(top, 'escalade');
    expect([aAgi(H.id, foot), g().battle!.movementUsed, H.escalade?.gravis]).toEqual([false, 4, 1]);
  });

  it('chute, combat : Mouvement épuisé (`refusDuMouvement`) → refus NOMMÉ', () => {
    const { H } = combat(CAS[1].scene(), CAS[1].de, { movementUsed: 4 });
    CAS[1].agir(CAS[1].vers);
    expect(aAgi(H.id, CAS[1].de)).toBe(false);
    dit({ motif: 'mouvementEpuise', qui: H.label });
  });

  it('échelle, combat : Mouvement épuisé, l’Action ouvre le Test ; elle aussi prise → refus NOMMÉ (LDB 15 l.55)', () => {
    const { H } = combat(falaise({ kind: 'ladder' }), foot, { movementUsed: 4 });
    g().franchirLArete(top, 'escalade');
    expect(testOuvert(g())?.actorId).toBe(H.id);
    combat(falaise({ kind: 'ladder' }), foot, { movementUsed: 4, acted: true });
    g().franchirLArete(top, 'escalade');
    dit({ motif: 'mouvementEpuise', qui: 'H' });
  });

  it('escalade à Test, Action déjà prise → refus NOMMÉ (pas d’Action gratuite)', () => {
    const { H } = combat(falaise({ kind: 'surface' }), foot, { acted: true });
    g().franchirLArete(top, 'escalade');
    expect(aAgi(H.id, foot)).toBe(false);
    dit({ motif: 'testSansAction', qui: H.label, test: 'escalade' });
  });

  it('chute : « Tenter » avec l’Action déjà prise → refus NOMMÉ, la déclaration reste au choix', () => {
    const { H } = combat(falaise(), top, { acted: true });
    g().franchirLArete(foot, 'chute');
    const p = g().pendingCascade!;
    const declaration = p.participants[p.cursor];
    g().jetRegler('cascade', 'choix', 'tenter', declaration.id);
    dit({ motif: 'testSansAction', qui: H.label, test: 'chute' });
    expect(g().pendingCascade!.participants[p.cursor]).toMatchObject({ id: declaration.id, kind: 'declaration-de-chute' });
    expect(g().pendingCascade!.participants[p.cursor].chosen).toBeUndefined();
    draineCascade(g, 200, undefined, () => 'sauter'); // sauter sans Test reste permis
    expect(g().battle!.combatants.find((x) => x.id === H.id)!.pos).toMatchObject(foot);
    expect(g().battle!.acted).toBe(true);
  });

  it('exploration : dialogue ouvert → refus NOMMÉ pour les trois gestes', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    for (const c of CAS) {
      banc.setState({ battle: null, party: [hero], mode: 'exploration', partyPos: c.de, scene: c.scene(), pendingCascade: null, dialogue: {} as never, journal: [] });
      expect('refus' in gesteDArete(g()), c.geste).toBe(true);
      c.agir(c.vers);
      expect(g().partyPos, c.geste).toEqual(c.de);
      dit({ motif: 'dialogueEnCours' });
    }
    banc.setState({ dialogue: null });
  });

  it('plans refusés : sommet inaccessible, pas sans capacité (plan `none`) ; la croisée d’étage se lit en chute', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const explorer = (scene: Scene, pos: Pt) => banc.setState({ battle: null, party: [hero], mode: 'exploration', partyPos: pos, scene, pendingCascade: null, dialogue: null, journal: [] });
    const creux = falaise({ kind: 'ladder' });
    creux.layers[0].tiles[2] = 'vide' as Terrain;
    explorer(creux, foot);
    g().franchirLArete(top, 'escalade');
    expect(g().partyPos).toEqual(foot);
    dit({ motif: 'sommetInaccessible', qui: hero.label });
    explorer(falaise(), foot);
    g().franchirLArete(top, 'chute');
    dit({ motif: 'sansReceptionDuSaut' });
    explorer(croiseeDEtage(), { x: 1, y: 1, z: 1 });
    g().franchirLArete({ x: 2, y: 1 }, 'chute');
    expect(chuteOuverte(), 'la capacité de la croisée d’étage est la chute').toBe(true);
  });
});

describe('un geste que l’arête n’offre pas se refuse, NOMMÉ, sans lever (#6634)', () => {
  const explorer = (scene: Scene, pos: Pt) => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ battle: null, party: [hero], mode: 'exploration', partyPos: pos, scene, pendingCascade: null, dialogue: null, journal: [] });
  };

  it.each([{ kind: 'ladder' }, { kind: 'surface' }] as WallClimb[])('« chute » depuis le pied d’une escalade ($kind) : la raison du plan', (climb) => {
    explorer(falaise(climb), foot);
    expect(() => g().franchirLArete(top, 'chute')).not.toThrow();
    expect(g().partyPos).toEqual(foot);
    expect(g().pendingCascade).toBeNull();
    dit({ motif: 'sansReceptionDuSaut' });
  });

  it('« escalade » sur une arête de chute pure : `franchissementNonOffert`', () => {
    explorer(falaise(), top);
    expect(planFranchissement(falaise(), top, foot).kind).toBe('fall');
    expect(() => g().franchirLArete(foot, 'escalade')).not.toThrow();
    expect(g().partyPos).toEqual(top);
    expect(g().pendingCascade).toBeNull();
    dit({ motif: 'franchissementNonOffert' });
  });
});

describe('refus du PRÉFIXE (`mobileDuTour`), dits par le geste', () => {
  const c = CAS[2];
  it('combat terminé → combatTermine', () => {
    const { H } = combat(c.scene(), c.de);
    banc.setState({ battle: { ...g().battle!, over: { groupe: 'victoire' } } });
    c.agir(c.vers);
    expect(aAgi(H.id, c.de)).toBe(false);
    dit({ motif: 'combatTermine' });
  });
  it('action armée → actionArmee', () => {
    const { H } = combat(c.scene(), c.de);
    banc.setState({ battle: { ...g().battle!, action: 'incantation' } });
    c.agir(c.vers);
    expect(aAgi(H.id, c.de)).toBe(false);
    dit({ motif: 'actionArmee' });
  });
  it('aucun actif → aucunActif', () => {
    const { H } = combat(c.scene(), c.de);
    banc.setState({ battle: { ...g().battle!, turn: g().battle!.order.length } });
    c.agir(c.vers);
    expect(aAgi(H.id, c.de)).toBe(false);
    dit({ motif: 'aucunActif' });
  });
  it('actif mené par un autre siège → pasLaMain', () => {
    const { H } = combat(c.scene(), c.de);
    banc.setState({ net: { ...NET0, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    c.agir(c.vers);
    expect(aAgi(H.id, c.de)).toBe(false);
    dit({ motif: 'pasLaMain', qui: H.label });
  });
  it('refus en combat : dit à la bannière (`refus`), jamais au seul journal', () => {
    const { H } = combat(c.scene(), c.de);
    banc.setState({ battle: { ...g().battle!, action: 'incantation' } });
    c.agir(c.vers);
    expect(aAgi(H.id, c.de)).toBe(false);
    expect(g().journal).toEqual([]);
    expect(g().refus?.raison).toEqual({ motif: 'actionArmee' });
  });
});

describe('`computeMoveReach` consomme le préfixe : une action armée éteint la marche affichée', () => {
  it('action nulle → cases ; action armée → aucune (comme `resolveMovement`)', () => {
    combat(croisee(), { x: 0, y: 0 });
    expect(computeMoveReach(g).size).toBeGreaterThan(0);
    banc.setState({ battle: { ...g().battle!, action: 'incantation' } });
    expect(computeMoveReach(g).size).toBe(0);
    expect(resolveMovement(g, { x: 0, y: 1 })).toEqual({ status: 'bloque', reason: 'designation' });
  });
});

describe('case d’arrivée occupée, en combat', () => {
  for (const c of CAS.slice(0, 2)) {
    it(`${c.geste} : arrivée occupée → arriveeOccupee`, () => {
      const { H, foe } = combat(c.scene(), c.de);
      foe.dead = false;
      foe.engagedWith = [];
      placeCombatant(foe, g().scene!, c.vers);
      c.agir(c.vers);
      expect(aAgi(H.id, c.de)).toBe(false);
      dit({ motif: 'arriveeOccupee', qui: H.label });
    });
  }
});

describe('Test d’Escalade (LDB 15 l.57) : celui du GRIMPEUR', () => {
  /** Deux héros : `H` (actif, sans Escalade) et `S` (fort en Escalade), `S` loin du pied. */
  function deuxHeros() {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const S = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'S', seed: 2 });
    S.skills = [...S.skills.filter((k) => k.id !== 'escalade'), { id: 'escalade', characteristic: 'force', advances: 60 }];
    H.skills = H.skills.filter((k) => k.id !== 'escalade');
    banc.setState({ party: [H, S], net: NET0 });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    const b = g().battle!;
    const cH = b.combatants.find((x) => x.id === H.id)!;
    const cS = b.combatants.find((x) => x.id === S.id)!;
    const foes = b.combatants.filter((x) => x.camp === 'ennemis');
    foes.forEach((e) => { e.dead = true; e.engagedWith = []; });
    cH.engagedWith = []; cS.engagedWith = [];
    const scene = falaise({ kind: 'surface' });
    placeCombatant(cH, scene, foot);
    placeCombatant(cS, scene, { x: 0, y: 3 });
    banc.setState({ scene, journal: [], refus: null, pendingCascade: null, battle: { ...b, turn: b.order.indexOf(H.id), action: null, movementUsed: 0, acted: false, movedPreAction: false, reachable: new Map(), preview: null } });
    return { H: cH, S: cS, foe: foes[0] };
  }

  it('un héros faible grimpe : le Test est le sien, pas celui du meilleur du groupe', () => {
    const { H } = deuxHeros();
    g().franchirLArete(top, 'escalade');
    expect(testOuvert(g())?.actorId).toBe(H.id);
  });

  it('un ennemi mené par le siège MJ grimpe : le Test est le sien', () => {
    const { H, foe } = deuxHeros();
    foe.dead = false;
    placeCombatant(H, g().scene!, { x: 3, y: 3 });
    placeCombatant(foe, g().scene!, foot);
    banc.setState({ net: { ...NET0, gmSeat: 0 }, battle: { ...g().battle!, turn: g().battle!.order.indexOf(foe.id) } });
    g().franchirLArete(top, 'escalade');
    expect(testOuvert(g())?.actorId).toBe(foe.id);
  });
});
