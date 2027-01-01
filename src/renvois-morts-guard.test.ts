import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { corpusDesGardes, PERIMETRE_DES_GARDES } from '../scripts/guards/lib/commentPoison.mjs';
import { jugeDesRenvois } from '../scripts/guards/lib/renvoisMorts.mjs';
import { readCorpus } from '../scripts/guards/lib/sourceCorpus.mjs';

/** GARDE (#6262) : aucun commentaire ne nomme un fichier de script que l'arbre n'a pas (`jugeDesRenvois`). Tolérance
 *  zéro, sans stock. Angles morts : un symbole renommé, un fichier `.js`, un fichier disparu que le code nomme encore. */
const COMMENTAIRE = (texte: string) => `// ${texte}\nconst x = 1;`;

describe('garde — renvoi mort vers un fichier de script', () => {
  const juge = jugeDesRenvois({
    chemins: ['src/noyau/etape.ts', 'src/noyau/deplacement/index.ts', 'scripts/outil.mjs'],
    corpus: [{ text: "ecrire('sortie.mjs'); // nommé en commentaire : fantome.ts" }],
    estInstalle: (paquet) => paquet === 'zod' || paquet === '@portee/paquet',
  });
  const cites = (texte: string) => juge('src/noyau/tour.ts', COMMENTAIRE(texte)).map((x) => x.detail.split(' ')[2]);

  it('cas plantés : le fichier disparu, par son chemin, son nom seul ou son chemin relatif', () => {
    expect(cites('voir `src/noyau/combat.ts`')).toEqual(['src/noyau/combat.ts']);
    expect(cites('voir Ecran.tsx et `./etape-ancienne.ts`')).toEqual(['Ecran.tsx', './etape-ancienne.ts']);
    expect(cites('voir `src/state/etape.ts`, un autre dossier')).toEqual(['src/state/etape.ts']);
    expect(cites('voir fantome.ts, que nul code ne nomme')).toEqual(['fantome.ts']);
  });

  it('vivent : le fichier de l’arbre, sa fin de chemin, le paquet installé, le fichier que le code nomme, le `.js`', () => {
    expect(cites('`src/noyau/etape.ts`, `noyau/etape.ts`, `etape.ts`, `./etape.ts`, `../../scripts/outil.mjs`')).toEqual([]);
    expect(cites('`zod/v4/core.d.ts`, `node_modules/zod/index.d.ts`, `@portee/paquet/x.mts`, `sortie.mjs`, `page.js`')).toEqual([]);
    expect(cites('un gabarit `<nom>.ts`, un motif `*.test.ts`')).toEqual([]);
  });

  it('le CODE ne se juge pas', () => {
    expect(juge('src/x.ts', "const s = 'src/disparu.ts';")).toEqual([]);
  });

  it('aucun commentaire du dépôt ne nomme un fichier de script absent', () => {
    const racine = process.cwd();
    const corpus = corpusDesGardes();
    const serveur = readCorpus(['server/src'], { exts: PERIMETRE_DES_GARDES.extensions, tests: true });
    const morts = jugeDesRenvois({ chemins: [...corpus, ...serveur].map((f) => f.rel), corpus, estInstalle: (paquet) => existsSync(join(racine, 'node_modules', paquet)) });
    const fautes = corpus.flatMap(({ rel, text }) => morts(rel, text).map((x) => `${rel}:${x.line} ${x.detail}`));
    expect(fautes, `Renvoi(s) mort(s) — nommer le fichier ou le symbole vivant, ou retirer le renvoi :\n${fautes.join('\n')}`).toEqual([]);
  });
});
