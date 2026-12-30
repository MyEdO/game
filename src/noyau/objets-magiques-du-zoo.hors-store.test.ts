/** Les sept objets magiques du Zoo impérial, joués par le noyau. ZI 49 l.25-109 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { issuesSelonLaTaille } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { raisonVerrouEtat } from '../engine/poseDesEtats';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { applyOps } from '../engine/ops';
import { fearSourceFor, psychImmuneToFrom } from '../engine/psychology';
import { gestesDesEffets } from '../engine/gesteOffert';
import { trancherParLaTaille } from '../engine/size';
import { effectiveTalents } from '../engine/talentsPossedes';
import { tableTotale } from '../lib/tableTotale';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import type { BattleState } from './etatDeBataille';
import { alliesAPorteeDeVoix } from './monde/commandTeam';
import { fireTriggers } from './declenchement';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
const rngAvant = battleRng();
afterEach(() => poserBattleRng(rngAvant));

/** Le combattant `id`, l'objet `objet` porté ou en main, à la case `x`. */
function porteur(id: string, camp: Combatant['camp'], x: number, objet?: string, reste: Partial<Combatant> = {}): Combatant {
  const it = objet === undefined ? undefined : { ...itemFromTrappingById(objet, idsDeTest)!, uid: objet, equipped: true };
  const c = combattantDeTest({
    id, camp, pos: { x, y: 0 }, groups: ['humain', 'vivant'], wounds: blessuresDeBase(20), items: it ? [it] : [],
    loadouts: [{ id: 'main', main: it?.kind === 'melee' ? objet : undefined }] as Combatant['loadouts'], activeLoadoutId: 'main', ...reste,
  });
  recomputeLoadout(c);
  return c;
}
function combat(...combatants: Combatant[]): Banc {
  const banc = ouvrirLeBanc();
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('scene-du-zoo', 40, 3), party: combatants.filter((c) => c.camp === 'groupe'), gameTime: 720, journal: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}
const lu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

describe('Broyeur d’os (ZI 49 l.24-32)', () => {
  /** Ce que laisse la mort de `victime` à chacun, tout d100 au `jet`, tout autre dé au maximum. */
  function tuer(jet: number) {
    const h = porteur('h', 'groupe', 0, 'broyeur-d-os');
    const banc = combat(h, porteur('victime', 'ennemis', 1, undefined, { wounds: { current: 0, max: 10 } as never }), porteur('proche', 'ennemis', 3),
      porteur('ami', 'groupe', 4), porteur('squelette', 'ennemis', 5, undefined, { groups: ['mort-vivant'] }), porteur('loin', 'ennemis', 30));
    poserBattleRng(deDeLaPartie(deFixe(jet)));
    fireTriggers(banc.getState, lu(banc, 'h'), 'onKill', { victim: lu(banc, 'victime'), set: banc.setState });
    draineEtapes(banc.getState, 200, () => jet);
    return tableTotale(['h', 'proche', 'ami', 'squelette', 'loin'], (id) => [hasCondition(lu(banc, id), 'assourdi'), lu(banc, id).wounds.current < 20]);
  }
  it('chaque créature vivante à 10 mètres qui rate sa Résistance est Assourdie et blessée, le porteur et le mort-vivant non', () => {
    expect(tuer(96)).toEqual({ h: [false, false], proche: [true, true], ami: [true, true], squelette: [false, false], loin: [false, false] });
  });
  it('qui la réussit n’a rien', () => {
    expect(Object.values(tuer(1)).flat().some(Boolean)).toBe(false);
  });
});

