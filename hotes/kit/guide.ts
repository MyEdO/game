/**
 * CE QUE DIT LE GUIDE (MyEdO/game#5215) : son portrait, son nom, sa phrase où les passages entre `**` ressortent, son rang dans la suite
 * qu'il conte, et les gestes qui la quittent. Seule au pied d'un écran, ou en bulle devant ce qu'elle montre, que cerne `projecteurDuGuide`.
 * Chaînes HTML que dessine `guide.css`.
 */
import { esc } from './kit';
import { outilsDeScene, type GesteDeScene } from './piecesDeScene';

/** `portrait` : du HTML. */
export interface ParoleDuGuide { nom: string; portrait: string; texte: string; rang?: { n: number; sur: number }; gestes?: readonly GesteDeScene[] }

export const paroleDuGuide = ({ nom, portrait, texte, rang, gestes = [] }: ParoleDuGuide): string =>
  `<section class="gs-parole" role="status" aria-label="${esc(nom)}"><span class="gs-rond">${portrait}</span><b>${esc(nom)}</b><p>${esc(texte).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>${
    rang || gestes.length ? `<footer>${rang ? `<span>${rang.n} sur ${rang.sur}</span>` : ''}${outilsDeScene(gestes)}</footer>` : ''}</section>`;

/** Sans `parole`, le guide se tait et ne laisse que ses `gestes`. */
export type VueDuGuide = { parole: ParoleDuGuide } | { gestes: readonly GesteDeScene[] };
/** Le guide devant la page : ce que montre sa bulle reste clair, le reste s'assombrit. Son hôte la place (`placerLaBulle`). */
export const guideDevantLaPage = (v: VueDuGuide): string => ('gestes' in v ? outilsDeScene(v.gestes) : `<i class="gs-projecteur"></i>${paroleDuGuide(v.parole)}<i class="gs-pointe"></i>`);
