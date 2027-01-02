/**
 * Les offres d'un lieu lues à l'hôte texte (`lire offres`, MyEdO/game#7489) : le service, l'offre par id et libellé, ce
 * qu'elle paie au solde ou coûte en gages, son récit, et la raison d'une fermée.
 */
import { afterEach, expect, it } from 'vitest';
import { flowFromEffects } from '../../src/noyau/monde/flow';
import { carteEcrite } from '../../src/noyau/worldMap';
import { groupeDeScenario } from '../../src/scenes/test-scenarios/_heros';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { emptyScene } from '../../src/noyau/monde/sceneNeuve';

const BOURG: TestScenario = {
  id: 'bourg-de-fixture', order: 1, category: 'scenarios', icon: 'navigation/campagne', title: 'Bourg', tests: 'Fixture.', partyNote: 'Soldat', money: { gold: 2, silver: 0, brass: 0 },
  construire: (idNeuf, cat) => ({
    party: groupeDeScenario(idNeuf, ['soldat']),
    scene: { ...emptyScene('bourg', 6, 6, cat), entities: [{ id: 'depart', kind: 'heroStart', pos: { x: 1, y: 1 } }] },
    worldMap: carteEcrite({
      id: 'carte-de-fixture', label: 'Carte', routes: [],
      places: [{
        id: 'bourg', label: 'Bourg', pos: { x: 50, y: 50 }, scene: { id: 'bourg' },
        services: [{
          id: 'halle', kind: { id: 'place' }, label: 'La halle',
          offres: [
            { id: 'escorter', label: 'Escorter un convoi', flow: flowFromEffects([{ type: 'setObjective', id: 'convoi', titre: 'Le convoi', desc: 'Mener le convoi au pont.', montantAuSolde: { brass: 480 } }]) },
            { id: 'engager', label: 'Engager un braconnier', flow: flowFromEffects([{ type: 'engagerAGages', personne: { profil: { id: 'humain' }, carriere: { id: 'braconnier' }, niveau: 1 } }]) },
            { id: 'crier', label: 'Crier la nouvelle', when: { kind: 'flag', expr: 'nouvelle' }, refus: { texte: 'Aucune nouvelle à crier.' }, flow: flowFromEffects([{ type: 'journal', desc: 'On vous écoute.' }]) },
          ],
        }],
      }],
    }),
  }),
};

afterEach(fermerLaTable);

it('l’écran du lieu dit chaque offre, son montant ou ses gages, son récit, et la raison d’une fermée', () => {
  const t = table(undefined, [BOURG]);
  t.nouvelle(BOURG.id);
  const r = t.jouer(verbe('ouvrirLeLieu'));
  expect(r.erreur, r.texte).toBeFalsy();
  expect(r.texte).toContain('lire {"quoi":"offres"}');
  expect(t.lire('offres').lignes[0]).toMatch(/^halle · La halle · 1 fermée/);
  const { lignes } = t.lire('offres', { toutes: true });
  expect(lignes[0]).toBe('halle · La halle');
  expect(lignes).toContainEqual('  escorter · Escorter un convoi · au solde 2 CO · Mener le convoi au pont.');
  expect(lignes.find((l) => l.startsWith('  engager'))).toMatch(/^ {2}engager · Engager un braconnier · gages .+ par semaine$/);
  expect(lignes).toContainEqual('  crier · Crier la nouvelle · fermée : Aucune nouvelle à crier.');
});
