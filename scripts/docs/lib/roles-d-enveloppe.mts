/** Les rôles d'enveloppe d'une valeur, et les clés qu'ils portent. */
import { exigeSource } from '../../../src/data/schemas/grammaire/sans-livre.ts';
import { CONCEPTS } from './structures-lexique.mjs';

export type RoleEnveloppe = {
  cible: string | null;
  divergentes: readonly string[];
  typeAttendu?: string;
  /** L'absence de la cible sur une ENTRÉE DE RACINE est elle-même une divergence. */
  requise?: boolean;
  /** Requise sur les seules familles de document citées (`entité`, `table`). */
  requiseSurFamilles?: readonly string[];
  /**
   * Régime déclaré PAR TYPE de document : la mesure ne compte l'absence du rôle que sur les types pour
   * lesquels ce prédicat est vrai. Le prédicat EST celui de la fabrique (`exigeSource`,
   * `src/data/schemas/grammaire/sans-livre.ts`), jamais une liste recopiée.
   */
  requiseSelon?: (type: string) => boolean;
  /**
   * Clé qui SATISFAIT le rôle à la place de la cible : le rôle est alors une ALTERNATIVE, et
   * l'absence de la cible n'est une divergence que si cette clé manque aussi. Cale le lexique sur
   * la grammaire (refine de PROVENANCE de `document`, `src/data/schemas/grammaire/document.ts` :
   * `source` OU `maison`).
   */
  alternative?: string;
  /**
   * La cible se porte sur TOUTES les entrées du groupe, PORTÉE EMBARQUÉE COMPRISE : un groupe qui
   * ne la porte que sur une partie des siennes est une divergence (motif `cible partielle`, détail
   * `portées/entrées`). C'est ce qui rend un rôle mesurable HORS des entrées de racine — `requise`
   * ne regarde que l'absence TOTALE sur une entrée de racine, et un document EMBARQUÉ n'est sommé
   * de rien.
   */
  entiere?: boolean;
};

/**
 * Rôles d'ENVELOPPE d'un document (§2 du doc) : pour chaque rôle, la clé CIBLE (`null` = le rôle
 * n'a pas de forme cible : toute clé qui le porte est une divergence), les clés DIVERGENTES qui le
 * portent sous un autre nom, la classe de type ATTENDUE de la cible, et si l'absence de la cible
 * est elle-même une divergence.
 *
 * Les ABSENCES ne se comptent que sur les ENTRÉES DE RACINE : un document EMBARQUÉ (étape de Flow,
 * rangée de table, modificateur de vent) n'est jamais sommé de porter un `id` ni une `source` — on
 * n'y compte que les clés DIVERGENTES.
 */
