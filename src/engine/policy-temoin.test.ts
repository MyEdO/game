/**
 * Une règle optionnelle basculée est une donnée ÉDITABLE qui change : elle passe par le MÊME témoin
 * que les datasets (`data/versionDataset.ts`, clé `reglesOptionnelles`) — toute vue dérivée (`memoParVersion`,
 * fiches du Codex, identités de dessin) la voit.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { OPTIONAL_RULES, resetRule, rule, setRule } from './policy';
import { versionDesDatasets } from '../data/versionDataset';

const regle = OPTIONAL_RULES.find((r) => r.kind === 'flag')!;
afterEach(() => resetRule(regle.id));

describe('règles optionnelles : le témoin des données éditables', () => {
  it('`setRule` fait monter `versionDesDatasets()`', () => {
    const v0 = versionDesDatasets();
    setRule(regle.id, !rule(regle.id));
    expect(versionDesDatasets()).toBeGreaterThan(v0);
  });

  it('`resetRule` d’une règle surchargée fait monter le témoin', () => {
    setRule(regle.id, !rule(regle.id));
    const v0 = versionDesDatasets();
    resetRule(regle.id);
    expect(versionDesDatasets()).toBeGreaterThan(v0);
  });
});