describe('Silence (ZI 49 l.34-46)', () => {
  const muet = (c: Combatant) => [castBlockedBy(c, 'langue', cat) !== null, castBlockedBy(c, 'priere', cat) !== null];
  it('qui la manie ne peut ni incanter, ni prier, ni donner d’ordre ; rangée, il parle', () => {
    const manie = porteur('h', 'groupe', 0, 'silence');
    const ami = porteur('ami', 'groupe', 1);
    const range = { ...porteur('r', 'groupe', 0, 'silence'), loadouts: [{ id: 'main' }] as Combatant['loadouts'] };
    poserLInventaire(range, range.items!.map((i) => ({ ...i, equipped: false })));
    recomputeLoadout(range);
    expect([muet(manie), alliesAPorteeDeVoix(null, manie, [manie, ami]).length]).toEqual([[true, true], 0]);
    expect(muet(range)).toEqual([false, false]);
  });
  it('la victime blessée se tait jusqu’à la fin de la rencontre, celle qui ne l’est pas parle', () => {
    for (const [blessures, attendu] of [[3, true], [0, false]] as const) {
      const h = porteur('h', 'groupe', 0, 'silence');
      const banc = combat(h, porteur('e', 'ennemis', 1));
      const arme = lu(banc, 'h').weapons.find((w) => w.uid === 'silence')!;
      fireTriggers(banc.getState, lu(banc, 'h'), 'onHit', { victim: lu(banc, 'e'), weapon: arme, woundsDealt: blessures, set: banc.setState } as never);
      expect(muet(lu(banc, 'e'))[0]).toBe(attendu);
    }
  });
  it('la mèche prise de force suspend le Talent Chanceux de qui la porte, au fourreau compris', () => {
    const talents = [{ talentId: 'chanceux', times: 1 }] as Combatant['talents'];
    const lame = (qualites: string[]) => {
      const c = porteur('h', 'groupe', 0, 'silence', { talents });
      poserLInventaire(c, [{ ...c.items![0], qualities: [...c.items![0].qualities, ...qualites.map((id) => ({ id }))], equipped: false }]);
      c.loadouts = [{ id: 'main' }, { id: 'autre', main: 'silence' }] as Combatant['loadouts'];
      recomputeLoadout(c);
      return effectiveTalents(c, cat).some((x) => x.talentId === 'chanceux');
    };
    expect([lame([]), lame(['meche-prise-de-force'])]).toEqual([true, false]);
  });
});

describe('Vision de Vie (ZI 49 l.46-54)', () => {
  it('ignore la Peur qu’inspire un mort-vivant, pas celle d’une autre créature', () => {
    const h = porteur('h', 'groupe', 0, 'vision-de-vie');
    const source = (groupe: string) => ({ genre: 'combattant' as const, c: porteur('e', 'ennemis', 1, undefined, { groups: [groupe] }) });
    expect([psychImmuneToFrom(h, source('mort-vivant'), 'peur', cat), psychImmuneToFrom(h, source('humain'), 'peur', cat)]).toEqual([true, false]);
  });
});

describe('Cape du Loup (ZI 49 l.62-72)', () => {
  it.each([['loup', 2], ['loup-geant', 2], ['chimere', 2], ['griffon', 0]])('le porteur inspire à %s une Peur de %i', (creatureId, indice) => {
    const h = porteur('h', 'groupe', 0, 'cape-du-loup');
    const bete = porteur('e', 'ennemis', 1, undefined, { creatureId });
    expect(fearSourceFor(bete, { genre: 'combattant', c: h }, undefined, cat)?.indice ?? 0).toBe(indice);
  });
});

describe('Gants de l’Étrangleur (ZI 49 l.74-82) : la Taille au Test opposé de Force (LDB 85 l.378)', () => {
  const ganté = porteur('h', 'groupe', 0, 'gants-de-l-etrangleur', { size: 'grande' });
  const nu = porteur('n', 'groupe', 0, undefined, { size: 'grande' });
  const adverse = porteur('e', 'ennemis', 1);
  it('comptent une catégorie de plus', () => {
    expect([issuesSelonLaTaille(ganté, adverse, cat), issuesSelonLaTaille(nu, adverse, cat), issuesSelonLaTaille(nu, porteur('x', 'ennemis', 1, undefined, { size: 'grande' }), cat)])
      .toEqual([{ attaquant: 'autoWin', defenseur: 'needCrit' }, { attaquant: 'normal', defenseur: 'needCrit' }, undefined]);
  });
  it('l’issue l’emporte sur les dés', () => {
    const perdu = { winner: 'defenseur', attackerWins: false, netSL: -4, attacker: { success: false, isDouble: false }, defender: { success: true, isDouble: false } } as never;
    expect(trancherParLaTaille(perdu, issuesSelonLaTaille(ganté, adverse, cat)!)).toMatchObject({ winner: 'attaquant', attackerWins: true });
    expect(trancherParLaTaille(perdu, issuesSelonLaTaille(nu, adverse, cat)!)).toMatchObject({ winner: 'attaquant' });
    const critique = { winner: 'defenseur', attackerWins: false, netSL: -4, attacker: { success: false, isDouble: false }, defender: { success: true, isDouble: true } } as never;
    expect(trancherParLaTaille(critique, issuesSelonLaTaille(nu, adverse, cat)!)).toBe(critique);
  });
});

