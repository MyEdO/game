import { describe, expect, it } from 'vitest';
import { couperLaTrace } from './couperLaTrace';

describe('une ligne brisée se coupe à une part de sa longueur dans son cadre (MyEdO/game#7308)', () => {
  /** Un coude au cadre 200 sur 100 : 100 de long à plat, puis 50 de haut. */
  const COUDE = [{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: 0.5 }];

  it('la coupe tombe sur la ligne, à la longueur du cadre, et partage ses sommets', () => {
    expect(couperLaTrace(COUDE, 1 / 3, 200, 100)).toEqual({ fait: [COUDE[0], { x: expect.closeTo(0.25, 9), y: 0 }], reste: [{ x: expect.closeTo(0.25, 9), y: 0 }, COUDE[1], COUDE[2]] });
    const { fait, reste } = couperLaTrace(COUDE, 5 / 6, 200, 100);
    expect([fait.length, reste.length, reste[0].x, reste[0].y]).toEqual([3, 2, 0.5, expect.closeTo(0.25, 9)]);
  });

  it('aux deux bouts, et sur une ligne sans longueur', () => {
    expect([couperLaTrace(COUDE, 0, 200, 100).reste[0], couperLaTrace(COUDE, 1, 200, 100).reste[0]]).toEqual([COUDE[0], COUDE[2]]);
    const point = { x: 0.4, y: 0.4 };
    expect(couperLaTrace([point, point], 0.5, 200, 100).reste[0]).toEqual(point);
  });
});
