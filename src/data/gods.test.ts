import { describe, it, expect } from 'vitest';
import { gods, cultIds, blessingsOf, miraclesOf, findGodById, godLabel } from './index';
import { slugId } from './schemas/slug';

/** Invariants STRUCTURELS du dataset, joués sur TOUTES les entrées (la donnée est éditable au Codex). Trois familles :
 *  les dieux À PRIÈRES (LDB 41-42 + NADJ — six Bénédictions chacun), leurs ASPECTS (DSLF 005 l.3), cultes rattachés à
 *  leur dieu par `aspectDe`, qui n'ont que leurs Miracles (DSLF 016 l.37) quand le prêtre bénit au nom du dieu
 *  (DSLF 016 l.31), et les fiches de SAVEUR (dieux nains/elfes/halflings LDB 36-39, provinciaux LDB 24, Puissances de
 *  la Ruine), « sans Bénédictions ni Miracles » (LDB 37 l.17 ; LDB 36 l.9). */
describe('Cultes (dataset gods.json, façade data, éditable au Codex)', () => {
  const aspects = gods.filter((g) => g.aspectDe);
  const dieux = gods.filter((g) => !g.aspectDe);

  it('id/label : ids uniques slugifiés, label présent, desc non vide, source présente', () => {
    expect(new Set(gods.map((g) => g.id)).size).toBe(gods.length);
    for (const g of gods) {
      expect(g.id, g.label).toBe(slugId(g.label)); // id = slug du label (convention id/label commune)
      expect(g.label, g.id).toBeTruthy();
      if (g.desc != null) expect(g.desc, g.id).toBeTruthy(); // desc OPTIONNELLE (GodData.desc?) — non vide si présente
      expect(g.source?.book, g.id).toBeTruthy();
      expect(g.source?.page, g.id).toBeGreaterThan(0);
    }
  });
  it('dieu à Miracles = dieu à prières : six Bénédictions chacun (LDB 41 « reçoit les SIX »)', () => {
    for (const g of dieux.filter((x) => x.miracles.length > 0)) expect(g.blessings, g.id).toHaveLength(6);
  });
  it('aspect : ses Miracles, aucune Bénédiction, rattaché à un dieu (pas un aspect) qui porte les Bénédictions (DSLF 016 l.31, l.37)', () => {
    for (const a of aspects) {
      expect(a.blessings, a.id).toEqual([]);
      expect(a.miracles.length, a.id).toBeGreaterThan(0);
      const dieu = findGodById(a.aspectDe!.id);
      expect(dieu?.aspectDe, a.id).toBeUndefined();
      expect(dieu?.blessings, a.id).toHaveLength(6);
    }
  });
  it('fiches de saveur : 0 Bénédiction ET 0 Miracle (LDB 37 l.17 / 36 l.9) — et il en existe', () => {
    const flavor = dieux.filter((g) => g.blessings.length === 0);
    expect(flavor.length).toBeGreaterThan(0);
    for (const g of flavor) expect(g.miracles, g.id).toHaveLength(0);
  });
  it('cultIds() = cultes à Bénédictions, choix « Béni (Au choix) » : les dieux à prières, jamais un aspect', () => {
    expect(cultIds()).toEqual(gods.filter((g) => g.blessings.length > 0).map((g) => g.id).sort());
    expect(cultIds()).toEqual(expect.arrayContaining(dieux.filter((g) => g.miracles.length > 0).map((g) => g.id)));
    expect(aspects.filter((g) => cultIds().includes(g.id))).toEqual([]);
  });
  it('façade : blessingsOf/miraclesOf rendent les IDS de sort du culte, godLabel son libellé ; culte inconnu → [] / l’id', () => {
    for (const g of gods) {
      expect(findGodById(g.id), g.id).toBe(g);
      expect(blessingsOf(g.id), g.id).toEqual(g.blessings);
      expect(miraclesOf(g.id), g.id).toEqual(g.miracles);
      expect(godLabel(g.id), g.id).toBe(g.label);
    }
    expect(blessingsOf('inexistant-xyz')).toEqual([]);
    expect(miraclesOf('inexistant-xyz')).toEqual([]);
    expect(godLabel('inexistant-xyz')).toBe('inexistant-xyz');
  });
});
