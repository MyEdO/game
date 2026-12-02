// Le socle de la compagnie est au même rectangle sur le hameau, un service, la fiche et l'expédition ; avec sept
// héros, chacun reste atteignable (le socle défile en largeur).
// Usage : node projets/roguelite/recette/socle.mjs <dossier-des-captures> <partie-fixe.json>
import { CAPTURES, erreurs, geste, lancer, page, surLaPartieFixe, membres, reserve } from './commun.mjs';

(async () => {
  const b = await lancer();
  const p = await page(b, [1366, 768], surLaPartieFixe((e) => {
    for (let n = membres(e).length; n < 7; n++) {
      const heros = structuredClone(membres(e)[0]);
      heros.id = `${heros.id}-copie-${n}`;
      heros.label = `Héros ${n + 1}`;
      const ids = new Map(heros.items.map((o) => [o.uid, `${o.uid}-copie-${n}`]));
      for (const objet of heros.items) objet.uid = ids.get(objet.uid);
      for (const set of heros.loadouts ?? []) {
        if (set.main) set.main = ids.get(set.main);
        if (set.secondaire) set.secondaire = ids.get(set.secondaire);
      }
      reserve(e).push({ heros, lieu: null });
    }
  }));
  const rect = () => p.$eval('.socle-compagnie', (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); });
  const rects = { hameau: await rect() };
  await geste(p, 'batiment', 'forge'); rects.forge = await rect();
  const cartes = await p.$$eval('.socle-compagnie .carte', (c) => c.length);
  const defile = await p.$eval('.socle-compagnie .rang-heros', (e) => e.scrollWidth > e.clientWidth && getComputedStyle(e).overflowX !== 'hidden');
  await geste(p, 'fermer-panneau'); await p.click('.socle-compagnie .carte'); rects.fiche = await rect();
  await p.click('.scene-fixe > .croix button'); await geste(p, 'ouvrir-depart'); await p.click('[data-a="preparer"]'); await p.click('[data-a="partir"]'); rects.expedition = await rect();
  await p.screenshot({ path: `${CAPTURES}/socle-expedition.png` });
  const memes = new Set(Object.values(rects)).size === 1;
  console.log('rectangles du socle :', JSON.stringify(rects), memes ? '· identiques' : '· DIFFÉRENTS');
  console.log(`sept héros : ${cartes} cartes, défilement en largeur ${defile ? 'oui' : 'NON'}`);
  console.log('erreurs de page :', erreurs.length ? erreurs : 'aucune');
  await b.close();
  process.exit(memes && cartes === 7 && defile && !erreurs.length ? 0 : 1);
})();
