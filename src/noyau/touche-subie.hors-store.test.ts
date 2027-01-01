/**
 * #6026 — `onHitTaken` : le touché réagit à la touche, l'attaquant en `victime`, les faits de son arme à plat (jamais
 * l'arme elle-même). La Condition `armeAdverse` lit la matière de l'arme adverse et le contact du corps. Une Mutation de
 * fixture à la forme de Peau ardente (EDOC 084 l.26) joue le Test du touchant par le chemin produit. LRCC 23 l.245
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { appliquerLaManoeuvreSurCible } from './effetsDeManoeuvre';
import { resolveWeaponArea, areaTargets } from './combatArea';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { hasCondition } from '../engine/conditions';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { profilDeTest } from '../engine/combattantDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Condition } from '../engine/flowCore';
import type { Combatant, Weapon } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';
import { COND } from '../engine/etatsNommes';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const SANS_PA = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

/** Un héros (le touché) et un ennemi (l'attaquant) d'un combat réel sur la scène de test, sous le catalogue vivant augmenté
 *  des entrées de fixture `ajouts`. */
function combat(ajouts: Parameters<typeof catalogueAvec>[0] = {}): { H: Combatant; E: Combatant } {
  banc.recomposer(catalogueAvec(ajouts));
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
  H.armour = { ...SANS_PA };
  return { H, E };
}

/** Un combat dont le héros touché porte un Trait de fixture : son effet `onHitTaken` empêtre l'autre partie, sous
 *  `condition`. */
function combatAvecPorteur(condition?: Condition): { H: Combatant; E: Combatant } {
  const pose = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' }, value: 1 }] } } as const;
  const effet = { trigger: 'onHitTaken', on: 'victime', flow: condition ? { kind: 'si', condition, alors: pose } : pose };
  const { H, E } = combat({ 'traits.json': [{ id: 'riposte-de-fixture', type: 'traits', label: 'Riposte de fixture', effects: [effet] }] } as never);
  H.traits = [...(H.traits ?? []), { id: 'riposte-de-fixture' }] as never;
  banc.setState({ battle: { ...banc.getState().battle! } });
  return { H, E };
}

const TOUCHE: AttackResult = naitreLaTouche({
  attackerRoll: 30, netSL: 1, location: 'corps', damage: 1, woundsLost: 1,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee');
const enCombat = (c: Combatant) => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
const frappe = (E: Combatant, H: Combatant, weapon: Weapon, res: AttackResult = TOUCHE) => applyAttackResult(banc.getState, banc.setState, E, H, weapon, res, { suite: { passe: PASSE } });

const epee = (over: Partial<Weapon> = {}): Weapon => ({ label: 'Lame de fixture', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], ...over } as Weapon);

describe('#6026 — onHitTaken : le touché réagit, l’attaquant en victime', () => {
  it('une touche de mêlée déclenche l’effet du porteur touché, sur l’attaquant', () => {
    const { H, E } = combatAvecPorteur();
    frappe(E, H, epee());
    expect(hasCondition(enCombat(E), COND.empetre)).toBe(true);
    expect(hasCondition(enCombat(H), COND.empetre)).toBe(false);
  });

  it('une attaque ratée ou parée ne le déclenche pas', () => {
    const { H, E } = combatAvecPorteur();
    frappe(E, H, epee(), { ...TOUCHE, hit: false, damage: undefined, woundsLost: 0, issue: MANQUE_DE_TEST } as AttackResult);
    frappe(E, H, epee(), { ...TOUCHE, hit: false, damage: undefined, woundsLost: 0, advantageTo: 'defenseur', issue: MANQUE_DE_TEST } as AttackResult);
    expect(hasCondition(enCombat(E), COND.empetre)).toBe(false);
  });
});

describe('#6026 — Condition armeAdverse : matière de l’arme adverse, contact du corps', () => {
  it.each<[string, Condition, Partial<Weapon>, boolean]>([
    ['arme de métal, « métal »', { kind: 'armeAdverse', is: 'metal' }, { matiere: 'metal' }, true],
    ['bâton de bois, « métal »', { kind: 'armeAdverse', is: 'metal' }, { label: 'Bâton de fixture' }, false],
    ['mains nues, « contact du corps »', { kind: 'armeAdverse', is: 'corps' }, { unarmed: true }, true],
    ['arme naturelle, « contact du corps »', { kind: 'armeAdverse', is: 'corps' }, { natural: true }, true],
    ['arme de métal, « contact du corps »', { kind: 'armeAdverse', is: 'corps' }, { matiere: 'metal' }, false],
  ])('%s', (_cas, condition, arme, attendu) => {
    const { H, E } = combatAvecPorteur(condition);
    frappe(E, H, epee(arme));
    expect(hasCondition(enCombat(E), COND.empetre)).toBe(attendu);
  });
});

/** Mutation de fixture : un Test d'Athlétisme du touchant en mêlée, En flammes sur l'échec. */
const PEAU_DE_FIXTURE = {
  id: 'peau-de-fixture', type: 'mutations', label: 'Peau de fixture', desc: 'Fixture', kind: 'physique',
  effects: [{
    trigger: 'onHitTaken', on: 'victime', attackType: 'melee',
    flow: {
      kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', label: 'Peau de fixture' },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' }, value: 1 }] } },
    },
  }],
};

