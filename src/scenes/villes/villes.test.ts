import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { atelierDuMonde, decorsAuSol } from '../../noyau/monde/bati/atelierDuMonde';
import { lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();
const fichiers = listerDossier(import.meta.dirname).filter((f) => f.endsWith('.json'));

describe.each(fichiers)('%s', (fichier) => {
  it('dessert par un escalier chaque maison à étages', () => {
    const ville = lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), cat);
    const sansEscalier = ville.secteurs.flatMap(({ id }) => {
      let n = 0;
      const { scene } = scenarioDeVille(ville, id).construire(() => `e${n++}`, cat);
      const maisons = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande' && e.batisseur.floors > 1);
      if (!maisons.length) return [];
      const desservies = new Set(atelierDuMonde(scene, decorsAuSol(scene, cat)).escaliers.map((s) => s.emprise));
      return maisons.filter((e) => !desservies.has(e.id)).map((e) => e.id);
    });
    expect(sansEscalier).toEqual([]);
  }, 180_000);
});
