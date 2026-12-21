import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { sceneEntitySchema } from '../../data/schemas/defs-scenes/scene';
import { villeSchema } from '../../data/schemas/defs-scenes/ville';
import { sceneMetresPerTile } from '../../geometry/grid';
import { doublonDeVille, messageDuDoublon } from '../../lib/doublonsDeVille';
import { nextEntityId } from '../../lib/entityId';
import { buildScene } from '../../noyau/mapSpec';
import { lireEmprises } from '../../noyau/monde/bati/tracerEmprise';
import { herosDeScenario } from '../test-scenarios/_heros';
import type { TestScenario } from '../test-scenarios/_shared';

export function lireVille(brut: unknown) {
  const ville = villeSchema.parse(brut);
  const { size, heroStart } = ville.scene;
  if (heroStart[0] >= size[0] || heroStart[1] >= size[1]) throw new Error('Le départ du groupe est hors du plan de la ville.');
  const doublon = doublonDeVille(ville.secteurs);
  if (doublon?.espace === 'secteur') throw new Error('Secteur de ville en double : ' + doublon.id);
  if (doublon?.espace === 'quai ou ponton') throw new Error('Identifiant de quai ou de ponton en double : ' + doublon.id);
  if (doublon) throw new Error(messageDuDoublon(doublon));
  return ville;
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
    title: ville.label,
    tests: ville.scene.desc,
    partyNote: 'Soldat seul, dans la rue.',
    construire(idNeuf, cat) {
      const party = [herosDeScenario(idNeuf, 'soldat')];
      const repere = { origineDuReleve: ville.scene.origineDuReleve, metresPerTile: sceneMetresPerTile(cat['semences-de-scene.json']) };
      const emprises = lireEmprises(secteurs.flatMap((s) => s.emprises), repere, cat);
      const quais = secteurs.flatMap((s) => s.quais ?? []);
      const pontons = secteurs.flatMap((s) => s.pontons ?? []);
      const decors = parserSousCatalogue(sceneEntitySchema.array(), secteurs.flatMap((s) => s.decors), cat);
      if (!decors.success) throw decors.error;
      // buildScene pose le départ après les entités et lui donnerait un autre id en cas de collision.
      const identifiants = new Set([nextEntityId('heroStart', [])]);
      for (const e of decors.data) {
        if (e.kind !== 'prop') throw new Error('Le mobilier du relevé ne peut contenir que des décors.');
        if (!e.id.trim()) throw new Error('Un décor du relevé n’a pas d’identifiant.');
        if (identifiants.has(e.id)) throw new Error('Identifiant d’entité en double : ' + e.id);
        identifiants.add(e.id);
      }
      return {
        party,
        scene: buildScene({ ...ville.scene, emprises, quais, pontons, entities: decors.data }, cat),
      };
    },
  };
}
