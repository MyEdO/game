/**
 * Une zone de sort vit pareil en combat et hors combat : même durée, mêmes pris, mêmes effets, gardée au passage de l'un à l'autre et
 * par la sauvegarde. #6255
 * LDB 47 l.15 ; LDB 49 l.31 ; VDM 39 l.88-99, l.150 ; VDM 27 l.122-129 ; LRCC 23 l.279 ; ISS 12 l.10-28 ; VDM 45 l.106-119 ; Lustria 35 l.127-135
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { effectiveChar } from '../engine/characteristics';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { hasCondition, tickDurations } from '../engine/conditions';
import type { Flow, FlowTest } from '../engine/flowCore';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { advanceTurn, maybeRunEnemyTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { etatDeTourNeuf } from './combat/tour';
import { leverLeSort } from './combat/etapes';
import { menerLeCouple } from './combat/crochets';
import { frapperAuBout, menerAuBout } from './combat/approche';
import { voileDuLieu } from './meteoDuLieu';
import { distanceDeCombat, losClear } from './monde/lineOfSight';
import { poserLeGroupe } from './marcheDuGroupe';
import { heightAt, type Scene, type SceneEffectZone } from './monde/scene';
import { type SceneDeLaPartie } from './monde/sceneDeLaPartie';
import { placerLeCouple } from './monde/spawn';
import { discTiles, sceneApresLeCombat, sceneZonesToBattle, zonesALOuverture, zonesEnJeu, type BattleZone } from './monde/zones';
import { surLOccupant } from './monde/zones.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { perceivedTiles } from './visionState';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const AGILITE = { characteristic: 'agilite', difficulty: 'intermediaire' } as const satisfies FlowTest;
const BLESSE = surLOccupant({ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true });
const RATE_BLESSE = { kind: 'test', test: AGILITE, reussite: { kind: 'sequence', etapes: [] }, echec: BLESSE } as unknown as Flow;
const MALUS: GameOp = { op: 'charMod', characteristic: 'sociabilite', mod: -20 };
const PASSIF = [MALUS] as NonNullable<BattleZone['passive']>;

const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, plus: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(40), ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), ...plus });
const agile = (c: Combatant, agilite: number): Combatant => ({ ...c, characteristics: { ...c.characteristics, agilite } });
const zone = (plus: Partial<BattleZone>, tiles: BattleZone['tiles'] = discTiles({ x: 6, y: 5 }, 1)): BattleZone =>
  ({ label: 'Zone (fixture)', tiles, duration: { scale: 'permanent' }, casterId: 'mage', source: { kind: 'sort', id: 'foret-d-epines' }, ...plus });
const armer = (c: Combatant): void => { c.weapons = [armeDeTest('epee')]; };
const SCENE = (): Scene => ({ ...emptyScene('scene-test', 20, 11), metresPerTile: 1 });

function combat(zones: BattleZone[], ...tous: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const combatants = [pion('mage', 'groupe', 1), ...tous], order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: SCENE(), party: combatants.filter((c) => c.camp === 'groupe'),
    battle: { ...etatDeTourNeuf(), combatants, order, baseOrder: order, turn: order.length - 1, round: 1, log: [], over: null, zones: structuredClone(zones) },
  });
  return banc;
}
/** Le groupe en exploration, le mage à sa tête, en x = `x`. */
function promenade(x: number, plus: { scene?: Partial<SceneDeLaPartie>; party?: Combatant[] } = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  banc.setState({ mode: 'exploration', scene: { ...SCENE(), ...plus.scene }, party: plus.party ?? [pion('mage', 'groupe', x), pion('h', 'groupe', x)], partyPos: { x, y: 5 }, battle: null, journal: [] });
  return banc;
}
const qui = (banc: Banc, id: string): Combatant => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;
const pv = (banc: Banc, id: string): number => qui(banc, id).wounds.current;
const sociabilite = (banc: Banc, id: string): number => effectiveChar(qui(banc, id), 'sociabilite', banc.getState().catalogue);
const publier = (banc: Banc): void => banc.setState((s) => ({ battle: s.battle && { ...s.battle } }));
const deplacer = (banc: Banc, id: string, x: number): void => {
  placerLeCouple(banc.getState().battle, banc.getState().scene, qui(banc, id), { x, y: 5 }, banc.getState().catalogue);
  publier(banc);
};
const suivre = (banc: Banc, id: string, ...xs: number[]): void => {
  const chemin = xs.map((x) => ({ x, y: 5 }));
  menerLeCouple(banc.getState, banc.setState, qui(banc, id), chemin, chemin.slice(1));
};
const enJeu = (banc: Banc): BattleZone[] => zonesEnJeu(banc.getState());
const REUSSI = { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as CastResult;

const sortDeZone = (id: string, duration: object, op: object) => sortDeTest(id, {
  range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 2, anchor: 'caster' }, duration,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', ...op }] } },
} as unknown as Partial<SpellData>);
const SILENCE = sortDeZone('silence-de-fixture', { kind: 'rounds', value: 5 }, { passive: [MALUS] });
const HEURE = sortDeZone('heure-de-fixture', { kind: 'clock', value: 90, unite: 'minutes' }, { passive: [MALUS] });
poserLesSorts(SILENCE, HEURE);
const lancer = (banc: Banc, sort: { id: string }, sur = 'mage'): void => {
  const spell = banc.getState().catalogue['spells.json']!.find((x) => x.id === sort.id) as SpellData;
  applyCast(banc.getState, banc.setState, PASSE, qui(banc, 'mage'), [qui(banc, sur)], spell, REUSSI, false, undefined, {});
  draineCascade(banc.getState, 20);
};

