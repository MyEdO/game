// @vitest-environment jsdom
import { verifierLEcranTitre } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';

verifierLEcranTitre({ demarrer, partie }, 'Altdorf');
