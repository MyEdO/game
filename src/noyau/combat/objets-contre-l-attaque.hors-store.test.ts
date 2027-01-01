/**
 * L'objet porté qui retranche un dé des Blessures d'une attaque, une fois par période, et celui qui fait échouer sur son
 * porteur un Sort hostile. ADE II 21 l.477, l.479
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import type { SpellData } from '../../data';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { AttackResult } from '../../engine/modeDeCombat';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { hasCondition } from '../../engine/conditions';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { TOUCHE_DE_TEST } from '../../engine/journal.testkit';
import { evaluateMissile } from '../../engine/testDeMagie';
import { type CastResult } from '../../engine/magic';
import { drFixe } from '../../engine/tests.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { applyAttackResult } from './toucheDuCoup';
import { applyCast } from './resolutionDuSort';
import type { BattleState } from '../etatDeBataille';
import { sortDeTest } from '../sortDeTest.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { poserLInventaire } from '../../engine/items/pose';
import { emptyScene } from '../monde/sceneNeuve';
import { naitreLaTouche } from '../../engine/modeDeCombat';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const objet = (id: string, champs: Pick<Objet, 'passive' | 'recharge' | 'specsSource'>): Objet => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, ...champs,
});
const effects: SpellData['effects'] = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } };
const PROJECTILE = sortDeTest('trait-hostile', { missile: true, damage: 8 }) as SpellData;
const HOSTILE = sortDeTest('sort-hostile', { effects }) as SpellData;
const PRIERE = sortDeTest('priere-hostile', { effects, famille: 'beni' }) as SpellData;
const catalogue = catalogueAvec({
  'groups.json': [{ id: 'grenouilles-742', type: 'groups', label: 'Grenouilles' }],
  'trappings.json': [
    objet('opale', { passive: [{ op: 'mitigateIncoming', mode: 'blessures', dice: { n: 1, sides: 10 } }], recharge: { heures: 24 } }),
    objet('bague', { specsSource: 'creaturesVisees', passive: [{ op: 'mitigateIncoming', mode: 'diviser', par: 2, groupe: { id: '$arg' } }] }),
    objet('obsidienne', { passive: [{ op: 'echecDuSortHostile', chance: 30 }] }),
  ],
});
const INCANTATION: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };
const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] } as unknown as Weapon;
const touche = (woundsLost: number): AttackResult => (naitreLaTouche({
  attackerRoll: 30, netSL: 3, location: 'corps', damage: 6, woundsLost, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee'));

/** Un héros à 30 Blessures porteur de `trappingId`, face à un ennemi, en combat. */
function combat(trappingId: string): { banc: Banc; ennemi: Combatant; porteur: () => Combatant } {
  const h = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', fate: 0, pos: { x: 1, y: 0 }, wounds: { max: 30, current: 30 } as Combatant['wounds'] });
  poserLInventaire(h, [{ ...itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, catalogue)!, uid: trappingId, equipped: true }]);
  recomputeLoadout(h, catalogue);
  const ennemi = combattantDeTest({ id: 'e', label: 'Orque', camp: 'ennemis', fate: 0, pos: { x: 0, y: 0 } });
  const order = ['h', 'e'];
  const battle = {
    combatants: [h, ennemi], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  const banc = ouvrirLeBanc({ catalogue });
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [h], journal: [], pendingCascade: null });
  return { banc, ennemi, porteur: () => banc.getState().battle!.combatants[0] };
}
/** Le genre de l'étape en cours, jouée au dé `de`, ou `undefined` sans étape. */
const jouer = (banc: Banc, de: number): string | undefined => avanceEtapeCascade(banc.getState, () => de);

