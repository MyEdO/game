import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { appliquerCritiqueDeNavire, exposedCrew } from './shipCritical';
import { critiqueLu } from './shipCritical.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { vehicleCombatant } from './vehicle';
import { findVehicleById } from '../data';
import { stacks } from './pionsDEtat';
import { usesSuddenDeath, isOutOfAction, poserLEtat } from './poseDesEtats';
import { applyZeroWounds, tickDeath, hasCondition } from './conditions';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { poserLesBlessures } from './characteristics';
import { COND } from './etatsNommes';

/** Marin minimal (Combattant de personnage) — assez pour les Éclats (`applyOps`). */
const sailor = (id: string, over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, camp: 'neutre', characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 31, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
  skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
  armour: { corps: 0 }, wounds: blessuresDeBase(13), advantage: elanFixe(0), ...over,
})) as unknown as Combatant;

const hull = () => vehicleCombatant(findVehicleById('cogue')!)!; // rig 'voile'

/** La rangée 8 de la Coque (Éclats 6, Voie d'eau) appliquée à `ship` et `crew`. */
const voieDEau = (ship: Combatant, crew: Combatant[]) => appliquerCritiqueDeNavire(ship, crew, critiqueLu('navire', 'coque', 8), idsDeTest, null, { shrapnelHit: entreeDe('tablesDeCoque', 'navire', catalogueDuProcessus())!.shrapnelHit });

describe('appliquerCritiqueDeNavire — les Éclats touchent réellement l’équipage (MDG 70 l.13-17)', () => {
  it('Voie d’eau sur la coque et Éclats 6 : 6 marins encaissent l’effet (9 Dégâts − BE)', () => {
    const ship = hull();
    const crew = Array.from({ length: 8 }, (_, i) => sailor(`marin-${i}`));
    const r = voieDEau(ship, crew);
    expect(stacks(ship, 'voie-d-eau')).toBe(1);
    expect(faitsDe(r.lines).filter((f) => f.genre === 'blessures').map((f) => f.cible)).toEqual(['marin-0', 'marin-1', 'marin-2', 'marin-3', 'marin-4', 'marin-5']);
    // 9 − BE(3) − PA(0) = 6 PB (13 → 7) ; la valeur 9 vit dans la donnée (`shrapnelHit`).
    for (let i = 0; i < 6; i++) expect(crew[i].wounds.current).toBe(7);
    expect(crew[6].wounds.current).toBe(13);
    expect(crew[7].wounds.current).toBe(13);
  });

  it('Éclats plafonnés au nombre de marins exposés (moins de marins que d’Indice)', () => {
    const crew = [sailor('mort', { dead: true }), sailor('seul')];
    expect(exposedCrew(crew).map((c) => c.id)).toEqual(['seul']);
    expect(faitsDe(voieDEau(hull(), crew).lines).filter((f) => f.genre === 'blessures').map((f) => f.cible)).toEqual(['seul']);
  });
});

/** Coque à 0 Blessure : MDG 70 l.5, l.23 ; MSRC 29 l.31. */
describe('Coque — à 0 PB reste en jeu, ne sort que coulée (ni figurant, ni Inconscient)', () => {
  it("une coque n'utilise jamais la Mort Subite (figurant)", () => {
    expect(usesSuddenDeath(hull())).toBe(false);
  });
  it('à 0 PB → toujours en jeu, sans État À Terre ni Inconscient ni horloge de LDB 18 l.15', () => {
    const s = hull();
    poserLesBlessures(s, { ...s.wounds, current: 0 });
    applyZeroWounds(s, null, []);
    expect(hasCondition(s, COND.aTerre)).toBe(false);
    expect(isOutOfAction(s)).toBe(false);
    tickDeath(s, []);
    expect(hasCondition(s, COND.inconscient)).toBe(false);
    expect(s.roundsAtZero ?? 0).toBe(0);
  });
  it('coulée (État naufrage, MDG 70 l.23) → hors de combat', () => {
    const s = hull();
    poserLesBlessures(s, { ...s.wounds, current: 0 });
    poserLEtat(s, 'naufrage', 1, catalogueDuProcessus(), { auteur: null });
    expect(isOutOfAction(s)).toBe(true);
  });
  it('coque intacte (PB > 0) → toujours en combat', () => {
    expect(isOutOfAction(hull())).toBe(false);
  });
});
