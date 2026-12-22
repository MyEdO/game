/** LE PILOTE DU BANC DES MODÈLES : la ville du banc (`villeDEssai`, `src/scenes/villes/banc.ts`) montée par la planche
 *  d'immersion construite (`dist/immersion`, `node hotes/pions/immersion/construire.mjs`), servie seule par
 *  `pageServie`, qui substitue la ville du banc et l'index des villes ; le navigateur épinglé sur la carte graphique.
 *  Pour chaque variante qui a un exemplaire : la façade (œil à hauteur de personnage face au côté `exemplaire.facade`),
 *  le trois-quarts (45°, même distance) et le toit en plongée (45°) du modèle de base, puis la façade de chaque
 *  déclinaison. Chaque secteur (modèle de base ou déclinaison) est monté seul, une page par secteur : la ville du banc
 *  réduite à lui, si bien qu'aucun modèle voisin ne masque ses vues. Rien n'est écrit hors de `<sortie>`.
 *  Commande : `npm run banc:modeles -- <sortie> [id…]`. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lancerLeNavigateurEpingle, pageServie } from '../recette/navigateur.mjs';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { sceneMetresPerTile } from '../../src/geometry/grid';
import { ID_DU_BANC, variantesDuBanc, villeDEssai } from '../../src/scenes/villes/banc';
import type { VueDeLOeil } from '../../hotes/immersion/immersion';

const [sortie, ...ids] = process.argv.slice(2);
if (!sortie) throw new Error('Usage : npm run banc:modeles -- <sortie> [id…]');
const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const PLANCHE = join(RACINE, 'dist/immersion');
const GPU = ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu'];
const VUE: [number, number] = [1280, 800];
const OEIL_DE_PERSONNAGE_M = 1.7;
/** Demi-tangentes du champ de l'œil (75° en hauteur, `CHAMP_DE_L_OEIL`), en hauteur et en largeur à la vue `VUE`. */
const DEMI_TAN_V = Math.tan((75 / 2) * Math.PI / 180);
const DEMI_TAN_H = DEMI_TAN_V * (VUE[0] / VUE[1]);

const cat = catalogueDuProcessus();
const m = sceneMetresPerTile(cat['semences-de-scene.json']);
const ville = villeDEssai(cat, ids.length ? ids : undefined);
const villes = { ...JSON.parse(readFileSync(join(PLANCHE, 'vues/villes.json'), 'utf8')), [ID_DU_BANC]: { base: `villes/${ID_DU_BANC}`, label: ville.label, releve: false } };

type Point = { x: number; y: number };
const degres = (r: number) => (r * 180) / Math.PI;
/** Le lacet qui regarde de `de` vers `vers`, en cases : 0 vers −y, 90 vers +x (`poseDeLaVue`). */
const lacetVers = (de: Point, vers: Point) => degres(Math.atan2(vers.x - de.x, -(vers.y - de.y)));

type Secteur = (typeof ville.secteurs)[number];