describe('l’objet qui retranche un dé des Blessures', () => {
  const frapper = ({ banc, ennemi, porteur }: ReturnType<typeof combat>, blessures: number): void => {
    applyAttackResult(banc.getState, banc.setState, ennemi, porteur(), epee, touche(blessures), { suite: { passe: PASSE } });
  };

  it('retranche le dé de la première attaque, puis attend 24 heures', () => {
    const c = combat('opale');
    frapper(c, 7);
    expect(c.porteur().wounds.current).toBe(30);
    expect(jouer(c.banc, 4)).toBe('absorption');
    expect(c.porteur().wounds.current).toBe(27);
    frapper(c, 7);
    expect(c.banc.getState().pendingCascade).toBeNull();
    expect(c.porteur().wounds.current).toBe(20);
    c.banc.setState({ gameTime: 720 + 24 * 60 });
    frapper(c, 3);
    expect(jouer(c.banc, 9)).toBe('absorption');
    expect(c.porteur().wounds.current).toBe(20);
  });

  it('retranche aussi le dé d’un Projectile magique', () => {
    const { banc, ennemi, porteur } = combat('opale');
    const res = evaluateMissile(ennemi, porteur(), PROJECTILE, INCANTATION, undefined, 0, catalogue);
    applyCast(banc.getState, banc.setState, PASSE, ennemi, [porteur()], PROJECTILE, res, true);
    expect(jouer(banc, 4)).toBe('absorption');
    expect(porteur().wounds.current).toBe(30 - res.woundsLost! + 4);
  });

  it('un coup sans Blessure ne le dépense pas', () => {
    const c = combat('opale');
    frapper(c, 0);
    expect(c.banc.getState().pendingCascade).toBeNull();
    expect(c.porteur().items![0].usagesDePouvoir).toBeUndefined();
  });
});

describe('l’objet qui divise les Blessures d’une créature (ADE II 21 l.466)', () => {
  it.each([['l’ennemi du Groupe visé', ['grenouilles-742'], 2], ['un autre ennemi', [], 1]] as const)('%s, par le Projectile qu’il lance', (_, groups, par) => {
    const { banc, ennemi, porteur } = combat('bague');
    porteur().items![0].spec = 'grenouilles-742';
    ennemi.groups = [...groups];
    const nu = combattantDeTest({ id: 'n', camp: 'groupe' });
    const entieres = evaluateMissile(ennemi, nu, PROJECTILE, INCANTATION, undefined, 0, catalogue).woundsLost!;
    applyCast(banc.getState, banc.setState, PASSE, ennemi, [porteur()], PROJECTILE, evaluateMissile(ennemi, porteur(), PROJECTILE, INCANTATION, undefined, 0, catalogue), true);
    expect(30 - porteur().wounds.current).toBe(Math.ceil(entieres / par));
  });
});

describe('l’objet qui fait échouer un Sort hostile', () => {
  const lancer = (sort: SpellData, de: number) => {
    const c = combat('obsidienne');
    const res = sort.missile ? evaluateMissile(c.ennemi, c.porteur(), sort, INCANTATION, undefined, 0, catalogue) : INCANTATION;
    applyCast(c.banc.getState, c.banc.setState, PASSE, c.ennemi, [c.porteur()], sort, res, !!sort.missile);
    const etape = jouer(c.banc, de);
    return { etape, blessures: c.porteur().wounds.current, aTerre: hasCondition(c.porteur(), 'a-terre') };
  };

  it('un Projectile échoue à 30, passe à 31', () => {
    expect(lancer(PROJECTILE, 30)).toMatchObject({ etape: 'sauvegarde', blessures: 30 });
    expect(lancer(PROJECTILE, 31).blessures).toBeLessThan(30);
  });

  it('un Sort sans Projectile échoue à 30, passe à 31', () => {
    expect(lancer(HOSTILE, 30)).toMatchObject({ etape: 'sauvegarde', aTerre: false });
    expect(lancer(HOSTILE, 31).aTerre).toBe(true);
  });

  it('une Prière n’est pas un Sort', () => {
    expect(lancer(PRIERE, 1)).toMatchObject({ etape: undefined, aTerre: true });
  });
});
