/** `ecartsAuxValidees` rend les états validés dont le rendu manque ou a changé ; chaque entrée de `cibles/validees.json`
 *  porte sa date, son empreinte et le lien de l'accord (#6286). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ecartsAuxValidees, MAQUETTES_VALIDEES } from './validees.mjs';

describe('maquettes validées (#6286)', () => {
  const validees = { 'a-x': { empreinte: 'e1' }, 'a-y': { empreinte: 'e2' }, 'b-z': { empreinte: 'e3' } };
  it('rend les états dont le rendu manque ou diffère, seulement eux', () => {
    const rendus: Record<string, string> = { 'a-x': 'e1', 'a-y': 'autre' };
    expect(ecartsAuxValidees(validees, (nom: string) => rendus[nom])).toEqual(['a-y', 'b-z']);
    expect(ecartsAuxValidees(validees, (nom: string) => validees[nom as keyof typeof validees].empreinte)).toEqual([]);
  });
  it('chaque état validé porte sa date, son empreinte et le lien daté de l’accord de Clément', () => {
    const registre = JSON.parse(readFileSync(MAQUETTES_VALIDEES, 'utf8')) as Record<string, Record<string, string>>;
    for (const [nom, v] of Object.entries(registre)) {
      expect(Object.keys(v).sort(), nom).toEqual(['accord', 'date', 'empreinte']);
      expect(v.date, nom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(v.empreinte, nom).toMatch(/^[0-9a-f]{64}$/);
      expect(v.accord, nom).toMatch(/^https:\/\/github\.com\/MyEdO\/game\/(issues|pull)\/\d+#issuecomment-\d+$/);
    }
  });
});