/** Par secteur, ses vues par nom de capture : les trois du modèle de base, la façade d'une déclinaison. */
function vuesDuBanc(): [Secteur, [string, VueDeLOeil][]][] {
  const parSecteur: [Secteur, [string, VueDeLOeil][]][] = [];
  for (const entree of cat['modeles-de-batiment.json']) {
    for (const { id, declinaison, exemplaire } of variantesDuBanc(entree)) {
      const secteur = ville.secteurs.find((s) => s.id === id);
      if (!secteur) continue;
      const emprises = secteur.emprises as { contour: Point[]; batisseur: { h: number } }[];
      const points = emprises.flatMap((e) => e.contour);
      const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
      const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
      const largeurM = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * m;
      const hauteurM = Math.max(...emprises.map((e) => e.batisseur.h));
      const distanceM = 1.3 * Math.max(hauteurM / (2 * DEMI_TAN_V), largeurM / (2 * DEMI_TAN_H), 4) + largeurM / 2;
      const contour = emprises[exemplaire.facade.piece].contour;
      const a = contour[exemplaire.facade.cote], b = contour[(exemplaire.facade.cote + 1) % contour.length];
      const milieu = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      let n = { x: (b.y - a.y) / l, y: -(b.x - a.x) / l };
      const dedans = { x: contour.reduce((s, p) => s + p.x, 0) / contour.length, y: contour.reduce((s, p) => s + p.y, 0) / contour.length };
      if (n.x * (milieu.x - dedans.x) + n.y * (milieu.y - dedans.y) < 0) n = { x: -n.x, y: -n.y };
      const d = distanceM / m;
      const tangage = degres(Math.atan2(hauteurM / 2 - OEIL_DE_PERSONNAGE_M, distanceM));
      const facade = { x: milieu.x + n.x * d, y: milieu.y + n.y * d };
      const vues: [string, VueDeLOeil][] = [];
      parSecteur.push([secteur, vues]);
      vues.push([`${secteur.id}-facade`, { nom: '', regard: 'immersion', case: facade, lacet: lacetVers(facade, milieu), tangage, oeilM: OEIL_DE_PERSONNAGE_M }]);
      if (declinaison) continue;
      const c = Math.SQRT1_2, biais = { x: c * n.x - c * n.y, y: c * n.x + c * n.y };
      const troisQuarts = { x: centre.x + biais.x * d, y: centre.y + biais.y * d };
      vues.push([`${secteur.id}-trois-quarts`, { nom: '', regard: 'immersion', case: troisQuarts, lacet: lacetVers(troisQuarts, centre), tangage, oeilM: OEIL_DE_PERSONNAGE_M }]);
      const toit = { x: centre.x + n.x * d, y: centre.y + n.y * d };
      vues.push([`${secteur.id}-toit`, { nom: '', regard: 'immersion', case: toit, lacet: lacetVers(toit, centre), tangage: -45, oeilM: distanceM + hauteurM / 2 }]);
    }
  }
  return parSecteur;
}

mkdirSync(sortie, { recursive: true });
const navigateur = await lancerLeNavigateurEpingle({ args: GPU });
const erreurs: string[] = [], echecs: string[] = [];
const releve: { bundle: string[]; rendu?: string; captures: string[]; erreurs: string[]; echecs: string[] } = { bundle: [], captures: [], erreurs, echecs };
try {
  for (const [secteur, vues] of vuesDuBanc()) {
    const p = await pageServie(navigateur, {
      sortie: PLANCHE, origine: 'http://banc.modeles', erreurs, echecs, chemin: `/index.html?scenario=${ID_DU_BANC}`,
      reponses: { [`/villes/${ID_DU_BANC}/ville.json`]: JSON.stringify({ ...ville, secteurs: [secteur] }), '/vues/villes.json': JSON.stringify(villes) },
    }, VUE, {}, 'body[data-pret="oui"] canvas');
    if (!releve.rendu) {
      releve.bundle = await p.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname).filter((n) => n.endsWith('.js')));
      releve.rendu = await p.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const info = gl?.getExtension('WEBGL_debug_renderer_info');
        return info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'inconnu';
      });
    }
    for (const [nom, vue] of vues) {
      await p.evaluate((v) => (globalThis as unknown as { immersion: { poser(v: unknown): void } }).immersion.poser(v), vue);
      await p.evaluate(() => new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(fin))));
      const chemin = join(resolve(sortie), `${nom}.png`);
      await p.screenshot({ path: chemin });
      releve.captures.push(chemin);
    }
    await p.context().close();
  }
} finally {
  await navigateur.close();
}
writeFileSync(join(sortie, 'releve.json'), JSON.stringify(releve, null, 2));
console.log(`bundle : ${releve.bundle.join(' ')}\nrendu : ${releve.rendu}\ncaptures : ${releve.captures.length}\nerreurs de page : ${erreurs.length}\néchecs : ${echecs.length}`);
for (const e of [...erreurs, ...echecs]) console.log(`  ${e}`);
process.exitCode = erreurs.length || echecs.length ? 1 : 0;
