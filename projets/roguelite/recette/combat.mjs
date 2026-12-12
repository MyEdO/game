// Une mêlée nombreuse (peaux-vertes, Animosité, un chamane) jouée en entier dans l'écran vivant à ×4, en cadence `auto` :
// aucune erreur de page, l'ordre garde les héros à terre, la rencontre close rend la main à la page, que la salle soldée
// raconte au carton ; « Échap » pendant le combat ne quitte pas la rencontre ouverte. Captures en cours de combat, un
// héros à terre si possible, à 1280 × 720 et 1920 × 1080.
// Usage : node projets/roguelite/recette/combat.mjs <dossier-des-captures> <partie-fixe.json>
import { automatiser, CAPTURES, erreurs, fenetreDuCombat, jouerLeCombat, lancer, page, recharger, surLaPartieFixe, contenu } from './commun.mjs';

const fixe = surLaPartieFixe();
const b = await lancer();
const echecs = [];
const constater = (ok, quoi) => { console.log(ok ? '✓' : '✗', quoi); if (!ok) echecs.push(quoi); };
for (const [l, h] of [[1280, 720], [1920, 1080]]) {
  let p = await page(b, [l, h], fixe);
  for (const a of ['ouvrir-depart', 'preparer', 'partir']) await p.evaluate((x) => document.querySelector(`[data-a="${x}"]`).click(), a);
  p = await recharger(p, (e) => {
    const s = contenu(e).expedition.salles[contenu(e).expedition.index];
    s.type = 'combat';
    s.ennemis = ['orc', 'orc', 'gobelin', 'gobelin', 'gobelin', 'chamane-gobelin-des-forets'];
  }, '[data-a="avancer"]');
  await p.click('[data-a="avancer"]');
  await p.waitForSelector('#combat:not([hidden])');
  await automatiser(p, 4);
  let capture = false;
  for (let t = 0; t < 600 && await p.isVisible('#combat'); t++) {
    if (!capture && await p.$('.ordre li.hors')) { capture = true; await p.screenshot({ path: `${CAPTURES}/combat-a-terre-${l}.png` }); }
    const fenetre = await fenetreDuCombat(p);
    if (fenetre) await fenetre.click();
    await p.waitForTimeout(250);
  }
  if (!capture) await p.screenshot({ path: `${CAPTURES}/combat-fin-${l}.png` });
  constater(await p.isHidden('#combat'), `${l} : la mêlée jouée en entier rend la main à la page`);
  constater(await p.isVisible('.carton [data-a="fermer"]'), `${l} : la salle soldée se raconte au carton`);
  await p.context().close();
}
// Échap pendant le combat : la rencontre reste ouverte, jouée ensuite jusqu'à son issue.
const p = await page(b, [1366, 768], fixe);
for (const a of ['ouvrir-depart', 'preparer', 'partir', 'avancer']) await p.evaluate((x) => document.querySelector(`[data-a="${x}"]`).click(), a);
if (await p.isVisible('#combat')) {
  await p.click('#combat [popovertarget="menu-du-combat"]:not([popovertargetaction])');
  await p.keyboard.press('Escape');
  constater(await p.isHidden('#menu-du-combat') && await p.isVisible('#combat'), 'Échap referme le menu du combat');
  await p.keyboard.press('Escape');
  constater(await p.isVisible('#combat'), 'Échap pendant le combat ne quitte pas la rencontre ouverte');
  constater(await jouerLeCombat(p), 'la rencontre jouée ensuite rend la main à la page');
}
await b.close();
console.log(echecs.length ? `${echecs.length} échec(s)` : 'combat complet', '· erreurs de page :', erreurs.length ? erreurs : 'aucune');
process.exit(echecs.length || erreurs.length ? 1 : 0);
