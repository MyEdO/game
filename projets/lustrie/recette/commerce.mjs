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
    const p = await page(navigateur, [1280, 720], parties[cas], '.commerce .ecran-plein');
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
      assert.equal(await p.locator('.decor-du-marche svg.figurine').count(), 0);
      assert.equal(await p.locator('#bandeau .case-du-heros .buste-fig').count(), 4);
      if (cas === 'achat') {
        await capture('halle-achat');
        await clic('.compte [data-id$="#acheter/true"]');
        await p.locator('.marchandage').getByText('Marchander', { exact: true }).click();
        await clic('.marchandage [data-id^="jetValider"]');
        await p.locator('.marchandage .camp-du-jet').first().waitFor();
        assert.equal(await p.locator('.marchandage .camp-du-jet').count(), 2);
        assert.equal(await p.locator('.camp-du-jet .buste-fig').count(), 2);
        await capture('marchandage');
        await clic('.marchandage [data-id^="jetLancer"]');
        await capture('marchandage-jet');
      } else if (cas === 'vente') {
        await clic('[data-negoce="vente"]');
        assert.match(await p.locator('.compte').innerText(), /20 Enc/i);
        assert.equal(await p.locator('.ouvrir-offre').count(), 0);
        assert.equal(await p.locator('.autres-gestes [data-id="brader"]').isVisible(), false);
        await clic('.autres-gestes summary');
        assert.ok(await p.locator('.autres-gestes [data-id="brader"]').isVisible());
        await clic('[data-negoce="achat"]');
        await clic('.ouvrir-offre');
        await p.locator('.compte [data-id$="#acheter/true"]').waitFor();
        await clic('[data-negoce="vente"]');
        await capture('halle-vente');
        await redimensionner(390, 844);
        await clic('[data-negoce="vente"]');
        assert.ok(await p.locator('.compte [data-id="vendre"]').evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight));
        await capture('halle-vente-mobile');
        await redimensionner(1280, 720);
        await clic('.compte [data-id="vendre"]');
        await p.locator('.marchandage [data-id^="jetLancer"]').waitFor();
        await capture('acheteur');
      } else if (cas === 'butin') {
        await clic('[data-negoce^="vente/"]');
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
        for (const { id, registre } of [
          { id: 'negoce' }, { id: 'chantier', registre: true },
          { id: 'recrutement', registre: true }, { id: 'avitaillement' },
        ]) {
          await clic(`[data-negoce="${id}"]`);
          await capture('port-' + id);
          if (registre) {
            const lignes = p.locator('.registre-du-port button');
            const derniere = lignes.last();
            await derniere.click();
            assert.equal(await derniere.getAttribute('aria-pressed'), 'true');
            assert.ok(await derniere.evaluate((b) => b.getBoundingClientRect().bottom <= b.parentElement.getBoundingClientRect().bottom + 1));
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
        assert.ok(!(await p.locator('.le-bord').innerText()).includes('[object Object]'));
        const nom = await membres.nth(1).locator('.n').first().innerText();
        await clic('[data-id="poste/capitaine"]');
        await p.locator('[data-id="poste/capitaine"][aria-pressed="true"]').waitFor();
        assert.equal(await p.locator('[data-id="poste/capitaine"] .tenants').textContent(), nom);
        await clic('[data-id="station/pont"]');
        assert.equal(await membres.nth(1).getAttribute('aria-pressed'), 'true');
        await p.mouse.move(3, 3);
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
    } finally { await p.context().close(); }
  }
} finally { await navigateur.close(); }
