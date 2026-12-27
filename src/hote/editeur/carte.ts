import {
  idDeLaSceneEditee,
  projetEdite,
  accesDe,
  porteurDeLaSel,
  porteurDuProjet,
  OUTILS_DE_LA_CARTE,
  OUTILS_DU_PLAN_DU_LIEU,
  UNITES_DU_PLAN_DE_CARTE,
  LARGEUR_DU_SYMBOLE,
  lieuDuNoeud,
  planDuCadre,
  tailleEcrite,
  DECOR_DU_PLAN_VIDE,
  EMPRISE_ENTIERE,
  planDuLieuOuvert,
  nomDuPoi,
  placeServices,
} from '../../noyau/index';
import type { SessionDEdition, PlanDeLaCarte } from '../../noyau/index';
import { t } from '../../i18n';
import type { MsgKey } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from '../elements';
import { planDeLaCarte } from '../ecran/carte';
import { formulaireDeLIdentifiant } from './formulaires';
import { formulaireDuPorteur, boutonDEdition } from './champs';
import { BROUILLON_DE_ROUTE, LIBELLES_DES_OUTILS_DE_LA_CARTE, outilDuBouton, esquisseDeLaSession, surligneDeLaSession } from './outils';
import type { ZonesDeLEditeur } from './zones';
import { options } from './options';
import { zoneDuCalque } from './calques';

/** Les documents dont l'inspecteur de la carte du monde, sans sélection, montre le porteur singulier : la carte, puis le
 *  projet (ses axes actifs), que l'éditeur règle sur l'écran de la carte (#409). */
const DOCUMENTS_DE_L_INSPECTEUR_DE_LA_CARTE = ['carte', 'projet'] as const;

/** L'inspecteur de la carte du monde ouverte de la session `s`, sans sélection : le formulaire qui change son
 *  identifiant (`formulaireDeLIdentifiant`), puis le formulaire tiré du schéma du porteur singulier de chacun de ses
 *  documents (`DOCUMENTS_DE_L_INSPECTEUR_DE_LA_CARTE`, `porteurDeLaSel`). */
export const inspecteurDeLaCarte = (s: SessionDEdition, branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] => [
  formulaireDeLIdentifiant(projetEdite(s).worldMap!.id),
  ...DOCUMENTS_DE_L_INSPECTEUR_DE_LA_CARTE.flatMap((document) => {
    const porteur = porteurDeLaSel(null, document, idDeLaSceneEditee(s))!;
    return formulaireDuPorteur(s, porteur, porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)!.donnee, branches);
  }),
];

/** Le plan de la carte du monde ouverte de la session `s` (`PlanDeLaCarte`) : sa projection au cadre montré
 *  (`cadreMontre`, `planDuCadre`) sur tous ses lieux et toutes ses routes, chaque lieu à sa Taille écrite (`tailleEcrite`), le lieu
 *  sélectionné « ici » sur chaque nœud qui le désigne (`lieuDuNoeud`), sa sortie comprise, la route sélectionnée « depuis ici », chaque tracé (`RouteDuPlan.trace`) et chaque position en
 *  fractions du plan (÷ `UNITES_DU_PLAN_DE_CARTE`), et la route tirée en cours, du nœud de son lieu de départ à son bout,
 *  tracée entre eux deux. MyEdO/game#7300 */
export function planDeLEdition(s: SessionDEdition): PlanDeLaCarte {
  const carte = projetEdite(s).worldMap!;
  const route = s.geste?.sorte === 'liaison' ? s.geste : null;
  const choisi = (type: 'place' | 'route', id: string) => s.sel?.type === type && s.sel.id === id;
  const { noeuds, routes, auPlan, decor } = planDuCadre(carte, s.cadreMontre, carte, tailleEcrite, s.catalogue);
  const auPlanDeLaCarte = (q: { x: number; y: number }) => ({ x: q.x / UNITES_DU_PLAN_DE_CARTE, y: q.y / UNITES_DU_PLAN_DE_CARTE });
  const depart = route && garanti(noeuds.find((n) => n.id === auPlan(route.depuis)), route.depuis, 'départ de la route tirée');
  return {
    lieux: [
      ...noeuds.map(({ l }) => ({ ...l, ici: choisi('place', lieuDuNoeud(l)) })),
      ...(route ? [{ id: BROUILLON_DE_ROUTE, nom: '', ...auPlanDeLaCarte(route.bout), ici: false }] : []),
    ],
    routes: [
      ...routes.map((r) => ({ ...r, trace: r.trace.map(auPlanDeLaCarte), depuisIci: choisi('route', r.route) })),
      ...(route && depart ? [{ route: BROUILLON_DE_ROUTE, de: depart.id, vers: BROUILLON_DE_ROUTE, trace: [depart.pos, route.bout].map(auPlanDeLaCarte), depuisIci: true }] : []),
    ],
    symbole: LARGEUR_DU_SYMBOLE,
    decor,
  };
}

