// Une expédition par les commandes du jeu publié. MyEdO/game#6497, #5236
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CAPTURES, choisirSurLaCarte, entrer, joueAuPilote, page, polices, recette } from './commun.mjs';

/** Les gestes au plus d'un `avancer` : un trajet de jungle à quatre blessés, où chaque dé se lance, en ouvre près de deux
 *  cents. */
const GESTES_AU_PLUS = 400;

const graines = await joueAuPilote("export { parties } from '/projets/lustrie/recette/graines.ts';");
await recette('lustrie', async (navigateur) => {
  const p = await page(navigateur, [1280, 800], {}, '[data-graine]');
  p.setDefaultTimeout(30000);
  const clic = (s) => p.locator(s + ':visible').first().click();
  const vue = () => p.locator('body').innerText();
  const capture = async (nom) => {
    await polices(p);
    await p.screenshot({ path: join(CAPTURES, 'lustrie-' + nom + '.jpg'), quality: 92, fullPage: true });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), nom);
  };
  const commande = (id) => clic(`[data-commande^="${id}"]:enabled`);
  const vues = new Set();
  const avancer = async (jusqua = '[data-commande]:visible') => {
    for (let i = 0; i < GESTES_AU_PLUS; i++) {
      const scene = await p.locator('.escale').count() ? 'arrivee' : await p.locator('.trajet[data-voie]').evaluateAll(([el]) => (el?.querySelector('#evenement .ruban')?.textContent.trim() === 'Récit de voyage' ? 'recit' : el?.dataset.voie));
      // Un Test qu'un seul jette n'a pas la bande que la capture « terre » suit.
      const nom = scene === 'terre' && !await p.locator('#jet .lanceur').count() ? 'terre-seul' : scene ?? (await p.locator('.nuit').count() ? 'nuit' : '');
      if (nom && !vues.has(nom)) {
        if (nom === 'terre' || nom === 'nuit' || nom === 'arrivee') {
          assert.equal(await p.locator('svg.figurine').count(), 0, nom);
        }
        await capture(nom);
        if (nom === 'terre') {
          // Le premier Test de la route tient la fenêtre ; à plusieurs, sa bande nomme chaque héros et suit celui qui joue.
          const jet = p.locator('#jet'), testeurs = jet.locator('.lanceur');
          assert.equal(await testeurs.count(), 4);
          assert.equal(await jet.locator('.lanceur.courant').count(), 1);
          const lancer = '#jet [data-id="jetLancer@cascadeEnBande"]';
          await clic(lancer);
          assert.equal(await jet.locator('.lanceur.courant').evaluate((el) => el.previousElementSibling !== null), true);
          await capture('terre-jet');
          await p.setViewportSize({ width: 390, height: 844 });
          await p.waitForFunction(() => document.querySelector('.scene-fixe')?.style.width === '');
          await capture('terre-mobile');
          assert.ok(await p.locator(lancer).isVisible());
          await p.setViewportSize({ width: 1280, height: 800 });
          await p.waitForFunction(() => !!document.querySelector('.scene-fixe')?.style.width);
          for (let j = 1; j < 4; j++) await clic(lancer);
          // Celui qui joue relance de sa plaque ; les relances des autres se replient au menu de la bande.
          assert.ok(await jet.locator('.geste[data-id^="jetRelancer@cascadeEnBande"]').isVisible());
          await capture('terre-relance');
        }
        vues.add(nom);
      }
      const alertes = await p.locator('[role=alert]:visible').allTextContents();
      assert.deepEqual(alertes, []);
      if (await p.locator(jusqua).count()) return;
      const gestes = p.locator('.vue :is([data-zone="fenetre.gestes"] [data-jeu],[data-place$="/geste"] [data-jeu]:not(.cadence *),[data-zone="groupe.heros"] [data-jeu],#evenement [data-jeu]:not(.carte),[data-id^="fenetreValider@"],[data-piece="retour"]):visible:enabled:not([data-id^="fiche/"])');
      const arme = gestes.and(p.locator('.armee'));
      // En Déforestation, répondre au double quart et à la conduite des bûcherons avant de lancer les dés.
      const options = p.locator('.vue :is([data-zone="fenetre.reglages"],#evenement .choix,[data-place^="fenetre/carte"],#jet .cartes) [data-jeu]:visible:enabled:not([aria-pressed=true])');
      // La page se redessine après le geste : le suivant s'attend.
      await gestes.or(options).first().waitFor().catch(async () => assert.fail((await vue()).slice(0, 380)));
      // La carte armée du carton est celle que le pilote joue, la paie recommandée au Conseil de bord. MyEdO/game#7289
      const recommandee = options.and(p.locator('#evenement .armee'));
      const suivant = await arme.count() ? arme : await gestes.count() ? gestes : await recommandee.count() ? recommandee : options;
      await suivant.first().click();
    }
    assert.fail(await vue());
  };
  const partir = async (lieu) => {
    await choisirSurLaCarte(p, lieu);
    await commande('depart/');
  };
  const entrerAuxPyramides = async () => {
    await partir('pyramides-des-lianes');
    await avancer();
    await commande('entrerAuSite');
    await avancer();
  };
  const pillerEtPartir = async () => {
    await commande('fouille/');
    await avancer();
    await commande('quitterLeSite');
    await avancer();
    await partir('swamp-town');
  };
  const activites = '[data-service="activites"]:visible';
  const fonder = async (graine) => {
    await p.locator('[data-graine]').fill(String(graine));
    await clic('[data-colonie=fonder]');
  };
  const recommencer = async (graine) => {
    await clic('[data-geste="menu"]');
    await clic('.pause [data-id="quitter"]');
    await clic('[data-piece="entrees"] [data-id="jouer"]');
    await fonder(graine);
    await avancer(activites);
  };
  const travailler = async (rang, nom, batiment) => {
    await p.locator('.habitant[data-membre-du-lieu]').nth(rang).click();
    await clic('[data-service=activites]');
    await p.locator('[data-id^="activite/"]:visible').filter({ hasText: nom }).click();
    if (batiment) await p.locator('[data-id^="batiment/"]:visible').filter({ hasText: batiment }).click();
    await clic('[data-id=pratiquer]:enabled');
    await avancer(activites);
  };
  const objectif = () => p.locator('.navigation-colonie .de-titre .sous-titre, .interlude .services .glose strong').first().textContent();
  await fonder(graines.expedition);
  await avancer('.interlude');
  await capture('semaine');
  await avancer();
  await capture('comptoir');
  await clic('[data-geste="menu"]');
  await capture('pause');
  await p.keyboard.press('Escape');
  await clic('[data-colonie=carte]');
  assert.ok(await p.locator('.carte-de-la-partie + .gestes [data-jeu]:visible').count(), 'la carte s’ouvre sur le plan où se tient la compagnie, avec sa sortie');
  await capture('carte');
  await clic('.carte-de-la-partie + .gestes [data-jeu]');
  assert.ok(await p.locator('.carte-de-la-partie .lieux [data-jeu]').count(), 'la carte du monde montre le symbole d’un plan');
  await capture('carte-du-monde');
  await entrerAuxPyramides();
  const actions = '[data-commande^="fouille/"]:visible';
  const fouilles = await p.locator(actions).allTextContents();
  assert.ok(fouilles.length);
  await p.reload();
  await entrer(p);
  await p.locator(actions).first().waitFor({ timeout: 30000 });
  assert.deepEqual(await p.locator(actions).allTextContents(), fouilles);
  await p.setViewportSize({ width: 390, height: 844 });
  await capture('site-mobile');
  await p.setViewportSize({ width: 1280, height: 800 });
  await pillerEtPartir();
  await avancer();
  await commande('ouvrirLeMarche');
  await avancer('text=Quitter la halle');
  await capture('marche');
  await avancer();
  await partir('colonie-de-lustrie');
  await avancer('.interlude');
  await capture('retour');
  // L’interlude occupe tout l’écran. Revenir au comptoir avant d’ouvrir son menu.
  await avancer();
  for (const nom of ['terre', 'nuit', 'arrivee']) assert.ok(vues.has(nom), nom);

  await recommencer(graines.arret);
  await avancer();
  await entrerAuxPyramides();
  await pillerEtPartir();
  await avancer();
  assert.ok(vues.has('recit'), 'une compagnie arrêtée en route lit le récit de son voyage');

  // #6509. Depuis la fondation, sans modifier la sauvegarde, les ressources ou le résultat des dés.
  await p.setViewportSize({ width: 1280, height: 800 });
  await recommencer(graines.victoire);
  await travailler(0, 'Déforestation');
  await travailler(1, 'Courtiser un mécène');
  await avancer();
  await partir('swamp-town');
  await avancer();
  await partir('colonie-de-lustrie');
  await avancer(activites);
  await travailler(2, 'Déforestation');
  await travailler(0, /^Construction$/, 'Fortification');
  assert.doesNotMatch(await objectif(), /Victoire/);
  await travailler(1, /^Construction$/, 'Lieu de divertissement');
  const victoire = 'Victoire · Colonie établie';
  assert.equal(await objectif(), victoire);
  await avancer();
  await capture('victoire');
  await p.reload();
  await entrer(p);
  await p.locator('.tableau-colonie [data-colonie=carte]').first().waitFor();
  assert.equal(await objectif(), victoire);
  assert.match(await vue(), /Taille\s+2\s+Richesse\s+2/i);
  await partir('swamp-town');
  await avancer();
  assert.equal(await objectif(), 'Faire commerce');

  // Lustria 87 l.15. La ruine menace dès le tirage, mais la compagnie peut partir avant la destruction.
  await recommencer(graines.ruine);
  const menace = p.locator('.interlude .services .glose').filter({ hasText: 'La colonie sera détruite au prochain interlude' });
  assert.ok(await menace.isVisible());
  assert.ok(await menace.evaluate((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }));
  await avancer();
  await partir('swamp-town');
  await avancer();
  await partir('colonie-de-lustrie');
  const nouvelle = '.tableau-colonie [data-colonie="nouvelle"]';
  await avancer(nouvelle + ':visible');
  const defaite = 'Défaite · La colonie est détruite';
  assert.equal(await objectif(), defaite);
  await capture('ruine');
  await p.reload();
  await entrer(p);
  await p.locator(nouvelle).waitFor();
  assert.equal(await objectif(), defaite);
  assert.equal(await p.locator('[data-commande]').count(), 0);
  await clic(nouvelle);
  await p.locator('[data-graine]').waitFor();
});