describe('Dernière Gorgée (ZI 49 l.86-98)', () => {
  it('chaque gorgée fait percevoir les esprits une minute, la suivante prolonge', () => {
    const h = porteur('h', 'groupe', 0, 'derniere-gorgee');
    const banc = ouvrirLeBanc({ etat: { party: [h], gameTime: 720 } });
    const boire = () => banc.actions.utiliserLObjet('derniere-gorgee');
    const fin = () => banc.getState().party[0].activeEffects!.filter((e) => e.effectId === 'parmi-les-esprits').map((e) => (e.duration.scale === 'clock' ? e.duration.until : null));
    boire();
    expect(fin()).toEqual([721]);
    banc.setState({ gameTime: 721 });
    boire();
    expect([fin(), banc.getState().party[0].items!.some((i) => i.uid === 'derniere-gorgee')]).toEqual([[722], true]);
  });
});

describe('Pierre Assoiffée (ZI 49 l.100-108)', () => {
  function saigner(jet: number): Banc {
    const h = porteur('h', 'groupe', 0, 'pierre-assoiffee');
    const banc = combat(h, porteur('e', 'ennemis', 9));
    poserBattleRng(deDeLaPartie(deFixe(jet)));
    applyOps(lu(banc, 'h'), [{ op: 'condition', id: { id: 'hemorragique' } }], { get: banc.getState, set: banc.setState, catalogue: cat } as never);
    fireTriggers(banc.getState, lu(banc, 'h'), 'onGainCondition', { condition: 'hemorragique', set: banc.setState } as never);
    draineEtapes(banc.getState, 200, () => jet);
    return banc;
  }
  const verrou = (c: Combatant) => raisonVerrouEtat(c.conditions.find((x) => x.id === 'hemorragique')!, c);
  it('la Résistance ratée retient l’Hémorragique, qu’un Test de Force libère', () => {
    const banc = saigner(96);
    expect(verrou(lu(banc, 'h'))).toMatchObject({ motif: 'etatVerrouille' });
    const [offert] = gestesDesEffets(lu(banc, 'h'));
    banc.actions.jouerLeGesteOffert('h', offert.id as never);
    poserBattleRng(deDeLaPartie(deFixe(1)));
    draineEtapes(banc.getState, 200, () => 1);
    expect([verrou(lu(banc, 'h')), gestesDesEffets(lu(banc, 'h'))]).toEqual([undefined, []]);
  });
  it('réussie, l’État se soigne comme un autre', () => expect(verrou(lu(saigner(1), 'h'))).toBeUndefined());
  it('le sang versé coûte une Blessure et protège à 9+ pendant 1d10 Rounds', () => {
    const h = porteur('h', 'groupe', 0, 'pierre-assoiffee');
    const banc = combat(h, porteur('e', 'ennemis', 9));
    poserBattleRng(deDeLaPartie(desEnSuite([7])));
    banc.actions.utiliserLObjet('pierre-assoiffee');
    draineEtapes(banc.getState, 200);
    const apres = lu(banc, 'h');
    const [protection] = apres.activeEffects!.filter((e) => e.source?.id === 'pierre-assoiffee');
    expect([apres.wounds.current, protection?.duration, apres.items!.length]).toEqual([19, { scale: 'rounds', left: 7 }, 1]);
  });
});
