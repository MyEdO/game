/**
 * LE RECRUTEMENT EN SCÈNE (MyEdO/game#7827) : le groupe debout devant son lieu, et à ses pieds ceux qui s'offrent à tenir
 * le poste qu'il cherche pour sa route, puis l'affiche qui en cherche d'autres. Ses éléments sont ceux que l'écran du
 * départ met en liste (`preparatifs.ts`). Chaînes HTML que dessinent `piecesDeScene.css` et
 * `grandeScene.css`.
 */
import type { MarcheurEnScene } from '../../src/hote/enScene';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import { compagnonDebout, rangDeCompagnons } from './compagnieDeScene';
import { COMMANDES } from './commandes';
import { designe, elementDe, joue, type DessinsDeLHote } from './elements';
import { apercuDe, esc } from './kit';
import { auxSeparateurs } from './listes';
import { appelDeScene, outilsDeScene, pageDeScene, panneauDeScene, type GesteDeScene } from './piecesDeScene';

export interface VueDuRecrutement {
  /** Les éléments du recrutement que l'écran du départ compose (`recrutement` de `src/hote/ecran.ts`). */
  offre: readonly Element[];
  membres: readonly Pick<MarcheurEnScene, 'id' | 'nom' | 'qui' | 'vie' | 'etats' | 'rang'>[];
  /** Ce que le groupe a en bourse et la place qu'il lui reste, en une ligne. */
  bagages: readonly string[];
  refus: string | null;
}

/** Ce que le kit écrit lui-même au recrutement. */
const MOTS = { titre: 'Qui vient avec vous ?' };

const gesteDe = (b: Bouton): GesteDeScene => ({ nom: b.libelle, designe: designe('bouton', b.id), attrs: `${joue(b.jeu)}${apercuDe(b.apercu)}`, fermee: b.refus });

/** Celui qui s'offre : son visage, son nom, son métier, son trait de caractère, ses gages, puis son engagement ou ce qui l'empêche. */
function candidat(e: Entite, d: DessinsDeLHote): string {
  const [metier, trait, gages, engager] = [elementDe(e.elements, 'ligne', 'metier'), elementDe(e.elements, 'ligne', 'trait'), elementDe(e.elements, 'puce', 'gages'), elementDe(e.elements, 'bouton', 'engager')];
  return `<article class="gs-recrue"><span class="gs-buste">${d.portrait(e.id.slice('candidat/'.length), 'affiche')}</span><div><b>${esc(e.nom)}</b><span>${auxSeparateurs(metier?.texte ?? '')}</span>${trait ? `<span>${esc(trait.texte)}</span>` : ''}<span class="gs-gages">${esc(gages?.valeur ?? '')}</span></div>
    ${engager ? appelDeScene(gesteDe(engager)) : ''}</article>`;
}

/** L'affiche : ce qu'on y lit, puis ses gages et sa pose. */
function affiche(e: Entite): string {
  const gestes = e.elements.filter((x): x is Bouton => x.type === 'bouton').map(gesteDe);
  return `<article class="gs-affiche"><div class="gs-papier"><b>${esc(e.nom)}</b><p>${esc(elementDe(e.elements, 'ligne', 'annonce')?.texte ?? '')}</p></div>
    ${outilsDeScene(gestes.slice(0, -1))}${gestes.slice(-1).map(appelDeScene).join('')}</article>`;
}

export function recrutementDeScene(v: VueDuRecrutement, d: DessinsDeLHote): string {
  const entites = v.offre.filter((e): e is Entite => e.type === 'entite');
  const [poste, personne, annonce, retour] = [elementDe(v.offre, 'ligne', 'recrutement/poste'), elementDe(v.offre, 'ligne', 'recrutement/personne'), elementDe(v.offre, 'entite', 'affiche'), elementDe(v.offre, 'bouton', 'retour')];
  return pageDeScene({
    classe: 'gs-recrutement', titre: MOTS.titre, sous: `<p class="gs-sous-titre">${esc(poste?.texte ?? '')}</p><p>${v.bagages.map(esc).join(' · ')}</p>`, refus: v.refus,
    outils: retour ? [{ ...COMMANDES.menu, nom: retour.libelle, attrs: joue(retour.jeu) }] : [],
    corps: rangDeCompagnons(v.membres.map((m) => `<div class="gs-compagnon">${compagnonDebout(m, d)}</div>`).join(''), v.membres.length) + panneauDeScene({
      corps: `${personne ? `<p>${esc(personne.texte)}</p>` : ''}${entites.filter((e) => e.id.startsWith('candidat/')).map((e) => candidat(e, d)).join('')}${annonce ? affiche(annonce) : ''}`,
    }, d),
  });
}
