/**
 * LE RECRUTEMENT EN SCÈNE (MyEdO/game#7827) : le groupe debout devant son lieu, et à ses pieds ceux qui s'offrent à tenir
 * le poste qu'il cherche pour sa route, puis l'affiche qui en cherche d'autres. Ses éléments sont ceux que l'écran du
 * départ met en liste (`preparatifs.ts`). Chaînes HTML que dessine `grandeScene.css`.
 */
import type { MarcheurEnScene } from '../../src/hote/enScene';
import type { Element, Entite } from '../../src/hote/elements';
import { compagnonDebout } from './compagnieDeScene';
import { COMMANDES } from './commandes';
import { elementDe, gesteDuBouton, joue, type DessinsDeLHote } from './elements';
import { gesteDeScene } from './grandeScene';
import { esc } from './kit';
import { auxSeparateurs } from './listes';

export interface VueDuRecrutement {
  /** Les éléments du recrutement que l'écran du départ compose (`recrutement` de `src/hote/ecran.ts`). */
  offre: readonly Element[];
  membres: readonly Pick<MarcheurEnScene, 'id' | 'nom' | 'qui' | 'vie' | 'etats'>[];
  /** Ce que le groupe a en bourse et la place qu'il lui reste, en une ligne. */
  bagages: readonly string[];
  refus: string | null;
}

/** Ce que le kit écrit lui-même au recrutement. */
const MOTS = { titre: 'Qui vient avec vous ?' };

/** Celui qui s'offre : son visage, son nom, son métier, son trait de caractère, ses gages, puis son engagement ou ce qui l'empêche. */
function candidat(e: Entite, d: DessinsDeLHote): string {
  const [metier, trait, gages, engager] = [elementDe(e.elements, 'ligne', 'metier'), elementDe(e.elements, 'ligne', 'trait'), elementDe(e.elements, 'puce', 'gages'), elementDe(e.elements, 'bouton', 'engager')];
  return `<article class="gs-recrue"><span class="gs-buste">${d.portrait(e.id.slice('candidat/'.length), 'affiche')}</span><div><b>${esc(e.nom)}</b><span>${auxSeparateurs(metier?.texte ?? '')}</span>${trait ? `<span>${esc(trait.texte)}</span>` : ''}<span class="gs-gages">${esc(gages?.valeur ?? '')}</span></div>
    ${engager ? `<button type="button" class="gs-engager" ${gesteDuBouton(engager)}>${esc(engager.libelle)}</button>${engager.refus ? `<small>${esc(engager.refus)}</small>` : ''}` : ''}</article>`;
}

/** L'affiche : ce qu'on y lit, puis ses gages et sa pose. */
const affiche = (e: Entite): string => `<article class="gs-affiche"><div class="gs-papier"><b>${esc(e.nom)}</b><p>${esc(elementDe(e.elements, 'ligne', 'annonce')?.texte ?? '')}</p></div>
    <div class="gs-poser">${e.elements.flatMap((x) => (x.type === 'bouton' ? [`<button type="button" class="gs-engager" ${gesteDuBouton(x)}>${esc(x.libelle)}</button>`] : [])).join('')}</div></article>`;

export function recrutementDeScene(v: VueDuRecrutement, d: DessinsDeLHote): string {
  const entites = v.offre.filter((e): e is Entite => e.type === 'entite');
  const [poste, personne, annonce, retour] = [elementDe(v.offre, 'ligne', 'recrutement/poste'), elementDe(v.offre, 'ligne', 'recrutement/personne'), elementDe(v.offre, 'entite', 'affiche'), elementDe(v.offre, 'bouton', 'retour')];
  return `<div class="gs-chrome gs-compagnie gs-recrutement">
    <h1>${MOTS.titre}</h1><p class="gs-poste">${esc(poste?.texte ?? '')}</p><p class="gs-bagages">${v.bagages.map(esc).join(' · ')}</p>
    <nav class="gs-outils">${retour ? gesteDeScene({ ...COMMANDES.menu, nom: retour.libelle, attrs: joue(retour.jeu) }) : ''}</nav>
    <div class="gs-rang" style="--membres:${v.membres.length}">${v.membres.map((m) => `<div class="gs-compagnon choisi">${compagnonDebout(m, d)}</div>`).join('')}</div>
    <section class="gs-recrues"><i class="gs-rayure"></i>${personne ? `<p class="gs-personne">${esc(personne.texte)}</p>` : ''}${entites.filter((e) => e.id.startsWith('candidat/')).map((e) => candidat(e, d)).join('')}${annonce ? affiche(annonce) : ''}</section>
    ${v.refus ? `<div class="gs-nouvelles"><p class="gs-refus" role="alert">${esc(v.refus)}</p></div>` : ''}
  </div>`;
}
