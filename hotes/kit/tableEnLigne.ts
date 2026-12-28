/** LA TABLE EN LIGNE (MyEdO/game#5325) : son nom ou sa semaine et ce qu'elle attend, son code, chaque joueur devant sa bande,
 *  et ses gestes. Zones de `src/hote/table.ts` ; feuille `fondation.css`. */
import type { Entite, Ton } from '../../src/hote/elements';
import type { ZonesDeLaTable } from '../../src/hote/table';
import { CADRES, ecran, place } from './ecran';
import { gesteDuBouton, type DessinsDeLHote, type GesteDePage } from './elements';
import { ecu } from './ecu';
import { figureEnScene, figuresDe, siLong, teteDeBande, texteDeLaLigne, type PoseDeFigure } from './figuresEnScene';
import type { Gabarit } from './gabarits';
import { esc, plaque } from './kit';

export const TABLE = {
  cadres: [
    { role: 'titre-de-la-bande', ruban: '', zones: ['table.titre'] },
    { role: 'code-de-la-table', ruban: '', zones: ['table.code'] },
    { role: 'joueurs', ruban: '', zones: ['table.joueurs'] },
    { role: 'gestes-de-la-table', ruban: '', zones: ['table.gestes'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Où se tiennent les figures d'un siège, son chef devant. */
const POSES: readonly PoseDeFigure[] = [{ x: 150, pied: 186, hauteur: 350, rang: 3 }, { x: 66, pied: 218, hauteur: 262, loin: true, rang: 1 }, { x: 236, pied: 218, hauteur: 262, loin: true, rang: 2 }];

const etatDuSiege = (ton: Ton | undefined): string => (ton === 'reussite' ? 'pret' : ton === 'alerte' ? 'absent' : 'pense');

/** Le siège `e` sur l'axe `x`, sa bande tournée vers le centre de la table. */
function siege(e: Entite, x: number, d: DessinsDeLHote): string {
  const figures = figuresDe(e);
  const etat = e.elements.find((l) => l.type === 'ligne' && l.id === 'etat');
  const vous = e.elements.some((p) => p.type === 'puce' && p.id === 'vous');
  if (!e.blason) return `<li class="siege libre" style="left:${x}px"><div class="neuf">${esc(e.nom)}</div><div class="pied"><i>${texteDeLaLigne(e, 'faction')}</i></div></li>`;
  return `<li class="siege ${etatDuSiege(etat?.type === 'ligne' ? etat.ton : undefined)}" style="left:${x}px"${vous ? ' aria-current="true"' : ''}><div class="fanion">${ecu(e.blason, d)}</div>${figures.slice(0, POSES.length).map((id, i) => figureEnScene(id, { ...POSES[i], versLaGauche: x > 640 }, d)).join('')}<div class="pied"><b class="${siLong(e.nom, 18)}">${esc(e.nom)}</b><i class="${siLong(texteDeLaLigne(e, 'faction'), 32)}">${texteDeLaLigne(e, 'faction')}</i><span class="etat">${texteDeLaLigne(e, 'etat')}</span></div></li>`;
}

/** L'écran de la table ; `retour` : le geste local qui la quitte. */
export function tableEnLigne(z: Partial<ZonesDeLaTable>, d: DessinsDeLHote, { decor, retour }: { decor?: string; retour?: GesteDePage } = {}): string {
  const titre = z['table.titre']?.[0];
  if (!titre) return '';
  const joueurs = z['table.joueurs'] ?? [], code = z['table.code']?.[0]?.texte;
  const pas = Math.min(308, 1232 / Math.max(1, joueurs.length));
  const cadres = [
    teteDeBande(titre, texteDeLaLigne(titre, 'attend'), d, retour),
    code ? `<div class="comptes code" ${place(CADRES['code-de-la-table'])}>Code de la table<span role="img" aria-label="${esc(code)}">${[...code].map((c) => `<u>${esc(c)}</u>`).join('')}</span></div>` : '',
    `<ul class="joueurs" ${place(CADRES.joueurs)}>${joueurs.map((e, i) => siege(e, Math.round(640 + (i - (joueurs.length - 1) / 2) * pas), d)).join('')}</ul>`,
    `<div class="gestes-de-la-table" ${place(CADRES['gestes-de-la-table'])}>${(z['table.gestes'] ?? []).map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { armee: b.focus, fermee: b.refus !== null, titre: esc(b.refus ?? '') })).join('')}</div>`,
  ].join('');
  return `<div class="table-en-ligne en-scene">${ecran({ nom: titre.nom, classe: 'entier', decor, cadres })}</div>`;
}
