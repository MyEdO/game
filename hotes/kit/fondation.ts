/** LA BANDE À LEVER (MyEdO/game#5215) : sans chef, ceux qui peuvent la mener ; avec lui, ses membres en scène, ses recrues au
 *  pied, sa bourse, ses gages et ses places. Zones de `src/hote/fondation.ts` ; feuille `fondation.css`. */
import type { ZonesDeLaFondation } from '../../src/hote/fondation';
import type { Bouton, Entite, Puce } from '../../src/hote/elements';
import { CADRES, ecran, place } from './ecran';
import { gesteDuBouton, type DessinsDeLHote, type GesteDePage } from './elements';
import { figureEnScene, figuresDe, teteDeBande, texteDeLaLigne, type PoseDeFigure } from './figuresEnScene';
import type { Gabarit } from './gabarits';
import { esc, picto, plaque } from './kit';

export const FONDATION = {
  cadres: [
    { role: 'titre-de-la-bande', ruban: '', zones: ['fondation.titre'] },
    { role: 'comptes-de-la-bande', ruban: '', zones: ['fondation.comptes'] },
    { role: 'chefs', ruban: '', zones: ['fondation.chefs'] },
    { role: 'membres', ruban: '', zones: ['fondation.membres'] },
    { role: 'recrues', ruban: '', zones: ['fondation.recrues'] },
  ],
  socle: [],
} as const satisfies Gabarit;

const boutonsDe = (e: Entite): Bouton[] => e.elements.filter((x): x is Bouton => x.type === 'bouton');

/** Combien de membres tient le premier rang à côté du chef. */
const AU_PREMIER_RANG = 8;
/** La plaque d'un membre garde cet écart au bord de la scène. */
const BORD_DE_LA_PLAQUE = 160;

/** Où se tient chacun des `n` membres d'une bande, son chef d'abord : lui au centre, huit de part et d'autre, les autres
 *  derrière, dans les intervalles. */
export function posesDeLaBande(n: number): (PoseDeFigure & { pas: number })[] {
  const devant = Math.min(n - 1, AU_PREMIER_RANG), derriere = n - 1 - devant;
  const pas = Math.min(160, 1120 / (devant + 1)), pasDerriere = Math.min(pas, 1040 / Math.max(1, derriere));
  return Array.from({ length: n }, (_, i) => {
    if (i === 0) return { x: 640, pied: 26, hauteur: 390, rang: 40, pas };
    const k = i > devant ? i - devant - 1 : i;
    const cote = k % 2 ? -1 : 1;
    const x = i > devant ? 640 + cote * pasDerriere * (Math.floor(k / 2) + 0.5) : 640 + cote * pas * Math.ceil(k / 2);
    return i > devant ? { x, pied: 128, hauteur: 270, loin: true, versLaGauche: x > 640, rang: 1 + k, pas: pasDerriere } : { x, pied: 44, hauteur: 330, versLaGauche: x > 640, rang: 20 + i, pas };
  });
}

/** Le membre `e` à sa pose, et sa plaque : son nom, qui ouvre sa fiche, ce qu'il est, et son renvoi. */
function membre(e: Entite, p: ReturnType<typeof posesDeLaBande>[number], chef: boolean, d: DessinsDeLHote): string {
  const [fiche, renvoyer] = boutonsDe(e);
  const [figure] = figuresDe(e);
  const axe = chef ? p.x : Math.max(BORD_DE_LA_PLAQUE, Math.min(1280 - BORD_DE_LA_PLAQUE, p.x));
  const plaqueDeLui = `<div class="nomme" style="left:${axe}px;top:${chef ? 374 : 436 - p.pied - p.hauteur}px"><button type="button" class="nom-du-membre" ${gesteDuBouton(fiche)}>${esc(e.nom)}</button><i>${texteDeLaLigne(e, 'metier')}</i><div>${
    plaque(esc(renvoyer.libelle), `${gesteDuBouton(renvoyer)} aria-label="${esc(`${renvoyer.libelle} ${e.nom}`)}"`, { taille: 'petite', fermee: renvoyer.refus !== null, titre: esc(renvoyer.refus ?? '') })}</div></div>`;
  return `<li class="membre${chef ? ' chef' : ''}">${figure ? figureEnScene(figure, p, d) : ''}<span class="visee" tabindex="-1" style="left:${p.x}px;bottom:${p.pied}px;width:${p.pas}px;height:${p.hauteur}px;z-index:${p.rang}"></span>${plaqueDeLui}</li>`;
}