const VENT = { op: 'feuDuDecor', geste: 'eteindre', portes: true } as const satisfies GameOp;
const SOUFFLE = sortDeTest('souffle-de-fixture', { range: { kind: 'self' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [VENT] } } } as unknown as Partial<SpellData>);
poserLesSorts(SOUFFLE);

describe('ceux qu’une zone a pris', () => {
  const horreur = zone({ id: 'horreur', onCross: RATE_BLESSE, franchit: 'entree', passiveDesPris: PASSIF });
  it.each([['raté', 99, [3, -20]], ['réussi', 2, [0, 0]]] as const)('%s : le passif ne pèse que sur qui a raté son Test, jusqu’à sa sortie', (_cas, de, [perte, malus]) => {
    const banc = combat([horreur], agile(pion('h', 'groupe', 3), 40), pion('dedans', 'groupe', 7));
    const nu = sociabilite(banc, 'h');
    suivre(banc, 'h', 3, 4, 5);
    draineCascade(banc.getState, 10, () => de);
    expect([40 - pv(banc, 'h'), sociabilite(banc, 'h') - nu, sociabilite(banc, 'dedans') - nu]).toEqual([perte, malus, 0]);
    expect(enJeu(banc)[0].pris ?? []).toEqual(malus ? ['h'] : []);
    deplacer(banc, 'h', 12);
    expect([sociabilite(banc, 'h') - nu, enJeu(banc)[0].pris ?? []]).toEqual([0, []]);
    deplacer(banc, 'h', 6);
    expect(sociabilite(banc, 'h') - nu).toBe(0);
  });
});

describe('`franchitAuDelaDe` : la moitié du Mouvement', () => {
  it.each([[[4, 5], 0], [[1, 2, 3, 4, 5, 6, 7], 3]] as const)('le chemin %j coûte %i', (xs, perte) => {
    const banc = combat([zone({ onCross: BLESSE, franchitAuDelaDe: 'moitieDuMouvement' })], pion('h', 'groupe', xs[0]));
    suivre(banc, 'h', ...xs);
    expect(40 - pv(banc, 'h')).toBe(perte);
  });
  it('hors de son tour, poussé, il ne presse pas le pas', () => {
    const banc = combat([zone({ onCross: BLESSE, franchitAuDelaDe: 'moitieDuMouvement' })], pion('h', 'groupe', 1));
    banc.setState((s) => ({ battle: { ...s.battle!, turn: 0 } }));
    suivre(banc, 'h', 1, 2, 3, 4, 5, 6, 7);
    expect(40 - pv(banc, 'h')).toBe(0);
  });
});

