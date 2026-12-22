/** La halle, le marchandage et les quatre services du port. MyEdO/game#5236, #6506 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAPTURES, choisirSurLaCarte, erreurs, lancer, page, polices } from './commun.mjs';

const script = fileURLToPath(new URL('./halle.ts', import.meta.url));
const parties = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', script], { encoding: 'utf8', maxBuffer: Infinity }));
const navigateur = await lancer();
try {
  for (const cas of ['achat', 'vente', 'butin', 'port']) {
    const p = await page(navigateur, [1280, 720], parties[cas], '.ecran-plein #bandeau');
    p.setDefaultTimeout(30000);
    const clic = (s) => p.locator(s).first().click();
    const redimensionner = async (width, height) => {
      await p.setViewportSize({ width, height });
      await p.waitForFunction((mobile) => {
        const scene = document.querySelector('.scene-fixe');
        return scene && (scene.style.width === '') === mobile;
      }, width < 900);
    };
    const capture = async (nom) => {
      await polices(p);
      const scene = p.locator('.ecran-plein:visible').first();
      assert.ok(await scene.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), nom);
      await p.screenshot({ path: join(CAPTURES, 'lustrie-' + nom + '.jpg'), quality: 93 });
    };
    try {
      assert.equal(await p.locator('#bandeau .case-du-heros[data-element="entite"]').count(), 4);
      assert.equal(await p.locator('#bandeau .case-du-heros .buste-fig').count(), 4);
      if (cas === 'achat') {
        await capture('halle-achat');
        await clic('#page [data-id$="#acheter/true"]');
        await p.locator('#jet').getByText('Marchander', { exact: true }).click();
        await clic('#jet [data-id^="jetValider"]');
        await p.locator('#jet .camp').first().waitFor();
        assert.equal(await p.locator('#jet .camp').count(), 2);
        assert.equal(await p.locator('#jet .camp:has(.portrait svg)').count(), 2);
        await capture('marchandage');
        await clic('#jet [data-id^="jetLancer"]');
        await capture('marchandage-jet');
      } else if (cas === 'vente') {
        const lot = '#scene-du-commerce [data-commerce-choisi^="lot/"]';
        await clic(lot);
        assert.match(await p.locator('#page').innerText(), /20 Enc/i);
        assert.match(await p.locator('#page .refusee').filter({ hasText: 'Brader' }).getAttribute('data-bulle'), /ne brade pas/);
        await clic('#scene-du-commerce [data-commerce-choisi^="offre/"]');
        await p.locator('#page [data-id$="#acheter/true"]').waitFor();
        await clic(lot);
        await clic('[data-commerce-voie="vendre"]');
        await capture('halle-vente');
        await redimensionner(390, 844);
        await p.locator('#page button[data-id="vendre"]').scrollIntoViewIfNeeded();
        await capture('halle-vente-mobile');
        await redimensionner(1280, 720);
        await clic('#page button[data-id="vendre"]');
        await p.locator('#jet [data-id^="jetLancer"]').waitFor();
        await capture('acheteur');
      } else if (cas === 'butin') {
        await clic('[data-commerce-choisi^="vente/"]');
        const ornements = p.getByRole('button', { name: /Ajouter.*Ornements d’or/ });
        await ornements.click();
        const compte = p.locator('.compte');
        const couronnes = async () => Number((await compte.innerText()).match(/Bourse\s+(?:(\d+) CO)?/)[1] ?? 0);
        const avant = await couronnes();
        assert.match(await compte.innerText(), /Vendre le lot · 7 CO/);
        await capture('vente-butin');
        await clic('[data-id="vendre"]:enabled');
        assert.equal(await couronnes(), avant + 7);
        assert.equal(await ornements.count(), 0);
      } else {
        for (const { id, ouvert, liste } of [
          { id: 'negoce', ouvert: true }, { id: 'chantier', liste: '#scene-du-commerce [data-commerce-choisi^="pose/"]' },
          { id: 'recrutement', liste: '#page [data-commerce-choisi^="role/"]' }, { id: 'avitaillement' },
        ]) {
          if (!ouvert) await clic(`#rail [data-commerce-service="${id}"]`);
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
        const membres = p.locator('[data-bord-heros]');
        await membres.nth(1).click();
        assert.equal(await membres.count(), 4);
        assert.ok(!(await p.locator('.bord-du-navire').innerText()).includes('[object Object]'));
        await clic('[data-id="poste/capitaine"]');
        await p.locator('[data-id="poste/capitaine"][aria-current="true"]').waitFor();
        assert.equal(await p.locator('[data-id="poste/capitaine"] .tenants .portrait').count(), 1);
        await capture('bord-survol');
        await p.mouse.move(3, 3);
        await capture('bord');
        await clic('#bord [data-k="onglet-2"]');
        await clic('[data-id="station/pont"]');
        await p.locator('[data-id="station/pont"][aria-pressed="true"]').waitFor();
        assert.equal(await membres.nth(1).evaluate((e) => e.classList.contains('choisi')), true);
        await capture('bord-station');
        await redimensionner(390, 844);
        await capture('bord-mobile');
        await redimensionner(1280, 720);
        await clic('[data-bord="retour"]');
        await p.locator('[data-bord="postes"]').waitFor();
      }
      await redimensionner(390, 844);
      await capture(cas + '-mobile');
      assert.deepEqual(erreurs, []);
    } finally { await p.context().close(); }
  }
} finally { await navigateur.close(); }
