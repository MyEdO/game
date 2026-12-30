/** Une page de projet pose les feuilles du kit et celles des pions ensemble (`scripts/web/construire-une-page.mjs`) : une
 *  classe ne se règle sans situation que dans une des deux couches. MyEdO/game#7160 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { reglesCss } from '../../scripts/guards/lib/cssCouches.mjs';
import { listerArbre } from '../../scripts/guards/lib/lister.mjs';

const lire = (fichier: string) => readFileSync(fichier, 'utf8');
const feuillesDe = (couche: 'kit' | 'pions' | 'ancien') => listerArbre(`hotes/${couche}`, { filtre: (rel: string) => rel.endsWith('.css') }).map((rel) => `${couche}/${rel}`);
/** Les classes que `feuilles` règlent sans les situer sous une autre : `.a`, `.a.etat`, `.a[data-jeu]`. */
const classesReglees = (feuilles: readonly string[]) =>
  new Set(feuilles.flatMap((f) => reglesCss(lire(`hotes/${f}`)).flatMap((r) => r.selecteurs)).flatMap((s) => /^\.([\w-]+)[^\s>+~]*$/.exec(s)?.[1] ?? []));

it('aucune classe réglée à la fois par le kit et par les pions : l’une changerait l’autre sur la même page', () => {
  const page = lire('scripts/web/construire-une-page.mjs');
  const kit = classesReglees(feuillesDe('kit')), desPions = classesReglees(feuillesDe('pions').filter((f) => page.includes(`'../${f}'`)));
  expect([kit.size > 100, desPions.size > 30], 'les deux couches se lisent').toEqual([true, true]);
  expect([...desPions].filter((c) => kit.has(c))).toEqual([]);
});

/** `s` coupé là où `ici` le dit, hors de toute parenthèse et de tout crochet. */
const couper = (s: string, ici: RegExp): string[] => {
  const parts = [''];
  let profondeur = 0;
  for (const c of s) {
    if (')]'.includes(c)) profondeur -= 1;
    if (!profondeur && ici.test(c)) parts.push('');
    else parts[parts.length - 1] += c;
    if ('(['.includes(c)) profondeur += 1;
  }
  return parts.map((p) => p.trim()).filter(Boolean);
};
/** Le bout du sélecteur `s` désigne-t-il n'importe quel élément : ni balise, ni classe, ni id, ni attribut. */
const viseTout = (s: string): boolean => {
  const bout = couper(s, /[\s>+~]/).pop()!;
  const choix = /:(?:is|where)\((.*)\)/.exec(bout);
  if (choix) return couper(choix[1], /,/).some(viseTout);
  return !/[\w.#[]/.test(bout.replace(/:[\w-]+(\(.*\))?/g, ''));
};

it('aucune règle ne vise tout élément sous un `:has()` : Chromium y recalcule le style de la page entière à chaque nœud posé. MyEdO/game#5982', () => {
  const fautives = (['kit', 'pions', 'ancien'] as const).flatMap(feuillesDe).flatMap((f) => reglesCss(lire(`hotes/${f}`)).flatMap((r) => r.selecteurs)
    .filter((s: string) => couper(s, /[\s>+~]/).slice(0, -1).some((c) => c.includes(':has(')) && viseTout(s)).map((s: string) => `${f} ${s}`));
  expect([viseTout('.a:has(>.b)>*'), viseTout('.a>:is(.b,.c+:not(.d))'), viseTout('.a>:is(.b,li:first-child)')]).toEqual([true, true, false]);
  expect(fautives).toEqual([]);
});

it('un écran en scène ne nomme sa couleur qu’au thème (`--gs-*`), hors le noir et le blanc de ses ombres et de ses filets. MyEdO/game#7875', () => {
  const enDur = (css: string) => css.replace(/url\("[^"]*"\)/g, '').replace(/--gs-[\w-]+:[^;}]*/g, '').match(/#[0-9a-f]{3,8}\b(?=[^{}]*\})/gi)?.filter((c) => !/^#(0{3}[0-9a-f]?|0{6}(?:..)?|f{3}[0-9a-f]?|f{6}(?:..)?)$/i.test(c)) ?? [];
  expect(enDur('.a { --gs-or: #e9b757; color: #e9b757; border-color: #ffffff1c; box-shadow: 0 0 1px #000a; }')).toEqual(['#e9b757']);
  expect(['piecesDeScene', 'grandeScene', 'pauseDeScene', 'fenetresDeScene', 'accueilDeScene', 'compendiumDeScene'].flatMap((f) => enDur(lire(`hotes/kit/${f}.css`)).map((c) => `${f} ${c}`))).toEqual([]);
});