describe('une Charge arrêtée au bord d’une barrière', () => {
  const garde = zone({ id: 'garde', barriere: { test: AGILITE } });
  const charger = (agilite: number): Banc => {
    const banc = combat([garde], agile(pion('e', 'groupe', 3), agilite), pion('cible', 'ennemis', 9));
    armer(qui(banc, 'e'));
    banc.setState((s) => ({ battle: { ...s.battle!, turn: 1 } }));
    const e = qui(banc, 'e'), chemin = [3, 4, 5, 6, 7, 8].map((x) => ({ x, y: 5 }));
    const { glisses } = menerAuBout(banc.getState, banc.setState, e, chemin[5], chemin, 'charge');
    draineCascade(banc.getState, 10, () => 50);
    qui(banc, 'e').chargedThisTurn = true;
    frapperAuBout(banc.getState, banc.setState, qui(banc, 'e'), qui(banc, 'cible'), { attackerId: 'e', targetId: 'cible', location: null, result: null }, undefined, glisses);
    banc.reprendreLesEnAttente();
    return banc;
  };
  it('hors d’Allonge, elle ne frappe pas, l’Action est prise et le journal le dit ; passée, elle frappe', () => {
    const arrete = charger(1), passe = charger(95);
    const dit = (banc: Banc) => banc.getState().battle!.log.some(({ entree }) => entree.sorte === 'refus' && entree.raison.motif === 'meleeOutOfRange');
    expect([qui(arrete, 'e').pos, !!attaqueEnCours(arrete.getState()), arrete.getState().battle!.acted, dit(arrete)]).toEqual([{ x: 4, y: 5 }, false, true, true]);
    expect([qui(passe, 'e').pos, !!attaqueEnCours(passe.getState()), dit(passe)]).toEqual([{ x: 8, y: 5 }, true, false]);
  });
});

describe('l’IA devant une barrière à Test', () => {
  const garde = (ys: number[]) => zone({ id: 'garde', barriere: { test: AGILITE } }, ys.map((y) => ({ x: 10, y })));
  /** Le tour de l'IA qui mène `e`, parti de l'est de la barrière, vers sa cible à l'ouest : a-t-il éprouvé la barrière, et l'a-t-il passée ? */
  const tour = (agilite: number, ys: number[]): { eprouvee: boolean; passee: boolean } => {
    const banc = combat([garde(ys)], agile(pion('e', 'ennemis', 12), agilite));
    armer(qui(banc, 'e'));
    deplacer(banc, 'mage', 7);
    banc.setState((s) => ({ battle: { ...s.battle!, turn: 1 } }));
    maybeRunEnemyTurn(banc.getState, banc.setState);
    banc.jusquA((s) => s.battle?.order[s.battle.turn] !== 'e' || !!s.pendingCascade, 20);
    return { eprouvee: banc.getState().battle!.log.some(({ entree }) => entree.sorte === 'jet'), passee: qui(banc, 'e').pos!.x < 10 };
  };
  it('elle contourne la barrière quand le détour vaut mieux que le Test, et la passe quand rien ne la contourne', () => {
    expect(tour(1, [3, 4, 5, 6, 7])).toEqual({ eprouvee: false, passee: true });
    expect(tour(95, Array.from({ length: 11 }, (_, y) => y))).toEqual({ eprouvee: true, passee: true });
  });
});

describe('les zones de scène', () => {
  it('portent le sens de leur traversée et leur barrière à Test, comme une zone de sort', () => {
    const [z] = sceneZonesToBattle([{ id: 'seuil', label: 'Seuil', area: { kind: 'rect', x: 5, y: 4, w: 3, h: 3 }, onCross: [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }], franchit: 'sortie', barriere: { test: { ...AGILITE, stake: { authored: 'Franchir le seuil.' } }, reussite: [{ op: 'condition', id: { id: 'sonne' } }] } } as unknown as SceneEffectZone]);
    const banc = combat([z], agile(pion('h', 'groupe', 3), 40));
    suivre(banc, 'h', 3, 4, 5, 6);
    draineCascade(banc.getState, 10, () => 2);
    expect([qui(banc, 'h').pos, hasCondition(qui(banc, 'h'), 'sonne'), 40 - pv(banc, 'h')]).toEqual([{ x: 6, y: 5 }, true, 0]);
    suivre(banc, 'h', 6, 7, 8);
    expect(40 - pv(banc, 'h')).toBe(3);
  });
});

