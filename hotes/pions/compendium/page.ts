/** La page du Compendium, hors de toute partie : consulté seul, et écrit par son atelier sur le dépôt que sert le poste
 *  (`?depot`, que `npm run compendium:ouvrir` met à son adresse). MyEdO/game#5004 */
import { compendiumAuDepot, type Depot } from '../../../src/hote/compendiumAuDepot';
import { chapitreAuDepot, ecrireAuDepot, INDEX_DU_SOURCE, lireAuDepot } from '../depotDuPoste';
import { monterLaGestion } from '../pageDeGestion';
import { dessinsSansPartie, installerLaPage, racineDeLaPage, VIE_DE_LA_PAGE } from '../page';

/** Monte le Compendium sous `racine`, son atelier ouvert sur `depot` ; `null` : la consultation seule. */
export function monterLeCompendium(racine: HTMLElement, depot: Depot | null, vie = VIE_DE_LA_PAGE): void {
  const page = monterLaGestion(racine, dessinsSansPartie(), vie, installerLaPage(undefined, vie));
  const { jouer, saisieOuverte } = compendiumAuDepot(depot, (zones) => page.afficher({ type: 'compendium', refus: null, zones }));
  page.brancher(jouer);
  addEventListener('beforeunload', (ev) => { if (saisieOuverte()) ev.preventDefault(); });
}

/** Le dépôt que sert le poste de la page. */
const depotDuPoste = async (): Promise<Depot> => ({
  manifeste: await lireAuDepot(INDEX_DU_SOURCE),
  paquets: await lireAuDepot('donnees/'),
  chapitre: chapitreAuDepot,
  ecrire: (fichier, texte, avant) => ecrireAuDepot(`donnees/${fichier}`, texte, { 'If-Match': String(avant) }),
});

if (import.meta.main) {
  const depot = new URLSearchParams(location.search).has('depot') ? await depotDuPoste() : null;
  const racine = racineDeLaPage();
  racine.replaceChildren();
  monterLeCompendium(racine, depot);
}
