/**
 * LE CHAPITRE EN SCÈNE (MyEdO/game#7801) : le soir sur la route, la campagne et son tome en tête. À l'ouverture, le chapitre et son récit ; à la
 * clôture, ce que la compagnie y a fait, vu et perdu. Chaînes HTML que dessinent `routeDeScene.css` et `piecesDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { DessinsDeLHote } from './elements';
import { gesteDe } from './elementsDeScene';
import { de, ligneDe, texteDe, textesDe } from './epreuve';
import { paragraphes } from './jetDeScene';
import { esc } from './kit';
import { PAYSAGE_DU_SOIR } from './paysage';
import { appelDeScene, gravureDeScene, outilsDeScene, panneauDeScene, pucesDeScene } from './piecesDeScene';
import { aDeux, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';

export interface VueDuChapitre { zones: Partial<Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.corps' | 'fenetre.gestes' | 'chapitre.campagne'>>; refus: string | null }

/** Le gabarit du chapitre. */
export const CHAPITRE_DE_SCENE = { cadres: [], socle: [], classe: 'gs-au-chapitre' } as const;

/** Le chapitre que portent les lignes `chapitre/…` de la fenêtre ; vide sur une autre. */
export function chapitreDeScene({ zones: z, refus }: VueDuChapitre, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], dit = (id: string): string => texteDe(corps, `chapitre/${id}`), titre = dit('titre');
  if (!titre) return '';
  const famille = (id: string) => de(corps, 'ligne').filter((l) => l.id.startsWith(`chapitre/${id}/`)).map((l) => ({ nom: l.texte, mal: id === 'tombe' }));
  const gestes = de(z['fenetre.gestes'] ?? [], 'bouton'), suite = gestes.find((b) => b.id.startsWith('fenetreValider')) ?? gestes[0];
  const pied = suite ? outilsDeScene(gestes.filter((b) => b !== suite).map((b) => gesteDe(b))) + appelDeScene({ ...gesteDe(suite), touche: 'Entrée' }) : '';
  const fond = gravureDeScene(PAYSAGE_DU_SOIR, d), px = ligneDe(corps, 'chapitre/px'), fenetre = z['fenetre.titre']?.[0]?.texte ?? '';
  if (!px) {
    return pleinEcranDeScene({ classe: 'gs-au-chapitre', fond, titre: dit('surtitre') || fenetre, pied: `<div class="gs-devant gs-chrome gs-fenetre">${panneauDeScene({
      titre, sousTitre: [dit('numero'), dit('sousTitre')].filter(Boolean).join(' · ') || null, corps: refusDeScene(refus) + paragraphes([dit('recit')]), pied,
    }, d)}</div>` });
  }
  const [campagne] = z['chapitre.campagne'] ?? [], rubrique = (cle: string, membre: string, vide: string) => `<h3>${esc(dit(cle))}</h3>${pucesDeScene(famille(membre)) || `<p>${esc(dit(vide))}</p>`}`;
  return pleinEcranDeScene({
    classe: 'gs-au-chapitre', fond, titre: campagne?.nom ?? fenetre, sous: campagne?.elements.length ? `<p>${esc(textesDe(campagne.elements))}</p>` : '',
    pied: aDeux(panneauDeScene({ titre, sousTitre: dit('sousTitre') || null, cle: 'chronique', corps: refusDeScene(refus) + rubrique('chronique', 'objectif', 'sansObjectif'), pied }, d),
      panneauDeScene({ titre: px.texte, cle: 'bilan', corps: rubrique('lieux', 'lieu', 'sansLieu') + rubrique('tombes', 'tombe', 'sansPerte') }, d)),
  });
}
