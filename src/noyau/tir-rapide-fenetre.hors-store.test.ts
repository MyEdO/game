import { tirerEnPremier } from './tirRapide.testkit';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { advanceTurn } from './combat/passageDuTour';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { initialFields } from './stateFields';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import type { Combatant, Weapon } from '../engine/types';
import { draineCascade, poseSurDeNonTombe, jouerLaMaladresse } from './cascade.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { toursPerdusPosesSur } from './combatLog.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * TIR RAPIDE, BOUCLE REPRENABLE (#997, #1765) — `LDB 11 l.97-103`. Chaque tir d'interruption passe par la
 * fenêtre du défenseur surfacé ; la boucle des tireurs s'arrête sur elle et reprend à sa fermeture, et
 * le Round ne s'ouvre qu'au bout de la boucle.
 */
const ARC = (): Weapon => ({ uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true } as unknown as Weapon);
const g = () => banc.getState();
const de = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
/** Les Tirs rapides de `id`, comptés au tour perdu que chacun pose (LDB 11 l.103). */
const tirsDe = (id: string) => toursPerdusPosesSur(g().battle!.log, id);
const etape = () => { const c = g().pendingCascade; return c?.participants[c.cursor]; };

/** Deux héros surfacés, deux tireurs de l'IA à Bout Portant (LDB 14 l.54 : la défense est permise).
 *  E1 a pris le talent deux fois : il tire d'abord (LDB 11 l.103). */
function finDeRound(gmSeat?: number) {
  const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }): Combatant => {
    const c = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 3 });
    c.id = id; c.label = id; c.camp = camp; c.pos = pos; c.fortune = 0;
    poserLesBlessures(c, blessuresDeBase(200, 200, c));
    return c;
  };
  const H1 = mk('h1', 'groupe', { x: 0, y: 0 });
  const H2 = mk('h2', 'groupe', { x: 0, y: 4 });
  const E1 = mk('e1', 'ennemis', { x: 1, y: 0 });
  const E2 = mk('e2', 'ennemis', { x: 1, y: 4 });
  E1.talents = [{ talentId: 'tir-rapide', times: 2 }];
  E2.talents = [{ talentId: 'tir-rapide', times: 1 }];
  E1.weapons = [ARC()]; E2.weapons = [ARC()];
  const battle = {
    combatants: [H1, H2, E1, E2], order: ['h1', 'h2', 'e1', 'e2'], turn: 3, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    ...initialFields(), party: [H1, H2], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8),
    net: { ...g().net, mode: 'local', mySeat: 0, gmSeat, ownership: {} },
  });
}

describe('#997 — Tir rapide de l’IA : chaque tir ouvre la fenêtre du défenseur, la boucle reprend', () => {
  beforeEach(() => { seedBattleRng(3); });

  it('deux tireurs : deux fenêtres, dans l’ordre du talent, puis le Round s’ouvre', () => {
    finDeRound();
    advanceTurn(banc.getState, banc.setState); // → Round 2, pause de début de Round
    expect(g().pendingRoundStart).not.toBeNull();
    g().fenetreValider('debutDuRound');
    // 1ʳᵉ fenêtre : E1 (talent ×2) sur H1. La boucle est PARQUÉE : E2 n'a pas tiré, le Round n'est pas ouvert.
    expect(defenseEnCours(g())?.attackerId).toBe('e1');
    expect(defenseEnCours(g())?.defenderId).toBe('h1');
    expect(de('e2').loseNextAction, 'E2 attend la fermeture de la 1ʳᵉ fenêtre').toBeFalsy();
    expect(g().battle!.turn).toBe(-1);
    jouerLaDefense(g);
    // La boucle REPREND : 2ᵉ fenêtre, E2 sur H2 — le Round attend toujours.
    expect(de('e1').loseNextAction, 'le tir d’E1 est payé').toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' });
    expect(defenseEnCours(g())?.attackerId).toBe('e2');
    expect(defenseEnCours(g())?.defenderId).toBe('h2');
    expect(g().battle!.turn).toBe(-1);
    const c = g().pendingCascade;
    expect(c?.participants[c.cursor]?.kind, 'la fenêtre de E2 est l’étape courante').toBe('jetDeDefense');
    jouerLaDefense(g);
    // Boucle finie : le Round s'ouvre sur H1, aucune défense orpheline.
    expect(defenseEnCours(g())).toBeNull();
    expect(g().battle!.order[g().battle!.turn]).toBe('h1');
    expect(de('e1').loseNextAction).toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' });
    expect(de('e2').loseNextAction).toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' });
    // Son tour venu, le tireur y a perdu Action et Mouvement : le dû est soldé, il n'attaque pas.
    const attaques = () => g().battle!.log.filter((l) => l.actorId === 'e1' && l.kind === 'attaque').length;
    const avant = attaques();
    advanceTurn(banc.getState, banc.setState);
    advanceTurn(banc.getState, banc.setState);
    expect([g().battle!.order[g().battle!.turn], g().battle!.acted, de('e1').loseNextAction, de('e1').loseNextMovement]).toEqual(['e1', true, undefined, undefined]);
    expect(attaques()).toBe(avant);
  });

  it('un tireur que rien ne s’offre à viser ne paie rien : le suivant tire, puis le Round s’ouvre (LDB 13 l.114)', () => {
    finDeRound();
    de('e1').weapons = [{ ...ARC(), range: 0.1 }];
    advanceTurn(banc.getState, banc.setState);
    g().fenetreValider('debutDuRound');
    expect(defenseEnCours(g())?.attackerId, 'E1 passé, E2 tire').toBe('e2');
    jouerLaDefense(g);
    expect([tirsDe('e1'), tirsDe('e2'), g().battle!.order[g().battle!.turn]]).toEqual([0, 1, 'h1']);
  });
});

