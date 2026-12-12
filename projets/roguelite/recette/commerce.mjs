/** La halle, le marchandage et les quatre services du port. MyEdO/game#5236, #6506 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAPTURES, erreurs, lancer, page, polices } from './commun.mjs';

const script = fileURLToPath(new URL('./halle.ts', import.meta.url));
const parties = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', script], { encoding: 'utf8' }));
const navigateur = await lancer();
try {
  for (const cas of ['achat', 'vente', 'port']) {
    const p = await page(navigateur, [1280, 720], parties[cas], '.commerce .ecran-plein', 'recette.html');
    p.setDefaultTimeout(8000);
    const clic = (s) => p.locator(s).first().click();
    const capture = async (nom) => {
      await polices(p);
      const scene = p.locator('.commerce .ecran-plein');
      assert.ok(await scene.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), nom);
      await p.screenshot({ path: join(CAPTURES, 'lustrie-' + nom + '.jpg'), quality: 93 });
    };
    try {
      assert.equal(await p.locator('.rang-heros > [data-entite]').count(), 4);
      if (cas === 'achat') {
        await capture('halle-achat');
        await clic('.compte [data-id$="#acheter/true"]');
        await p.locator('.marchandage').getByText('Marchander', { exact: true }).click();
        await clic('.marchandage [data-id^="jetValider"]');
        await p.locator('.marchandage .camp-du-jet').first().waitFor();
        assert.equal(await p.locator('.marchandage .camp-du-jet').count(), 2);
        await capture('marchandage');
        await clic('.marchandage [data-id^="jetLancer"]');
        await capture('marchandage-jet');
      } else if (cas === 'vente') {
        await clic('[data-negoce="vente"]');
        assert.match(await p.locator('.compte').innerText(), /20 Enc/i);
        await capture('halle-vente');
        await clic('.compte [data-id="vendre"]');
        await p.locator('.marchandage [data-id^="jetLancer"]').waitFor();
        await capture('acheteur');
      } else {
        for (const id of ['negoce', 'chantier', 'recrutement', 'avitaillement']) {
          await clic(`[data-negoce="${id}"]`);
          await capture('port-' + id);
        }
      }
      await p.setViewportSize({ width: 390, height: 844 });
      await capture(cas + '-mobile');
      assert.deepEqual(erreurs, []);
    } finally { await p.context().close(); }
  }
} finally { await navigateur.close(); }
