/**
 * LA FACTION À CHOISIR EN SCÈNE (MyEdO/game#5215, MyEdO/game#7875) : ce qu'est la faction regardée, ce qu'elle change au jeu, qui la compose, sa bande debout, le geste qui la fonde, puis
 * l'écu de chacune. Zones de `src/hote/fondation.ts` et de `src/hote/groupe.ts` ; feuille `vitrineDeScene.css`.
 */
import type { Entite, Puce } from '../../src/hote/elements';
import type { ZonesDeLaFondation } from '../../src/hote/fondation';
import type { ZonesDeLaPartie } from '../../src/hote/groupe';
import { horsDeLaPartie } from './accueilDeScene';
import { ecu } from './ecu';
import { elementDe, gesteOuRefus, type DessinsDeLHote, type GesteDePage } from './elements';
import { choseDe, lectureDeScene } from './elementsDeScene';
import { esc } from './kit';
import { appelDeScene, chosesDeScene, chosesLuesDeScene, gesteDuBoutonDeScene, modesDeScene, pageDeScene, regardeeDeScene, rondDeScene } from './piecesDeScene';
import { debout, figuresDebout, vitrineDeScene, type Pose } from './vitrineDeScene';

export interface VueDeLaFaction {
  zones: Pick<ZonesDeLaFondation, 'fondation.monde'> & Pick<ZonesDeLaPartie, 'groupe.factions' | 'groupe.coeur'>;
  decor: readonly string[];
  /** La faction regardée (l'id de son entité), sinon celle que la partie tient, sinon la première libre. */
  regardee?: string;
  retour: GesteDePage;
  refus: string | null;
}

/** Où se tient chaque membre selon son plan (`Portrait.plan`) : debout, son chef au centre et les autres autour de lui ; au sol, les bêtes devant eux ; au fond, qui les dépasse. */
const POSES: Readonly<Record<'debout' | 'sol' | 'fond', readonly Pose[]>> = {
  debout: [
    debout(50, 0, 88, 8), debout(31, 5, 74, 7), debout(69, 5, 74, 6), { x: 14, pied: 9, hauteur: 66, plan: 5 }, { x: 86, pied: 9, hauteur: 66, plan: 4, versLaGauche: true },
    ...[40, 77, 23, 60, 50].map((x): Pose => ({ ...debout(x, 24, 62, 3), loin: true })),
  ],
  sol: [78, 21, 61, 39].map((x) => debout(x, 3, 75, 9)),
  fond: [82, 18].map((x) => ({ ...debout(x, 26, 59, 1), loin: true })),
};
/** Ce que le kit écrit lui-même à la page. */
const MOTS = { atouts: 'Atouts', troupes: 'Troupes' };
const boutonDe = (e: Entite) => e.elements.find((x) => x.type === 'bouton');
const texteDe = (e: Entite, id: string): string => elementDe(e.elements, 'ligne', id)?.texte ?? '';

export function factionDeScene({ zones: z, decor, regardee, retour, refus }: VueDeLaFaction, d: DessinsDeLHote): string {
  const factions = z['groupe.factions'];
  const libre = (e: Entite) => boutonDe(e)?.refus === null;
  const vue = factions.find((e) => e.id === regardee) ?? factions.find((e) => boutonDe(e)?.presse) ?? factions.find(libre) ?? factions[0];
  const fonder = boutonDe(vue), demande = z['fondation.monde'].find((l) => l.id === 'demande');
  const atouts = vue.elements.filter((x): x is Puce => x.type === 'puce');
  const troupes = vue.elements.filter((x): x is Entite => x.type === 'entite');
  return horsDeLaPartie(pageDeScene({
    classe: 'gs-vitrine gs-faction', titre: demande?.texte ?? vue.nom, refus, outils: [{ nom: retour.libelle, touche: 'Échap', attrs: `data-geste="${esc(retour.id)}"`, fermee: retour.refus }],
    sous: `<p>${z['fondation.monde'].filter((l) => l !== demande).map((l) => esc(l.texte)).join(' · ')}</p>${z['groupe.coeur'].map((c) =>
      `<div class="gs-regles">${esc(c.libelle)}${modesDeScene(c.valeurs.map((b) => ({ nom: b.libelle, tenue: b.presse, attrs: gesteOuRefus(b) })))}</div>`).join('')}`,
    corps: vitrineDeScene({
      lu: regardeeDeScene({ image: ecu(vue.blason ?? {}, d), nom: vue.nom, sous: texteDe(vue, 'sous') }, d) + lectureDeScene(vue.elements.filter((x) => x.type === 'ligne' && x.id === 'propos'), d)
        + (atouts.length ? `<h3>${esc(MOTS.atouts)}</h3>${chosesLuesDeScene(atouts.map((p) => ({ ...choseDe(p), mot: p.detail ?? undefined })), d)}` : '')
        + (troupes.length ? `<h3>${esc(MOTS.troupes)}</h3>${chosesDeScene(troupes.map((e) => ({ nom: e.nom, image: e.elements.flatMap((x) => (x.type === 'portrait' ? [rondDeScene(x.combattant, undefined, d)] : [])).join('') })), d, { choisir: true })}` : ''),
      figures: figuresDebout(vue.elements.filter((x) => x.type === 'portrait'), POSES, d),
      appel: fonder ? appelDeScene({ ...gesteDuBoutonDeScene(fonder), touche: 'Entrée' }) : '',
      choses: factions.map((e) => ({ nom: texteDe(e, 'court'), dit: e.nom, image: ecu(e.blason ?? {}, d), attrs: `data-regarde="${esc(e.id)}"`, vu: e === vue, tenue: !!boutonDe(e)?.presse, mot: boutonDe(e)?.refus ?? undefined, fermee: boutonDe(e)?.refus })),
    }, d),
  }), d, decor);
}
