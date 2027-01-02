/** La page du Compendium, hors de toute partie : consulté seul, et écrit par son atelier sur le dépôt que sert le poste
 *  (`?depot`, que `npm run compendium:ouvrir` met à son adresse), ou, `&projet=<dossier>`, au livre d'un projet.
 *  MyEdO/game#5004, MyEdO/game#5218 */
import { compendiumAuDepot, type Depot } from '../../../src/hote/compendiumAuDepot';
import { chapitreAuDepot, ecrireAuDepot, INDEX_DU_SOURCE, lireAuDepot } from '../depotDuPoste';
import { monterLaGestion } from '../pageDeGestion';
import { dessinsSansPartie, installerLaPage, racineDeLaPage, VIE_DE_LA_PAGE } from '../page';

/** Monte le Compendium sous `racine`, son atelier ouvert sur `depot` ; `null` : la consultation seule. */
export function monterLeCompendium(racine: HTMLElement, depot: Depot | null, vie = VIE_DE_LA_PAGE): void {
  const page = monterLaGestion(racine, dessinsSansPartie(), vie, installerLaPage('empire', vie));
  const { jouer, saisieOuverte } = compendiumAuDepot(depot, (zones) => page.afficher({ type: 'compendium', refus: null, zones }));
  page.brancher(jouer);
  addEventListener('beforeunload', (ev) => { if (saisieOuverte()) ev.preventDefault(); });
}

/** Le dépôt que sert le poste de la page, où l'atelier écrit la base, ou le livre du projet de dossier `projet`. */
export async function depotDuPoste(projet: string | null): Promise<Depot> {
  const dossier = projet === null ? 'donnees/' : `donnees/projets/${projet}/`;
  const paquets = await lireAuDepot<Depot['paquets']>('donnees/');
  return {
    manifeste: await lireAuDepot(INDEX_DU_SOURCE),
    chapitre: chapitreAuDepot,
    ecrire: (fichier, texte, avant) => ecrireAuDepot(`${dossier}${fichier}`, texte, { 'If-Match': String(avant) }),
    ...(projet === null ? { paquets } : {
      paquets: paquets.filter((p) => p.fichier.startsWith(`${projet}/`)).map(({ composition: _sienne, ...paquet }) => paquet),
      composition: await lireAuDepot(`${dossier}composition.json`),
    }),
  };
}

if (import.meta.main) {
  const adresse = new URLSearchParams(location.search);
  const depot = adresse.has('depot') ? await depotDuPoste(adresse.get('projet')) : null;
  const racine = racineDeLaPage();
  racine.replaceChildren();
  monterLeCompendium(racine, depot);
}
