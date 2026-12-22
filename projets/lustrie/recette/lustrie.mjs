// Une expédition par les commandes du jeu publié. MyEdO/game#6497, #5236
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CAPTURES, choisirSurLaCarte, entrer, erreurs, lancer, page, polices } from './commun.mjs';

const navigateur = await lancer();
try {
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
    for (let i = 0; i < 80; i++) {
      const scene = await p.locator('.escale').count() ? 'arrivee' : await p.locator('.route-voyage').evaluateAll((els) => els[0]?.dataset.voie);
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
      const gestes = p.locator('.vue :is([data-zone="fenetre.gestes"] [data-jeu],[data-zone="groupe.heros"] [data-jeu],[data-piece="retour"]):visible:enabled:not([data-id^="fiche/"])');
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
    await choisirSurLaCarte(p, lieu);
    await commande('depart/');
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
  try {
    await fonder(7);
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
    await partir('pyramides-des-lianes');
    await avancer();
    await commande('entrerAuSite');
    await avancer();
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
    await commande('fouille/');
    await avancer();
    await commande('quitterLeSite');
    await avancer();
    await partir('swamp-town');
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
    for (const nom of ['terre', 'nuit', 'recit', 'arrivee']) assert.ok(vues.has(nom), nom);

    // #6509. Depuis la fondation, sans modifier la sauvegarde, les ressources ou le résultat des dés.
    // La graine 21, sous le cœur par défaut : le premier héros réussit l'excavation (Lustria 84 l.45).
    await p.setViewportSize({ width: 1280, height: 800 });
    await recommencer(21);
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
    await clic('[data-commerce-choisi^="vente/"]');
    const ornements = p.getByRole('button', { name: /Ajouter.*Ornements d’or/ });
    await ornements.click();
    const compte = p.locator('.compte');
    const couronnes = async () => Number((await compte.innerText()).match(/Bourse\s+(?:(\d+) CO)?/)[1] ?? 0);
    const avant = await couronnes();
    const prix = Number((await compte.innerText()).match(/Vendre le lot · (\d+) CO/)?.[1]);
    assert.ok(prix >= 1 && prix <= 10, 'le lot vaut 1d10 CO');
    await capture('vente-butin');
    await clic('[data-id="vendre"]:enabled');
    assert.equal(await couronnes(), avant + prix);
    assert.equal(await ornements.count(), 0);
    await clic('[data-id="fenetreFermer@marchand"]');

    // La graine 227 : deux fermes, un port. Les deux coupes de bois financent les constructions avec le stock de départ.
    await recommencer(227);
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
    await entrer(p);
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
