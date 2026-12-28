/** Le monde que le pont publie : son manifeste, ses morceaux et le secours de ses décors. */
import type { Catalogue, MeteoDuRegard, MorceauDuMonde, NappeDuMonde, Scene, VolumeDuMonde } from '../../../src/noyau';
import { type SelectionDeDecors, memeSelection } from './decors';
import type { EtatDuPont } from './etat';

/**
 * @contrat Monde
 * Ce qui nomme un morceau du volume ou une nappe dans un manifeste.
 */
interface EmpreinteDuMonde {
  /** Sa clé (`MorceauDuMonde.cle`, `NappeDuMonde.cle`). */
  cle: string;
  /** L'empreinte de son contenu : Godot garde le nœud posé tant qu'elle ne bouge pas. */
  empreinte: string;
}

/**
 * @contrat Monde
 * Le manifeste du volume du monde (`VolumeDuMonde`), sans géométrie : Godot demande à `morceaux` ceux dont
 * l'empreinte a bougé.
 */
export interface ManifesteDuVolume {
  /** L'échelle de la scène, en mètres par case (`VolumeDuMonde.metresParCase`). */
  metresParCase: number;
  /** La hauteur (m) de la surface de chaque case, par couche (`VolumeDuMonde.hauteurs`). */
  hauteurs: VolumeDuMonde['hauteurs'];
  /** La source et la révision à rendre à `retablirDecors` si un modèle de décor échoue à la pose. */
  secoursDecors?: SecoursDecors;
  /** Chaque morceau du volume, sa clé et son empreinte, dans l'ordre du volume. */
  morceaux: EmpreinteDuMonde[];
}

/** La source d'un monde que le pont a publié. */
export type SourceDuMonde = 'partie' | 'edition' | 'atelier';

/**
 * @contrat Monde
 * L'identité du monde publié que `retablirDecors` répare.
 */
interface SecoursDecors {
  /** Le monde du jeu (`partie`), de l'éditeur (`edition`) ou de l'échantillon (`atelier`). */
  source: SourceDuMonde;
  /** Le numéro de sa publication, valable pour tous ses replis. */
  revision: number;
}

/** Le dernier monde rendu à une source, avec la sélection dont il a reçu la géométrie. */
export interface MondePublie {
  scene: Scene;
  catalogue: Catalogue;
  selection: SelectionDeDecors;
  secours?: SecoursDecors;
}

export const secoursDe = (publication: MondePublie): Pick<ManifesteDuVolume, 'secoursDecors'> =>
  publication.secours && publication.selection.servies.size ? { secoursDecors: publication.secours } : {};

/** Le manifeste du volume publié. */
export const manifesteDe = ({ metresParCase, hauteurs, morceaux }: VolumeDuMonde, publication: MondePublie): ManifesteDuVolume =>
  ({ metresParCase, hauteurs, morceaux: empreintesDe(morceaux), ...secoursDe(publication) });

/** La clé et l'empreinte de chacun de `contenus`. */
export const empreintesDe = (contenus: readonly EmpreinteDuMonde[]): EmpreinteDuMonde[] => contenus.map(({ cle, empreinte }) => ({ cle, empreinte }));

/** Ceux de `contenus()` dont la clé est dans `cles`, dans l'ordre de `contenus()` ; `contenus` n'est pas appelé si
 *  `cles` est vide. */
export const parCles = <T extends EmpreinteDuMonde>(contenus: () => readonly T[], cles: readonly string[]): T[] => {
  if (!cles.length) return [];
  const voulues = new Set(cles);
  return contenus().filter(({ cle }) => voulues.has(cle));
};

/** Les géométries de `apres` dont l'empreinte diffère de celle par clé dans `avant`. */
export function geometriesChangees<T extends EmpreinteDuMonde>(avant: readonly T[], apres: readonly T[]): T[] {
  const empreintes = new Map(avant.map(({ cle, empreinte }) => [cle, empreinte]));
  return apres.filter(({ cle, empreinte }) => empreintes.get(cle) !== empreinte);
}

/**
 * @contrat Monde
 * La réponse de `monde` : le manifeste du volume du monde de la scène en cours, de ses nappes de toit, de ses
 * couronnes crénelées, et sa météo sous le regard de la partie.
 */
