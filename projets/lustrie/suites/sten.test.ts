/** Le garde absent de la Palissade, raconté jusqu'à ses trois fins, et la fouille de Gertrud, jusqu'aux deux siennes. MyEdO/game#7967 */
import { describe, expect, it } from 'vitest';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { enScene } from '../../../src/hote/enScene';
import { partie } from '../skeggi';
import { avec, conteur } from './conteur.testkit';

const PALISSADE = 'skeggi-stockade', TAUDIS = 'skeggi-taudis', RUINES = 'skeggi-ruines-de-l-interieur';

type Conte = ReturnType<typeof conteur> & { bourse: () => number; buts: () => string[]; groupe: () => number };

/** Une partie qui cherche Sten et sait où il se cache, racontée par `jouer`. */
const raconter = (jouer: (c: Conte) => void) => avec(partie.prets[0].id, (j, s) => {
  const c = {
    ...conteur(j, s, 'envie_riche'),
    bourse: () => s().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0),
    buts: () => s().objectives.map((o) => o.id),
    groupe: () => s().party.length,
  };
  c.parler(PALISSADE, 'vigie', 'r1', 'r1', 'r1');
  c.parler('la-dent-d-or', 'solveig', 'r-sten', 'r2');
  expect(c.buts()).toContain('le-garde-absent');
  jouer(c);
});

describe('le garde absent', () => {
  it('sa dette payée, il reprend la garde et Arne tient parole une seule fois', () => raconter(({ parler, clore, bourse, buts, flow }) => {
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 1200 } }] });
    const avant = bourse();
    parler(TAUDIS, 'sten', 'r1', 'r1');
    expect(bourse() - avant).toBe(-600);
    parler(PALISSADE, 'vigie', 'r1');
    expect([bourse() - avant, buts().includes('le-garde-absent')]).toEqual([-480, false]);
    parler(PALISSADE, 'vigie', 'r9');
    clore();
    expect(bourse() - avant).toBe(-480);
  }));

  it('tout dit à Torunn, il garde sa place sans que le groupe paie rien', () => raconter(({ parler, bourse, buts }) => {
    const avant = bourse();
    parler(TAUDIS, 'sten', 'r2', 'r1');
    parler(PALISSADE, 'vigie', 'r1');
    expect([bourse() - avant, buts().includes('le-garde-absent')]).toEqual([120, false]);
  }));

  it('engagé, il part avec le groupe et Arne ne doit plus rien', () => raconter(({ parler, clore, bourse, buts, groupe }) => {
    const seuls = groupe();
    parler(TAUDIS, 'sten', 'r3');
    clore();
    expect([groupe() - seuls, buts().includes('le-garde-absent')]).toEqual([1, false]);
    const avant = bourse();
    parler(PALISSADE, 'vigie', 'r9');
    expect(bourse()).toBe(avant);
  }));
});

describe('ce que le conteur achète', () => {
  it('l’histoire de Sten, puis celle de la grenouille, une fois chacune, et chacun s’en ressent', () => raconter(({ parler, clore, bourse, flow }) => {
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 1200 } }] });
    parler(TAUDIS, 'sten', 'r1', 'r1');
    parler(RUINES, 'gertrud', 'r-creuser', 'r1', 'r1');
    const avant = bourse();
    parler('skeggi-district-raudur', 'skjald', 'r-sten', 'r9');
    parler('skeggi-district-raudur', 'skjald', 'r-grenouille', 'r9');
    expect(bourse() - avant).toBe(120);
    parler(TAUDIS, 'sten', 'r2', 'r9');
    parler(RUINES, 'gertrud', 'r9');
    clore();
  }));
});

describe('la fouille de Gertrud', () => {
  it.each([
    ['la statue remise en place, elle paie la journée et le guetteur s’en va', ['r1', 'r1'], 240, 0, true],
    ['l’œil pris, elle ne parle plus', ['r2', 'r9'], 0, 1, false],
  ])('%s', (_, reponses, paie, joyaux, parle) => avec(partie.prets[0].id, (j, s) => {
    const { parler } = conteur(j, s, 'envie_riche');
    const bourse = () => s().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0), avant = bourse();
    parler(RUINES, 'gertrud', 'r-creuser', ...reponses);
    expect([bourse() - avant, s().party.flatMap((h) => h.items ?? []).filter((x) => x.trappingId === 'joyau').length]).toEqual([paie, joyaux]);
    parler(RUINES, 'gertrud');
    expect(enScene(s())!.conversation?.reponses.some((x) => x.id === 'r1'), 'elle parle encore').toBe(parle);
  }));
});
