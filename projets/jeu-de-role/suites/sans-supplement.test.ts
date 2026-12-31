/** Chaque campagne du jeu de rôle sans aucun supplément au choix (MyEdO/game#4919). */
import { it } from 'vitest';
import { jouerSansSupplement } from '../../../src/sansSupplement.testkit';
import { JEUX } from '../partie';

it.each(JEUX.map((j) => [j.id, j] as const))('%s s’ouvre, se joue, se sauve et se rouvre', (_, jeu) => jouerSansSupplement(jeu.ouvrir().partie), 300_000);