describe('les tirs dans un vent qui gêne l’adversaire du poseur', () => {
  const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: 3, qualities: [], range: 50 } as unknown as Weapon;
  const source = { kind: 'sort', id: SILENCE.id } as const;
  const adverse = { kind: 'relation', who: 'target', is: 'adversaire' } as const;
  const vents = [
    zone({ source, qui: adverse, passive: [{ op: 'testMod', amount: -10, attaque: 'distance' }] as never }),
    zone({ source, qui: { kind: 'not', of: adverse }, passive: [{ op: 'incomingAttackMod', mode: 'distance', amount: -10, vs: 'adverseDuDehors' }] as never }),
  ];
  const malus = (tireur: string, cible: string): number => {
    const banc = combat(vents, pion('allie', 'groupe', 6), pion('ailleurs', 'groupe', 15), pion('dedans', 'ennemis', 7), pion('dehors', 'ennemis', 14));
    publier(banc);
    return attackModifiers(qui(banc, tireur), qui(banc, cible), ARC, { kind: 'distance' }, banc.getState().catalogue).mods
      .filter((m) => m.ref?.id === SILENCE.id).reduce((n, m) => n + m.value, 0);
  };
  it('−10 une seule fois, d’où que tire l’adversaire ; rien aux alliés', () => {
    expect([malus('dedans', 'allie'), malus('dehors', 'allie'), malus('dedans', 'ailleurs'), malus('dehors', 'ailleurs')]).toEqual([-10, -10, -10, 0]);
    expect([malus('allie', 'dedans'), malus('mage', 'allie')]).toEqual([0, 0]);
  });
  it('un passif projeté sur la cible ne pèse qu’une fois', () => {
    const banc = combat([zone({ source, passive: [{ op: 'incomingAttackMod', mode: 'distance', amount: -10 }] as never })], pion('allie', 'groupe', 6), pion('dehors', 'ennemis', 14));
    publier(banc);
    const { mods } = attackModifiers(qui(banc, 'dehors'), qui(banc, 'allie'), ARC, { kind: 'distance' }, banc.getState().catalogue);
    expect(mods.filter((m) => m.ref?.id === SILENCE.id).map((m) => m.value)).toEqual([-10]);
  });
});

describe('au passage de l’exploration au combat et retour', () => {
  it('le sort lancé en exploration pose sa zone autour du groupe, l’affecte, et la rend à son échéance, dite au journal', () => {
    const banc = promenade(6);
    const nu = sociabilite(banc, 'h'), now = banc.getState().gameTime;
    lancer(banc, SILENCE);
    expect(enJeu(banc).map((z) => z.duration)).toEqual([{ scale: 'clock', until: now + 5 }]);
    expect([sociabilite(banc, 'h'), sociabilite(banc, 'mage')]).toEqual([nu - 20, nu - 20]);
    banc.setState({ partyPos: { x: 15, y: 5 } });
    expect(sociabilite(banc, 'h')).toBe(nu);
    banc.setState({ partyPos: { x: 6, y: 5 } });
    expect(sociabilite(banc, 'h')).toBe(nu - 20);
    banc.getState().avancerLHorloge(5);
    expect([enJeu(banc), sociabilite(banc, 'h')]).toEqual([[], nu]);
    expect(banc.getState().scene).not.toHaveProperty('zonesPosees');
    expect(JSON.stringify(banc.getState().journal)).toContain('"issue":"dissipee"');
  });
  it('le combat fini laisse sa zone en scène, sans l’id des zones que la scène pose déjà, et la sauvegarde la garde', () => {
    const banc = combat([zone({ duration: { scale: 'rounds', left: 7 }, passive: PASSIF }), zone({ id: 'seuil' })], pion('h', 'groupe', 6));
    const now = banc.getState().gameTime;
    banc.setState((s) => ({ scene: { ...s.scene!, effectZones: [{ id: 'seuil', label: 'Seuil', area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 } }] } }));
    banc.setState({ battle: null, mode: 'exploration', partyPos: { x: 6, y: 5 } });
    const gardees = [{ scale: 'clock', until: now + 7 }];
    expect(enJeu(banc).map((z) => z.duration)).toEqual(gardees);
    expect(sociabilite(banc, 'h')).toBe(effectiveChar(pion('nu', 'groupe', 1), 'sociabilite', banc.getState().catalogue) - 20);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(enJeu(banc).map((z) => z.duration)).toEqual(gardees);
  });
  it('l’inscription des pris passe du combat à l’exploration', () => {
    const banc = combat([zone({ id: 'horreur', onCross: RATE_BLESSE, passiveDesPris: PASSIF, pris: ['h'], duration: { scale: 'clock', until: 1e9 } })], pion('h', 'groupe', 6));
    const nu = effectiveChar(pion('nu', 'groupe', 1), 'sociabilite', banc.getState().catalogue);
    banc.setState({ battle: null, mode: 'exploration', partyPos: { x: 6, y: 5 } });
    expect([enJeu(banc)[0].pris, sociabilite(banc, 'h'), sociabilite(banc, 'mage')]).toEqual([['h'], nu - 20, nu]);
  });
});

