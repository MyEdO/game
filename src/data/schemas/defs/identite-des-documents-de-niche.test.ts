/**
 * #1667 B3a — les champs d'identité des documents de niche ne se dupliquent pas : le couple (`jeu`,
 * `localisation`) de `criticals.json`, clé de recherche de `critiqueDoc`, est unique au parse.
 */
import { describe, expect, it } from 'vitest';
import { schema as schemaCritiques } from './combat/criticals';
import { schema as schemaMiscast } from './magie/miscast';
import { CRITIQUE_DOCS } from '../../criticals';
import { versDisque } from '../grammaire/prose';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }): string =>
  r.success ? '' : r.error!.issues.map((i) => i.message).join(' ');

describe('identité des documents de niche (#1667 B3a)', () => {
  it('les documents réels parsent', () => {
    const cat = catalogueDuProcessus();
    expect(messages(parserSousCatalogue(schemaMiscast, versDisque(cat['miscast.json']), cat))).toBe('');
    expect(messages(parserSousCatalogue(schemaCritiques, versDisque(CRITIQUE_DOCS), catalogueDuProcessus()))).toBe('');
  });

  it('criticals.json : deux documents au même (`jeu`, `localisation`) sont refusés, les deux ids nommés', () => {
    const docs = versDisque(CRITIQUE_DOCS);
    const [premier, second] = docs;
    second.localisation = premier.localisation;
    const r = parserSousCatalogue(schemaCritiques, docs, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(messages(r)).toContain(`« ${premier.id} » et « ${second.id} »`);
  });
});
