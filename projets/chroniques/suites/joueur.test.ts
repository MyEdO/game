// @vitest-environment jsdom
import { verifierLaPartieJoueur } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';

verifierLaPartieJoueur({ demarrer, partie }, 'chroniques', 'Altdorf', 'Altdorf');
