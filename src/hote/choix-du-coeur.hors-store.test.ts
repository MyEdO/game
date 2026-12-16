/**
 * LE CHOIX DU CŒUR DE RÈGLES À LA NOUVELLE PARTIE (#6167) : la zone `groupe.coeur` sert « Règles », ses deux valeurs
 * 4e et 5e, celle de la partie pressée ; chacune est refusée quand la compagnie du groupe a un membre (au groupe ou en
 * réserve) ou qu'un salon est ouvert, et la zone se vide la partie en cours.
 * Fixtures : le jeu des tests (`JEU_DE_TEST`), ouvert sous chaque cœur ; un héros bâti d'un brouillon complet
 * (`engage`) ; la scène de test (`testScene`).
 */
import { describe, expect, it } from 'vitest';
import { coeurARouvrir, zonesDeLaPartie } from './groupe';
import { ErreurDeGeste, nouvellesEntrees, ouvrirAuGroupe } from './partie';
import { ENTREES_DU_BANC, JEU_DE_TEST, ouvrirLeBanc } from '../noyau/banc.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { testScene } from '../scenes/test-fixture';
import { t } from '../i18n';
import type { Jeu } from '../noyau/index';
import type { Choix } from './elements';

/** Le choix des règles de la zone `groupe.coeur` de `etat`, seul, ou l'échec qui dit la zone. */
function coeurDe(etat: Parameters<typeof zonesDeLaPartie>[0]): Choix {
  const zone = zonesDeLaPartie(etat, null, [])['groupe.coeur'];
  if (zone.length !== 1) throw new Error(`groupe.coeur : un choix attendu, ${JSON.stringify(zone)}`);
  return zone[0];
}
/** Chaque valeur du choix des règles : son libellé, si elle est pressée, son refus. */
const valeurs = (c: Choix) => c.valeurs.map((b) => [b.libelle, b.presse, b.refus]);

describe('le choix du cœur de règles à la nouvelle partie', () => {
  it('groupe vide, « Règles » sert 4e et 5e, le cœur de la partie pressé, chaque valeur jouant `{ coeur }`', () => {
    for (const coeur of ['4e', '5e'] as const) {
      const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: 1, coeur }), JEU_DE_TEST, ENTREES_DU_BANC.persisterLeHeros);
      try {
        const c = coeurDe(partie.etat());
        expect([c.libelle, c.refus]).toEqual([t('ecran.groupe.coeur'), null]);
        expect(valeurs(c), `sous la ${coeur}`).toEqual([['4e', coeur === '4e', null], ['5e', coeur === '5e', null]]);
        expect(c.valeurs.map((b) => b.jeu)).toEqual([{ coeur: '4e' }, { coeur: '5e' }]);
      } finally {
        partie.fermer();
      }
    }
  });

  it('un membre au groupe, puis en réserve de la compagnie du groupe : chaque valeur refusée', () => {
    const banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
    const refus = t('ecran.groupe.coeur.refus.groupe');
    expect(valeurs(coeurDe(banc.getState())), 'témoin : groupe vide').toEqual([['4e', true, null], ['5e', false, null]]);
    banc.getState().recruterLeHeros(engage('r'));
    expect(valeurs(coeurDe(banc.getState())), 'au groupe').toEqual([['4e', true, refus], ['5e', false, refus]]);
    banc.getState().mettreEnReserve('r');
    expect(banc.getState().party, 'témoin : le groupe engagé est vide').toEqual([]);
    expect(valeurs(coeurDe(banc.getState())), 'en réserve').toEqual([['4e', true, refus], ['5e', false, refus]]);
  });

  it('un salon ouvert, hôte ou invité : chaque valeur refusée', () => {
    const etat = ouvrirLeBanc().getState();
    const refus = t('ecran.groupe.coeur.refus.salon');
    for (const mode of ['hote', 'invite'] as const) {
      expect(valeurs(coeurDe({ ...etat, net: { ...etat.net, mode } })), mode).toEqual([['4e', true, refus], ['5e', false, refus]]);
    }
  });

  it('la partie en cours, la zone se vide', () => {
    const etat: Jeu = ouvrirLeBanc().getState();
    expect(zonesDeLaPartie({ ...etat, scene: testScene(), pendingCampaign: null }, null, [])['groupe.coeur']).toEqual([]);
  });
});

describe('ce que demande une valeur du choix des règles (`coeurARouvrir`)', () => {
  it('l’autre cœur demande la graine des brouillons de la partie ; le sien, rien', () => {
    const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: 7, coeur: '4e' }), JEU_DE_TEST, ENTREES_DU_BANC.persisterLeHeros);
    try {
      const etat = partie.etat();
      expect(etat.suiteDesBrouillons.graine, 'témoin : la graine des brouillons est celle de l’ouverture').toBe(7);
      expect([coeurARouvrir(etat, '5e'), coeurARouvrir(etat, '4e')]).toEqual([{ graine: 7 }, null]);
    } finally {
      partie.fermer();
    }
  });

  it('un membre au groupe ou un salon ouvert : chaque valeur rend sa raison', () => {
    const banc = ouvrirLeBanc();
    const etat = banc.getState();
    expect(coeurARouvrir({ ...etat, net: { ...etat.net, mode: 'hote' } }, '5e')).toEqual({ refus: t('ecran.groupe.coeur.refus.salon') });
    banc.getState().recruterLeHeros(engage('r'));
    expect([coeurARouvrir(banc.getState(), '5e'), coeurARouvrir(banc.getState(), '4e')]).toEqual([{ refus: t('ecran.groupe.coeur.refus.groupe') }, { refus: t('ecran.groupe.coeur.refus.groupe') }]);
  });

  it('une valeur que la zone n’offre pas, ou la partie en cours : erreur de validation', () => {
    const etat: Jeu = ouvrirLeBanc().getState();
    for (const [etatJoue, coeur] of [[etat, '6e'], [{ ...etat, scene: testScene(), pendingCampaign: null }, '5e']] as const) {
      let erreur: unknown = null;
      try {
        coeurARouvrir(etatJoue, coeur);
      } catch (e) {
        erreur = e;
      }
      expect(erreur instanceof ErreurDeGeste ? erreur.categorie : erreur, `${coeur}`).toBe('validation');
    }
  });
});