describe('le groupe marche dans une zone posée', () => {
  const posee = (plus: Partial<BattleZone>) => ({ scene: { zonesPosees: [zone(plus)] } });
  it('chaque héros est pris à l’entrée, à chacun son Test, et l’effet de Round le prend tant qu’il y reste', () => {
    const banc = promenade(4, { ...posee({ id: 'horreur', onCross: RATE_BLESSE, franchit: 'entree', passiveDesPris: PASSIF }), party: ['mage', 'h'].map((id) => agile(pion(id, 'groupe', 4), 1)) });
    const nu = sociabilite(banc, 'h');
    banc.getState().deplacerLeGroupe({ x: 5, y: 5 });
    draineCascade(banc.getState, 20, () => 99);
    expect([banc.getState().partyPos, 40 - pv(banc, 'mage'), 40 - pv(banc, 'h')]).toEqual([{ x: 5, y: 5 }, 3, 3]);
    expect([[...enJeu(banc)[0].pris ?? []].sort(), sociabilite(banc, 'h') - nu]).toEqual([['h', 'mage'], -20]);
  });
  it('l’effet de Round le prend à chaque Round qui passe', () => {
    const banc = promenade(6, posee({ perRound: BLESSE }));
    banc.getState().avancerLeTemps(2);
    draineCascade(banc.getState, 20);
    expect([40 - pv(banc, 'mage'), 40 - pv(banc, 'h')]).toEqual([6, 6]);
  });
  it('une barrière l’arrête ; à Test, il reste au bord sur un échec', () => {
    const franche = promenade(4, posee({ id: 'mur', barriere: {} }));
    franche.getState().deplacerLeGroupe({ x: 5, y: 5 });
    expect(franche.getState().partyPos).toEqual({ x: 4, y: 5 });
    for (const [agilite, x] of [[1, 4], [99, 5]]) {
      const banc = promenade(4, { ...posee({ id: 'garde', barriere: { test: AGILITE } }), party: [agile(pion('mage', 'groupe', 4), agilite)] });
      banc.getState().deplacerLeGroupe({ x: 5, y: 5 });
      draineCascade(banc.getState, 20);
      expect(banc.getState().partyPos).toEqual({ x, y: 5 });
    }
  });
});

describe('l’altitude', () => {
  const HAUT: GameOp = { op: 'altitude', m: 8 };
  const elever = (banc: Banc, ops: GameOp[] = [HAUT]): void => {
    applyOps(qui(banc, 'h'), ops, { idNeuf: idsDeTest, auteurId: null, catalogue: banc.getState().catalogue, label: 'sort', defaultDurationRounds: 2, source: { kind: 'sort', id: SILENCE.id } as never });
    publier(banc);
  };
  it('met le porteur hors du corps à corps, l’éloigne du tireur, et le redescend à l’échéance', () => {
    const banc = combat([], pion('h', 'groupe', 6), pion('e', 'ennemis', 7));
    const d = () => distanceDeCombat(banc.getState().scene, qui(banc, 'e'), qui(banc, 'h'));
    const auSol = d();
    elever(banc);
    expect(qui(banc, 'h').pos).toEqual({ x: 6, y: 5, h: 8 });
    expect([auSol, d()]).toEqual([1, 8]);
    deplacer(banc, 'h', 5);
    expect(qui(banc, 'h').pos).toEqual({ x: 5, y: 5, h: 8 });
    for (let i = 0; i < 2; i++) tickDurations(qui(banc, 'h'), banc.getState().catalogue as never);
    qui(banc, 'h').activeEffects = [];
    publier(banc);
    expect(qui(banc, 'h').pos).toEqual({ x: 5, y: 5 });
  });
});

