/**
 * L'ÉDITEUR DE CARTE À L'ÉCRAN D'UN HÔTE (#3508) : ses zones et leurs éléments (`elements.ts`), lus de la session
 * d'édition du noyau (`SessionDEdition`). Les outils, les options de l'outil actif (pinceau, terrains, hauteurs, sorte
 * et structure d'une arête, étage rejoint et plan d'une volée, engin d'un emplacement de siège, type et cap d'un navire), les couches
 * de la vue de la scène, ponts de ses navires compris, l'historique, la presse,
 * l'enregistrement au dépôt, la case pointée et la sélection, la logique de la scène, l'inspecteur de l'entité, de l'entrée, de la zone, du dialogue ou de l'arête sélectionnée et le
 * calque de référence du plan ouvert ; chaque geste porte le geste d'édition qu'il joue (`{ edition }`), prêt à envoyer. Ce que le
 * pointeur trace sur la carte en cours de geste, le tracé de la volée, l'arête sélectionnée, les zones de la couche et la poignée de la
 * sélection, vont à la surcouche (`surcoucheDeLEdition`),
 * que l'hôte pose sur le monde, et le calque du plan ouvert, à l'affichage du calque (`calqueAffiche`), avec la planche
 * qu'il garde (`cheminDeLaPlanche`) et ce qu'il garde des calques (`memoireDesCalques`).
 */
import { projetEdite, sceneEditee, avertissementsDeLaSession, PLAN_DEFECT_FAMILIES, versLaFautive, procedureDeLaVoie } from '../../noyau/index';
import type { Scene, SessionDEdition, SorteDeDocument } from '../../noyau/index';
import { t } from '../../i18n';
import { ligne } from '../elements';
import type { Bouton, Ligne } from '../elements';
import type { ZonesDeLEditeur, RepereDeLEdition } from './zones';
import { zonesDeLaScene, refusDEnregistrer } from './projet';
import { zonesDeLaCarte } from './carte';
import { boutonDEdition, dupliquer } from './champs';
import { logique } from './logique';
import { inspecteurDeLaSession } from './scene';
import { nomALEcran } from './selection';
import { casesDuRect } from './zonesDeScene';

/** Les zones propres au document ouvert, par document : la scène (`zonesDeLaScene`), la carte du monde
 *  (`zonesDeLaCarte`) ; le narratif et le projet, aucune. */
const ZONES_DES_DOCUMENTS: { readonly [K in SorteDeDocument]: (s: SessionDEdition) => Partial<ZonesDeLEditeur> } = {
  scene: zonesDeLaScene,
  carte: zonesDeLaCarte,
  narratif: () => ({}),
  projet: () => ({}),
};

/** Chaque zone de l'éditeur, vide : celles qu'un document ne montre pas le restent. */
const ZONES_VIDES: ZonesDeLEditeur = {
  'editeur.titre': [], 'editeur.scenes': [], 'editeur.outils': [], 'editeur.options': [], 'editeur.couches': [], 'editeur.historique': [], 'editeur.presse': [],
  'editeur.fichier': [], 'editeur.pointee': [], 'editeur.logique': [], 'editeur.inspecteur': [], 'editeur.validation': [], 'editeur.calque': [], 'editeur.carte': [],
};

const historique = (s: SessionDEdition): Bouton[] => [
  boutonDEdition('annuler', t('ecran.editeur.annuler'), { geste: 'annuler' }, false, s.historique.passe.length ? null : t('ecran.editeur.rien.annuler')),
  boutonDEdition('retablir', t('ecran.editeur.retablir'), { geste: 'retablir' }, false, s.historique.futur.length ? null : t('ecran.editeur.rien.retablir')),
];

/** Les repères du plan de travail, à la mesure du document ouvert. MyEdO/game#6789 */
export function reperesDuPlan(s: SessionDEdition) {
  if (s.document === 'scene') {
    const { northDeg, dimensions: { w, h }, entities } = sceneEditee(s);
    return { nord: northDeg ?? 0, taille: `${w} × ${h} cases · ${entities.length} entité${entities.length > 1 ? 's' : ''}` };
  }
  const carte = s.document === 'carte' && projetEdite(s).worldMap;
  if (!carte) return {};
  const { places, routes, label, id } = carte;
  return { titre: label || id, routes: routes.map((r) => ({ ...r, mer: procedureDeLaVoie(r.voie?.id) === 'mer' })), taille: `${places.length} lieu${places.length > 1 ? 'x' : ''} · ${routes.length} route${routes.length > 1 ? 's' : ''}` };
}

/** Les zones natives du placement ; le projet y ajoute le titre, la sortie et l'inspecteur du pion choisi. */
export function zonesDuPlacement(s: SessionDEdition): ZonesDeLEditeur {
  return {
    ...ZONES_VIDES, 'editeur.historique': historique(s), 'editeur.presse': [dupliquer(s, t('ecran.editeur.placement.aucun'))],
    'editeur.pointee': [ligne('aide', t('ecran.editeur.placement.aide'))],
  };
}

