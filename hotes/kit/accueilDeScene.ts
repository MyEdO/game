/**
 * LES ÉCRANS HORS DE LA PARTIE EN SCÈNE (MyEdO/game#7875) : la gravure de leur décor derrière eux ; l'écran titre, son nom doré et la colonne
 * de ses entrées, et l'annonce, qui dit une attente ou demande avant d'ouvrir. Chaînes HTML que dessinent `piecesDeScene.css` et
 * `accueilDeScene.css`.
 */
import type { ZonesDeLAccueil, ZonesDeLEcranTitre } from '../../src/hote/accueil';
import type { Bouton, Entite, Paysage } from '../../src/hote/elements';
import { elementDe, type DessinsDeLHote, type GesteDePage } from './elements';
import { esc } from './kit';
import {
  appelDeScene, barreDeScene, entreeDeScene, gesteDuBoutonDeScene, gravureDeScene, outilsDeScene, pageDeScene, panneauDeScene, peinture, type GesteDeScene,
} from './piecesDeScene';

/** Un écran sans partie à en montrer la scène. */
export const HORS_DE_LA_PARTIE = { cadres: [], socle: [] } as const;

/** Le paysage du soir, derrière un écran qui n'en nomme aucun. */
const SOIR: Paysage['paysage'] = ['accueil-couchant'];

/** Une page en scène devant le décor `fond` (HTML), que l'hôte pose sans la scène d'une partie. */
export interface VueDUnePageHorsScene { page: string; fond: string }
export const pageHorsScene = ({ page, fond }: VueDUnePageHorsScene): string => `<div class="grande-scene gs-hors-partie">${fond}${page}</div>`;
/** Le `corps` d'un écran hors de la partie, devant la gravure des couches `decor`. */
export const horsDeLaPartie = (corps: string, d: DessinsDeLHote, decor: readonly string[] = SOIR): string => pageHorsScene({ page: corps, fond: gravureDeScene(decor, d) });

/** Les zones du titre et de ses entrées, celles que la page y ajoute (`raccourcis`), et ce qui vient d’être refusé. */
export interface VueDeLAccueil {
  zones: ZonesDeLEcranTitre & ZonesDeLAccueil;
  raccourcis?: readonly GesteDePage[];
  refus: string | null;
}

const texte = (e: Entite, id: string): string => elementDe(e.elements, 'ligne', id)?.texte ?? '';
/** L'instant de jeu `i` (`instantDeJeu`) : son lieu, sa date, son heure. */
const instant = (i: Entite): string => [i.nom, texte(i, 'date'), texte(i, 'heure')].filter(Boolean).join(' · ');

/** Le jeu, son sur-titre dessus et sa campagne dessous ; ses entrées, la première au grand bouton, et ses outils au coin. */
export function accueilDeScene({ zones: z, raccourcis = [], refus }: VueDeLAccueil, d: DessinsDeLHote): string {
  const titre = z['accueil.titre'][0], gestes = z['accueil.gestes'];
  const signe = (icone?: string) => (icone ? `<i class="gs-signe">${peinture(icone, d)}</i>` : '');
  const entree = (b: Bouton) => ({ ...gesteDuBoutonDeScene(b), signe: signe(b.icone), precision: b.page && instant(b.page) });
  const [premiere, ...autres] = [
    ...[...z['accueil.reprise'], ...gestes.filter((b) => b.place !== 'outils')].map(entree),
    ...raccourcis.map((g) => ({ nom: g.libelle, signe: signe(g.icone), attrs: `data-geste="${esc(g.id)}"`, fermee: g.refus, precision: undefined })),
  ];
  return horsDeLaPartie(pageDeScene({
    classe: 'gs-accueil', titre: titre.nom, insigne: `<small>${esc(texte(titre, 'sur'))}</small>`, sous: `<p>${esc(texte(titre, 'campagne'))}</p>`, refus,
    corps: `<nav class="gs-au-menu"><i class="gs-lisere"></i>${appelDeScene({ ...premiere, touche: 'Entrée' })}${autres.map((g) => entreeDeScene(g)).join('')}</nav>${
      barreDeScene(gestes.filter((b) => b.place === 'outils').map((b) => ({ ...gesteDuBoutonDeScene(b), touche: '', icone: b.icone })), d)}`,
  }), d, titre.elements.find((e): e is Paysage => e.type === 'paysage')?.paysage);
}

/** Ce que l'annonce montre : son `titre`, son `texte`, une alerte ou une attente (`role`), et ses `reponses`, la première au grand bouton. */
export interface VueDeLAnnonce { titre: string; texte: string; role?: 'alert' | 'status'; reponses: readonly GesteDeScene[]; decor?: readonly string[] }

export const annonceDeScene = ({ titre, texte: dit, role, reponses: [premiere, ...autres], decor }: VueDeLAnnonce, d: DessinsDeLHote): string => horsDeLaPartie(
  `<div class="gs-chrome gs-annonce"${role ? ` role="${role}"` : ''}>${panneauDeScene({
    titre, corps: `<p>${esc(dit)}</p>`,
    pied: premiere ? outilsDeScene(autres) + appelDeScene(premiere) : role === 'status' ? '<i class="gs-attente"></i>' : '',
  }, d)}</div>`, d, decor);
