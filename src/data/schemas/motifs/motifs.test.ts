/**
 * Le registre des motifs de carte (`src/data/schemas/motifs/defs`, #5627) : des symboles en variantes figées que l'hôte
 * trace aux teintes du thème, les jetons `--carte-*` de `hotes/kit/jetons.css` (#5626).
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DESSINS_DES_MOTIFS } from '.';
import { FAMILLES_DE_MOTIFS } from './_registry.generated';

describe('le registre des motifs de carte', () => {
  const dessins = Object.entries(DESSINS_DES_MOTIFS);
  const motifs = FAMILLES_DE_MOTIFS.flat();

  it('aucun dessin, style ni fond ne porte de couleur en dur : `fill`, `stroke` et `stop-color` nomment un jeton `var(--carte-…)` ou un dégradé', () => {
    expect(dessins.length).toBeGreaterThan(0);
    const styles = motifs.flatMap((m) => ('style' in m ? [[m.id, m.style] as const] : m.nature === 'seme' ? [[m.id, m.fond] as const] : []));
    for (const [cle, svg] of [...dessins, ...styles]) {
      for (const m of svg.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) expect(m[1], `${cle} : ${m[0]}`).toMatch(/^(none|var\(--carte-[a-z0-9-]+\)|url\(#[a-z0-9-]+\))$/);
    }
  });

  it('l’id d’un dégradé commence par la clé de sa variante (`/` en `-`), qui seule le nomme : les motifs se sèment sans se croiser', () => {
    for (const [cle, svg] of dessins) {
      const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      for (const id of ids) expect(id.startsWith(cle.replace(/\//g, '-')), `${cle} : ${id}`).toBe(true);
      expect([...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]).filter((id) => !ids.includes(id)), `${cle} : un dégradé nommé sans être défini`).toEqual([]);
    }
  });

  it('chaque groupe ouvert se ferme', () => {
    for (const [cle, svg] of dessins) expect(svg.match(/<g[\s>]/g)?.length ?? 0, cle).toBe(svg.match(/<\/g>/g)?.length ?? 0);
  });

  it('un id `famille/nom` en kebab-case, unique ; au moins une variante par motif semé ou symbole, un style par aplat ou tracé ; un motif semé, une taille positive et un fond', () => {
    for (const m of motifs) {
      expect(m.id, m.id).toMatch(/^[a-z]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/);
      if ('variantes' in m) expect(m.variantes.length, m.id).toBeGreaterThan(0);
      else expect(m.style, m.id).not.toBe('');
      if (m.nature === 'seme') expect([m.taille > 0, m.fond], m.id).toEqual([true, expect.stringMatching(/^fill="var\(--carte-[a-z0-9-]+\)"/)]);
    }
    expect(new Set(motifs.map((m) => m.id)).size).toBe(motifs.length);
  });

  it('les variantes sont figées : un second processus, `Math.random` empoisonné, charge le registre et le redonne à l’identique', () => {
    const registre = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'index.ts')).href;
    const code = `Math.random = () => { throw new Error('Math.random'); }; const { DESSINS_DES_MOTIFS } = await import(${JSON.stringify(registre)}); console.log(JSON.stringify(DESSINS_DES_MOTIFS));`;
    const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    expect(r.status, r.stderr).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual(DESSINS_DES_MOTIFS);
  }, 60_000);
});
