import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { listProdFiles } from '../../../scripts/guards/lib/fieldConsumers.mjs';

/** Un type de dataset s'infère de son schéma (`EntreeDe`, `DatasetDe`) : aucune interface ne le redit. #2926 */
const COPIE = /\b(?:[Mm]iroir|[Rr]eflet)(?: \p{L}+)?\s*(?:\*\s*)?(?:de|du)\s*(?:\*\s*)?(?:l'interface )?`\p{Lu}\w*`/u;
const INTERFACE_DE_DATASET = /^export interface \w+(?:Data|Def)\b/m;

const fautes = (textes: readonly (readonly [string, string])[], motif: RegExp): string[] =>
  textes.flatMap(([rel, texte]) => (motif.exec(texte) ?? []).map((m) => `${rel} : ${m}`));
const lire = (dossier: string): [string, string][] => listProdFiles(dossier).map((f) => [f, readFileSync(f, 'utf8')]);

describe('types de dataset dérivés de leur schéma', () => {
  it('aucun schéma ne se dit la copie d’un type', () => {
    expect(fautes(lire('src/data/schemas'), COPIE)).toEqual([]);
  });
  it('aucune interface de dataset n’est écrite à la main', () => {
    expect(fautes(lire('src/data').filter(([f]) => /(?:index|\.types)\.ts$/.test(f)), INTERFACE_DE_DATASET)).toEqual([]);
  });
  it('mord sur chaque forme', () => {
    const banc = (texte: string): [string, string][] => [['banc.ts', texte]];
    for (const texte of ['/** miroir de `GroupData` */', '/** Reflet FIDÈLE de `MerchantArchetypeDef` */', '/** miroir strict de\n * `LocationData` */', "/** miroir de l'interface `PropData` */"])
      expect(fautes(banc(texte), COPIE), texte).toHaveLength(1);
    expect(fautes(banc('export interface TrappingData {'), INTERFACE_DE_DATASET)).toHaveLength(1);
  });
});
