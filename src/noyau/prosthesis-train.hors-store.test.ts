import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { skillModSum, cannotWieldTwoHanded } from '../engine/trauma';
import { amputationCombatPenalty } from '../engine/evolutionDesTraumas';
import type { Combatant, ItemInstance } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const legSequela = { uid: 'jambe-amputee', label: 'Membre inférieur amputé (jambeD)', location: 'jambeD' as const, ops: [{ op: 'moveScale' as const, num: 1, den: 2 }, { op: 'skillMod' as const, skill: { id: 'esquive' }, mod: -20 }], prosthesis: [{ id: 'fausse-jambe', cancels: 'movement' as const }] };
const fausseJambe = (over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById('fausse-jambe', idsDeTest)!, uid: 'fj', equipped: true, ...over });

const hero = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Manchot', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    traumas: [legSequela], items: [fausseJambe()], ...p,
  }) as Combatant);

describe('entrainerLaProthese — rachat PX en 2 paliers de la Fausse jambe (LDB 73 l.23)', () => {
  beforeEach(() => { banc.setState({ battle: null, mode: 'exploration' }); });

  it('100 PX (1er palier, Mouvement) : marque prosthesisMoveTrained, l’Esquive reste pénalisée', () => {
    const h = hero({ id: 'a', xp: 300 });
    banc.setState({ party: [h] });
    banc.getState().entrainerLaProthese('fj');
    const p = banc.getState().party[0];
    expect(p.xp).toBe(200); // 300 − 100
    const it = p.items!.find((i) => i.uid === 'fj')!;
    expect(it.prosthesisMoveTrained).toBe(true);
    expect(it.prosthesisTrained).toBeFalsy();
    expect(skillModSum(p, { id: 'esquive' })).toBe(-20); // Esquive toujours pénalisée : palier Esquive non franchi
  });

  it('200 PX (2e palier, Esquive) : une fois le Mouvement déjà entraîné, rétablit AUSSI l’Esquive', () => {
    const h = hero({ id: 'a', xp: 250, items: [fausseJambe({ prosthesisMoveTrained: true })] });
    banc.setState({ party: [h] });
    banc.getState().entrainerLaProthese('fj');
    const p = banc.getState().party[0];
    expect(p.xp).toBe(50); // 250 − 200
    expect(p.items!.find((i) => i.uid === 'fj')!.prosthesisTrained).toBe(true);
    expect(skillModSum(p, { id: 'esquive' })).toBe(0);
  });

  it('achats séquentiels : deux appels (100 PX puis 200 PX) mènent au plein entraînement', () => {
    const h = hero({ id: 'a', xp: 300 });
    banc.setState({ party: [h] });
    banc.getState().entrainerLaProthese('fj'); // 1er palier : 100 PX
    banc.getState().entrainerLaProthese('fj'); // 2e palier : 200 PX
    const p = banc.getState().party[0];
    expect(p.xp).toBe(0); // 300 − 100 − 200
    const it = p.items!.find((i) => i.uid === 'fj')!;
    expect(it.prosthesisMoveTrained).toBe(true);
    expect(it.prosthesisTrained).toBe(true);
    expect(skillModSum(p, { id: 'esquive' })).toBe(0);
  });

  it('PX insuffisants pour le 1er palier (100 PX) : aucun changement', () => {
    const h = hero({ id: 'a', xp: 50 });
    banc.setState({ party: [h] });
    banc.getState().entrainerLaProthese('fj');
    const p = banc.getState().party[0];
    expect(p.xp).toBe(50);
    expect(p.items!.find((i) => i.uid === 'fj')!.prosthesisMoveTrained).toBeFalsy();
  });

  it('PX insuffisants pour le 2e palier (200 PX) une fois le Mouvement acquis : aucun changement', () => {
    const h = hero({ id: 'a', xp: 150, items: [fausseJambe({ prosthesisMoveTrained: true })] });
    banc.setState({ party: [h] });
    banc.getState().entrainerLaProthese('fj');
    const p = banc.getState().party[0];
    expect(p.xp).toBe(150);
    expect(p.items!.find((i) => i.uid === 'fj')!.prosthesisTrained).toBeFalsy();
  });

  it('déjà pleinement entraînée (200 PX) : nouvel appel ne fait rien', () => {
    const h = hero({ id: 'a', xp: 300, items: [fausseJambe({ prosthesisMoveTrained: true, prosthesisTrained: true })] });
    banc.setState({ party: [h] });
    banc.getState().entrainerLaProthese('fj');
    expect(banc.getState().party[0].xp).toBe(300);
  });

  it('prothèse non portée : refus', () => {
    const h = hero({ id: 'a', xp: 300, items: [fausseJambe({ equipped: false })] });
    banc.setState({ party: [h] });
    banc.getState().entrainerLaProthese('fj');
    expect(banc.getState().party[0].xp).toBe(300); // inchangé
  });

  /** Crochet — rachat GRADUÉ, LDB 73 l.19 verbatim : « vous pouvez racheter la pénalité de -20 à tous les
   *  Tests impliquant deux mains pour 100 PX pour chaque tranche de 5, soustraite de la pénalité, retirant
   *  la pénalité entière pour 400 PX ». 4 paliers DÉCLARÉS (`TrappingData.prosthesisTraining`). */
  it('Crochet : chaque tranche de 100 PX rachète 5 points de la pénalité de main perdue', () => {
    const crochet: ItemInstance = { ...itemFromTrappingById('crochet', idsDeTest)!, uid: 'cr', equipped: true };
    const main = { uid: 't0', label: 'Main', traumaId: 'main-bras-ampute', location: 'brasD' as const, prosthesis: [{ id: 'crochet', cancels: 'deuxMains' as const }], ops: [{ op: 'maxWeaponHands' as const, hands: 1 }] };
    const arme = { label: 'Épée', hands: 1, hand: 'main' } as never;
    const h = hero({ id: 'a', xp: 500, traumas: [main], items: [crochet] });
    banc.setState({ party: [h] });
    expect(amputationCombatPenalty(banc.getState().party[0], arme)).toBe(-20); // avant tout rachat
    banc.getState().entrainerLaProthese('cr'); // 1re tranche : 100 PX
    expect(banc.getState().party[0].xp).toBe(400);
    expect(amputationCombatPenalty(banc.getState().party[0], arme)).toBe(-15);
    banc.getState().entrainerLaProthese('cr'); // 2e tranche
    expect(amputationCombatPenalty(banc.getState().party[0], arme)).toBe(-10);
  });

  it('Crochet : les 4 tranches (400 PX) retirent la pénalité ENTIÈRE et rétablissent les armes à deux mains', () => {
    const crochet: ItemInstance = { ...itemFromTrappingById('crochet', idsDeTest)!, uid: 'cr', equipped: true };
    const arme = { label: 'Épée', hands: 1, hand: 'main' } as never;
    const h = hero({ id: 'a', xp: 500, traumas: [{ uid: 't1', label: 'Main', traumaId: 'main-bras-ampute', location: 'brasD', prosthesis: [{ id: 'crochet', cancels: 'deuxMains' as const }], ops: [{ op: 'maxWeaponHands' as const, hands: 1 }] }], items: [crochet] });
    banc.setState({ party: [h] });
    expect(cannotWieldTwoHanded(banc.getState().party[0])).toBe(true); // avant : pas d'arme à 2 mains
    for (let i = 0; i < 4; i++) banc.getState().entrainerLaProthese('cr');
    const p = banc.getState().party[0];
    expect(p.xp).toBe(100); // 500 − 4×100
    expect(amputationCombatPenalty(p, arme)).toBe(0); // pénalité entière rachetée
    expect(cannotWieldTwoHanded(p)).toBe(false); // crochet maîtrisé → 2 mains de nouveau possibles
    banc.getState().entrainerLaProthese('cr'); // plus aucun palier : rien ne se passe
    expect(banc.getState().party[0].xp).toBe(100);
  });
});
