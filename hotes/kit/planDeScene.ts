/**
 * LE PLAN D'UN HOMME À SA FICHE (MyEdO/game#5215) : à l'onglet Progression, son rang, les étapes que ses PX lui ouvrent jusqu'au suivant ;
 * à l'onglet Achats, ce que l'argent lui achètera, rang par rang, et où. Chaînes HTML que dessine `grandeScene.css`.
 */
import type { AchatEnScene, AchatsEnScene, EtapeEnScene, ProgressionEnScene, VenteEnScene } from '../../src/hote/planEnScene';
import { joue, type DessinsDeLHote } from './elements';
import { apercuDe, esc, picto } from './kit';
import {
  appelDeScene, auSurvol, bourseDeScene, casesDeScene, chevronsDuRangDeScene, etapeDeScene, lieuDeScene, modesDeScene, panneauDeScene, peinture, prixDeScene, pxEnScene, signeDeScene,
} from './piecesDeScene';

/** Le geste à dérouler de la page Progression qui montre toute la liste au lieu des étapes conseillées. */
export const TOUT = 'tout';

const MOTS = { conseille: 'Conseillé', tout: 'Tout', ou: 'Où le trouver', parLArgent: 'Équipement', pourvu: 'Rien à acheter pour le moment.' };

const rang = (niveau: number, nom: string, a?: 'venir'): string => `<span class="gs-du-rang${a ? ` a-${a}` : ''}">${chevronsDuRangDeScene(niveau, a)}<b>${esc(nom)}</b></span>`;
/** Les semaines `n` au camp que prend une chose ; rien à zéro. */
export const semainesDeScene = (n: number, d: DessinsDeLHote): string => (n ? `<span class="gs-semaines"${auSurvol(n > 1 ? `${n} semaines au camp` : 'Une semaine au camp')}>${picto(d.icone('temps/heure'), 24)}${n}</span>` : '');

/** Son rang, ce qu'il y a fait et le suivant. */
export const enTeteDuRang = (p: ProgressionEnScene): string =>
  `<div class="gs-avancement">${rang(p.rang.niveau, p.rang.nom)}${casesDeScene(p.faites, p.toutes)}${p.passage ? rang(p.passage.niveau, p.passage.nom, 'venir') : ''}</div>`;

/** Ses PX, et les étapes conseillées ou toute la liste (`toute`). */
export function pxEtModes(p: ProgressionEnScene, toute: boolean): string {
  const mode = (nom: string, tenue: boolean) => ({ nom, tenue, attrs: tenue ? '' : `data-a="presse" data-id="${TOUT}"` });
  return `<div class="gs-px-et-modes">${pxEnScene(p.xp)}${modesDeScene([mode(MOTS.conseille, !toute), mode(MOTS.tout, toute)])}</div>`;
}

/** Les étapes de `p` dans l'ordre conseillé, sur deux colonnes lues de haut en bas, le rang suivant à sa place ; `objet` : celle qui est ouverte. */
export function etapesDuPlan({ etapes, passage, ensuite }: ProgressionEnScene, objet: string | undefined, ouvrir: (cle: string) => string, d: DessinsDeLHote): string {
  const ouverte = [...etapes, ...ensuite].findIndex((e) => e.cle === objet);
  const etape = (e: EtapeEnScene, k: number): string => etapeDeScene({ tete: String(k + 1), nom: e.nom, fin: pxEnScene(e.px), attrs: ouvrir(e.cle), tenue: k === ouverte, pale: e.loin });
  const toutes = etapes.map(etape);
  if (passage) toutes.push(etapeDeScene({ tete: chevronsDuRangDeScene(passage.niveau), nom: passage.nom, fin: pxEnScene(passage.px) + semainesDeScene(passage.semaines, d), attrs: ouvrir(passage.cle), tenue: passage.cle === objet, pale: passage.loin }));
  toutes.push(...ensuite.map((e, k) => etape(e, etapes.length + k)));
  return `<div class="gs-plan" style="--rangs:${Math.ceil(toutes.length / 2)}">${toutes.join('')}</div>`;
}

