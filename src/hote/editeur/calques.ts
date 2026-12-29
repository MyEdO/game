import {
  calqueOuvert,
  emplacementOuvert,
  calquesAStocker,
  coinsDuCalque,
  planDuCalque,
  CADRE,
  idDeLaSceneEditee,
  projetEdite,
  sceneEditee,
} from '../../noyau/index';
import type { CalqueDeReference, CalquesStockes, EmplacementDuCalque, EmplacementSur, SorteDeRepere, GesteDEdition, SessionDEdition } from '../../noyau/index';
import { t } from '../../i18n';
import type { MsgKey } from '../../i18n';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Ligne } from '../elements';
import type { CalqueAffiche } from './zones';
import { arrondi } from './arete';
import { boutonDEdition } from './champs';

/** Le pas de la réglette d'opacité du calque. */
const PAS_D_OPACITE = 0.1;

/** Ce que l'éditeur montre du calque d'un plan de sorte `K` : la tête de sa zone ; l'invite sans calque ; l'étape du
 *  calage à cliquer ; l'échelle de son calage ; le segment du chemin de sa planche, sous le projet ; et le calque tel
 *  que l'hôte le pose (`CalqueAffiche`), sa planche `image`. */
interface AffichageDuCalque<K extends SorteDeRepere> {
  tete(e: EmplacementSur<K>): string;
  aucun: MsgKey;
  etapes: { readonly [E in 'image1' | 'tile1' | 'image2' | 'tile2']: MsgKey };
  echelle(c: CalqueDeReference): string;
  segment(e: EmplacementSur<K>): string;
  affiche(s: SessionDEdition, e: EmplacementSur<K>, c: CalqueDeReference, image: string): CalqueAffiche;
}

/** Ce que l'éditeur montre du calque, par sorte de plan. La scène : sa couche, l'échelle en pixels par case, ses coins
 *  en cases continues sur son plan en mètres. La carte du monde : la part de sa largeur que couvre l'image, ses coins en
 *  fractions de son cadre (`CADRE`). */
const AFFICHAGES_DU_CALQUE: { readonly [K in SorteDeRepere]: AffichageDuCalque<K> } = {
  scene: {
    tete: ({ z }) => t('ecran.editeur.calque', { z }),
    aucun: 'ecran.editeur.calque.aucun',
    etapes: { image1: 'ecran.editeur.calque.calage.image1', tile1: 'ecran.editeur.calque.calage.tile1', image2: 'ecran.editeur.calque.calage.image2', tile2: 'ecran.editeur.calque.calage.tile2' },
    echelle: (c) => t('ecran.editeur.calque.echelle', { px: arrondi(1 / c.calage.scale) }),
    segment: ({ sceneId, z }) => `${sceneId}/${z}`,
    affiche: (s, { z }, c, image) => ({ sur: 'scene', image, coins: coinsDuCalque(c), plan: planDuCalque(sceneEditee(s), z), opacite: c.opacite, dessus: c.dessus }),
  },
  carte: {
    tete: () => t('ecran.editeur.calque.carte'),
    aucun: 'ecran.editeur.calque.carte.aucun',
    etapes: { image1: 'ecran.editeur.calque.carte.image1', tile1: 'ecran.editeur.calque.carte.tile1', image2: 'ecran.editeur.calque.carte.image2', tile2: 'ecran.editeur.calque.carte.tile2' },
    echelle: (c) => t('ecran.editeur.calque.carte.echelle', { pourcent: arrondi((100 * c.largeur * c.calage.scale) / CADRE.w) }),
    segment: () => 'carte',
    affiche: (_s, _e, c, image) => ({ sur: 'carte', image, coins: coinsDuCalque(c).map((p) => ({ x: p.x / CADRE.w, y: p.y / CADRE.h })), opacite: c.opacite, dessus: c.dessus }),
  },
};

/** Ce que l'éditeur montre du calque à l'emplacement `e` (`AFFICHAGES_DU_CALQUE`). */
const affichageDu = <K extends SorteDeRepere>(e: EmplacementSur<K>): AffichageDuCalque<K> => AFFICHAGES_DU_CALQUE[e.sur];

/** Le calque de référence du plan ouvert de la session `s` (`emplacementOuvert`), rien sans lui : sa tête ; la
 *  planche qui se charge, ou, sans calque, de quoi en charger une ; pendant le calage, l'étape à cliquer et l'abandon ;
 *  sinon, visible, au-dessus ou en dessous, l'opacité à la réglette, l'échelle de son calage, la rotation que le calage
 *  déduit, le calage (refusé au calque caché), remplacer la planche, retirer le calque. Des calques d'un autre format
 *  retirés à l'ouverture se disent en alerte. */
