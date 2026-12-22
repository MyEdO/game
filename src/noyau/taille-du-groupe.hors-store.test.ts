/**
 * La taille engagée du groupe (`EtatDeJeu.tailleDuGroupe`, MyEdO/game#5250) : le jeu la déclare, l'hôte la pose à chaque
 * ouverture de la partie (`ouvrirAuGroupe`), un groupe posé en bloc (`fixerLeGroupe`) l'engage entier ; elle borne les
 * emplacements, le refus d'ajout et le quota des sièges, en solo comme en coop, sans plafond du moteur.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { initialNet } from './etat';
import { engage } from './creation/engagement.testkit';
import { withActingSeat } from './netOwnership';
import { refusDeLancer, refusDeRecruter } from './partyFlow';
import { emplacementsDuGroupe } from './sieges';
import { snapshotSave } from './persistance/save';
import { ouvrirAuGroupe } from '../hote/partie';
import { rouvrirParLeJeu } from '../hote/sauvegardes.testkit';
import { catalogueDeLaPartie } from '../hote/contenu';
import { nouvelEntete, ouvrirLaPartie } from '../hote/partieDeTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { t } from '../i18n';

const ids = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`);
const ENTREES = { graine: 1, regles: {}, cadence: 'manuel' as const, desFixes: false };

describe('la taille engagée du groupe', () => {
  it('une partie de 15 assied 15 héros en solo, refuse le 16e, et se recharge au groupe que le jeu déclare', () => {
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 15 } });
    for (const id of ids(16, 'h')) banc.getState().recruterLeHeros(engage(id));
    const s = banc.getState();
    expect(s.party.map((h) => h.id)).toEqual(ids(15, 'h'));
    expect(emplacementsDuGroupe(s).map((e) => e.heroId)).toEqual(ids(15, 'h'));
    expect(refusDeRecruter(s, engage('h16'))).toBe(t('refus.partyFull', { max: 15 }));

    const jeu = { id: 'jeu-de-quinze', tailleDuGroupe: 15, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } };
    const { partie } = rouvrirParLeJeu(jeu, snapshotSave(s, '2026-11-29T00:00:00Z'), ENTREES);
    try {
      const rechargee = partie.etat();
      expect(rechargee.tailleDuGroupe).toBe(15);
      expect(emplacementsDuGroupe(rechargee).map((e) => e.heroId)).toEqual(ids(15, 'h'));
      expect(refusDeRecruter(rechargee, engage('h16'))).toBe(t('refus.partyFull', { max: 15 }));
    } finally {
      partie.fermer();
    }
  });

  it('le moteur ne plafonne pas : un jeu de 40 en assied 40', () => {
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 40 } });
    for (const id of ids(41, 'h')) banc.getState().recruterLeHeros(engage(id));
    expect(emplacementsDuGroupe(banc.getState()).map((e) => e.heroId)).toEqual(ids(40, 'h'));
  });

  it('en coop, l’hôte attribue des emplacements jusqu’au 15e, chaque siège remplit les siens, le 16e est refusé', () => {
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 15, net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Inv' } } } });
    for (let rang = 8; rang < 15; rang++) banc.getState().affecterLEmplacementAuSiege(rang, 1);
    expect(emplacementsDuGroupe(banc.getState()).map((e) => e.siege)).toEqual([...Array(8).fill(0), ...Array(7).fill(1)]);

    for (const id of ids(8, 'hote')) banc.getState().recruterLeHeros(engage(id));
    expect(refusDeLancer(banc.getState())).toEqual({ motif: 'guestPending' });
    for (const id of ids(8, 'inv')) withActingSeat(1, () => banc.getState().recruterLeHeros(engage(id)));
    const s = banc.getState();
    expect(emplacementsDuGroupe(s).map((e) => [e.heroId, e.proprietaire])).toEqual([
      ...ids(8, 'hote').map((id) => [id, 0]),
      ...ids(7, 'inv').map((id) => [id, 1]),
    ]);
    expect(withActingSeat(1, () => refusDeRecruter(banc.getState(), engage('inv8')))).toBe(t('refus.partyFull', { max: 15 }));
    expect(refusDeLancer(s)).toBeNull();
    banc.getState().affecterLEmplacementAuSiege(15, 1);
    expect(banc.getState().net).toBe(s.net);
  });

  it('une partie lancée garde sa taille à l’entrée en scène, et un lancement à groupe fixé l’engage entier', () => {
    const catalogue = catalogueDeLaPartie([]);
    const ouverte = (taille: number, scenario: string) => ouvrirLaPartie(catalogue, { tailleDuGroupe: taille, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } }, nouvelEntete(catalogue, scenario, { graine: 7 }), () => {}).partie;
    const porte = ouverte(15, 'porte-close');
    try {
      expect(porte.etat().tailleDuGroupe).toBe(15);
    } finally {
      porte.fermer();
    }
    const magie = ouverte(4, 'magie');
    try {
      const s = magie.etat();
      expect(s.party.length, 'le scénario fixe un groupe plus grand que le jeu').toBeGreaterThan(4);
      expect(emplacementsDuGroupe(s).map((e) => e.heroId)).toEqual(s.party.map((h) => h.id));
    } finally {
      magie.fermer();
    }
  });

  it('un groupe posé en bloc monte la taille à sa longueur, jamais ne la descend', () => {
    const heros = (n: number) => ids(n, 'h').map((id) => ({ ...tousLesHerosDeScenario(idsDeTest)[0], id }));
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4 } });
    banc.getState().fixerLeGroupe(heros(6));
    expect(banc.getState().tailleDuGroupe).toBe(6);
    banc.getState().fixerLeGroupe(heros(2));
    expect(banc.getState().tailleDuGroupe).toBe(6);
  });

  it('l’hôte refuse d’ouvrir une partie sans un groupe d’au moins un héros', () => {
    for (const taille of [0, 2.5]) expect(() => ouvrirAuGroupe(ENTREES, { tailleDuGroupe: taille, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } }, () => {})).toThrow(`taille du groupe non entière ou nulle : ${taille}`);
  });
});
