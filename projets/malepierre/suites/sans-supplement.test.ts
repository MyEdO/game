/** Malepierre sans aucun supplément au choix (MyEdO/game#4919). Son premier tour ne se joue pas ici : ses bandes s'y livrent une bataille
 *  entière, une minute et demie d'essai. */
import { it } from 'vitest';
import { jouerSansSupplement } from '../../../src/sansSupplement.testkit';
import { partie } from '../partie';

it('s’ouvre, joue son ouverture, se sauve et se rouvre', () => jouerSansSupplement(partie, { tour: false }), 300_000);
