/** Le pont porte à Godot ce que chaque réponse à une infraction engage, et la fenêtre le montre au survol et sous l'option.
 *  LDB 40 l.25-31 ; MyEdO/game#7680 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ecrireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { surUnBancHorsTest } from '../../../src/noyau/banc.testkit';
import { ouvrirUneInfraction, PRIX_DU_NAIN } from '../../../src/scenes/infractionDeTest.testkit';
import { snapshotSave } from '../../../src/noyau/persistance/save';
import { contenu as contenuDeTest } from '../../../src/scenes/fixtures/contenuDuCommun';
import { noeudsDeLaScene } from '../scenes.testkit';
import { suiteDe, table } from './pont.testkit';

const scene = (chemin: string): string => readFileSync(new URL(`../projet/${chemin}`, import.meta.url), 'utf8');

it('la vue porte le détail de chaque valeur du choix', () => {
  const save = surUnBancHorsTest((banc) => {
    ouvrirUneInfraction(banc);
    return snapshotSave(banc.getState(), '2026-12-23T09:00:00Z');
  });
  const { appel, stockage } = table();
  expect(ecrireLaSauvegarde(stockage, contenuDeTest, 1, save)).toBe(true);
  const { vue } = suiteDe(appel('charger', { charger: 1 }));
  const valeurs = vue.zones['fenetre.reglages'].flatMap((e) => (e.type === 'choix' ? e.valeurs.map((v) => [v.libelle, v.detail]) : []));
  expect(valeurs).toEqual([['Renoncer', 'Le geste est abandonné, sans Point de Péché.'], ['Persister', PRIX_DU_NAIN]]);
});

it('chaque fenêtre dont un choix d’étape se règle dessine le détail sous l’option, le bouton le dit au survol', () => {
  const detail = noeudsDeLaScene(scene('composants/valeurDeChoix.tscn')).find((n) => n.parent === 'Detail')!.bloc;
  expect(detail).toMatch(/champ = "detail"\ncacher_si_nul = true/);
  expect(scene('composants/choixDetaille.tscn')).toContain('"bouton:valeurDeChoix"');
  expect(scene('composants/bouton.tscn')).toMatch(/champ = "detail"\npropriete = &"tooltip_text"/);
  for (const ecran of ['fenetre', 'interlude', 'voyage', 'batailleDeMasse', 'document']) expect(scene(`ecrans/${ecran}.tscn`), ecran).toMatch(/source = "fenetre\.reglages"\nformes = PackedStringArray\("choix:choixDetaille"\)/);
});
