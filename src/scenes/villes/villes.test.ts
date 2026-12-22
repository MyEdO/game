import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { atelierDuMonde, decorsDuBati } from '../../noyau/monde/bati/atelierDuMonde';
import { battantsOuverts } from '../../noyau/monde/bati/charniere';
import { maisonsVoisines, signalementsDuBatiment } from '../../noyau/monde/batiment/verifications';
import { EYE_H } from '../../noyau/monde/iso';
import type { Scene } from '../../noyau/monde/scene';
import { obstaclesDesDecors } from '../../noyau/monde/volume/partsDesCases';
import { lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();
const fichiers = listerDossier(import.meta.dirname).filter((f) => f.endsWith('.json'));

const etagesDe = ({ batisseur: b }: NonNullable<Scene['emprises']>[number]) => b?.type === 'maisonMarchande' ? b.floors : 0;

/** Un appel n'étale jamais une collection de la taille de la ville : ses arguments passent par la pile, courte dans un fil de fond. */
const ARGUMENTS_AU_PLUS = 5_000;
const { push } = Array.prototype;
beforeEach(() => {
  Array.prototype.push = function (...ajouts: unknown[]) {
    if (ajouts.length > ARGUMENTS_AU_PLUS) throw new RangeError(`${ajouts.length} éléments étalés dans un seul push`);
    return Reflect.apply(push, this, ajouts);
  };
});
afterEach(() => { Array.prototype.push = push; });

describe.each(fichiers)('%s', (fichier) => {
  it('dessert chaque étage de chaque maison, et toutes les pièces de ses bâtiments entre leurs portes ouvertes, leurs meubles et les maisons voisines, et relie chaque foyer au toit', () => {
    const ville = lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), cat);
    const defauts = ville.secteurs.flatMap(({ id }) => {
      let n = 0;
      const { scene } = scenarioDeVille(ville, id).construire(() => `e${n++}`, cat);
      const maisons = (scene.emprises ?? []).filter((e) => etagesDe(e) > 1);
      if (!maisons.length && !scene.batiments?.length) return [];
      const decors = decorsDuBati(scene, cat);
      const { escaliers, batiments, plans, sansAcces, conduits, portes } = atelierDuMonde(scene, decors);
      const froids = decors.foyers.filter(({ sommetM }) => !conduits.some((c) => Math.abs(c.bas - sommetM) < 1e-6));
      const desservies = new Set([...escaliers.map((s) => s.emprise), ...batiments.flatMap((b) => b.emprises)]);
      const isoles = maisons.filter((e) => !desservies.has(e.id) || sansAcces.some((s) => s.emprise === e.id && s.niveaux.some((n) => n < etagesDe(e))));
      const pleins = [...battantsOuverts(portes), ...conduits, ...obstaclesDesDecors(scene, cat, EYE_H)];
      return [...batiments.flatMap((b, i) => signalementsDuBatiment(b, plans[i], [...pleins, ...maisonsVoisines(scene, b)])), ...isoles.map((e) => e.id), ...froids.map(() => `${id} : un foyer sans conduit`)];
    });
    expect(defauts).toEqual([]);
  }, 180_000);
});
