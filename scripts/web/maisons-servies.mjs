// Les maisons des scènes d'une page (`Scene.emprises` du paquet `<id>-projet.json` de son projet), dessinées à sa construction : le module
// `hotes/pions/maisonsServies.json`, vide au dépôt, en porte les dessins, que la page demande au premier plateau qui en montre une
// (`complement/completer.ts`). MyEdO/game#5217
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs';
import { MARQUE } from './complements.mjs';

const COMPLETER = fileURLToPath(new URL('complement/completer.ts', import.meta.url));
const SERVIES = /\/hotes\/pions\/maisonsServies\.json$/;

/** Le greffon qui sert les maisons du projet `racine`. @param {string} racine @returns {import('vite').Plugin} */
export function maisonsServies(racine) {
  return {
    name: 'maisons-servies',
    enforce: 'pre',
    async transform(_code, id) {
      if (!SERVIES.test(id)) return undefined;
      const scenes = readdirSync(racine).filter((f) => f.endsWith('-projet.json')).flatMap((f) => JSON.parse(readFileSync(join(racine, f), 'utf8')).scenes ?? []);
      if (!scenes.some((s) => s.emprises?.length)) return undefined;
      const { catalogueDuProcessus, maisonsDesScenes } = await chargerAssets(["export { maisonsDesScenes } from '/hotes/pions/batisDuPlateau.ts';", "export { catalogueDuProcessus } from '/src/data/catalogueDuProcessus.ts';"]);
      const fichier = this.emitFile({ type: 'asset', name: 'maisons.json', source: JSON.stringify([maisonsDesScenes(scenes, catalogueDuProcessus())]) });
      return {
        code: `import { completer } from ${JSON.stringify(COMPLETER)};\nexport default /* @__PURE__ */ completer({ maisons: ${JSON.stringify(MARQUE)} }, ${JSON.stringify(MARQUE)}, import.meta.ROLLUP_FILE_URL_${fichier});`,
        map: null, moduleType: 'js',
      };
    },
  };
}
