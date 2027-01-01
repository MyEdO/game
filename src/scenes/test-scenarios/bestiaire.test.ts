import { expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from '../../noyau/betesDeFixture.testkit';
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

it('conserve le facultatif et son argument sur le porteur de la planche', () => {
  const option = { id: 'nuee', arg: 'Essaim de fixture' } as const;
  const cat = catalogueAvec({
    ...LIVRE_DE_LA_BETE,
    'creatures.json': [{ ...LIVRE_DE_LA_BETE['creatures.json']![0], optionals: [option] }],
  });
  const { scene } = construireBestiaire(idsDeTest, cat, BETE_DE_FIXTURE, undefined, option);
  expect(scene.entities.find(e => e.creature?.id === BETE_DE_FIXTURE)?.combat?.optionals).toEqual([option]);
  expect(validateScene([scene], undefined, undefined, cat).filter(w => w.level === 'error')).toEqual([]);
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
