/** LE CARNET D'UN GROUPE EN VISITE : ce que sa partie garde des villes où il marche, au contenu de son projet
 *  (`EtatDeJeu.contenuDuProjet`). MyEdO/game#7254, MyEdO/game#7261 */
import { paquetDuJeu, type BuiltinCampaign, type EtatDeJeu } from '../noyau/index';
import type { Appel } from './elements';
import { NOM_DE_VERBE } from './verbes.generated';

/** Ce que le groupe laisse de lui dans une ville : où il s'y tient (mètres du relevé, `hautM` au-dessus de la rue, angles en degrés), ses portes
 *  telles qu'il les laisse (`Scene.flags`), et, dans leur ordre, les adresses qu'il a vues, les habitants à qui il a parlé et les événements auxquels il a assisté, par leur id. */
export type CarnetDeVisite = {
  place: { x: number; z: number; hautM: number; lacet: number; tangage: number } | null;
  portes: Record<string, boolean>;
  adresses: string[];
  habitants: string[];
  evenements: string[];
};

/** Le contenu d'un projet dont le groupe visite les villes : leurs carnets, par l'id de leur scène. */
export type CarnetsDeVisite = { villes: Record<string, CarnetDeVisite> };

const NEUF: CarnetDeVisite = { place: null, portes: {}, adresses: [], habitants: [], evenements: [] };

const carnets = ({ contenuDuProjet }: Pick<EtatDeJeu, 'contenuDuProjet'>) => (contenuDuProjet?.donnees as CarnetsDeVisite | undefined)?.villes ?? {};

/** Le carnet que tient la partie `etat` de la ville `ville` ; neuf s'il n'y est jamais allé. PUR. */
export const carnetDeLaVille = (etat: Pick<EtatDeJeu, 'contenuDuProjet'>, ville: string): CarnetDeVisite => carnets(etat)[ville] ?? NEUF;

/** L'appel qui écrit `neuf` au carnet de la ville `ville`. PUR. */
export const ecrireAuCarnet = (etat: Pick<EtatDeJeu, 'contenuDuProjet'>, ville: string, neuf: Partial<CarnetDeVisite>): Appel => {
  const contenu: CarnetsDeVisite = { villes: { ...carnets(etat), [ville]: { ...carnetDeLaVille(etat, ville), ...neuf } } };
  return { type: NOM_DE_VERBE.poserLeContenuDuProjet, args: [contenu] };
};

/** Le nom de chaque lieu des cartes de `campagnes`, par son id. */
export const nomsDesLieux = (campagnes: readonly BuiltinCampaign[]): ReadonlyMap<string, string> =>
  new Map(campagnes.flatMap((c) => paquetDuJeu(c).worldMap?.places ?? []).map(({ id, label }) => [id, label]));
