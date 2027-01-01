/**
 * Le contenu du projet (`EtatDeJeu.contenuDuProjet`, MyEdO/game#5300) : un seul écrivain, réservé à l'hôte, au format
 * que le jeu déclare à l'ouverture (`formatDuContenu`) ; la save le garde, l'instantané coop le diffuse, et la lecture
 * d'une save refuse un contenu d'un autre format que celui du jeu qui lit.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { initialNet } from './etat';
import { type ValeurJson } from './etatDesCompagnies';
import { instantaneDeLaCoop } from './coop';
import { refusDeLIntention } from './intentionsDeSiege';
import { exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { rouvrirParLeJeu } from '../hote/sauvegardes.testkit';
import { capterLeJournal } from '../hote/journal.testkit';

const FORMAT = 'format-du-projet';
const DONNEES: ValeurJson = { jour: 3, batiments: ['forge'], tutoriel: { vus: [] } };
const ENTREES = { graine: 1, regles: {}, cadence: 'manuel' as const, desFixes: false };
/** Un banc dans un jeu qui déclare `FORMAT`. */
const bancDuProjet = () => ouvrirLeBanc({ etat: { formatDuContenu: FORMAT } });
const texteDeSave = (banc: ReturnType<typeof ouvrirLeBanc>) => exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z'));

describe('le contenu du projet', () => {
  it('posé au format du jeu, sauvé, puis rechargé par l’hôte qui rouvre le même jeu, il se retrouve entier', () => {
    const banc = bancDuProjet();
    expect(banc.getState().contenuDuProjet).toBeNull();
    banc.getState().poserLeContenuDuProjet(DONNEES);
    expect(banc.getState().contenuDuProjet).toEqual({ format: FORMAT, donnees: DONNEES });
    const jeu = { id: 'jeu-a-contenu-de-projet', tailleDuGroupe: 4, formatDuContenu: FORMAT, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } };
    const save = snapshotSave(banc.getState(), '2026-11-29T00:00:00Z');
    expect('formatDuContenu' in save.data, 'le format se déclare à l’ouverture, jamais par la save').toBe(false);
    const { partie } = rouvrirParLeJeu(jeu, save, ENTREES);
    try {
      expect(partie.etat().contenuDuProjet).toEqual({ format: FORMAT, donnees: DONNEES });
      expect(partie.etat().formatDuContenu).toBe(FORMAT);
    } finally {
      partie.fermer();
    }
  });

  it('une save dont le contenu est d’un autre format que celui du jeu qui lit est refusée, par sa cause', () => {
    const banc = bancDuProjet();
    banc.getState().poserLeContenuDuProjet(DONNEES);
    expect(lireSave(texteDeSave(banc), 'format-suivant')).toBe('autreContenu');
    expect(lireSave(texteDeSave(banc), null), 'un jeu sans contenu de projet').toBe('autreContenu');
  });

  it('une save sans contenu se lit sous tout format', () => {
    const texte = texteDeSave(ouvrirLeBanc());
    expect(typeof lireSave(texte, FORMAT)).toBe('object');
    expect(typeof lireSave(texte, null)).toBe('object');
  });

  it('un jeu sans contenu de projet refuse le verbe, et le dit', () => {
    const banc = ouvrirLeBanc();
    const journal = capterLeJournal(banc);
    banc.getState().poserLeContenuDuProjet(DONNEES);
    expect(banc.getState().contenuDuProjet).toBeNull();
    expect([journal, banc.getState().refus?.raison]).toEqual([[], { motif: 'sansFormat' }]);
  });

  it('l’instantané coop le diffuse, sans le format que chaque client tient de son jeu ; un invité ne le pose pas', () => {
    const banc = bancDuProjet();
    banc.getState().poserLeContenuDuProjet(DONNEES);
    const instantane = instantaneDeLaCoop(banc.getState());
    expect(instantane.contenuDuProjet).toEqual({ format: FORMAT, donnees: DONNEES });
    expect('formatDuContenu' in instantane).toBe(false);
    const invite = { ...banc.getState(), net: { ...initialNet(), mode: 'invite' as const, mySeat: 1 } };
    expect(refusDeLIntention(invite, { type: 'poserLeContenuDuProjet', args: [DONNEES] })).toEqual({ motif: 'hoteSeul' });
  });
});
