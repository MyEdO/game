/** Les marques du héros de la compagnie sur son portrait et sa fiche. MyEdO/game#5236 */
import type { ApercuDAventure as Apercu } from './renduDAventure';
import { dessinDeLIcone as icone } from '../../src/hote/icones';
import { apercuDe, esc, type DessinDIcone } from '../kit/kit';
import { medaillon } from './primitives';
import { mention } from './primitives';
import { etiquette } from './primitives';

/** Le signe d'une voie de lanceur `nom` (un Domaine, un dieu), son icône au trait 2 quand c'est un tracé nu ; rien pour une
 *  voie sans signe. */
export function signeDeVoie(signe: { icone: string; teinte: string } | undefined, nom: string): string {
  if (!signe) return '';
  const { trace, svg } = icone(signe.icone);
  return `<i class="signe-de-voie" style="--teinte:${signe.teinte}" aria-label="${esc(nom)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trace ?? svg}</svg></i>`;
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
