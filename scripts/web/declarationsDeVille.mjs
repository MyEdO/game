import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function declarationsDeVille(projets, projet) {
  const declaration = 'arrivees-quartiers.json';
  const sources = projet ? [projet] : readdirSync(projets, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(projets, d.name, declaration)))
    .map((d) => join(projets, d.name)).sort();
  return sources.map((source) => {
    const fichier = join(source, declaration);
    const { scenario, ville, document } = JSON.parse(readFileSync(fichier, 'utf8'));
    return { source, fichier, scenario, ville, document };
  });
}
