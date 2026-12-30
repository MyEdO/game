import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, assert } from 'vitest';
import { testScenarios } from './index';
import { validateScene } from '../../noyau/validateScene';
import { ficheDEntite } from '../../noyau/monde/sceneNpc';
import { refs } from '../../data/schemas/grammaire/ref';
import { presetDuNarratif } from '../../noyau/monde/resolveursDuNarratif';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDuBanc } from '../../noyau/banc.testkit';
import { sourceDeLaGraine } from '../../noyau/rollSeam';

const CAT = catalogueDuBanc();

/** Aucun narratif chargé : aucun preset ne se résout. */
const presetPnjById = presetDuNarratif(null);


describe('Batterie de scénarios de test', () => {
  it('couvre au moins 6 scénarios', () => {
    expect(testScenarios.length).toBeGreaterThanOrEqual(6);
  });
  // Invariants GÉNÉRIQUES sur tout le set (s'adapte à la refonte sans liste d'ids à maintenir).
  it.each(testScenarios.map((s) => [s.id, s] as const))(
    'le scénario %s a un groupe de héros non vide et une scène cohérente',
    (_id, s) => {
      const { party, scene } = s.construire(idsDeTest, CAT);
      expect(party.length).toBeGreaterThanOrEqual(1);
      expect(party.every((h) => h.camp === 'groupe')).toBe(true);
      if (s.autoCombat) expect(scene.encounters.find((e) => e.id === s.autoCombat)).toBeTruthy();
    },
  );
  /**
   * Sorts des HÉROS posés EN CODE (`construire`) : aucun document ne les porte, donc aucun schéma de
   * scène ne les voit — la porte est celle de la grammaire (`refs('spell')`). DÉRIVÉE.
   */
  it.each(testScenarios.map((s) => [s.id, s] as const))('les sorts des héros du scénario %s existent dans `spells.json`', (_id, s) => {
    const verdict = parserSousCatalogue(refs('spell'), s.construire(idsDeTest, CAT).party.flatMap((h) => h.spells ?? []), CAT);
    expect(verdict.success ? [] : verdict.error.issues.map((i) => i.message)).toEqual([]);
  });

  it('contient les piliers Embuscade et Magie', () => {
    expect(testScenarios.find((s) => s.id === 'embuscade')).toBeTruthy();
    expect(testScenarios.find((s) => s.id === 'magie')).toBeTruthy();
  });
  it('résout l’espèce des cinq mutants de l’Embuscade', () => {
    const embuscade = testScenarios.find((s) => s.id === 'embuscade')!.construire(idsDeTest, CAT).scene;
    const encounter = embuscade.encounters.find((e) => e.id === 'enc-mutants')!;
    const entities = new Map(embuscade.entities.map((e) => [e.id, e]));
    assert(encounter.members?.length, 'enc-mutants doit contenir ses cinq membres');
    const species = encounter.members.map((member) => {
      const entity = entities.get(member.entityId.id)!;
      const combatant = ficheDEntite(entity, presetPnjById, sourceDeLaGraine);
      return [combatant.label, combatant.species];
    });

    expect(species).toEqual([
      ['Knud Cratinx', 'humains-reiklander'],
      ['Mikael', 'humains-reiklander'],
      ['Erik', 'humains-reiklander'],
      ['Johann', 'humains-reiklander'],
      ['Terenz', 'humains-reiklander'],
    ]);
  });
  // Chaque scénario doit rester une scène VALIDE (réfs, transitions, dialogues, ids) contre le
  // moteur courant — pas seulement « non vide ».
  it.each(testScenarios.map((s) => [s.id, s] as const))(
    'le scénario %s passe validateScene sans erreur',
    (id, s) => {
      const c = s.construire(idsDeTest, CAT);
      const project = [c.scene, ...(c.extraScenes ?? [])];
      const errors = validateScene(project, c.worldMap).filter((w) => w.level === 'error');
      expect(errors, `scénario « ${id} » : ${errors.map((e) => `[${e.scope}${e.refId ? `:${e.refId}` : ''}] ${e.message}`).join(' | ')}`).toEqual([]);
    },
  );
});
