/**
 * L'ATTÉNUATION QUE POSE UN SORT, jouée : coup, chute, Souffle, Projectile et op `wounds` lisent les mêmes effets actifs.
 * LDB 48 l.252-260, l.426-433 ; LDB 85 l.134, l.174, l.278 ; VDM 27 l.234-242 ; VDM 39 l.68-74, l.233-244 ; CRB 071 l.147-153
 */
import { describe, expect, it } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { porterUneTouche } from './combat/toucheSansJet';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { appliquerLaManoeuvreSurCible } from './effetsDeManoeuvre';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { souffleDuType } from '../engine/creatureAttacks';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import { cleDeDe } from '../engine/faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';
import { resolveMeleePassive } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

type Coeur = '4e' | '5e';
const PV = 60;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(PV), ...plus,
  characteristics: { 'force-mentale': 40, intelligence: 40, force: 30, endurance: 30, initiative: 40, ...plus.characteristics },
} as Partial<Combatant>);

/** Un mage au contact d'un ennemi, un troisième au loin, en combat. */
function ouvrir(coeur: Coeur = '4e', mage: Partial<Combatant> = {}, ennemi: Partial<Combatant> = {}, autres: Combatant[] = [pion('loin', 'ennemis', 29)]): Banc {
  const banc = ouvrirLeBanc({ catalogue: coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE), ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const tous = [pion('mage', 'groupe', 5, mage), pion('e', 'ennemis', 6, ennemi), ...autres];
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1 }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 }, party: tous.filter((c) => c.camp === 'groupe'),
    battle: { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null },
  });
  return banc;
}
const lu = (b: Banc, id = 'mage'): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
/** `mage` lance `id` sur `sur`, réussi à `dr` DR. */
function lancer(b: Banc, id: string, { sur = 'mage', par = 'mage', dr = 0, de }: { sur?: string; par?: string; dr?: number; de?: number } = {}): Banc {
  const auteur = lu(b, par);
  const spell = effectiveSpellOf({ spellId: id } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const res = spell.missile ? evaluateMissile(auteur, lu(b, sur), spell, jet(dr), undefined, 0, cat(b)) : jet(dr);
  applyCast(b.getState, b.setState, PASSE, auteur, [lu(b, sur)], spell, res, !!spell.missile);
  draineCascade(b.getState, 60, () => de);
  return b;
}
const arme = (plus: Partial<Weapon> = {}): Weapon => ({ label: 'Arme', type: 'melee', damage: { plusBF: false, flat: 6 }, qualities: [], ...plus } as Weapon);
const [EPEE, GOURDIN, HACHE] = [arme({ bladed: true }), arme({ typesDeDegats: ['contondant'] }), arme({ typesDeDegats: ['hache'] })];
/** L'ennemi touche `sur` à `dr` DR ; rend ses Blessures perdues, chaque dé de d10 posé à `de`. */
function coup(b: Banc, w: Weapon, { dr = 4, sur = 'mage', de }: { dr?: number; sur?: string; de?: number } = {}): number {
  const avant = lu(b, sur).wounds.current;
  const res = resolveMeleePassive(lu(b, 'e'), lu(b, sur), w, { roll: 94 - 10 * dr, target: 90, success: verdictFixe(true), sl: drFixe(dr), isDouble: false }, { catalogue: cat(b) });
  applyAttackResult(b.getState, b.setState, lu(b, 'e'), lu(b, sur), w, res, { suite: { passe: PASSE } });
  draineCascade(b.getState, 60, () => de);
  return avant - lu(b, sur).wounds.current;
}
/** Ce que les ops `ops` retirent à `mage`, sans auteur. */
function subir(b: Banc, ops: GameOp[], ctx: Partial<OpsCtx> = {}): number {
  const avant = lu(b).wounds.current;
  applyOps(lu(b), ops, { auteurId: null, idNeuf: idsDeTest, catalogue: cat(b), ...ctx });
  return avant - lu(b).wounds.current;
}
const chute = (b: Banc, metres = 4): number =>
  subir(b, [{ op: 'fall', hauteur: { metres } }], { des: new Map([[cleDeDe(0, 'degats'), 5]]), onTestImpose: () => {} });
const feu = (plus: Partial<Extract<GameOp, { op: 'wounds' }>> = {}): GameOp => ({ op: 'wounds', amount: 8, ignoreTB: true, ignoreAP: true, typeDeDegats: { id: 'feu' }, ...plus });

describe('Chute de feuilles (VDM 39 l.74)', () => {
  it('3 Dégâts de moins d’une arme contondante, aucun d’une épée', () => {
    expect([ouvrir(), lancer(ouvrir(), 'chute-de-feuilles')].map((b) => [coup(b, GOURDIN), coup(b, EPEE)])).toEqual([[7, 7], [4, 7]]);
  });
  it.each(['4e', '5e'] as const)('3 Dégâts de chute de moins, au cœur %s', (coeur) => {
    expect(chute(ouvrir(coeur)) - chute(lancer(ouvrir(coeur), 'chute-de-feuilles'))).toBe(3);
  });
  it('un gourdin du catalogue porte son Type jusqu’à la main', () => {
    const b = ouvrir();
    const e = lu(b, 'e');
    poserLInventaire(e, [{ ...itemFromTrappingById('massue', idsDeTest, undefined, undefined, cat(b))!, uid: 'massue', equipped: true }]);
    e.loadouts = [{ id: 'l', label: 'l', main: 'massue', secondaire: null }] as never;
    e.activeLoadoutId = 'l';
    recomputeLoadout(e, cat(b));
    expect(e.weapons.flatMap((w) => w.typesDeDegats ?? [])).toEqual(['contondant']);
  });
});

describe('Manteau miroitant (VDM 27 l.242)', () => {
  const vetu = (coeur: Coeur = '4e', ennemi: Partial<Combatant> = {}) => lancer(ouvrir(coeur, {}, ennemi), 'manteau-miroitant');
  it.each(['4e', '5e'] as const)('un coup n’inflige que son DR, en Blessures, au cœur %s', (coeur) => {
    expect(coup(vetu(coeur), EPEE, { dr: 4 })).toBe(4);
  });
  it('un coup magique passe entier, par l’arme comme par le Trait de l’assaillant', () => {
    expect([coup(vetu(), arme({ qualities: [{ id: 'magique' }] })), coup(vetu('4e', { traits: [{ id: 'magique' }] }), EPEE)]).toEqual([7, 7]);
  });
  it('le feu et la chute n’ôtent rien, un Sort blesse', () => {
    expect([subir(vetu(), [feu()]), chute(vetu())]).toEqual([0, 0]);
    const b = vetu();
    lancer(b, 'flechette', { par: 'e', sur: 'mage', dr: 2 });
    expect(lu(b).wounds.current).toBeLessThan(PV);
  });
});

describe('Transformation en arbre (VDM 39 l.243)', () => {
  it('la hache et le feu blessent, l’épée et la chute non', () => {
    const arbre = () => lancer(ouvrir(), 'transformation-en-arbre');
    expect(coup(arbre(), HACHE)).toBeGreaterThan(0);
    expect(subir(arbre(), [feu()])).toBe(8);
    expect([coup(arbre(), EPEE), chute(arbre())]).toEqual([0, 0]);
  });
});

describe('Immunité (Type) (LDB 85 l.174)', () => {
  const immunise = (arg: string) => ouvrir('4e', { traits: [{ id: 'immunite', arg }] });
  it('ignore les Dégâts de ce Type d’une op, pas ceux d’un autre', () => {
    expect([subir(immunise('feu'), [feu()]), subir(immunise('froid'), [feu()])]).toEqual([0, 8]);
  });
  it('ne pare pas la lame qui brûle', () => {
    expect(coup(immunise('feu'), arme({ typesDeDegats: ['feu'] }))).toBe(7);
  });
  it.each([['magique', 0], ['poison', 1]] as const)('un Projectile sur une Immunité (%s)', (arg, blesse) => {
    const b = immunise(arg);
    lancer(b, 'flechette', { par: 'e', sur: 'mage', dr: 2 });
    expect(Math.min(1, PV - lu(b).wounds.current)).toBe(blesse);
  });
});

describe('Éthéré (LDB 85 l.134, l.331)', () => {
  it('ne se blesse pas en tombant, ni ne tombe À Terre', () => {
    const b = ouvrir('4e', { traits: [{ id: 'ethere' }] });
    expect(chute(b)).toBe(0);
    expect(lu(b).conditions).toEqual([]);
  });
  it.each([['souffle', 6], ['langue-prehensile', 0]] as const)('subit « %s » si la manœuvre est magique', (id, perte) => {
    const b = ouvrir('4e', { traits: [{ id: 'ethere' }] });
    expect(subir(b, [{ op: 'wounds', amount: 6 }], { source: { kind: 'manoeuvre', id } })).toBe(perte);
  });
});

describe("L'Égide d'Aqshy (LDB 48 l.260 ; CRB 071 l.153)", () => {
  const vetu = (coeur: Coeur = '4e', mage: Partial<Combatant> = {}) => lancer(ouvrir(coeur, mage), 'l-egide-d-aqshy');
  const perte = (b: Banc, joue: () => void): number => { const avant = lu(b).wounds.current; joue(); return avant - lu(b).wounds.current; };
  const deFeu = (b: Banc, de: number) => perte(b, () => lancer(b, 'flechette', { par: 'e', dr: 4, de }));
  it.each([['4e', 9], ['5e', 7]] as const)('un Projectile de feu se sauve dès le seuil, au cœur %s (%i+)', (coeur, seuil) => {
    const feuMagique = (de: number) => { const b = vetu(coeur); return perte(b, () => lancer(b, 'cuisson-instantanee', { par: 'e', dr: 4, de })); };
    expect([feuMagique(seuil), Math.sign(feuMagique(seuil - 1))]).toEqual([0, 1]);
  });
  it('le feu du monde ne l’entame pas, un Sort d’un autre Domaine et l’épée la blessent', () => {
    expect(subir(vetu(), [feu()])).toBe(0);
    expect(coup(vetu(), EPEE, { de: 10 })).toBe(7);
    expect(deFeu(vetu(), 10)).toBeGreaterThan(0);
  });
  const souffle = (b: Banc, de: number) => perte(b, () => {
    appliquerLaManoeuvreSurCible(b.getState, b.setState, { def: souffleDuType(entreeDe('maneuvers', 'souffle', cat(b))!, 'feu', undefined, cat(b)), attackerId: 'e', targetId: 'mage', indice: 8 });
    draineCascade(b.getState, 60, () => de);
  });
  it('le Souffle (Feu) : ignoré au Livre de base, sauvé au CRB', () => {
    expect([souffle(vetu(), 1), souffle(vetu('5e'), 7), Math.sign(souffle(vetu('5e'), 6))]).toEqual([0, 0, 1]);
  });
  it('avec une Protection (8+) à lui, un seul dé, au meilleur seuil', () => {
    const b = vetu('4e', { traits: [{ id: 'protection', value: 8 }] });
    expect(perte(b, () => lancer(b, 'cuisson-instantanee', { par: 'e', dr: 4, de: 8 }))).toBe(0);
  });
});

describe("Écaille d'acier (LDB 48 l.432)", () => {
  const seuil = (b: Banc) => lu(b).traits?.find((t) => t.id === 'protection')?.value;
  it('la Protection gagne 1 à chaque coup ignoré, jusqu’à 3+', () => {
    const b = lancer(ouvrir(), 'ecaille-d-acier');
    const seuils = [seuil(b)];
    for (const de of [8, 9, 10, 10, 10, 10, 10, 10]) { coup(b, EPEE, { de }); seuils.push(seuil(b)); }
    expect(seuils).toEqual([9, 9, 8, 7, 6, 5, 4, 3, 3]);
  });
});

describe('Capuche vengeresse (VDM 69 l.50)', () => {
  // Bonus de Force Mentale 4 ; au Calme 40, le dé 12 donne 3 DR, le dé 99 un échec.
  const vetu = (autres?: Combatant[], ennemi: Partial<Combatant> = {}) => lancer(ouvrir('4e', {}, ennemi, autres), 'capuche-vengeresse');
  /** Joue le coup `w` au Test `de` ; rend les Blessures perdues de chacun, et les Tests de Calme joués. */
  const jouer = (b: Banc, w: Weapon, de: number, dr = 4) => {
    const res = resolveMeleePassive(lu(b, 'e'), lu(b), { ...w, type: 'melee' }, { roll: 45, target: 90, success: verdictFixe(true), sl: drFixe(dr), isDouble: false }, { catalogue: cat(b) });
    applyAttackResult(b.getState, b.setState, lu(b, 'e'), lu(b), w, res, { suite: { passe: PASSE } });
    let tests = 0;
    draineCascade(b.getState, 60, (e) => { if (e.kind === 'cibleDuRenvoi') return 2; if (e.kind !== 'amortiDuCoup') return undefined; tests += 1; return de; });
    return { tests, perdues: Object.fromEntries(b.getState().battle!.combatants.map((c) => [c.id, PV - c.wounds.current])) };
  };
  it('réussi : Bonus de Force Mentale + DR de moins ; raté : rien ; magique : aucun Test', () => {
    const lourde = arme({ damage: { plusBF: false, flat: 16 } } as Partial<Weapon>);
    expect([jouer(vetu(), lourde, 12), jouer(vetu(), lourde, 99), jouer(vetu(), { ...lourde, qualities: [{ id: 'magique' }] } as Weapon, 12)]).toEqual([
      { tests: 1, perdues: { mage: 10, e: 0, loin: 0 } }, { tests: 1, perdues: { mage: 17, e: 0, loin: 0 } }, { tests: 0, perdues: { mage: 17, e: 0, loin: 0 } },
    ]);
  });
  it('un corps à corps à 0 Dégât est renvoyé sur l’assaillant, à ses Dégâts', () => {
    expect(jouer(vetu(), arme({ damage: { plusBF: false, flat: 2 } } as Partial<Weapon>), 12)).toEqual({ tests: 1, perdues: { mage: 0, e: 3, loin: 0 } });
  });
  it('renvoyé sur un porteur de la même Capuche, il ne se renvoie plus', () => {
    const b = vetu();
    lancer(b, 'capuche-vengeresse', { par: 'e', sur: 'e' });
    expect(jouer(b, arme({ damage: { plusBF: false, flat: 2 } } as Partial<Weapon>), 12)).toEqual({ tests: 1, perdues: { mage: 0, e: 3, loin: 0 } });
  });
  it('le coup renvoyé qui abattrait un héros lui ouvre sa sauvegarde du Destin (VDM 69 l.50)', () => {
    const b = vetu([pion('voisin', 'groupe', 7, { fate: 1, wounds: { ...blessuresDeBase(PV), current: 1 }, species: 'humains-reiklander' }), pion('loin', 'ennemis', 20)], { pos: { x: 25, y: 5 } });
    jouer(b, arme({ type: 'distance', damage: { plusBF: false, flat: 2 } } as Partial<Weapon>), 12);
    expect(lu(b, 'voisin').wounds.current).toBe(0);
  });
  it('une touche sans jet propre s’amortit au même Test', () => {
    const b = vetu(), log: never[] = [];
    porterUneTouche(b.getState, b.setState, lu(b), { blessures: 17, lieu: 'corps', auteur: 'e', mitigation: null }, { arme: arme({ damage: { plusBF: false, flat: 16 } } as Partial<Weapon>), degats: 20, jet: { roll: 45, success: verdictFixe(true) } as never }, log);
    let tests = 0;
    draineCascade(b.getState, 60, (e) => { if (e.kind !== 'amortiDuCoup') return undefined; tests += 1; return 12; });
    expect([tests, PV - lu(b).wounds.current]).toEqual([1, 10]);
  });
  it('un tir part sur un corps à 2 m ou moins ; personne, il est perdu', () => {
    const tir = arme({ type: 'distance', damage: { plusBF: false, flat: 2 } } as Partial<Weapon>);
    const loin = { pos: { x: 25, y: 5 } };
    expect(jouer(vetu([pion('voisin', 'ennemis', 7), pion('loin', 'ennemis', 8)], loin), tir, 12)).toEqual({ tests: 1, perdues: { mage: 0, e: 0, voisin: 3, loin: 0 } });
    expect(jouer(vetu([pion('voisin', 'ennemis', 7), pion('loin', 'ennemis', 4)], loin), tir, 12), 'le dé désigne le corps').toEqual({ tests: 1, perdues: { mage: 0, e: 0, voisin: 3, loin: 0 } });
    expect(jouer(vetu([pion('loin', 'ennemis', 8)], loin), tir, 12)).toEqual({ tests: 1, perdues: { mage: 0, e: 0, loin: 0 } });
  });
});
