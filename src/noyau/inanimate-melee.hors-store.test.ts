import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { coupApplique, resolveMelee } from '../engine/toucheResolue';
import { vehicleCombatant } from '../engine/vehicle';
import { isInanimate } from '../engine/structures';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { makeRNG } from '../engine/dice';
import { testScene } from '../scenes/scene.testkit';
import type { Weapon } from '../engine/types';
import { desDe } from '../engine/dice.testkit';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * GÉNÉRALISATION inerte (`isInanimate`) : un VÉHICULE-coque (MDG) attaqué en MÊLÉE est traité EXACTEMENT comme
 * une STRUCTURE de siège — il NE PARE PAS, n'a PAS de Localisation (aucun membre dans le journal) et n'ENGAGE
 * PAS l'attaquant. Payoff de la factorisation `isStructure` → `isInanimate` (qui couvre aussi les véhicules).
 */
const hache = (): Weapon => ({ label: 'Hache', type: 'melee', damage: { plusBF: false, flat: 6 }, qualities: [] });

/** Enrôle une diligence (coque à PV) comme ENNEMI dans la scène de fixture, puis démarre le combat. */
function startWithVehicle() {
  banc.getState().ensemencerLeTirage(1);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  const scene = structuredClone(testScene());
  scene.entities.push({ id: 'veh', kind: 'personnage', vehicule: { id: 'diligence' }, pos: { x: 7, y: 10 } } as never);
  (scene.encounters[0].members ??= []).push({ entityId: { id: 'veh' } } as never);
  banc.getState().lancerLaScene(scene);
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  return { veh: b.combatants.find((c) => c.id === 'veh')!, H: b.combatants.find((c) => c.camp === 'groupe')! };
}

describe('Véhicule-coque attaqué en mêlée — inerte comme une structure (isInanimate)', () => {
  it('resolveMelee vs un véhicule : aucun jet de défense, Localisation absente, journal sans membre', () => {
    const veh = vehicleCombatant(entreeDe('vehicles', 'diligence', catalogueDuProcessus())!)!; // E45 / B50, bodyShape 'vehicule'
    expect(veh.bodyShape).toBe('vehicule');
    expect(isInanimate(veh)).toBe(true);
    const atk = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    atk.characteristics['capacite-de-combat'] = 90; // touche quasi-certaine → coup résolu
    const res = resolveMelee(atk, veh, hache(), desDe(makeRNG(2)));
    expect(res.hit).toBe(true);
    expect(res.defenderDetail).toBeUndefined(); // coque inerte : ni Parade ni Esquive
    expect(res.location).toBeUndefined();        // pas de Tableau de Localisation
    expect(coupApplique(res)).not.toHaveProperty('chiffres.lieu'); // la ligne ne nomme aucun membre
  });

  it('applyAttackResult vs un véhicule enrôlé : l’attaquant N’EST PAS engagé (objet inerte)', () => {
    const { veh, H } = startWithVehicle();
    expect(isInanimate(veh)).toBe(true);
    H.pos = { x: 6, y: 10 }; veh.pos = { x: 7, y: 10 }; // au contact
    const w = hache();
    const res = resolveMelee(H, veh, w, desDe(makeRNG(2))); // l'Engagement se pose en mêlée, touche ou non
    applyAttackResult(banc.getState, banc.setState, H, veh, w, res, { suite: { passe: PASSE } });
    const after = banc.getState().battle!;
    const h2 = after.combatants.find((c) => c.id === H.id)!;
    const v2 = after.combatants.find((c) => c.id === veh.id);
    expect(h2.engagedWith ?? []).not.toContain(veh.id); // pas d'Engagement avec un objet inerte
    expect(v2?.engagedWith ?? []).not.toContain(H.id);  // ni dans l'autre sens (symétrie)
  });
});
