/** Une page de projet pose les feuilles du kit et celles des pions ensemble (`scripts/web/construire-une-page.mjs`) : une
 *  classe ne se règle sans situation que dans une des deux couches. MyEdO/game#7160 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { reglesCss } from '../../scripts/guards/lib/cssCouches.mjs';
import { listerArbre } from '../../scripts/guards/lib/lister.mjs';

const lire = (fichier: string) => readFileSync(fichier, 'utf8');
const feuillesDe = (couche: 'kit' | 'pions') => listerArbre(`hotes/${couche}`, { filtre: (rel: string) => rel.endsWith('.css') }).map((rel) => `${couche}/${rel}`);
/** Les classes que `feuilles` règlent sans les situer sous une autre : `.a`, `.a.etat`, `.a[data-jeu]`. */
const classesReglees = (feuilles: readonly string[]) =>
  new Set(feuilles.flatMap((f) => reglesCss(lire(`hotes/${f}`)).flatMap((r) => r.selecteurs)).flatMap((s) => /^\.([\w-]+)[^\s>+~]*$/.exec(s)?.[1] ?? []));

it('aucune classe réglée à la fois par le kit et par les pions : l’une changerait l’autre sur la même page', () => {
  const page = lire('scripts/web/construire-une-page.mjs');
  const kit = classesReglees(feuillesDe('kit')), desPions = classesReglees(feuillesDe('pions').filter((f) => page.includes(`'../${f}'`)));
  expect([kit.size > 100, desPions.size > 50], 'les deux couches se lisent').toEqual([true, true]);
  expect([...desPions].filter((c) => kit.has(c))).toEqual([]);
});
