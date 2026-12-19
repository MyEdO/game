/** L'échoppe à rayon par l'hôte texte (#5219) : le groupe ouvre le colporteur par l'offre `commercer`, désigne son
 *  payeur, paie, vend un autre objet, et la partie reprise de son fichier rend bourses, objets et stock ; un payeur que sa bourse ne
 *  couvre pas se refuse et rien ne s'écrit. LDB 59 l.43-60 */
import { afterEach, describe, expect, it } from 'vitest';
import { lireLeFichier, rejouer } from './partieTexte';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import { groupeDuColporteur, MAJORATION_DU_COLPORTEUR, sceneDuColporteur } from '../../src/noyau/marchand.testkit';
import { prixDAchat, totalDesBourses } from '../../src/noyau/index';
import { bourseOf } from '../../src/engine/bourse';
import { toBrass } from '../../src/engine/money';
import type { Jeu } from '../../src/noyau/etat';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';

const SCENARIO: TestScenario = {
  id: 'echoppe-a-rayon', order: 0, category: 'marche', icon: 'scenario/marche',
  title: 'Échoppe à rayon', tests: 'Le rayon du colporteur, son payeur désigné, la vente', partyNote: 'a, b, c',
  construire: (idNeuf) => ({ party: groupeDuColporteur(idNeuf), scene: sceneDuColporteur() }),
};
const CATALOGUE = catalogueDeLaPartie([SCENARIO]);

afterEach(fermerLaTable);

/** Ce que `lire` lit de l'état que rejoue le fichier `texte`. */
function lireLeTexte<T>(texte: string, lire: (etat: Jeu) => T): T {
  const { entete, gestes } = lireLeFichier(CATALOGUE, contenuDuCommun.campagnes, texte);
  const r = rejouer(CATALOGUE, contenuDuCommun.campagnes, contenuDuCommun, entete, gestes);
  try {
    return lire(r.partie.etat());
  } finally {
    r.partie.fermer();
  }
}

/** Les bourses en sous de cuivre, les objets de chaque héros et le stock persistant du colporteur. */
const releve = (s: Jeu) => ({
  bourses: Object.fromEntries(s.party.map((h) => [h.id, toBrass(bourseOf(h))])),
  objets: s.party.map((h) => (h.items ?? []).map((i) => i.trappingId).sort()),
  stock: s.merchantStocks.colporteur?.stock,
});

/** Une table sur le colporteur, l'échoppe ouverte par l'offre `commercer`. */
function aLEchoppe() {
  const t = table(undefined, [SCENARIO]);
  const n = t.nouvelle(SCENARIO.id, { graine: 7 });
  if (n.erreur) throw new Error(n.texte);
  const r = t.jouer(verbe('jouerAction', 'colporteur', 'commercer'));
  if (r.erreur) throw new Error(r.texte);
  return t;
}

const choisir = (axe: string, valeur: unknown) => verbe('fenetreChoisir', 'marchand', axe, valeur);

describe('l’échoppe à rayon par l’hôte texte (#5219)', () => {
  it('le payeur désigné paie seul, la vente crédite le porteur, le fichier rejoué rend bourses, objets et stock', () => {
    const t = aLEchoppe();
    const avant = lireLeTexte(t.fichier(), releve);
    const r = t.jouer(choisir('payeur', 'b'), choisir('ajouterAuPanier', 'lanterne'), choisir('payer', true), verbe('fenetreValider', 'marchand'));
    expect(r.erreur, r.texte).toBeNull();
    const prix = toBrass(prixDAchat('lanterne', MAJORATION_DU_COLPORTEUR)!);
    const dague = lireLeTexte(t.fichier(), (s) => s.party[0].items!.find((i) => i.trappingId === 'dague')!.uid);
    const vendu = t.jouer(choisir('ajouterALaVente', dague), choisir('vendre', true));
    expect(vendu.erreur, vendu.texte).toBeNull();
    const apres = lireLeTexte(t.fichier(), releve);
    expect(apres.bourses.b, 'seule la bourse de b paie').toBe(avant.bourses.b - prix);
    expect(apres.bourses.c).toBe(avant.bourses.c);
    expect(apres.bourses.a, 'le gain de la dague va à a').toBeGreaterThan(avant.bourses.a);
    expect(apres.objets[0], 'la dague vendue, la lanterne rangée chez a').toEqual([...avant.objets[0].filter((o) => o !== 'dague'), 'lanterne'].sort());

    const reprise = table(t.fichier(), [SCENARIO]);
    const sortie = reprise.jouer(verbe('fenetreFermer', 'marchand'));
    expect(sortie.erreur, sortie.texte).toBeNull();
    expect(lireLeTexte(reprise.fichier(), releve), 'la partie reprise de son fichier').toEqual(apres);
  });

  it('un payeur que sa bourse ne couvre pas se refuse : rien ne s’écrit, et la cotisation reste', () => {
    const t = aLEchoppe();
    t.jouer(choisir('ajouterAuPanier', 'lanterne'));
    const fichier = t.fichier();
    const r = t.jouer(choisir('payeur', 'c'));
    expect(r.erreur, r.texte).toBe('regle');
    expect(t.fichier()).toBe(fichier);
    const avant = lireLeTexte(fichier, (s) => toBrass(totalDesBourses(s.party)));
    expect(t.jouer(choisir('payer', true)).erreur).toBeNull();
    const prix = toBrass(prixDAchat('lanterne', MAJORATION_DU_COLPORTEUR)!);
    expect(lireLeTexte(t.fichier(), (s) => toBrass(totalDesBourses(s.party))), 'le groupe s’est cotisé').toBe(avant - prix);
  });
});
