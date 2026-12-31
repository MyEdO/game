/** Les planches du plateau et de la carte restent sur le poste de l'auteur. MyEdO/game#6789 */
import { calqueAffiche, calquesGardes, plancheEnAttente, suiteDesCalques } from '../../src/hote/editeur/calques';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { choisirUnePlanche, estUnePlanche } from '../kit/fichier';

type Session = Parameters<typeof calqueAffiche>[0];
type Issue = { edition: { geste: 'chargement'; image: { largeur: number; hauteur: number } | null } };

/** Un éditeur, un projet. Deux documents d'un même projet peuvent partager les identifiants de scène.
 *  L'image et son calage se gardent en une seule écriture pour qu'un quota ne puisse pas les dissocier. */
export function calquesDEdition(document = '') {
  const vie = new AbortController();
  const stockage = stockageWeb('localStorage');
  const cle = (projet: string) => 'calques/' + JSON.stringify([projet, document]);
  const planches = new Map<string, string>();
  let chargee: string | undefined;
  let avertissement = '';

  /** Avant ouverture, remet les calques gardés à la validation de la session. */
  function gardes(projet: string): unknown {
    planches.clear();
    let texte;
    try {
      texte = stockage?.getItem(cle(projet));
    } catch {
      return undefined;
    }
    if (texte == null) return undefined;
    const lu = calquesGardes(texte);
    if (!lu || typeof lu !== 'object' || !('calques' in lu) || !('planches' in lu)
      || !lu.planches || typeof lu.planches !== 'object') return null;
    for (const [image, url] of Object.entries(lu.planches)) {
      if (estUnePlanche(url)) planches.set(image, url);
    }
    return lu.calques;
  }

  function actualiser(avant: Session | null, apres: Session, jouer: (jeu: Issue) => void): void {
    if (vie.signal.aborted) return;
    const { memoire, planche } = suiteDesCalques(avant, apres);
    if (memoire) {
      if (!avant) planches.clear();
      for (const image of memoire.oublier) planches.delete(image);
      for (const { de, vers } of memoire.deplacer) {
        const url = planches.get(de);
        planches.delete(de);
        if (url) planches.set(vers, url);
      }
      const cible = avant && !apres.chargement && plancheEnAttente(avant);
      if (cible && chargee) planches.set(cible, chargee);
      const donnees = { calques: memoire.calques, planches: Object.fromEntries(planches) };
      avertissement = 'Le navigateur n’a pas enregistré les calques. Les modifications restent dans cet éditeur.';
      try {
        if (stockage) {
          stockage.setItem(cle(apres.historique.present.projet.id), JSON.stringify(donnees));
          avertissement = '';
        }
      } catch { /* La mémoire de la session conserve les planches. */ }
    }
    if (planche) choisirUnePlanche((p) => {
      chargee = p?.url;
      try {
        jouer({ edition: { geste: 'chargement', image: p && { largeur: p.largeur, hauteur: p.hauteur } } });
      } finally {
        chargee = undefined;
      }
    }, vie.signal);
  }

  return {
    gardes, actualiser,
    url(s: Session) {
      const calque = calqueAffiche(s);
      return calque ? planches.get(calque.image) : undefined;
    },
    avertissement: () => avertissement,
    fermer() { vie.abort(); planches.clear(); },
  };
}
