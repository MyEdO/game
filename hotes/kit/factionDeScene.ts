/**
 * LA FACTION À CHOISIR EN SCÈNE (MyEdO/game#5215, MyEdO/game#7875) : ce qu'est la faction regardée, sa bande debout, le geste qui la fonde, puis
 * l'écu de chacune. Zones de `src/hote/fondation.ts` et de `src/hote/groupe.ts` ; feuille `accueilDeScene.css`.
 */
import type { Entite, Puce } from '../../src/hote/elements';
import type { ZonesDeLaFondation } from '../../src/hote/fondation';
import type { ZonesDeLaPartie } from '../../src/hote/groupe';
import { horsDeLaPartie } from './accueilDeScene';
import { ecu } from './ecu';
import { elementDe, gesteOuRefus, type DessinsDeLHote, type GesteDePage } from './elements';
import { esc } from './kit';
import { appelDeScene, gesteDuBoutonDeScene, modesDeScene, pageDeScene } from './piecesDeScene';

export interface VueDeLaFaction {
  zones: Pick<ZonesDeLaFondation, 'fondation.monde'> & Pick<ZonesDeLaPartie, 'groupe.factions' | 'groupe.coeur'>;
  decor: readonly string[];
  /** La faction regardée (l'id de son entité), sinon celle que la partie tient, sinon la première libre. */
  regardee?: string;
  retour: GesteDePage;
  refus: string | null;
}

/** Une figure : son axe et ses pieds en centièmes du cadre, sa hauteur en centièmes du sien ; `loin`, au second rang ; son plan, du plus lointain au plus proche. */
interface Pose { x: number; pied: number; hauteur: number; plan: number; loin?: true; versLaGauche?: true }
const debout = (x: number, pied: number, hauteur: number, plan: number): Pose => ({ x, pied, hauteur, plan, ...(x < 50 ? { versLaGauche: true } : {}) });
/** Où se tient chaque membre selon son plan (`Portrait.plan`) : debout, son chef au centre et les autres autour de lui ; au sol, les bêtes devant eux ; au fond, qui les dépasse. */
const POSES: Readonly<Record<'debout' | 'sol' | 'fond', readonly Pose[]>> = {
  debout: [
    debout(50, 0, 88, 8), debout(31, 5, 74, 7), debout(69, 5, 74, 6), { x: 14, pied: 9, hauteur: 66, plan: 5 }, { x: 86, pied: 9, hauteur: 66, plan: 4, versLaGauche: true },
    ...[40, 60, 22].map((x, i): Pose => ({ ...debout(x, 17, 61, 2 + i), loin: true })),
  ],
  sol: [78, 21, 61, 39].map((x) => debout(x, 3, 75, 9)),
  fond: [75, 25].map((x) => ({ ...debout(x, 21, 59, 1), loin: true })),
};
/** La bande de la faction `e` debout, chacun à la prochaine place de son plan. */
function bandeDebout(e: Entite, d: DessinsDeLHote): string {
  const prises = { debout: 0, sol: 0, fond: 0 };
  return e.elements.flatMap((x) => (x.type === 'portrait' ? [x] : [])).map(({ combattant, plan }) => {
    const rangee = plan ?? 'debout', pose = POSES[rangee][prises[rangee]++] as Pose | undefined;
    return pose ? `<span${pose.loin ? ' class="loin"' : ''} style="left:${pose.x}%;bottom:${pose.pied}%;height:${pose.hauteur}%;z-index:${pose.plan}">${d.figurine?.(combattant, !!pose.versLaGauche) ?? ''}</span>` : '';
  }).join('');
}

const puceDe = (e: Entite, id: string): Puce | undefined => elementDe(e.elements, 'puce', id);
const boutonDe = (e: Entite) => e.elements.find((x) => x.type === 'bouton');
const texteDe = (e: Entite, id: string): string => esc(elementDe(e.elements, 'ligne', id)?.texte ?? '');

export function factionDeScene({ zones: z, decor, regardee, retour, refus }: VueDeLaFaction, d: DessinsDeLHote): string {
  const factions = z['groupe.factions'];
  const libre = (e: Entite) => boutonDe(e)?.refus === null;
  const vue = factions.find((e) => e.id === regardee) ?? factions.find((e) => boutonDe(e)?.presse) ?? factions.find(libre) ?? factions[0];
  const depart = puceDe(vue, 'depart'), fonder = boutonDe(vue);
  const ennemis = vue.elements.filter((x): x is Puce => x.type === 'puce' && x.id.startsWith('ennemi/'));
  const fait = (nom: string, valeur: string) => `<div><dt>${esc(nom)}</dt><dd>${valeur}</dd></div>`;
  const faits = ['especes', 'effectif'].flatMap((id) => puceDe(vue, id) ?? []).map((p) => fait(p.libelle, esc(p.valeur ?? ''))).join('') + (ennemis.length ? fait(ennemis[0].libelle, ennemis.map((p) =>
    `<span role="img" aria-label="${esc(p.valeur ?? '')}" data-bulle="${esc(p.valeur ?? '')}">${ecu(factions.find((e) => e.id === p.id.replace('ennemi/', 'faction/'))?.blason ?? {}, d)}</span>`).join('')) : '');
  return horsDeLaPartie(pageDeScene({
    classe: 'gs-faction', titre: vue.nom, refus, outils: [{ nom: retour.libelle, touche: 'Échap', attrs: `data-geste="${esc(retour.id)}"`, fermee: retour.refus }],
    sous: `<p>${z['fondation.monde'].map((l) => esc(l.texte)).join(' · ')}</p>${z['groupe.coeur'].map((c) =>
      `<div class="gs-regles">${esc(c.libelle)}${modesDeScene(c.valeurs.map((b) => ({ nom: b.libelle, tenue: b.presse, attrs: gesteOuRefus(b) })))}</div>`).join('')}`,
    corps: `<section class="gs-presentation">${depart ? `<h3>${esc(depart.libelle)} : ${esc(depart.valeur ?? '')}</h3>` : ''}<p>${texteDe(vue, 'texte')}</p><dl class="gs-faits">${faits}</dl></section>
      <div class="gs-bande-debout" aria-hidden="true">${bandeDebout(vue, d)}</div>
      ${fonder ? appelDeScene({ ...gesteDuBoutonDeScene(fonder), touche: 'Entrée' }) : ''}
      <nav class="gs-rang-d-ecus">${factions.map((e) => {
        const prise = boutonDe(e)?.refus ?? null;
        return `<button type="button" aria-pressed="${e === vue}" ${prise === null ? `data-regarde="${esc(e.id)}"` : 'disabled'} aria-label="${esc([e.nom, prise].filter(Boolean).join(', '))}">${
          prise === null ? '' : `<em>${esc(prise)}</em>`}${ecu(e.blason ?? {}, d)}<span>${texteDe(e, 'court')}</span></button>`;
      }).join('')}</nav>`,
  }), d, decor);
}
