// Une expédition par les commandes du jeu publié. MyEdO/game#6497, #5236
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CAPTURES, erreurs, lancer, page, polices, stockage } from './commun.mjs';

const navigateur = await lancer();
try {
  const p = await page(navigateur, [1280, 800], {}, '[data-graine]', 'recette.html');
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
    for (let i = 0; i < 80; i++) {
      const scene = await p.locator('.route-voyage').evaluateAll((els) => els[0]?.dataset.enceinte ? 'arrivee' : els[0]?.dataset.voie);
      const nom = scene ?? (await p.locator('.halte-de-nuit').count() ? 'nuit' : '');
      if (nom && !vues.has(nom)) {
        if (nom === 'terre' || nom === 'nuit' || nom === 'arrivee') {
          assert.equal(await p.locator('svg.figurine').count(), 0, nom);
        }
        await capture(nom);
        if (nom === 'terre') {
          const bande = p.locator('.bande-etape');
          assert.equal(await bande.locator('.participant-etape').count(), 4);
          assert.equal(await bande.locator('button.fiche-etape .portrait').count(), 4);
          assert.ok(await bande.evaluate((e) => e.scrollHeight <= e.clientHeight + 1));
          const jet = p.locator('.jet-route .fenetre-du-tour');
          assert.equal(await jet.locator('.camp-du-jet').count(), 1);
          assert.equal(await bande.locator('.participant-etape.actif').count(), 1);
          assert.deepEqual(await jet.locator('.enjeu-du-jet strong').allTextContents(), ['Réussite', 'Échec']);
          assert.ok(await jet.locator('[data-place="fenetre/droite"]').evaluate((e) => e.scrollHeight <= e.clientHeight + 1));
          const lancer = '.jet-route [data-id="jetLancer@cascadeEnBande"]';
          await clic(lancer);
          assert.equal(await bande.locator('.participant-etape.actif').evaluate((el) => el.previousElementSibling !== null), true);
          await capture('terre-jet');
          await p.setViewportSize({ width: 390, height: 844 });
          await p.waitForFunction(() => document.querySelector('.scene-fixe')?.style.width === '');
          await capture('terre-mobile');
          assert.ok(await p.locator(lancer).isVisible());
          assert.ok(await bande.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
          await p.setViewportSize({ width: 1280, height: 800 });
          await p.waitForFunction(() => !!document.querySelector('.scene-fixe')?.style.width);
          for (let j = 1; j < 4; j++) await clic(lancer);
          assert.ok(await jet.locator('[data-id="jetRelancer@cascadeEnBande"]').isVisible());
          assert.ok(await jet.locator('[data-zone="fenetre.gestes"]').evaluate((e) => e.scrollHeight <= e.clientHeight + 1));
          await capture('terre-relance');
        }
        vues.add(nom);
      }
      const alertes = await p.locator('[role=alert]:visible').allTextContents();
      assert.deepEqual(alertes, []);
      if (await p.locator(jusqua).count()) return;
      const gestes = p.locator('.vue :is([data-zone="fenetre.gestes"],[data-zone="groupe.heros"]) [data-jeu]:visible:enabled:not([data-id^="fiche/"])');
      const arme = gestes.and(p.locator('.armee'));
      // En Déforestation, répondre au double quart et à la conduite des bûcherons avant de lancer les dés.
      const options = p.locator('.vue [data-zone="fenetre.reglages"] [data-jeu]:visible:enabled:not([aria-pressed=true])');
      const suivant = await arme.count() ? arme : await gestes.count() ? gestes : options;
      if (!await suivant.count()) assert.fail((await vue()).slice(0, 380));
      await suivant.first().click();
    }
    assert.fail(await vue());
  };
  const partir = async (lieu) => {
    if (await p.locator('.itineraire:not([open]) summary:visible').count()) await clic('.itineraire summary');
    if (!await p.locator('[data-lieu-cotier]:visible').count()) await clic('[data-colonie=carte]');
    await clic(`[data-lieu-cotier="${lieu}"]`);
    await commande('depart/');
  };
  const activites = '[data-service="activites"]:visible';
  const fonder = async (graine) => {
    await p.locator('[data-graine]').fill(String(graine));
    await clic('[data-colonie=fonder]');
  };
  const recommencer = async (graine) => {
    await clic('[popovertarget="menu-de-partie"]');
    await clic('#menu-de-partie [data-colonie=nouvelle]');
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
  const objectif = () => p.locator('h1').first().textContent();
  try {
    await p.locator('[data-graine]').fill('65536');
    await clic('[data-colonie=fonder]');
    assert.equal(await p.locator('[data-graine]:invalid').inputValue(), '65536');
    await fonder(7);
    await avancer('.interlude');
    await capture('semaine');
    await clic('.interlude [popovertarget="menu-de-partie"]');
    await clic('#menu-de-partie [data-id=sauvegardes]');
    await clic('[data-id="sauvegarder/1"]');
    await clic('[data-id=fermer]');
    await p.locator('.interlude .ecran-plein').waitFor();
    // Récupérer la sauvegarde manuelle depuis l'accueil, même sans la partie automatique.
    const cle = 'wfrp4.save.lustrie.1';
    const manuelle = (await stockage(p))[cle];
    assert.ok(manuelle);
    const reprise = await page(navigateur, [390, 844], { [cle]: manuelle }, '[data-graine]', 'recette.html');
    try {
      await reprise.click('[popovertarget="menu-de-partie"]');
      await reprise.click('#menu-de-partie [data-id=sauvegardes]');
      assert.equal(await reprise.locator('[data-id^="sauvegarder/"]').count(), 0);
      await reprise.click('[data-id="charger/1"]');
      await reprise.click('.interlude [popovertarget="menu-de-partie"]');
      await reprise.click('#menu-de-partie [data-colonie=carte]');
      await reprise.click('.tableau-colonie [data-colonie=jeu]');
      await reprise.locator('.interlude .ecran-plein').waitFor();
    } finally { await reprise.context().close(); }
    await avancer();
    await capture('comptoir');
    await clic('[popovertarget="menu-de-partie"]');
    await capture('pause');
    await p.keyboard.press('Escape');
    await clic('[data-colonie=carte]');
    assert.equal(await p.locator('[data-lieu-cotier]').count(), 14);
    await capture('carte');
    await clic('[data-lieu-cotier="pyramides-des-lianes"]');
    await clic('.tableau-colonie [data-colonie=journal]');
    await clic('.tableau-colonie [data-colonie=jeu]');
    assert.ok(await p.locator('[data-commande^="depart/"]:enabled').count());
    await p.keyboard.press('Escape');
    await p.locator('.tableau-colonie [data-colonie=carte]').first().waitFor();
    await partir('pyramides-des-lianes');
    await avancer();
    await commande('entrerAuSite');
    await avancer();
    const actions = '[data-commande^="fouille/"]:visible';
    const fouilles = await p.locator(actions).allTextContents();
    assert.ok(fouilles.length);
    await p.reload();
    await p.locator(actions).first().waitFor({ timeout: 30000 });
    assert.deepEqual(await p.locator(actions).allTextContents(), fouilles);
    await p.setViewportSize({ width: 390, height: 844 });
    await capture('site-mobile');
    await commande('fouille/');
    await avancer();
    await commande('quitterLeSite');
    await avancer();
    await partir('swamp-town');
    await avancer();
    await commande('ouvrirLeMarche');
    await avancer('text=Quitter le marché');
    await capture('marche');
    await avancer();
    await partir('colonie-de-lustrie');
    await avancer('.interlude');
    await capture('retour');
    // L’interlude occupe tout l’écran. Revenir au comptoir avant d’ouvrir son menu.
    await avancer();
    for (const nom of ['terre', 'nuit', 'recit', 'arrivee']) assert.ok(vues.has(nom), nom);

    // #6509. Depuis la fondation, sans modifier la sauvegarde, les ressources ou le résultat des dés.
    // Deux fermes, un port. Les deux coupes de bois financent les constructions avec le stock de départ.
    await p.setViewportSize({ width: 1280, height: 800 });
    await recommencer(86);
    await travailler(0, 'Déforestation');
    await travailler(1, 'Courtiser un mécène');
    await avancer();
    await partir('pyramides-des-lianes');
    await avancer();
    await commande('entrerAuSite');
    await avancer();
    await commande('fouille/excaver-la-pyramide/');
    await avancer();
    if (await p.locator('[data-commande^="fouille/fuir-la-patrouille/"]:enabled').count()) {
      await commande('fouille/fuir-la-patrouille/');
      await avancer();
    }
    await commande('quitterLeSite');
    await avancer();
    await partir('swamp-town');
    await avancer();
    await commande('boutique/');
    await clic('[data-negoce^="vente/"]');
    const ornements = p.getByRole('button', { name: /Ajouter.*Ornements d’or/ });
    await ornements.click();
    const compte = p.locator('.compte');
    assert.match(await compte.innerText(), /Vendre le lot · 9 CO/);
    await capture('vente-butin');
    await clic('[data-id="vendre"]:enabled');
    assert.match(await compte.innerText(), /Bourse\s+9 CO 2\/2/);
    assert.equal(await ornements.count(), 0);
    await clic('[data-id="fenetreFermer@marchand"]');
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
    await p.locator('.tableau-colonie [data-colonie=carte]').first().waitFor();
    assert.equal(await objectif(), victoire);
    assert.match(await vue(), /Taille\s+2\s+Richesse\s+2/);
    await partir('swamp-town');
    await avancer();
    assert.equal(await objectif(), 'Faire commerce');

    // Lustria 87 l.15. La ruine menace dès le tirage, mais la compagnie peut partir avant la destruction.
    await recommencer(37);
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
    await p.locator(nouvelle).waitFor();
    assert.equal(await objectif(), defaite);
    assert.equal(await p.locator('[data-commande]').count(), 0);
    await clic(nouvelle);
    await p.locator('[data-graine]').waitFor();
    assert.deepEqual(erreurs, []);
  } catch (e) {
    console.error((await vue()).slice(0, 480), erreurs);
    throw e;
  }
} finally { await navigateur.close(); }
