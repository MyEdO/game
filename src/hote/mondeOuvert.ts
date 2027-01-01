/**
 * UN MONDE OUVERT BÂTI DE SES RÉGLAGES (MyEdO/game#8129) : un jeu joué au tour sur la carte de son paquet, sans bande à fonder ni semaine 0, de son paquet,
 * de sa composition, de son `reglages.json` (`reglagesDuMondeOuvertSchema`) et de son `troupes.json` (`troupesDuMondeOuvertSchema`).
 */
import type { Livre } from '../data/schemas/catalogue/composition';
import { reglagesDuMondeOuvertSchema } from '../data/schemas/defs-scenes/reglages';
import type { BuiltinCampaign } from '../noyau/index';
import { composerLeJeu, documentDuJeu } from './catalogue';
import type { ContenuDUnJeu } from './contenu';
import { partieDeCampagne, type PartieDeCampagne } from './partieDeCampagne';
import { profilsDuMondeOuvert } from './troupesDuJeu';

/** Le monde ouvert `id` et sa partie : sans succession de patron ni scénario de test, des prétirés offerts. Lève les fautes de ses réglages et de ses troupes. */
export function jeuDuMondeOuvert<L extends Livre>({ reglages, troupes, campagne, ...identite }: Pick<ContenuDUnJeu<L>, 'id' | 'formatDuContenu' | 'composition'> & {
  campagne: BuiltinCampaign; reglages: unknown; troupes: unknown;
}): { contenu: ContenuDUnJeu<L>; partie: PartieDeCampagne } {
  const { composition } = identite;
  const { tailleDuGroupe, tour, richesseDeDepart = null, semaine = [], prets, rejeu } = documentDuJeu(reglagesDuMondeOuvertSchema, reglages, 'reglages.json', composerLeJeu(composition));
  const contenu: ContenuDUnJeu<L> = {
    ...identite, tailleDuGroupe, reglageDuTour: tour, profilsDeCompagnie: profilsDuMondeOuvert<L>(troupes, 'troupes.json', composition),
    successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: richesseDeDepart, ...(rejeu && { rejeu }), campagnes: [campagne], scenarios: [],
  };
  return { contenu, partie: partieDeCampagne(campagne, contenu, { prets, semaine }) };
}
