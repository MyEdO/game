/** Luthor Harkon devant Santa Magritta : Axlotl à lui, son armée y vient par la mer et s'y bat ; battue, il recommence, et vise la même ville.
 *  Lustria 29 l.25-37 ; MyEdO/game#8124 */
import { describe, expect, it } from 'vitest';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { auLarge } from './grandLarge.testkit';
import {
  armee,
  auCran,
  AXLOTL,
  battre,
  combatsA,
  cran,
  faction,
  HARKON,
  installer,
  leverParLesSemaines,
  MAGRITTA,
  passerLesSemaines,
  PLACE,
  promis,
  tenir,
  VOLONTAIRES,
} from './harkon.testkit';

const semaines = passerLesSemaines(drainerCeQuiArrete);
const lever = leverParLesSemaines(semaines);

describe('Luthor Harkon devant Santa Magritta', () => {
  it('son armée y vient et s’y bat contre ceux qui la tiennent et contre le groupe ; battue, le gouverneur paie quarante couronnes d’or', () => auLarge((x) => {
    lever(x);
    tenir(x, AXLOTL, HARKON);
    auCran(x, 'regner');
    installer(x, MAGRITTA);
    x.parler(PLACE, 'elcano', 'r-siege', 'r1');
    x.clore();
    expect([promis(x, 'tenir-santa-magritta'), faction(x)]).toEqual([true, VOLONTAIRES]);
    for (let n = 0; n < 8 && !combatsA(x, MAGRITTA); n++) semaines(x, 1);
    expect(combatsA(x, MAGRITTA), 'l’armée s’est battue à Santa Magritta').toBeGreaterThan(0);
    battre(x);
    semaines(x, 1);
    expect([promis(x, 'tenir-santa-magritta'), faction(x)]).toEqual([false, null]);
    expect(x.gain(() => { x.parler(PLACE, 'elcano', 'r-paie', 'r1'); x.clore(); })).toBe(9600);
  }), 90_000);

  it('Axlotl déjà à lui, une armée neuve attend son mois à quai, et les ports nomment Santa Magritta avant qu’elle parte', () => auLarge((x) => {
    lever(x);
    tenir(x, AXLOTL, HARKON);
    for (const [scene, qui] of [[PLACE, 'nuno'], ['l-auberge-gravesend', 'diogo'], ['la-maison-des-etrangers', 'maud']]) {
      x.parler(scene, qui, 'r-suivante');
      expect(x.s().dialogue?.nodeId, qui).toBe('harkon-suivante');
      x.clore();
    }
    x.parler(PLACE, 'elcano');
    expect(x.reponses().filter((r) => ['r-armee', 'r-siege'].includes(r))).toEqual(['r-siege']);
    x.clore();
    const vus = [cran(x)];
    for (let n = 0; n < 8 && cran(x) !== 'regner'; n++) { semaines(x, 1); vus.push(cran(x)); }
    expect([...new Set(vus)]).toEqual(['lever', 'marcher', 'regner']);
    expect(vus.filter((c) => c === 'lever').length, 'des semaines à quai').toBeGreaterThan(3);
    expect(armee(x)[0].position?.lieu).not.toBe(MAGRITTA);
  }), 90_000);
});
