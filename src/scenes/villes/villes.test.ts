import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { dansLeContour, seCoupent } from '../../geometry/contour';
import { atelierDuMonde, decorsDuBati } from '../../noyau/monde/bati/atelierDuMonde';
import { battantDePorte, battantsOuverts, vantauxDePorte } from '../../noyau/monde/bati/charniere';
import { maisonsVoisines, signalementsDuBatiment } from '../../noyau/monde/batiment/verifications';
import { EYE_H } from '../../noyau/monde/relief';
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

type Plein = ReturnType<typeof battantsOuverts>[number];
const auMemeNiveau = (p: Plein, q: Plein) => p.haut > q.bas + 0.05 && p.bas < q.haut - 0.05;
const cotesDe = ({ contour }: Plein) => contour.map((a, i) => ({ a, b: contour[(i + 1) % contour.length] }));
const seTouchent = (p: Plein, q: Plein) => auMemeNiveau(p, q)
  && (cotesDe(p).some((s) => cotesDe(q).some((t) => seCoupent(s.a, s.b, t.a, t.b))) || dansLeContour(p.contour[0], q.contour) || dansLeContour(q.contour[0], p.contour));

describe.each(fichiers)('%s', (fichier) => {
  const ville = lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), cat);

  it('ne pose aucun décor d’un secteur dans une maison d’un autre', () => {
    const { secteurs } = ville;
    const maisons = secteurs.flatMap(({ id: secteur, emprises }) => emprises.map(({ id, contour }) => ({ secteur, id, contour })));
    expect(secteurs.flatMap(({ id, decors }) => decors.flatMap((d) => maisons
      .filter((m) => m.secteur !== id && dansLeContour(d.pos, m.contour)).map((m) => `${d.id} dans ${m.id}`)))).toEqual([]);
  });

  it.each(ville.secteurs.map(({ id }) => id))('%s : dessert chaque étage de chaque maison, et toutes les pièces de ses bâtiments entre leurs portes ouvertes, leurs meubles et les maisons voisines, relie chaque foyer au toit, et ne pose aucun meuble dans un conduit ni devant une porte qui s’ouvre', (id) => {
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
    const genants = meubles.filter((m) => [...conduits, ...debattements].some((o) => seTouchent(m, o)));
    expect([...batiments.flatMap((b, i) => signalementsDuBatiment(b, plans[i], [...pleins, ...maisonsVoisines(scene, b)])), ...isoles.map((e) => e.id), ...froids.map(() => `${id} : un foyer sans conduit`),
      ...genants.map(({ contour: [{ x, y }] }) => `${id} : le meuble en ${x.toFixed(1)}, ${y.toFixed(1)} est dans un conduit ou devant une porte`)]).toEqual([]);
  });
});

it('une ville dont deux courbes de niveau se croisent d’un secteur à l’autre ne se lit pas', () => {
  const brut = JSON.parse(readFileSync(`${import.meta.dirname}/${fichiers[0]}`, 'utf8'));
  const avec = (x: number) => [0, 1].map((i) => ({ ...brut.secteurs[0], id: `s${i}`, emprises: [], batiments: [], decors: [], courbesDeNiveau: [{ id: `c${i}`, altitudeM: 2, contour: [[0, 0], [10, 0], [10, 10], [0, 10]].map(([u, v]) => ({ x: u + i * x, y: v + i * x })) }] }));
  expect(() => lireVille({ ...brut, secteurs: avec(5) }, cat)).toThrow('Deux courbes de niveau se croisent : c0 et c1.');
  expect(lireVille({ ...brut, secteurs: avec(20) }, cat).secteurs[1].courbesDeNiveau).toHaveLength(1);
});
