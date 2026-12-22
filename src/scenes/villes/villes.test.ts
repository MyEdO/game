import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { atelierDuMonde, decorsDuBati } from '../../noyau/monde/bati/atelierDuMonde';
import { maisonsVoisines, signalementsDuBatiment } from '../../noyau/monde/batiment/verifications';
import { EYE_H } from '../../noyau/monde/iso';
import type { Scene } from '../../noyau/monde/scene';
import { contoursDesDecors } from '../../noyau/monde/volume/partsDesCases';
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
  it('dessert chaque étage de chaque maison, et toutes les pièces de ses bâtiments entre leurs meubles et les maisons voisines', () => {
    const ville = lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), cat);
    const defauts = ville.secteurs.flatMap(({ id }) => {
      let n = 0;
      const { scene } = scenarioDeVille(ville, id).construire(() => `e${n++}`, cat);
      const maisons = (scene.emprises ?? []).filter((e) => etagesDe(e) > 1);
      if (!maisons.length && !scene.batiments?.length) return [];
      const { escaliers, batiments, plans, sansAcces, conduits } = atelierDuMonde(scene, decorsDuBati(scene, cat));
      const desservies = new Set([...escaliers.map((s) => s.emprise), ...batiments.flatMap((b) => b.emprises)]);
      const isoles = maisons.filter((e) => !desservies.has(e.id) || sansAcces.some((s) => s.emprise === e.id && s.niveaux.some((n) => n < etagesDe(e))));
      const pleins = [...conduits, ...contoursDesDecors(scene, cat, 0, EYE_H).map((c) => ({ bas: 0, haut: EYE_H, contour: c.map((p) => ({ x: p.x * scene.metresPerTile! + scene.origineDuReleve!.x, y: p.y * scene.metresPerTile! + scene.origineDuReleve!.z })) }))];
      return [...batiments.flatMap((b, i) => signalementsDuBatiment(b, plans[i], [...pleins, ...maisonsVoisines(scene, b)])), ...isoles.map((e) => e.id)];
    });
    expect(defauts).toEqual([]);
  }, 180_000);
});
