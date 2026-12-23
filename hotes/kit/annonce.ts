/** Une annonce hors de la partie : ce que la page dit au joueur et ce qu'il y répond, dans un cadre devant le paysage du
 *  soir. MyEdO/game#6757, MyEdO/game#7160 */
import { PAYSAGE_DU_SOIR } from './decision';
import { CADRES, cadreA, ecran } from './ecran';
import type { DessinsDeLHote } from './elements';
import { esc, plaque } from './kit';
import { glose } from './textes';

/** L'annonce en table. */
export const ANNONCE = { cadres: [{ role: 'issue', ruban: '', zones: ['texte', 'reponses'] }], socle: [], classe: 'lieu' } as const;

/** Ce que l'annonce montre : son `titre` au ruban, son `texte`, une alerte ou l'état d'un calcul (`role`), et ses
 *  `reponses`, chacune aux attributs que la page écoute, la première armée. */
export interface VueDeLAnnonce { titre: string; texte: string; role?: 'alert' | 'status'; reponses: readonly { nom: string; attrs: string }[] }

export function annonce({ titre, texte, role, reponses }: VueDeLAnnonce, d: DessinsDeLHote): string {
  return ecran({
    nom: titre, classe: ANNONCE.classe, decor: d.paysage(PAYSAGE_DU_SOIR),
    cadres: cadreA(CADRES[ANNONCE.cadres[0].role], `${glose({ texte: esc(texte), variante: role === 'alert' ? 'avertissement' : 'courante' })}${
      reponses.length ? `<div class="gestes">${reponses.map((r, k) => plaque(esc(r.nom), r.attrs, { armee: k === 0 })).join('')}</div>` : ''}`,
    { ruban: esc(titre), classe: 'annonce-de-la-page', ...(role ? { attrs: `role="${role}"` } : {}) }),
  });
}
