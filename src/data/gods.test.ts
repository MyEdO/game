import { describe, it, expect } from 'vitest';
import { gods, cultIds, blessingsOf, miraclesOf, findGodById, findSpellById, godLabel, SPEC_SOURCES } from './index';
import { validateDataset } from './schemas/validate';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { slugId } from './schemas/slug';

/** Invariants STRUCTURELS du dataset, joués sur TOUTES les entrées (la donnée est éditable au Codex). Trois familles :
 *  les dieux À PRIÈRES (LDB 41-42 + NADJ : six Bénédictions chacun, ou celles que le fidèle choisit à son nombre,
 *  `prieresAuChoix`, ADE3 53 l.13-15), leurs ASPECTS (DSLF 005 l.3), cultes rattachés à
 *  leur dieu par `aspectDe`, qui n'ont que leurs Miracles (DSLF 016 l.37) quand le prêtre bénit au nom du dieu
 *  (DSLF 016 l.31), et les fiches de SAVEUR (dieux nains/elfes/halflings LDB 36-39, provinciaux LDB 24, Puissances de
 *  la Ruine), « sans Bénédictions ni Miracles » (LDB 37 l.17 ; LDB 36 l.9). */
describe('Cultes (dataset gods.json, façade data, éditable au Codex)', () => {
  const aspects = gods.filter((g) => g.aspectDe);
  const dieux = gods.filter((g) => !g.aspectDe);
  /** Un dieu dont chaque Miracle ne s'apprend que dans un Groupe (`onlyGroups`). Lustria 35 l.97 */
  const reserve = (g: (typeof gods)[number]): boolean => g.miracles.every((id) => !!findSpellById(id)?.onlyGroups);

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
  it('dieu à Miracles = dieu à prières : six Bénédictions chacun (LDB 41 « reçoit les SIX »), sauf celui dont tout Miracle est réservé à des Groupes', () => {
    for (const g of dieux.filter((x) => x.miracles.length > 0 && !reserve(x))) expect(g.blessings, g.id).toHaveLength(6);
  });
  it('dieu à Bénédictions au choix : le nombre choisi tient dans la liste, aucun Miracle, et Invocation l’offre aussi (ADE3 53 l.13-15)', () => {
    const auChoix = dieux.filter((g) => g.prieresAuChoix);
    expect(auChoix.length).toBeGreaterThan(0);
    for (const g of auChoix) {
      const { beni, invocation } = g.prieresAuChoix!;
      expect(g.blessings.length, g.id).toBeGreaterThan(beni + invocation);
      expect(g.miracles, g.id).toEqual([]);
      expect(SPEC_SOURCES.cultMiracles.pool(), g.id).toContain(g.id);
      expect(SPEC_SOURCES.cultBlessings.pool(), g.id).toContain(g.id);
    }
  });
  it('un dieu sans Compétences associées se refuse à la donnée (LDB 40 l.61, l.67)', () => {
    const sans = { id: 'dieu-de-test', type: 'gods', label: 'Dieu de test', blessings: [], miracles: [], source: { book: 'livre-de-base', page: 202 } };
    const juge = (dieu: object) => validateDataset('gods.json', [dieu], catalogueDuProcessus());
    expect(juge({ ...sans, associatedSkills: ['savoir'] })).toBeNull();
    expect(juge(sans)).toContain('Compétences associées');
    expect(juge({ ...sans, associatedSkills: [] })).toContain('Compétences associées');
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
  it('fiches de saveur : 0 Bénédiction ET 0 Miracle (LDB 37 l.17 / 36 l.9), ou des Miracles que seuls des Groupes prient (Lustria 35 l.97) — et il en existe', () => {
    const flavor = dieux.filter((g) => g.blessings.length === 0);
    expect(flavor.length).toBeGreaterThan(0);
    for (const g of flavor) expect(g.miracles.length === 0 || reserve(g), g.id).toBe(true);
  });
  it('cultIds() = cultes à Bénédictions, choix « Béni (Au choix) » : les dieux à prières, jamais un aspect', () => {
    expect(cultIds()).toEqual(gods.filter((g) => g.blessings.length > 0).map((g) => g.id).sort());
    expect(cultIds()).toEqual(expect.arrayContaining(dieux.filter((g) => (g.miracles.length > 0 && !reserve(g)) || g.prieresAuChoix).map((g) => g.id)));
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
