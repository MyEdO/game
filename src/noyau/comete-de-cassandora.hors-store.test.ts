/** La Comète de Cassandora, du lancer à sa chute. LDB 48 l.137 ; VDM 07 l.270-285 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineEtapes, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { advanceTurn, applyCast, castCommitZone, castZoneSpell, sortsDissipables } from './combatFlow';
import { netDuTest } from './contre-sort.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { etatInitialDuJeu, type BattleState } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { emptyScene, type Scene } from './monde/scene';
import type { BattleZone } from './monde/zones';
import { lireSave, snapshotSave } from './persistance/save';

const COMETE = 'comete-de-cassandora';
poserLeDataset('spells', (livre) => livre.map((s) => (s.id === COMETE ? { ...s, cn: 2 } : s)));

/** Initiative 40 : une Zone d'Effet de 4 m de diamètre, un rayon d'une case à 2 m, et 4 m par DR ; Perception Accessible à 60. */
const magicien = (id: string, kind: 'heros' | 'ennemi', x: number, y: number): Combatant => combattantDeTest({
  id, label: id, kind, pos: { x, y }, characteristics: { intelligence: 50, 'force-mentale': 40, initiative: 40, endurance: 20 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: [COMETE],
});
const ennemi = (id: string, x: number, y: number): Combatant =>
  combattantDeTest({ id, label: id, kind: 'ennemi', pos: { x, y }, characteristics: { endurance: 20 }, wounds: blessuresDeBase(60) });

function ouvrirLeCombat(...autres: Combatant[]) {
  const participants = [magicien('lanceur', 'heros', 4, 10), ...autres];
  const order = participants.map((c) => c.id);
  const battle: BattleState = {
    combatants: participants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('comete', 24, 24), metresPerTile: 2 } as Scene, battle, party: [participants[0]], net: { ...banc.getState().net, gmSeat: 0 } });
  return banc;
}
const lu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const zones = (banc: Banc): BattleZone[] => banc.getState().battle?.zones ?? [];
const perdu = (banc: Banc, id: string): number => lu(banc, id).wounds.max - lu(banc, id).wounds.current;
const etats = (banc: Banc, id: string): string[] => lu(banc, id).conditions.map((e) => e.id).sort();

/** Lance la Comète sur la case (12,10). */
function lancer(banc: Banc): void {
  const { getState: jeu } = banc;
  castZoneSpell(jeu, banc.setState, lu(banc, 'lanceur'), COMETE);
  jeu().jetLancer('incantation');
  jeu().jetImposerLeResultat('incantation', 13);
  expect(jeu().pendingCast?.result).toMatchObject({ cast: true });
  jeu().jetValider('incantation');
  castCommitZone(jeu, banc.setState, { x: 12, y: 10 });
  draineEtapes(jeu, 20);
}
/** Passe la fin du Round `round` : le dernier de l'ordre rend la main. */
function finDuRound(banc: Banc, round: number): void {
  const battle = banc.getState().battle!;
  banc.setState({ battle: { ...battle, round, turn: battle.order.length - 1 } });
  advanceTurn(banc.getState, banc.setState);
}
/** Le Test de Perception au dé `test`, la direction au dé `direction` ; les autres dés : Test raté. */
const des = (test: number, direction = 5): PoseDe => (e) => (e.kind === 'chuteTest' ? test : e.kind === 'chuteDirection' ? direction : e.table || e.de ? undefined : 95);
const vers = (cap: string): ChoisitCle => (e) => (e.kind === 'chuteCap' ? cap : undefined);
/** Un dé qui donne `dr` DR contre 60. */
const auDR = (dr: number): number => (6 - dr) * 10 + 5;

