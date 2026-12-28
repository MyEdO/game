/**
 * LE MENU DE LA PARTIE EN SCÈNE (MyEdO/game#7875) : la scène arrêtée derrière lui ; à gauche ce que le joueur peut faire, à droite ses
 * sauvegardes, à l'image de leur lieu, et ce qu'il fait de celle qu'il choisit. Chaînes HTML que dessinent `piecesDeScene.css` et
 * `pauseDeScene.css`.
 */
import type { SauvegardeEnScene } from '../../src/hote/sauvegardes';
import type { DessinsDeLHote } from './elements';
import { enLettres } from './enLettres';
import {
  appelDeScene, bourseDeScene, demandeDeScene, entreeDeScene, outilsDeScene, pageDeScene, panneauDeScene, sauvegardeDeScene,
  type GesteDeScene,
} from './piecesDeScene';
import { esc } from './kit';

export interface VueDuMenuDeScene {
  /** Où et quand la partie s'est arrêtée. */
  sous: string;
  bourse: Parameters<typeof bourseDeScene>[0] | null;
  /** Le geste qui reprend, et de quand date la sauvegarde que la partie tient. */
  reprendre: GesteDeScene & { precision?: string };
  entrees: readonly (GesteDeScene & { precision?: string | null })[];
  /** `null` : la partie ne se garde pas d'ici ; `images` : l'image de chaque lieu, par emplacement. */
  sauvegardes: { toutes: readonly SauvegardeEnScene[]; choisie: SauvegardeEnScene['slot'] | null; images: ReadonlyMap<SauvegardeEnScene['slot'], string> } | null;
  /** Ce qui se demande avant de perdre une sauvegarde ou la partie en cours. */
  demande: Parameters<typeof demandeDeScene>[0] | null;
  refus: string | null;
}

export const MENU_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

const MOTS = { titre: 'La partie attend', sauvegardes: 'Vos sauvegardes', aucune: 'Rien n’est gardé pour le moment.', automatique: 'gardée toute seule', effacer: 'Effacer', fichier: 'Enregistrer un fichier', ouvrir: 'Ouvrir un fichier', dIci: 'Reprendre d’ici' };

/** Ce qui se dit d'une sauvegarde sous son lieu. */
function faitsDe({ semaine, date, membres, quand, automatique }: SauvegardeEnScene): string[] {
  const temps = semaine === null ? date : `Semaine ${semaine}`;
  return [`${temps}, ${membres > 1 ? `${enLettres(membres)} membres` : 'un seul membre'}`, automatique ? `${quand}, ${MOTS.automatique}` : quand];
}

/** Le panneau des sauvegardes. */
function panneauDesSauvegardes({ toutes, choisie, images }: NonNullable<VueDuMenuDeScene['sauvegardes']>, demande: VueDuMenuDeScene['demande'], d: DessinsDeLHote): string {
  const tenue = toutes.find((x) => x.slot === choisie);
  const gestes = outilsDeScene([
    ...(tenue && !tenue.automatique ? [{ nom: MOTS.effacer, touche: 'Suppr', attrs: 'data-pause="effacer"' }] : []),
    ...(tenue ? [{ nom: MOTS.fichier, touche: 'E', attrs: 'data-pause="enregistrer"' }] : []), { nom: MOTS.ouvrir, touche: 'I', attrs: 'data-pause="ouvrir"' },
  ]) + (tenue ? appelDeScene({ nom: MOTS.dIci, touche: 'Entrée', attrs: 'data-pause="charger"' }) : '');
  return panneauDeScene({
    titre: MOTS.sauvegardes, cle: 'sauvegardes', pied: demande ? demandeDeScene(demande) : gestes,
    corps: toutes.map((x) => sauvegardeDeScene({ nom: x.lieu, faits: faitsDe(x), image: images.get(x.slot) ?? null, attrs: `data-geste="sauvegarde/${x.slot}" data-sauvegarde="${x.slot}"`, tenue: x === tenue })).join('') || `<p>${MOTS.aucune}</p>`,
  }, d);
}

export const menuDeScene = (v: VueDuMenuDeScene, d: DessinsDeLHote): string => pageDeScene({
  classe: 'gs-menu', titre: MOTS.titre, sous: `<p>${esc(v.sous)}</p>${v.bourse ? bourseDeScene(v.bourse, d) : ''}`, outils: [{ nom: v.reprendre.nom, touche: v.reprendre.touche, attrs: v.reprendre.attrs }], refus: v.refus,
  corps: `<nav class="gs-au-menu">${appelDeScene(v.reprendre)}${v.entrees.map(entreeDeScene).join('')}</nav>${v.sauvegardes ? panneauDesSauvegardes(v.sauvegardes, v.demande, d) : ''}`,
});
