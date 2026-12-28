/**
 * L'ÉDITEUR DE CAMPAGNE (#4411) : son cadre commun aux deux documents, en zones de l'éditeur (`zonesDeLEditeur`,
 * `src/hote/editeur/vues.ts`) : le projet de La Diligence, le menu Fichier et ses documents, l'historique, sa validation et le
 * calque de référence.
 * Pas d'écran : `editeur-de-scene.ts` et `editeur-carte-du-monde.ts` le composent.
 */
import type { ZonesDeLEditeur } from '../../../../../../src/hote/editeur/zones.ts';
import { bouton, ligne } from './elements.ts';

/** Les zones du document `document` ouvert, titré `titre` : le titre et le projet en détail, le menu Fichier, le
 *  document ouvert pressé, l'historique, rien à rétablir, la validation sans défaut, le calque de référence sans planche ; les autres vides. */
export const CADRE = (document: 'scene' | 'carte', titre: string): ZonesDeLEditeur => ({
  'editeur.titre': [ligne(document, titre, 'neutre', 'L’Ennemi Intérieur — chapitre 1 : la route d’Altdorf')],
  'editeur.scenes': [], 'editeur.outils': [], 'editeur.options': [], 'editeur.couches': [],
  'editeur.historique': [
    bouton('annuler', 'Annuler', { edition: { geste: 'annuler' } }),
    bouton('retablir', 'Rétablir', { edition: { geste: 'retablir' } }, false, 'Rien à rétablir'),
  ],
  'editeur.presse': [],
  'editeur.fichier': [
    bouton('enregistrer', 'Enregistrer', { edition: { geste: 'enregistrer' } }),
    bouton('tester', 'Tester la scène', { edition: { geste: 'tester' } }),
    bouton('document/scene', 'Scène', { edition: { geste: 'document', document: 'scene' } }, document === 'scene'),
    bouton('document/carte', 'Carte du monde', { edition: { geste: 'document', document: 'carte' } }, document === 'carte'),
    bouton('document/narratif', 'Narratif', { edition: { geste: 'document', document: 'narratif' } }),
    bouton('document/projet', 'Réglages du projet', { edition: { geste: 'document', document: 'projet' } }),
  ],
  'editeur.pointee': [], 'editeur.logique': [], 'editeur.inspecteur': [],
  'editeur.validation': [ligne('validation', 'Aucun défaut détecté. Contrôlé : réfs de logique (déclencheurs, dialogues, rencontres, entités, carte du monde), architecture (corps, étages, façades, toitures).')],
  'editeur.calque': [
    ...document === 'scene'
      ? [ligne('calque', 'Calque de référence · couche 0'), ligne('calque/aucun', 'Décalquer une planche de livre (image locale) sur cette couche.')]
      : [ligne('calque', 'Calque de référence · carte du monde'), ligne('calque/aucun', 'Décalquer une carte (image locale) sur la carte du monde.')],
    bouton('calque/charger', 'Charger une planche…', { edition: { geste: 'planche' } }),
  ],
  'editeur.carte': [],
});
