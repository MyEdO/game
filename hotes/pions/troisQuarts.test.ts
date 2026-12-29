// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import dessins from './troisQuarts.json';
import { dessinDeTroisQuarts, troisQuartsDe } from './troisQuarts';

const TETES = Object.values(dessins.tetes);

describe('les dessins de trois quarts', () => {
  it('se retrouvent par la tenue et le visage, dans n’importe quel ordre des pièces', () => {
    for (const { race, tenue } of Object.values(dessins.corps)) {
      const coiffe = tenue.find((id) => TETES.some((t) => t.coiffe === id)) ?? '';
      for (const { visage } of TETES.filter((t) => t.race === race && t.coiffe === coiffe)) {
        expect(troisQuartsDe(race, [...tenue].reverse(), visage), `${race} ${tenue.join(' ')}`).not.toBeNull();
      }
    }
  });

  it('manquent à une tenue ou à un visage que personne n’a dessiné', () => {
    const { race, tenue } = Object.values(dessins.corps)[0], visage = TETES.find((t) => t.race === race)!.visage;
    expect(troisQuartsDe(race, [...tenue, 'une-piece-de-trop'], visage)).toBeNull();
    expect(troisQuartsDe(race, tenue, null)).toBeNull();
  });

  it('ont chacun leur corps et une tête', () => {
    for (const id of Object.keys(dessins.corps) as (keyof typeof dessins.corps)[]) expect(dessinDeTroisQuarts(id).pieces.length, id).toBe(dessins.corps[id].pieces.length + 1);
  });
});
