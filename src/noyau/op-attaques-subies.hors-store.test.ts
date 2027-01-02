/** L'op `attaquesSubies` (#3892) : déclarée par la grammaire de la feuille de scène, inerte dans `applyOps`, dite par le Codex.
 *  MDG 79 l.65, l.69 */
import { describe, expect, it } from 'vitest';
import { mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique/regimes';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { t } from '../i18n';
import { humanizeOp } from './codex/humanize';
import { parserSousCatalogue, jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { texteRedige } from '../hote/journal.testkit';

const rats = { type: 'statblock', label: 'Rats géants', char: { 'capacite-de-combat': 35 }, traits: [{ id: 'arme', value: 5 }] } as const;
const attaques = { op: 'attaquesSubies', assaillant: { statblock: rats }, count: { dice: { n: 1, sides: 10 } } } as const;
const { gameOp: gameOpSchema } = mecaniqueDe(REGIMES_DE_SCENE);

describe('op `attaquesSubies`', () => {
  it('la grammaire admet un statbloc assaillant et un Tirage `{ dice }`', () => {
    expect(parserSousCatalogue(gameOpSchema, attaques, catalogueDuProcessus()).success).toBe(true);
  });

  it('la grammaire admet une op sans `count`, une seule attaque, et refuse un `count` en chaîne (« 1d10 ») au lieu d’un Tirage', () => {
    const { count: _n, ...seule } = attaques;
    expect(humanizeOp(jugerSousCatalogue(catalogueDuProcessus(), () => gameOpSchema.parse(seule)) as GameOp)).toBe(t('codex.op.attaquesSubies.une', { assaillant: 'Rats géants' }));
    expect(parserSousCatalogue(gameOpSchema, { ...attaques, count: '1d10' }, catalogueDuProcessus()).success).toBe(false);
  });

  it('est inerte dans `applyOps`', () => {
    const op = jugerSousCatalogue(catalogueDuProcessus(), () => gameOpSchema.parse(attaques));
    expect(applyOps(combattantDeTest(), [op], { auteurId: null, idNeuf: idsDeTest }).map((e) => texteRedige(e))).toEqual([]);
  });

  it('la fiche Codex dit le nombre d’attaques et l’assaillant', () => {
    expect(humanizeOp(jugerSousCatalogue(catalogueDuProcessus(), () => gameOpSchema.parse(attaques)) as GameOp)).toBe(t('codex.op.attaquesSubies', { nombre: '1d10', compte: NaN, assaillant: 'Rats géants' }));
  });
});
