/**
 * LE PLAN D'UN HOMME À SA FICHE (MyEdO/game#5215) : à l'onglet Progression, son rang, les étapes que ses PX lui ouvrent jusqu'au suivant,
 * puis ce que l'argent lui achètera, rang par rang, et où. Chaînes HTML que dessine `grandeScene.css`.
 */
import type { AchatEnScene, AchatsEnScene, EtapeEnScene, ProgressionEnScene, VenteEnScene } from '../../src/hote/planEnScene';
import { joue, type DessinsDeLHote } from './elements';
import { apercuDe, esc, picto } from './kit';
import {
  appelDeScene, auSurvol, bourseDeScene, casesDeScene, chevronsDuRangDeScene, chosesDeScene, lieuDeScene, modesDeScene, panneauDeScene, prixDeScene, pxEnScene, signeDeScene, type ChoseDeScene,
} from './piecesDeScene';

/** Le geste à dérouler de la page Progression qui montre toute la liste au lieu des étapes conseillées. */
export const TOUT = 'tout';

const MOTS = { conseille: 'Conseillé', tout: 'Tout', ou: 'Où le trouver', parLesPx: 'À apprendre', parLArgent: 'À acheter', pourvu: 'Rien à acheter pour le moment.' };

const rang = (niveau: number, nom: string, a?: 'venir'): string => `<span class="gs-du-rang${a ? ` a-${a}` : ''}">${chevronsDuRangDeScene(niveau, a)}<b>${esc(nom)}</b></span>`;
/** Les semaines `n` au camp que prend une chose ; rien à zéro. */
export const semainesDeScene = (n: number, d: DessinsDeLHote): string => (n ? `<span class="gs-semaines"${auSurvol(n > 1 ? `${n} semaines au camp` : 'Une semaine au camp')}>${picto(d.icone('temps/heure'), 24)}${n}</span>` : '');

/** Son rang, ce qu'il y a fait et le suivant. */
export const enTeteDuRang = (p: ProgressionEnScene): string =>
  `<div class="gs-avancement">${rang(p.rang.niveau, p.rang.nom)}${casesDeScene(p.faites, p.toutes)}${p.passage ? rang(p.passage.niveau, p.passage.nom, 'venir') : ''}</div>`;

/** Ses PX, sa bourse ou celle de la bande (`achats`), et les étapes conseillées ou toute la liste (`toute`). */
export function moyensEtModes(p: ProgressionEnScene, achats: AchatsEnScene | null, toute: boolean, d: DessinsDeLHote): string {
  const mode = (nom: string, tenue: boolean) => ({ nom, tenue, attrs: tenue ? '' : `data-a="presse" data-id="${TOUT}"` });
  return `<div class="gs-px-et-modes">${pxEnScene(p.xp)}${achats ? bourseDeScene({ argent: achats.bourse }, d) : ''}${modesDeScene([mode(MOTS.conseille, !toute), mode(MOTS.tout, toute)])}</div>`;
}

/** Les étapes de `p` l'une après l'autre dans l'ordre conseillé, le rang suivant à sa place ; `objet` : celle qui est ouverte. */
export function etapesDuPlan({ etapes, passage, ensuite }: ProgressionEnScene, objet: string | undefined, ouvrir: (cle: string) => string, d: DessinsDeLHote): string {
  const etape = (e: EtapeEnScene): ChoseDeScene => ({ dessin: e.icone, nom: e.nom, valeur: `${e.px} PX`, attrs: ouvrir(e.cle), vu: e.cle === objet, pale: e.loin });
  return `<h3>${MOTS.parLesPx}</h3>${chosesDeScene([
    ...etapes.map(etape),
    ...(passage ? [{ ...etape(passage), image: `<i class="gs-medaillon">${chevronsDuRangDeScene(passage.niveau)}</i>`, sous: semainesDeScene(passage.semaines, d) }] : []),
    ...ensuite.map(etape),
  ], d, { choisir: true, chemin: true })}`;
}

const prixDe = (v: Pick<VenteEnScene, 'prix' | 'reserve'>, d: DessinsDeLHote): string => prixDeScene(v, d);
/** Le quartier de la vente `v`, à son signe. */
export const lieuDeLaVente = (v: VenteEnScene, d: DessinsDeLHote): string => lieuDeScene({ signe: signeDeScene(v.icone, d), nom: v.nom, dit: v.dit, ferme: v.ferme });
/** Où une chose se vend, une vente par rangée, sous leur titre. */
export const ventesDeScene = (ventes: readonly VenteEnScene[], d: DessinsDeLHote): string =>
  (ventes.length ? `<h3>${MOTS.ou}</h3><div class="gs-ventes">${ventes.map((v) => `<div>${lieuDeLaVente(v, d)}<em>${prixDe(v, d)}</em></div>`).join('')}</div>` : '');

/** L'achat `x`, sous `attrs`, au lieu qui le vend. */
const achatDuPlan = (x: AchatEnScene, attrs: string, vu: boolean, d: DessinsDeLHote): ChoseDeScene =>
  ({ dessin: x.icone, nom: x.nom, prix: x.ou ? prixDe(x.ou, d) : '', sous: x.ou ? lieuDeLaVente(x.ou, d) : '', attrs, vu, pale: x.plusTard, cher: x.cher, coche: x.coche });
/** Ce que l'argent lui achètera, rang par rang ; `objet` : l'achat ouvert. */
export const achatsDuPlan = ({ rangs }: AchatsEnScene, objet: string | undefined, ouvrir: (cle: string) => string, d: DessinsDeLHote): string => `<h3>${MOTS.parLArgent}</h3>${rangs.map((r) =>
  `<section class="gs-achats">${rang(r.niveau, r.nom)}${chosesDeScene(r.achats.map((x) => achatDuPlan(x, ouvrir(x.cle), x.cle === objet, d)), d, { choisir: true })}</section>`).join('') || `<p>${MOTS.pourvu}</p>`}`;

/** L'achat ouvert à droite : ce qu'il lui apporte, où il se trouve, et le geste qui l'achète ou qui s'en charge. */
export function panneauDeLAchat(x: NonNullable<AchatsEnScene['choisi']>, d: DessinsDeLHote): string {
  const chiffres = x.chiffres.map((c) => `<li><span>${esc(c.nom)}</span><em>${c.ecart !== null && c.ton ? `<i class="${c.ton}">${esc(c.ecart)}</i> ` : ''}${esc(c.valeur)}</em></li>`);
  const mesures = x.mesures.map((m) => `<li${apercuDe(m.apercu)}${auSurvol(m.dit)}><span>${esc(m.nom)}</span>${m.valeur ? `<em>${esc(m.valeur)}</em>` : ''}</li>`);
  return panneauDeScene({
    titre: x.nom, sousTitre: x.sous, cle: x.cle, corps: `<ul class="gs-de-lachat">${chiffres.join('')}${mesures.join('')}</ul>${ventesDeScene(x.ventes, d)}`,
    pied: x.geste ? appelDeScene({ nom: x.geste.nom, touche: x.geste.touche, attrs: x.geste.jeu ? joue(x.geste.jeu) : '', fermee: x.geste.refus, dessine: prixDeScene(x.geste, d) }) : x.dit ? `<p class="gs-dit-du-plan">${esc(x.dit)}</p>` : '',
  }, d);
}
