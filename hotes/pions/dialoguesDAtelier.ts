/** Les dialogues de la suppression, de la troupe et de la fiche du Codex. MyEdO/game#5817, #7507 */
import { dialogue } from '../kit/dialogues';
import { esc, plaque } from '../kit/kit';
import { champ, listeAChoisir } from '../kit/saisies';
import { pluriel } from '../kit/textes';
import { coche, COCHE, type ListeDAtelier } from './saisieDAtelier';

const fermer = 'data-a="fermerDialogue"';

/** Confirme la suppression des personnages `noms`, qui sont les choisis ou celui de la fiche (`cible`). */
export function dialogueDeSuppression(noms: readonly string[], cible: 'selection' | 'fiche'): string {
  const [seul] = noms;
  return dialogue({
    titre: `Supprimer ${noms.length > 1 ? pluriel(noms.length, 'personnage') : seul} ?`, fermer,
    corps: `${noms.length > 1 ? `<p>${esc(noms.join(', '))}</p>` : ''}<p>Rien ne le défait. Les exemplaires déjà posés dans une rencontre y restent.</p>`,
    pied: plaque('Annuler', fermer) + plaque('Supprimer', `data-a="confirmerSuppression" data-k="${cible}"`, { armee: true }),
  });
}

interface Troupe {
  rencontres: ListeDAtelier;
  attente: string;
  nombre: number;
  rencontre: string;
  nomsDifferents: boolean;
  varies: boolean;
}

export function dialogueDeTroupe(v: Troupe): string {
  return dialogue({
    titre: 'Garder en troupe', fermer,
    corps: [
      champ('Nombre', 'data-a="troupeNombre" min="2" max="30"', { valeur: String(v.nombre), nature: 'nombre' }),
      listeAChoisir(v.rencontres, v.rencontre, 'data-a="troupeRencontre"', { libelle: 'Rencontre', coche: COCHE, attente: v.attente, libre: true }),
      `<div class="barre">${coche('Noms différents', 'data-a="troupeNoms"', v.nomsDifferents)}${coche('Profils variés', 'data-a="troupeVaries"', v.varies)}</div>`,
    ].join(''),
    pied: plaque('Garder la troupe', 'data-a="garderLaTroupe"', { armee: true }),
  });
}

export const dialogueDImpression = (texte: string) => dialogue({ titre: 'Imprimer', fermer, corps: `<p>${esc(texte)}</p>` });
export const dialogueDuCodex = (fiche: string) => dialogue({ titre: 'Fiche', fermer, corps: fiche || '<p class="message">Aucune fiche au Compendium.</p>' });
