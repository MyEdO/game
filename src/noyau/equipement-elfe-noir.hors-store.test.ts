/** L'équipement elfe noir au jeu, par la donnée du dépôt. TOS 19 l.34, l.58-60 ; TOS 20 l.9 ; TOS 21 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dayIndex, minutesParSemaine } from '../engine/clock';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { appliquerAtoutOptionnel, atoutsAChoisir, SANS_ATOUT } from '../engine/atoutsOptionnels';
import { stacks } from '../engine/conditions';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { spendChamberedRound, weaponWithAmmo } from '../engine/items/munitions';
import { weaponFromItem } from '../engine/items/lots';
import { hasQuality, qualityIndice } from '../engine/qualities/dispatch';
import type { TriggeredEffect } from '../engine/flowCore';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { applyTriggeredEffects } from './triggeredEffects';

const CINQ = catalogueDuJeu5e();
const CAPE = 'cape-de-dragon-des-mers';
const porte = (id: string, uid: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CINQ)!, uid, ...over });

const banc5e = (items: ItemInstance[], over: SurchargeDeCombattant = {}): Banc => {
  const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items, wounds: blessuresDeBase(40, 5), ...over });
  recomputeLoadout(h, CINQ);
  return ouvrirLeBanc({ catalogue: CINQ, desFixes: true, etat: { party: [h] } });
};
const h = (banc: Banc): Combatant => banc.getState().party[0];
const boire = (banc: Banc, uid: string, preparation?: 'enduit' | 'cataplasme'): void => {
  expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet(uid, preparation)).refus).toBeNull();
  draineCascade(banc.getState);
};

describe('La cape de dragon des mers (TOS 20 l.9)', () => {
  const uneSemaine = (banc: Banc): number => {
    const { gameTime, catalogue } = banc.getState();
    banc.setState({ lastUpkeepDay: dayIndex(gameTime), lastNightDay: dayIndex(gameTime) });
    banc.getState().avancerLHorloge(minutesParSemaine(catalogue));
    return h(banc).items!.find((i) => i.trappingId === CAPE)!.usure?.corps ?? 0;
  };
  it('perd 1 PA par semaine sans vrasha ; enduite, elle tient la semaine', () => {
    const banc = banc5e([porte(CAPE, 'cape', { equipped: true }), porte('vrasha', 'v')]);
    expect(h(banc).armour.corps).toBe(2);
    boire(banc, 'v', 'enduit');
    expect(uneSemaine(banc), 'enduite').toBe(0);
    expect(uneSemaine(banc), 'l’enduit est passé').toBe(1);
    expect(h(banc).armour.corps).toBe(1);
  });
});

/** Joue sur la victime les effets `effets` d'une touche, au combat ouvert, la victime à `x` cases du tireur. */
const touche = (effets: readonly TriggeredEffect[], profil: Partial<Combatant['characteristics']>) => {
  const banc = ouvrirLeBanc({ catalogue: CINQ, desFixes: true });
  const { H: tireur, E: cible } = heroFaceAUnEnnemi(banc, testScene());
  tireur.pos = { x: 1, y: 1 };
  cible.pos = { x: 9, y: 1 };
  Object.assign(cible.characteristics, profil);
  poserLesBlessures(cible, blessuresDeBase(60, 60, cible));
  applyTriggeredEffects(banc.getState, tireur, [...effets], 'onHit', { set: banc.setState, victim: cible, woundsDealt: 3 });
  draineCascade(banc.getState);
  const vif = () => banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
  const declencher = (trigger: 'onRoundStart' | 'onRoundEnd'): void => {
    for (const e of vif().activeEffects ?? []) if (e.effects) applyTriggeredEffects(banc.getState, vif(), e.effects.filter((x) => x.trigger === trigger), trigger, { set: banc.setState });
    draineCascade(banc.getState);
  };
  return { vif, declencher };
};

describe('Le trait barbelé (TOS 19 l.58-60)', () => {
  it('l’Esquive ratée met à terre, loge le harpon et traîne vers le tireur', () => {
    const { vif } = touche(entreeDe('qualities', 'trait-barbele', CINQ)!.effects!, { agilite: 1 });
    expect([stacks(vif(), 'a-terre', CINQ), stacks(vif(), 'harpon-barbele', CINQ)]).toEqual([1, 1]);
    expect(vif().pos!.x).toBeLessThan(9);
    expect(vif().pos!.y).toBe(1);
    expect(vif().wounds.current).toBe(59);
  });
});