/** Le plan du lieu ouvert `plan` (`planDuLieuOuvert`) en élément `lieu/plan` : chaque point d'intérêt du lieu, nommé
 *  (`nomDuPoi`), à sa position dans le cadre (`PlacePoi.pos` ÷ `UNITES_DU_PLAN_DE_CARTE`), le désigné en `alerte`, aux
 *  unités du pointeur, sans décor (`DECOR_DU_PLAN_VIDE`). */
const planDuLieu = ({ lieu, poi }: NonNullable<ReturnType<typeof planDuLieuOuvert>>, cat: SessionDEdition['catalogue']): Plan => {
  const services = placeServices(lieu, undefined, cat);
  return {
    type: 'plan', id: 'lieu/plan', traits: [], unites: UNITES_DU_PLAN_DE_CARTE, cadre: null, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [], symbole: LARGEUR_DU_SYMBOLE, decor: DECOR_DU_PLAN_VIDE, esquisse: null, surligne: null,
    points: (lieu.poi ?? []).map((p) => ({ type: 'point', id: p.id, nom: nomDuPoi(p, services), x: p.pos.x / UNITES_DU_PLAN_DE_CARTE, y: p.pos.y / UNITES_DU_PLAN_DE_CARTE, ton: p.id === poi ? 'alerte' : 'neutre', elements: [] })),
  };
};

/** Les zones propres à la carte du monde ouverte de la session `s` : son nom, puis, le plan d'un lieu ouvert
 *  (`planDuLieuOuvert`), ses outils (`OUTILS_DU_PLAN_DU_LIEU`) et ce plan (`planDuLieu`), sinon ceux de la carte
 *  (`OUTILS_DE_LA_CARTE`, `outilDuBouton`) et son plan (`planDeLEdition`, `planDeLaCarte`), avec l'esquisse en cours
 *  (`esquisseDeLaSession`) et le surlignage de l'élément du décor sélectionné (`surligneDeLaSession`), l'outil actif pressé ; les options de l'outil (`options`) ; le plan, aux unités du pointeur
 *  (`UNITES_DU_PLAN_DE_CARTE`) ; le calque de référence de la carte, hors du plan d'un lieu (`zoneDuCalque`). */
export function zonesDeLaCarte(s: SessionDEdition): Partial<ZonesDeLEditeur> {
  const carte = projetEdite(s).worldMap!;
  const plan = planDuLieuOuvert(s);
  const outils = (plan ? OUTILS_DU_PLAN_DU_LIEU : OUTILS_DE_LA_CARTE).map((mode) => boutonDEdition(`outil/${LIBELLES_DES_OUTILS_DE_LA_CARTE[mode]}`, t(`ecran.editeur.outil.${LIBELLES_DES_OUTILS_DE_LA_CARTE[mode]}` as MsgKey), { geste: 'outil', outil: outilDuBouton(s, mode) }, s.outil.mode === mode));
  return {
    'editeur.titre': [ligne('carte', carte.label || carte.id)],
    'editeur.outils': [choix('outils', t('ecran.editeur.outils'), outils)],
    'editeur.options': options(s),
    'editeur.carte': [plan ? planDuLieu(plan, s.catalogue) : { ...planDeLaCarte('carte/plan', planDeLEdition(s)), unites: UNITES_DU_PLAN_DE_CARTE, esquisse: esquisseDeLaSession(s), surligne: surligneDeLaSession(s) }],
    'editeur.calque': zoneDuCalque(s),
  };
}
