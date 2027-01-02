/** La page de l'éditeur de campagne : le choix d'un projet du dépôt que sert le poste, puis ses scènes et sa
 *  carte, qui s'y écrivent (`npm run editeur:ouvrir`). MyEdO/game#5004 */
import { editionDuDepot, enregistrerAuDepot, type DepotDesProjets } from '../../../src/hote/editeur/auDepot';
import { refusDEnregistrer } from '../../../src/hote/editeur/projet';
import { calquesDEdition } from '../calquesDEdition';
import { choixDeCampagne } from '../../pions/choixDeCampagne';
import { chapitreAuDepot, ecrireAuDepot, INDEX_DU_SOURCE, lireAuDepot } from '../../pions/depotDuPoste';
import { monterLEditeurDuPlateau } from '../editeurDuPlateau';
import { dessinsSansPartie, installerLaPage } from '../../pions/page';

/** Monte sous `page` l'éditeur du projet `lu` du dépôt `depot` ; lève si la porte du projet le refuse. Quitter la page
 *  prévient tant qu'il reste à enregistrer. */
export function monterLEditeur(page: HTMLElement, lu: { id: string }, depot: DepotDesProjets): void {
  const calques = calquesDEdition();
  const ouverte = editionDuDepot(lu, depot.jeu, depot.manifeste, calques.gardes(lu.id));
  if (!ouverte.ok) throw new Error(ouverte.refus);
  let { session } = ouverte;
  const poser = installerLaPage('bois');
  const plateau = page.appendChild(document.createElement('div'));
  monterLEditeurDuPlateau(plateau, session, {
    dessins: dessinsSansPartie(), calques, chapitre: depot.chapitre,
    quandEdite: (s) => { session = s; },
    enregistrer: (s) => enregistrerAuDepot(s, depot),
    tester: async (s) => (await import('./essai')).jouerLEssai(page, plateau, s, depot.jeu, poser),
  });
  addEventListener('beforeunload', (ev) => { if (refusDEnregistrer(session) === null) ev.preventDefault(); });
}

if (import.meta.main) {
  // La façade de la page (`construire.mjs`), que l'hôte ne nomme pas à la compilation : un hôte n'importe aucun projet.
  const { JEUX_DES_PROJETS } = await import(/* @vite-ignore */ new URL('noyau.js', document.baseURI).href) as { JEUX_DES_PROJETS: Record<string, () => Promise<DepotDesProjets['jeu']>> };
  const projets = await lireAuDepot<{ id: string; label: string; jeu: string }[]>('depot/');
  choixDeCampagne('L’éditeur de campagne', projets.map(({ id, label }) => ({ id, titre: label })), async ({ id }, page) => {
    const { jeu: nom } = projets.find((p) => p.id === id)!;
    const [lu, jeu, manifeste] = await Promise.all([lireAuDepot<{ id: string }>(`depot/${id}`), JEUX_DES_PROJETS[nom](), lireAuDepot<DepotDesProjets['manifeste']>(INDEX_DU_SOURCE)]);
    monterLEditeur(page, lu, { manifeste, jeu, chapitre: chapitreAuDepot, ecrire: (projet, texte) => ecrireAuDepot(`depot/${projet}`, texte) });
  }, 'Quelle campagne voulez-vous modifier ?')();
}