const prixDe = (v: Pick<VenteEnScene, 'prix' | 'reserve'>, d: DessinsDeLHote): string => prixDeScene(v, d);
/** Le quartier de la vente `v`, à son signe. */
export const lieuDeLaVente = (v: VenteEnScene, d: DessinsDeLHote): string => lieuDeScene({ signe: signeDeScene(v.icone, d), nom: v.nom, dit: v.dit, ferme: v.ferme });
/** Où une chose se vend, une vente par rangée, sous leur titre. */
export const ventesDeScene = (ventes: readonly VenteEnScene[], d: DessinsDeLHote): string =>
  (ventes.length ? `<h3>${MOTS.ou}</h3><div class="gs-ventes">${ventes.map((v) => `<div>${lieuDeLaVente(v, d)}<em>${prixDe(v, d)}</em></div>`).join('')}</div>` : '');

/** Sa bourse, ou celle de la bande. */
export const bourseDuPlan = (a: AchatsEnScene, d: DessinsDeLHote): string => `<div class="gs-avancement">${bourseDeScene({ argent: a.bourse }, d)}</div>`;
/** L'achat `x`, sous `attrs`. */
const achatDuPlan = (x: AchatEnScene, attrs: string, tenue: boolean, d: DessinsDeLHote): string => etapeDeScene({
  tete: peinture(x.icone, d), nom: x.nom, lieu: x.ou ? lieuDeLaVente(x.ou, d) : '<span></span>', fin: x.ou ? prixDe(x.ou, d) : '', attrs, tenue, pale: x.plusTard, cher: x.cher, coche: x.coche,
});
/** Ce que l'argent achète de son avancement (`ProgressionEnScene.objets`), qui s'ouvre à ses achats. */
export const objetsDuPlan = ({ objets }: ProgressionEnScene, d: DessinsDeLHote): string =>
  (objets.length ? `<section class="gs-achats"><h3>${MOTS.parLArgent}</h3>${objets.map((x) => achatDuPlan(x, `data-a-acheter="${esc(x.cle)}"`, false, d)).join('')}</section>` : '');
/** Ce que l'argent lui achètera, rang par rang ; `objet` : l'achat ouvert. */
export const achatsDuPlan = ({ rangs }: AchatsEnScene, objet: string | undefined, ouvrir: (cle: string) => string, d: DessinsDeLHote): string => rangs.map((r) =>
  `<section class="gs-achats">${rang(r.niveau, r.nom)}${r.achats.map((x) => achatDuPlan(x, ouvrir(x.cle), x.cle === objet, d)).join('')}</section>`).join('') || `<p>${MOTS.pourvu}</p>`;

/** L'achat ouvert à droite : ce qu'il lui apporte, où il se trouve, et le geste qui l'achète ou qui s'en charge. */
export function panneauDeLAchat(x: NonNullable<AchatsEnScene['choisi']>, d: DessinsDeLHote): string {
  const chiffres = x.chiffres.map((c) => `<li><span>${esc(c.nom)}</span><em>${c.ecart !== null && c.ton ? `<i class="${c.ton}">${esc(c.ecart)}</i> ` : ''}${esc(c.valeur)}</em></li>`);
  const mesures = x.mesures.map((m) => `<li${apercuDe(m.apercu)}${auSurvol(m.dit)}><span>${esc(m.nom)}</span>${m.valeur ? `<em>${esc(m.valeur)}</em>` : ''}</li>`);
  return panneauDeScene({
    titre: x.nom, sousTitre: x.sous, cle: x.cle, corps: `<ul class="gs-de-lachat">${chiffres.join('')}${mesures.join('')}</ul>${ventesDeScene(x.ventes, d)}`,
    pied: x.geste ? appelDeScene({ nom: x.geste.nom, touche: x.geste.touche, attrs: x.geste.jeu ? joue(x.geste.jeu) : '', fermee: x.geste.refus, dessine: prixDeScene(x.geste, d) }) : x.dit ? `<p class="gs-dit-du-plan">${esc(x.dit)}</p>` : '',
  }, d);
}
