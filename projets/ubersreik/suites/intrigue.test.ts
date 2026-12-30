/** L'intrigue du bourgmestre d'Ubersreik (MyEdO/game#7489) : l'intrigant amène Ernst Maler à soutenir un aspirant Maître de
 *  Guilde. BIU 04 l.27 ; BIU 13 l.65, l.68 ; BIU 14 l.20 */
import { describe } from 'vitest';
import { verifierLIntrigueDuPaquet } from '../../../src/noyau/intrigueAuLieu.testkit';
import { contenu, ubersreik } from '../contenu';

describe('l’appui du bourgmestre', () => {
  verifierLIntrigueDuPaquet({
    campagne: ubersreik, profils: contenu.profilsDeCompagnie!, coeur: '4e', carriere: 'emissaire', lieu: 'marktplatz', service: 'parvis-de-l-hotel-de-ville',
    taverne: { lieu: 'marktplatz', service: 'cochon-qui-explose' }, amorce: 'appuyer-un-maitre-de-guilde', objectif: 'appui-du-bourgmestre', paye: 1200,
  });
});
