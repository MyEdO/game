/** Le plugin `wfrp:prose-source` sur un paquet livré, servi par un serveur Vite RÉEL sur le dépôt
 *  (`src/data/schemas/source/prose-source.test.ts` en tient le contrat sur fixture). */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
// @ts-expect-error - plugin ESM JS (pas de types) — même convention que `vitest.config.ts`
import { proseSource } from '../../../scripts/source/prose-source-plugin.mjs';
import { materialiserLeDocument, violationDuDocument } from '../../../scripts/source/porteDuSource.mjs';
import { RACINE_DEPOT } from '../../../scripts/source/adresses.mjs';
import { corpusForge } from '../../../src/data/schemas/source/corpusForge.testkit';

describe('plugin `wfrp:prose-source` — paquet livré', () => {
  it('un document livré ne se matérialise que par la passe : un corpus forgé reçu pour lui lève', () => {
    const livre = join(RACINE_DEPOT, 'projets/jeu-de-role/campagnes/diligence/diligence-projet.json');
    expect(() => materialiserLeDocument(livre, { corpus: corpusForge() })).toThrow(/un document livré ne se lit que par la passe/);
  });

  it('un candidat à l’écriture sur un document livré ne se juge que par la passe : un corpus forgé reçu pour lui lève', () => {
    const livre = join(RACINE_DEPOT, 'projets/jeu-de-role/campagnes/diligence/diligence-projet.json');
    expect(() => violationDuDocument({}, livre, { corpus: corpusForge() })).toThrow(/violationDuDocument : .* un document livré ne se lit que par la passe/);
  });

  it('serveur Vite RÉEL sur le dépôt : le preset de Gustav sort de la Diligence avec la prose que la porte du Source matérialise', async () => {
    const rel = 'projets/jeu-de-role/campagnes/diligence/diligence-projet.json';
    type Preset = { id: string; profil: { desc?: string; descRef?: { book: string; ch: string } } };
    const gustavDe = (doc: unknown): Preset | undefined =>
      (doc as { narratif: { presetsPnj: Preset[] } }).narratif.presetsPnj.find((p) => p.id === 'edo-gustav-fondleburger');
    const surDisque = gustavDe(JSON.parse(readFileSync(join(RACINE_DEPOT, rel), 'utf8')))!;
    expect(surDisque.profil.desc, 'le DISQUE ne porte que l’adresse').toBeUndefined();
    expect(surDisque.profil.descRef, 'le DISQUE porte l’adresse').toBeDefined();
    const attendu = gustavDe(materialiserLeDocument(join(RACINE_DEPOT, rel)).racine)?.profil.desc;
    expect(typeof attendu, 'la porte matérialise la prose de l’adresse').toBe('string');

    const server = await createServer({
      configFile: false,
      root: RACINE_DEPOT,
      logLevel: 'silent',
      server: { middlewareMode: true, watch: null },
      optimizeDeps: { noDiscovery: true },
      plugins: [proseSource()],
    });
    try {
      const module = await server.ssrLoadModule(`/${rel}`);
      expect(gustavDe(module.default)?.profil.desc).toBe(attendu);
    } finally {
      await server.close();
    }
  });
});