describe('Les venins (TOS 21 l.17-21)', () => {
  const venin = (id: string): readonly TriggeredEffect[] => {
    const c = entreeDe('trappings', id, CINQ)!.consumable as unknown as { effet: { ops: { onHitEffects: TriggeredEffect[] }[] } };
    return c.effet.ops[0].onHitEffects;
  };
  it('manbane : 2 Hémorragique et 3 Empoisonné', () => {
    const { vif } = touche(venin('manbane'), { endurance: 1 });
    expect([stacks(vif(), 'hemorragique', CINQ), stacks(vif(), 'empoisonne', CINQ)]).toEqual([2, 3]);
  });
  it('valikh : rien au Round de la touche, puis chaque fin de Round blesse jusqu’au Test réussi', () => {
    const { vif, declencher } = touche(venin('valikh'), { endurance: 1 });
    declencher('onRoundEnd');
    expect(vif().wounds.current).toBe(60);
    declencher('onRoundStart');
    declencher('onRoundEnd');
    expect(vif().wounds.current).toBeLessThan(60);
    vif().characteristics.endurance = 99;
    for (let i = 0; i < 4 && vif().activeEffects?.some((e) => e.effectId === 'poison-persistant'); i++) declencher('onRoundStart');
    const gueri = vif().wounds.current;
    declencher('onRoundEnd');
    expect([vif().wounds.current, vif().activeEffects?.some((e) => e.effectId) ?? false]).toEqual([gueri, false]);
  });
});

describe('Les breuvages (TOS 21 l.9-13, l.23, l.27)', () => {
  it('Zha’Kheril : +5 une heure, puis -5 l’heure suivante', () => {
    const banc = banc5e([porte('zha-kheril', 'z')]);
    const cc = () => effectiveChar(h(banc), 'capacite-de-combat', CINQ);
    const nu = cc();
    boire(banc, 'z');
    const apres = [cc() - nu];
    for (const minutes of [61, 60]) { banc.getState().avancerLHorloge(minutes); apres.push(cc() - nu); }
    expect(apres).toEqual([5, -5, 0]);
  });
  it('hushalta : endort, rend le Bonus d’Endurance aussitôt puis chaque heure de sommeil', () => {
    const banc = banc5e([porte('hushalta', 'u')], { characteristics: { endurance: 30 } });
    boire(banc, 'u');
    expect([h(banc).wounds.current, stacks(h(banc), 'inconscient', CINQ)]).toEqual([8, 1]);
    banc.getState().avancerLHorloge(60);
    expect(h(banc).wounds.current).toBe(11);
    banc.getState().avancerLHorloge(600);
    expect(stacks(h(banc), 'inconscient', CINQ)).toBe(0);
  });
  it('vrasha sur une plaie : plus d’Hémorragique, 2 Blessures rendues, 2 Exténué', () => {
    const banc = banc5e([porte('vrasha', 'v')], { conditions: [{ id: 'hemorragique', value: 5 }] });
    boire(banc, 'v', 'cataplasme');
    expect([stacks(h(banc), 'hemorragique', CINQ), stacks(h(banc), 'extenue', CINQ), h(banc).wounds.current]).toEqual([0, 2, 7]);
  });
});

describe('La baliste faucheuse (TOS 19 l.34, l.46 ; CCF 16 l.7)', () => {
  it('au cœur 4e, la Baliste de Mer des Griffes et sa Salve ; au cœur 5e, un trait seul frappe à +12, une Salve à +9', () => {
    const profil = (cat: typeof CINQ) => { const e = entreeDe('siegeEngines', 'baliste-faucheuse', cat)!; return [e.range, e.damage]; };
    expect(profil(catalogueDuBanc())).toEqual([100, { plusBF: false, flat: 12 }]);
    expect(profil(CINQ)).toEqual([120, { plusBF: false, flat: 9 }]);
    const engin = weaponFromItem(hydratePoste({ engin: { id: 'baliste-faucheuse' } }, idsDeTest('it'), CINQ).item);
    const tirs = [undefined, SANS_ATOUT].map((choix) => appliquerAtoutOptionnel(engin, choix, CINQ));
    expect(tirs.map((w) => [w.damage, qualityIndice(w, 'salve', CINQ), qualityIndice(w, 'recharge', CINQ)]))
      .toEqual([[{ plusBF: false, flat: 9 }, 6, 12], [{ plusBF: false, flat: 12 }, undefined, 12]]);
  });

  it('servie, elle offre la Salve ou le trait seul, que porte un même carreau ; une Salve entamée la garde', () => {
    const banc = banc5e([]);
    const servant = h(banc);
    const engin = weaponFromItem(hydratePoste({ engin: { id: 'baliste-faucheuse' } }, idsDeTest('it'), CINQ).item);
    const tiree = appliquerAtoutOptionnel(engin, SANS_ATOUT, CINQ);
    const salve = appliquerAtoutOptionnel(engin, 'salve', CINQ);
    const ids = () => atoutsAChoisir(servant, salve, CINQ).map((o) => o.id);
    expect(ids()).toEqual(['salve', SANS_ATOUT]);
    const carreau = weaponWithAmmo(tiree, itemFromTrappingById('carreau-de-baliste', idsDeTest, undefined, undefined, CINQ)!, CINQ);
    expect([carreau.damage, qualityIndice(carreau, 'salve', CINQ), hasQuality(carreau, 'empaleuse', CINQ)]).toEqual([{ plusBF: false, flat: 12 }, undefined, true]);
    expect(spendChamberedRound(servant, tiree, CINQ)).toBe(false);
    expect(spendChamberedRound(servant, salve, CINQ)).toBe(true);
    expect(ids()).toEqual(['salve']);
  });
});
