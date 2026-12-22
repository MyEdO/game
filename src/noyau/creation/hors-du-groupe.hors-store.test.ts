/**
 * La création hors du groupe (`{ horsGroupe: true }`, #7426) : ouverte sur le brouillon donné, menée au bout ou
 * abandonnée, elle ne touche que son slot ; refusée, elle reste ouverte ; un autre siège ne l'ouvre ni ne la joue.
 */
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { initialNet } from '../etat';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { RaisonDuRefus } from '../../engine/journal';
import { newDraft } from './brouillon';
import { refusDeLEntreeDeLEngagement } from './engagement';
import { brouillonComplet, engage } from './engagement.testkit';
import { porteurDuBrouillon } from './vueDeLaCreation';

const HORS_GROUPE = { horsGroupe: true } as const;

/** Un banc au groupe complet, un héros en réserve, la bourse de leurs Richesses. */
function auGroupeComplet(): Banc {
  const banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
  for (const id of ['a', 'b']) banc.getState().recruterLeHeros(engage(id));
  banc.getState().mettreEnReserve('b');
  banc.setState({ tailleDuGroupe: 1 });
  const { party, compagnies } = banc.getState();
  expect([party.map((h) => h.id), JSON.stringify(compagnies).includes('"id":"b"')], 'témoin : un héros au groupe, un en réserve').toEqual([['a'], true]);
  return banc;
}
/** L'état de `banc` hors de la suite des brouillons, que l'ouverture avance. */
const horsDeLaSuite = (banc: Banc) => {
  const { suiteDesBrouillons: _, ...reste } = banc.getState();
  return structuredClone(JSON.parse(JSON.stringify(reste)));
};

describe('la création hors du groupe (#7426)', () => {
  it.each([['menée au bout', 'fenetreValider'], ['abandonnée', 'fenetreFermer']] as const)('%s, elle se retire : ni groupe, ni réserve, ni compagnies, ni bourse, ni rien d’autre ne change', (_, verbe) => {
    const banc = auGroupeComplet();
    const avant = horsDeLaSuite(banc);
    banc.getState().ouvrirLaCreation(HORS_GROUPE, brouillonComplet());
    expect(banc.getState().creation?.entree, 'témoin : ouverte, le groupe complet').toEqual(HORS_GROUPE);
    banc.getState()[verbe]('creation');
    expect(horsDeLaSuite(banc)).toEqual(avant);
  });

  it('elle s’ouvre là où aucun héros n’entre plus : groupe complet, sans réserve', () => {
    const banc = ouvrirLeBanc();
    banc.getState().recruterLeHeros(engage('a'));
    banc.setState({ tailleDuGroupe: 1 });
    expect(refusDeLEntreeDeLEngagement(banc.getState(), {}), 'témoin : le groupe refuse un héros nouveau').not.toBeNull();
    banc.getState().ouvrirLaCreation(HORS_GROUPE, brouillonComplet());
    expect([banc.getState().refus, banc.getState().creation?.entree]).toEqual([null, HORS_GROUPE]);
  });

  it('son brouillon refusé se dit et reste ouvert', () => {
    const banc = ouvrirLeBanc();
    banc.getState().ouvrirLaCreation(HORS_GROUPE);
    const { creation } = banc.getState();
    banc.getState().fenetreValider('creation');
    expect([banc.getState().refus?.raison, banc.getState().creation]).toEqual([expect.anything(), creation]);
  });

  it('rouverte sur un brouillon, elle le rend à l’identique, au porteur du prochain de la partie', () => {
    const banc = ouvrirLeBanc();
    const { graine } = banc.getState().suiteDesBrouillons;
    const d = { ...brouillonComplet('Gardé'), pnj: { important: true as const } };
    banc.getState().ouvrirLaCreation(HORS_GROUPE, d);
    const porteur = porteurDuBrouillon(graine, 0);
    expect(banc.getState().creation).toEqual({ brouillon: d, porteur, entree: HORS_GROUPE });
    expect([banc.getState().net.ownership[porteur], banc.getState().suiteDesBrouillons]).toEqual([0, { graine, rang: 1 }]);
  });

  it('un brouillon d’une édition que la partie refuse n’ouvre rien, et se dit', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDeTest({ ...livreDe(catalogueDuBanc()), coeur: '5e' }) });
    const suite = banc.getState().suiteDesBrouillons;
    banc.getState().ouvrirLaCreation(HORS_GROUPE, newDraft(7, catalogueDuBanc()));
    expect([banc.getState().refus?.raison, banc.getState().creation, banc.getState().suiteDesBrouillons])
      .toEqual([{ motif: 'editionHorsCoeur', edition: '4e', coeur: '5e' }, null, suite]);
  });

  it('en coop, pendant la création de l’hôte, l’invité n’en ouvre aucune et ne joue pas la sienne', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
    banc.getState().ouvrirLaCreation(HORS_GROUPE, brouillonComplet());
    const avant = horsDeLaSuite(banc);
    const refus: RaisonDuRefus[] = [];
    const envoyer = (action: string, args: unknown[]) => appliquerLIntentionDUnSiege(banc.getState, 1, action, args, (r) => refus.push(r));
    envoyer('ouvrirLaCreation', [HORS_GROUPE, brouillonComplet('Usurpé')]);
    expect(refus).toEqual([{ motif: 'creationDejaOuverte', siege: 'Hôte' }]);
    expect([envoyer('fenetreValider', ['creation']), envoyer('fenetreFermer', ['creation'])]).toEqual(['refusee', 'refusee']);
    expect(horsDeLaSuite(banc)).toEqual(avant);
  });
});
