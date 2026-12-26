/** Le travail joué par reprises : ses pas, sa suite, et ce que `travailEnCours` en dit. MyEdO/game#5982 */
import { expect, it } from 'vitest';
import type { Get } from './flowTypes';
import { jetonNeuf, poserLaPlateforme, retirerLaPlateforme, type Jeton } from './plateforme';
import { parReprise, travailEnCours } from './reprises';

it('un pas par reprise, le travail en cours pendant chacun, la suite seule une fois rendu', () => {
  const armes = new Map<Jeton, () => void>();
  poserLaPlateforme({
    programmer: (suite) => { const j = jetonNeuf(); armes.set(j, suite); return j; },
    enAttente: (j) => armes.has(j),
    persisterLeHeros: () => {},
  });
  try {
    const [get, autre] = [(() => ({})) as Get, (() => ({})) as Get];
    const vus: [string, boolean][] = [];
    const voir = (pas: string) => { vus.push([pas, travailEnCours(get)]); };
    const parAppel: number[] = [];
    parReprise(get, (function* () { voir('a'); yield; voir('b'); })(), () => voir('suite'));
    expect([vus, travailEnCours(get), travailEnCours(autre)], 'armé, rien de joué').toEqual([[], true, false]);
    while (armes.size) {
      const [[j, suite]] = armes;
      armes.delete(j);
      const avant = vus.length;
      suite();
      parAppel.push(vus.length - avant);
    }
    expect(vus).toEqual([['a', true], ['b', true], ['suite', false]]);
    expect(parAppel).toEqual([1, 1, 1]);
    expect(travailEnCours(get)).toBe(false);
  } finally {
    retirerLaPlateforme();
  }
});
