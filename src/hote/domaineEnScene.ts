/**
 * LE DOMAINE DU GROUPE EN SCÈNE (MyEdO/game#7801) : le lieu qu'il tient, la ville qu'il gouverne, ses prisonniers, à la page que dessine
 * `domaineDeScene`. Ses services s'ouvrent un à un ; de celui qui est ouvert, la page montre ceux qu'il concerne, debout, ce que le lieu en
 * compte, et la feuille de ce que l'on y règle. Ce que le joueur prépare avant de le jouer est tenu par sa page (`TenueAuCommerce`).
 */
import { humanizeRefus, type Catalogue, type GesteFermable, type IconId } from '../noyau/index';
import { boutonDuNoyau, choix, type Bouton, type Choix, type Curseur, type Entite, type Ligne, type Puce } from './elements';

/** Une mesure : son nom, ce qu'elle dit, où elle en est de son terme. */
export interface MesureDuDomaine { readonly nom: string; readonly dit: string; readonly jauge: readonly [courant: number, max: number] }
/** Un personnage ou une troupe debout : ses `figures`, ids de combattants ou de figurants ; `tenu` : la feuille en parle, `null` : il ne se choisit pas. */
export interface FigureDuDomaine { readonly id: string; readonly nom: string; readonly sous: string; readonly figures: readonly string[]; readonly tenu: boolean | null; readonly mesure?: MesureDuDomaine | null }
/** Ce que le lieu compte : son nom, son chiffre, ce qui le précise. */
export interface CompteDuDomaine { readonly id: string; readonly nom: string; readonly valeur?: string | null; readonly sous?: string | null; readonly mesure?: MesureDuDomaine | null }
/** Ce dont la feuille parle parmi d'autres. */
export interface SujetDuDomaine { readonly id: string; readonly nom: string; readonly tenu: boolean }
/** La feuille : ce dont elle parle, ses chiffres, ses blocs dans l'ordre (une entité est une rubrique, un choix ses voies), ses gestes, et la note qu'on lit au survol de son titre. */
export interface FeuilleDuDomaine {
  readonly titre: string;
  readonly sous: string;
  readonly sujets?: readonly SujetDuDomaine[];
  readonly scores?: readonly { readonly nom: string; readonly valeur: string }[];
  readonly blocs: readonly (Puce | Ligne | Curseur | Choix | Entite)[];
  readonly gestes?: readonly Bouton[];
  /** Ses gestes que rien ne met en avant. */
  readonly aCote?: readonly Bouton[];
  readonly note?: string | undefined;
}
/** Un service ouvert. */
export interface ServiceDuDomaine { readonly debout: readonly FigureDuDomaine[]; readonly comptes?: readonly CompteDuDomaine[]; readonly feuille: FeuilleDuDomaine }
export interface DomaineEnScene extends ServiceDuDomaine {
  readonly titre: string;
  /** Ce qui se dit du lieu sous son titre. */
  readonly faits: readonly string[];
  readonly services: readonly SujetDuDomaine[];
}

/** Le domaine `tete`, au service `ouvert`, ou au premier de `services`. */
export function auServiceOuvert(tete: Pick<DomaineEnScene, 'titre' | 'faits'>, services: readonly { id: string; nom: string; contenu: () => ServiceDuDomaine }[], ouvert: string | undefined): DomaineEnScene {
  const vu = services.find((s) => s.id === ouvert) ?? services[0];
  return { ...tete, services: services.map((s) => ({ id: s.id, nom: s.nom, tenu: s === vu })), ...vu.contenu() };
}

/** Une voie : ce que l'on fait, son dessin, ce qu'elle demande, ce qu'elle rapporte ou coûte, et ce qui la ferme s'il se dit autrement que son refus ;
 *  `grave` : on ne la met jamais en avant. */
export interface Voie { id: string; nom: string; dessin?: IconId; geste: GesteFermable; exige?: string; prix?: string; aide?: string; ferme?: string; grave?: true }
/** Les voies `voies`, la première que rien ne ferme mise en avant, hors des voies `grave` ; à défaut, la première s'il en est une. */
export function voiesDuNoyau(libelle: string, voies: readonly Voie[], cat: Catalogue): Choix {
  const premiere = voies.find((v) => !v.grave && v.geste.refus === null && v.ferme === undefined) ?? (voies.some((v) => v.grave) ? voies[0] : undefined);
  return choix('voies', libelle, voies.map((v): Bouton => {
    const refus = v.ferme ?? (v.geste.refus && humanizeRefus(v.geste.refus, cat));
    return { ...boutonDuNoyau(v.id, { ...v.geste, libelle: v.nom }, cat), refus, presse: v === premiere, dessin: v.dessin, exige: v.exige, prix: v.prix, detail: v.aide ?? null };
  }));
}
