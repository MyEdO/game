/**
 * Les SINGLETONS DE MODULE du moteur, du noyau et de l'hôte qu'un test peut poser, remis à leur état de départ. Les deux setups
 * l'appellent en fin de fichier : sous `isolate: false`, le corps de module du fichier suivant s'évalue hors de tout
 * `beforeEach` (#3503). Le web (`src/test-setup.ts`) l'appelle aussi avant chaque test ; le noyau
 * (`src/test-setup-noyau.ts`) non, l'ouverture du propriétaire posant ces singletons pour tout son fichier.
 */
import { effacerLesSurcharges } from './engine/policy';
import { resetCadence } from './engine/cadence';
import { resetDesFixes } from './engine/fixedDie';
import { seedBattleRng } from './noyau/battleRng';
import { reglerLeTutoriel, TUTORIEL_DEFAUT } from './noyau/tutoriel';
import { resetIssueDuTest } from './noyau/triggeredEffects';
import { remettreLaBibliotheque } from './hote/catalogue.testkit';

export function remettreLesSingletons(): void {
  effacerLesSurcharges();
  resetCadence();
  resetDesFixes();
  reglerLeTutoriel(TUTORIEL_DEFAUT);
  seedBattleRng(1); // #1788
  resetIssueDuTest();
  remettreLaBibliotheque();
}
