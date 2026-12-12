// Une expédition par les commandes du jeu publié. MyEdO/game#6497, #5236
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CAPTURES, erreurs, lancer, page, polices } from './commun.mjs';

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
      assert.ok(await gestes.count(), (await vue()).slice(0, 380));
      await (await arme.count() ? arme : gestes).first().click();
    }
    assert.fail(await vue());
  };
  const partir = async (lieu) => {
    if (await p.locator('.itineraire:not([open]) summary:visible').count()) await clic('.itineraire summary');
    if (!await p.locator('[data-lieu-cotier]:visible').count()) await clic('[data-colonie=carte]');
    await clic(`[data-lieu-cotier="${lieu}"]`);
    await commande('depart/');
  };
  try {
    await p.locator('[data-graine]').fill('7');
    await clic('[data-colonie=fonder]');
    await avancer('.interlude');
    await capture('semaine');
    await avancer();
    await capture('comptoir');
    await clic('[popovertarget="menu-de-partie"]');
    await capture('pause');
    await p.keyboard.press('Escape');
    await clic('[data-colonie=carte]');
    assert.equal(await p.locator('[data-lieu-cotier]').count(), 14);
    await capture('carte');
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
    for (const nom of ['terre', 'nuit', 'recit', 'arrivee']) assert.ok(vues.has(nom), nom);
    assert.deepEqual(erreurs, []);
  } catch (e) {
    console.error((await vue()).slice(0, 480), erreurs);
    throw e;
  }
} finally { await navigateur.close(); }
