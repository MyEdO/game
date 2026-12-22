/** Les zones du gabarit d'édition pour le placement dans une rencontre. MyEdO/game#6787 */
import type { ZonesDeLEditeur } from '../../src/hote/editeur';
import { bouton, choix, ligne } from '../../src/hote/elements';
import type { RencontreDAtelier } from './vueDAtelier';

interface Placement extends RencontreDAtelier {
  message: string;
  aPoser: readonly { nom: string; rang: number; choisi: boolean }[];
  refus?: string;
  ennemisALaMain: boolean;
  combats: number;
}

/** Le rang du personnage dans le document reste son argument, même si d'autres rencontres le précèdent. */
export function placementDeRencontre(v: Placement): Partial<ZonesDeLEditeur> {
  const pnj = v.aPoser.map(({ nom, rang, choisi }) => ({
    ...bouton(`aPoser-${rang}`, nom, { type: 'aPoser', args: [rang] }, choisi), focus: choisi,
  }));
  const aPoser = choix('pnj', 'PNJ à poser', pnj);
  if (!pnj.length) aPoser.refus = 'Aucun personnage dans cette rencontre : écrivez son nom au champ Rencontre d’un personnage (Modifier, Identité).';
  return {
    'editeur.titre': [ligne('rencontre', v.nom), ligne('plateau', v.plateau)],
    'editeur.fichier': [
      ...v.enroles ? [] : [
        bouton('choisirUnPlateau', 'Choisir un plateau', { type: 'choisirUnPlateau', args: [] }),
        bouton('areneVide', 'Arène vide', { type: 'areneVide', args: [] }),
      ],
      { ...bouton('ennemisALaMain', 'Jouer aussi les ennemis à la main', { type: 'ennemisALaMain', args: [] }, v.ennemisALaMain), focus: v.ennemisALaMain },
      { ...bouton('jouer', 'Jouer', { type: 'jouer', args: [] }, false, v.refus), focus: !v.refus },
      bouton('mesurer', `Mesurer sur ${v.combats} combats`, { type: 'mesurer', args: [] }, false, v.refus),
    ],
    'editeur.outils': [aPoser],
    'editeur.pointee': [
      ...v.message ? [ligne('message', v.message)] : [],
      ...v.refus ? [ligne('refus-de-lancer', v.refus, 'alerte')] : [],
      ...v.bilan ? [ligne('bilan', v.bilan)] : [],
    ],
  };
}
