// Une mêlée nombreuse (peaux-vertes, Animosité, un chamane) jouée en entier dans l'écran vivant à ×4, en cadence `auto` :
// aucune erreur de page, la rencontre close rend la main à la page, que la salle soldée
// raconte au carton ; « Échap » pendant le combat ouvre son menu, sans quitter la rencontre ouverte. Captures en cours de combat, un
// héros à terre si possible, à 1280 × 720 et 1920 × 1080 ; à 390 × 844, rien ne déborde en largeur ; chaque combat s'ouvre
// sur le groupe entier, et une défaite montre au téléphone son ruban et le geste qui en sort (MyEdO/game#7160).
// Usage : node projets/roguelite/recette/combat.mjs <dossier-des-captures> <partie-fixe.json>
import {
  automatiser,
  CAPTURES,
  fenetreDuCombat,
  geste,
  GESTE_DU_RECIT,
  jouerLeCombat,
  membres,
  page,
  passer,
  presserSilEst,
  recette,
  recharger,
  surLaPartieFixe,
  contenu,
} from './commun.mjs';

const fixe = surLaPartieFixe();
await recette('combat', async (b, constater) => {
  /** Les héros que l'ouverture du combat laisse hors de vue : hors de l'écran, ou sous l'ordre du tour ou la fenêtre. */
  const herosCaches = (p) => p.evaluate(() => {
    const devant = [...document.querySelectorAll('#combat :is(#ordre, .main #jet, .main .fenetre-nue > .cadre)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    return [...document.querySelectorAll('#combat .pion.camp-heros .corps')].filter((e) => {
      const r = e.getBoundingClientRect(), [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      return x < 0 || y < 0 || x > innerWidth || y > innerHeight || devant.some((d) => x > d.left && x < d.right && y > d.top && y < d.bottom);
    }).length;
  });
  for (const [l, h] of [[1280, 720], [1920, 1080]]) {
    let p = await page(b, [l, h], fixe);
    for (const a of ['ouvrir-depart', 'preparer', 'partir']) await p.evaluate((x) => document.querySelector(`[data-a="${x}"]`).click(), a);
    p = await recharger(p, (e) => {
      const s = contenu(e).expedition.salles[contenu(e).expedition.index];
      s.type = 'combat';
      s.ennemis = ['orc', 'orc', 'gobelin', 'gobelin', 'gobelin', 'chamane-gobelin-des-forets'];
    }, '[data-a="avancer"]');
    await p.click('[data-a="avancer"]');
    await p.waitForSelector('#combat .main [data-jeu]:enabled');
    await constater(!await herosCaches(p), `${l} : le combat s'ouvre sur le groupe entier, que rien ne couvre`);
    await automatiser(p, 4);
    let capture = false;
    for (let t = 0; t < 600 && await p.isVisible('#combat'); t++) {
      if (!capture && await p.$('.pion.gisant.camp-heros')) { capture = true; await p.screenshot({ path: `${CAPTURES}/combat-a-terre-${l}.png` }); }
      const fenetre = await fenetreDuCombat(p);
      if (fenetre) await fenetre.click();
      await p.waitForTimeout(250);
    }
    if (!capture) await p.screenshot({ path: `${CAPTURES}/combat-fin-${l}.png` });
    await constater(await p.isHidden('#combat'), `${l} : la mêlée jouée en entier rend la main à la page`);
    await constater(await p.isVisible('.carton [data-a="fermer"]'), `${l} : la salle soldée se raconte au carton`);
    await p.context().close();
  }
  // Échap pendant le combat ouvre son menu ou le referme : la rencontre reste ouverte, jouée ensuite jusqu'à son issue.
  const p = await page(b, [1366, 768], fixe);
  for (const a of ['ouvrir-depart', 'preparer', 'partir', 'avancer']) await p.evaluate((x) => document.querySelector(`[data-a="${x}"]`).click(), a);
  if (await p.isVisible('#combat')) {
    await p.click('#combat .combat-tete [data-geste="menu"]');
    await constater(await p.isVisible('#combat .pause [data-piece="entrees"]'), 'le rond du combat ouvre le menu de la partie');
    await p.keyboard.press('Escape');
    await constater(await p.isHidden('#combat .pause') && await p.isVisible('#combat'), 'Échap referme le menu du combat');
    await p.keyboard.press('Escape');
    await constater(await p.isVisible('#combat .pause [data-piece="entrees"]'), 'Échap pendant le combat ouvre son menu, sans quitter la rencontre ouverte');
    await p.keyboard.press('Escape');
    await constater(await jouerLeCombat(p), 'la rencontre jouée ensuite rend la main à la page');
  }
  // À 390 × 844 (#7166) : le chrome du combat et le tour de l'actif passent dans le flux de leur scène (la règle des scènes fixes du
  // kit, `ecran.css`), rien ne déborde en largeur, ni la page, ni l'écran du combat, ni l'une de ses deux scènes ; les gestes
  // de chaque fenêtre se pressent sans défiler (`jet.css`) ; les ronds du zoom restent en vue, hors du chrome et du tour.
  {
    const [l, h] = [390, 844];
    let m = await page(b, [l, h], fixe);
    for (const a of ['ouvrir-depart', 'preparer', 'partir']) await m.evaluate((x) => document.querySelector(`[data-a="${x}"]`).click(), a);
    m = await recharger(m, (e) => { contenu(e).expedition.salles[contenu(e).expedition.index].type = 'combat'; }, '[data-a="avancer"]');
    await m.click('[data-a="avancer"]');
    await m.waitForSelector('#combat .chrome-du-combat [data-piece]');
    const larges = () => m.evaluate((largeur) => [document.documentElement, document.querySelector('#combat'), ...document.querySelectorAll('#combat :is(.chrome-du-combat, .main)')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > largeur + 1)
      .map((el) => `${el.id || el.className} ${el.scrollWidth}/${el.clientWidth}`), l);
    await m.waitForSelector('#combat .main [data-jeu]:enabled');
    await constater(!await herosCaches(m), `${l} × ${h} : le combat s'ouvre sur le groupe entier, que rien ne couvre`);
    // Chaque fenêtre de jet jusqu'au premier coup reçu, sans débord en largeur, ses gestes à l'écran sans défiler.
    const horsDeVue = [], debords = [];
    let fenetres = 0;
    const unPas = async () => {
      const gestes = await m.evaluate(() => {
        const [jet, suites] = ['#combat .main #jet', '#combat .main #suites'].map((s) => document.querySelector(s)?.getBoundingClientRect());
        return jet && suites && { titre: document.querySelector('#combat .main #jet > .ruban').textContent, tient: jet.left >= 0 && jet.right <= innerWidth && suites.top >= 0 && suites.bottom <= innerHeight };
      });
      if (gestes) {
        fenetres++;
        debords.push(...await larges());
      }
      if (gestes && !gestes.tient) horsDeVue.push(gestes.titre);
      const presse = (await fenetreDuCombat(m)) ?? (await m.$('#combat .main [data-zone^="fenetre."] [data-jeu]:not([disabled])'));
      if (presse) await presse.click();
      else await presserSilEst(m, '#combat .main #fin [data-jeu]');
      await m.waitForTimeout(400);
    };
    for (let n = 0; n < 150 && !(await m.$('#combat .main > .scene-fixe #barre')); n++) await unPas();
    const tour = (await m.$('#combat .main > .scene-fixe #barre')) ? await larges() : null;
    const zoom = await m.evaluate(() => {
      const r = document.querySelector('#combat .ronds-du-zoom').getBoundingClientRect();
      const couvre = [...document.querySelectorAll('#combat :is(.chrome-du-combat, .main)')].map((e) => e.getBoundingClientRect())
        .some((c) => r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom);
      return r.width > 0 && r.top >= 0 && r.right <= innerWidth && !couvre;
    });
    await m.screenshot({ path: `${CAPTURES}/combat-${l}x${h}.png` });
    await constater(zoom, `${l} × ${h} : les ronds du zoom en vue, hors du chrome et du tour`);
    await constater(tour?.length === 0, `${l} × ${h} : le tour d'un héros posé, rien ne déborde en largeur${tour?.length ? ` → ${tour.join(', ')}` : ''}`);
    for (let n = 0; n < 150 && !fenetres; n++) await unPas();
    await constater(fenetres > 0 && !debords.length, `${l} × ${h} : la fenêtre du combat posée, rien ne déborde en largeur${debords.length ? ` → ${debords.join(', ')}` : ''}`);
    await constater(fenetres > 0 && !horsDeVue.length, `${l} × ${h} : les gestes de chaque fenêtre à l'écran sans défiler (${fenetres} fenêtre(s)${horsDeVue.length ? ` ; hors de vue : ${horsDeVue.join(', ')}` : ''})`);
    // Le combat mené à son issue : le geste qui en sort est à l'écran, avec ou sans le butin d'une victoire (MyEdO/game#7160).
    await automatiser(m);
    let sortie = null;
    for (let t = 0; t < 600 && !(sortie = await m.$(GESTE_DU_RECIT)); t++) {
      const suite = await fenetreDuCombat(m);
      if (suite) await suite.click();
      else await passer(m);
      await m.waitForTimeout(100);
    }
    const issue = await sortie?.boundingBox();
    await m.screenshot({ path: `${CAPTURES}/combat-issue-${l}x${h}.png` });
    await constater(issue && issue.x >= 0 && issue.x + issue.width <= l && issue.y >= 0 && issue.y + issue.height <= h, `${l} × ${h} : l'issue du combat posée${await m.$('#combat .ecran-plein #jet') ? ', son butin' : ''}, le geste qui en sort est en vue`);
    // Un toucher parti avant qu'on ait pu voir l'issue ne la joue pas (`TEMPS_DE_VOIR_MS`, `ecranDeCombat.ts`).
    await m.waitForTimeout(400);
    await sortie?.click({ timeout: 5000 }).catch(() => {});
    await constater(await m.waitForSelector('#combat', { state: 'hidden', timeout: 10_000 }).then(() => true, () => false), `${l} × ${h} : l'issue pressée rend la main à la page`);
    await m.context().close();
  }
  // À 390 × 844, un bâtiment tient l'écran, sa croix au coin droit ; une défaite montre son ruban et sa suite sans défiler.
  {
    const [l, h] = [390, 844];
    let m = await page(b, [l, h], fixe);
    const cadre = (selecteur) => m.evaluate((s) => document.querySelector(s)?.getBoundingClientRect().toJSON(), selecteur);
    await geste(m, 'batiment');
    const [panneau, croix] = [await cadre('.page-service'), await cadre('.tete-service .croix')];
    await constater(panneau.top < 60 && croix.top < 120 && croix.right > l - 80, `${l} × ${h} : le bâtiment ouvert tient l'écran, sa croix au coin droit`);
    await geste(m, 'fermer-panneau');
    for (const a of ['ouvrir-depart', 'preparer', 'partir']) await m.evaluate((x) => document.querySelector(`[data-a="${x}"]`).click(), a);
    m = await recharger(m, (e) => {
      const s = contenu(e).expedition.salles[contenu(e).expedition.index];
      s.type = 'combat';
      s.ennemis = Array(8).fill('orc');
      for (const x of membres(e)) x.wounds.current = 1;
    }, '[data-a="avancer"]');
    await m.click('[data-a="avancer"]');
    await m.waitForSelector('#combat:not([hidden])');
    await automatiser(m, 4);
    for (let t = 0; t < 600 && !await m.$(GESTE_DU_RECIT); t++) {
      const suite = await fenetreDuCombat(m);
      if (suite) await suite.click();
      else await passer(m);
      await m.waitForTimeout(100);
    }
    const [ruban, reprendre] = [await cadre('#combat .issue-du-combat .banniere'), await cadre(GESTE_DU_RECIT)];
    await m.screenshot({ path: `${CAPTURES}/combat-defaite-${l}x${h}.png` });
    await constater(ruban && ruban.top >= 0 && ruban.bottom < h / 2 && reprendre.bottom <= h, `${l} × ${h} : la défaite, son ruban en haut et le geste qui en sort en vue`);
    await m.context().close();
  }
});