describe('#997 — Tir rapide du héros (`pa.interrupt`) : le défenseur surfacé joue SA fenêtre', () => {
  beforeEach(() => { seedBattleRng(3); });

  it('ennemi sous siège MJ à Bout Portant : la fenêtre s’interpose, le tir s’applique à sa fermeture', () => {
    finDeRound(0);
    const h1 = de('h1');
    h1.talents = [{ talentId: 'tir-rapide', times: 1 }];
    h1.weapons = [ARC()];
    advanceTurn(banc.getState, banc.setState);
    for (const id of ['e1', 'e2']) de(id).talents = [];
    tirerEnPremier(g, 'h1', 'e1');
    expect(attaqueEnCours(g())?.interrupt).toBe(true);
    lancerLAttaque(g());
    g().jetValider('cascade');
    expect(defenseEnCours(g())?.defenderId, 'la fenêtre de E1 s’interpose').toBe('e1');
    expect(defenseEnCours(g())?.suite.mode).toBe('pilotee');
    jouerLaDefense(g);
    expect(defenseEnCours(g())).toBeNull();
    expect(attaqueEnCours(g())).toBeNull();
    expect(tirsDe('h1'), 'le tir est payé').toBe(1);
    expect([g().pendingRoundStart, g().battle!.order[g().battle!.turn]], 'la boucle finie, le Round s’ouvre').toEqual([null, 'h1']);
  });
});

describe('#997 — Tir rapide d’un tireur à gratuite de créature : la suite déclarée tranche (LDB 11 l.103)', () => {
  beforeEach(() => { seedBattleRng(3); });

  it('E1 mord (Morsure) mais son tir d’interruption ne déclenche aucune gratuite à la fermeture de la fenêtre', () => {
    finDeRound();
    de('e1').traits = [{ id: 'morsure', value: 14 }];
    poserLElan(de('e1'), 3); // coût d'Avantage de la Morsure payable
    de('e2').talents = []; // E1 seul tireur : sa fenêtre fermée, la boucle finit et le Round s'ouvre
    advanceTurn(banc.getState, banc.setState);
    g().fenetreValider('debutDuRound');
    expect(defenseEnCours(g())?.attackerId).toBe('e1');
    expect(defenseEnCours(g())?.weapon.uid, 'la fenêtre est celle du tir').toBe('arc');
    expect(defenseEnCours(g())?.atk.success, 'le tir de E1 réussit').toBe(true);
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', 96, idDeLaDefense(g())); // la défense échoue sans Maladresse : le tir touche, E1 garde son Avantage
    g().jetValider('cascade');
    expect(de('e1').advantage, 'E1 peut payer la Morsure').toBeGreaterThanOrEqual(1);
    expect(defenseEnCours(g()), 'aucune Morsure de E1 ne suit son tir d’interruption').toBeNull();
    expect(g().battle!.order[g().battle!.turn], 'le Round s’ouvre').toBe('h1');
  });
});

/** #1765 (DoD, point 2) — le tir d'interruption est SUSPENDU par la Maladresse de son défenseur : la boucle
 *  des tireurs suivants reprend au combat (`reprendreLesTirsRapides`), une fois le dé joué. */
describe('#1765 — Tir rapide : la Maladresse du défenseur suspend la boucle, qui reprend au dé, une fois', () => {
  beforeEach(() => { seedBattleRng(3); });

  it('H1 rate sa défense sur un double : E2 attend le dé de Maladresse, puis tire UNE fois', () => {
    finDeRound();
    advanceTurn(banc.getState, banc.setState);
    g().fenetreValider('debutDuRound');
    expect(defenseEnCours(g())?.attackerId).toBe('e1');
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', 99, idDeLaDefense(g())); // LDB 14 l.13
    g().jetValider('cascade');
    expect(etape()?.kind, 'la Maladresse tient la main').toBe('jetDeMaladresse');
    expect(defenseEnCours(g()), 'E2 n’a pas encore sa fenêtre').toBeNull();
    expect(de('e2').loseNextAction, 'E2 n’a pas tiré').toBeFalsy();
    expect(g().battle!.turn, 'le Round attend la boucle').toBe(-1);
    jouerLaMaladresse(g);
    expect(defenseEnCours(g())?.attackerId, 'la boucle reprend sur E2').toBe('e2');
    jouerLaDefense(g);
    draineCascade(g, 10, poseSurDeNonTombe(1));
    expect(tirsDe('e2'), 'E2 tire UNE fois').toBe(1);
    expect(g().pendingCascade, 'aucune étape orpheline').toBeNull();
  });
});