describe('la fin d’une altitude (VDM 27 l.65)', () => {
  const COLLET = sortDeTest('collet-de-fixture', {
    range: { kind: 'self' }, target: { kind: 'self' }, duration: { kind: 'rounds', value: 2 },
    effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
      { op: 'altitude', m: 8 }, { op: 'atExpiry', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'fall', hauteur: { metres: 8 } }] } } },
    ] } },
  } as unknown as Partial<SpellData>);
  poserLesSorts(COLLET);
  const fins: [string, (banc: Banc) => void][] = [
    ['à l’échéance', (banc) => {
      for (let i = 0; i < 2; i++) {
        banc.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
        advanceTurn(banc.getState, banc.setState);
        draineCascade(banc.getState, 40);
        if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
      }
    }],
    ['à la dissipation', (banc) => { leverLeSort(banc.getState, banc.setState, banc.getState().battle!.combatants, { spellId: COLLET.id, casterId: 'mage' }, true); draineCascade(banc.getState, 40); }],
  ];
  it.each(fins)('%s, le porteur redescend et tombe', (_cas, finir) => {
    const banc = combat([], pion('e', 'ennemis', 15));
    lancer(banc, COLLET);
    expect([qui(banc, 'mage').pos?.h, pv(banc, 'mage')]).toEqual([8, 40]);
    finir(banc);
    publier(banc);
    expect([qui(banc, 'mage').pos?.h ?? 0, pv(banc, 'mage') < 40]).toEqual([0, true]);
  });
});

describe('une brume qui laisse voir de près', () => {
  it('la vue la perce jusqu’à `vueMaxM`, pas au-delà', () => {
    const banc = combat([zone({ vueMaxM: 4 }, discTiles({ x: 8, y: 5 }, 3))], pion('h', 'groupe', 6));
    const s = banc.getState(), voit = (x: number) => losClear(s.scene!, { x: 6, y: 5 }, { x, y: 5 }, voileDuLieu(s, null), s.catalogue);
    expect([voit(8), voit(10), voit(12)]).toEqual([true, true, false]);
  });
});

describe('la lumière qui perce les ténèbres', () => {
  it('éclaire son rayon dans une zone de ténèbres, une autre lumière non', () => {
    const noir = zone({ lumiere: 'tenebres' }, discTiles({ x: 8, y: 5 }, 2));
    const vu = (light: object) => {
      const h = pion('h', 'groupe', 5, { activeEffects: [{ label: 'lueur', bonus: 0, duration: { scale: 'permanent' }, light }] } as unknown as Partial<Combatant>);
      const banc = combat([noir], h);
      return perceivedTiles(banc.getState(), qui(banc, 'h')).has('8,5,0');
    };
    expect([vu({ radiusM: 10 }), vu({ radiusM: 10, perceLesTenebres: true })]).toEqual([false, true]);
  });
});

describe('les flammes que l’on porte', () => {
  it('une flamme nue s’éteint, une lumière sans flamme reste', () => {
    const effet = (feu?: true) => ({ label: 'lueur', bonus: 0, duration: { scale: 'permanent' }, light: { radiusM: 5, ...(feu ? { feu } : {}) } });
    const banc = combat([], pion('h', 'groupe', 1, { activeEffects: [effet(true), effet()] } as unknown as Partial<Combatant>));
    lancer(banc, SOUFFLE, 'h');
    expect(qui(banc, 'h').activeEffects!.map((e) => !!e.light)).toEqual([false, true]);
  });
  it('la torche tenue s’éteint et se range, la lanterne reste en main (ISS 12 l.19 ; LDB 74 l.56)', () => {
    const tenir = (id: string): boolean => {
      const banc = promenade(6), h = structuredClone(qui(banc, 'h')), objet = { ...itemFromTrappingById(id, idsDeTest)!, uid: id, equipped: true };
      poserLInventaire(h, [objet]);
      recomputeLoadout(h, banc.getState().catalogue);
      banc.setState((s) => ({ party: s.party.map((x) => (x.id === 'h' ? h : x)) }));
      lancer(banc, SOUFFLE, 'h');
      return !!qui(banc, 'h').items!.find((i) => i.uid === id)!.equipped;
    };
    expect([tenir('torche'), tenir('chandelle-de-veille'), tenir('lanterne')]).toEqual([false, false, true]);
  });
});

