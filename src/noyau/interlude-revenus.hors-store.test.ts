/**
 * LES REVENUS BLOQUÉS PAR L'ÉVÉNEMENT DE LA PÉRIODE, sans store (#3059 S3) : le geste d'Activité
 * Revenus d'un héros dont l'Événement bloque la Classe est refusé en tête par `refusDeRevenus`, dit au
 * journal, sans consommer d'Activité ni ouvrir de jet. LDB 22, LDB 08 l.105-120. Les Revenus fermés par une possession
 * requise manquante. DPG 20 l.25
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { refusDeRevenus } from './verdictsDInterlude/revenus';
import { pratiquer, activiteOuverte } from './interlude.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { garanti } from '../lib/garanti';
import { poserLInventaire } from '../engine/items/pose';

/** d100 de « Répression du crime » (Tableau des Événements, `tables.json`, 19-21) : Revenus bloqués aux roublards. */
const REPRESSION_DU_CRIME = 20;

/** Un banc sur un interlude d'une semaine dont l'Événement est tombé à `REPRESSION_DU_CRIME`. */
function apresLaRepression(careerId: string, label: string): { banc: Banc; heroId: string } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed: 1701 });
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [h] } });
  banc.actions.ouvrirLInterlude(1);
  draineCascade(banc.getState, 200, poseSurDeNonTombe(REPRESSION_DU_CRIME));
  expect(banc.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
  expect(banc.getState().interlude?.perHero[h.id].evenement?.roll, 'témoin : l’Événement posé').toBe(REPRESSION_DU_CRIME);
  return { banc, heroId: h.id };
}

describe('refusDeRevenus — le geste Revenus d’un héros dont la Classe est bloquée', () => {
  it('un roublard : le geste est refusé, la raison est dite, aucune Activité consommée, rien en attente', () => {
    const { banc, heroId } = apresLaRepression('voleur', 'Larron');
    const raison = refusDeRevenus(banc.getState(), heroId);
    expect(raison).toEqual({ motif: 'incomeBlocked', qui: 'Larron', evenement: { category: 'effectTableRows', id: 'repression-du-crime' } });
    const avant = JSON.stringify(banc.getState().interlude);
    const journal = banc.getState().journal.length;
    pratiquer(banc.getState, heroId, 'revenus');
    expect([banc.getState().journal.map((e) => texteRedige(e)).slice(journal), banc.getState().refus?.raison]).toEqual([[], raison]);
    expect(JSON.stringify(banc.getState().interlude), 'une Activité a été consommée').toBe(avant);
    expect(activiteOuverte(banc.getState())).toBeNull();
  });

  it('un guerrier sous le même Événement : aucun refus, les Revenus s’ouvrent', () => {
    const { banc, heroId } = apresLaRepression('soldat', 'Vétéran');
    expect(refusDeRevenus(banc.getState(), heroId)).toBeNull();
    pratiquer(banc.getState, heroId, 'revenus');
    expect(activiteOuverte(banc.getState())?.heroId).toBe(heroId);
  });
});

describe('refusDeRevenus — la possession que le niveau de carrière exige (DPG 20 l.25)', () => {
  /** Le refus du Patrouilleur des karak de niveau 2, dont la hache est `objet`, `detruite` ou non, sous la règle `exigees`. */
  const refus = (objet: string | null, detruite = false, exigees = true) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'patrouilleur-des-karak', label: 'Thora', seed: 1701 });
    h.careerLevel = 2;
    poserLInventaire(h, objet ? [{ ...garanti(itemFromTrappingById(objet, idsDeTest), objet, 'objet de la donnée'), ...(detruite ? { destroyed: true } : {}) }] : []);
    const banc = ouvrirLeBanc({ graine: 7, desFixes: false, catalogue: catalogueDuBanc({ 'possessions-requises': exigees }), etat: { party: [h] } });
    banc.actions.ouvrirLInterlude(1);
    draineCascade(banc.getState, 200, poseSurDeNonTombe(50));
    return refusDeRevenus(banc.getState(), h.id)?.motif ?? null;
  };
  it('absente ou détruite : les Revenus sont fermés ; portée en état : ouverts', () => {
    expect([refus(null), refus('hache-d-armes'), refus('grande-hache-naine', true), refus('grande-hache-naine')])
      .toEqual(['possessionRequiseManquante', 'possessionRequiseManquante', 'possessionRequiseManquante', null]);
  });
  it('règle désactivée : aucune possession n’est exigée', () => {
    expect(refus(null, false, false)).toBeNull();
  });
});
