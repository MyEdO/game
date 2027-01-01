/** Les marques du héros de la compagnie sur son portrait et sa fiche. MyEdO/game#5236 */
import type { ApercuDAventure as Apercu } from './renduDAventure';
import { dessinDeLIcone as icone } from '../../src/hote/icones';
import { apercuDe, esc, type DessinDIcone } from '../kit/kit';
import { medaillon } from './primitives';
import { mention } from './primitives';
import { etiquette } from './primitives';

/** Le signe d'une voie de lanceur, par spécialisation (un Collège, un dieu) : sa teinte et son emblème, dessin 24 × 24
 *  qu'il peint au trait 2 quand c'est un tracé nu. */
const SIGNES_DE_VOIE: Record<string, { teinte: string; dessin: DessinDIcone }> = {
  feu: { teinte: '#e8693a', dessin: icone('feu/flamme') },
  lumiere: { teinte: '#fff3c4', dessin: { trace: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.5 2.5M16.2 16.2l2.5 2.5M5.3 18.7l2.5-2.5M16.2 7.8l2.5-2.5"/>' } },
  vie: { teinte: '#6cc487', dessin: { trace: '<path d="M4.5 19.5C4.5 10 10 4.5 19.5 4.5c0 9.5-5.5 15-15 15z"/><path d="M4.5 19.5L14 10"/>' } },
  bete: { teinte: '#d0903e', dessin: { trace: '<path d="M6.5 3.5c1.5 5.5 1.2 11-1.5 17M12.5 3.5c1.5 5.5 1.2 11-1.5 17M18.5 3.5c1.5 5.5 1.2 11-1.5 17"/>' } },
  metal: { teinte: '#ecc64e', dessin: { trace: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.8"/>' } },
  mort: { teinte: '#a67fd6', dessin: icone('journal/mort') },
  sigmar: { teinte: '#e6c36a', dessin: { trace: '<circle cx="16.5" cy="7.5" r="3.6"/><path d="M13.4 9.2L3.5 14.5M14.8 10.6L9 20.5"/>' } },
  ulric: { teinte: '#d3dde4', dessin: { trace: '<path d="M4.5 3.5l4 4.5h7l4-4.5-.6 8.5L12 20.5 5.1 12z"/><path d="M9.3 12.2l1.4.8M14.7 12.2l-1.4.8"/>' } },
  myrmidia: { teinte: '#8fb0e6', dessin: { trace: '<path d="M12 2v20M10 5l2-3 2 3"/><path d="M6.5 8Q12 6.5 17.5 8v5c0 3.6-5.5 6-5.5 6s-5.5-2.4-5.5-6z"/>' } },
  shallya: { teinte: '#f6efdc', dessin: icone('foi/coeur') },
};

/** Le signe d'une spécialisation connue, sans inventer d'emblème pour les autres. */
export function signeDeVoie(spec: string, nom: string): string {
  if (!Object.prototype.hasOwnProperty.call(SIGNES_DE_VOIE, spec)) return '';
  const s = SIGNES_DE_VOIE[spec];
  return `<i class="signe-de-voie" style="--teinte:${s.teinte}" aria-label="${esc(nom)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s.dessin.trace ?? s.dessin.svg}</svg></i>`;
}

/** Les marques communes des cartes de héros, en plus de la voie portée au portrait. */
export const portraitMarque = (portrait: string, sejour?: DessinDIcone, progresse?: boolean) =>
  `<span class="au-portrait">${portrait}${sejour ? medaillon(sejour, { taille: 'petit' }) : ''}${progresse ? '<i class="pastille-progres" aria-label="Peut progresser"></i>' : ''}</span>`;

export const sejourDuMembre = (id: string, contenu: string) =>
  `<button type="button" class="sejour" data-a="heros" data-id="${esc(id)}">${contenu}</button>`;

type Marque = { libelle: string; apercu?: Apercu; defaut?: boolean };
/** Une marque de la souillure : une Mutation ou une maladie (`genre`), sinon le compte de la Corruption, à la cire
 *  au-delà de son seuil (`depasse`). */
type Souillure = Marque & { genre?: 'mutation' | 'maladie'; depasse?: boolean };
/** Les marques d'une même nature, chacune la mention de sa chose de règle. Un groupe vide ne prend aucune place dans la fiche. */
export function marquesDuMembre(nature: 'etat' | 'qualite' | 'sequelles' | 'souillure', marques: readonly Souillure[]): string {
  if (!marques.length) return '';
  const liste = marques.map((m) => (nature === 'etat' ? mention({ genre: 'etat', nom: esc(m.libelle), apercu: m.apercu })
    : nature === 'qualite' ? mention({ genre: 'trait', nom: esc(m.libelle), malus: m.defaut, apercu: m.apercu })
      : nature === 'sequelles' ? mention({ genre: 'sequelle', nom: esc(m.libelle), apercu: m.apercu })
        : m.genre ? mention({ genre: m.genre, nom: esc(m.libelle), apercu: m.apercu })
          : etiquette({ texte: esc(m.libelle), variante: 'compte', teinte: m.depasse ? 'cire' : '', attrs: apercuDe(m.apercu).trim() }))).join('');
  if (nature === 'qualite') return liste;
  return `<div class="etats" aria-label="${{ etat: 'États', sequelles: 'Séquelles', souillure: 'Corruption et maladies' }[nature]}">${liste}</div>`;
}

type EtatDuMembre = { texte: string; marque?: 'revient' | 'marque' } | { texte: string; chances: number };
/** Au socle, le Test proposé ou la situation du membre. */
export function ligneDuMembre(etat: EtatDuMembre, meilleur: boolean): string {
  const texte = esc(etat.texte);
  const visee = 'chances' in etat;
  const dit = visee ? `${texte} · <b class="chiffres">${etat.chances}\u00a0%</b>`
    : etat.marque ? `<span class="${etat.marque}">${texte}</span>` : texte;
  return `<span class="ligne-etat${visee ? ' visee' : ''}${meilleur ? ' meilleure' : ''}">${dit}</span>`;
}
