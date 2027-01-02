/**
 * GARDE STRUCTURELLE (#1612) — toute entrée de `tables.json` est ATTEIGNABLE au Compendium.
 *
 * Mode de panne fermé : une table d'effets authorée que le joueur ne peut LIRE nulle part. Elle est
 * tirée par l'op `rollTable` en pleine partie (« Mendier — Échec Stupéfiant : les ennuis »), ses
 * rangées le marquent, et sa fiche n'existerait à aucune rubrique — donc ni citable, ni éditable au
 * Codex, ni couverte par les relations inverses. La rubrique porteuse est `effectTables` (« Tables
 * d'effets »), qui projette le dataset ENTIER : ce contrat verrouille cette projection par
 * CONSTRUCTION — poser un filtre dans `categories/effets.ts` rend la garde rouge, nominativement.
 *
 * Le stock des entrées SANS rubrique se mesure ici et vaut ZÉRO : il n'y a pas de liste d'exception à
 * tenir, seulement un écart à corriger.
 *
 * MUTATIONS qui doivent le faire ROUGIR :
 *  - filtrer `effectTables.map(...)` dans la catégorie `effectTables` de `categories/effets.ts` → l'id filtré
 *    apparaît nominativement dans « entrées de tables.json sans rubrique au Compendium ».
 *  - retirer l'entrée `mendier-ennuis` de `tables.json` → la non-vacuité tombe.
 */
import { rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { describe, it, expect } from 'vitest';
import { CODEX, categoryByKey, codexLookupById } from './registry';
import { effectTables } from '../../data/effectTables';
import { resolveStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { bibliothequeDe } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { rollMiscast } from '../../engine/miscast';
import { reecrireFlow } from '../../engine/marcheDuFlux';
import { consequenceDeLaRangee } from '../rangeesDeTable';

/** id de table → rubriques (clés de catégorie) qui l'exposent au joueur. */
function rubriquesParTable(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const t of effectTables) out.set(t.id, []);
  for (const cat of CODEX) {
    for (const item of cat.items) {
      const rubs = out.get(item.id);
      if (rubs && !rubs.includes(cat.key)) rubs.push(cat.key);
    }
  }
  return out;
}

describe('Codex — toute table d’effets a sa rubrique (#1612)', () => {
  it('AUCUNE entrée de `tables.json` n’est hors rubrique — refus NOMINATIF', () => {
    const parTable = rubriquesParTable();
    const orphelines = [...parTable.entries()]
      .filter(([, rubs]) => rubs.length === 0)
      .map(([id]) => `${id} (${effectTables.find((t) => t.id === id)!.label}) — tirable par l’op « rollTable », lisible nulle part`);
    expect(orphelines, `entrées de tables.json sans rubrique au Compendium :\n${orphelines.join('\n')}`).toEqual([]);
  });

  it('NON-VACUITÉ : le dataset est peuplé, et « mendier-ennuis » y est — recette 2026-09-06', () => {
    const parTable = rubriquesParTable();
    expect(parTable.size).toBeGreaterThan(1);
    expect(parTable.get('mendier-ennuis'), 'la table des ennuis de Mendier doit avoir une rubrique').toContain('effectTables');
  });

  it('la rubrique porteuse EXISTE et rend la table avec ses rangées', () => {
    const cat = CODEX.find((c) => c.key === 'effectTables');
    expect(cat, 'rubrique « Tables d’effets » absente du Codex').toBeTruthy();
    const item = cat!.items.find((i) => i.id === 'mendier-ennuis')!;
    expect(item.label).toBe('Mendier — Échec Stupéfiant : les ennuis');
    const lignes = (item.sections ?? []).flatMap((s) => s.rows);
    // Les 3 fourchettes du d10 sont des sous-têtes, et l'amende des gardes est RENDUE (jamais comptée).
    expect(lignes.filter((r) => r.t === 'sub').map((r) => (r as { label: string }).label))
      .toEqual(['1–3 · Les gardes locaux vous délogent', '4–7 · Les autres mendiants du coin défendent leur place', '8–10 · D’importants échecs : la journée n’aura rien rapporté']);
    expect(lignes.length).toBeGreaterThan(3);
  });
});

describe('Codex — les rangées tirées ont leur fiche, et l’enjeu de leurs Tests y renvoie (#5277)', () => {
  it('toute rangée nommée est une fiche de « Rangées tirées » ; chaque Test de sa conséquence renvoie à cette fiche', () => {
    const rubrique = CODEX.find((c) => c.key === 'effectTableRows');
    expect(rubrique, 'rubrique « Rangées tirées » absente du Codex').toBeTruthy();
    const ids = new Set(rubrique!.items.map((i) => i.id));
    const rangees = rangeesNommees(catalogueDuProcessus());
    expect(rangees.length, 'non-vacuité').toBeGreaterThan(0);
    expect(rangees.map((r) => r.rangee.id).filter((id) => !ids.has(id)), 'rangées nommées sans fiche').toEqual([]);
    const renvois: [string, ReturnType<typeof resolveStake>['rule']][] = [];
    for (const { rangee } of rangees) {
      const flux = consequenceDeLaRangee(rangee);
      if (flux) reecrireFlow(flux, (n) => { if (n.kind === 'test') renvois.push([rangee.id, resolveStake(n.test.stake!, catalogueDuProcessus()).rule]); return n; });
    }
    expect(renvois.length, 'non-vacuité : des rangées portent un Test').toBeGreaterThan(0);
    expect(renvois.filter(([id, rule]) => rule?.category !== 'effectTableRows' || rule.id !== id)).toEqual([]);
  });
});

describe('Codex — les tables d’Incantations Imparfaites et de Colère des dieux (#7422)', () => {
  it('chaque rangée a sa fiche, groupée par sa table, dite avec son livre', () => {
    const { items } = categoryByKey('imparfaiteRows')!;
    const groupes = ['Incantations Imparfaites Mineures (LDB)', 'Incantations Imparfaites Majeures (LDB)',
      'Incantations Imparfaites Mineures (VDM)', 'Incantations Imparfaites Majeures (VDM)',
      'Incantations Imparfaites Mineures (CRB)', 'Incantations Imparfaites Majeures (CRB)', 'Colère des dieux (LDB)', 'Complications de la magie noire (TOS)', 'Incantations Imparfaites de Grimoire (VDM)', 'Imparfaites de la Waaagh ! (TT)'];
    const attendu = catalogueDuProcessus()['miscast.json'].flatMap((t, k) => t.entries.map((r) => `${groupes[k]} › ${r.id}`));
    expect(items.map((i) => `${i.group} › ${i.id}`)).toEqual(attendu);
  });

  it('chaque table a sa fiche : ses rangées, sa gravité, et la table qu’elle remplace avec sa Condition', () => {
    const tables = catalogueDuProcessus()['miscast.json'];
    expect(categoryByKey('imparfaites')!.items.map((i) => i.id)).toEqual(tables.map((t) => t.id));
    const fiche = (id: string) => codexLookupById('imparfaites', id)!;
    const refs = (id: string) => fiche(id).sections!.flatMap((s) => s.rows).flatMap((r) => (r.t === 'ref' ? [`${r.category} › ${r.id}`] : []));
    for (const t of tables) expect(refs(t.id), t.id).toEqual([...(t.remplace?.tables ?? []).map((id) => `imparfaites › ${id}`), ...t.entries.map((r) => `imparfaiteRows › ${r.id}`)]);
    expect(fiche('miscast-colere').meta).toEqual([{ cle: 'codex.fiche.graviteDeLaTable', label: 'Gravité', value: 'Colère des dieux' }]);
    const [remplace] = fiche('miscast-mineure-vdm').sections!;
    expect(remplace).toMatchObject({ title: 'Tables remplacées', rows: [{ show: 'Incantations Imparfaites Mineures (LDB)' }, { t: 'kv', k: 'Quand', v: expect.stringContaining('Règles d\'incantation révisées (VDM)') }] });
  });

  it('une table ajoutée à id neuf se tire, et sa rangée a sa fiche et son nom', () => {
    const base = catalogueDuProcessus();
    const [mineure] = base['miscast.json'];
    const ajoutee = {
      ...mineure, id: 'table-de-fixture', label: 'Table de fixture', gravite: undefined,
      remplace: { tables: ['miscast-mineure' as const], when: { kind: 'regle' as const, rule: { id: 'magie-vdm-incantation' as const }, value: true } },
      entries: [{ id: 'rangee-de-fixture', label: 'Rangée de fixture', min: 1, max: 100, source: mineure.source }],
    };
    const cat = catalogueDeTest({ ...livreDe(base), 'miscast.json': [...base['miscast.json'], ajoutee] });
    const { rangee } = rollMiscast('mineure', 0, undefined, { tableId: ajoutee.id, roll: 42 }, cat).tirage;
    expect(rangee.id).toBe('rangee-de-fixture');
    expect(refLabel(rangee.category, { id: rangee.id }, undefined, cat)).toBe('Rangée de fixture');
    expect(codexLookupById(rangee.category, rangee.id, bibliothequeDe(cat), cat)).toMatchObject({ label: 'Rangée de fixture', group: 'Table de fixture (LDB)', sub: '1d100 01–00' });
    expect(categoryByKey(rangee.category, bibliothequeDe(cat), cat)?.items.filter((i) => i.group === 'Table de fixture (LDB)')).toHaveLength(1);
  });
});
