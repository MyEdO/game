/** Les dialogues de la suppression, de la troupe, des fichiers et de la fiche imprimée. MyEdO/game#5817, #7507 */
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
    titre: 'En faire une troupe', fermer,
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
    { nom: 'Importer un fichier', precision: 'Un fichier sorti d’ici, même il y a longtemps.', a: 'importerFichier' },
    { nom: 'Exporter tout', precision: 'Vos personnages ne sont gardés que dans ce navigateur : l’export les sauve ailleurs.', a: 'exporterTout', ...(vide ? { refus: 'Rien à exporter.' } : {}) },
  ]) + rubrique({ texte: esc(theme.nom) }) + segments(theme.valeurs.map(([k, n]) => [k, esc(n)] as const), theme.tenue, `data-a="${esc(theme.a)}"`),
});

/** Ce qui sort la fiche de l'atelier : `papier` (HTML), telle qu'elle s'imprime, ses sorties, et ce qui s'y ajoute de ce qu'a le personnage. */
export const dialogueDeSortie = (papier: string, o: {
  apparence?: boolean; notes?: boolean; bourse: boolean; sortes: (readonly [string, string, boolean])[]; longueurs: readonly (readonly [string, string])[]; longueur: string;
}): Dialogue => ({
  titre: 'Imprimer ou envoyer', fermer,
  corps: `<div class="sortie-de-la-fiche"><div class="papier">${papier}</div><div>${gestes([
    { nom: 'Imprimer', precision: 'Sur papier ou en PDF.', a: 'imprimer' },
    { nom: 'Copier', precision: 'À coller dans Word, un message, un carnet de notes.', a: 'copier' },
    { nom: 'Envoyer à quelqu’un', precision: 'Un fichier à lui transmettre : l’atelier l’importe.', a: 'exporterLaFiche' },
    { nom: 'Exporter pour Foundry', precision: 'Un fichier pour le système Warhammer de Foundry VTT.', a: 'exporterPourFoundry' },
  ])}${rubrique({ texte: 'Y ajouter' })}<div class="barre">${o.apparence === undefined ? '' : coche('Apparence', 'data-a="apparenceDansLEncadre"', o.apparence)}${
    o.notes === undefined ? '' : coche('Notes du MJ', 'data-a="notesDansLEncadre"', o.notes)}${coche('Bourse', 'data-a="bourseDansLEncadre"', o.bourse)}</div>${
    o.sortes.length ? `${rubrique({ texte: 'Décrire' })}<div class="barre">${o.sortes.map(([k, n, oui]) => coche(n, `data-a="descriptionDe" data-k="${esc(k)}"`, oui)).join('')}</div>${
      segments(o.longueurs.map(([k, n]) => [k, esc(n)] as const), o.longueur, 'data-a="longueur"')}` : ''}</div></div>`,
});

export const dialogueDImpression = (texte: string): Dialogue => ({ titre: 'Imprimer', fermer, corps: `<p>${esc(texte)}</p>` });
/** Le texte que le navigateur a refusé de copier. */
export const dialogueDeCopie = (texte: string): Dialogue => ({
  titre: 'Copier', fermer, corps: `<p>Ce navigateur refuse la copie : le texte est sélectionné ci-dessous, copiez-le.</p>${champ('', 'readonly aria-label="Le texte à copier"', { valeur: texte, nature: 'lignes' })}`,
});