/** La recrue `e` en carte : son buste, son métier, combien il en reste, son prix, ses gages et son engagement. */
function recrue(e: Entite, serree: boolean, d: DessinsDeLHote): string {
  const [engager] = boutonsDe(e);
  const [figure] = figuresDe(e);
  const long = e.nom.length > 26 ? ' tres-long' : e.nom.length > 15 || serree ? ' long' : '';
  return `<button type="button" class="recrue${long}${serree ? ' serree' : ''}" ${gesteDuBouton(engager)}${engager.refus === null ? '' : ` data-bulle="${esc(engager.refus)}"`} aria-label="${esc([engager.libelle, e.nom, texteDeLaLigne(e, 'reste'), texteDeLaLigne(e, 'prix'), texteDeLaLigne(e, 'gages')].join(', '))}">${figure ? d.portrait(figure) : ''}<b>${esc(e.nom)}</b><i>${texteDeLaLigne(e, 'reste')}</i><em><span><strong>${texteDeLaLigne(e, 'prix')}</strong><small>${texteDeLaLigne(e, 'gages')}</small></span><u aria-hidden="true">+</u></em></button>`;
}

/** Ce que vaut le chef `e` : son profil, puis ses Blessures, ses armes et ses Talents. */
function valeurs(e: Entite): string {
  const profil = e.elements.filter((x): x is Puce => x.type === 'puce');
  return `<dl class="profil">${profil.map((p) => `<div><dt>${esc(p.libelle)}</dt><dd>${esc(p.valeur ?? '')}</dd></div>`).join('')}</dl><p>${texteDeLaLigne(e, 'faits')}</p><p>${texteDeLaLigne(e, 'talents')}</p>`;
}

/** Le chef `e` à donner à la bande, sur l'axe `x` : en pied avec ce qu'il vaut, ou, sans figure, celui que le joueur crée. */
function chefPossible(e: Entite, x: number, d: DessinsDeLHote): string {
  const [figure] = figuresDe(e);
  const [prendre] = boutonsDe(e);
  return `<li>${figure ? figureEnScene(figure, { x, pied: 290, hauteur: 340 }, d) : ''}<div class="carte-chef" style="left:${x}px">${figure ? '' : '<div class="neuf" aria-hidden="true">+</div>'}<b>${esc(e.nom)}</b><i>${texteDeLaLigne(e, 'metier')}</i>${figure ? valeurs(e) : ''}${
    prendre ? plaque(esc(prendre.libelle), `${gesteDuBouton(prendre)} aria-label="${esc(`${prendre.libelle}, ${e.nom}`)}"`, { armee: prendre.focus, fermee: prendre.refus !== null, titre: esc(prendre.refus ?? '') }) : ''}</div></li>`;
}

/** L'écran de la bande ; `retour` : le geste local qui le quitte, `geste` : celui qui la fait partir, offert dès qu'elle a
 *  son chef. */
export function bandeALever(z: Partial<ZonesDeLaFondation>, d: DessinsDeLHote, { geste, decor, retour }: { geste?: GesteDePage; decor?: string; retour?: GesteDePage } = {}): string {
  const titre = z['fondation.titre']?.[0];
  if (!titre) return '';
  const chefs = z['fondation.chefs'] ?? [], membres = z['fondation.membres'] ?? [], recrues = z['fondation.recrues'] ?? [];
  const poses = posesDeLaBande(membres.length);
  const parLecture = membres.map((e, i) => ({ e, i })).sort((a, b) => Number(!!poses[a.i].loin) - Number(!!poses[b.i].loin) || poses[a.i].x - poses[b.i].x);
  const cadres = [
    teteDeBande(titre, texteDeLaLigne(titre, 'etape'), d, retour),
    `<div class="comptes" ${place(CADRES['comptes-de-la-bande'])}>${(z['fondation.comptes'] ?? []).map((p) => `<div data-id="${esc(p.id)}">${p.id === 'bourse' ? picto(d.icone('ressource/bourse')) : ''}${esc(p.libelle)}<b>${esc(p.valeur ?? '')}</b></div>`).join('')}${
      geste && !chefs.length ? plaque(esc(geste.libelle), `data-geste="${esc(geste.id)}"`, { armee: true, fermee: geste.refus !== null, titre: esc(geste.refus ?? '') }) : ''}</div>`,
    chefs.length ? `<ul class="chefs" ${place(CADRES.chefs)}>${chefs.map((e, i) => chefPossible(e, Math.round(215 + i * (850 / Math.max(1, chefs.length - 1))), d)).join('')}</ul>` : '',
    membres.length ? `<ul class="membres" ${place(CADRES.membres)}>${parLecture.map(({ e, i }) => membre(e, poses[i], i === 0, d)).join('')}</ul>` : '',
    recrues.length ? `<div class="recrues" ${place(CADRES.recrues)}>${recrues.map((e) => recrue(e, recrues.length > 7, d)).join('')}</div>` : '',
  ].join('');
  return `<div class="bande-a-lever${chefs.length ? '' : ' de-pres'}">${ecran({ nom: `${titre.nom}, ${texteDeLaLigne(titre, 'etape')}`, classe: 'entier', decor, cadres })}</div>`;
}
