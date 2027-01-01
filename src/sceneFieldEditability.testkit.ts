/** La session d'édition virtuelle des gardes d'éditabilité. */
import path from 'node:path';

export const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

/** La session d'édition virtuelle dont le verbe `editer` (`ENTREE_DE_L_AUTEUR`) appelle chaque fonction nommée de chaque module
 *  (chemin depuis la racine, sans extension) : la racine unique du crédit d'auteur. */
export const sessionQuiEdite = (appels: Record<string, string[]>) => ({
  'src/noyau/edition/gestes.ts': `${Object.entries(appels).map(([module, fonctions]) => `import { ${fonctions.join(', ')} } from './${path.posix.relative('src/noyau/edition', module)}';`).join('\n')}
declare const a: never[];
export function editer() { ${Object.values(appels).flat().map((f) => `${f}(...a);`).join(' ')} }\n`,
});
