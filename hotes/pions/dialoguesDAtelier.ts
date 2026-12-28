/** Les dialogues de la suppression, de la troupe, des fichiers et de la fiche du Codex. MyEdO/game#5817, #7507 */
import type { dialogue } from '../kit/dialogues';
import { esc, plaque } from '../kit/kit';
import { ligneDeListe } from '../kit/listes';
import { champ, segments, type ReglageDePage } from '../kit/saisies';
import { pluriel, rubrique } from '../kit/textes';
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

/** Des gestes l'un sous l'autre, chacun ce qu'il fait ; `refus` ferme le sien. */
const gestes = (liste: readonly { nom: string; precision: string; a: string; refus?: string }[]): string => liste.map(({ nom, precision, a, refus }) =>
  ligneDeListe({ nom, precision, refus, attrs: refus ? 'role="button" aria-disabled="true"' : `role="button" tabindex="0" data-a="${a}"` })).join('');

/** Les fichiers de l'atelier et son thème ; `vide` : rien n'est gardé. */
export const dialogueDesFichiers = ({ vide, theme }: { vide: boolean; theme: ReglageDePage }): Dialogue => ({
  titre: 'Fichiers et thème', fermer,
  corps: gestes([
    { nom: 'Importer un fichier', precision: 'Ajoute les personnages et les rencontres d’un export de l’atelier.', a: 'importerFichier' },
    { nom: 'Exporter tout', precision: 'Tout est gardé dans ce navigateur seulement : un export le retrouve ailleurs.', a: 'exporterTout', ...(vide ? { refus: 'Rien à exporter.' } : {}) },
    { nom: 'Convertir un export v1', precision: 'Un fichier de l’ancien atelier.', a: 'convertirFichier' },
  ]) + rubrique({ texte: esc(theme.nom) }) + segments(theme.valeurs.map(([k, n]) => [k, esc(n)] as const), theme.tenue, `data-a="${esc(theme.a)}"`),
});

/** Ce qui sort la fiche de l'atelier. */
export const dialogueDeSortie = (): Dialogue => ({
  titre: 'Imprimer ou copier', fermer,
  corps: gestes([
    { nom: 'Imprimer', precision: 'Sa fiche seule, à la taille d’une page.', a: 'imprimer' },
    { nom: 'Copier pour Word', precision: 'Avec sa mise en forme, pour Word ou Google Docs.', a: 'copierPourWord' },
    { nom: 'Copier le texte', precision: 'Sans mise en forme.', a: 'copierTexte' },
    { nom: 'Copier en Markdown', precision: 'Pour un wiki ou un carnet de notes.', a: 'copierMarkdown' },
    { nom: 'Exporter pour Foundry', precision: 'Un fichier pour le système Warhammer de Foundry VTT.', a: 'exporterPourFoundry' },
  ]),
});

export const dialogueDImpression = (texte: string): Dialogue => ({ titre: 'Imprimer', fermer, corps: `<p>${esc(texte)}</p>` });
/** Le texte que le navigateur a refusé de copier. */
export const dialogueDeCopie = (texte: string): Dialogue => ({
  titre: 'Copier', fermer, corps: `<p>Copie refusée par ce navigateur : le texte est sélectionné ci-dessous, faites Ctrl+C.</p>${champ('', 'readonly aria-label="Le texte à copier"', { valeur: texte, nature: 'lignes' })}`,
});
export const dialogueDuCodex = (fiche: string): Dialogue => ({ titre: 'Fiche', fermer, corps: fiche || '<p class="message">Aucune fiche au Compendium.</p>' });