export interface MondeDuPont {
  /** le manifeste du volume du monde de la scène en cours (`ManifesteDuVolume`), `null` sans scène. */
  monde: ManifesteDuVolume | null;
  /** la clé (`nappeKey`) et l'empreinte de chaque nappe de toit (`toitsDuMonde`), une par masse de bâtiment. */
  toits: EmpreinteDuMonde[];
  /**
   * la clé (`edgeKey`) et l'empreinte de chaque couronne crénelée (`couronnesDuMonde`), une par mur fortifié debout de
   * chaque couche : celle d'un mur abattu quitte la liste, celles de ses voisins changent d'empreinte.
   */
  couronnes: EmpreinteDuMonde[];
  /**
   * La météo (`meteoDuRegard`, `src/noyau/monde/meteo.ts`, `MeteoDuRegard`) est celle que le lieu montre
   * (`meteoDuLieu`, `fxDuLieu` : aucune en intérieur ni pour un temps hors de `ambiance.json › iso.weather` et une
   * visibilité hors de `iso.visibilite`), sous le regard de la partie. Ce qui tombe (`pluie`, `null` sans `precip`
   * en donnée et au plateau, où une particule vue dans l'axe de sa chute n'est qu'un point) ne tombe qu'au-dessus
   * des bandes de cases à ciel ouvert (`openSkyRuns`, la vérité d'abri
   * `shelterField`) : une averse par bande (`averses` : la boîte d'où partent ses particules, centre et demi-étendues
   * en mètres au plafond de la donnée au-dessus du sol le plus haut, et leur nombre, la densité de la donnée par m² de
   * sol, `MAX_PRECIP` au plus pour la scène), le sens unitaire de la chute vent compris et sa vitesse (m/s), la taille
   * d'une particule (m), le temps qu'elle met à tomber jusqu'au sol le plus bas (s), sa teinte et son opacité. Les
   * nappes de brume (`nappes`, en tactique seulement : vues d'en haut, elles s'empileraient en voile, et l'immersion
   * resserre la brume de profondeur, section « Lumière ») sont plates, une par couche de la donnée, au-dessus du sol le
   * plus bas et des seules bandes à ciel ouvert, celles du temps puis celles de la visibilité : leurs triangles en
   * mètres, leur teinte, leur opacité. Le temps et la visibilité du lieu entrent dans `plateau.cleDuMonde`.
   */
  meteo: MeteoDuRegard | null;
}

/**
 * @contrat Monde
 * La réponse de `morceaux` : la géométrie de chaque clé demandée, une clé absente de la scène omise. Les surfaces
 * `priseSeulement` gardent leurs positions et leurs cases, les normales et couleurs étant réservées au dessin.
 * Les ornements servis sur une nappe de toit reposent sur leur modèle. Les planches et échantillons obtenus par
 * `creerPontFige` gardent l'intégralité des recettes pour le repli local de Godot.
 * Par `appeler`, ses tableaux en nombres.
 * Par `appelerEnOctets`, l'en-tête d'`enOctets` (`EnteteDesMorceaux`, `pont/octets.ts`) : ses tableaux en bornes, sans
 * ses UV (`uv`), que Godot ne lit pas.
 */
export interface MorceauxDuPont {
  /** les morceaux du volume demandés (`MorceauDuMonde`). */
  volume: MorceauDuMonde[];
  /**
   * les nappes de toit demandées (`NappeDuMonde`) : leurs pans de couverture (matière `roof--<id>`) et leurs pignons,
   * de la matière du mur qu'ils prolongent (`structure--<id>`, `closureAppearance`).
   */
  toits: NappeDuMonde[];
  /**
   * les couronnes crénelées demandées (`NappeDuMonde`), posées au sommet de la face pleine du mur dressé à leur pied
   * (`couronnesDesParcours`, `piedDeLArete`), chacune la part sur son arête de la couronne de son parcours.
   */
  couronnes: NappeDuMonde[];
}

/** Retient la scène et la sélection effectivement publiées, pour les demandes de géométrie et le secours. */
export const publierLeMonde = (pont: EtatDuPont, source: SourceDuMonde, scene: Scene, selection: SelectionDeDecors, catalogue: Catalogue): MondePublie => {
  const avant = pont.mondesPublies[source];
  if (avant?.scene === scene && avant.catalogue === catalogue && memeSelection(avant.selection, selection)) return avant;
  const secours = pont.secoursDesDecors ? { source, revision: ++pont.revisionDuMonde } : undefined;
  return (pont.mondesPublies[source] = { scene, catalogue, selection, secours });
};