/** #1765 (DoD, point 2) — la Maladresse d'une arme Bâclé (LDB 60 l.50) et Solide (LDB 60 l.30) ouvre, au dé
 *  de Maladresse, le dé de Sauvegarde Solide : la boucle des tireurs ne reprend qu'à ce dé, une fois. Siège MJ
 *  0 : les tireurs sont des PNJ alliés de l'IA (`aiControlled`), l'ennemi visé défend sous le siège MJ. */
describe('#1765 — Tir rapide : Maladresse d’arme Bâclé+Solide, la boucle reprend au dé de Sauvegarde, une fois', () => {
  beforeEach(() => { seedBattleRng(3); });
  const LAME = (): Weapon => ({ uid: 'lame', label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] } as unknown as Weapon);

  it('E1, sous siège MJ, rate sa défense sur un double : H2 attend le dé de Maladresse PUIS le dé de Solide, et tire UNE fois', () => {
    finDeRound(0);
    for (const [id, times] of [['h1', 2], ['h2', 1]] as const) {
      de(id).aiControlled = true;
      de(id).talents = [{ talentId: 'tir-rapide', times }];
      de(id).weapons = [ARC()];
    }
    for (const id of ['e1', 'e2']) { de(id).talents = []; de(id).weapons = [LAME()]; }
    advanceTurn(banc.getState, banc.setState);
    g().fenetreValider('debutDuRound');
    expect(defenseEnCours(g())?.attackerId).toBe('h1');
    expect(defenseEnCours(g())?.defenderId).toBe('e1');
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', 99, idDeLaDefense(g())); // LDB 14 l.13
    g().jetValider('cascade');
    expect(etape()?.kind, 'la Maladresse de E1 tient la main').toBe('jetDeMaladresse');
    jouerLaMaladresse(g);
    const solide = etape();
    expect(solide?.kind, 'le dé de Sauvegarde Solide tient la main').toBe('casseDArme');
    expect(defenseEnCours(g()), 'H2 n’a pas encore sa fenêtre').toBeNull();
    expect(de('h2').loseNextAction, 'H2 n’a pas tiré').toBeFalsy();
    expect(tirsDe('h2')).toBe(0);
    expect(g().battle!.turn, 'le Round attend la boucle').toBe(-1);
    g().jetImposerLeResultat('cascadeTirage', 1, solide!.id);
    g().jetValider('cascade');
    expect(de('e1').weapons.some((w) => w.uid === 'lame'), 'la Lame Bâclée se brise (1 < Solide)').toBe(false);
    expect(defenseEnCours(g())?.attackerId, 'la boucle reprend sur H2').toBe('h2');
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', 96, idDeLaDefense(g())); // la défense échoue sans Maladresse
    g().jetValider('cascade');
    draineCascade(g, 10, poseSurDeNonTombe(1));
    expect(tirsDe('h2'), 'H2 tire UNE fois').toBe(1);
    expect(g().pendingCascade, 'aucune étape orpheline').toBeNull();
    expect(defenseEnCours(g()), 'aucune défense orpheline').toBeNull();
    expect(g().battle!.order[g().battle!.turn], 'le Round s’ouvre').toBe('h1');
  });
});

/** #1765 — le tir d'interruption de l'IA sur un porteur de sauvegarde (LDB 85 l.98) sans siège passe par le
 *  jeu d'office : la sauvegarde se jette avant que le tireur suivant ne tire, une fois. */
describe('#1765 — Tir rapide sans siège : la sauvegarde de la cible passe avant le tireur suivant', () => {
  beforeEach(() => { seedBattleRng(5); });

  it('E1 touche H1 (Protection, sans siège) : E2 tire UNE fois, la sauvegarde jetée', () => {
    finDeRound();
    for (const id of ['h1', 'h2']) {
      de(id).aiControlled = true;
      de(id).traits = [{ id: 'protection', value: 10 }];
    }
    advanceTurn(banc.getState, banc.setState);
    imposerLesD100(11, 96); // E1 touche, H1 rate sa défense
    g().fenetreValider('debutDuRound');
    expect(defenseEnCours(g()), 'aucune fenêtre de défense : le tir est instantané').toBeNull();
    expect(g().battle!.log.filter((l) => l.kind === 'tir' || (l.kind === 'information' && l.actorId)).map((l) => l.actorId),
      'le tir d’E1 payé, la sauvegarde de H1 et les deux dés de sa Blessure critique, le tir porté, puis E2').toEqual(['e1', 'h1', 'h1', 'h1', 'e1', 'e2', 'h2', 'e2']);
    expect([tirsDe('e1'), tirsDe('e2')], 'chacun UNE fois').toEqual([1, 1]);
    expect(g().pendingCascade, 'aucune étape orpheline').toBeNull();
    expect(g().battle!.order[g().battle!.turn], 'le Round s’ouvre').toBe('h1');
  });
});
