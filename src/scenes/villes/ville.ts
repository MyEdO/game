import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { LISTES_DU_TERRAIN, refusDesCourbes, type ListeDuTerrain } from '../../data/schemas/grammaire/terrain';
import { sceneEntitySchema } from '../../data/schemas/defs-scenes/scene';
import { villeSchema } from '../../data/schemas/defs-scenes/ville';
import { sceneMetresPerTile } from '../../geometry/grid';
import { boiteDe } from '../../geometry/indexDeBoites';
import { doublonDeVille, messageDuDoublon } from '../../lib/doublonsDeVille';
import { nextEntityId } from '../../lib/entityId';
import { tableTotale } from '../../lib/tableTotale';
import { buildScene } from '../../noyau/mapSpec';
import { refusDesCourtines } from '../../noyau/monde/bati/ronde';
import { lireEmprises } from '../../noyau/monde/bati/tracerEmprise';
import type { Scene } from '../../noyau/monde/scene';
import { contourAuNiveau } from '../../noyau/monde/volume/partsDesCases';
import { herosDeScenario } from '../test-scenarios/_heros';
import type { TestScenario } from '../test-scenarios/_shared';

/** `v` est le rang d'une case parmi `n`. */
const estUnRang = (v: number, n: number) => Number.isInteger(v) && v >= 0 && v < n;

/** La ville `brut` lue sous le catalogue `cat`, ses ids uniques entre secteurs, son départ dans son plan et chaque courtine tracée, ou l'erreur qui
 *  la refuse. */
export function lireVille(brut: unknown, cat: Catalogue) {
  const lue = parserSousCatalogue(villeSchema, brut, cat);
  if (!lue.success) throw lue.error;
  const ville = lue.data;
  const { dimensions, heroStart } = ville.scene;
  if (!estUnRang(heroStart.x, dimensions.w) || !estUnRang(heroStart.y, dimensions.h)) throw new Error('Le départ du groupe est hors du plan de la ville.');
  const doublon = doublonDeVille(ville.secteurs);
  if (doublon) throw new Error(messageDuDoublon(doublon));
  const refus = refusDesCourbes(ville.secteurs.flatMap((s) => s.courbesDeNiveau ?? []));
  if (refus) throw new Error(refus);
  const courtines = refusDesCourtines({ emprises: ville.secteurs.flatMap((s) => s.emprises), origineDuReleve: ville.scene.origineDuReleve, metresPerTile: sceneMetresPerTile(cat['semences-de-scene.json']) });
  if (courtines.length) throw new Error(courtines.join('\n'));
  return ville;
}

/** Jusqu'où (m) d'un secteur une maison ferme encore ses cours. */
const COUR_AU_PLUS_M = 40;
/** Les contours au sol des maisons hors du secteur `secteur`, en cases : ceux de ses voisines ferment ses cours. */
export function autourDuSecteur(ville: ReturnType<typeof lireVille>, secteur: string, cat: Catalogue) {
  const m = sceneMetresPerTile(cat['semences-de-scene.json']), ici = ville.secteurs.find((s) => s.id === secteur)!;
  const { x0, y0, x1, y1 } = boiteDe(ici.emprises.flatMap((e) => e.contour), COUR_AU_PLUS_M / m);
  return ville.secteurs.filter((s) => s !== ici).flatMap((s) => s.emprises.filter(({ contour }) => contour.some((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1)).map((e) => contourAuNiveau(e, 0, m)));
}

export function scenarioDeVille(ville: ReturnType<typeof lireVille>, secteur?: string): TestScenario {
  const zone = secteur === undefined ? undefined : ville.secteurs.find((s) => s.id === secteur);
  if (secteur !== undefined && !zone) throw new Error('Secteur de ville inconnu : ' + secteur);
  const secteurs = zone ? [zone] : ville.secteurs;
  return {
    id: ville.scene.id,
    order: 0,
    category: 'rendu',
    icon: 'scenario/village',
    partyNote: 'Soldat seul, dans la rue.',
    title: ville.label,
    tests: ville.scene.desc,
    construire(idNeuf, cat) {
      const party = [herosDeScenario(idNeuf, 'soldat', cat)];
      const repere = { origineDuReleve: ville.scene.origineDuReleve, metresPerTile: sceneMetresPerTile(cat['semences-de-scene.json']) };
      const emprises = lireEmprises(secteurs.flatMap((s) => s.emprises), repere, cat);
      const batiments = secteurs.flatMap((s) => s.batiments ?? []);
      const quais = secteurs.flatMap((s) => s.quais ?? []);
      const pontons = secteurs.flatMap((s) => s.pontons ?? []);
      const terrain = tableTotale(LISTES_DU_TERRAIN, (liste) => secteurs.flatMap((s): readonly unknown[] => s[liste] ?? [])) as Pick<Scene, ListeDuTerrain>;
      const decors = parserSousCatalogue(sceneEntitySchema.array(), secteurs.flatMap((s) => s.decors), cat);
      if (!decors.success) throw decors.error;
      // buildScene pose le départ après les entités et lui donnerait un autre id en cas de collision.
      const identifiants = new Set([nextEntityId('heroStart', [])]);
      for (const e of decors.data) {
        if (!e.id.trim()) throw new Error('Un décor du relevé n’a pas d’identifiant.');
        if (identifiants.has(e.id)) throw new Error('Identifiant d’entité en double : ' + e.id);
        identifiants.add(e.id);
      }
      const { dimensions: { w, h }, heroStart: { x, y }, ...scene } = ville.scene;
      return {
        party,
        scene: buildScene({ ...scene, size: [w, h], heroStart: [x, y], emprises, batiments, quais, pontons, ...terrain, entities: decors.data }, cat),
      };
    },
  };
}
