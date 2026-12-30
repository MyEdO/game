/**
 * Les étapes d'un parcours du kit (#6916) : la frise de ses étapes, le registre de ce que chacune a retenu au porteur du
 * parcours, les gestes de pas. Une étape est un bouton de l'hôte : la pressée est l'ouverte, celles d'avant elle sont
 * faites. Chaînes HTML que dessine `etapes.css`.
 */
import type { Bouton, Element, Entite, Puce } from '../../src/hote/elements';
import { gesteDuBouton, gesteOuRefus, type DessinsDeLHote } from '../kit/elements';
import { croix, plaque, ruban } from './primitives';
import { esc, picto, rond } from '../kit/kit';
import { filet } from './primitives';
import { etiquette } from './primitives';
import { ligne, nom } from '../kit/textes';

/** L'élément de type `type` et d'id `id` parmi `els`. */
const parId = <T extends Element['type']>(els: readonly Element[] | undefined, type: T, id: string) =>
  els?.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);

/** Ce que perd la croix d'un parcours entamé, dit avant de le quitter. */
const ABANDON = 'Tout ce que vous avez choisi sera perdu : cliquez encore pour abandonner.';

/** La frise des étapes : celles d'avant l'ouverte cochées, l'ouverte en ruban et son rang, les clous de celles à venir,
 *  la suivante nommée ; la croix qui abandonne le parcours (`fermer`), sans rien perdre quand l'hôte le garde (`garde`). Le rail se trace une fois posée
 *  (`tracerLaFrise`). */
export function friseDesEtapes(etapes: readonly Bouton[], fermer: Bouton | undefined, d: DessinsDeLHote, garde = false): string {
  const rang = etapes.findIndex((b) => b.presse);
  const etape = (b: Bouton, k: number) => (k < rang
    ? `<div class="etape faite" ${gesteOuRefus(b)}>${rond(d.icone('interface/fait'), 'Fait', '', 'menu', { marque: true })}<span class="rubrique">${esc(b.libelle)}</span></div>`
    : k === rang ? `<div class="etape en-cours" ${gesteOuRefus(b)}>${ruban(`${esc(b.libelle)}<small class="chiffres">${rang + 1}/${etapes.length}</small>`)}</div>`
      : `<div class="etape a-venir" ${gesteOuRefus(b)}><i class="clou"></i>${k === rang + 1 ? `<span class="rubrique">${esc(b.libelle)}</span>` : ''}</div>`);
  return `<div class="suite-d-etapes"><i class="rail"></i><i class="rail fait"></i>${etapes.map(etape).join('')}</div>${croix(d.icone('interface/fermer'), fermer ? `${gesteDuBouton(fermer)}${rang > 0 && !garde ? ` data-confirme="${ABANDON}"` : ''}` : '')}`;
}

/** Trace le rail de chaque frise posée sous `racine` : de la première étape à la dernière, et sa part faite jusqu'à
 *  l'ouverte. */
export function tracerLaFrise(racine: ParentNode): void {
  for (const suite of racine.querySelectorAll<HTMLElement>('.suite-d-etapes')) {
    const etapes = [...suite.querySelectorAll<HTMLElement>('.etape')];
    const centre = (e: HTMLElement) => e.offsetLeft + e.offsetWidth / 2;
    const debut = centre(etapes[0]);
    const poser = (rail: HTMLElement | null, fin: number) => rail && Object.assign(rail.style, { left: `${debut}px`, width: `${fin - debut}px` });
    poser(suite.querySelector<HTMLElement>('.rail:not(.fait)'), centre(etapes[etapes.length - 1]));
    poser(suite.querySelector<HTMLElement>('.rail.fait'), centre(suite.querySelector<HTMLElement>('.en-cours')!));
  }
}

/** Le gain d'un acquis (`gain/<part>`), en compte au laiton. */
const gainDe = (a: Entite | undefined) => {
  const g = (a?.elements ?? []).filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('gain/')).map((p) => esc(p.valeur ?? p.libelle)).join(' ');
  return g ? etiquette({ texte: g, variante: 'compte', teinte: 'or' }) : '';
};

/** Une étape au registre : sa rubrique (celle de son acquis `a`, sinon son nom) et son gain, ce qu'elle a retenu
 *  dessous ; `etat` : faite, ouverte ou à venir. */
const etapeAuRegistre = (b: Bouton, a: Entite | undefined, etat: 'faite' | 'ouverte' | 'a-venir') =>
  `<div class="etape-du-registre ${etat}"${etat === 'ouverte' ? ' aria-current="step"' : ''}>${ligne({ libelle: `${esc(a?.nom ?? b.libelle)}${gainDe(a)}`, valeur: esc(parId(a?.elements, 'puce', 'valeur')?.libelle ?? ''), variante: 'empilee', cle: `acquis ${esc(b.libelle)}` })}</div>`;

/** Le registre des étapes du `porteur` du parcours : son nom, le total de ses gains (`px`), puis chaque étape et ce
 *  qu'elle a acquis (`acquis/<étape>`), l'ouverte marquée (`aria-current`), celles à venir éteintes ; les étapes défilent
 *  quand elles dépassent sa hauteur (`defilerAuBesoin`). */
export function registreDesEtapes(porteur: Entite | undefined, etapes: readonly Bouton[]): string {
  const total = parId(porteur?.elements, 'puce', 'px');
  const rang = etapes.findIndex((b) => b.presse);
  return `<div class="tete-du-registre">${nom({ texte: esc(porteur?.nom ?? ''), taille: 'grand', cle: 'nom du porteur' })}${total ? ligne({ libelle: esc(total.libelle), valeur: esc(total.valeur ?? ''), format: 'nombre', cle: 'total des gains' }) : ''}</div>${filet({ or: true })}
    <div class="registre-d-etapes defile-au-besoin">${etapes.map((b, k) => etapeAuRegistre(b, parId(porteur?.elements, 'entite', `acquis/${b.id}`), k < rang ? 'faite' : k === rang ? 'ouverte' : 'a-venir')).join('')}</div>`;
}

/** Les gestes de pas : ceux d'avant le dernier (le retour), petits, puis le dernier (l'étape suivante ou ce qui clôt
 *  le parcours), armé tant qu'il se joue ; `avis`, la bulle du refus que l'hôte dit (`bulle`), sur lui. */
export function gestesDePas(gestes: readonly Bouton[], d: DessinsDeLHote, avis = ''): string {
  const avance = gestes[gestes.length - 1];
  return `<div class="gestes-de-pas">${gestes.slice(0, -1).map((b) => plaque(`${picto(d.icone('interface/chevron-gauche'), 15, '', 2)} ${esc(b.libelle)}`, gesteDuBouton(b), { taille: 'petite' })).join('')}
    ${avance ? plaque(`${esc(avance.libelle)} ${picto(d.icone('interface/chevron-droit'), 16, '', 2)}`, gesteDuBouton(avance), { armee: avance.refus === null, fermee: avance.refus !== null, titre: esc(avance.refus ?? ''), bulle: avis }) : ''}</div>`;
}
