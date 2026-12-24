import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { dansLeContour, seCoupent } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { atelierDuMonde } from '../../noyau/monde/bati/atelierDuMonde';
import { battantDePorte, battantsOuverts, vantauxDePorte } from '../../noyau/monde/bati/charniere';
import { maisonsVoisines, signalementsDuBatiment } from '../../noyau/monde/batiment/verifications';
import { EYE_H } from '../../noyau/monde/relief';
import type { Scene } from '../../noyau/monde/scene';
import { decorsDuBati, obstaclesDesDecors } from '../../noyau/monde/volume/passagesDuCorps';
import { lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();
/** Les villes parmi les `fichiers` du dossier : leur nom de fichier et leur document lu. */
export const villesDe = (fichiers: readonly string[]) => fichiers.filter((f) => f.endsWith('.json'))
  .map((fichier): [string, ReturnType<typeof lireVille>] => [fichier, lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), cat)]);

const etagesDe = ({ batisseur: b }: NonNullable<Scene['emprises']>[number]) => b?.type === 'maisonMarchande' ? b.floors : 0;

/** Un appel n'étale jamais une collection de la taille de la ville : ses arguments passent par la pile, courte dans un fil de fond. */
const ARGUMENTS_AU_PLUS = 5_000;
const { push } = Array.prototype;
type Plein = ReturnType<typeof battantsOuverts>[number];
const auMemeNiveau = (p: Plein, q: Plein) => p.haut > q.bas + 0.05 && p.bas < q.haut - 0.05;
const cotesDe = ({ contour }: Plein) => contour.map((a, i) => ({ a, b: contour[(i + 1) % contour.length] }));
const seTouchent = (p: Plein, q: Plein) => auMemeNiveau(p, q)
  && (cotesDe(p).some((s) => cotesDe(q).some((t) => seCoupent(s.a, s.b, t.a, t.b))) || dansLeContour(p.contour[0], q.contour) || dansLeContour(q.contour[0], p.contour));

/** Juge les intérieurs d'une part des secteurs de toutes les villes : celle de l'essai `url`, parmi les `interieurs-<n>.test.ts` des `fichiers` du dossier. */
export function jugerLesInterieurs(fichiers: readonly string[], url: string) {
  beforeEach(() => {
    Array.prototype.push = function (...ajouts: unknown[]) {
      if (ajouts.length > ARGUMENTS_AU_PLUS) throw new RangeError(`${ajouts.length} éléments étalés dans un seul push`);
      return Reflect.apply(push, this, ajouts);
    };
  });
  afterEach(() => { Array.prototype.push = push; });

  const parts = fichiers.filter((f) => /^interieurs-\d+\.test\.ts$/.test(f)), part = parts.indexOf(basename(fileURLToPath(url)));
  const secteurs = villesDe(fichiers).flatMap(([fichier, ville]) => ville.secteurs.map(({ id }) => ({ fichier, ville, id })));
  it.each(secteurs.filter((_, i) => i % parts.length === part))('$fichier, $id : dessert chaque étage de chaque maison, et toutes les pièces de ses bâtiments entre leurs portes ouvertes, leurs meubles et les maisons voisines, relie chaque foyer au toit, et ne pose aucun meuble dans un conduit ni devant une porte qui s’ouvre', ({ ville, id }) => {
    let n = 0;
    const { scene } = scenarioDeVille(ville, id).construire(() => `e${n++}`, cat);
    const maisons = (scene.emprises ?? []).filter((e) => etagesDe(e) > 1);
    if (!maisons.length && !scene.batiments?.length) return;
    const decors = decorsDuBati(scene, cat);
    const { escaliers, batiments, plans, sansAcces, conduits, portes } = atelierDuMonde(scene, decors);
    const froids = decors.foyers.filter(({ solM, sommetM }) => !conduits.some((c) => Math.abs(c.bas - solM - sommetM) < 1e-6));
    const desservies = new Set([...escaliers.map((s) => s.emprise), ...batiments.flatMap((b) => b.emprises)]);
    const isoles = maisons.filter((e) => !desservies.has(e.id) || sansAcces.some((s) => s.emprise === e.id && s.niveaux.some((n) => n < etagesDe(e))));
    const meubles = obstaclesDesDecors(scene, cat, EYE_H), pleins = [...battantsOuverts(portes), ...conduits, ...meubles];
    const debattements = portes.filter((p) => !p.leveeM).flatMap((p) => vantauxDePorte(p).flatMap((v) => Array.from({ length: 19 }, (_, i): Plein => (
      { bas: p.baseM ?? 0, haut: (p.baseM ?? 0) + p.hauteur, contour: battantDePorte(v, i / 20).map(({ x, z }) => ({ x, y: z })) }))));
    const unGenant = indexDeBoites([...conduits, ...debattements].map((o) => [boiteDe(o.contour), o] as const), 1);
    const genants = meubles.filter((m) => { const { x0, y0, x1, y1 } = boiteDe(m.contour); return unGenant({ x: x0, y: y0 }, { x: x1, y: y1 }, (o) => seTouchent(m, o)); });
    expect([...batiments.flatMap((b, i) => signalementsDuBatiment(b, plans[i], [...pleins, ...maisonsVoisines(scene, b)])), ...isoles.map((e) => e.id), ...froids.map(() => `${id} : un foyer sans conduit`),
      ...genants.map(({ contour: [{ x, y }] }) => `${id} : le meuble en ${x.toFixed(1)}, ${y.toFixed(1)} est dans un conduit ou devant une porte`)]).toEqual([]);
  });
}
