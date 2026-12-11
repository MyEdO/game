import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { GLYPHES_RESERVES } from './schemas/grammaire/carte-ascii';
import { sceneToAscii } from '../noyau/monde/sceneToAscii';
import { buildOperaFloorplan } from '../scenes/opera/floorplan';

const CAT = catalogueDuProcessus();

/** Les trois légendes de l'export — cases, arêtes, zones — sur la scène la plus riche du dépôt (l'Opéra : deux couches,
 *  murs à apparence, relief). */
describe('sceneToAscii — les trois légendes sont disjointes (#1789)', () => {
  it('aucun char n’est partagé entre la légende de CASES, celle d’ARÊTES et celle de ZONES', () => {
    const ex = sceneToAscii(buildOperaFloorplan(CAT), CAT);
    const espaces = { cases: Object.keys(ex.legend), arêtes: Object.keys(ex.wallLegend), zones: Object.keys(ex.zoneLegend) };
    // `-`/`|` sont les mots NUS de la grammaire : l'export les pose en légende d'arêtes quand toutes
    // les cloisons portent une apparence — ils ne sortent d'aucun allocateur et ne collisionnent rien.
    const alloues = (chars: string[]) => chars.filter((c) => !GLYPHES_RESERVES.has(c));
    for (const [a, b] of [['cases', 'arêtes'], ['cases', 'zones'], ['arêtes', 'zones']] as const) {
      const communs = alloues(espaces[a]).filter((c) => alloues(espaces[b]).includes(c));
      expect(communs, `chars servis À LA FOIS en légende ${a} et en légende ${b} : ${communs.join(', ')}`).toEqual([]);
    }
  });
});
