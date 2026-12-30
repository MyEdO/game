/**
 * Setup de la suite de tests (`vitest.config.ts`, #2817, #3058) : ce que l'ouverture d'un propriétaire du jeu
 * (`ouvrirLeProprietaire`, graine, règles, cadence, dés fixés, séquences) ne remet pas, une fois pour la suite. Le gel
 * du catalogue au chargement (#2097) ; avant chaque test, le drapeau de ré-entrance `onOwnTestFailed` ; en fin de
 * fichier, les singletons de module que l'ouverture pose (`remettreLesSingletons`, `singletons.testkit.ts`) : le corps
 * de module du fichier suivant s'évalue hors de tout `beforeEach` et de toute ouverture ; après chaque
 * test, la garde de partage (#2097) sur l'état du propriétaire branché (`jeuBranche`), lue avant le vidage du registre
 * des scènes, puis ce vidage. Les `afterEach` jouent avant les `onTestFinished` : le banc qui ferme à la fin de son test
 * (`src/noyau/banc.testkit.ts`) est encore branché ici. Après chaque FICHIER, le propriétaire qu'il a laissé ouvert se
 * suspend (`suspendreLeJeuBranche`) : sa plateforme retirée, ses écoutes coupées, son jeu débranché. Le graphe est
 * partagé par worker (`isolate: false`, `vitest.config.ts`), et un fichier dont les tests jouent une même partie
 * la tient jusqu'à son dernier test. Sous le lanceur, les workers se partagent les compositions de jeu déjà jugées
 * (`jugementsSurDisque`, #5041).
 */
import { afterAll, afterEach, beforeEach } from 'vitest';
import './data/overrides';
import { jeuBranche, suspendreLeJeuBranche } from './noyau/branchement';
import { resetSceneRegistry, scenesDuRegistre } from './noyau/monde/registreDesScenes';
import { partagerLesJugements } from './hote/jugementsPartages';
import { jugementsSurDisque } from './jugementsSurDisque.testkit';
import { remettreLesSingletons } from './singletons.testkit';
import { resetIssueDuTest } from './noyau/triggeredEffects';
import { messagePartage, partagesDeLEtat } from './scenes/partage.testkit';

const dossierDesJugements = process.env.WFRP_TESTS_JUGEMENTS;
if (dossierDesJugements) partagerLesJugements(jugementsSurDisque(dossierDesJugements));

beforeEach(() => {
  resetIssueDuTest();
});

afterEach(() => {
  const jeu = jeuBranche();
  const partages = jeu ? partagesDeLEtat(jeu.get(), scenesDuRegistre()) : [];
  resetSceneRegistry();
  const verdict = messagePartage(partages);
  if (verdict) throw new Error(verdict);
});

afterAll(() => {
  remettreLesSingletons();
  suspendreLeJeuBranche();
});
