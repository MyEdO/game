/** La halle, le marchandage et les quatre services du port. MyEdO/game#5236, #6506 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CAPTURES, choisirSurLaCarte, erreurs, joueAuPilote, page, polices, recette } from './commun.mjs';

const parties = await joueAuPilote('halle');
await recette('commerce', async (navigateur) => {
  for (const cas of ['achat', 'vente', 'butin', 'port']) {
    const p = await page(navigateur, [1280, 720], parties[cas], cas === 'butin' ? '.gs-comptoir' : '.gs-commerce');
    p.setDefaultTimeout(30000);
    const objet = p.locator('.gs-a-deux > .gs-panneau').last();
    const clic = (s) => p.locator(s).first().click();
    const redimensionner = async (width, height) => {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite))));
    };
    const capture = async (nom) => {
      await polices(p);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), nom);
      await p.screenshot({ path: join(CAPTURES, 'lustrie-' + nom + '.jpg'), quality: 93 });
    };
    if (cas === 'achat') {
      await capture('halle-achat');
      await clic('.gs-appel[data-id$="#acheter/true"]');
      await p.locator('.gs-fenetre').getByText('Marchander', { exact: true }).click();
      await p.locator('.gs-fenetre.au-jet .gs-autres-jets').waitFor();
      await capture('marchandage');
      await clic('.gs-fenetre [data-id^="jetLancer"]');
      await capture('marchandage-jet');
    } else if (cas === 'vente') {
      const lot = '.gs-commerce [data-commerce-choisi^="lot/"]';
      await clic(lot);
      assert.match(await objet.innerText(), /20\sEnc/i);
      assert.match(await objet.locator('.gs-ligne').filter({ hasText: 'Brader' }).getAttribute('data-bulle'), /ne brade pas/);
      await clic('.gs-commerce [data-commerce-choisi^="offre/"]');
      await objet.locator('.gs-appel[data-id$="#acheter/true"]').waitFor();
      await clic(lot);
      await clic('[data-commerce-voie="vendre"]');
      await capture('halle-vente');
      await redimensionner(390, 844);
      await objet.locator('.gs-appel[data-id="vendre"]').scrollIntoViewIfNeeded();
      await capture('halle-vente-mobile');
      await redimensionner(1280, 720);
      await clic('.gs-appel[data-id="vendre"]');
      await p.locator('.gs-fenetre [data-id^="jetLancer"]').waitFor();
      await capture('acheteur');
    } else if (cas === 'butin') {
      await clic('[data-id="vue/Vendre"]');
      const ornements = p.locator('[data-id^="chose/"]').filter({ hasText: 'Ornements d’or' });
      const couronnes = async () => Number((await p.locator('.gs-bourse').innerText()).match(/\d+/)[0]);
      const avant = await couronnes();
      await ornements.click();
      assert.match(await p.locator('.gs-conclure .gs-appel').innerText(), /7/);
      await capture('vente-butin');
      await clic('.gs-conclure .gs-appel');
      assert.equal(await couronnes(), avant + 7);
      assert.equal(await ornements.count(), 0);
    } else {
      for (const { id, ouvert, liste } of [
        { id: 'negoce', ouvert: true }, { id: 'chantier', liste: '.gs-commerce [data-commerce-choisi^="pose/"]' },
        { id: 'recrutement', liste: '[data-commerce-choisi^="role/"]' }, { id: 'avitaillement' },
      ]) {
        if (!ouvert) await clic(`[data-commerce-service="${id}"]`);
        await capture('port-' + id);
        if (liste) {
          const lignes = p.locator(liste);
          const derniere = lignes.last();
          await derniere.click();
          assert.equal(await derniere.getAttribute('aria-pressed'), 'true');
          await redimensionner(390, 844);
          await lignes.first().click();
          await capture('port-' + id + '-mobile');
          await redimensionner(1280, 720);
        }
      }
    }
    if (cas === 'port') {
      await clic('[data-id="fenetreFermer@port"]');
      await choisirSurLaCarte(p, 'swamp-town');
      await clic('[data-commande$="/mer"]');
      await capture('mer');
      await clic('[data-bord="postes"]');
      const membres = p.locator('[data-bord-membre]');
      assert.equal(await membres.count(), 4);
      await membres.nth(1).click();
      for (const poste of ['poste/capitaine', 'station/pont']) {
        await clic(`[data-id="${poste}"]`);
        await p.locator(`[data-id="${poste}"][aria-pressed="true"]`).waitFor();
      }
      assert.equal(await membres.nth(1).getAttribute('aria-pressed'), 'true');
      assert.ok(!(await p.locator('.gs-bord').innerText()).includes('[object Object]'));
      await capture('bord');
      await redimensionner(390, 844);
      await capture('bord-mobile');
      await redimensionner(1280, 720);
      await clic('[data-bord="retour"]');
      await p.locator('[data-bord="postes"]').waitFor();
    }
    await redimensionner(390, 844);
    await capture(cas + '-mobile');
    assert.deepEqual(erreurs, []);
    await p.context().close();
  }
});
