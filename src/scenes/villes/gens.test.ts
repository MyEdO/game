import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { peuplementSchema } from '../../data/schemas/defs-scenes/peuplement';
import { lireLesPlacesDeVille, ouvrirLaVille, tenuA } from '../../noyau';
import { releverLeBati } from '../../noyau/monde/bati/atelierDuMonde';
import { journeeDeLaVille } from '../../noyau/monde/ville/presences';
import { publierLesGens } from '../../noyau/monde/ville/publication';
import { decorsDuBati } from '../../noyau/monde/volume/passagesDuCorps';
import gensDUbersreik from '../peuplements/ubersreik.json';
import gensDuVal from '../peuplements/val-des-aulnes.json';
import valDesAulnes from './val-des-aulnes.json';
import { lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();

/** Une ville n'a besoin que de ses deux fichiers : son bâti et son peuplement. */
it('le Val des Aulnes vit de ses seules données : chacun y loge, y travaille et y passe son jour', () => {
  const val = lireVille(valDesAulnes, cat);
  let n = 0;
  const { scene: village } = scenarioDeVille(val).construire(() => `e${n++}`, cat), sien = parserSousCatalogue(peuplementSchema, gensDuVal, cat).data!;
  const { sansAtelier: oisifs, ...tout } = publierLesGens({ scene: village, bati: releverLeBati(village, decorsDuBati(village, cat)), cat, secteurs: val.secteurs, peuplement: sien, fiches: [], adresses: [], effectifs: [] });
  expect([tout.gens.length, oisifs]).toEqual([9, []]);
  const { ville, placeDe } = ouvrirLaVille(tout, { adresses: new Map(), places: lireLesPlacesDeVille([], new Map()), evenements: [], cat });
  for (const moments of journeeDeLaVille(ville, 3).values()) expect(placeDe(tenuA(moments, (3 * 24 + 27) * 60)!.ou)?.couche).toBeDefined();
  expect(placeDe(tenuA(journeeDeLaVille(ville, 3).get('val/charron/0')!, (3 * 24 + 10) * 60)!.ou)).toMatchObject({ local: 'atelier-de-la-place' });
  const dehors = [...journeeDeLaVille(ville, 3).values()].flat().filter(({ ou }) => 'devant' in ou);
  expect(dehors.length).toBeGreaterThan(5);
});

/** Une carrière de la 5e édition est tenue ou absente comme sa jumelle de la 4e. */
const jumelle = (id: string) => id.replace(/-5e$/, '');
it('à Ubersreik, chaque carrière du catalogue est d’un métier, ou absente et dite pourquoi, et un artisan dit son Métier', () => {
  const { metiers, carrieresAbsentes = [] } = parserSousCatalogue(peuplementSchema, gensDUbersreik, cat).data!;
  const tenues = new Set(metiers.map((m) => jumelle(m.career.id))), absentes = carrieresAbsentes.flatMap((a) => a.carrieres.map(jumelle));
  expect(collectionDuCatalogue('careers', cat).filter(({ id }) => !tenues.has(jumelle(id)) && !absentes.includes(jumelle(id))).map(({ id }) => id)).toEqual([]);
  expect(absentes.filter((id, i) => tenues.has(id) || absentes.indexOf(id) !== i)).toEqual([]);
  expect(metiers.filter((m) => m.career.id === 'artisan' && m.specialite?.id !== 'metier').map(({ id }) => id)).toEqual([]);
});
