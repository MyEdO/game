/**
 * #6089 — un sort de fixture à la forme du Bouclier céruléen, lancé par le chemin produit (`applyCast`) : pour la durée du
 * sort, le lanceur gagne +DR PA contre les seules attaques de corps à corps (op `ap` à `attackType`), et l'attaquant qui le
 * vise en mêlée d'une arme de métal, touché ou non, subit le Bonus de Force Mentale du lanceur en Dégâts (effet `onAttacked`).
 * LDB 48 l.134 ; VDM 45 l.33
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { bonus, effectiveArmourAt, effectiveChar } from '../engine/characteristics';
import { woundsFromHit } from '../engine/woundsCalc';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { CastResult } from '../engine/magic';
import type { Combatant, Weapon } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** PA de l'attaquant : le bras droit (main directrice) diffère du Corps, la riposte dit où elle les lit. */
const PA_DU_BRAS_D = 2;
const REUSSITE: CastResult = { cast: true, roll: 21, target: 70, sl: drFixe(3), isCritical: false, isFumble: false };
const RATE: AttackResult = { hit: false, attackerRoll: 88, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST };

/** Sort de fixture : le Bouclier céruléen, la riposte réduite par les PA (LDB) ou non (VDM). */
const sortDeFixture = (paDeLaRiposte: boolean) => ({
  id: 'bouclier-de-fixture', type: 'spells', label: 'Bouclier de fixture', famille: 'arcane', cn: 7,
  range: { kind: 'self' }, target: { kind: 'self' }, duration: { kind: 'rounds', value: { bonusOf: 'force-mentale' } },
  desc: 'Fixture',
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
    { op: 'ap', amount: { dr: true }, attackType: 'melee' },
    { op: 'effetsDeclenches', effects: [{
      trigger: 'onAttacked', on: 'victime', attackType: 'melee',
      flow: {
        kind: 'si', condition: { kind: 'armeAdverse', is: 'metal' },
        alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { bonusOf: 'force-mentale' }, ignoreTB: false, ...(paDeLaRiposte ? { ignoreAP: false, apFrom: 'membreAttaquant' } : {}) }] } },
      },
    }] },
  ] } },
  source: { book: 'livre-de-base', page: 246 },
});

const enCombat = (c: Combatant) => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
const arme = (over: Partial<Weapon> = {}): Weapon => ({ label: 'Arme de fixture', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], ...over } as Weapon);

/** Un combat réel : le héros `H` a lancé le sort de fixture (`lance`) ; l'ennemi `E` porte 1 PA au Corps et `PA_DU_BRAS_D` au bras droit. */
function combat(lance = true, paDeLaRiposte = true): { H: Combatant; E: Combatant; bfm: number; be: number } {
  const sort = sortDeFixture(paDeLaRiposte);
  banc.recomposer(catalogueAvec({ 'spells.json': [sort] } as never));
  banc.getState().ensemencerLeTirage(5);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  E.armour = { tete: 0, brasG: 0, brasD: PA_DU_BRAS_D, corps: 1, jambeG: 0, jambeD: 0 };
  E.traits = [];
  E.characteristics = { ...E.characteristics, endurance: 10 };
  H.characteristics = { ...H.characteristics, 'force-mentale': 60 };
  banc.setState({ battle: { ...b } });
  if (lance) applyCast(banc.getState, banc.setState, PASSE, enCombat(H), [enCombat(H)], entreeDe('spells', sort.id, banc.getState().catalogue)!, REUSSITE, false);
  return { H, E, bfm: bonus(effectiveChar(enCombat(H), 'force-mentale')), be: bonus(effectiveChar(enCombat(E), 'endurance')) };
}

/** Les PB que perd l'attaquant `E` quand son attaque de `w` sur `H` est résolue (`res`, un raté par défaut). */
function perteDeLAttaquant(E: Combatant, H: Combatant, w: Weapon, res: AttackResult = RATE): number {
  const avant = enCombat(E).wounds.current;
  applyAttackResult(banc.getState, banc.setState, enCombat(E), enCombat(H), w, res, { suite: { passe: PASSE } });
  return avant - enCombat(E).wounds.current;
}

describe('#6089 — Bouclier céruléen : l’attaquant d’une arme de métal subit la riposte, touché ou non', () => {
  it('une épée de métal en main directrice qui rate : BFM moins le BE et les PA du bras droit de l’attaquant', () => {
    const { H, E, bfm, be } = combat();
    expect(bfm - be - PA_DU_BRAS_D).toBeGreaterThan(0);
    expect(perteDeLAttaquant(E, H, arme({ matiere: 'metal', hand: 'main' }))).toBe(bfm - be - PA_DU_BRAS_D);
  });

  it('variante VDM : réduite par le BE, pas par les PA', () => {
    const { H, E, bfm, be } = combat(true, false);
    expect(perteDeLAttaquant(E, H, arme({ matiere: 'metal', hand: 'main' }))).toBe(bfm - be);
  });

  it('un bâton de bois, un tir de métal, ou l’absence du sort : rien', () => {
    const { H, E } = combat();
    expect(perteDeLAttaquant(E, H, arme({ label: 'Bâton de fixture' }))).toBe(0);
    expect(perteDeLAttaquant(E, H, arme({ label: 'Arc de fixture', type: 'distance', matiere: 'metal' }))).toBe(0);
    const sans = combat(false);
    expect(perteDeLAttaquant(sans.E, sans.H, arme({ matiere: 'metal' }))).toBe(0);
  });
});

describe('#6089 — Bouclier céruléen : +DR PA contre le seul corps à corps', () => {
  it('les PA du sort valent contre la mêlée, ni contre le tir ni hors attaque', () => {
    const { H } = combat();
    const lanceur = enCombat(H);
    const sans = combat(false).H;
    const base = effectiveArmourAt(enCombat(sans), 'corps');
    expect(effectiveArmourAt(lanceur, 'corps', undefined, { type: 'melee' })).toBe(base + REUSSITE.sl);
    expect([effectiveArmourAt(lanceur, 'corps', undefined, { type: 'distance' }), effectiveArmourAt(lanceur, 'corps')]).toEqual([base, base]);
  });

  it('une touche de mêlée perd DR PB de moins qu’un tir de mêmes Dégâts', () => {
    const { H } = combat();
    const lanceur = enCombat(H);
    const degats = 20;
    const melee = woundsFromHit(arme(), lanceur, 'corps', degats, 0, 1, undefined);
    const tir = woundsFromHit(arme({ type: 'distance' }), lanceur, 'corps', degats, 0, 1, undefined);
    expect(tir - melee).toBe(REUSSITE.sl);
  });
});
