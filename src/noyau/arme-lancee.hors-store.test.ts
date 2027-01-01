import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { firedAttackBlock } from './combat/environnement';
import { spawnEnemy } from './monde/spawn';
import { bus, EVT } from './bus';
import { draineCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { demiDistance, scatter } from '../engine/scatter';
import { resolveRanged } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { deMin, desDe } from '../engine/dice.testkit';
import { findTrappingById, findSpellById, type SpellData } from '../data';
import type { CastResult } from '../engine/magic';
import { effectiveRange, effectiveWeaponDamage } from '../engine/weaponDamage';
import { t as tr } from '../i18n';
import { seedBattleRng } from './battleRng';
import { dansLaZoneJouable, isWalkable, type Scene } from './monde/scene';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { loadoutSetActive } from '../engine/items/lots';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { garanti } from '../lib/garanti';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { FIN, MANQUE_DE_TEST, estUneFinDEffet } from '../engine/journal.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); seedBattleRng(20261116); });

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARMURE = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

const heros = (trappingId: string): Combatant => {
  const h = blessuresSurLeProfil({
    id: 'h1', name: 'Lanceur', camp: 'groupe', characteristics: CHARS, wounds: blessuresDeBase(15), advantage: elanFixe(0), conditions: [],
    movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 2, y: 7 }, size: 'moyenne', weapons: [], items: [itemFromTrappingById(trappingId, idsDeTest)!], fate: 0, armour: ARMURE,
  }) as unknown as Combatant;
  recomputeLoadout(h);
  return h;
};

const cible = (): Combatant => (blessuresSurLeProfil({
  id: 'e1', name: 'Cible', camp: 'ennemis', characteristics: CHARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [],
  movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 8, y: 7 }, size: 'moyenne', weapons: [], items: [], armour: ARMURE,
}) as unknown as Combatant);

function poserLaBataille(cs: Combatant[], zoneJouable?: Scene['zoneJouable']): void {
  const battle = {
    combatants: cs, order: cs.map((c) => c.id), baseOrder: cs.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: { ...emptyScene('scene-test'), metresPerTile: 1, ...(zoneJouable ? { zoneJouable } : {}) }, gameTime: 12 * 60, pendingCascade: null, pendingFateSave: null });
}