describe('Comète de Cassandora : l’attente', () => {
  it('au lancer, le point se voit et personne n’est touché', () => {
    const banc = ouvrirLeCombat(ennemi('vise', 12, 10));
    lancer(banc);
    expect([perdu(banc, 'vise'), etats(banc, 'vise')]).toEqual([0, []]);
    expect(zones(banc)).toHaveLength(1);
    expect(zones(banc)[0]).toMatchObject({ casterId: 'lanceur', chute: { centre: { x: 12, y: 10 }, auRound: 2 } });
    expect(zones(banc)[0].tiles).toHaveLength(9);
  });

  it('elle tombe à la fin du prochain Round, pas avant : Perception Accessible, Projectile magique, 1 En flammes et À Terre', () => {
    const banc = ouvrirLeCombat(ennemi('vise', 12, 10));
    lancer(banc);
    finDuRound(banc, 1);
    draineEtapes(banc.getState, 40, des(auDR(0)));
    expect([perdu(banc, 'vise'), zones(banc).length]).toEqual([0, 1]);
    banc.getState().fenetreValider('debutDuRound');
    finDuRound(banc, 2);
    expect(avanceJusquAuGenre(banc.getState, 'chuteTest', undefined, 10)).toMatchObject({ actorId: 'lanceur', difficulty: 'accessible', target: 60 });
    draineEtapes(banc.getState, 3, des(auDR(0)));
    expect(zones(banc)).toHaveLength(0);
    expect(perdu(banc, 'vise')).toBeGreaterThan(10);
    expect(etats(banc, 'vise')).toEqual(['a-terre', 'en-flammes']);
  });

  it('celui qui a quitté la zone est épargné, celui qui y est entré est touché', () => {
    const banc = ouvrirLeCombat(ennemi('sorti', 12, 10), ennemi('entre', 20, 20));
    lancer(banc);
    lu(banc, 'sorti').pos = { x: 12, y: 14 };
    lu(banc, 'entre').pos = { x: 13, y: 11 };
    finDuRound(banc, 2);
    draineEtapes(banc.getState, 3, des(auDR(0)));
    expect(perdu(banc, 'sorti')).toBe(0);
    expect(perdu(banc, 'entre')).toBeGreaterThan(10);
  });

  it('rechargée d’une sauvegarde, elle tombe', () => {
    const banc = ouvrirLeCombat(ennemi('vise', 12, 10));
    lancer(banc);
    const save = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-24T00:00:00.000Z')), null, banc.getState().catalogue);
    expect(perdu(banc, 'vise')).toBe(0);
    if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
    const autre = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: banc.getState().catalogue });
    autre.setState(save.data);
    finDuRound(autre, 2);
    draineEtapes(autre.getState, 3, des(auDR(0)));
    expect(perdu(autre, 'vise')).toBeGreaterThan(10);
  });

  it('dissipée avant sa chute, elle ne tombe pas (LDB 46 l.160)', () => {
    const banc = ouvrirLeCombat({ ...magicien('rival', 'ennemi', 6, 10), skills: [], spells: [] }, ennemi('vise', 12, 10));
    lancer(banc);
    const { skills, spells } = magicien('rival', 'ennemi', 6, 10);
    Object.assign(lu(banc, 'rival'), { skills, spells });
    const [cible] = sortsDissipables(banc.getState());
    expect(cible).toMatchObject({ spellId: COMETE, casterId: 'lanceur', carriers: ['lanceur'] });
    banc.setState({ battle: { ...banc.getState().battle!, turn: 1, acted: false } });
    banc.getState().dissiperLeSort('rival', COMETE, 'lanceur');
    draineEtapes(banc.getState, 5, (e) => (e.kind === 'dissipation' ? 1 : undefined));
    expect(zones(banc)).toHaveLength(0);
    finDuRound(banc, 2);
    draineEtapes(banc.getState, 5, des(auDR(0)));
    expect(perdu(banc, 'vise')).toBe(0);
  });
});