describe('un Sort à plusieurs zones', () => {
  const DOUBLE = sortDeTest('double-de-fixture', {
    range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 2, anchor: 'caster' }, duration: { kind: 'clock', value: 90, unite: 'minutes' },
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', passive: [MALUS] }, { op: 'zone', shape: 'disc', passive: [{ op: 'charMod', characteristic: 'dexterite', mod: -10 }] }] } },
  } as unknown as Partial<SpellData>);
  poserLesSorts(DOUBLE);
  it('les pose toutes et les lève ensemble', () => {
    const banc = promenade(6), dexterite = () => effectiveChar(qui(banc, 'h'), 'dexterite', banc.getState().catalogue), nu = [sociabilite(banc, 'h'), dexterite()];
    lancer(banc, DOUBLE);
    expect([enJeu(banc).length, sociabilite(banc, 'h') - nu[0], dexterite() - nu[1]]).toEqual([2, -20, -10]);
    leverLeSort(banc.getState, banc.setState, banc.getState().party, { spellId: DOUBLE.id, casterId: 'mage' }, true);
    expect([enJeu(banc), sociabilite(banc, 'h'), dexterite()]).toEqual([[], ...nu]);
  });
});

describe('la scène quittée garde ses zones', () => {
  const depart = [{ id: 'depart', kind: 'heroStart', pos: { x: 6, y: 5 } }] as unknown as Scene['entities'];
  const TERTRE = sortDeZone('tertre-de-fixture', { kind: 'clock', value: 90, unite: 'minutes' }, { sol: { hauteurM: { metres: 5 } } });
  poserLesSorts(TERTRE);
  /** Le groupe a posé `sort` dans la première des deux scènes de sa campagne, puis l'a quittée. */
  const quitter = (sort: { id: string }): { banc: Banc; ici: string; aller: (id: string) => void } => {
    const banc = promenade(6), { party } = banc.getState(), scene = { ...banc.getState().scene!, entities: depart }, { id: ici } = scene;
    banc.getState().chargerLeProjet({ scenes: [scene as never, { ...SCENE(), id: 'ailleurs', entities: depart } as never], entryId: ici, projet: null });
    banc.setState({ party, partyPos: { x: 6, y: 5 } });
    const aller = (id: string): void => { banc.getState().quitterLaScene(id); draineCascade(banc.getState, 20); };
    lancer(banc, sort);
    aller('ailleurs');
    return { banc, ici, aller };
  };
  it('au retour, la zone, son passif et son sol sont là', () => {
    for (const sort of [HEURE, TERTRE]) {
      const { banc, ici, aller } = quitter(sort);
      expect([enJeu(banc), banc.getState().sceneInstances[ici]?.zonesPosees?.length]).toEqual([[], 1]);
      aller(ici);
      expect([enJeu(banc).length, heightAt(banc.getState().scene!, 6, 5)]).toEqual([1, sort === TERTRE ? 5 : 0]);
    }
  });
  it.each([
    ['échue', (banc: Banc) => banc.getState().avancerLHorloge(91)],
    ['son Sort levé', (banc: Banc) => void leverLeSort(banc.getState, banc.setState, banc.getState().party, { spellId: TERTRE.id, casterId: 'mage' }, true)],
  ])('%s au loin, elle n’y est plus, ni son sol', (_cas, finir) => {
    const { banc, ici, aller } = quitter(TERTRE);
    finir(banc);
    aller(ici);
    expect([enJeu(banc), heightAt(banc.getState().scene!, 6, 5), banc.getState().scene!.solsPoses]).toEqual([[], 0, undefined]);
    expect(banc.getState().scene).not.toHaveProperty('zonesPosees');
  });
});

