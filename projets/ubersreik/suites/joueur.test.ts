// @vitest-environment jsdom
import { verifierLaPartieJoueur } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { demarrer } from '../page';

verifierLaPartieJoueur(demarrer, 'ubersreik', 'Roche Noire');