/** Les zones de l'éditeur de la session `s` : l'historique, le menu Fichier, la logique, l'inspecteur et la validation,
 *  communs aux documents, puis celles du document ouvert (`ZONES_DES_DOCUMENTS`), les autres vides (`ZONES_VIDES`). */
export function zonesDeLEditeur(s: SessionDEdition): ZonesDeLEditeur {
  const document = ZONES_DES_DOCUMENTS[s.document](s);
  const projet = projetEdite(s);
  const nom = projet.label || projet.id;
  return {
    ...ZONES_VIDES,
    'editeur.historique': historique(s),
    'editeur.fichier': [
      boutonDEdition('enregistrer', t('ecran.editeur.enregistrer'), { geste: 'enregistrer' }, false, refusDEnregistrer(s)),
      boutonDEdition('tester', t('ecran.editeur.tester'), { geste: 'tester' }, false, s.tester ? null : t('ecran.editeur.tester.indisponible')),
      ...DOCUMENTS_DU_MENU.map((document) => boutonDEdition(`document/${document}`, t(`ecran.editeur.document.${document}`), { geste: 'document', document }, s.document === document)),
    ],
    'editeur.logique': logique(s),
    'editeur.inspecteur': inspecteurDeLaSession(s),
    'editeur.validation': validation(s),
    ...document,
    'editeur.titre': document['editeur.titre']?.map((l) => ({ ...l, detail: nom || null })) ?? [ligne('projet', nom)],
  };
}

/** Les documents que le menu Fichier ouvre (`{ geste: 'document' }`). #3606 */
const DOCUMENTS_DU_MENU = ['scene', 'carte', 'narratif', 'projet'] as const;

/** Les avertissements que la validation montre d'emblée ; au-delà, leur nombre. */
const AVERTISSEMENTS_MONTRES = 20;

/** La validation de la scène éditée de la session `s`, la carte du monde et le narratif compris
 *  (`avertissementsDeLaSession`) : sans défaut, ce qu'elle a contrôlé ; sinon leur décompte, puis chaque avertissement,
 *  son niveau et son message, et, s'il désigne un fautif (`versLaFautive`), le bouton qui y mène ; au-delà des
 *  premiers, le nombre des autres. */
function validation(s: SessionDEdition): (Ligne | Bouton)[] {
  const ws = avertissementsDeLaSession(s);
  if (!ws.length) return [ligne('validation', t('ecran.editeur.validation.aucun', { controle: [t('ecran.editeur.validation.logique'), t('ecran.editeur.validation.architecture'), ...PLAN_DEFECT_FAMILIES.map((f) => f.title)].join(' ; ') }))];
  const erreurs = ws.filter((w) => w.level === 'error').length;
  return [
    ligne('validation', t('ecran.editeur.validation', { erreurs, avertissements: ws.length - erreurs })),
    ...ws.slice(0, AVERTISSEMENTS_MONTRES).flatMap((w, rang) => [
      ligne(`validation/${rang}`, t(`ecran.editeur.validation.${w.level}`, { message: w.message })),
      ...(versLaFautive(s, w) ? [boutonDEdition(`validation/${rang}/aller`, t('ecran.editeur.validation.aller'), { geste: 'avertissement', rang })] : []),
    ]),
    ...(ws.length > AVERTISSEMENTS_MONTRES ? [ligne('validation/reste', t('ecran.editeur.validation.reste', { n: ws.length - AVERTISSEMENTS_MONTRES }))] : []),
  ];
}

/** Les repères de la couche éditée de la session `s` : ses entités, puis ses entrées. */
export function reperes(s: SessionDEdition): RepereDeLEdition[] {
  const scene = sceneEditee(s);
  const choisi = (type: 'entity' | 'entry', id: string) => s.sel?.type === type && s.sel.id === id;
  return [
    ...scene.entities.filter((e) => (e.z ?? 0) === s.z)
      .map((e) => ({ sorte: e.kind, id: e.id, x: e.pos.x, y: e.pos.y, z: s.z, nom: nomALEcran(s, e), choisi: choisi('entity', e.id) })),
    ...Object.entries(scene.entryPoints ?? {}).filter(([, p]) => (p.z ?? 0) === s.z)
      .map(([id, p]) => ({ sorte: 'entree' as const, id, x: p.x, y: p.y, z: s.z, nom: id, choisi: choisi('entry', id) })),
  ];
}

/** Les cases du bord du rectangle de la zone jouable de `scene` ; aucune sans elle (toute la carte se joue). #4392 */
export function contourDeLaZoneJouable(scene: Scene): { x: number; y: number }[] {
  const r = scene.zoneJouable;
  return r ? casesDuRect(r).filter((c) => c.x === r.x || c.y === r.y || c.x === r.x + r.w - 1 || c.y === r.y + r.h - 1) : [];
}
