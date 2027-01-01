import { expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDuBanc } from '../../noyau/banc.testkit';
import { validateScene } from '../../noyau/validateScene';
import { construireBestiaire, scenario } from './bestiaire';

const catalogue = catalogueDuBanc();

it('maintient la rencontre dans son arène lorsque la planche est agrandie', () => {
  const { scene } = scenario.construire(idsDeTest, catalogue);
  expect(scene.entities).toContainEqual(expect.objectContaining({
    creature: expect.objectContaining({ id: 'araignee-geante' }), pos: expect.objectContaining({ x: 18, y: 15 }),
  }));
  expect(validateScene([scene]).filter(w => w.level === 'error')).toEqual([]);
});

it('garde les deux sujets sur des cases distinctes dans la planche', () => {
  const { scene } = construireBestiaire(idsDeTest, catalogue, 'araignee-geante', 'troll');
  for (const [id, x] of [['araignee-geante', 24], ['troll', 29]] as const) {
    expect(scene.entities).toContainEqual(expect.objectContaining({
      creature: expect.objectContaining({ id }), pos: expect.objectContaining({ x, y: 24 }),
    }));
  }
  expect(validateScene([scene]).filter(w => w.level === 'error')).toEqual([]);
});