export const ROLES_ENVELOPPE: Record<string, RoleEnveloppe> = {
  identité: { cible: 'id', divergentes: ['key', 'nom'], typeAttendu: 'string', requise: true },
  libellé: { cible: 'label', divergentes: ['nom'], typeAttendu: 'string', requiseSurFamilles: ['entité', 'table'] },
  // `titre` est un SECOND champ d'affichage, qui COEXISTE avec le libellé (#1467 L1b V-P7) — d'où son
  // rôle propre. Mesuré : `creatures.json` (490 entrées) et `gods.json` (40) portent `label` ET
  // `titre`, et les deux sont RENDUS — `titre` est le sous-titre de la fiche du Codex (`registry.ts`,
  // specs `gods` et `creatures` : `sub: c.titre`), `label` en est le nom. Les confondre en un seul rôle
  // détruirait un des deux affichages à la migration.
  // Pas de `typeAttendu` : `titre` admet `null` — 437 des 490 entrées de `creatures.json` le portent
  // ainsi (`z.string().nullable()`), l'absence de sous-titre étant un ÉTAT MODÉLISÉ du dataset. Le
  // devenir de ces 437 nuls et des 53 valeurs réelles se tranche en #1541, pas dans le détecteur.
  'sous-titre': { cible: 'titre', divergentes: [] },
  // `effet` et `hint` ne sont pas des divergentes (#1467 L1b V-P2) : le détecteur classe par TYPE,
  // pas par NOM de clé, et ces deux-là ne portent pas de prose.
  //   `jauges.json › facteurs[].effet` = effet de dés signé `{sign, dice}` (`effetSigneSchema`, `src/data/schemas/grammaire/valeurs/des.ts`) ;
  //   `hint` = qualificatif d'affichage d'un marqueur de cargaison
  //     (`CLES_DE_MARQUEUR` de `src/data/schemas/defs/commerce/cargoes.ts`) et aide de saisie d'une règle
  //     optionnelle (`src/data/schemas/defs/regles/reglesOptionnelles.ts`).
  // Les `effet` qui ÉTAIENT des issues ou une clé de registre ont, eux, été migrés (`issue`,
  // `potEffectId`, `ops`) plutôt que retirés de la mesure.
  prose: { cible: 'desc', divergentes: ['texte', 'description'] },
  // Le SECOND porteur de la prose (#1389) : l'entrée ADRESSE le passage du livre au lieu de le
  // recopier. Rôle PROPRE et non une divergence de `prose` : les deux clés sont exclusives par
  // construction (verrou V1, `src/data/schemas/grammaire/prose.ts`) et ne portent pas la même chose
  // — l'une le TEXTE, l'autre son ADRESSE. Aucune donnée ne la porte au commit qui la déclare : la
  // ligne naît pour que la première entrée adressée soit MESURÉE, pas découverte.
  'adresse de prose': { cible: 'descRef', divergentes: [], typeAttendu: 'object' },
  // Un document S'ANNONCE : `type` est posé par la fabrique sur tout document (`CLES_ENVELOPPE`,
  // `src/data/schemas/grammaire/document.ts`), et les documents EMBARQUÉS qui le portent le
  // portent sur TOUTES leurs entrées (`sceneSchema` de `defs-scenes/scene.ts` l'exige des 28 scènes,
  // `customStatblockSchema` de `defs-scenes/communs.ts` du statbloc) — d'où `entiere`, qui met les
  // portées embarquées au dénominateur.
  'type de document': { cible: 'type', divergentes: [], typeAttendu: 'string', requise: true, entiere: true },
  source: { cible: 'source', divergentes: [], typeAttendu: 'object', requise: true, alternative: 'maison', requiseSelon: exigeSource },
  maison: { cible: 'maison', divergentes: [], typeAttendu: 'string' },
  'méta libre': { cible: null, divergentes: ['_source', '_comment', '_doc', '__genere', '__lecture', '__livres'] },
};

/** Toutes les clés recensées d'un rôle, cible comprise (l'ordre du doc : cible d'abord). */
export const clesDuRole = (role: RoleEnveloppe): string[] => [...(role.cible ? [role.cible] : []), ...role.divergentes];

/**
 * Vocabulaire propre des concepts de la strate VALEUR : toutes les clés que leurs signatures et
 * noyaux nomment. Le filtre est sur la STRATE, jamais sur `!resolvables && !listeIdsNus` : cette
 * dérivation-là est celle des concepts CLASSABLES (`CONCEPTS_CLASSABLES`, `classement-des-valeurs.mts`), et
 * les deux ont divergé quand la strate `Document` s'est peuplée (#1633). Ce qui les sépare est
 * mesuré : `tellsDeDocument` (`structures-scan.mts`) compte les clés de CHARGE UTILE hors de ce
 * vocabulaire — y verser les noyaux d'ENVELOPPE (`affaires`, `objets`, `titre`, `kind`…) change le
 * TELL de 44 objets (mesuré 2026-09-01 sur les deux racines : les PIONS de scène
 * `{id, kind, label, pos, ref}`, dont `kind` cesserait de compter comme charge utile). Une clé de
 * noyau d'enveloppe que nomme AUSSI une valeur (`kind`, discriminant de `forme-d-etat`) en est donc
 * retirée.
 * Garde : `src/data/structures-contrat.test.ts`, sonde C.
 */
const NOYAUX_D_ENVELOPPE: ReadonlySet<string> = new Set(CONCEPTS.filter((c) => c.strate === 'Document').flatMap((c) => c.noyau ?? []));
export const CLES_DE_VALEUR: ReadonlySet<string> = new Set(
  CONCEPTS.filter((c) => c.strate === 'Valeur')
    .flatMap((c) => [...c.signatures.flatMap((s) => s.sig.split(',')), ...(c.noyau ?? [])])
    .filter((k) => !NOYAUX_D_ENVELOPPE.has(k)),
);
