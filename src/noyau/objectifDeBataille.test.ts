/**
 * LES BUTS AU SOL D'UN OBJECTIF (`src/noyau/objectifDeBataille.ts`, MyEdO/game#5215) : les lieux à tenir et l'issue du
 * dernier Round, le but que l'IA donne à chacun, et ce que l'écran en dit (`src/hote/objectif.ts`).
 */
import { describe, expect, it } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Combatant } from '../engine/types';
import { battle as batailleDeTest } from './pionsEtages.testkit';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { type Scene, type VictoryCondition } from './monde/scene';
import { butDeLIA, butsAuSol, issueDeLObjectif } from './objectifDeBataille';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
const S = { possessions: [], objetsAuSol: {}, battle: null } as Pick<Jeu, 'possessions' | 'objetsAuSol' | 'battle'>;
const lieu = (id: string, x: number) => ({ id, label: `Le ${id}`, area: { kind: 'rect' as const, x, y: 5, w: 2, h: 2 } });
const scene: Scene = { ...emptyScene('lieux', 20, 12), effectZones: [lieu('puits', 4), lieu('etal', 9), lieu('porche', 14)] };
const mk = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number, o: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, label: id, camp, pos: { x, y }, wounds: blessuresDeBase(10), weapons: [], characteristics: {}, advantage: elanFixe(0), conditions: [], armour: {}, skills: [], talents: [], movement: 4, ...o,
} as never) as Combatant;
const TENIR: VictoryCondition = { type: 'tenirLesZones', zones: ['puits', 'etal', 'porche'], auRound: 6, egalite: 'ennemis' };
const bataille = (combatants: Combatant[], round = 7, victoryCondition: VictoryCondition = TENIR): BattleState => ({ ...batailleDeTest(combatants), round, victoryCondition });
const issue = (b: BattleState, ennemis = true, groupe = true) => issueDeLObjectif(S, b.victoryCondition, b, scene, { sortieDuGroupe: groupe ? null : 'defaite', adverses: ennemis }, cat)?.issue ?? null;

describe('tenirLesZones (MyEdO/game#5215)', () => {
  const [h1, h2, h3] = [mk('h1', 'groupe', 4, 5), mk('h2', 'groupe', 5, 6), mk('h3', 'groupe', 9, 5)];
  const [e1, e2, e3] = [mk('e1', 'ennemis', 5, 5), mk('e2', 'ennemis', 14, 5), mk('e3', 'ennemis', 10, 6)];

  it('au plus de lieux tenus à la fin du dernier Round, jamais avant', () => {
    expect(issue(bataille([h1, h2, h3, e1], 6))).toBeNull();
    expect(issue(bataille([h1, h2, h3, e1]))).toBe('victoire');
    expect(issue(bataille([h1, e1, e2, e3]))).toBe('defaite');
  });

  it('à égalité, au camp désigné, l’un ou l’autre', () => {
    expect(issue(bataille([h1, h2, e1, e2]))).toBe('defaite');
    expect(issue(bataille([h1, h2, e1, e2], 7, { ...TENIR, egalite: 'groupe' }))).toBe('victoire');
    expect(issue(bataille([], 7)), 'aucun lieu tenu').toBe('defaite');
  });

  it('un combattant hors d’action ne tient rien, et plus un adversaire debout finit la bataille', () => {
    expect(issue(bataille([h1, h2, h3, { ...e1, dead: true }, e2]))).toBe('victoire');
    expect(issue(bataille([{ ...h1, dead: true }, { ...h2, dead: true }, h3, e2, e1]))).toBe('defaite');
    expect(issue(bataille([h1], 2), false)).toBe('victoire');
    const sansObjectif = issue({ ...bataille([], 7), victoryCondition: undefined }, false, false);
    expect(sansObjectif).toBe('victoire');
    for (const vc of [{ ...TENIR, egalite: 'groupe' }, { type: 'reachZone', arrivees: [] }] as VictoryCondition[]) {
      expect([issue(bataille([], 7, vc), true, false), issue(bataille([], 7, vc), false, true), issue(bataille([], 7, vc), false, false)]).toEqual(['defaite', 'victoire', sansObjectif]);
    }
  });

  it('un lieu nomme ses cases, son nom et ceux qui s’y tiennent', () => {
    expect(butsAuSol(S, TENIR, bataille([h1, h2, e1]), scene, cat)[0]).toEqual({
      cases: [{ x: 4, y: 5 }, { x: 5, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }], nom: 'Le puits', debout: { groupe: 2, ennemis: 1 },
    });
  });
});

describe('firstBlood', () => {
  const saigne = (c: Combatant): Combatant => ({ ...c, outOfRencontre: true, exitReason: 'firstBlood' });
  const [h, allie, e] = [mk('h', 'groupe', 4, 5), mk('allie', 'groupe', 5, 5), mk('e', 'ennemis', 6, 5)];
  const duel = (...c: Combatant[]) => issue(bataille(c, 1, { type: 'firstBlood' }));

  it('le camp qui saigne perd, un allié encore debout ou non ; l’adversaire d’abord quand les deux saignent. NADJ 21 l.125-127', () => {
    expect([duel(h, e), duel(h, saigne(e)), duel(saigne(h), e), duel(saigne(h), allie, e), duel(saigne(h), saigne(e))]).toEqual([null, 'victoire', 'defaite', 'defaite', 'victoire']);
  });
});

