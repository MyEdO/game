// L'image de chaque écran sur une partie fixe, comparée au pixel (`ecart`) à sa référence, `reference/<écran>.png`, prise
// sur le navigateur épinglé à la vue 1366×768, les polices du kit commun servies avec la page (`commun.mjs`) et l'écran de combat
// sur une horloge arrêtée (`Page.clock`) : une image absente, en trop ou qui diffère de plus de `SEUIL` rend 1.
// `--poser` remplace la référence par les images de la passe.
// Usage : node projets/roguelite/recette/images.mjs <dossier> <partie-fixe.json> [--poser]
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecart } from '../../../scripts/recette/ecart.mjs';
import {
  automatiser, passer, CAPTURES,
  fenetreDuCombat,
  GESTE_DU_RECIT,
  jouerLeCombat,
  page,
  recette,
  surLaPartieFixe,
  polices,
} from './commun.mjs';

const REFERENCE = fileURLToPath(new URL('./reference', import.meta.url));
/** L'écart toléré par canal : la composition d'un calque filtré (un portrait hors de combat) varie d'une unité d'une
 *  passe à l'autre sur le même poste, mesuré sur cinq passes à la même tête (#5010) ; le dégradé doré d'une étiquette
 *  (`hameau.png`, « 900 CO »), de deux unités sur quatre pixels, dans quatre courses de file du 30/11 au 06/12 (#5041) ;
 *  le sol au pied d'un pion tombé (`combat-issue.png`, de (498, 422) à (504, 425)), de trois unités sur quatre pixels
 *  entre la file et le poste, à contenu égal, dans trois courses de file du 07/12 (#6432, #5491). */
const SEUIL = 3;
const IMAGES = join(CAPTURES, 'images');
rmSync(IMAGES, { recursive: true, force: true });
mkdirSync(IMAGES, { recursive: true });
const echecs = await recette('images', async (b, constater) => {
  const p = await page(b, [1366, 768], surLaPartieFixe());
  await p.waitForTimeout(400);
  /** L'image de l'écran, prise quand deux captures de suite sont égales (l'ouverture d'un panneau s'anime) ; un écran
   *  jamais stable est une erreur de la passe. */
  const image = async (nom) => {
    await p.mouse.move(0, 0); await polices(p); await p.waitForTimeout(300);
    let avant = await p.screenshot({ animations: 'disabled' });
    for (let t = 0; t < 20; t++) {
      await p.waitForTimeout(150);
      const apres = await p.screenshot({ animations: 'disabled' });
      if (apres.equals(avant)) return writeFileSync(join(IMAGES, `${nom}.png`), apres);
      avant = apres;
    }
    await constater(false, `${nom} : l'écran ne se stabilise pas`);
  };
  const geste = (a, id) => p.evaluate(([x, i]) => document.querySelector(`button[data-a="${x}"]${i ? `[data-id="${i}"]` : ''}`).click(), [a, id]);
  await image('hameau');
  for (const id of ['relais', 'hospice', 'salle', 'forge', 'cartographe']) { await geste('batiment', id); await image(id); await geste('fermer-panneau'); }
  await geste('chronique'); await image('chronique'); await geste('fermer-panneau');
  await geste('batiment', 'cartographe'); await p.click('[data-a="preparer"]'); await image('depart');
  await geste('fermer-panneau');
  const premier = await p.$eval('.socle-compagnie .carte', (e) => e.dataset.id);
  await geste('heros', premier);
  for (const o of ['talents', 'sorts', 'equipement']) { const t = await p.$(`[data-a="onglet"][data-k="${o}"]`); if (t) { await t.click(); await image(`fiche-${o}`); } }
  await geste('fermer-panneau'); await geste('ouvrir-depart'); await p.click('[data-a="preparer"]'); await p.click('[data-a="partir"]'); await image('expedition');
  /** L'horloge du combat, posée à un instant fixe : les images du calque d'effets tombent toujours aux mêmes instants. */
  const INSTANT_DU_COMBAT = Date.UTC(2026, 0, 1, 12);
  await p.clock.install({ time: INSTANT_DU_COMBAT });
  await p.clock.pauseAt(INSTANT_DU_COMBAT + 1000);
  await p.click('[data-a="avancer"]');
  if (await p.isVisible('#combat')) {
    await p.clock.runFor(1500); await image('combat');
    const journal = '#combat .chrome-du-combat [data-element="entite"][data-id="journal"]';
    if (await p.isVisible(journal)) { await p.click(journal); await image('combat-journal'); await p.click(journal); }
    await automatiser(p);
    for (let t = 0; t < 600 && !(await fenetreDuCombat(p)); t++) await p.clock.runFor(250);
    await image('combat-fenetre'); await p.clock.resume(); await jouerLeCombat(p);
  }
  if (await p.$('.carton')) {
    await image('recit');
    // Le combat revu depuis le carton de sa salle, en source figée, jusqu'à sa bannière, sur l'horloge arrêtée.
    if (await p.$('.carton [data-a="revoir"]')) {
      await p.clock.pauseAt(await p.evaluate(() => Date.now()) + 1000);
      await p.click('.carton [data-a="revoir"]'); await passer(p); await image('combat-issue'); await p.click(GESTE_DU_RECIT);
      await p.clock.resume();
    }
    await p.click('.carton [data-a="fermer"]');
  }
  await p.click('[data-a="rentrer"]'); await image('retour');
  await p.click('.carton [data-a="fermer"]'); await p.click('[data-a="reglages"]'); await image('menu'); await p.click('.pause [data-id="reglages"]'); await image('reglages');
  await p.click('.pause [data-piece="fermer"]'); await p.click('[data-a="reglages"]'); await p.click('.pause [data-geste="reset"]'); await image('recommencer');
});
const pngs = (dossier) => readdirSync(dossier).filter((f) => f.endsWith('.png')).sort();
if (process.argv.includes('--poser') && !echecs.length) {
  rmSync(REFERENCE, { recursive: true, force: true });
  mkdirSync(REFERENCE, { recursive: true });
  for (const f of pngs(IMAGES)) copyFileSync(join(IMAGES, f), join(REFERENCE, f));
}
const references = pngs(REFERENCE);
const ecarts = [...new Set([...pngs(IMAGES), ...references])].flatMap((f) => {
  if (!references.includes(f)) return [`${f} : sans référence`];
  if (!pngs(IMAGES).includes(f)) return [`${f} : référence sans image`];
  const { pixels, boite } = ecart(readFileSync(join(IMAGES, f)), readFileSync(join(REFERENCE, f)), { seuil: SEUIL });
  return pixels ? [`${f} : ${pixels} pixels, ${boite}`] : [];
});
console.log(`${references.length} images · écarts : ${ecarts.length ? `\n  ${ecarts.join('\n  ')}` : 'aucun'}`);
if (ecarts.length) process.exitCode = 1;
