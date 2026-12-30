// @vitest-environment jsdom
import { verifierLaPartieJoueur } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { sansEvenementDInterlude } from '../../../src/noyau/cascade.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';

verifierLaPartieJoueur({ demarrer, partie }, 'chroniques', 'Altdorf', 'Altdorf', sansEvenementDInterlude);
