/**
 * Les Hommes de main joués à l'hôte texte (LDB 75 l.11 ; MyEdO/game#4907) : un héros se lie à un patron, la partie
 * rejouée de son fichier garde le lien, un lien refusé se dit, et le délier se joue.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { placeDuHeros } from '../../src/noyau/compagnies';
import { t as traduire } from '../../src/i18n';

const CATALOGUE = catalogueDeLaPartie([]);
const TAILLE = 8;
/** Deux héros du groupe de la scène de test. */
const [CHEF, MEMBRE] = ['soldat-de-test', 'tueur-de-test'];

afterEach(fermerLaTable);

describe('les Hommes de main à l’hôte texte', () => {
  it('lier, refuser, rejouer, délier', () => {
    const t = table(undefined, [], { tailleDuGroupe: TAILLE });
    expect(t.nouvelle('porte-close', { graine: 7 }).erreur).toBeFalsy();
    const patronDe = (id: string) => {
      const { entete, gestes } = lireLeFichier(CATALOGUE, [], t.fichier());
      const r = rejouer(CATALOGUE, [], { tailleDuGroupe: TAILLE, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } }, entete, gestes);
      try {
        return placeDuHeros(r.partie.etat(), id)?.heros.patron;
      } finally {
        r.partie.fermer();
      }
    };
    expect(t.jouer(verbe('affecterAuPatron', MEMBRE, CHEF)).erreur).toBeFalsy();
    expect(patronDe(MEMBRE)).toBe(CHEF);

    const refus = t.jouer(verbe('affecterAuPatron', CHEF, MEMBRE));
    expect(refus.erreur).toBeTruthy();
    expect(refus.texte).toContain(traduire('pf.hommeDeMain.patronLie'));

    expect(t.jouer(verbe('affecterAuPatron', MEMBRE, null)).erreur).toBeFalsy();
    expect(patronDe(MEMBRE)).toBeUndefined();
  });
});
