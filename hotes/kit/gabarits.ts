/**
 * LES ÉCRANS DU KIT (#5236) : chaque gabarit dessine sa vue, aux dessins de l'hôte ; `monterLeGabarit` en est la seule entrée, et
 * `poserLEcran` (`pose.ts`) ne pose que ce qu'il monte. MyEdO/game#7875
 */
import type { DessinsDeLHote } from './elements';
import { accueilDeScene, annonceDeScene, pageHorsScene } from './accueilDeScene';
import { barreDeLaVisite, barreDuFilm } from './barres';
import { besoinsDeScene } from './besoinsDeScene';
import { bilanDeScene } from './bilanDeScene';
import { carnetDeScene } from './carnetDeScene';
import { carteDuMondeDeScene } from './carteDuMondeDeScene';
import { chapitreDeScene } from './chapitreDeScene';
import { citeDeScene, lieuxDeLaCite, solDeLaCite } from './citeDeScene';
import { commerceDeScene } from './commerceDeScene';
import { compagnieDeScene, fondDeScene } from './compagnieDeScene';
import { compendiumDeScene } from './compendiumDeScene';
import { comptoirDeScene } from './comptoirDeScene';
import { creationDeScene } from './creationDeScene';
import { departDeScene } from './departDeScene';
import { domaineDeScene } from './domaineDeScene';
import { salonDeScene, tableDeScene } from './enLigneDeScene';
import { enRoute } from './enRoute';
import { factionDeScene } from './factionDeScene';
import { fenetreDeScene } from './fenetreDeScene';
import { ficheDeScene } from './ficheDeScene';
import { fondationDeScene } from './fondationDeScene';
import { grandeScene } from './grandeScene';
import { guideDevantLaPage } from './guide';
import { guideDeVille, petiteCarte } from './guideDeVille';
import { lieuDeScene } from './lieuDeScene';
import { menuDeScene } from './menuDeScene';
import { momentDeScene } from './momentDeScene';
import { niveauDeScene } from './niveauDeScene';
import { optionsDeScene } from './optionsDeScene';
import { composition, origines, personnages } from './origines';
import { paroleDeVille } from './paroleDeVille';
import { personnageDeScene } from './personnageDeScene';
import { recitDeScene } from './recitDeScene';
import { recrutementDeScene } from './recrutementDeScene';
import { rencontreDeScene } from './rencontreDeScene';
import { reserveDeScene } from './reserveDeScene';
import { semaineDeScene } from './semaineDeScene';
import { signalementDeScene } from './signalementDeScene';
import { soinsDeScene } from './soinsDeScene';

const GABARITS = {
  visite: barreDeLaVisite,
  film: barreDuFilm,
  petiteCarte,
  guideDeVille,
  paroleDeVille,
  accueilDeScene,
  annonceDeScene,
  pageHorsScene,
  factionDeScene,
  salonDeScene,
  tableDeScene,
  signalementDeScene,
  compendiumDeScene,
  enRoute,
  lieuDeScene,
  soinsDeScene,
  commerceDeScene,
  chapitreDeScene,
  carteDuMondeDeScene,
  grandeScene,
  origines,
  personnages,
  composition,
  fondationDeScene,
  domaineDeScene,
  creationDeScene,
  carnetDeScene,
  compagnieDeScene,
  besoinsDeScene,
  reserveDeScene,
  recrutementDeScene,
  departDeScene,
  semaineDeScene,
  bilanDeScene,
  momentDeScene,
  niveauDeScene,
  guideDevantLaPage,
  comptoirDeScene,
  fondDeScene: (_: null) => fondDeScene(),
  ficheDeScene,
  recitDeScene,
  fenetreDeScene,
  citeDeScene,
  lieuxDeLaCite,
  solDeLaCite,
  menuDeScene,
  optionsDeScene,
  rencontreDeScene,
  personnageDeScene,
};
type Gabarits = typeof GABARITS;

declare const monte: unique symbol;
/** Un écran rendu par un gabarit : une chaîne que `monterLeGabarit` seul frappe, et que `poserLEcran` (`pose.ts`) exige. */
export type EcranMonte = string & { readonly [monte]: true };

export function monterLeGabarit<N extends keyof Gabarits>(nom: N, vue: Parameters<Gabarits[N]>[0], d: DessinsDeLHote): EcranMonte;
export function monterLeGabarit<N extends keyof Gabarits>(nom: N, vue: Parameters<Gabarits[N]>[0], d: DessinsDeLHote): string {
  return (GABARITS[nom] as (vue: Parameters<Gabarits[N]>[0], d: DessinsDeLHote) => string)(vue, d);
}
