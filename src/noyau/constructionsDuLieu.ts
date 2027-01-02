/**
 * LES CONSTRUCTIONS D'UN LIEU, EN JEU (MyEdO/game#6075) : l'enceinte que la carte lui donne ou qu'on y a bâtie, et, sous la règle optionnelle `regie-des-lieux`, ce que ses
 * constructions debout ajoutent à son argent, à ses vivres et à sa défense. SEUL lecteur de `MapPlace.assaut` en partie. PUR. Lustria 86 l.48 ; MyEdO/game#7566
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { routesFrom } from './routesDuPlan';
import { type MapPlace } from './worldMap';
import { regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import {
  constructionsDebout,
  empechementDeBatir,
  prixDeLaConstruction,
  sommeDesConstructions,
  sortesABatir,
  type SiteDuChantier,
  type SorteABatir,
} from '../engine/constructions';
import { POSTES_DU_LIEU } from '../engine/effectifs';
import { procedureDeLaVoie } from '../engine/coque';

type EnJeu = Pick<Jeu, 'worldMap'> & Partial<CatalogueDeLaPartie>;
type AuChantier = EnJeu & Pick<Jeu, 'postesDesLieux'>;

/** Les lieux s'administrent-ils : la règle optionnelle `regie-des-lieux`. */
export const laRegie = (s: Partial<CatalogueDeLaPartie>): boolean => regle('regie-des-lieux', catalogueDu(s));

/** La scène où se défend l'enceinte du lieu `place` : la sienne, sinon celle des enceintes bâties de la carte (`WorldMap.enceinteBatie`)
 *  quand une construction qui le clôt y est debout ; `undefined` : un lieu ouvert. */
export const enceinteDuLieu = (s: EnJeu, place: MapPlace | undefined): MapPlace['assaut'] =>
  place?.assaut ?? (place?.services && s.worldMap?.enceinteBatie && constructionsDebout(place, catalogueDu(s)).some((c) => c.clos) ? s.worldMap.enceinteBatie : undefined);

/** Ce que les constructions debout du lieu `place` ajoutent à l'`effet` (`sommeDesConstructions`), sous la règle ; zéro sans elle. */
export function effetsDesConstructions(s: EnJeu, place: MapPlace, effet: Parameters<typeof sommeDesConstructions>[1]): number {
  return laRegie(s) ? sommeDesConstructions(place, effet, catalogueDu(s)) : 0;
}

/** Le site du lieu `place` : clos ou non, à clore là où la carte dit le plateau de ses enceintes bâties, et au bord d'un cours d'eau quand une de ses routes le descend. */
export const siteDuLieu = (s: AuChantier, place: MapPlace): SiteDuChantier => ({
  clos: enceinteDuLieu(s, place) !== undefined,
  peutClore: s.worldMap?.enceinteBatie !== undefined,
  fleuve: routesFrom(s.worldMap!, place.id).some((r) => procedureDeLaVoie(r.voie?.id, catalogueDu(s)) === 'fleuve'),
  postes: POSTES_DU_LIEU.filter((p) => place.effectif?.[p]?.length || s.postesDesLieux[place.id]?.manquants?.[p]?.length),
});

/** Les constructions que le lieu `place` peut entreprendre pour `auPlus` sous de cuivre : aucune sans la règle, ni tant qu'un chantier y est ouvert. PUR. */
export function constructionsOffertes(s: AuChantier, place: MapPlace, auPlus: number): SorteABatir[] {
  if (!laRegie(s) || s.postesDesLieux[place.id]?.chantier) return [];
  const cat = catalogueDu(s);
  const site = siteDuLieu(s, place);
  return sortesABatir(cat).filter((sorte) => prixDeLaConstruction(sorte, cat) <= auPlus && empechementDeBatir(place, sorte, site, cat) === null);
}
