import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('la feuille du kit', () => {
  it('chaque fichier qu’elle appelle (`url(…)`) est servi à côté d’elle', () => {
    const feuille = new URL('./kit.css', import.meta.url);
    const appels = [...readFileSync(feuille, 'utf8').matchAll(/url\(([^)"'#][^)]*)\)/g)].map((m) => m[1]);
    expect(appels.length).toBeGreaterThan(0);
    expect(appels.filter((chemin) => !existsSync(fileURLToPath(new URL(chemin, feuille))))).toEqual([]);
  });
});
