// SONDE des structures OBSERVÉES dans la donnée — moteur de mesure partagé par le générateur
// `scripts/docs/build-structures.mts` et la garde `src/data/structures-contrat.test.ts`.
// Uniquement des mesures : l'affichage vit dans le générateur, le stock dans `scripts/guards/lib/structuresStock.mjs`.
//
// Deux RACINES de documents : `src/data`, déclarée UNE fois (`RACINE_DES_DONNEES`), et les paquets de scène, le corpus que
// l'appelant passe, le contenu du commun par défaut (`paquetsDuCommun`), rangés sous `RACINE_DES_PAQUETS`.
// Les JSON sont lus UNE fois par run ; toutes les passes ci-dessous travaillent en mémoire.
//
// LE CŒUR EST L'INDEX DES IDS, SCOPÉ PAR DATASET (`id → Set<dataset>`) : la résolution se mesure
// PAR SITE `(dataset, champ, clé)`, jamais par chaîne globale. Cinq passes, dans cet ordre
// (l'ordre est un angle mort déclaré) :
//   1. INDEX RACINE   — l'identité de chaque entrée de racine (`id`/`key`/`nom`, ou la clé du record) : `id → Set<dataset>`.
//   2. SITES          — pour chaque site `(dataset, champ, clé)`, combien de ses valeurs résolvent
//      et vers QUELS datasets. Cible(s) MAJORITAIRE(S) = celles qui couvrent ≥ 50 % des valeurs
//      résolvantes du site ; une valeur qui ne résout que hors d'elles est AMBIGUË.
//   3. DOCUMENTS EMBARQUÉS — objet à clé d'identité, hors des sites GameOp et Condition et des porteurs d'op.
//      Le scan distingue le document de la référence par les TELLS et par la résolution majoritaire du SITE.
//      Leurs ids complètent l'index. C'est le SITE qui tranche, jamais la seule valeur : un id de
//      spécialisation qui collisionne avec l'id d'une carrière ne fait pas d'un `{id,label}` une
//      référence — et les tells (`label` + `source`, ou `label` + charge utile) passent avant lui.
//   4. SITES, RE-MESURÉS sur l'index complété par la passe 3 (les pions de scène sont indexés
//      AVANT que `members {entityId}` ne soit résolu).
//   5. MESURE — occurrences de référence, formes de valeur, ops, enveloppe, orphelines, ambiguës.
import { z } from 'zod';
import { parUnitesDeCode } from '../../guards/lib/lister.mjs';
import { typeDuDocument } from '../../guards/lib/proseInline.mjs';
import { defsDeDocument } from './slots-registre.mjs';
import { choixDeclares, choixDesPayloadsDOp, introspecterDefs } from './zod-introspect.mjs';
import { OP_DEFS } from '../../../src/data/schemas/grammaire/mecanique/opsRecursives';
import { IDS_PAR_ESPACE } from '../../../src/data/_ids.generated';
import { collectionsDesDocuments } from '../../../src/data/schemas/grammaire/collection-cle';
import { carteDuRecord, lireCleDEspace } from '../../../src/data/schemas/grammaire/cle-d-espace';
import { coDescendre } from '../../../src/data/schemas/grammaire/descente';
import { declarationProseNommee } from '../../../src/data/schemas/grammaire/prose';
import type { SchemaDef } from '../../../src/data/schemas/types';
import { TYPES, espaceDe, type TypeEntite } from '../../../src/data/schemas/grammaire/ref';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import {
  CLES_DE_SPECIALISATION,
  CLES_IDENTITE,
  CLES_PROSE_SANS_REFERENCE,
  estCleScopee,
  CLES_RESERVEES,
  CONCEPTS,
  CONCEPT_REFERENCE,
  GRAPHIE_REFERENCE,
  GRAPHIES_ENVELOPPANTES,
  RX_CLE_REFERENCE,
  signature,
  type Concept,
  type IdConceptPose,
} from './structures-lexique.mjs';
import { CLES_DE_VALEUR } from './roles-d-enveloppe.mjs';
import { estObjet } from '../../../src/lib/objet.mjs';
import {
  candidatsStructurels,
  chargeRecord,
  classeDeType,
  type Classement,
  classerValeur,
  CONCEPT_PROSE_NOMMEE,
  designeUneEntite,
  type Document,
  inc,
  lireDocuments,
  natureParametre,
  normaliserLibelle,
  porteSesBornes,
  regimeEntrees,
  regimePrix,
  signatureProjetee,
  statutDe,
} from './classement-des-valeurs.mjs';
import {
  clesPortees,
  type EntreePartielleEmbarquee,
  entreesPartiellesEmbarquees,
  identiteDe,
  mecaniquesDesObjets,
  type Obj,
  parcourir,
  posesDesObjets,
  typesDesRefsTypees,
} from './poses-et-mecaniques.mjs';
import type {
  AutrePorteurDOp,
  CleNiveau1,
  Collision,
  DocumentObserve,
  FormeObservee,
  GroupeEnveloppe,
  Homonyme,
  OccurrenceDeReference,
  OpObservee,
  Parametre,
  ReferencesParPorteur,
  ResolutionAmbigue,
  SignatureOrpheline,
} from './formes-observees.mjs';
import { mesurerEnveloppe } from './enveloppe-mesuree.mjs';

const ajouteCle = (cles: Map<string, CleNiveau1>, k: string, v: unknown) => {
  if (!cles.has(k)) cles.set(k, { cle: k, n: 0, parClasse: [] });
  const e = cles.get(k)!;
  e.n += 1;
  const classe = classeDeType(v);
  const vue = e.parClasse.find((c) => c.classe === classe);
  if (vue) vue.n += 1;
  else e.parClasse.push({ classe, n: 1 });
};
const trieCles = (cles: Map<string, CleNiveau1>): CleNiveau1[] =>
  [...cles.values()]
    .sort((a, b) => parUnitesDeCode(a.cle, b.cle))
    .map((c) => ({ ...c, parClasse: [...c.parClasse].sort((a, b) => parUnitesDeCode(a.classe, b.classe)) }));

/**
 * Graphies dont la valeur n'est PAS un id (objet enveloppé, texte narratif) : un objet dont la
 * signature n'est faite QUE de celles-là est une forme de référence même quand rien ne résout —
 * `{wildcard:{…}}`, `{texte:"…"}` (#1463).
 */
const GRAPHIES_SANS_ID: ReadonlySet<string> = new Set<string>([...GRAPHIES_ENVELOPPANTES, 'texte']);

/** Clés d'ENVELOPPE d'un document : elles ne comptent pas comme charge utile dans les tells. */
const CLES_HORS_CHARGE: ReadonlySet<string> = new Set<string>([
  ...CLES_IDENTITE,
  ...CLES_PROSE_SANS_REFERENCE,
  'desc',
  'source',
  'texte',
]);