export function zoneDuCalque(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const e = emplacementOuvert(s);
  if (!e) return [];
  const affichage = affichageDu(e);
  const tete = [ligne('calque', affichage.tete(e)), ...(s.ecartes ? [ligne('calque/ecartes', t('ecran.editeur.calque.ecartes'), 'alerte')] : [])];
  if (s.chargement) return [...tete, ligne('calque/chargement', t('ecran.editeur.calque.chargement'))];
  const calque = calqueOuvert(s);
  const charger = boutonDEdition('calque/charger', t(calque ? 'ecran.editeur.calque.remplacer' : 'ecran.editeur.calque.charger'), { geste: 'planche' });
  if (!calque) return [...tete, ligne('calque/aucun', t(affichage.aucun)), charger];
  if (s.calage.step !== 'idle') {
    return [...tete, ligne('calque/calage', t(affichage.etapes[s.calage.step])), boutonDEdition('calque/calage/annuler', t('ecran.editeur.calque.calage.annuler'), { geste: 'caler', actif: false })];
  }
  const regler = (reglage: { opacite?: number; visible?: boolean; dessus?: boolean; rotation?: boolean }): GesteDEdition => ({ geste: 'calque', reglage });
  const pas = Math.round(PAS_D_OPACITE * 100);
  return [
    ...tete,
    boutonDEdition('calque/visible', t('ecran.editeur.calque.visible'), regler({ visible: !calque.visible }), calque.visible),
    choix('calque/position', t('ecran.editeur.calque.position'), [
      boutonDEdition('calque/dessus', t('ecran.editeur.calque.dessus'), regler({ dessus: true }), calque.dessus),
      boutonDEdition('calque/dessous', t('ecran.editeur.calque.dessous'), regler({ dessus: false }), !calque.dessus),
    ]),
    ligne('calque/opacite', t('ecran.editeur.calque.opacite', { pourcent: Math.round(calque.opacite * 100) })),
    boutonDEdition('calque/opacite/moins', t('ecran.editeur.calque.moins', { pas }), regler({ opacite: arrondi(Math.max(0, calque.opacite - PAS_D_OPACITE)) }), false, calque.opacite > 0 ? null : t('ecran.editeur.inspecteur.auPlancher')),
    boutonDEdition('calque/opacite/plus', t('ecran.editeur.calque.plus', { pas }), regler({ opacite: arrondi(Math.min(1, calque.opacite + PAS_D_OPACITE)) }), false, calque.opacite < 1 ? null : t('ecran.editeur.calque.auMaximum')),
    ligne('calque/echelle', affichage.echelle(calque)),
    boutonDEdition('calque/rotation', t('ecran.editeur.calque.rotation'), regler({ rotation: !calque.rotation }), calque.rotation),
    boutonDEdition('calque/caler', t('ecran.editeur.calque.caler'), { geste: 'caler', actif: true }, false, calque.visible ? null : t('ecran.editeur.calque.caler.cache')),
    charger,
    boutonDEdition('calque/retirer', t('ecran.editeur.calque.retirer'), { geste: 'retirerCalque' }),
  ];
}

/** Les calques que l'hôte garde, lus de leur texte `texte` ; `null`, que la session tient pour d'un autre format, s'il
 *  n'est pas du JSON. */
