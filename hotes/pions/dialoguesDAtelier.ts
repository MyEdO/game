/** Les dialogues de la suppression, de la troupe et de la fiche du Codex. MyEdO/game#5817, #7507 */
import type { dialogue } from '../kit/dialogues';
import { esc, plaque } from '../kit/kit';
import { champ } from '../kit/saisies';
import { pluriel } from '../kit/textes';
import { coche } from './saisieDAtelier';

const fermer = 'data-a="fermerDialogue"';
/** Les données d'un dialogue du kit. */
export type Dialogue = Parameters<typeof dialogue>[0];

/** Confirme la suppression des personnages `noms`, qui sont les choisis ou celui de la fiche (`cible`). */
export function dialogueDeSuppression(noms: readonly string[], cible: 'selection' | 'fiche'): Dialogue {
  const [seul] = noms;
  return {
    titre: `Supprimer ${noms.length > 1 ? pluriel(noms.length, 'personnage') : seul} ?`, fermer,
    corps: `${noms.length > 1 ? `<p>${esc(noms.join(', '))}</p>` : ''}<p>Rien ne le défait. Les exemplaires déjà posés dans une rencontre y restent.</p>`,
    pied: plaque('Annuler', fermer) + plaque('Supprimer', `data-a="confirmerSuppression" data-k="${cible}"`, { armee: true }),
  };
}

interface Troupe {
  nombre: number;
  nomsDifferents: boolean;
  varies: boolean;
}

export function dialogueDeTroupe(v: Troupe): Dialogue {
  return {
    titre: 'Garder en troupe', fermer,
    corps: [
      champ('Nombre', 'data-a="troupeNombre" min="2" max="30"', { valeur: String(v.nombre), nature: 'nombre' }),
      `<div class="barre">${coche('Noms différents', 'data-a="troupeNoms"', v.nomsDifferents)}${coche('Profils variés', 'data-a="troupeVaries"', v.varies)}</div>`,
    ].join(''),
    pied: plaque('Garder la troupe', 'data-a="garderLaTroupe"', { armee: true }),
  };
}

export const dialogueDImpression = (texte: string): Dialogue => ({ titre: 'Imprimer', fermer, corps: `<p>${esc(texte)}</p>` });
/** Le texte que le navigateur a refusé de copier. */
export const dialogueDeCopie = (texte: string): Dialogue => ({
  titre: 'Copier', fermer, corps: `<p>Copie refusée par ce navigateur : le texte est sélectionné ci-dessous, faites Ctrl+C.</p>${champ('', 'readonly aria-label="Le texte à copier"', { valeur: texte, nature: 'lignes' })}`,
});
export const dialogueDuCodex = (fiche: string): Dialogue => ({ titre: 'Fiche', fermer, corps: fiche || '<p class="message">Aucune fiche au Compendium.</p>' });