describe('Comète de Cassandora : le point se déplace', () => {
  /** La Comète lancée, son Test au DR `dr` posé à la fin du Round 2. */
  function auTest(dr: number, direction?: number, choisir?: ChoisitCle, ...autres: Combatant[]) {
    const banc = ouvrirLeCombat(ennemi('vise', 12, 10), ...autres);
    lancer(banc);
    finDuRound(banc, 2);
    avanceJusquAuGenre(banc.getState, 'chuteTest', undefined, 10);
    avanceEtapeCascade(banc.getState, des(auDR(dr), direction), choisir);
    return banc;
  }

  it('DR positif : le lanceur le déplace du Bonus d’Initiative par DR, jamais au-delà', () => {
    const banc = auTest(2, undefined, undefined, ennemi('nord', 12, 6), ennemi('trop-loin', 12, 3));
    expect(avanceEtapeCascade(banc.getState, undefined, vers('N'))).toBe('chuteCap');
    const p = banc.getState().pendingCascade!;
    const etape = p.participants[p.cursor];
    expect(etape).toMatchObject({ kind: 'chuteCases', quantity: { min: 1, max: 4 } }); // 2 DR × 4 m, à 2 m la case
    banc.getState().jetRegler('cascade', 'quantite', 9, etape.id);
    expect(banc.getState().pendingCascade!.participants[p.cursor].amount).toBe(4);
    avanceEtapeCascade(banc.getState);
    expect([perdu(banc, 'vise'), perdu(banc, 'trop-loin')]).toEqual([0, 0]);
    expect(perdu(banc, 'nord')).toBeGreaterThan(10);
  });

  it('DR positif : il peut le laisser, ou le déplacer en deux fois', () => {
    const laisse = auTest(1);
    avanceEtapeCascade(laisse.getState, undefined, vers('laisser'));
    expect(perdu(laisse, 'vise')).toBeGreaterThan(10);

    const banc = auTest(2, undefined, undefined, ennemi('cavalier', 17, 7));
    avanceEtapeCascade(banc.getState, undefined, vers('E'));
    const p = banc.getState().pendingCascade!;
    banc.getState().jetRegler('cascade', 'quantite', 2, p.participants[p.cursor].id);
    avanceEtapeCascade(banc.getState);
    expect(zones(banc)[0].chute?.centre).toMatchObject({ x: 14, y: 10 });
    avanceEtapeCascade(banc.getState, undefined, vers('NE'));
    avanceEtapeCascade(banc.getState);
    expect(zones(banc)).toHaveLength(0);
    expect(perdu(banc, 'cavalier')).toBeGreaterThan(10);
  });

  it('DR négatif : une direction tirée l’emporte, à la même distance par DR (LDB 14 l.144)', () => {
    const banc = auTest(-1, undefined, undefined, ennemi('est', 14, 10), ennemi('ouest', 9, 10));
    expect(avanceEtapeCascade(banc.getState, des(0, 5))).toBe('chuteDirection'); // la cinquième direction du diagramme : +x
    expect(perdu(banc, 'est')).toBeGreaterThan(10);
    expect([perdu(banc, 'vise'), perdu(banc, 'ouest')]).toEqual([0, 0]);
  });

  it.each(['dead', 'outOfRencontre'] as const)('lanceur hors de combat (%s) : elle tombe au point choisi, sans Test', (champ) => {
    const banc = ouvrirLeCombat(ennemi('vise', 12, 10), ennemi('autre', 20, 20));
    lancer(banc);
    expect(perdu(banc, 'vise')).toBe(0);
    lu(banc, 'lanceur')[champ] = true;
    finDuRound(banc, 2);
    const genres = draineEtapes(banc.getState, 2, des(auDR(3))).map((e) => e.kind);
    expect(genres).not.toContain('chuteTest');
    expect(zones(banc)).toHaveLength(0);
    expect(perdu(banc, 'vise')).toBeGreaterThan(10);
  });

  it('le siège distant qui tient le lanceur déplace le point', () => {
    const banc = auTest(1, undefined, undefined, ennemi('sud', 12, 12));
    banc.setState({ net: netDuTest('hote', 0, 'lanceur') });
    const chezLInvite = appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(banc.getState()))), { ...etatInitialDuJeu(), net: netDuTest('invite', 1, 'lanceur') }).etat;
    expect(chezLInvite.battle?.zones?.[0].chute?.centre).toMatchObject({ x: 12, y: 10 });
    const { participants, cursor } = chezLInvite.pendingCascade!;
    expect(participants[cursor]).toMatchObject({ kind: 'chuteCap', actorId: 'lanceur' });
    const joue = (action: string, ...args: unknown[]) => appliquerLIntentionDUnSiege(banc.getState, 1, action, args);
    expect(joue('jetRegler', 'cascade', 'choix', 'S', participants[cursor].id)).toBe('appliquee');
    expect(joue('jetValider', 'cascade')).toBe('appliquee');
    expect(joue('jetValider', 'cascade')).toBe('appliquee');
    expect(perdu(banc, 'sud')).toBeGreaterThan(10);
  });

  /** La Comète lancée sur une scène sans cases (2 m l'unité), son Test au DR `dr` : 4 m par DR, 1 unité de rayon. */
  function sansCases(dr: number, direction: number | undefined, ...autres: Combatant[]) {
    const banc = ouvrirLeCombat(...autres);
    banc.setState({ scene: { ...banc.getState().scene!, deplacement: 'libre' } });
    lancer(banc);
    expect(zones(banc)[0].tiles).toEqual([{ x: 12, y: 10, forme: { kind: 'disque', rayon: 1 } }]);
    finDuRound(banc, 2);
    avanceJusquAuGenre(banc.getState, 'chuteTest', undefined, 10);
    avanceEtapeCascade(banc.getState, des(auDR(dr), direction));
    return banc;
  }

  it('sur une scène sans cases, il le déplace au mètre, en diagonale à la distance exacte (LDB 15 l.12 ; LDB 48 l.137)', () => {
    const cote = 1.5 * Math.SQRT1_2; // 3 m, 1,5 unité, vers le NE
    const banc = sansCases(1, undefined, ennemi('vise', 12, 10), ennemi('au-bout', 12 + cote, 10 - cote), ennemi('au-dela', 12 + 5 * cote, 10 - 5 * cote));
    avanceEtapeCascade(banc.getState, undefined, vers('NE'));
    const p = banc.getState().pendingCascade!;
    expect(p.participants[p.cursor]).toMatchObject({ kind: 'chuteCases', quantity: { min: 1, max: 4, unit: 'm' } });
    banc.getState().jetRegler('cascade', 'quantite', 3, p.participants[p.cursor].id);
    avanceEtapeCascade(banc.getState);
    const { centre } = zones(banc)[0].chute!;
    expect([centre.x, centre.y]).toEqual([expect.closeTo(12 + cote), expect.closeTo(10 - cote)]);
    avanceEtapeCascade(banc.getState, undefined, vers('laisser'));
    expect(perdu(banc, 'au-bout')).toBeGreaterThan(10);
    expect([perdu(banc, 'vise'), perdu(banc, 'au-dela')]).toEqual([0, 0]);
  });

  it('sur une scène sans cases, un DR négatif l’emporte de la distance exacte (LDB 15 l.12 ; LDB 14 l.144)', () => {
    const banc = sansCases(-1, 5, ennemi('vise', 12, 10), ennemi('est', 14, 10));
    avanceEtapeCascade(banc.getState, des(0, 5));
    expect(zones(banc)).toHaveLength(0);
    expect(perdu(banc, 'est')).toBeGreaterThan(10);
    expect(perdu(banc, 'vise')).toBe(0);
  });

  it.each([undefined, 'libre' as const])('sans siège, le lanceur porte le point là où il prend le plus d’ennemis et le moins des siens (déplacement : %s)', (deplacement) => {
    const banc = ouvrirLeCombat(magicien('second', 'heros', 12, 14), magicien('troisieme', 'heros', 13, 14), ennemi('sorcier', 20, 10), ennemi('allie', 12, 10));
    Object.assign(lu(banc, 'sorcier'), { characteristics: magicien('m', 'ennemi', 0, 0).characteristics, spells: [COMETE] });
    banc.setState({ scene: { ...banc.getState().scene!, ...(deplacement && { deplacement }) }, net: { ...banc.getState().net, gmSeat: undefined } });
    const sort = entreeDe('spells', COMETE, banc.getState().catalogue)!;
    applyCast(banc.getState, banc.setState, lu(banc, 'sorcier'), [], sort, { cast: true, roll: 13, target: 85, sl: 7, niRequired: 0, isCritical: false, isFumble: false } as never, false, undefined,
      { pose: { centre: { x: 12, y: 10 }, cases: [{ x: 12, y: 10 }] } } as never);
    expect(zones(banc)).toHaveLength(1);
    imposerLesD100(auDR(2), 95, 95, 95, 95, 95, 95, 95, 95);
    finDuRound(banc, 2);
    draineEtapes(banc.getState, 2, des(auDR(2)));
    expect(zones(banc)).toHaveLength(0);
    expect(perdu(banc, 'allie')).toBe(0);
    expect(perdu(banc, 'second')).toBeGreaterThan(0);
    expect(perdu(banc, 'troisieme')).toBeGreaterThan(0);
  });
});