/**
 * Mesure OBSERVÉE sur les deux racines.
 * @param root racine absolue du dépôt
 * @param defs les defs des documents, keyés par BASENAME (`defsDeDocument`) : leur famille déclarée
 *   (`introspecterDefs`) donne le RÉGIME D'ENTRÉES, et la co-descente de leur schéma
 *   (`collectionsDesDocuments`) les COLLECTIONS À CLÉ déclarées. Un document sans def est classé par
 *   sa racine JSON.
 * @param choixDeclares nom de document → clé → littéraux d'enum déclarés par son schéma zod
 *   (`choixDeclares`) : une clé dont la valeur est l'un d'eux est un DISCRIMINANT, jamais une
 *   référence. Absente = aucune fermeture d'enum — repli sans population depuis #1466 L1a.
 * @param choixDesOps op → champ du payload → littéraux d'enum que ce champ déclare
 *   (`choixDesPayloadsDOp`, #2818) : sur un objet qui porte `op: X`, la clé `k` dont la valeur est l'un
 *   d'eux n'ouvre pas de référence. Absente = aucun payload fermé.
 * @param paquets les paquets de scène mesurés, chemins relatifs à `root` (`listerDocuments`).
 */
export function scannerDonnees(
  root: string,
  defs: readonly SchemaDef[],
  choixDeclares: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>> = new Map(),
  choixDesOps: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>> = new Map(),
  paquets?: readonly string[],
) {
  const { docs, brutParDocument, brutParNom } = lireDocuments(root, paquets);
  const famillesDeclarees = new Map(introspecterDefs(defs).map((d) => [d.file, d.famille]));
  /** Les COLLECTIONS À CLÉ déclarées au schéma, par la co-descente des objets PARSÉS ci-dessus. */
  const collections = collectionsDesDocuments(defs, brutParNom);
  const poses = posesDesObjets(defs, brutParNom);
  const mecaniques = mecaniquesDesObjets(defs, brutParNom);
  // La co-descente rapproche la déclaration PROSES_NOMMEES du même objet que parcourirDocument, sur tout document dont
  // un def déclare le schéma (clé racine + fichier).
  const prosesNommees = new WeakSet<object>();
  if (CONCEPT_PROSE_NOMMEE) {
    const cleDuSchema = (racine: string, fichier: string) => `${racine}/${fichier}`;
    const schemasDeclares = new Map(defs.map((d) => [cleDuSchema(d.root, d.file), d.schema]));
    for (const d of docs) {
      const schema = schemasDeclares.get(cleDuSchema(d.racine, d.nom));
      if (!schema) continue;
      coDescendre(schema, brutParDocument.get(d.chemin), ({ noeuds, valeur }) => {
        if (!estObjet(valeur)) return;
        for (const noeud of noeuds) {
          const declaration = declarationProseNommee(noeud);
          if (!declaration || !(noeud instanceof z.ZodType)) continue;
          if (declaration.presence === 'optionnel' && !Object.prototype.hasOwnProperty.call(valeur, declaration.champ)) continue;
          if (!parserSousCatalogue(noeud, valeur, catalogueDuProcessus()).success) continue;
          prosesNommees.add(valeur);
          break;
        }
      });
    }
  }
  /** Cartes des collections `record` : un objet que le schéma DÉCLARE collection à clé n'est jamais hors
   *  strate — exclu des orphelines et des invisibles APRÈS le classement, qui reste entier. */
  const cartesDeRecord = new Set<object>(
    collections.flatMap((c) => {
      const carte = c.marque.forme === 'record' ? carteDuRecord(c.marque, c.valeur) : undefined;
      return estObjet(carte) ? [carte] : [];
    }),
  );
  /** Objets qui sont une entrée PARTIELLE d'un document D → leur fiche : mesurés comme entrées de D. */
  const reperes = entreesPartiellesEmbarquees(brutParNom, defs) as ReadonlyMap<Obj, EntreePartielleEmbarquee>;
  /** Le type que nomme chaque valeur de `type` d'une référence typée déclarée (`typesDesRefsTypees`). */
  const typesNommes = typesDesRefsTypees(defs);
  const partiellesParNom = new Map<string, Obj[]>();
  for (const [o, { document: nom }] of reperes) partiellesParNom.set(nom, [...(partiellesParNom.get(nom) ?? []), o]);

  // --- passe 1 : régime, entrées de racine, INDEX DES IDS -------------------
  type Prepare = Document & {
    brut: unknown;
    racineJson: string;
    familleDeclaree: string;
    regime: 'elements' | 'valeurs' | 'racine';
    entrees: Obj[];
    /** Ses entrées PARTIELLES embarquées dans d'autres documents (`entreesPartiellesEmbarquees`) : des
     *  entrées pour le classement (`racineEntrees`), hors des comptes d'entrées et de l'enveloppe. */
    partielles: Obj[];
    racineEntrees: Set<Obj>;
    famille: string;
  };
  const index = new Map<string, Set<string>>();
  const ajouteIndex = (id: string, dataset: string) => {
    if (!index.has(id)) index.set(id, new Set());
    index.get(id)!.add(dataset);
  };
  const prepares: Prepare[] = docs.map((doc) => {
    const brut = brutParDocument.get(doc.chemin);
    const racineJson = Array.isArray(brut) ? 'array' : estObjet(brut) ? 'object' : classeDeType(brut);
    const familleDeclaree = famillesDeclarees.get(doc.nom) ?? '';
    const regime = regimeEntrees(brut, familleDeclaree || undefined);
    /** En régime `valeurs`, la carte clé→valeur vit sous `entries` dès que le record est enveloppé. */
    const charge = regime === 'valeurs' ? chargeRecord(brut) : brut;
    const brutes: unknown[] =
      regime === 'elements'
        ? Array.isArray(brut)
          ? brut
          : []
        : regime === 'valeurs'
          ? Object.values((charge ?? {}) as object)
          : estObjet(brut)
            ? [brut]
            : [];
    const entrees = brutes.filter(estObjet);
    if (regime === 'valeurs') for (const k of Object.keys((charge ?? {}) as object)) ajouteIndex(k, doc.nom);
    else for (const e of entrees) { const ident = identiteDe(e); if (ident) ajouteIndex(ident.valeur, doc.nom); }
    const portePlage = entrees.filter((e) => {
      const r = e.range;
      return (estObjet(r) && porteSesBornes(r, ['min', 'max'])) || porteSesBornes(e, ['min', 'max']);
    }).length;
    const famille =
      regime === 'valeurs' ? 'record' : regime === 'racine' ? 'config' : portePlage * 2 >= entrees.length && entrees.length ? 'table' : 'entité';
    const partielles = partiellesParNom.get(doc.nom) ?? [];
    return { ...doc, brut, racineJson, familleDeclaree, regime, entrees, partielles, racineEntrees: new Set([...entrees, ...partielles]), famille };
  });
  const nomsPrepares = new Set(prepares.map((p) => p.nom));
  for (const nom of partiellesParNom.keys())
    if (!nomsPrepares.has(nom)) throw new Error(`entrées partielles embarquées de ${nom}, document absent du corpus scanné.`);

  /**
   * Parcours d'un document : son JSON, puis ses entrées partielles embarquées ailleurs ; un objet
   * repéré (`reperes`) n'est jamais parcouru par son hôte, seulement par le document dont il est une
   * entrée.
   */
  const parcourirDocument = (p: Prepare, visite: (o: Obj, champ: string, chemin: string, dansTableau: boolean) => void) => {
    const saute = (o: Obj) => reperes.has(o);
    parcourir(p.brut, visite, saute);
    for (const e of p.partielles) parcourir(e, visite, saute);
  };

  /**
   * Libellés d'entité, normalisés, SCOPÉS PAR DATASET (`libellé → Set<dataset>`) : c'est ce qui
   * permet de dire vers QUEL dataset un `{texte}` résout, donc de le confronter aux cibles
   * majoritaires de son site (#1463 L0, forme `texte (résolvable)`).
   */
  const libelles = new Map<string, Set<string>>();
  for (const p of prepares)
    parcourirDocument(p, (o) => {
      if (typeof o.label !== 'string' || !o.label.trim()) return;
      const k = normaliserLibelle(o.label);
      if (!libelles.has(k)) libelles.set(k, new Set());
      libelles.get(k)!.add(p.nom);
    });

  /**
   * La clé OUVRE-T-ELLE une référence ? Non pour une clé de PROSE, non pour une clé de
   * `CLES_DE_SPECIALISATION` (même règle que les cases de `inscrireReference` ; #1904), non quand la
   * valeur est un LITTÉRAL D'ENUM du schéma du document (un discriminant `kind`/`type`/`op`… n'est pas
   * une FK), ni pour le discriminant `op` d’une GameOp validée sur le schéma de son site (#1902),
   * ni quand le payload d’une op déclare cette valeur à cette clé (`choixDesOps`, #2818).
   */
  const ouvreReference = (dataset: string, porteur: Obj, k: string, v: string): boolean =>
    !(CLES_PROSE_SANS_REFERENCE as readonly string[]).includes(k) &&
    !CLES_DE_SPECIALISATION.has(k) &&
    !estCleScopee(k) &&
    !choixDeclares.get(dataset)?.get(k)?.has(v) &&
    !(k === 'op' && mecaniques.get(porteur) === 'op') &&
    !(typeof porteur.op === 'string' && choixDesOps.get(porteur.op)?.get(k)?.has(v));

  /** L'espace que NOMME le `type` d'une référence TYPÉE (`{ id, type }`, `refTypee` de
   *  `grammaire/ref.ts`) — un type de `TYPES`, ou la sous-liste qu'une référence déclarée nomme
   *  (`typesNommes`) —, au fichier de son espace, quand l'`id` `v` y est indexé — `undefined` sinon. Un id présent dans
   *  plusieurs espaces n'y est donc jamais ambigu. */
  const espaceNomme = (o: Obj, k: string, v: string): string | undefined => {
    const valeur = o.type;
    if (k !== 'id' || typeof valeur !== 'string') return undefined;
    const type = typesNommes.get(valeur) ?? (Object.prototype.hasOwnProperty.call(TYPES, valeur) ? (valeur as TypeEntite) : undefined);
    if (type === undefined) return undefined;
    // L'index est au FICHIER : l'espace d'une collection nichée (`fichier#chemin`) s'y lit par son fichier.
    const fichier = lireCleDEspace(espaceDe(type)).fichier;
    return index.get(v)?.has(fichier) ? fichier : undefined;
  };
  /** Datasets vers lesquels la valeur `v` de la clé `k` de `o` résout : l'espace NOMMÉ d'une référence
   *  typée, sinon tous ceux où l'id est indexé. */
  const ciblesDe = (o: Obj, k: string, v: string): ReadonlySet<string> | undefined => {
    const espace = espaceNomme(o, k, v);
    return espace ? new Set([espace]) : index.get(v);
  };

  /** Résolution BRUTE (l'id est indexé quelque part, ou le `{texte}` égale un libellé). */
  const resoutIndex = (dataset: string, porteur: Obj, k: string, v: unknown): boolean =>
    typeof v === 'string' &&
    ouvreReference(dataset, porteur, k, v) &&
    (index.has(v) || (k === 'texte' && libelles.has(normaliserLibelle(v))));

  // --- passe 2 : SITES ------------------------------------------------------
  // `sitesDeCle` mesure, pour chaque SITE (dataset, champ, clé), la part des valeurs qui résolvent
  // ET vers quels datasets : c'est ce qui distingue une RÉFÉRENCE CASSÉE d'un DOCUMENT embarqué, et
  // c'est ce qui scope la résolution. Sous `creatures.json|skills`, la clé `id` résout partout vers
  // `skills.json` — un `{id:"zzz", value:10}` y est une référence orpheline, jamais un document, et
  // un `id` qui ne résout QUE vers `careers.json` y est AMBIGU. Sous `<x>-projet.json|entities`,
  // c'est `ref` qui résout et jamais `id` — un pion de scène EST un document.
  type Site = { resolvent: number; total: number; cibles: Map<string, number> };
  /** Le champ sous lequel un objet est MESURÉ : `(racine)` pour une entrée de racine. */
  const champDeSite = (p: Prepare, o: Obj, champ: string) => (p.racineEntrees.has(o) ? '(racine)' : champ);
  const mesurerSites = (embarque: ReadonlySet<Obj>): Map<string, Site> => {
    const sites = new Map<string, Site>();
    for (const p of prepares)
      parcourirDocument(p, (o, champ) => {
        const champSite = champDeSite(p, o, champ);
        if (!champSite) return;
        // La clé d'IDENTITÉ d'un document ne se résout pas elle-même : sans cette exclusion, un
        // document embarqué indexé en passe 3 ferait de son propre site un site de RÉFÉRENCE.
        const identite = p.racineEntrees.has(o) || embarque.has(o) ? identiteDe(o)?.cle : undefined;
        for (const [k, v] of Object.entries(o)) {
          if (typeof v !== 'string' || k === identite) continue;
          const k2 = `${p.nom}|${champSite}|${k}`;
          if (!sites.has(k2)) sites.set(k2, { resolvent: 0, total: 0, cibles: new Map() });
          const s = sites.get(k2)!;
          s.total += 1;
          if (!resoutIndex(p.nom, o, k, v)) continue;
          s.resolvent += 1;
          for (const d of ciblesDe(o, k, v) ?? []) inc(s.cibles, d);
        }
      });
    return sites;
  };
  let sitesDeCle = mesurerSites(new Set<Obj>());
  /** Cibles MAJORITAIRES d'un site : les datasets qui couvrent ≥ 50 % de ses valeurs résolvantes. */
  const ciblesMajoritaires = (s: Site | undefined): string[] =>
    s && s.resolvent ? [...s.cibles].filter(([, n]) => n * 2 >= s.resolvent).map(([d]) => d).sort() : [];

  /**
   * Un SITE porte-t-il des références ? Mesuré : la MAJORITÉ STRICTE de ses valeurs y résout
   * (l'égalité tranche pour le DOCUMENT). Un site à UNE seule valeur ne tranche rien : c'est un
   * document, sauf si le NOM de la clé annonce une FK (`…Id`/`…Ids`/`…Ref`).
   */
  const siteDeReference = (dataset: string, champ: string, cle: string) => {
    const s = sitesDeCle.get(`${dataset}|${champ}|${cle}`);
    if (!s || s.resolvent === 0) return false;
    if (s.total === 1) return RX_CLE_REFERENCE.test(cle);
    return s.resolvent * 2 > s.total;
  };

  /**
   * TELLS d'un DOCUMENT, qui passent AVANT le ratio du site : un `label` ET (une `source` OU au
   * moins deux clés de CHARGE UTILE — hors graphie de référence, hors vocabulaire de valeur, hors
   * enveloppe). Un `{id,label,price,crew,…,source}` de `mass-battle.json` est un document RAW, même
   * quand ses ids collisionnent avec ceux de `trappings.json`.
   */
  const tellsDeDocument = (o: Obj): boolean => {
    if (typeof o.label !== 'string' || !o.label.trim()) return false;
    if ('source' in o) return true;
    return (
      Object.keys(o).filter((k) => !GRAPHIE_REFERENCE.has(k) && !CLES_DE_VALEUR.has(k) && !CLES_HORS_CHARGE.has(k)).length >= 2
    );
  };

  // --- passe 3 : DOCUMENTS EMBARQUÉS ---------------------------------------
  const documentsEmbarques = new Set<Obj>();
  for (const p of prepares)
    parcourirDocument(p, (o, champ) => {
      if (p.racineEntrees.has(o)) return;
      // La politique de l'index d'identités est indépendante de la validation des opérations.
      if (mecaniques.has(o) || typeof o.op === 'string') return;
      const ident = identiteDe(o);
      if (!ident) return;
      if (!tellsDeDocument(o) && siteDeReference(p.nom, champ, ident.cle)) return;
      documentsEmbarques.add(o);
      ajouteIndex(ident.valeur, p.nom);
    });

  // --- passe 4 : SITES RE-MESURÉS sur l'index complété ----------------------
  sitesDeCle = mesurerSites(documentsEmbarques);

  /**
   * Résolution SCOPÉE au SITE. La valeur résout comme avant ; ce qui est nouveau, c'est qu'une
   * valeur qui ne résout QUE vers un dataset HORS des cibles majoritaires de son site est COMPTÉE
   * ambiguë (§1bis) : c'est le seul endroit où une collision d'ids se voit ligne à ligne, et c'est
   * ce compte qui bouge quand un id collisionné meurt dans l'un de ses datasets.
   */
  const ambigues = new Map<string, ResolutionAmbigue>();

  /**
   * Cibles majoritaires d'un SITE, TOUTES CLÉS DE RÉFÉRENCE CONFONDUES (#1463 L-ref-0) : c'est le
   * site — `careerLevels.json | trappings` — qui a un référent, pas la clé `text`. La clé `text` est
   * exclue de l'agrégat : elle est l'objet MESURÉ, et elle ne résout que vers des LIBELLÉS, jamais
   * vers l'index des ids — son `resolvent` n'apporte aucune cible et ne peut donc pas fonder la
   * sienne. Mesurer sur la seule clé `text` rendait un agrégat SANS cible, donc « n'importe quel
   * dataset » : `Assistant`→`careerLevels`, `Bureau`→`props`, `Munitions`→`weaponGroups`.
   */
  const ciblesDuSite = new Map<string, string[]>();
  const ciblesMajoritairesDuSite = (dataset: string, champ: string): string[] => {
    const memo = ciblesDuSite.get(`${dataset}|${champ}`);
    if (memo) return memo;
    const cumul: Site = { resolvent: 0, total: 0, cibles: new Map() };
    for (const [k2, s] of sitesDeCle) {
      const [d, c, k] = k2.split('|');
      if (d !== dataset || c !== champ || k === 'texte' || !siteDeReference(d, c, k)) continue;
      cumul.resolvent += s.resolvent;
      cumul.total += s.total;
      for (const [cible, n] of s.cibles) inc(cumul.cibles, cible, n);
    }
    const majoritaires = ciblesMajoritaires(cumul.resolvent ? cumul : undefined);
    ciblesDuSite.set(`${dataset}|${champ}`, majoritaires);
    return majoritaires;
  };

  /**
   * Datasets vers lesquels un `{texte}` RÉSOUT : ceux où son texte normalisé est le `label` d'une
   * entité, RESTREINTS aux cibles majoritaires du site quand le site en a une. Un site sans cible
   * (aucune de ses valeurs ne résout vers un id indexé) accepte n'importe quel dataset. Liste vide
   * = le texte est du narratif irréductible, forme `texte` `declaree` (#1463 L0, #624).
   */
  const datasetsDuTexte = (p: Prepare, o: Obj, champ: string, v: string): string[] => {
    const trouves = libelles.get(normaliserLibelle(v));
    if (!trouves) return [];
    const maj = ciblesMajoritairesDuSite(p.nom, champDeSite(p, o, champ));
    return (maj.length ? [...trouves].filter((d) => maj.includes(d)) : [...trouves]).sort();
  };

  const resoutSite = (p: Prepare, o: Obj, champ: string, k: string, v: unknown): boolean => {
    if (!resoutIndex(p.nom, o, k, v)) return false;
    if (k === 'texte') return datasetsDuTexte(p, o, champ, v as string).length > 0;
    if (espaceNomme(o, k, v as string)) return true;
    const datasets = index.get(v as string);
    if (!datasets) return false;
    const champSite = champDeSite(p, o, champ);
    const maj = ciblesMajoritaires(sitesDeCle.get(`${p.nom}|${champSite}|${k}`));
    if (maj.length && !maj.some((d) => datasets.has(d))) {
      const cle = `${p.nom} | ${champSite} | ${k} | ${v as string}`;
      if (!ambigues.has(cle))
        ambigues.set(cle, {
          dataset: p.nom,
          champ: champSite,
          cle: k,
          valeur: v as string,
          parasites: [...datasets].sort(),
          majoritaires: maj,
          occurrences: 0,
        });
      ambigues.get(cle)!.occurrences += 1;
    }
    return true;
  };

  // --- passe 5 : MESURE -----------------------------------------------------
  /** CHAMPS PORTEURS de référence, MESURÉS : les clés de parent dont au moins un site (quel que
   *  soit le dataset) porte majoritairement des références. C'est sous eux qu'une GRAPHIE compte
   *  comme forme même sans résoudre — ailleurs, un `{texte}` est de la prose. */
  const champsPorteurs = new Set<string>();
  for (const [k2] of sitesDeCle) {
    const [dataset, champ, cle] = k2.split('|');
    if (champ !== '(racine)' && siteDeReference(dataset, champ, cle)) champsPorteurs.add(champ);
  }
  /** clé `concept | dataset | champ | signature` → ligne de forme observée. */
  const formes = new Map<string, FormeObservee & { ciblesSet: Set<string>; posesSet: Set<IdConceptPose> }>();
  const orphelines = new Map<string, SignatureOrpheline>();
  /** Sites `dataset › champ` dont la déclaration de schéma reconnaît la prose nommée (co-descente `PROSES_NOMMEES`). */
  const sitesDeProseNommee = new Set<string>();
  const reservees = new Map(CLES_RESERVEES.map((k) => [k as string, new Map<string, Map<string, number>>()]));
  const clesEnveloppe = new Map<string, number>();
  const groupes = new Map<string, { groupe: GroupeEnveloppe; cles: Map<string, CleNiveau1> }>();
  const ops = new Map<string, number>();
  /** Documents portant au moins une clé `source` à une profondeur quelconque (T3). */
  const docsAvecSource = new Set<string>();
  const conditionsAvecOp = new Map<string, number>();
  const conditionsSansOp = new Map<string, number>();
  const autresPorteursDOp = new Map<string, AutrePorteurDOp>();
  const parametres = new Map<string, { occurrences: number; racines: Set<string>; datasets: Set<string> }>();
  const regimesPrix = new Map<string, number>();
  const clesParDocument = new Map<string, string[]>();
  /** signature d'objet à `text` → { occurrences, resolvables } (T6 : 622 purs + 33 {count,text}). */
  const textes = new Map<string, { occurrences: number; resolvables: number }>();
  const documents: DocumentObserve[] = [];
  let totalOps = 0;
  let objetsVus = 0;
  let objetsClasses = 0;
  let documentsEmbarquesAvecForme = 0;
  /** GameOps validées à leur site qui portent aussi une forme (la prose déclarée d'une op `narrative`). */
  let opsAvecForme = 0;
  /** Objets sans document, forme, orpheline, collection à clé ou GameOp validée à son site. */
  let objetsInvisibles = 0;
  /** Cartes de record que le schéma déclare collection à clé (`TERMES_COLLECTION_A_CLE`). */
  let objetsCollectionsACle = 0;
  /** Entrées de RACINE qu'aucun concept de valeur du lexique ne reconnaît — imprimé à la synthèse du
   *  doc (§1) : un document n'entre ni aux orphelines ni au hors-strate, rien d'autre ne les compterait. */
  let racinesSansValeur = 0;
  /** Document → entrées de racine qu’un concept de valeur revendiquerait SANS la clause `horsDesignation`. */
  const racinesDisqualifiees = new Map<string, number>();
  /** Clé-graphie enveloppante → occurrences BRUTES de la clé dans la donnée (tout classement confondu). */
  const graphiesBrutes = new Map<string, number>();

  /**
   * Classement d'une occurrence de référence : la signature PROJETÉE telle quelle, sauf sous une
   * graphie ENVELOPPANTE (`ref`, `wildcard`, `random`), où l'intérieur porte le CHEMIN
   * de graphie (`ref>id`, `wildcard>id`) et HÉRITE du statut de l'enveloppe : `{ref:{id}}` se lit
   * `ref>id / historique`, jamais `id / cible`. Le statut se lit aux poses de l'objet `o`.
   */
  const classementDeGraphie = (o: Obj, champ: string, sig: string) =>
    (GRAPHIES_ENVELOPPANTES as readonly string[]).includes(champ)
      ? { ...statutDe(CONCEPT_REFERENCE, champ, poses.get(o)), signature: `${champ}>${sig}` }
      : statutDe(CONCEPT_REFERENCE, sig, poses.get(o));

  /**
   * Une signature dont le `texte` RÉSOUT porte le suffixe ` (résolvable)` : le lexique ne la connaît
   * pas, elle sort donc `divergente` — la forme `texte` `declaree` ne couvre QUE l'irréductible
   * narratif (#1463 design v2, #624).
   */
  const resolvableTexte = (cl: Classement, resolvantes: ReadonlySet<string>): Classement =>
    resolvantes.has('texte') ? statutDe(CONCEPT_REFERENCE, `${cl.signature} (résolvable)`) : cl;

  /**
   * La valeur `v` de la clé `k` est-elle une RÉF CANONIQUE qui résout : un objet que le classement
   * lira `cible` sous le champ `k` (signature du lexique), dont une clé résout vers l'index des ids ?
   * Elle compte alors, dans la signature de son porteur, comme une clé qui résout (#2972).
   */
  const estRefCanonique = (p: Prepare, k: string, v: unknown): boolean =>
    estObjet(v) &&
    classementDeGraphie(v, k, signature(Object.keys(v))).statut === 'cible' &&
    Object.entries(v).some(([kv, vv]) => resoutIndex(p.nom, v, kv, vv));

  /** La ligne de forme d'un objet `porteur` classé `cl` : elle garde l'ensemble des poses de ses objets, et
   *  une ligne qui recevrait deux statuts lève. */
  const ligneForme = (
    concept: Concept,
    p: Prepare,
    champ: string,
    cl: { statut: FormeObservee['statut']; note: string; signature: string },
    porteur: object,
  ) => {
    const k = [concept.id, p.nom, champ || '(racine)', cl.signature].join(' | ');
    const deja = formes.get(k);
    if (deja && deja.statut !== cl.statut) throw new Error(`la ligne de forme « ${k} » reçoit deux statuts : ${deja.statut}, ${cl.statut}.`);
    if (!formes.has(k))
      formes.set(k, {
        concept: concept.id,
        strate: concept.strate,
        famille: p.famille,
        dataset: p.nom,
        champ: champ || '(racine)',
        signature: cl.signature,
        statut: cl.statut,
        note: cl.note,
        occurrences: 0,
        resolvables: 0,
        cibles: [],
        poses: [],
        ciblesSet: new Set<string>(),
        posesSet: new Set<IdConceptPose>(),
      });
    const ligne = formes.get(k)!;
    for (const pose of poses.get(porteur) ?? []) ligne.posesSet.add(pose);
    return ligne;
  };

  const referencesParPorteur = new Map<object, Map<string | number, OccurrenceDeReference>>();
  const occurrencesDeReference: OccurrenceDeReference[] = [];
  /**
   * Compte UNE occurrence de référence à sa forme ET l'inscrit à ses cases `(porteur, clé)` : l'unique
   * site où la strate `Référence` compte, pour que le couple attribué soit celui de la forme.
   * Ses cases sont ses cases de RÉFÉRENCE : une clé dont la valeur est une chaîne, hors `CLES_DE_SPECIALISATION`
   * (#3021) ; un nombre (`{random:N}`) ou un tableau d'objets (`{pick:N,of:[…]}`) n'en ouvre aucune.
   */
  const inscrireReference = (
    concept: Concept,
    p: Prepare,
    champ: string,
    cl: { statut: FormeObservee['statut']; note: string; signature: string },
    porteur: object,
    cles: Iterable<string | number>,
  ) => {
    const ligne = ligneForme(concept, p, champ, cl, porteur);
    ligne.occurrences += 1;
    const occurrence: OccurrenceDeReference = { dataset: ligne.dataset, champ: ligne.champ, statut: ligne.statut };
    occurrencesDeReference.push(occurrence);
    if (!referencesParPorteur.has(porteur)) referencesParPorteur.set(porteur, new Map());
    for (const k of cles)
      if (!CLES_DE_SPECIALISATION.has(String(k)) && typeof (porteur as Record<string | number, unknown>)[k] === 'string')
        referencesParPorteur.get(porteur)!.set(k, occurrence);
    return ligne;
  };

  for (const p of prepares) {
    const clesNiveau1 = new Map<string, CleNiveau1>();
    for (const e of p.entrees) {
      for (const [k, v] of Object.entries(e)) ajouteCle(clesNiveau1, k, v);
      inc(clesEnveloppe, signature(Object.keys(e)));
    }

    const noteGroupe = (chemin: string, o: Obj) => {
      const k = `${p.nom} | ${chemin}`;
      if (!groupes.has(k))
        groupes.set(k, {
          groupe: { document: p.nom, chemin, portee: 'embarqué', famille: p.famille, nbEntrees: 0, cles: [] },
          cles: new Map(),
        });
      const g = groupes.get(k)!;
      g.groupe.nbEntrees += 1;
      for (const [ck, cv] of Object.entries(o)) ajouteCle(g.cles, ck, cv);
    };

    parcourirDocument(p, (o, champ, chemin, dansTableau) => {
      objetsVus += 1;
      const cles = Object.keys(o);
      // Compte BRUT des clés-graphies enveloppantes, indépendant de tout classement : il borne par
      // le haut ce que les formes du concept `reference` en portent.
      for (const g of GRAPHIES_ENVELOPPANTES) if (g in o) inc(graphiesBrutes, g);
      const sig = signature(cles);
      const estRacine = p.racineEntrees.has(o);
      const estEmbarque = documentsEmbarques.has(o);
      const estDocument = estRacine || estEmbarque;
      const estCollectionACle = cartesDeRecord.has(o);
      if (estCollectionACle) objetsCollectionsACle += 1;

      // ---- Ops et Conditions
      const kind = typeof o.kind === 'string' ? o.kind : '—';
      const mecanique = mecaniques.get(o);
      const estOp = mecanique === 'op';
      const porteOp = Object.prototype.hasOwnProperty.call(o, 'op');
      if (estOp) {
        totalOps += 1;
        inc(ops, `${o.op} | ${sig} | ${p.nom}`);
      } else if (mecanique === 'condition') {
        inc(porteOp ? conditionsAvecOp : conditionsSansOp, kind);
      } else if (porteOp || mecanique === 'charge refusée') {
        const motif = mecanique === 'charge refusée' || mecanique === 'op inconnue' ? mecanique : 'hors site GameOp';
        const op = porteOp ? (typeof o.op === 'string' ? o.op : '(non textuel)') : undefined;
        const ligne = { motif, op, kind, signature: sig, dataset: p.nom, champ: champ || '(racine)' } as const;
        const cle = JSON.stringify(ligne);
        const entree = autresPorteursDOp.get(cle) ?? { ...ligne, occurrences: 0 };
        entree.occurrences += 1;
        autresPorteursDOp.set(cle, entree);
      }

      // ---- Résolution vers l'index
      const identite = estDocument ? identiteDe(o)?.cle : undefined;
      const resolvantes = new Set<string>();
      /** Clés portant une réf canonique qui résout : de la signature, jamais des cases de l'objet. */
      const refsCanoniques = new Set<string>();
      const cibles = new Set<string>();
      for (const [k, v] of Object.entries(o)) {
        if (k !== identite && estRefCanonique(p, k, v)) refsCanoniques.add(k);
        if (k === identite || !resoutSite(p, o, champ, k, v)) continue;
        resolvantes.add(k);
        if (typeof v !== 'string') continue;
        for (const d of k === 'texte' ? datasetsDuTexte(p, o, champ, v) : ciblesDe(o, k, v) ?? []) cibles.add(d);
      }

      // ---- `{texte}` : mesuré même quand il ne résout pas (T6)
      if (typeof o.texte === 'string') {
        if (!textes.has(sig)) textes.set(sig, { occurrences: 0, resolvables: 0 });
        const t = textes.get(sig)!;
        t.occurrences += 1;
        if (datasetsDuTexte(p, o, champ, o.texte).length) t.resolvables += 1;
      }

      // ---- VALEUR d'abord (pose, sinon noyau propre), RÉFÉRENCE ensuite (index des ids)
      const candidats = candidatsStructurels(o, dansTableau);
      const valeur = classerValeur(sig, cles, { dataset: p.nom, champ, candidats, poses: poses.get(o) });
      // Une ENTRÉE DE RACINE qu'aucun concept de valeur ne reconnaît ne peut être ni orpheline ni hors
      // strate (un document n'est sommé de rien, cf. la garde plus bas) : sans ce compte, elle sortirait
      // du dénominateur sans un mot le jour où un concept cesse de la revendiquer (#1657).
      if (estRacine && !valeur) {
        racinesSansValeur += 1;
        // Ce qu’AURAIT classé le lexique sans la clause : le compte brut ci-dessus noie 50 entrées
        // déclassées dans les 98 % de documents normaux — celui-ci les NOMME par document.
        if (designeUneEntite(cles) && classerValeur(sig, cles, { dataset: p.nom, champ, candidats, malgreDesignation: true }))
          inc(racinesDisqualifiees, p.nom);
      }
      let classe = false;
      if (valeur) {
        const c = CONCEPTS.find((x) => x.id === valeur.concept)!;
        ligneForme(c, p, champ, valeur, o).occurrences += 1;
        classe = true;
      } else if (resolvantes.size && !estDocument) {
        // Un `{texte}` qui RÉSOUT est une forme à part entière : `texte (résolvable)`, divergente, à
        // migrer en `{id}` (#624). Seul le `{texte}` NON résolvable reste la forme `declaree`.
        const ligne = inscrireReference(CONCEPT_REFERENCE, p, champ, resolvableTexte(classementDeGraphie(o, champ, signatureProjetee(cles, new Set([...resolvantes, ...refsCanoniques]))), resolvantes), o, resolvantes);
        for (const d of cibles) ligne.ciblesSet.add(d);
        if (resolvantes.has('texte')) ligne.resolvables += 1;
        classe = true;
      } else if (!estDocument && cles.length && cles.every((k) => GRAPHIES_SANS_ID.has(k)) && champsPorteurs.has(champ)) {
        // GRAPHIE de référence sous un champ porteur MESURÉ, qu'elle résolve ou non : l'enveloppe
        // `{ref:{…}}` et la dotation `{texte:"…"}` sont des FORMES, pas des objets hors strate.
        inscrireReference(CONCEPT_REFERENCE, p, champ, classementDeGraphie(o, champ, sig), o, cles);
        classe = true;
      } else if (resolvantes.size && estDocument) {
        // Référence portée par un CHAMP SCALAIRE d'un document (`species: "humain"`).
        for (const k of resolvantes) {
          const ligne = inscrireReference(CONCEPT_REFERENCE, p, k, statutDe(CONCEPT_REFERENCE, 'id-nu'), o, [k]);
          for (const d of index.get(String(o[k])) ?? []) ligne.ciblesSet.add(d);
        }
        classe = true;
      }

      // ---- Listes d'ids nus (concept `refs`)
      const conceptRefs = CONCEPTS.find((c) => c.listeIdsNus)!;
      for (const [k, v] of Object.entries(o)) {
        if (!Array.isArray(v) || !v.length || !v.every((x) => typeof x === 'string')) continue;
        // Une clé de la GRAPHIE de référence n'ouvre pas un champ porteur À ELLE SEULE : elle fait
        // PARTIE du nœud de référence déjà classé ci-dessus. `choix: [ids]` énumère des
        // SPÉCIALISATIONS, bornées par le catalogue de l'entrée VISÉE (`noeudASpecialisation`,
        // `grammaire/ref.ts`) — pas une FK vers un dataset (DESIGN v2 S2 : la spéc est « déclarée au
        // registre du type, JAMAIS une FK »). Sans ce filtre, un id de spéc qui COLLISIONNE avec un
        // document indexé ouvrirait un couple (dataset, champ) fantôme au registre des slots.
        if (GRAPHIE_REFERENCE.has(k)) continue;
        if (!(v as string[]).some((x) => index.has(x) && ouvreReference(p.nom, o, k, x))) continue;
        const ligne = inscrireReference(conceptRefs, p, k, statutDe(conceptRefs, 'ids-nus'), v, v.keys());
        for (const x of v as string[]) for (const d of index.get(x) ?? []) ligne.ciblesSet.add(d);
        classe = true;
      }

      if (prosesNommees.has(o)) sitesDeProseNommee.add(`${p.nom} › ${champ}`);
      // La prose déclarée prend les porteurs sans forme après les concepts et les références.
      if (!classe && CONCEPT_PROSE_NOMMEE && prosesNommees.has(o)) {
        const forme = statutDe(CONCEPT_PROSE_NOMMEE, cles.length === 1 ? 'texte' : 'texte+…');
        ligneForme(CONCEPT_PROSE_NOMMEE, p, champ, forme, o).occurrences += 1;
        classe = true;
      }

      if (classe) {
        objetsClasses += 1;
        if (estEmbarque) documentsEmbarquesAvecForme += 1;
        if (estOp) opsAvecForme += 1;
      }

      // ---- ORPHELINES : ce qui annonce une référence et ne résout pas
      let orpheline = false;
      if (!estDocument && !estCollectionACle && !classe && !estOp) {
        const cleRef = cles.find((k) => RX_CLE_REFERENCE.test(k) && !estCleScopee(k));
        const cleReservee = cles.find((k) => (CLES_RESERVEES as readonly string[]).includes(k));
        const cleIdentite = cles.find((k) => (CLES_IDENTITE as readonly string[]).includes(k));
        const motif: SignatureOrpheline['motif'] | null = cleRef
          ? 'clé de référence non résolue'
          : cleIdentite
            ? 'identité non résolue'
            : cleReservee
              ? 'clé réservée'
              : null;
        if (motif) {
          const k = [p.nom, champ || '(racine)', sig].join(' | ');
          if (!orphelines.has(k))
            orphelines.set(k, { dataset: p.nom, champ: champ || '(racine)', signature: sig, motif, occurrences: 0 });
          orphelines.get(k)!.occurrences += 1;
          orpheline = true;
        }
      }
      if (!estDocument && !estCollectionACle && !classe && !estOp && !orpheline) objetsInvisibles += 1;

      if (estEmbarque) noteGroupe(chemin || '(racine)', o);

      if ('arg' in o && 'id' in o) {
        const v = String(o.arg);
        if (!parametres.has(v)) parametres.set(v, { occurrences: 0, racines: new Set(), datasets: new Set() });
        const par = parametres.get(v)!;
        par.occurrences += 1;
        par.racines.add(p.racine);
        par.datasets.add(p.nom);
      }
      if ('price' in o) inc(regimesPrix, regimePrix(o.price));
      if ('source' in o) docsAvecSource.add(p.nom);
      for (const k of CLES_RESERVEES) {
        if (!(k in o)) continue;
        const classes = reservees.get(k)!;
        const cls = classeDeType(o[k]);
        if (!classes.has(cls)) classes.set(cls, new Map());
        inc(classes.get(cls)!, p.nom);
      }
    });

    const clesTriees = trieCles(clesNiveau1);
    for (const k of clesTriees) {
      if (!clesParDocument.has(k.cle)) clesParDocument.set(k.cle, []);
      clesParDocument.get(k.cle)!.push(`${p.nom}(${k.n})`);
    }
    documents.push({
      racine: p.racine,
      chemin: p.chemin,
      nom: p.nom,
      racineJson: p.racineJson,
      familleDeclaree: p.familleDeclaree,
      famille: p.famille,
      regime: p.regime,
      nbEntrees: p.entrees.length,
      clesNiveau1: clesTriees,
    });
  }

  const groupesEnveloppe: GroupeEnveloppe[] = [
    ...prepares.map((p): GroupeEnveloppe => ({
      document: p.nom,
      chemin: '(entrées)',
      portee: 'racine',
      famille: p.famille,
      identiteParCle: p.regime === 'valeurs',
      type: typeDuDocument(p.brut, p.chemin),
      nbEntrees: p.entrees.length,
      cles: documents.find((d) => d.chemin === p.chemin)!.clesNiveau1,
    })),
    ...[...groupes.values()].map(({ groupe, cles }) => ({ ...groupe, cles: trieCles(cles) })),
  ].sort((a, b) => parUnitesDeCode(a.document, b.document) || parUnitesDeCode(a.chemin, b.chemin));

  const homonymes: Homonyme[] = CLES_RESERVEES.map((cle) => {
    const classes = reservees.get(cle)!;
    return {
      cle,
      classes: [...classes.keys()].sort(),
      total: [...classes.values()].reduce((a, m) => a + [...m.values()].reduce((x, y) => x + y, 0), 0),
      parClasse: [...classes]
        .sort((a, b) => parUnitesDeCode(a[0], b[0]))
        .map(([c, m]) => ({ classe: c, datasets: [...m].sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d}:${n}`) })),
    };
  }).filter((h) => h.classes.length >= 2);

  const enveloppe = mesurerEnveloppe(groupesEnveloppe);
  const enveloppeParMotif = new Map<string, number>();
  for (const e of enveloppe) inc(enveloppeParMotif, `${e.role} | ${e.motif}`);

  const collisions: Collision[] = [...index]
    .filter(([, ds]) => ds.size >= 2)
    .map(([id, ds]) => ({ id, datasets: [...ds].sort() }))
    .sort((a, b) => b.datasets.length - a.datasets.length || parUnitesDeCode(a.id, b.id));

  /** Angle mort MESURÉ : un `label` qui est aussi un id indexé rend la résolution `{texte}` ambiguë. */
  const labelsQuiSontDesIds = [...index.keys()].filter((id) => libelles.has(normaliserLibelle(id))).sort();

  return {
    documents,
    /** Clés de niveau 1 PORTÉES par la donnée de chaque document, entrées partielles embarquées comprises (`clesPortees`). */
    clesPortees: clesPortees(documents, reperes) as ReadonlyMap<string, ReadonlySet<string>>,
    /** Les entrées PARTIELLES embarquées du corpus, objet → fiche (`entreesPartiellesEmbarquees`). */
    entreesPartielles: reperes as ReadonlyMap<object, EntreePartielleEmbarquee>,
    /** Le JSON PARSÉ de chaque document, keyé par nom : celui dont les objets portent les
     *  occurrences de `referencesParPorteur`. */
    brutParNom,
    /** Les collections à clé DÉCLARÉES présentes dans les documents (`collectionsDesDocuments`). */
    collections,
    referencesParPorteur: referencesParPorteur as ReferencesParPorteur,
    /** TOUTES les occurrences de la strate `Référence`, y compris celles sans case de référence. */
    occurrencesDeReference: occurrencesDeReference as readonly OccurrenceDeReference[],
    index: { ids: index.size, libelles: libelles.size, collisions, labelsQuiSontDesIds },
    /** Valeurs qui ne résolvent QUE vers un dataset hors des cibles majoritaires de leur site. */
    ambigues: [...ambigues.values()].sort(
      (a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.dataset, b.dataset) || parUnitesDeCode(a.valeur, b.valeur),
    ),
    groupesEnveloppe,
    enveloppe,
    enveloppeParMotif: [...enveloppeParMotif].sort().map(([k, n]) => ({ role: k.split(' | ')[0], motif: k.split(' | ')[1], documents: n })),
    clesParDocument: [...clesParDocument].sort((a, b) => parUnitesDeCode(a[0], b[0])),
    formes: [...formes.values()]
      .map(({ ciblesSet, posesSet, ...f }) => ({ ...f, cibles: [...ciblesSet].sort(), poses: [...posesSet].sort() }))
      .sort(
        (a, b) =>
          parUnitesDeCode(a.concept, b.concept) ||
          parUnitesDeCode(a.dataset, b.dataset) ||
          parUnitesDeCode(a.champ, b.champ) ||
          parUnitesDeCode(a.signature, b.signature),
      ),
    /** Champs porteurs de référence MESURÉS : les clés de parent dont au moins un SITE porte
     *  majoritairement des références — jamais une déclaration du lexique, jamais un seuil. */
    champsDeReference: [...champsPorteurs].sort(),
    /** Sites `dataset › champ` dont la déclaration de schéma reconnaît la prose nommée (`PROSES_NOMMEES`). */
    sitesDeProseNommee: [...sitesDeProseNommee].sort(parUnitesDeCode),
    orphelines: [...orphelines.values()].sort(
      (a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.dataset, b.dataset) || parUnitesDeCode(a.signature, b.signature),
    ),
    homonymes,
    clesEnveloppe: [...clesEnveloppe].sort((a, b) => b[1] - a[1]),
    ops: [...ops]
      .map(([k, occurrences]): OpObservee => {
        const [op, sig, dataset] = k.split(' | ');
        return { op, signature: sig, dataset, occurrences };
      })
      .sort(
        (a, b) =>
          parUnitesDeCode(a.op, b.op) || b.occurrences - a.occurrences || parUnitesDeCode(a.signature, b.signature) || parUnitesDeCode(a.dataset, b.dataset),
      ),
    documentsSansSource: documents.filter((d) => !docsAvecSource.has(d.nom)).map((d) => d.nom).sort(),
    totalOps,
    conditions: [...new Set([...conditionsAvecOp.keys(), ...conditionsSansOp.keys()])]
      .map((kind) => ({ kind, avecOp: conditionsAvecOp.get(kind) ?? 0, sansOp: conditionsSansOp.get(kind) ?? 0 }))
      .sort((a, b) => b.avecOp + b.sansOp - (a.avecOp + a.sansOp) || parUnitesDeCode(a.kind, b.kind)),
    totalConditionsAvecOp: [...conditionsAvecOp.values()].reduce((a, b) => a + b, 0),
    totalConditionsSansOp: [...conditionsSansOp.values()].reduce((a, b) => a + b, 0),
    autresPorteursDOp: [...autresPorteursDOp.values()].sort(
      (a, b) =>
        parUnitesDeCode(a.motif, b.motif) || parUnitesDeCode(a.dataset, b.dataset) ||
        parUnitesDeCode(a.champ, b.champ) || parUnitesDeCode(a.op ?? '', b.op ?? '') ||
        parUnitesDeCode(a.signature, b.signature) || parUnitesDeCode(a.kind, b.kind),
    ),
    textes: [...textes]
      .map(([sig, t]) => ({ signature: sig, ...t }))
      .sort((a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.signature, b.signature)),
    parametres: [...parametres]
      .map(([valeur, p]): Parametre => ({
        valeur,
        occurrences: p.occurrences,
        racines: [...p.racines].sort(),
        datasets: [...p.datasets].sort(),
        nature: natureParametre(valeur),
      }))
      .sort((a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.valeur, b.valeur)),
    regimesPrix: [...regimesPrix].sort((a, b) => b[1] - a[1]),
    objets: {
      vus: objetsVus,
      classes: objetsClasses,
      invisibles: objetsInvisibles,
      collectionsACle: objetsCollectionsACle,
      racinesSansValeur,
      racinesDisqualifiees: [...racinesDisqualifiees].map(([dataset, entrees]) => ({ dataset, entrees })).sort((a, b) => b.entrees - a.entrees || parUnitesDeCode(a.dataset, b.dataset)),
      documentsEmbarques: documentsEmbarques.size,
      documentsEmbarquesAvecForme,
      opsAvecForme,
      entreesDeRacine: prepares.reduce((a, p) => a + p.entrees.length, 0),
    },
    graphiesBrutes: Object.fromEntries(graphiesBrutes),
  };
}

/**
 * LE scan du corpus : l'UNIQUE composition `defs du registre + enums DÉCLARÉS → `scannerDonnees``.
 * Ses trois consommateurs — la garde `src/data/structures-contrat.test.ts`, le générateur
 * `scripts/docs/build-structures.mts` et l'inventaire de dette `scripts/guards/lib/inventaireDeDette.mts` — la lisent
 * ICI : une composition recopiée ferait mesurer à l'un ce que l'autre ne mesure pas (sans `choix`,
 * aucun enum n'est fermé et des discriminants comptent comme références), et aucune garde ne verrait
 * la divergence.
 * Tout est rendu — `defs`, `declares`, `choix`, `choixOps`, `scan` — parce que chaque consommateur
 * en lit une part différente et qu'aucun ne doit refabriquer la sienne. `paquets` : les paquets de scène mesurés
 * (`listerDocuments`).
 */
export function scanDuCorpus(root: string, paquets?: readonly string[]) {
  const defs = defsDeDocument(paquets);
  const declares = introspecterDefs(defs);
  const choix = choixDeclares(defs);
  const choixOps = choixDesPayloadsDOp(OP_DEFS, IDS_PAR_ESPACE);
  return { defs, declares, choix, choixOps, scan: scannerDonnees(root, defs, choix, choixOps, paquets) };
}
