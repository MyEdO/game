/**
 * La partie de test des pions : un scénario du catalogue commun ouvert par l'hôte (`ouvrirLaPartie`), sur ce qu'un jeu
 * de deux héros déclare.
 */
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import type { JeuOuvert, PartieOuverte } from '../../src/hote/partie';
import { nouvelEntete, ouvrirLaPartie, scenarioDeTest, type Entete } from '../../src/hote/partieDeTest';

const CATALOGUE = catalogueDeLaPartie([]);
const JEU: JeuOuvert = { tailleDuGroupe: 2, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } };

/** Un scénario du catalogue. */
type Scenario = (typeof CATALOGUE)[number];

/** Ce qu'une partie de test change aux rencontres de son scénario : `adverses`, la créature de chacun de leurs
 *  adversaires, à sa place, dans l'ordre ; `px`, ce que chaque victoire donne au groupe ; `butin`, les objets hors
 *  catalogue qu'elle donne à attribuer (`giveTrapping` sans héros). */
export interface Variante { adverses?: readonly string[]; px?: number; butin?: readonly string[] }

/** Le scénario `sc` sous la variante `v`, ce que chaque victoire donne joué après ce que la rencontre donnait déjà. */
const varie = (sc: Scenario, v: Variante): Scenario => ({
  ...sc,
  construire: (idNeuf, cat) => {
    const contenu = sc.construire(idNeuf, cat);
    const donne = [
      ...(v.px ? [{ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'groupe' as const, ops: [{ op: 'px' as const, amount: v.px }] } }] : []),
      ...(v.butin ?? []).map((custom) => ({ kind: 'effet' as const, effet: { type: 'giveTrapping' as const, custom } })),
    ];
    const adverses = new Map(contenu.scene.encounters.flatMap((e) => (e.members ?? []).flatMap((m, i) => {
      const id = v.adverses?.[i];
      return id ? [[m.entityId.id, id] as const] : [];
    })));
    return { ...contenu, scene: {
      ...contenu.scene,
      entities: contenu.scene.entities.map((x) => (adverses.has(x.id) ? { ...x, creature: { id: adverses.get(x.id)! } } : x)),
      encounters: donne.length ? contenu.scene.encounters.map((e) => ({ ...e, onVictory: { kind: 'sequence' as const, etapes: [...(e.onVictory ? [e.onVictory] : []), ...donne] } })) : contenu.scene.encounters,
    } };
  },
});

/** La partie du scénario `scenario` à la graine `graine`, à la cadence de combat `cadence`, sous la variante
 *  `variante` (`Variante`). */
export function partieDuScenario(scenario: string, graine: number, cadence: Entete['cadence'], variante: Variante = {}): PartieOuverte {
  const catalogue = Object.keys(variante).length ? [varie(scenarioDeTest(CATALOGUE, scenario), variante)] : CATALOGUE;
  return ouvrirLaPartie(catalogue, JEU, nouvelEntete(catalogue, scenario, { graine, cadence }), () => {});
}
