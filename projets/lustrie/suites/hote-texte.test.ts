/** La partie de campagne de Skeggi et Pahuax jouée à l'hôte texte : ouverte par `nouvelle` à l'écran de campagne, son
 *  fichier rejoué à l'état de l'ouverture sous les mêmes entrées (`ouvrirLaCampagne`), et l'en-tête qui porte un scénario
 *  et une campagne, ou aucun des deux, refusé en validation. MyEdO/game#7230 */
import { afterEach, describe, expect, it } from 'vitest';
import { creerHote, type Disque } from '../../../hotes/texte/serveur';
import { empreinte, ligneDuFichier, lireLeFichier, rejouer } from '../../../hotes/texte/partieTexte';
import { catalogueDeLaPartie } from '../../../src/hote/contenu';
import { ErreurDeGeste, nouvellesEntrees } from '../../../src/hote/partie';
import { ouvrirLaCampagne } from '../../../src/hote/partieDeCampagne';
import { contenu } from '../skeggi';

const [campagne] = contenu.campagnes;
const CATALOGUE = catalogueDeLaPartie(contenu.scenarios);
const fichiers = new Map<string, string>();
const disque: Disque = {
  lire: (nom) => fichiers.get(nom) ?? null,
  ecrire: (nom, t) => void fichiers.set(nom, t),
  ajouter: (nom, t) => void fichiers.set(nom, (fichiers.get(nom) ?? '') + t),
  prendre: () => null,
  rendre: () => {},
};
const hote = creerHote(disque, contenu);
afterEach(() => {
  hote.fermer();
  fichiers.clear();
});

describe('la partie de campagne à l’hôte texte (MyEdO/game#7230)', () => {
  it('`nouvelle` ouvre la campagne à son écran ; son fichier se rejoue à l’état de l’ouverture sous les mêmes entrées', () => {
    const n = hote.nouvelle({ partie: 'p', campagne: campagne.id, graine: 3 });
    expect(n.erreur, n.texte).toBeNull();
    expect(n.texte.split('\n')[0]).toBe(`partie neuve p : campagne ${campagne.id}, graine 3, cadence manuel`);
    const vue = hote.lire({ quoi: 'vue', partie: 'p' });
    expect(vue.erreur, vue.texte).toBeNull();
    expect(vue.texte.split('\n')[0], 'la vue dit l’écran de campagne').toMatch(/· écran campaign ·/);
    hote.fermer();
    const { entete, gestes } = lireLeFichier(CATALOGUE, contenu.campagnes, fichiers.get('p')!);
    expect(entete).toEqual({ campagne: campagne.id, ...nouvellesEntrees({ graine: 3 }) });
    const r = rejouer(CATALOGUE, contenu.campagnes, contenu, entete, gestes);
    let attendue: string;
    try {
      expect(r.partie.etat().screen).toBe('campaign');
      attendue = empreinte(r.partie.etat());
    } finally {
      r.partie.fermer();
    }
    const o = ouvrirLaCampagne(campagne, contenu, nouvellesEntrees({ graine: 3 }), () => {}, 0);
    try {
      expect(empreinte(o.partie.etat())).toBe(attendue);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('un en-tête porte exactement l’un des deux, un scénario ou une campagne : les deux, ou aucun, sont refusés en validation', () => {
    const [scenario] = CATALOGUE;
    expect(hote.nouvelle({ partie: 'p', scenario: scenario.id, campagne: campagne.id }).erreur).toBe('validation');
    expect(hote.nouvelle({ partie: 'p' }).erreur).toBe('validation');
    expect(hote.nouvelle({ partie: 'p', campagne: 'campagne-inconnue' }).erreur).toBe('validation');
    for (const tete of [{ scenario: scenario.id, campagne: campagne.id, graine: 1 }, { graine: 1 }]) {
      const lu = (): unknown => lireLeFichier(CATALOGUE, contenu.campagnes, ligneDuFichier(tete as never));
      expect(lu).toThrow(ErreurDeGeste);
      expect(lu).toThrow(/exactement l’un des deux/);
    }
  });
});
