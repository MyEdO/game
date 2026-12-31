/** Les vocabulaires que la grammaire nomme. */
import { DEFS_DE_DOCUMENT } from './data/schemas/validate';
import { OP_DEFS } from './data/schemas/grammaire/mecanique/opsRecursives';
import { descendre } from './data/schemas/grammaire/descente';
import { valeursDe } from './data/schemas/grammaire/meta';
import { IDS_PAR_ESPACE } from './data/_ids.generated';
import { RESOLVER_OWNER } from './engine/activities';
import { GATES_D_ACTION, MODES_DE_CIBLAGE, PORTEES_D_INTENTION, RUNS_D_ACTION, SELECTEURS_D_ACTION } from './data/schemas/defs/combat/actions';

/** Les ids AUTHORÉS des deux racines, tels que `npm run gen` les relève — la référence qui dit d'un
 *  vocabulaire qu'il ÉNUMÈRE des entités plutôt qu'un univers de mots. */
const IDS_CONNUS: ReadonlySet<string> = new Set(Object.values(IDS_PAR_ESPACE).flat());

/** Les IDs des registres d’actions (#4056) gardent l’ordre de leurs options dans le schéma. */
export const VOCABULAIRES_DES_REGISTRES_D_ACTIONS: ReadonlySet<string> = new Set(
  [GATES_D_ACTION, SELECTEURS_D_ACTION, RUNS_D_ACTION, PORTEES_D_INTENTION, MODES_DE_CIBLAGE].map((ids) => ids.join('|')),
);

/** Les résolveurs d’Activité sont des IDs de registre dont l’ordre diffère entre moteur et schéma. */
export const cleDesResolveurs = (ids: readonly string[]): string => ids.slice().sort().join('|');
export const REGISTRE_DES_RESOLVEURS = cleDesResolveurs(Object.keys(RESOLVER_OWNER));

/**
 * Un vocabulaire d'IDS ne se nomme JAMAIS : ses options sont les ids d'un dataset, dont le nom FR est
 * déjà porté par l'entrée référencée — le redéclarer en ferait une SECONDE vérité. Il se DÉRIVE (jamais
 * une liste tenue à la main) : toutes ses options sont des ids authorés (`IDS_PAR_ESPACE`,
 * émis par `npm run gen`), là où un vocabulaire de mots (`action`, `free`,
 * `charge`) n'en est aucun.
 */
export const estVocabulaireDIds = (options: readonly string[]): boolean => options.every((o) => IDS_CONNUS.has(o));

/**
 * Compte de NŒUDS distincts (par identité) qui portent un vocabulaire : combien le NOMMENT, combien
 * restent MUETS. L'agrégation par OU d'origine BLANCHISSAIT les jumeaux : un seul nœud nommé suffisait
 * à déclarer le vocabulaire couvert, pendant que ses jumeaux `z.enum` rendaient un `select` ANONYME
 * qu'aucun stock ne suivait (mesuré #1694 : `physique|mentale`, 1 nommé pour 2 muets).
 */
type CompteDeNoeuds = { nommes: number; muets: number };

/** Vocabulaires ATTEINTS depuis des schémas donnés : clé = les options dans leur ordre. Jouable sur une
 *  COPIE du registre (contrôle positif), jamais seulement sur `DEFS_DE_DOCUMENT`. */
export function vocabulairesDe(schemas: readonly unknown[]): Map<string, CompteDeNoeuds> {
  const vus = new Map<string, CompteDeNoeuds>();
  descendre(schemas, ({ noeud, def }) => {
    if (def.type !== 'enum') return;
    const cle = Object.values(def.entries as Record<string, string>).join('|');
    const compte = vus.get(cle) ?? { nommes: 0, muets: 0 };
    if (valeursDe(noeud) !== undefined) compte.nommes += 1;
    else compte.muets += 1;
    vus.set(cle, compte);
    return 'elaguer';
  });
  return vus;
}

/** Le registre des documents ET les payloads d'`OP_DEFS` : un payload d'op est lu par un raffinement de
 *  `gameOpSchema` (`grammaire/descente.ts › enfantsDe`), que la descente d'un document ne traverse pas. */
export const vocabulairesDuRegistre = (): Map<string, CompteDeNoeuds> =>
  vocabulairesDe([...DEFS_DE_DOCUMENT.map((d) => d.schema), ...Object.values(OP_DEFS)]);

/** Les vocabulaires qu'un `enumNomme` nomme DÉJÀ et qui gardent un jumeau MUET — doctrine
 *  « un enum = une const nommée au module qui le porte » (#1694). */
export const jumeauxMuets = (vocabulaires: Map<string, CompteDeNoeuds>): string[] =>
  [...vocabulaires]
    .filter(([, c]) => c.nommes >= 1 && c.muets > 0)
    .map(([cle, c]) => `${cle} (${c.nommes} nommé(s), ${c.muets} muet(s))`)
    .sort();