describe('le groupe qui saute ou se téléporte', () => {
  const posee = (plus: Partial<BattleZone>) => ({ scene: { zonesPosees: [zone(plus)] } });
  it('est pris par la zone où il arrive, et une barrière l’arrête', () => {
    const pris = promenade(2, posee({ onCross: BLESSE }));
    expect(poserLeGroupe(pris.getState, pris.setState, { x: 6, y: 5 })).toBe(true);
    draineCascade(pris.getState, 20);
    expect([40 - pv(pris, 'mage'), 40 - pv(pris, 'h')]).toEqual([3, 3]);
    const barre = promenade(2, posee({ id: 'mur', barriere: {} }));
    expect([poserLeGroupe(barre.getState, barre.setState, { x: 6, y: 5 }), barre.getState().partyPos, barre.getState().refus?.raison.motif]).toEqual([false, { x: 2, y: 5 }, 'horsDePas']);
  });
});

describe('la zone que pose le document de la scène prend le groupe hors combat (LDB 48 l.745)', () => {
  const PIEGE = [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }];
  const ecrite = (plus: Record<string, unknown>) => ({ scene: { effectZones: [{ id: 'fosse', label: 'Fosse', area: { kind: 'rect', x: 5, y: 4, w: 3, h: 3 }, ...plus } as unknown as SceneEffectZone] } });
  it('à la marche, une fois par entrée, sans rien écrire à la scène', () => {
    const banc = promenade(4, ecrite({ onCross: PIEGE }));
    banc.getState().deplacerLeGroupe({ x: 5, y: 5 });
    draineCascade(banc.getState, 20);
    expect([banc.getState().partyPos, 40 - pv(banc, 'mage'), 40 - pv(banc, 'h')]).toEqual([{ x: 5, y: 5 }, 3, 3]);
    expect(banc.getState().scene).not.toHaveProperty('zonesPosees');
  });
  it('à chaque Round qui passe, et sa barrière l’arrête', () => {
    const banc = promenade(6, ecrite({ perRound: PIEGE }));
    banc.getState().avancerLeTemps(2);
    draineCascade(banc.getState, 20);
    expect([40 - pv(banc, 'mage'), 40 - pv(banc, 'h')]).toEqual([6, 6]);
    const barre = promenade(4, ecrite({ barriere: {} }));
    barre.getState().deplacerLeGroupe({ x: 5, y: 5 });
    expect(barre.getState().partyPos).toEqual({ x: 4, y: 5 });
  });
  it('posée au seul combat, elle n’est pas en exploration, et s’ouvre avec lui (EDO 32 l.89)', () => {
    const banc = promenade(6, ecrite({ perRound: PIEGE, auCombat: true }));
    banc.getState().avancerLeTemps(2);
    draineCascade(banc.getState, 20);
    expect([enJeu(banc), 40 - pv(banc, 'mage')]).toEqual([[], 0]);
    expect(zonesALOuverture(banc.getState().scene!).map((z) => z.id)).toEqual(['fosse']);
  });
  it('un combat ouvert puis fini ne la double pas', () => {
    const banc = promenade(6, ecrite({ onCross: PIEGE }));
    expect(enJeu(banc).map((z) => z.id)).toEqual(['fosse']);
    const { scene, gameTime } = banc.getState();
    const rendue = sceneApresLeCombat(scene!, { zones: enJeu(banc), combatants: [] }, gameTime);
    expect(zonesEnJeu({ scene: rendue }).map((z) => z.id)).toEqual(['fosse']);
  });
});

describe('une flamme que rien n’éteint (ISS 15 l.55 ; VDM 63 l.180)', () => {
  it('la lumière d’un Sort sans flamme nue survit au souffle, au sol comme au poing', () => {
    const banc = promenade(6, { scene: { zonesPosees: [zone({ lumiere: { centre: { x: 6, y: 5 }, radiusM: 5 } })] } });
    const h = structuredClone(qui(banc, 'h'));
    applyOps(h, [{ op: 'light', radiusM: 10 }], { idNeuf: idsDeTest, auteurId: 'mage', catalogue: banc.getState().catalogue, label: 'lueur', defaultDurationRounds: 5 });
    banc.setState((s) => ({ party: s.party.map((x) => (x.id === 'h' ? h : x)) }));
    lancer(banc, SOUFFLE);
    expect([qui(banc, 'h').activeEffects!.filter((e) => e.light).length, enJeu(banc).length]).toEqual([1, 1]);
  });
});
