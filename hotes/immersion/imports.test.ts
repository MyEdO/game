import { expect, it } from 'vitest';
import { clotureDImports, type Arc } from '../../scripts/guards/lib/importGraph.mjs';
import { listerArbre } from '../../scripts/guards/lib/lister.mjs';

/** Le premier tour d'imports parmi les `arcs`, ou rien : une constante lue dans un tour y vaut `undefined`. */
function tour(arcs: ReadonlyMap<string, readonly string[]>): string[] | undefined {
  const sains = new Set<string>();
  const suivre = (module: string, chemin: string[]): string[] | undefined => {
    if (chemin.includes(module)) return [...chemin.slice(chemin.indexOf(module)), module];
    if (sains.has(module)) return undefined;
    for (const cible of arcs.get(module) ?? []) { const trouve = suivre(cible, [...chemin, module]); if (trouve) return trouve; }
    sains.add(module);
    return undefined;
  };
  for (const module of arcs.keys()) { const trouve = suivre(module, []); if (trouve) return trouve; }
  return undefined;
}

it('voit un tour', () => expect(tour(new Map([['a', ['b']], ['b', ['c']], ['c', ['b']]]))).toEqual(['b', 'c', 'b']));

for (const dossier of ['hotes/immersion', 'hotes/pions']) it(`les modules de ${dossier} ne s’importent pas en rond`, () => {
  const modules = listerArbre(dossier, { filtre: (f: string) => f.endsWith('.ts') && !/\.(test|testkit|d)\.ts$/.test(f) }).map((f) => `${dossier}/${f}`);
  const cache = new Map<string, Arc[] | null>();
  clotureDImports(modules, { cache, typesEffaces: true, dynamiques: false, retenir: (abs: string) => abs.includes(`/${dossier}/`) });
  expect(tour(new Map([...cache].map(([module, arcs]) => [module, (arcs ?? []).filter((a) => a.nature !== 'dynamique').map((a) => a.cible)])))).toBeUndefined();
});
