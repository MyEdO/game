import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { atelierDuMonde } from '../../noyau/monde/bati/atelierDuMonde';
import { battantsOuverts } from '../../noyau/monde/bati/charniere';
import { signalementsDesMeubles } from '../../noyau/monde/batiment/meubles';
import { maisonsVoisines, signalementsDuBatiment } from '../../noyau/monde/batiment/verifications';
import { EYE_H } from '../../noyau/monde/relief';
import type { Scene } from '../../noyau/monde/scene';
import { decorsDuBati, obstaclesDesDecors } from '../../noyau/monde/volume/passagesDuCorps';
import { lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();
/** Les villes parmi les `fichiers` du dossier : leur nom de fichier et leur document lu. */
export const villesDe = (fichiers: readonly string[]) => fichiers.filter((f) => f.endsWith('.json'))
  .map((fichier): [string, ReturnType<typeof lireVille>] => [fichier, lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), cat)]);

/** Le délai d'un secteur : le plus lourd, `repos-empereur` d'Ubersreik, prend 7 s seul et 17 s dans la suite. */
const DELAI_DU_SECTEUR = 90_000;

const etagesDe = ({ batisseur: b }: NonNullable<Scene['emprises']>[number]) => b?.type === 'maisonMarchande' ? b.floors : 0;

/** Un appel n'étale jamais une collection de la taille de la ville : ses arguments passent par la pile, courte dans un fil de fond. */
const ARGUMENTS_AU_PLUS = 5_000;
const { push } = Array.prototype;

/** Juge les intérieurs d'une part des secteurs de toutes les villes : celle de l'essai `url`, parmi les `interieurs-<n>.test.ts` des `fichiers` du dossier. */
export function jugerLesInterieurs(fichiers: readonly string[], url: string) {
  beforeEach(() => {
    Array.prototype.push = function (...ajouts: unknown[]) {
      if (ajouts.length > ARGUMENTS_AU_PLUS) throw new RangeError(`${ajouts.length} éléments étalés dans un seul push`);
      if (ajouts.length !== 1) return Reflect.apply(push, this, ajouts);
      this[this.length] = ajouts[0];
      return this.length;
    };
  });
  afterEach(() => { Array.prototype.push = push; });

  const parts = fichiers.filter((f) => /^interieurs-\d+\./.test(f)), part = parts.indexOf(basename(fileURLToPath(url)));
  const secteurs = villesDe(fichiers).flatMap(([fichier, ville]) => ville.secteurs.map(({ id }) => ({ fichier, ville, id })));
  it.each(secteurs.filter((_, i) => i % parts.length === part))('$fichier, $id : dessert chaque étage de chaque maison, et toutes les pièces de ses bâtiments entre leurs portes ouvertes, leurs meubles et les maisons voisines, relie chaque foyer au toit, et ne pose aucun meuble dans un conduit, devant une porte qui s’ouvre ni devant une fenêtre', { timeout: DELAI_DU_SECTEUR }, ({ ville, id }) => {
    let n = 0;
    const { scene } = scenarioDeVille(ville, id).construire(() => `e${n++}`, cat);
    const maisons = (scene.emprises ?? []).filter((e) => etagesDe(e) > 1);
    if (!maisons.length && !scene.batiments?.length) return;
    const { escaliers, batiments, plans, sansAcces, conduits, portes, vitres } = atelierDuMonde(scene, decorsDuBati(scene, cat));
    const desservies = new Set([...escaliers.map((s) => s.emprise), ...batiments.flatMap((b) => b.emprises)]);
    const isoles = maisons.filter((e) => !desservies.has(e.id) || sansAcces.some((s) => s.emprise === e.id && s.niveaux.some((n) => n < etagesDe(e))));
    const meubles = obstaclesDesDecors(scene, cat, EYE_H), pleins = [...battantsOuverts(portes), ...conduits, ...meubles];
    expect([...batiments.flatMap((b, i) => signalementsDuBatiment(b, plans[i], [...pleins, ...maisonsVoisines(scene, b)])), ...isoles.map((e) => e.id),
      ...signalementsDesMeubles(scene, cat, { portes, conduits, vitres }, (decor) => decor).map(({ dit }) => dit)]).toEqual([]);
  });
}
