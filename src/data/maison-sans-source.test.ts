import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listerArbre } from '../../scripts/guards/lib/lister.mjs';
import { SANS_LIVRE_DEFINITIF, SOURCE_EN_PROFONDEUR } from './schemas/grammaire/sans-livre';

const DATA_DIR = __dirname;
const SCENES_DIR = fileURLToPath(new URL('../scenes', import.meta.url));
const lire = (dir: string, f: string): unknown => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const jsons = (dir: string): string[] => listerArbre(dir, { filtre: (rel) => rel.endsWith('.json') });

describe('provenance des documents de données', () => {
  it('le CONTENU des deux listes d’exemption est gelé (un ajout retire à un document sa provenance due)', () => {

    expect(Object.keys(SOURCE_EN_PROFONDEUR).sort()).toEqual([

      'arcane-phenomena', 'crew-test-types', 'disponibilite', 'land-cargo',
      'mass-battle', 'naval-progression', 'river-perils', 'sea-perils', 'ship-construction', 'weather',
    ]);
    expect(Object.keys(SANS_LIVRE_DEFINITIF).sort()).toEqual([
      'actions', 'ambiance', 'apparences', 'books', 'buildings', 'calendarPhases',
      'defauts-de-compilation', 'donnees.manifest', 'gabarits', 'garde-robe', 'groupes-de-place', 'groups', 'lieux-services', 'lightLevels',
      'lightTones', 'lisieres', 'materials', 'merchantFamilies', 'merchants', 'metiers-de-maison',
      'primitives.manifest', 'props',
      'raceAppearance', 'raw.manifest', 'rendus',
      'semences-de-scene', 'structureAppearance',
      'systemes.manifest', 'trains-de-vie',
    ]);

    const communes = Object.keys(SANS_LIVRE_DEFINITIF).filter((k) => k in SOURCE_EN_PROFONDEUR);
    expect(communes).toEqual([]);

  });

  it('aucun document cité en profondeur ne porte de `source` à sa racine (MyEdO/game#5914)', () => {
    expect(Object.keys(SOURCE_EN_PROFONDEUR).filter((type) => (lire(DATA_DIR, `${type}.json`) as { source?: unknown }).source !== undefined)).toEqual([]);
  });

  it('`maison` est TOUJOURS une chaîne, ou le `null` d’une variante complète — zéro drapeau booléen, à TOUTE profondeur des deux racines', () => {

    const fautifs: string[] = [];
    const walk = (n: unknown, ou: string): void => {
      if (Array.isArray(n)) return n.forEach((x, i) => walk(x, `${ou}[${i}]`));
      if (!n || typeof n !== 'object') return;
      const r = n as Record<string, unknown>;
      // `null` d'une variante COMPLÈTE dit le champ absent de l'entrée effective (#6165, #7047) : ni drapeau ni raison.
      const retireeParSaVariante = r.maison === null && /\.variants\[\d+\]$/.test(ou);
      if (r.maison !== undefined && typeof r.maison !== 'string' && !retireeParSaVariante) fautifs.push(`${ou}.maison = ${JSON.stringify(r.maison)} (${typeof r.maison})`);
      for (const [k, v] of Object.entries(r)) walk(v, `${ou}.${k}`);
    };
    for (const [dir, etiquette] of [
      [DATA_DIR, 'src/data'],
      [SCENES_DIR, 'src/scenes'],
    ] as const) {
      for (const f of jsons(dir)) {
        try {
          walk(lire(dir, f), `${etiquette}/${f}`);
        } catch {
          continue;
        }
      }
    }
    expect(fautifs, `\`maison\` doit être la RAISON en clair — un drapeau ne dit rien :\n  ${fautifs.join('\n  ')}`).toEqual([]);
  });

  it('AUCUN champ `source` de type CHAÎNE dans les deux racines de documents, hors l’auteur que nomme une op', () => {
    const fautifs: string[] = [];
    const walk = (n: unknown, ou: string): void => {
      if (Array.isArray(n)) return n.forEach((x, i) => walk(x, `${ou}[${i}]`));
      if (!n || typeof n !== 'object') return;
      const r = n as Record<string, unknown>;
      if (typeof r.source === 'string' && typeof r.op !== 'string') fautifs.push(`${ou}.source = ${JSON.stringify(r.source)}`);
      for (const [k, v] of Object.entries(r)) walk(v, `${ou}.${k}`);
    };
    for (const [dir, etiquette] of [
      [DATA_DIR, 'src/data'],
      [SCENES_DIR, 'src/scenes'],
    ] as const) {
      for (const f of jsons(dir)) {
        try {
          walk(lire(dir, f), `${etiquette}/${f}`);
        } catch {
          continue;
        }
      }
    }
    expect(fautifs, `\`source\` doit être {book,page} — une chaîne échappe à TOUT lecteur de provenance :\n  ${fautifs.join('\n  ')}`).toEqual([]);
  });
});
