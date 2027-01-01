/** La campagne des chroniques sans aucun supplément au choix (MyEdO/game#4919). */
import { it } from 'vitest';
import { jouerSansSupplement } from '../../../src/sansSupplement.testkit';
import { partie } from '../partie';

it('s’ouvre, se joue, se sauve et se rouvre', () => jouerSansSupplement(partie), 300_000);