describe('#6026 — une Mutation à la forme de Peau ardente (EDOC 084 l.26), par le chemin produit', () => {
  function porteurDePeauArdente(agiliteDeLAttaquant: number): { H: Combatant; E: Combatant } {
    const { H, E } = combat({ 'mutations.json': [PEAU_DE_FIXTURE] } as never);
    H.mutations = [{ id: 'peau-de-fixture' }] as never;
    E.characteristics = profilDeTest({ ...E.characteristics, agilite: agiliteDeLAttaquant }) as never;
    E.skills = [];
    banc.setState({ battle: { ...banc.getState().battle! } });
    return { H, E };
  }
  const jetsDe = (c: Combatant) => banc.getState().battle!.log.filter((e) => e.actorId === c.id && e.entree.sorte === 'jet');

  it('l’attaquant qui touche en mêlée jette le Test d’Athlétisme et, sur un échec, gagne En flammes', () => {
    const { H, E } = porteurDePeauArdente(0);
    const avant = jetsDe(E).length;
    frappe(E, H, epee());
    expect(jetsDe(E).length).toBe(avant + 1);
    expect(hasCondition(enCombat(E), 'en-flammes')).toBe(true);
  });

  it('une attaque à distance qui touche ne déclenche rien', () => {
    const { H, E } = porteurDePeauArdente(0);
    const avant = jetsDe(E).length;
    frappe(E, H, epee({ label: 'Arc de fixture', type: 'distance', damage: { plusBF: false, flat: 3 } }));
    expect(jetsDe(E).length).toBe(avant);
    expect(hasCondition(enCombat(E), 'en-flammes')).toBe(false);
  });
});

describe('#6026 — une manœuvre de mêlée qui touche est un contact du corps', () => {
  const manoeuvre = (ciblage: 'melee' | 'distance') => ({ id: 'manoeuvre-de-fixture', type: 'maneuvers', label: 'Manœuvre de fixture', kind: 'etreinte', ciblage, effects: [] }) as never;

  it.each<['melee' | 'distance', boolean]>([['melee', true], ['distance', false]])('ciblage %s : effet du touché exercé = %s', (ciblage, attendu) => {
    const { H, E } = combatAvecPorteur({ kind: 'armeAdverse', is: 'corps' });
    appliquerLaManoeuvreSurCible(banc.getState, banc.setState, { attackerId: E.id, targetId: H.id, def: manoeuvre(ciblage), indice: 0, issues: { attaquant: issueDeMarge(1), cible: issueDeMarge(-1) } });
    expect(hasCondition(enCombat(E), COND.empetre)).toBe(attendu);
  });
});

describe('#6026 — une cible secondaire d’une aire est touchée', () => {
  it('l’Explosion qui touche le porteur déclenche son effet, sur l’attaquant', () => {
    const { H, E } = combatAvecPorteur();
    const arme = epee({ label: 'Grenade de fixture', type: 'distance', qualities: [{ id: 'a-explosion', value: 4 }] } as Partial<Weapon>);
    resolveWeaponArea(banc.getState, banc.setState, { passe: PASSE, attacker: E, weapon: arme, damage: 1, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles: 3, center: H.pos }, areaTargets(null, [E, H], 2));
    expect(hasCondition(enCombat(E), COND.empetre)).toBe(true);
  });
});
