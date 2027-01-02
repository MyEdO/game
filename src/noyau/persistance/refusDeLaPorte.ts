import { exigerUnRefus, PROJET_AUTRE_FORMAT } from '../documentDeProjet';
import { cheminLisible, type Faute, type SegmentDeLieu } from '../../data/schemas/validate';
import { t } from '../../i18n';

const PROJET_SANS_NOM = 'ce projet n’a pas de nom';

/**
 * Les gestes qui font passer un document par la porte du projet (`parseProject`), chacun avec le VERBE de son refus et
 * la CONSÉQUENCE qu'il énonce. Un geste qui RELIT un document n'en énonce aucune (`null`) : son verbe la dit, son message
 * tient en une phrase. Un geste qui valide l'état EN COURS de l'auteur énonce ce que son refus
 * empêche et NOMME la faute (#2404).
 */
const GESTES_DE_PORTE = {
  ouverture: { verbe: 'Ouverture refusée', consequence: null },
  export: { verbe: 'Export refusé', consequence: 'ce fichier ne pourrait plus être rouvert' },
  test: { verbe: 'Mise à l’essai refusée', consequence: 'ce projet ne pourrait pas être joué' },
} as const;

/** Geste dont la porte du document peut opposer un refus — union FERMÉE. */
export type GesteDePorte = keyof typeof GESTES_DE_PORTE;

/** Une faute SANS NOM : elle porte sur `id` ou `label` à la racine du document — aucun réglage de
 *  contenu ne sauvera le projet. credo.md:7, 1ʳᵉ phrase. */
const estSansNom = (f: Faute): boolean => f.chemin.length === 1 && (f.chemin[0] === 'id' || f.chemin[0] === 'label');

/** Le lieu d'une faute en mots d'AUTEUR : le champ RACINE sous son LIBELLÉ de document
 *  (`projetDoc.meta`), chaque élément à clé par son libellé (sa clé à défaut). */
function lieuDAuteur(lieu: readonly SegmentDeLieu[]): string {
  return cheminLisible(lieu, element => element.libelle ?? element.cle);
}

/** Le compte des fautes qui suivent la première, à la suite de sa phrase ; vide s'il n'y en a qu'une. */
function autresFautes({ length }: readonly Faute[]): string {
  return length > 1 ? ` ${t('projet.refus.autresFautes', { n: length - 1 })}` : '';
}

/**
 * Ce qu'un refus de la porte dit à l'auteur au geste `geste` — UN traducteur pour tous les gestes, qui lit la CAUSE et
 * les fautes (`ProjetRefuse`), jamais le texte du rapport. Un document fautif à sa RACINE et un projet SANS NOM se
 * disent en mots d'auteur, comme la faute d'un geste qui ne la nomme pas (conséquence `null`). Sinon, la phrase porte la
 * CONSÉQUENCE du refus et OÙ est la première faute ; les suivantes sont COMPTÉES. Toute autre erreur n'est pas un refus
 * de la porte : elle remonte telle quelle.
 */
export function refusDeLaPorteDuProjet(erreur: unknown, geste: GesteDePorte): string {
  exigerUnRefus(erreur);
  const { verbe, consequence } = GESTES_DE_PORTE[geste];
  const autreFormat = consequence === null
    ? `${verbe} : ${PROJET_AUTRE_FORMAT.charAt(0).toLocaleLowerCase('fr')}${PROJET_AUTRE_FORMAT.slice(1)}.`
    : `${verbe} : ${consequence}. ${PROJET_AUTRE_FORMAT}.`;
  if (erreur.cause !== 'schema' || erreur.fautes.some((f) => f.chemin.length === 0)) return autreFormat;
  if (erreur.fautes.some(estSansNom)) return `${verbe} : ${PROJET_SANS_NOM}.`;
  if (consequence === null) return autreFormat;
  const [premiere] = erreur.fautes;
  // Une phrase reprend en MAJUSCULE après le point : `lieuDAuteur` rend un fragment (« Scènes … »),
  // il est donc INTRODUIT au lieu d'être recollé nu derrière la ponctuation.
  return `${verbe} : ${consequence}. Faute : ${lieuDAuteur(premiere.lieu)} — ${premiere.message}${autresFautes(erreur.fautes)}`;
}