describe('le but que l’IA donne à chacun (`butDeLIA`, MyEdO/game#5215)', () => {
  const qui = (b: BattleState) => Object.fromEntries(b.combatants.map((c) => [c.id, butDeLIA(S, b, scene, c, cat)?.cases[0].x ?? null]));

  it('à chaque lieu, les plus proches, un de plus que l’adversaire n’y en a ; les autres se battent', () => {
    const b = bataille([mk('a', 'ennemis', 4, 8), mk('b', 'ennemis', 4, 9), mk('c', 'ennemis', 4, 10), mk('d', 'ennemis', 9, 8), mk('e', 'ennemis', 14, 8), mk('f', 'ennemis', 19, 11), mk('h', 'groupe', 4, 5)], 2);
    expect(qui(b)).toEqual({ a: 4, b: 4, c: null, d: 9, e: 14, f: null, h: 4 });
  });

  it('à une arrivée, le nombre borné du seul camp qui la gagne', () => {
    const arrivees = [{ camp: 'ennemis' as const, rect: { x: 0, y: 0, w: 2, h: 12 }, count: 2 }];
    const b = bataille([mk('a', 'ennemis', 9, 5), mk('b', 'ennemis', 10, 5), mk('c', 'ennemis', 11, 5), mk('h', 'groupe', 4, 5)], 2, { type: 'reachZone', arrivees });
    expect(qui(b)).toEqual({ a: 0, b: 0, c: null, h: null });
  });

  const porteur = (id: string, camp: 'groupe' | 'ennemis', x: number) => mk(id, camp, x, 5, { items: [{ uid: 'u1', trappingId: 'coffre' }] } as never);
  const scenario = (o: object = {}) => ({ label: 'S', annonce: { groupe: 'c', ennemis: 'd' }, objets: ['u1'], exposes: [], ...o });

  it('un objet du scénario au sol prend le plus proche de chaque camp, à une case de lui ; les autres se battent', () => {
    const decor = { ...scene, entities: [{ id: 'sac', kind: 'prop' as const, pos: { x: 9, y: 2 } }] };
    const s = { possessions: [], battle: null, objetsAuSol: { sac: [{ uid: 'u1', trappingId: 'coffre' }], autre: [{ uid: 'u2' }] } } as unknown as typeof S;
    const b = { ...bataille([mk('a', 'ennemis', 12, 5), mk('b', 'ennemis', 14, 5), mk('h', 'groupe', 5, 5)], 2, undefined), victoryCondition: undefined, scenario: scenario() } as BattleState;
    const [a, bb, h] = b.combatants.map((c) => butDeLIA(s, b, decor as Scene, c, cat));
    expect(a).toMatchObject({ ramasser: { entityId: 'sac', key: 'u1' } });
    expect([a!.cases.length, a!.cases.every((p) => Math.abs(p.x - 9) <= 1 && Math.abs(p.y - 2) <= 1)]).toEqual([9, true]);
    expect([bb, h?.ramasser?.entityId]).toEqual([undefined, 'sac']);
  });

  it('les lieux à fouiller prennent un membre chacun, l’adversaire y serait-il ; aucun ne dit lequel cache l’objet', () => {
    const b = { ...bataille([mk('a', 'ennemis', 4, 8), mk('b', 'ennemis', 4, 9), mk('c', 'ennemis', 9, 8), mk('h', 'groupe', 4, 5)], 2), victoryCondition: undefined, scenario: scenario({ cache: { lots: [{ lieu: 'etal', lot: [] }], aFouiller: ['puits', 'etal'] } }) } as BattleState;
    expect(qui(b)).toEqual({ a: 4, b: null, c: 9, h: 4 });
    expect(JSON.stringify(butsAuSol(S, undefined, b, scene, cat))).toBe(JSON.stringify(butsAuSol(S, undefined, { ...b, scenario: scenario({ cache: { lots: [{ lieu: 'puits', lot: [] }], aFouiller: ['puits', 'etal'] } }) } as BattleState, scene, cat)));
  });

  it('le retour au bord ne prend que le porteur, et n’est atteint que par lui', () => {
    const vc: VictoryCondition = { type: 'reachZone', arrivees: [{ camp: 'ennemis', rect: { x: 18, y: 0, w: 2, h: 12 }, count: 1, avecLObjet: true }] };
    const b = (x: number) => ({ ...bataille([porteur('p', 'ennemis', x), mk('q', 'ennemis', 18, 5), mk('h', 'groupe', 4, 5)], 2, vc), scenario: scenario() } as BattleState);
    expect(qui(b(9))).toEqual({ p: 18, q: null, h: null });
    expect([issue(b(9)), issue(b(18))]).toEqual([null, 'defaite']);
  });

  it('au fond de l’eau, deux de chaque camp, à une case où nul autre n’est à côté', () => {
    const b = { ...bataille([mk('a', 'ennemis', 4, 8), mk('b', 'ennemis', 4, 9), mk('c', 'ennemis', 4, 10), mk('h', 'groupe', 3, 4)], 2), victoryCondition: undefined, scenario: scenario({ fond: { lieu: 'puits', lots: [[], [], []] } }) } as BattleState;
    const [a, bb, c] = b.combatants.map((x) => butDeLIA(S, b, scene, x, cat)?.cases);
    expect([a, bb, c], 'c’est à deux cases de h, qui se tient en (3, 4)').toEqual([[{ x: 5, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }], [{ x: 5, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }], undefined]);
  });

  const RAMENER: VictoryCondition = { type: 'reachZone', arrivees: [{ camp: 'groupe', rect: { x: 0, y: 0, w: 2, h: 12 }, count: 1, avecLaPersonne: true }] };
  const avec = (personne: object, combatants: Combatant[], round = 2) => ({ ...bataille([...combatants, mk('elle', 'neutre' as never, 10, 5)], round, RAMENER), scenario: scenario({ objets: [], personne: { id: 'elle', itineraire: [], prime: [], ...personne } }) } as BattleState);
  const AUTEL = { camp: 'ennemis', autel: { x: 10, y: 4 }, auRound: 6, tient: true };

  it('qui mène la personne la conduit à son bord, l’attend quand elle est loin ; un seul va à celle qui erre, deux à celle qu’un autre tient', () => {
    const [h1, h2, e1, e2, e3] = [mk('h1', 'groupe', 9, 5), mk('h2', 'groupe', 7, 5), mk('e1', 'ennemis', 14, 5), mk('e2', 'ennemis', 15, 5), mk('e3', 'ennemis', 19, 5)];
    expect(qui(avec({}, [h1, h2, e1, e2, e3]))).toEqual({ h1: 9, h2: null, e1: 9, e2: null, e3: null, elle: null });
    expect(qui(avec({ escorte: 'h1' }, [h1, h2, e1, e2, e3]))).toEqual({ h1: 0, h2: null, e1: 9, e2: 9, e3: null, elle: null });
    expect(qui(avec({ escorte: 'h1' }, [mk('h1', 'groupe', 5, 5)]))).toEqual({ h1: 9, elle: null });
    expect(qui(avec({ lien: AUTEL }, [h1, h2, e1, e2, e3]))).toEqual({ h1: 9, h2: 9, e1: 9, e2: 9, e3: null, elle: null });
    expect(butDeLIA(S, avec({ escorte: 'e1', lien: { ...AUTEL, tient: false } }, [h1, e1]), scene, e1, cat)?.cases[4], 'le gardien la remmène à l’autel').toEqual(AUTEL.autel);
  });

  it('la ramener gagne, elle à côté de son escorte ; attachée, elle meurt au bout du dernier Round et son gardien gagne', () => {
    const b = (x: number, personne: object, round?: number) => { const s = avec(personne, [mk('h1', 'groupe', 1, 5), mk('e1', 'ennemis', 14, 5)], round); s.combatants[2].pos = { x, y: 5 }; return s; };
    expect([issue(b(2, { escorte: 'h1' })), issue(b(4, { escorte: 'h1' })), issue(b(2, {}))]).toEqual(['victoire', null, null]);
    expect([issue(b(10, { lien: AUTEL }, 6)), issue(b(10, { lien: AUTEL }, 7)), issue(b(10, { lien: { ...AUTEL, tient: false } }, 7))]).toEqual([null, 'defaite', null]);
  });

  it('au dernier Round, le camp dont les combattants debout portent le plus d’objets ; à égalité, celui qu’il désigne', () => {
    const vc = (egalite: 'groupe' | 'ennemis'): VictoryCondition => ({ type: 'tenirLesObjets', auRound: 8, egalite });
    const charge = (id: string, camp: 'groupe' | 'ennemis', uids: string[], o: Partial<Combatant> = {}) => mk(id, camp, 5, 5, { items: uids.map((uid) => ({ uid })), ...o } as never);
    const b = (h: string[], e: string[], round = 9, o: Partial<Combatant> = {}, egalite: 'groupe' | 'ennemis' = 'ennemis') => ({ ...bataille([charge('h', 'groupe', h), charge('e', 'ennemis', e, o), mk('e2', 'ennemis', 9, 9)], round, vc(egalite)), scenario: scenario({ objets: ['u1', 'u2', 'u3'] }) } as BattleState);
    expect([issue(b(['u1', 'u2'], ['u3'], 8)), issue(b(['u1', 'u2'], ['u3'])), issue(b(['u1'], ['u2', 'u3'])), issue(b(['u1'], ['u2', 'u3'], 9, { dead: true }))]).toEqual([null, 'victoire', 'defaite', 'victoire']);
    expect([issue(b(['u1'], ['u2'])), issue(b(['u1'], ['u2'], 9, {}, 'groupe'))]).toEqual(['defaite', 'victoire']);
  });

  it('sans but au sol, aucun', () => {
    expect(qui(bataille([mk('a', 'ennemis', 9, 5)], 2, { type: 'surviveRounds', rounds: 3 }))).toEqual({ a: null });
  });
});