export function calquesGardes(texte: string): unknown {
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

/** La planche que l'hôte garde pour le calque à l'emplacement `e` du projet `projetId`. */
export const cheminDeLaPlanche = (projetId: string, e: EmplacementDuCalque): string => `calques/${projetId}/${affichageDu(e).segment(e)}`;

/** Le calque du plan ouvert de la session `s` à poser, `null` sans lui ou caché. */
export function calqueAffiche(s: SessionDEdition): CalqueAffiche | null {
  const e = emplacementOuvert(s);
  const c = calqueOuvert(s);
  return e && c?.visible ? affichageDu(e).affiche(s, e, c, cheminDeLaPlanche(projetEdite(s).id, e)) : null;
}

/** Ce que l'hôte garde des calques après le geste qui mène de `avant` (`null` : l'ouverture) à `apres` : `null` s'ils
 *  n'ont pas changé ; sinon leur forme stockée, les planches des calques retirés, à oublier, celle de la carte du monde
 *  comprise, et celles de la scène renommée, à déplacer sous son nouvel identifiant. À l'ouverture, ils ne changent que
 *  retirés d'un autre format. */
export function memoireDesCalques(avant: SessionDEdition | null, apres: SessionDEdition): { calques: CalquesStockes; oublier: string[]; deplacer: { de: string; vers: string }[] } | null {
  if (avant ? apres.calques === avant.calques : !apres.ecartes) return null;
  const ici = idDeLaSceneEditee(apres);
  const la = avant && idDeLaSceneEditee(avant);
  const projetId = projetEdite(apres).id;
  const [scenesAvant, scenesApres] = [avant?.calques.scenes ?? {}, apres.calques.scenes];
  const siens = avant && la !== ici && !scenesAvant[ici] ? scenesAvant[la!] : undefined;
  const renommee = siens && scenesApres[ici] === siens ? la : null;
  const couche = (sceneId: string, z: string): EmplacementDuCalque => ({ sur: 'scene', sceneId, z: Number(z) });
  const oublier = [
    ...Object.entries(scenesAvant).filter(([sceneId]) => sceneId !== renommee).flatMap(([sceneId, couches]) =>
      Object.keys(couches).filter((z) => !scenesApres[sceneId]?.[z]).map((z) => cheminDeLaPlanche(projetId, couche(sceneId, z)))),
    ...(avant?.calques.carte && !apres.calques.carte ? [cheminDeLaPlanche(projetId, { sur: 'carte' })] : []),
  ];
  const deplacer = renommee ? Object.keys(siens!).map((z) => ({ de: cheminDeLaPlanche(projetId, couche(renommee, z)), vers: cheminDeLaPlanche(projetId, couche(ici, z)) })) : [];
  return { calques: calquesAStocker(apres.calques), oublier, deplacer };
}

/** L'emplacement suit le renommage de sa scène pendant le choix de l'image. */
export const plancheEnAttente = (s: SessionDEdition) =>
  s.chargement && cheminDeLaPlanche(projetEdite(s).id, s.chargement);

/**
 * Le calque visible, la mémoire modifiée et la demande de fichier à l'entrée en chargement seulement. MyEdO/game#6789
 *
 * Le calque de référence (#830, #5630) est une planche posée sur le plan édité pour la décalquer, un par couche de
 * chaque scène et un pour la carte du monde : une aide d'auteur que l'hôte garde chez lui, jamais une donnée du projet.
 * `calque` porte celui du plan ouvert, `null` sans lui, caché ou sur le plan d'un lieu (`CalqueAffiche`, ci-dessus).
 * Le geste « Charger une planche… » rend `planche: { image }`, le chemin où l'hôte écrit l'image que l'auteur choisit
 * (`cheminDeLaPlanche`), celui du plan ouvert à la demande ; le chargement est en cours jusqu'à son issue, qui pose le
 * calque neuf sur ce plan, même quitté entre-temps : l'image entière dans son cadre, sans déformation, son coin
 * haut-gauche au coin de la case 0, 0 d'une scène ou au coin haut-gauche de la carte, à 60 %. Pendant le calage, l'appui
 * du plan ouvert cale le calque au point touché (`caler`, `src/noyau/edition/calque.ts` ; `advanceCalibration`,
 * `src/noyau/edition/calage.ts`), le glissé et le relâché n'ouvrent aucun geste : deux points de l'image, chacun suivi
 * de son nœud, le coin de case le plus proche du point touché sur une scène, le point touché sur la carte ; au second
 * nœud, la similitude qui les y envoie, à angle nul sans la rotation, isotrope dans le cadre de la carte (`CADRE`).
 * Changer de couche, de document ou ouvrir le plan d'un lieu l'abandonne. Chaque geste qui change les calques rend
 * `memoire: { calques, oublier, deplacer }` (`memoireDesCalques`) : tous les calques de la campagne dans la forme que
 * l'hôte garde (`{ version, scenes, carte }`), les chemins des planches des calques retirés, et ceux des planches de la
 * scène renommée, `{ de, vers }`, le chemin quitté et le chemin pris ; l'ouverture le rend aussi quand elle a retiré
 * des calques d'un autre format.
 */
export function suiteDesCalques(avant: SessionDEdition | null, apres: SessionDEdition) {
  const memoire = memoireDesCalques(avant, apres);
  const image = !avant?.chargement && plancheEnAttente(apres);
  return {
    calque: calqueAffiche(apres),
    ...(image ? { planche: { image } } : {}),
    ...(memoire ? { memoire } : {}),
  };
}
