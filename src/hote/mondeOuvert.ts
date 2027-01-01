/**
 * UN MONDE OUVERT BÂTI DE SES RÉGLAGES (MyEdO/game#8129) : un jeu joué au tour sur la carte de son paquet, sans bande à fonder ni semaine 0, de son paquet,
 * de sa composition, de son `reglages.json` (`reglagesDuMondeOuvertSchema`) et de son `troupes.json` (`troupesDuMondeOuvertSchema`).
 */
import type { Livre } from '../data/schemas/catalogue/composition';
import { reglagesDuMondeOuvertSchema } from '../data/schemas/defs-scenes/reglages';
import type { BuiltinCampaign } from '../noyau/index';
import { composerLeJeu, documentDuJeu } from './catalogue';
import type { ContenuDUnJeu } from './contenu';
import { profilsDuMondeOuvert } from './troupesDuJeu';

/** Ce que déclare à sa partie le monde ouvert `id` : sans succession de patron, ni richesse de départ de compagnie, ni scénario de test, des prétirés offerts. Lève les fautes de ses
 *  réglages et de ses troupes. */
export function jeuDuMondeOuvert<L extends Livre>({ reglages, troupes, campagne, ...identite }: Pick<ContenuDUnJeu<L>, 'id' | 'formatDuContenu' | 'composition'> & {
  campagne: BuiltinCampaign; reglages: unknown; troupes: unknown;
}): ContenuDUnJeu<L> {
  const { composition } = identite;
  const { tailleDuGroupe, tour } = documentDuJeu(reglagesDuMondeOuvertSchema, reglages, 'reglages.json', composerLeJeu(composition));
  return {
    ...identite, tailleDuGroupe, reglageDuTour: tour, profilsDeCompagnie: profilsDuMondeOuvert<L>(troupes, 'troupes.json', composition),
    successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, campagnes: [campagne], scenarios: [],
  };
}
