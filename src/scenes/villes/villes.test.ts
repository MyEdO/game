import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { atelierDuMonde, decorsAuSol } from '../../noyau/monde/bati/atelierDuMonde';
import { signalementsDuBatiment } from '../../noyau/monde/batiment/verifications';
import { lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();
const fichiers = listerDossier(import.meta.dirname).filter((f) => f.endsWith('.json'));

describe.each(fichiers)('%s', (fichier) => {
  it('dessert chaque maison à étages : par un escalier, ou par toutes les pièces de son bâtiment décrit', () => {
    const ville = lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), cat);
    const defauts = ville.secteurs.flatMap(({ id }) => {
      let n = 0;
      const { scene } = scenarioDeVille(ville, id).construire(() => `e${n++}`, cat);
      const maisons = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande' && e.batisseur.floors > 1);
      if (!maisons.length) return [];
      const { escaliers, plans } = atelierDuMonde(scene, decorsAuSol(scene, cat));
      const desservies = new Set(escaliers.map((s) => s.emprise));
      const signalements = plans.flatMap((plan) => {
        const b = scene.batiments!.find(({ id: batiment }) => batiment === plan.id)!;
        b.emprises.forEach((e) => desservies.add(e));
        return signalementsDuBatiment(b, plan);
      });
      return [...signalements, ...maisons.filter((e) => !desservies.has(e.id)).map((e) => e.id)];
    });
    expect(defauts).toEqual([]);
  }, 180_000);
});
