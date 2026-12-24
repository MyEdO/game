/** L'intrigue du bourgmestre d'Ubersreik (MyEdO/game#7489) : l'intrigant amène Ernst Maler à soutenir un aspirant Maître de
 *  Guilde. Livre d'Ubersreik 01 l.217 ; Livre d'Ubersreik 04 l.268, l.272, l.301 */
import { describe } from 'vitest';
import { verifierLIntrigueDuPaquet } from '../../../src/noyau/intrigueAuLieu.testkit';
import { contenu, ubersreik } from '../contenu';

describe('l’appui du bourgmestre', () => {
  verifierLIntrigueDuPaquet({
    campagne: ubersreik, profils: contenu.profilsDeCompagnie!, coeur: '4e', carriere: 'emissaire', lieu: 'marktplatz', service: 'parvis-de-l-hotel-de-ville',
    taverne: { lieu: 'marktplatz', service: 'cochon-qui-explose' }, amorce: 'appuyer-un-maitre-de-guilde', objectif: 'appui-du-bourgmestre', paye: 1200,
  });
});
