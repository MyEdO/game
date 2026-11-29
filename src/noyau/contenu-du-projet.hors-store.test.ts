/**
 * Le contenu du projet (`EtatDeJeu.contenuDuProjet`, MyEdO/game#5300) : un seul écrivain, réservé à l'hôte, qui garde le
 * format posé ; la save le garde, l'instantané coop le diffuse, et la lecture d'une save refuse un contenu d'un autre
 * format que celui du jeu qui lit.
 */
import { describe, expect, it } from 'vitest';
import { capterLeJournal, ouvrirLeBanc } from './banc.testkit';
import type { ContenuDuProjet } from './etat';
import { initialNet } from './etat';
import { instantaneDeLaCoop } from './coop';
import { refusDeLIntention } from './intentionsDeSiege';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave, type SaveGame } from './persistance/save';
import { t } from '../i18n';

const FORMAT = 'format-du-projet';
const CONTENU: ContenuDuProjet = { format: FORMAT, donnees: { jour: 3, batiments: ['forge'], tutoriel: { vus: [] } } };

describe('le contenu du projet', () => {
  it('posé, sauvé et rechargé au format du jeu, il se retrouve entier', () => {
    const banc = ouvrirLeBanc();
    expect(banc.getState().contenuDuProjet).toBeNull();
    banc.getState().poserLeContenuDuProjet(CONTENU);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z')), FORMAT) as SaveGame;
    expect(chargerLaSave(lue).etat.contenuDuProjet).toEqual(CONTENU);
  });

  it('une save dont le contenu est d’un autre format est refusée, par sa cause', () => {
    const banc = ouvrirLeBanc();
    banc.getState().poserLeContenuDuProjet(CONTENU);
    const texte = exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z'));
    expect(lireSave(texte, 'format-suivant')).toBe('autreContenu');
    expect(lireSave(texte, null), 'un jeu sans contenu de projet').toBe('autreContenu');
  });

  it('une save sans contenu se lit sous tout format', () => {
    const texte = exporterLaSauvegarde(snapshotSave(ouvrirLeBanc().getState(), '2026-11-29T00:00:00Z'));
    expect(typeof lireSave(texte, FORMAT)).toBe('object');
    expect(typeof lireSave(texte, null)).toBe('object');
  });

  it('le verbe garde le format posé : un autre format se refuse, et se dit', () => {
    const banc = ouvrirLeBanc();
    const journal = capterLeJournal(banc);
    banc.getState().poserLeContenuDuProjet(CONTENU);
    const suivant: ContenuDuProjet = { format: FORMAT, donnees: { jour: 4 } };
    banc.getState().poserLeContenuDuProjet(suivant);
    expect(banc.getState().contenuDuProjet).toEqual(suivant);
    banc.getState().poserLeContenuDuProjet({ format: 'autre', donnees: null });
    expect(banc.getState().contenuDuProjet).toEqual(suivant);
    expect(journal).toContain(t('contenuDuProjet.autreFormat', { format: FORMAT }));
  });

  it('l’instantané coop le diffuse ; un invité ne le pose pas', () => {
    const banc = ouvrirLeBanc();
    banc.getState().poserLeContenuDuProjet(CONTENU);
    expect(instantaneDeLaCoop(banc.getState()).contenuDuProjet).toEqual(CONTENU);
    const invite = { ...banc.getState(), net: { ...initialNet(), mode: 'invite' as const, mySeat: 1 } };
    expect(refusDeLIntention(invite, { type: 'poserLeContenuDuProjet', args: [CONTENU] })).toBe(t('coop.hoteSeul'));
  });
});
