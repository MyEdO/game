/**
 * RÉFÉRENCES QUE RIEN NE JUGE (#1463) : une chaîne libre du schéma dont une valeur est l'id d'une entrée, et que le parse
 * du document admet encore une fois remplacée par un id qui n'existe nulle part ; une Spécialisation de catalogue absente
 * de ce catalogue.
 */
import { IDS_PAR_ESPACE } from './_ids.generated';
import type { Catalogue } from './schemas/catalogue/catalogue';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { auPlusProcheAncetre, coDescendre, defDe, type PointDeDonnee } from './schemas/grammaire/descente';
import { declarationDeFeuilleDeSpec, espaceDe, estFeuilleDId, porteeDeLaFeuille, type TypeEntite } from './schemas/grammaire/ref';
import type { SchemaDef } from './schemas/types';
import { auChemin } from '../lib/objet.mjs';

export interface DocumentAJuger { readonly file: string; readonly schema: SchemaDef['schema']; readonly donnee: unknown; readonly cat: Catalogue }

/** Les champs dont une valeur égale un id sans désigner d'entrée, ou qu'une autre garde juge. */
export const CHAMPS_SANS_REFERENCE: ReadonlySet<string> = new Set([
  // L'identité que l'élément se donne.
  'id',
  'label',
  // Les adresses de la prose, jugées par `folio-line-align`.
  'sec',
  // Le vocabulaire que la règle se donne.
  'options',
  // Une spécialisation laissée ouverte : jugée par `specsHorsCatalogue`.
  'choix',
  // Un milieu tel que le livre l'imprime.
  'environments',
  // Les syllabes d'un nom.
  'firstNameMiddles',
  'lastNameEndings',
  // L'offre d'un établissement que prend une réponse : jugée par `validateScene`.
  'offre',
  // Le profil d'une compagnie de départ, que le jeu déclare : jugé au lancement (`departProfilInconnu`).
  'profil',
  // Le nom d'un fait que la campagne retient, et l'expression qui le relit : jugés par `drapeau-lu-produit`.
  'flag',
  'expr',
]);

const FANTOME = 'fantome-que-nul-catalogue-ne-porte';
const ESPACES = Object.entries(IDS_PAR_ESPACE as Readonly<Record<string, readonly string[]>>).filter(([e]) => !e.includes('!libellés') && !e.startsWith('vocabulaire:'));
const IDS: ReadonlySet<string> = new Set(ESPACES.flatMap(([, ids]) => ids));
const SPECS = new Map(ESPACES.map(([e, ids]) => [e, new Set(ids)] as const));
const TYPES_A_SPEC = ['skill', 'talent', 'trait'] as const satisfies readonly TypeEntite[];

const specsDe = (type: TypeEntite, id: string) => SPECS.get(`${espaceDe(type)}#[${id}].specs`);
const cheminLu = (chemin: readonly (string | number)[]) => chemin.map((c) => (typeof c === 'number' ? '[]' : c)).join('.');

/** Le nom du champ qui porte `p`, son tableau compris. */
const nomDuChamp = (p: PointDeDonnee) => String(p.chemin.filter((c) => typeof c === 'string').pop());

/** `p` n'est lu que par des chaînes sans déclaration de cible, ni au catalogue ni au projet (`porteeDeLaFeuille`). */
const estChaineLibre = ({ noeuds }: PointDeDonnee) =>
  noeuds.length > 0 && noeuds.every((n) => defDe(n)?.type === 'string' && !estFeuilleDId(n) && !porteeDeLaFeuille(n) && !declarationDeFeuilleDeSpec(n));

/** `donnee` où la valeur de `chemin` est le fantôme ; seule l'entrée atteinte d'une racine-liste, si `seule`. */
function fantome(donnee: unknown, chemin: readonly (string | number)[], seule: boolean): unknown {
  const lu = seule ? [0, ...chemin.slice(1)] : chemin;
  const copie = structuredClone(seule ? [(donnee as readonly unknown[])[chemin[0] as number]] : donnee) as Record<string | number, unknown>;
  const porteur = auChemin(copie, lu.slice(0, -1)) as Record<string | number, unknown>;
  porteur[lu[lu.length - 1]!] = FANTOME;
  return copie;
}

/** Les chemins de `documents` dont une valeur est un id du catalogue et que rien ne juge. */
export function referencesNonJugees(documents: readonly DocumentAJuger[]): string[] {
  const non: string[] = [];
  for (const { file, schema, donnee, cat } of documents) {
    const vus = new Set<string>();
    const juge = (essai: unknown) => parserSousCatalogue(schema, essai, cat).success;
    if (!juge(donnee)) throw new Error(`${file} : le document ne passe pas son propre schéma.`);
    const liste = Array.isArray(donnee);
    coDescendre(schema, donnee, (p) => {
      if (typeof p.valeur !== 'string' || !IDS.has(p.valeur) || !estChaineLibre(p)) return;
      const nom = nomDuChamp(p);
      if (CHAMPS_SANS_REFERENCE.has(nom)) return;
      const chemin = cheminLu(p.chemin);
      if (vus.has(chemin)) return;
      vus.add(chemin);
      if (liste && juge([donnee[p.chemin[0] as number]]) && !juge(fantome(donnee, p.chemin, true))) return;
      if (juge(fantome(donnee, p.chemin, false))) non.push(`${file} › ${chemin} (« ${p.valeur} »)`);
    });
  }
  return non;
}

/** Les Spécialisations de `documents` absentes du catalogue de leur entrée, qui en porte un, `‹id›:‹spec›`. */
export function specsHorsCatalogue(documents: readonly DocumentAJuger[]): string[] {
  const hors = new Set<string>();
  const juge = (id: string, spec: string, catalogues: readonly (ReadonlySet<string> | undefined)[]) => {
    const lus = catalogues.filter((c) => c !== undefined);
    if (lus.length && !lus.some((c) => c.has(spec))) hors.add(`${id}:${spec}`);
  };
  for (const { schema, donnee } of documents) {
    coDescendre(schema, donnee, (p) => {
      if (typeof p.valeur !== 'string') return;
      const declaree = p.noeuds.map(declarationDeFeuilleDeSpec).find((d) => d !== undefined);
      if (declaree) return juge(declaree.id, p.valeur, [specsDe(declaree.type, declaree.id)]);
      const id = auPlusProcheAncetre(p, (o) => o.id);
      if (['spec', 'choix'].includes(nomDuChamp(p)) && typeof id === 'string' && p.noeuds.some((n) => defDe(n)?.type === 'string')) juge(id, p.valeur, TYPES_A_SPEC.map((t) => specsDe(t, id)));
    });
  }
  return [...hors].sort();
}
