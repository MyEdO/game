/**
 * Le livre du roguelite (`JEU_DU_ROGUELITE.composition.livre`) : les sortes des cinq établissements du hameau de
 * Grisefosse (`lieux-services.json`), chacune ses niveaux, le niveau k au rang k − 1, dont l'offre qui développe paie le
 * coût (`placeServices`). Coûts, trophées et chambres des paliers : valeurs d'adaptation, MyEdO/game#4947 ;
 * MyEdO/game#5479.
 */
import { PA_PER_CO, type IconId, type QualiteDeRepos } from '../../../../src/noyau';

/** Le trapping que la compagnie rapporte d'une victoire et qui paie les paliers du hameau. */
export const TROPHEE = 'trophee';

/** La provenance de chaque niveau d'une sorte du hameau. */
const MAISON = 'palier du hameau de Grisefosse, valeur d’adaptation MyEdO/game#4947';

/** Le niveau d'un établissement du hameau : `co` CO et `trophees` trophées payés par la compagnie, la chambre `chambre`
 *  qu'il apporte au repos. */
const niveau = (co: number, trophees: number, chambre?: QualiteDeRepos) => ({
  price: { montant: { brass: co * PA_PER_CO }, ...(trophees ? { objets: [{ objet: { id: TROPHEE }, count: trophees }] } : {}), payeur: 'compagnie' as const },
  ...(chambre ? { apporte: { rest: { qualiteDuRepos: chambre } } } : {}),
  maison: MAISON,
});

/** La sorte de chaque établissement du hameau, par l'id de l'établissement dans la carte de la partie (`carteDuHameau`). */
export const SORTES_DU_HAMEAU = {
  relais: { id: 'relais-de-grisefosse', label: 'Auberge relais', icon: 'repos/chope', hebergement: true, niveaux: [niveau(120, 0, 'normale'), niveau(300, 1, 'grande')] },
  hospice: { id: 'hospice-de-grisefosse', label: 'Hospice de Shallya', icon: 'journal/soin', hebergement: true, niveaux: [niveau(80, 0), niveau(220, 1), niveau(450, 2)] },
  salle: { id: 'salle-d-armes-de-grisefosse', label: 'Salle d’armes', icon: 'objet/arme', niveaux: [niveau(100, 0), niveau(260, 1), niveau(500, 2)] },
  forge: { id: 'forge-de-grisefosse', label: 'Forge', icon: 'navigation/atelier', niveaux: [niveau(110, 0), niveau(280, 1), niveau(520, 2)] },
  cartographe: { id: 'cartographe-de-grisefosse', label: 'Cartographe', icon: 'expedition/cartographie', niveaux: [niveau(150, 1), niveau(320, 2), niveau(600, 3)] },
} as const satisfies Record<string, { id: string; label: string; icon: IconId; hebergement?: true; niveaux: readonly unknown[] }>;

/** Un établissement du hameau, par son id dans la carte de la partie. */
export type IdEtablissement = keyof typeof SORTES_DU_HAMEAU;
/** Les établissements du hameau, dans l'ordre de leur sorte au livre. */
export const ETABLISSEMENTS_DU_HAMEAU = Object.keys(SORTES_DU_HAMEAU) as IdEtablissement[];

/** Le livre du roguelite : ses sortes d'établissement. */
export const LIVRE_DU_ROGUELITE = {
  'lieux-services.json': Object.values(SORTES_DU_HAMEAU).map((sorte) => ({ type: 'lieux-services', ...sorte })),
};
