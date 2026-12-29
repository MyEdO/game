/** Les faux du marché, racontés jusqu'à leurs fins : les deux cartes de Ruggero et le coffre de Brandt, les dents du baron ; et la dette de
 *  l'homme sans bottes, effacée sans argent. MyEdO/game#7965, MyEdO/game#7967 */
import { describe, expect, it } from 'vitest';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { partie } from '../skeggi';
import { avec, conteur } from './conteur.testkit';

const QUARTIER = 'skeggi-quartier-des-explorateurs', RIVE = 'skeggi-ruines-de-la-rive';

/** Une partie où le groupe est connu, racontée par `jouer` ; `bourse` : tout son argent, en sous ; `buts` : les objectifs ouverts. */
const raconter = (jouer: (c: ReturnType<typeof conteur> & { bourse: () => number; buts: () => string[] }) => void) => avec(partie.prets[0].id, (j, s) => jouer({
  ...conteur(j, s, 'envie_riche'),
  bourse: () => s().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0),
  buts: () => s().objectives.map((o) => o.id),
}));

describe('les faux du marché', () => {
  it('la belle carte est fausse : on la montre à Wibke, on se fait rembourser, la vieille mène au coffre', () => raconter(({ parler, clore, bourse, buts }) => {
    parler(QUARTIER, 'ruggero', 'r1', 'r-belle', 'r9');
    expect(buts()).toContain('l-or-de-brandt');
    parler(RIVE, 'wibke', 'r1', 'r2', 'r9');
    expect([buts().includes('l-or-de-brandt'), buts().includes('la-couronne-de-ruggero')]).toEqual([false, true]);
    parler(QUARTIER, 'ruggero', 'r3');
    clore();
    expect([buts().includes('l-or-de-brandt'), buts().includes('la-couronne-de-ruggero')], 'la vieille carte en échange').toEqual([true, false]);
    const avant = bourse();
    parler(RIVE, 'wibke', 'r1', 'r1');
    clore();
    expect([bourse() - avant, buts().includes('l-or-de-brandt')]).toEqual([4 * 240, false]);
  }));

  it.each([
    ['chez Anselm, qui dit la belle fausse et la vieille vraie', (c: Parameters<Parameters<typeof raconter>[0]>[0]) => {
      c.parler(QUARTIER, 'ruggero', 'r1', 'r-belle', 'r9');
      c.parler('chez-anselm', 'anselm', 'r-belle', 'r9');
      expect(c.buts()).toContain('la-couronne-de-ruggero');
    }],
    ['couvert devant le baron, Ruggero donne la vieille carte', (c: Parameters<Parameters<typeof raconter>[0]>[0]) => {
      c.parler(QUARTIER, 'baron', 'r1', 'r9');
      c.parler(QUARTIER, 'karl', 'r-dents');
      c.clore();
      const avant = c.bourse();
      c.parler(QUARTIER, 'baron', 'r2', 'r9');
      expect(c.bourse() - avant).toBe(120);
      c.parler(QUARTIER, 'ruggero', 'r1');
      c.clore();
      expect(c.buts()).toContain('l-or-de-brandt');
    }],
    ['dénoncé au baron, Ruggero est emmené et sa table fouillée', (c: Parameters<Parameters<typeof raconter>[0]>[0]) => {
      c.parler(QUARTIER, 'baron', 'r1', 'r9');
      c.parler(QUARTIER, 'karl', 'r-dents');
      c.clore();
      c.parler(QUARTIER, 'baron', 'r1');
      c.clore();
      expect([c.buts().includes('les-dents-du-baron'), c.buts().includes('l-or-de-brandt')]).toEqual([false, true]);
    }],
  ])('%s', (_, jouer) => raconter(jouer));

  it('l’homme sans bottes parle dès qu’Elsabeth oublie sa dette, sans un sou ni un jet', () => raconter(({ flow, parler, clore, bourse, buts }) => {
    flow({ type: 'setFlag', flag: 'reveurs_cherches' });
    const avant = bourse();
    parler('cast-away-salle', 'deserteur', 'r1', 'r-dette', 'r1');
    expect(buts()).toContain('la-dette-du-deserteur');
    parler('skeggi-tour-d-eriksson', 'elsabeth', 'r-dette', 'r1');
    expect(buts()).not.toContain('la-dette-du-deserteur');
    parler('cast-away-salle', 'deserteur', 'r-reve', 'r-dette-effacee');
    clore();
    expect(bourse()).toBe(avant);
  }));
});
