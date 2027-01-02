/** L'armée de Luthor Harkon à Axlotl : elle y monte et s'y bat ; battue, il recommence, et qui la bat est payé.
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
  PILIERS,
  PLACE,
  promis,
  tenir,
  type Meneur,
} from './harkon.testkit';

const semaines = passerLesSemaines(drainerCeQuiArrete);
const lever = leverParLesSemaines(semaines);
/** Axlotl est-elle à Harkon ? */
const aHarkon = (x: Meneur) => { const t = x.s().tenants[AXLOTL]; return !!t && 'faction' in t && t.faction.id === HARKON; };
describe('l’armée de Luthor Harkon', () => {
  it('défendre Axlotl : l’armée y monte, s’y bat contre ceux qui la tiennent et contre le groupe ; battue, le gouverneur paie une fois', () => auLarge((x) => {
    lever(x);
    auCran(x, 'marcher');
    installer(x, AXLOTL);
    x.parler(PILIERS, 'edda', 'r-armee', 'r1', 'r1');
    x.clore();
    let combats = 0;
    for (let n = 0; n < 16 && promis(x, 'tenir-axlotl') && !aHarkon(x); n++) {
      semaines(x, 1);
      combats = combatsA(x, AXLOTL);
    }
    expect(combats, 'l’armée s’est battue à Axlotl').toBeGreaterThan(0);
    expect([promis(x, 'tenir-axlotl'), faction(x), armee(x)]).toEqual([false, null, []]);
    x.poser(MAGRITTA);
    expect(x.gain(() => { x.parler(PLACE, 'elcano', 'r-paie', 'r1'); x.clore(); })).toBe(9600);
    x.parler(PLACE, 'elcano');
    expect(x.reponses()).not.toContain('r-paie');
  }, undefined, 4), 90_000);

  it('une ville tombée délie de la promesse : Edda emmène le groupe, et le gouverneur demande de l’aide pour la sienne', () => auLarge((x) => {
    lever(x);
    x.poser(AXLOTL);
    x.parler(PILIERS, 'edda', 'r-armee', 'r1', 'r1');
    x.clore();
    tenir(x, AXLOTL, HARKON);
    auCran(x, 'regner');
    x.parler(PILIERS, 'edda', 'r1');
    expect([x.ici(), promis(x, 'tenir-axlotl'), faction(x)]).toEqual(['nouvelle-bechafen', false, null]);
    x.parler(PLACE, 'elcano', 'r-siege', 'r1');
    x.clore();
    expect(promis(x, 'tenir-santa-magritta')).toBe(true);
    x.parler(PLACE, 'elcano', 'r-partir');
    x.clore();
    expect([promis(x, 'tenir-santa-magritta'), faction(x)]).toEqual([false, null]);
  }), 90_000);

  it('au cran marcher, l’armée perdue, Harkon recommence à relever des morts : rien ne renaît la semaine suivante', () => auLarge((x) => {
    lever(x);
    auCran(x, 'marcher');
    battre(x);
    semaines(x, 3);
    expect([cran(x), armee(x)]).toEqual(['rassembler', []]);
  }), 60_000);
});