describe('arme lancée (LDB 14 l.140 ; #4330)', () => {
  it('un héros qui tient un javelot peut le lancer : aucune munition requise', () => {
    const h = heros('javelot');
    expect(h.weapons.map((w) => w.trappingId)).toContain('javelot');
    poserLaBataille([h, cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    expect(firedAttackBlock(banc.getState, a, e)).toBeNull();
  });
});

const RATE: AttackResult = { hit: false, attackerRoll: 88, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST };

/** Les objets au sol : la case de leur décor et leur lot (`deposerAuSol`). */
const auSol = (): { pos: { x: number; y: number }; lot: ItemInstance[] }[] => {
  const s = banc.getState();
  return Object.entries(s.objetsAuSol).map(([id, lot]) => ({ pos: { ...s.scene!.entities.find((e) => e.id === id)!.pos! }, lot }));
};

/** `a` lance `arme` sur `e` : touche au dé 01 (`resolveRanged`), ou raté, les dés de la séquence posés par `poser` ; rend le
 *  point d'arrivée de la Dispersion. */
function lancer(a: Combatant, e: Combatant, arme: Weapon, touche: boolean, poser: PoseDe = () => 4): { x: number; y: number } | undefined {
  let arrivee: { x: number; y: number } | undefined;
  const off = bus.on(EVT.ANIM_FLOAT, (d) => { if (d.text === tr('cf.dispersionFlottante')) arrivee = d.pos; });
  try {
    const res = touche ? resolveRanged(findTrappingById, a, e, arme, desDe(deMin), 6, undefined, [], undefined, 1, undefined, undefined, { deFace: false }) : RATE;
    if (touche) expect(res.hit).toBe(true);
    applyAttackResult(banc.getState, banc.setState, a, e, arme, res, { suite: { passe: PASSE } });
    draineCascade(banc.getState, 20, poser);
  } finally { off(); }
  return arrivee;
}

const tenue = (c: Combatant, trappingId: string): Weapon => c.weapons.find((w) => w.trappingId === trappingId)!;

describe("l'arme lancée quitte la main et tombe au sol (#4330)", () => {
  it('javelot qui touche : main vide, le même javelot au sol sur la case de la cible', () => {
    poserLaBataille([heros('javelot'), cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const uid = a.items![0].uid;
    lancer(a, e, tenue(a, 'javelot'), true);
    expect(a.items ?? []).toEqual([]);
    expect(a.weapons.some((w) => w.trappingId === 'javelot')).toBe(false);
    expect(auSol()).toEqual([{ pos: { x: 8, y: 7 }, lot: [expect.objectContaining({ uid, trappingId: 'javelot', equipped: false })] }]);
  });

  it('javelot raté : il tombe au point d’arrivée de la Dispersion', () => {
    poserLaBataille([heros('javelot'), cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const arrivee = lancer(a, e, tenue(a, 'javelot'), false);
    expect(arrivee).toBeDefined();
    expect(auSol()).toEqual([{ pos: { x: arrivee!.x, y: arrivee!.y }, lot: [expect.objectContaining({ trappingId: 'javelot' })] }]);
  });

  it('javelot raté : ses dés de Dispersion, direction puis 2d10 m bornés à la demi-distance, tombent à la porte', () => {
    poserLaBataille([heros('javelot'), cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const [depuis, vers] = [{ ...a.pos! }, { ...e.pos! }];
    const poser: PoseDe = (etape) => (etape.kind !== 'dispersionDe' ? undefined : etape.meta?.dispersion?.direction === undefined ? 5 : 18);
    applyAttackResult(banc.getState, banc.setState, a, e, tenue(a, 'javelot'), RATE, { suite: { passe: PASSE } });
    const etapes = draineEtapes(banc.getState, 20, poser);
    expect(etapes.map((x) => [x.kind, x.worldOwner]), 'deux dés de monde').toEqual([['dispersionDe', true], ['dispersionDe', true]]);
    const s = banc.getState();
    // 18 m bornés à la demi-distance (LDB 14 l.149).
    expect(auSol()[0].pos).toEqual(scatter(depuis, vers, 5, demiDistance(depuis, vers, 1), 1, s.scene?.dimensions, s.catalogue));
  });

  it('javelot raté qui retombe hors de la zone jouable : il y tombe, sur une case où nul ne va le ramasser (#4392)', () => {
    const rangee = { x: 2, y: 7, w: 7, h: 1 };
    const dehors = [1, 2, 3, 4, 5, 6, 7, 8].map((direction) => {
      poserLaBataille([heros('javelot'), cible()], rangee);
      banc.setState({ objetsAuSol: {} });
      const [a, e] = banc.getState().battle!.combatants;
      const arrivee = lancer(a, e, tenue(a, 'javelot'), false, (etape) => (etape.meta?.dispersion?.direction === undefined ? direction : 4))!;
      return { arrivee, sol: auSol()[0].pos };
    }).filter(({ arrivee }) => !dansLaZoneJouable(banc.getState().scene!, arrivee.x, arrivee.y));
    expect(dehors.length, 'au moins une Dispersion retombe hors de la zone').toBeGreaterThan(0);
    expect(dehors.every(({ arrivee, sol }) => sol.x === arrivee.x && sol.y === arrivee.y && !isWalkable(banc.getState().scene!, sol.x, sol.y))).toBe(true);
  });

  it.each(['bombe', 'bombe-fumigene', 'bombe-fumigene-dslf'])('%s : quitte la main, détruite, rien au sol', (id) => {
    poserLaBataille([heros(id), cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    lancer(a, e, tenue(a, id), false);
    expect(a.items ?? []).toEqual([]);
    expect(auSol()).toEqual([]);
  });

  it('la bombe fumigène de Deft Steps emplit 5 m d’une fumée qui étouffe, deux fois plus longue sous un toit (DSLF 030 l.68-70)', () => {
    const nuage = (ambiance: 'exterieur' | 'interieur') => {
      poserLaBataille([heros('bombe-fumigene-dslf'), cible()]);
      banc.setState({ scene: { ...banc.getState().scene!, ambiance } });
      const [a, e] = banc.getState().battle!.combatants;
      lancer(a, e, tenue(a, 'bombe-fumigene-dslf'), true, () => 7);
      return garanti(banc.getState().battle!.zones?.[0], 'nuage', 'zone');
    };
    const [dehors, dedans] = [nuage('exterieur'), nuage('interieur')];
    expect(dehors).toMatchObject({ blocksLoS: true, vueMaxM: 1, vapeur: true });
    expect([dehors, dedans].map((z) => z.duration)).toEqual([7, 14].map((left) => ({ scale: 'rounds', left })));
  });

  it('le couteau porté du tueur à gages garde son identité au sol et disparaît de sa panoplie', () => {
    const tueur = spawnEnemy({ ref: 'tueur-a-gages' }, 'tg', { x: 2, y: 7 }, sourceDeLaGraine);
    const id = 'couteau-de-lancer';
    const objet = garanti(tueur.items?.find((i) => i.trappingId === id), id, 'objet de fiche');
    const panoplie = garanti(tueur.loadouts?.find((set) => set.main === objet.uid), objet.uid, 'panoplie de lancer');
    loadoutSetActive(tueur, panoplie.id);
    recomputeLoadout(tueur);

    poserLaBataille([tueur, cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const couteau = tenue(a, id);
    expect(couteau.uid).toBe(objet.uid);
    lancer(a, e, couteau, true);
    expect(auSol()).toEqual([{
      pos: { x: 8, y: 7 },
      lot: [expect.objectContaining({ uid: objet.uid, trappingId: id, equipped: false })],
    }]);
    expect(a.items?.some((i) => i.uid === objet.uid)).toBe(false);
    recomputeLoadout(a);
    expect(a.weapons.some((w) => w.trappingId === id)).toBe(false);
  });

  it("un Trait de couteau sans objet de fiche se matérialise au sol et ne revient pas en main", () => {
    const base = entreeDe('creatures', 'tueur-a-gages', catalogueDuProcessus())!;
    const presetCreature = { ...base, trappings: base.trappings.filter((r) => !('id' in r && r.id === 'couteau-de-lancer')) };
    const tueur = spawnEnemy({ presetCreature, presetId: 'tueur-a-gages' }, 'tg', { x: 2, y: 7 }, sourceDeLaGraine);
    poserLaBataille([tueur, cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const couteau = tenue(a, 'couteau-de-lancer');
    expect(couteau.uid).toMatch(/^trait-/);
    lancer(a, e, couteau, true);
    const [depot] = auSol();
    expect(depot.pos).toEqual({ x: 8, y: 7 });
    expect(depot.lot).toEqual([expect.objectContaining({ trappingId: 'couteau-de-lancer', kind: 'distance' })]);
    expect(depot.lot[0].uid).not.toMatch(/^trait-/);
    recomputeLoadout(a);
    expect(a.weapons.some((w) => w.trappingId === 'couteau-de-lancer')).toBe(false);
  });

  it('le Lasso (Entraves, LDB 14 l.140 « Lancer ») ne se disperse pas et reste en main', () => {
    poserLaBataille([heros('lasso'), cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const arrivee = lancer(a, e, tenue(a, 'lasso'), false);
    expect(arrivee).toBeUndefined();
    expect(a.weapons.some((w) => w.trappingId === 'lasso')).toBe(true);
    expect(auSol()).toEqual([]);
  });
});

/** Flamme fantomatique, lancée par `mage` (BF 3, BFM 4, FM 45) : la couture de l'incantation réussie. LRCC 23 l.59-69 */
const FLAMME = 'flamme-verdatre';
const mage = (): Combatant => {
  const h = heros('javelot');
  poserLInventaire(h, []);
  h.characteristics = { ...CHARS, force: 35, 'force-mentale': 45 };
  recomputeLoadout(h);
  return h;
};
const incantee: CastResult = { cast: true, roll: 10, target: 60, sl: drFixe(5), isCritical: false, isFumble: false };
function incanterLaFlamme(a: Combatant, e: Combatant): Weapon {
  applyCast(banc.getState, banc.setState, PASSE, a, [e], findSpellById(FLAMME)!, incantee, false);
  return banc.getState().battle!.combatants.find((c) => c.id === a.id)!.weapons[0];
}

/** Un Sort de fixture qui conjure une arme de jet. LRCC 23 l.69 */
const ARME_CONJUREE = sortDeTest('arme-conjuree-6926', {
  label: 'Arme conjurée (fixture)', range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' }, target: { kind: 'count', n: 1 },
  duration: { kind: 'clock', value: 1, unite: 'hours' },
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantWeapon', label: 'Arme conjurée (fixture)', damage: { bonusOf: 'force-mentale' }, plusBF: true, subType: { id: 'lancer' }, range: { charOf: 'force-mentale' } }] } }] },
});
poserLesSorts(ARME_CONJUREE);

describe('l’arme conjurée lancée met fin à son Sort sur chaque porteur, chaque fin attribuée à son porteur (LRCC 23 l.69 ; #6926)', () => {
  it('C4c : le lanceur et l’allié qui porte le même Sort disent chacun sa fin', () => {
    const allie = { ...cible(), id: 'b1', camp: 'groupe', pos: { x: 2, y: 9 } } as Combatant;
    poserLaBataille([mage(), cible(), allie]);
    const [a, e, b] = banc.getState().battle!.combatants;
    applyCast(banc.getState, banc.setState, PASSE, a, [e], ARME_CONJUREE as SpellData, incantee, false);
    const arme = banc.getState().battle!.combatants.find((c) => c.id === a.id)!.weapons[0];
    const SRC = { kind: 'sort', id: ARME_CONJUREE.id } as const;
    b.activeEffects = [{ label: ARME_CONJUREE.label, source: SRC, bonus: 0, duration: { scale: 'rounds', left: 3 }, spell: { spellId: ARME_CONJUREE.id, ni: 0, casterId: a.id, label: ARME_CONJUREE.label } }];
    const l0 = banc.getState().battle!.log.length;
    lancer(a, e, arme, true);
    const fins = banc.getState().battle!.log.slice(l0).filter((x) => estUneFinDEffet(x.entree));
    expect(fins.map((x) => [x.actorId, x.entree])).toEqual([['h1', FIN(a, ARME_CONJUREE.label, { ...SRC, lancer: { parId: a.id, dr: 5 } })], ['b1', FIN(b, ARME_CONJUREE.label, SRC)]]);
  });
});

describe('Flamme fantomatique : une arme de jet conjurée (LRCC 23 l.59-69)', () => {
  it('le lanceur tient une arme à distance du Groupe Lancer, Dégâts BF+BFM, Portée FM mètres, et éclaire comme une torche', () => {
    poserLaBataille([mage(), cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const flamme = incanterLaFlamme(a, e);
    expect({ type: flamme.type, groupe: flamme.subType, conjuree: a.items?.find((i) => i.uid === flamme.uid)?.conjured }).toEqual({ type: 'distance', groupe: 'lancer', conjuree: true });
    expect(effectiveWeaponDamage(flamme, { bf: 3, passif: 0 })).toBe(7);
    expect(effectiveRange(flamme.range, 3)).toBe(45);
    expect(a.activeEffects?.find((x) => x.light)?.light?.radiusM).toBe(10);
  });

  it('lancée sur une cible : le Sort prend fin (arme et lumière), rien ne tombe au sol', () => {
    poserLaBataille([mage(), cible()]);
    const [a, e] = banc.getState().battle!.combatants;
    const flamme = incanterLaFlamme(a, e);
    lancer(a, e, flamme, true);
    expect(a.activeEffects?.filter((x) => x.spell?.spellId === FLAMME) ?? []).toEqual([]);
    expect(a.items ?? []).toEqual([]);
    expect(a.weapons.some((w) => w.uid === flamme.uid)).toBe(false);
    expect(auSol()).toEqual([]);
  });
});
