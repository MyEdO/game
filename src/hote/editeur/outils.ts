import {
  idDeLaSceneEditee,
  projetEdite,
  accesDe,
  porteurDeLaSel,
  porteurDuProjet,
  outilDuDecor,
  estOutilDuDecor,
  UNITES_DU_PLAN_DE_CARTE,
  surligneDeLaRegion,
  surligneDuDecor,
} from '../../noyau/index';
import type { SessionDEdition, OutilDuDecor, OutilDeLaCarte, OutilDuPlanDuLieu } from '../../noyau/index';
import type { EsquisseDuPlan } from '../elements';

/** Les libellés des outils de la carte du monde (`OUTILS_DE_LA_CARTE`) et du plan d'un lieu (`OUTILS_DU_PLAN_DU_LIEU`),
 *  sous `ecran.editeur.outil.`. */
export const LIBELLES_DES_OUTILS_DE_LA_CARTE: { readonly [O in OutilDeLaCarte | OutilDuPlanDuLieu]: string } = {
  selection: 'select', lieu: 'lieu', chemin: 'chemin', motif: 'motif', etendue: 'etendue', trace: 'trace', region: 'region', epingler: 'epingler',
};

/** L'outil de mode `mode` de la carte du monde ou du plan d'un lieu que pose son bouton : un outil du décor garde le
 *  motif de l'outil actif s'il est le même, sinon prend son premier (`outilDuDecor`). */
export const outilDuBouton = (s: SessionDEdition, mode: OutilDeLaCarte | OutilDuPlanDuLieu): SessionDEdition['outil'] => {
  const outil = { mode };
  if (!estOutilDuDecor(outil)) return outil as Exclude<SessionDEdition['outil'], OutilDuDecor>;
  return s.outil.mode === outil.mode ? s.outil : outilDuDecor(outil.mode);
};

/** L'esquisse de l'outil du décor ou de l'outil region de la session `s` (`EsquisseDuPlan`) : son outil, son motif
 *  (aucun pour une région) et ses points, en fractions du plan ; `null` sans esquisse. */
export function esquisseDeLaSession(s: SessionDEdition): EsquisseDuPlan | null {
  const { geste, outil } = s;
  if (geste?.sorte !== 'esquisse' || (outil.mode !== 'etendue' && outil.mode !== 'trace' && outil.mode !== 'region')) return null;
  return { outil: outil.mode, motif: outil.mode === 'region' ? null : outil.motif, points: geste.points.map((p) => ({ x: p.x / UNITES_DU_PLAN_DE_CARTE, y: p.y / UNITES_DU_PLAN_DE_CARTE })) };
}

/** Le surlignage de l'élément du décor ou de la région de la carte ouverte de la session `s` que sa sélection désigne
 *  (`surligneDuDecor`, `surligneDeLaRegion`) : la région, ou le porteur de la carte à son chemin, quel que soit le décor
 *  qui le porte (`porteurDeLaSel`, `porteurDuProjet`) ; `null` sans lui. */
export function surligneDeLaSession(s: SessionDEdition): string | null {
  const porteur = s.sel ? porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s)) : undefined;
  if (porteur?.sorte === 'region') return surligneDeLaRegion(projetEdite(s).worldMap!, porteur.id) ?? null;
  const lu = porteur && accesDe(porteur.sorte).document === 'carte' ? porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id) : undefined;
  return (lu && surligneDuDecor(lu.chemin, lu.donnee)) ?? null;
}

/** Le brouillon de la route tirée sur le plan de la carte : l'id de son bout et de son trait. */
export const BROUILLON_DE_ROUTE = 'brouillon/route';
