/** Le pont porte à Godot ce que chaque réponse à une infraction engage, et la fenêtre le montre au survol et sous l'option.
 *  LDB 40 l.25-31 ; MyEdO/game#7680 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { chebyshev } from '../../../src/engine/grid';
import { zonesDeLaFiche } from '../../../src/hote/fiche';
import { ecrireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { surUnBancHorsTest } from '../../../src/noyau/banc.testkit';
import { mettreUneZoneEnPose, ouvrirUneInfraction, PRIX_DU_NAIN } from '../../../src/scenes/infractionDeTest.testkit';
import { snapshotSave } from '../../../src/noyau/persistance/save';
import { HEROS } from '../../../src/scenes/test-scenarios/pretre-et-commandements';
import { contenu as contenuDeTest } from '../../../src/scenes/fixtures/contenuDuCommun';
import { noeudsDeLaScene } from '../scenes.testkit';
import { bulleDeLApercu } from './pont';
import { drainer, suiteDe, table } from './pont.testkit';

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

it('la fiche dite à Godot montre au survol du culte un texte sans marque de gras', () => {
  const fiche = surUnBancHorsTest((banc) => {
    ouvrirUneInfraction(banc);
    return zonesDeLaFiche(banc.getState(), { porteur: HEROS.sigmar });
  });
  const culte = fiche['fiche.sections'].flatMap((x) => x.elements).find((e) => e.id === 'foi/culte');
  expect(JSON.parse(JSON.stringify(culte, bulleDeLApercu)).detail).toMatch(/^Siège du Pouvoir : /);
});

it('la zone en pose, l’écran offre de renoncer au sort jeté ; le geste joué, il se ferme sur l’Action dépensée (LDB 47 l.15, l.28)', () => {
  const save = surUnBancHorsTest((banc) => {
    mettreUneZoneEnPose(banc);
    return snapshotSave(banc.getState(), '2026-12-25T09:00:00Z');
  });
  const { appel, stockage } = table();
  expect(ecrireLaSauvegarde(stockage, contenuDeTest, 1, save)).toBe(true);
  const { vue } = suiteDe(appel('charger', { charger: 1 }));
  const tour = vue.zones['combat.offres'];
  expect(tour.flatMap((c) => c.valeurs.map((b) => [c.id, b.id, b.refus !== null]))).toEqual([['economie/aucun', 'retour-zone', false], ['economie/aucun', 'renoncement-zone', false], ['economie/aucun', 'fin-de-tour', true]]);
  const renoncer = tour[0].valeurs[1];
  expect([renoncer.libelle, renoncer.jeu]).toEqual(['Renoncer au sort (il est perdu)', { type: 'jetAnnuler', args: ['incantation'] }]);
  const { suite } = drainer(appel, appel('jouer', renoncer.jeu as never));
  expect([suite.vue.zones['combat.offres'].flatMap((c) => c.valeurs).some((b) => b.id === 'renoncement-zone'), suite.vue.projection.combat?.actif?.action]).toEqual([false, 'prise']);
});

it('la zone en pose sur une scène à cases, la vue ouvre le champ sur chaque case où elle se pose ; le clic la pose (LDB 47 l.15)', () => {
  const save = surUnBancHorsTest((banc) => {
    mettreUneZoneEnPose(banc);
    return snapshotSave(banc.getState(), '2026-12-25T09:00:00Z');
  });
  const { appel, stockage } = table();
  expect(ecrireLaSauvegarde(stockage, contenuDeTest, 1, save)).toBe(true);
  const { vue } = suiteDe(appel('charger', { charger: 1 }));
  expect([vue.champ, [...new Set(vue.cases.map((c) => c.zone))]]).toEqual(['cliquerLaCase', ['pose']]);
  const occupees = Object.keys(vue.occupants).map((k) => k.split(',').map(Number));
  const loin = vue.cases.find(({ case: c }) => occupees.every(([x, y]) => chebyshev({ x, y }, c) > 6))!;
  const { suite } = drainer(appel, appel('jouer', { type: vue.champ, args: [loin.case] } as never));
  expect([suite.vue.zones['combat.offres'].flatMap((c) => c.valeurs).some((b) => b.id === 'renoncement-zone'), suite.vue.projection.combat?.actif?.action, suite.vue.cases.filter((c) => c.zone === 'pose')]).toEqual([false, 'prise', []]);
});
