import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { peuplementSchema } from '../../data/schemas/defs-scenes/peuplement';
import { journeeDeLaVille, lireLesPlacesDeVille, ouvrirLaVille, publierLesGens, tenuA } from '../../noyau';
import { releverLeBati } from '../../noyau/monde/bati/atelierDuMonde';
import { reperesDuReleve } from '../../noyau/monde/reperesDuReleve';
import { decorsDuBati } from '../../noyau/monde/volume/passagesDuCorps';
import gensDuVal from '../peuplements/val-des-aulnes.json';
import valDesAulnes from './val-des-aulnes.json';
import { lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();

/** Une ville n'a besoin que de ses deux fichiers : son bâti et son peuplement. */
it('le Val des Aulnes vit de ses seules données : chacun y loge, y travaille et y passe son jour', () => {
  const val = lireVille(valDesAulnes, cat);
  let n = 0;
  const { scene: village } = scenarioDeVille(val).construire(() => `e${n++}`, cat), sien = parserSousCatalogue(peuplementSchema, gensDuVal, cat).data!;
  const { enReleve } = reperesDuReleve(village), devant = (id: string) => { const { contour } = village.emprises!.find((e) => e.id === id)!, { x, y } = enReleve(contour[0]); return { x: x - 3, z: y - 3 }; };
  const lieux = [{ id: 'auberge', position: devant('auberge-des-aulnes') }, { id: 'place', position: devant('atelier-de-la-place') }];
  const { sansToit: dehors, sansAtelier: oisifs, ...tout } = publierLesGens({ scene: village, bati: releverLeBati(village, decorsDuBati(village, cat)), cat, secteurs: val.secteurs, peuplement: sien, fiches: [], adresses: lieux, effectifs: [] });
  expect([tout.gens.length, dehors, oisifs]).toEqual([9, [], []]);
  const { ville, placeDe } = ouvrirLaVille(tout, { adresses: new Map(lieux.map(({ id, position }) => [id, { arrivee: position }])), places: lireLesPlacesDeVille([], new Map()), evenements: [], cat });
  for (const moments of journeeDeLaVille(ville, 3).values()) expect(placeDe(tenuA(moments, (3 * 24 + 27) * 60)!.ou)?.couche).toBeDefined();
  expect(placeDe(tenuA(journeeDeLaVille(ville, 3).get('val/charron/0')!, (3 * 24 + 10) * 60)!.ou)).toMatchObject({ local: 'atelier-de-la-place' });
});
