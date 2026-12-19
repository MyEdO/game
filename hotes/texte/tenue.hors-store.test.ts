/**
 * #5473 — la carte de l'hôte texte dit la tenue du lieu du groupe : son tenant, puis ses factions présentes. La partie
 * du scénario `voyage` est rejouée, puis sa tenue posée par l'écrivain des ops de la tenue (`apresLOpDeLaTenue`), sous
 * les factions de fixture (`factionsDeTest.testkit.ts`) ; un lieu sans tenant ni présence n'en dit rien.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, table } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { projeter, rendreLaCarte } from './vue';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';
import { apresLOpDeLaTenue } from '../../src/noyau/tenueFlow';
import { lieuDuGroupe } from '../../src/noyau/worldMap';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../../src/engine/factionsDeTest.testkit';
import type { Jeu } from '../../src/noyau/etat';

const CATALOGUE = catalogueDeLaPartie([]);

afterEach(fermerLaTable);

/** `corps` lu sur l'état de la partie `voyage` rejouée, sous les factions de fixture. */
function surLeVoyage<T>(corps: (etat: Jeu) => T): T {
  const hote = table();
  expect(hote.nouvelle('voyage', { graine: 7 }).erreur).toBeNull();
  const { entete, gestes } = lireLeFichier(CATALOGUE, contenuDuCommun.campagnes, hote.fichier());
  fermerLaTable();
  const { partie } = rejouer(CATALOGUE, contenuDuCommun.campagnes, contenuDuCommun, entete, gestes);
  partie.recomposer(bibliothequeAvecLesFactions());
  try {
    return corps(partie.etat());
  } finally {
    partie.fermer();
  }
}

const carte = (etat: Jeu) => rendreLaCarte(etat, projeter(etat, 0, 0));

describe('#5473 — la carte de l’hôte texte dit la tenue du lieu du groupe', () => {
  it('un lieu sans tenant ni présence n’en dit rien', () => {
    expect(surLeVoyage(carte).some((l) => l.startsWith('Tenant de ') || l.startsWith('Factions présentes'))).toBe(false);
  });

  it('le tenant faction par son libellé, puis les factions présentes', () => surLeVoyage((avant) => {
    const ici = lieuDuGroupe(avant);
    if (!ici) throw new Error('le groupe du voyage n’est en aucun lieu');
    const lieu = { lieu: { id: ici.id } };
    let etat: Jeu = { ...avant, ...apresLOpDeLaTenue({ op: 'changerDeTenant', lieu, tenant: { faction: { id: GUILDE } } }, avant) };
    etat = { ...etat, ...apresLOpDeLaTenue({ op: 'presenceDeFaction', lieu, faction: { id: LIGUE }, presente: true }, etat) };
    expect(carte(etat).slice(0, 2)).toEqual([
      `Tenant de ${ici.label} : faction La guilde (${GUILDE})`,
      `Factions présentes : La ligue (${LIGUE})`,
    ]);
  }));

  it('un PNJ tenant par son id, et aucune faction présente', () => surLeVoyage((avant) => {
    const ici = lieuDuGroupe(avant);
    if (!ici) throw new Error('le groupe du voyage n’est en aucun lieu');
    const etat: Jeu = { ...avant, ...apresLOpDeLaTenue({ op: 'changerDeTenant', lieu: { lieu: { id: ici.id } }, tenant: { pnj: { id: 'bourgmestre' } } }, avant) };
    expect(carte(etat).slice(0, 2)).toEqual([`Tenant de ${ici.label} : PNJ bourgmestre (bourgmestre)`, 'Factions présentes : aucune']);
  }));
});
