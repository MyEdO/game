/**
 * LA FACTION À CHOISIR EN SCÈNE (MyEdO/game#5215, MyEdO/game#7875) : ce qu'est la faction regardée, sa bande debout, le geste qui la fonde, puis
 * l'écu de chacune. Zones de `src/hote/fondation.ts` et de `src/hote/groupe.ts` ; feuille `vitrineDeScene.css`.
 */
import type { Entite, Puce } from '../../src/hote/elements';
import type { ZonesDeLaFondation } from '../../src/hote/fondation';
import type { ZonesDeLaPartie } from '../../src/hote/groupe';
import { horsDeLaPartie } from './accueilDeScene';
import { ecu } from './ecu';
import { elementDe, gesteOuRefus, type DessinsDeLHote, type GesteDePage } from './elements';
import { esc } from './kit';
import { appelDeScene, chosesDeScene, faitsDeScene, gesteDuBoutonDeScene, modesDeScene, pageDeScene } from './piecesDeScene';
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
    ...[40, 60, 22].map((x, i): Pose => ({ ...debout(x, 17, 61, 2 + i), loin: true })),
  ],
  sol: [78, 21, 61, 39].map((x) => debout(x, 3, 75, 9)),
  fond: [75, 25].map((x) => ({ ...debout(x, 21, 59, 1), loin: true })),
};
const puceDe = (e: Entite, id: string): Puce | undefined => elementDe(e.elements, 'puce', id);
const boutonDe = (e: Entite) => e.elements.find((x) => x.type === 'bouton');
const texteDe = (e: Entite, id: string): string => elementDe(e.elements, 'ligne', id)?.texte ?? '';

export function factionDeScene({ zones: z, decor, regardee, retour, refus }: VueDeLaFaction, d: DessinsDeLHote): string {
  const factions = z['groupe.factions'];
  const libre = (e: Entite) => boutonDe(e)?.refus === null;
  const vue = factions.find((e) => e.id === regardee) ?? factions.find((e) => boutonDe(e)?.presse) ?? factions.find(libre) ?? factions[0];
  const depart = puceDe(vue, 'depart'), fonder = boutonDe(vue);
  const ennemis = vue.elements.filter((x): x is Puce => x.type === 'puce' && x.id.startsWith('ennemi/'));
  const faits = [
    ...(depart ? [{ libelle: depart.libelle, valeur: depart.valeur ?? '' }] : []),
    ...['especes', 'effectif'].flatMap((id) => puceDe(vue, id) ?? []).map((p) => ({ libelle: p.libelle, valeur: p.valeur ?? '' })),
  ];
  const siens = ennemis.map((p) => {
    const faction = factions.find((e) => e.id === p.id.replace('ennemi/', 'faction/'))!;
    return { image: ecu(faction.blason ?? {}, d), nom: texteDe(faction, 'court'), dit: faction.nom };
  });
  return horsDeLaPartie(pageDeScene({
    classe: 'gs-vitrine gs-faction', titre: vue.nom, refus, outils: [{ nom: retour.libelle, touche: 'Échap', attrs: `data-geste="${esc(retour.id)}"`, fermee: retour.refus }],
    sous: `<p>${z['fondation.monde'].map((l) => esc(l.texte)).join(' · ')}</p>${z['groupe.coeur'].map((c) =>
      `<div class="gs-regles">${esc(c.libelle)}${modesDeScene(c.valeurs.map((b) => ({ nom: b.libelle, tenue: b.presse, attrs: gesteOuRefus(b) })))}</div>`).join('')}`,
    corps: vitrineDeScene({
      lu: `<p class="gs-propos">${esc(texteDe(vue, 'texte'))}</p>${faitsDeScene(faits)}${siens.length ? `<h3>${esc(ennemis[0].libelle)}</h3>${chosesDeScene(siens, d)}` : ''}`,
      figures: figuresDebout(vue.elements.filter((x) => x.type === 'portrait'), POSES, d),
      appel: fonder ? appelDeScene({ ...gesteDuBoutonDeScene(fonder), touche: 'Entrée' }) : '',
      choses: factions.map((e) => ({ nom: texteDe(e, 'court'), dit: e.nom, image: ecu(e.blason ?? {}, d), attrs: `data-regarde="${esc(e.id)}"`, vu: e === vue, tenue: !!boutonDe(e)?.presse, mot: boutonDe(e)?.refus ?? undefined, fermee: boutonDe(e)?.refus })),
    }, d),
  }), d, decor);
}
