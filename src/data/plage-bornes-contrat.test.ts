/**
 * CONTRAT des deux concepts à DEUX BORNES de la donnée (#1463 L4, vague `plage`) — sondes du design
 * jugé du 2026-08-31 promues en tests.
 *
 * Ce fichier tient cinq affirmations POSITIVES, chacune mesurée sur les DEUX racines de donnée
 * (`src/data` et `src/scenes`, comme le scan des structures) :
 *  A. une seule graphie d'OBJET nomme une paire de bornes (`min,max`) ; ce qui reste encodé par la
 *     BORNE HAUTE SEULE est INVENTORIÉ, document par document ;
 *  B. les bornes d'un RÉGLAGE et les bornes d'un TIRAGE sont disjointes ;
 *  C. la fourchette EMBOÎTÉE (`{range: {min, max}}`) n'existe nulle part ;
 *  E. une borne `null` ne s'admet qu'à travers `plageOuverteSchema` (#1463 L-gram-1), composé aux positions
 *     de schéma NOMMÉES. Les domaines ouverts en haut refusent de fermer leur dernière bande (#1915) ;
 *  F. aucun schéma de document n'admet une paire de nombres en TUPLE hors des paramètres d'une recette de
 *     RENDU (`detailRecipeSchema`).
 *
 * COUVERTURE RÉELLE, et ses deux bords (#1659, #3021) :
 *   (1) A/B/C/E ne voient que des OBJETS : une paire de bornes écrite `[81, 130]` n'a ni clé `min` ni
 *       clé `max` — c'est le volet F qui la mesure, sur le SCHÉMA ; une paire écrite dans une LISTE de
 *       nombres (`z.array(z.number())`) se lit comme une liste et lui échappe ;
 *   (2) le volet A « borne haute seule » reste borné à l'ÉLÉMENT DE TABLEAU, là où A/B/C/E et le
 *       lexique ne le sont plus : hors tableau, `{max}` sans `min` est un CARDINAL, pas une table
 *       encodée par sa borne haute — mesuré 2026-09-01, les deux seuls sites sont
 *       `arcane-phenomena.json › stonePropertySlots` (nombre de propriétés d'une pierre) et
 *       `traits.json › effects[].on` (nombre de cibles d'un déclenchement).
 *
 * Ces cinq-là sont ce qui rend la CIBLE tenable : `findTableEntry`
 * (`src/engine/tables.ts`, primitive de la table `docs/primitives.md`) exige la forme PLATE `{min, max}`, et
 * borne le tirage des DEUX côtés — donc l'ordre des rangées d'une table éditable au Codex ne décide
 * plus de son résultat.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listerArbre } from '../../scripts/guards/lib/lister.mjs';
import { cheminsDeSchema } from '../../scripts/guards/lib/structuresLocales.mts';
import { SCHEMA_DEFS } from './schemas/_registry.generated';
import { SCHEMA_DEFS_SCENES } from './schemas/_registry-scenes.generated';
import { defDe, descendre, enfantsDe, ouverts } from './schemas/grammaire/descente';
import { detailRecipeSchema } from './schemas/grammaire/valeurs/variantes';
import { plageOuverteSchema } from './schemas/grammaire/valeurs/plages';
import { validateDataset } from './schemas/validate';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { deDuTableauDeCouleur } from './schemas/catalogue/creation';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { auChemin, estObjet } from '../lib/objet.mjs';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { versDisque } from './schemas/grammaire/prose';
import {
  crewMorale,
  jauges,
  celestialHouses,
} from './index';

/** Les DEUX racines de donnée du projet, comme le scan des structures (`scripts/docs/lib/structures-scan.mts`) :
 *  une graphie de bornes qui n'apparaîtrait que dans un document de SCÈNE échapperait sinon à la mesure.
 *  Mesuré 2026-08-31 : `src/scenes` (4 documents de projet) porte 0 paire de bornes, 0 borne haute
 *  seule, 0 `rand` — la sonde y verrouille donc une population VIDE, et c'est ce qu'on veut tenir. */
const RACINES: [string, string][] = ['src/data', 'src/scenes'].map((r) => [r, join(process.cwd(), r)]);

/** Graphies CONNUES d'une paire de bornes — celles qu'on cherche, pas seulement celle qu'on écrit. */
const PAIRES = [
  ['min', 'max'],
  ['from', 'to'],
  ['de', 'a'],
  ['low', 'high'],
  ['lo', 'hi'],
  ['debut', 'fin'],
  ['start', 'end'],
  ['inf', 'sup'],
] as const;

type Objet = Record<string, unknown>;
type Site = { doc: string; chemin: string; cles: string[] };
type BandeOuverte = { doc: string; chemin: string; adresse: readonly (string | number)[]; min: number | null };

const POSITIONS_OUVERTES = [
  'advancementCosts.json::[]', 'crew-morale.json::.encadrement.paliers[]', 'criticals.json::[].entries[]', 'jauges.json::[].paliers[]', 'jauges.json::[].paliers[].parAge[]', 'lieux-services.json::[].evenements[]',
  'miscast.json::[].entries[]',
  'naval-progression.json::.entries[]', 'options-de-creation.json::[].rangees[].age', 'sea-cargo.json::.vente.prixDOffre[]', 'sea-events.json::.boardEvents.entries[]',
  'sea-events.json::.fastVoyage.entries[]', 'sea-navigation.json::.orientation.changementDeCap.entries[]',
  'sea-navigation.json::.orientation.reperes[]', 'sea-navigation.json::.phares.voirLaLumiere[]',
  'sea-navigation.json::.poursuite.drDeltas[]', 'sea-navigation.json::.vitesseMax.table[]',
  'sea-navigation.json::.zones[].reperes[]',
  'ship-construction.json::.standard[].longueurM', 'sites.json::[].entries[]', 'structure-criticals.json::.entries[]', 'tables-de-coque.json::[].souffle.bandes[]', 'tables.json::[].entries[]',
  'tavernGames.json::[].table[]', 'weather.json::.saisons[].entries[]',
];
/** Les paliers d'une jauge n'ont pas de domaine déclaré : un bout chiffré y arrête le score, `null` le laisse libre. */
const SANS_DOMAINE = 'jauges.json';
const FICHIERS_OUVERTS = new Set(POSITIONS_OUVERTES.map((p) => p.split('::')[0]).filter((f) => f !== SANS_DOMAINE));
const PLAFOND_HISTORIQUE = 100000;
const REFUS_DU_PLAFOND = /borne haute.*`max: null`/u;

const estNombre = (v: unknown): v is number => typeof v === 'number';

type Mesure = {
  /** Compte par graphie de paire (`'min,max'` → n). */
  paires: Record<string, number>;
  /** Objets `{range: {min, max}}` — la cible EMBOÎTÉE. */
  emboites: string[];
  /** Objet portant `min` ET `max` numériques — la candidature structurelle du lexique, jamais
   *  POSITIONNELLE (`candidatureHorsTableau`, #1659) : élément de tableau comme porté par un champ. */
  deuxBornes: Site[];
  /** Élément de TABLEAU portant `max` (nombre ou `null`) SANS `min` : la borne haute SEULE. Borné au
   *  tableau à dessein (cf. l'en-tête, bord (2) : hors tableau, `{max}` seul est un CARDINAL). */
  borneHauteSeule: Site[];
  /** Objet portant une borne numérique et l'autre `null` : la bande OUVERTE (`plageOuverteSchema`). */
  bandesOuvertes: BandeOuverte[];
  /** Seuils de tirage à borne haute seule, par position. */
  seuils: string[];
  /** Documents JSON effectivement lus, PAR RACINE — sans quoi l'élargissement de la marche à une
   *  seconde racine serait un no-op indétectable (elle n'y porte, aujourd'hui, aucune borne). */
  documentsParRacine: Record<string, number>;
  fichiers: Map<string, string>;
};

function mesurer(): Mesure {
  const m: Mesure = {
    paires: {}, emboites: [], deuxBornes: [], borneHauteSeule: [], bandesOuvertes: [], seuils: [],
    documentsParRacine: {}, fichiers: new Map(),
  };
  const walk = (n: unknown, doc: string, chemin: string, adresse: readonly (string | number)[]): void => {
    if (Array.isArray(n)) {
      for (const [i, e] of n.entries()) walk(e, doc, `${chemin}[]`, [...adresse, i]);
      return;
    }
    if (!n || typeof n !== 'object') return;
    const o = n as Objet;
    const cles = Object.keys(o);

    for (const [a, b] of PAIRES) {
      if (estNombre(o[a]) && estNombre(o[b])) m.paires[`${a},${b}`] = (m.paires[`${a},${b}`] ?? 0) + 1;
    }
    const r = o.range as Objet | undefined;
    if (estObjet(r) && estNombre(r.min) && estNombre(r.max)) {
      m.emboites.push(`${doc}${chemin}`);
    }
    // Ni `deuxBornes` ni `bandesOuvertes` ne regardent la POSITION du porteur : la candidature `plage`
    // du lexique ne le fait plus non plus (`candidatureHorsTableau`, #1659) — un `{min,max}` porté par
    // un champ est la même fourchette que celui d'un élément de tableau.
    if (estNombre(o.min) && estNombre(o.max)) m.deuxBornes.push({ doc, chemin, cles });
    if (estNombre(o.min) && o.max === null) m.bandesOuvertes.push({ doc, chemin, adresse, min: o.min });
    if (o.min === null && estNombre(o.max)) m.bandesOuvertes.push({ doc, chemin, adresse, min: null });
    if (typeof adresse[adresse.length - 1] === 'number' && 'max' in o && !('min' in o) && (estNombre(o.max) || o.max === null)) {
      m.borneHauteSeule.push({ doc, chemin, cles });
    }
    for (const c of cles.filter((cle) => cle === 'rand' || cle === 'randByRace')) m.seuils.push(`${doc}${chemin}.${c}`);

    for (const c of cles) walk(o[c], doc, `${chemin}.${c}`, [...adresse, c]);
  };
  /** Les `.json` d'une racine, à toute profondeur : ce qui est collecté est de la DONNÉE, pas un
   *  corpus source — `listerArbre`, jamais `readCorpus`. */
  const documents = (dir: string): [string, string][] =>
    listerArbre(dir, { filtre: (rel) => rel.endsWith('.json') }).map((rel) => [rel, join(dir, rel)]);
  for (const [cle, racine] of RACINES) {
    const lus = documents(racine);
    m.documentsParRacine[cle] = lus.length;
    for (const [nom, chemin] of lus) {
      m.fichiers.set(nom, chemin);
      walk(JSON.parse(readFileSync(chemin, 'utf8')), nom, '', []);
    }
  }
  return m;
}

/** Le type zod d'un nœud. */
const typeDe = (n: unknown): string => defDe(n)?.type ?? '';
/** Chaque nœud de chaque schéma de document, à son plus court chemin (`cheminsDeSchema`), nommé `fichier::chemin`. */
const NOEUDS_DE_DOCUMENT: [string, object][] = [...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES]
  .flatMap((d) => [...cheminsDeSchema(d.schema)].map(([n, { path }]): [string, object] => [`${d.file}::${path}`, n]));
/** Les nœuds atteints depuis `racine`, elle comprise. */
const atteints = (racine: unknown): Set<unknown> => {
  const vus = new Set<unknown>();
  descendre([racine], ({ noeud }) => { vus.add(noeud); });
  return vus;
};

const M = mesurer();

function verifierLeRefusDuChevauchement(
  fichier: string,
  mutant: unknown,
  rangees: unknown,
  minTerminal: number,
  plafond: number,
): void {
  const precedente = Array.isArray(rangees) ? rangees.find((r) => estObjet(r) && r.max === minTerminal - 1) : undefined;
  if (!estObjet(precedente) || typeof precedente.id !== 'string') {
    throw new Error(`${fichier} : aucune rangée adjacente identifiée avant ${minTerminal}`);
  }
  precedente.max = plafond;
  const refus = validateDataset(fichier, mutant, catalogueDuProcessus());
  expect(refus, `${precedente.id} atteint le résultat terminal ${minTerminal}`).toMatch(/chevauche la rangée/u);
  expect(refus).toContain(precedente.id);
}

describe('deux bornes : une seule graphie, et rien d’emboîté (#1463 L4, vague `plage`)', () => {
  it('A — la marche couvre les DEUX racines de donnée (sinon l’affirmation « dans la donnée » ment)', () => {
    // `src/scenes` ne porte AUCUNE borne aujourd'hui (mesuré 2026-08-31) : les assertions ci-dessous
    // y verrouillent donc le vide. Sans ce compte, ramener la marche à la seule racine `src/data` ne
    // ferait rougir aucun test — la sonde revendiquerait une couverture qu'elle n'aurait pas.
    const lues = Object.entries(M.documentsParRacine).filter(([, n]) => n > 0).map(([r]) => r).sort();
    expect(
      lues,
      'la marche ne lit plus les DEUX racines de donnée : une graphie de bornes posée dans un document de scène échapperait à tout ce que ce fichier affirme.',
    ).toEqual(['src/data', 'src/scenes']);
  });

  it('A — la SEULE paire de bornes nommée dans la donnée est `min,max`', () => {
    expect(
      Object.keys(M.paires).filter((p) => p !== 'min,max'),
      'une graphie CONCURRENTE de `min,max` est apparue (from/to, de/a, low/high…) : une fourchette s’écrit `{min, max}` — c’est la forme que `findTableEntry` (`src/engine/tables.ts`) lit.',
    ).toEqual([]);
    expect(M.paires['min,max'], 'la population à deux bornes a disparu : la sonde ne mesure plus rien.').toBeGreaterThan(0);
  });

  it('A — ce qui reste encodé par la BORNE HAUTE SEULE est INVENTORIÉ : les nombres de prises de `talents.json` et des options de Surincantation, le plafond d’une quantité comptée par DR ou d’une Caractéristique relevée, et rien d’autre', () => {
    const RANGS_MAXIMAUX = ['talents.json[]', 'talents.json[].variants[]', 'spells.json[].surincantation[].options[]'];
    const PLAFOND_D_UNE_OP = /^(?:spells|tables)\.json\[\]\..*\bops\[\]$/;
    // Un RANG maximal n'est PAS une fourchette : `talents.json › max` est le nombre de fois qu'un
    // Talent peut être pris (`null` = sans limite, `{bonusOf}` = un Bonus de Caractéristique), celui
    // d'une option de Surincantation le nombre de fois que le lanceur la reprend, celui d'une op le plafond de la quantité que ses DR font croître, ou de la Caractéristique qu'elle relève. VDM 05 l.317
    // Aucun d100 ne le traverse — il n'a pas de borne basse à porter.
    expect(
      [...new Set(M.borneHauteSeule.map((s) => `${s.doc}${s.chemin}`))].filter((c) => !RANGS_MAXIMAUX.includes(c) && !PLAFOND_D_UNE_OP.test(c)),
      'un document encode ENCORE une table par sa seule borne haute — sa borne basse serait reconstruite par POSITION, donc ni authorée ni éditable, et son lookup ordre-dépendant (cf. `weather.json`/`advancementCosts.json`, migrés le 2026-08-31).',
    ).toEqual([]);
  });

  it('E — une borne `null` ne s’admet qu’à travers `plageOuverteSchema`, composé aux positions NOMMÉES, et la donnée n’en porte qu’à elles', () => {
    // Une bande ouverte est une borne que le livre n'imprime pas ; le lookup l'ouvre (`tableOuverte`,
    // `src/engine/tables.ts`). LDB 07 l.49, l.70 ; MDG 15 l.382 ; MDG 12 l.131 ; AA 10 l.127 ;
    // MDG 13 l.71, l.75, l.140, l.315, l.319, l.342, l.379, l.393 ; MDG 14 l.188, l.199 ;
    // MDG 15 l.33, l.37, l.135, l.174 ; VDM 12 l.433 ; AA 07 l.105, l.131, l.157, l.183 ; LDB 40 l.86 ; EDOC 08 l.230.
    const bornesOuvertes = new Set<unknown>(Object.values(plageOuverteSchema.shape));
    const paires = NOEUDS_DE_DOCUMENT.flatMap(([site, n]) => {
      const bornes = typeDe(n) === 'object' ? enfantsDe(n).filter((e) => e.cle === 'min' || e.cle === 'max') : [];
      return bornes.length === 2 ? [{ site, bornes: bornes.map((e) => e.noeud) }] : [];
    });
    const admetNull = (b: unknown) => ouverts([b]).some((x) => ['null', 'nullable'].includes(typeDe(x)));
    expect(
      paires.filter((p) => p.bornes.some(admetNull) && !p.bornes.every((b) => bornesOuvertes.has(b))).map((p) => p.site),
      'une paire de bornes admet `null` sans composer `plageOuverteSchema` : la bande ouverte est le nœud d’une EXCEPTION nommée, pas une paire rendue `nullable`.',
    ).toEqual([]);
    const positions = paires.filter((p) => p.bornes.every((b) => bornesOuvertes.has(b))).map((p) => p.site).sort();
    expect(positions, 'les positions qui composent `plageOuverteSchema` ont changé : chacune se nomme ici.').toEqual(POSITIONS_OUVERTES);
    // Le chemin d'une donnée ne nomme pas la branche d'union que porte celui du schéma.
    const positionsAdmises = new Set(positions.map((p) => p.replace(/\|[^.[]*$/, '')));
    expect(
      // Une variante republie les champs de tête de son entrée : sa bande est à la position de l'entrée.
      [...new Set(M.bandesOuvertes.map((s) => `${s.doc}::${s.chemin.replace('[].variants[]', '[]')}`))].filter((site) => !positionsAdmises.has(site)),
      'une bande OUVERTE est portée à une position qui ne compose pas `plageOuverteSchema`.',
    ).toEqual([]);
  });

  it.each([...FICHIERS_OUVERTS])('E — les domaines déclarés protègent les bandes hautes ouvertes (%s)', (fichier) => {
    const chemin = M.fichiers.get(fichier);
    if (chemin === undefined) throw new Error(`${fichier} est absent du corpus des plages`);
    const donnee: unknown = JSON.parse(readFileSync(chemin, 'utf8'));
    expect(validateDataset(fichier, donnee, catalogueDuProcessus()), fichier).toBeNull();

    const bandes = M.bandesOuvertes.filter((site) => site.doc === fichier);
    for (const { adresse, min } of bandes) {
      if (min === null) continue;
      const mutant = structuredClone(donnee);
      const bande = auChemin(mutant, adresse);
      const lieu = `${fichier}${adresse.map((s) => typeof s === 'number' ? `[${s}]` : `.${s}`).join('')}`;
      if (!estObjet(bande)) throw new Error(`${lieu} est introuvable dans la donnée`);
      const plafonds = fichier === 'criticals.json' && bande.id === 'aa-bras-136' ? [min, PLAFOND_HISTORIQUE] : [min];
      for (const max of plafonds) {
        bande.max = max;
        expect(validateDataset(fichier, mutant, catalogueDuProcessus()), `${lieu} avec max: ${max}`).toMatch(REFUS_DU_PLAFOND);
      }
      if (fichier !== 'criticals.json' && fichier !== 'miscast.json') continue;
      bande.max = null;
      verifierLeRefusDuChevauchement(fichier, mutant, auChemin(mutant, adresse.slice(0, -1)), min, min);
    }
  });

  // MDG 14 l.188, l.199
  it('E — le Moral d’équipage garde ses deux bouts ouverts', () => {
    const paliers = jauges.find((j) => j.id === crewMorale.jauge.id)?.paliers ?? [];
    expect([paliers.filter((p) => p.min === null).length, paliers.filter((p) => p.max === null).length]).toEqual([1, 1]);
  });

  it('E — les Critiques du Livre de base refusent aussi le chevauchement du 100 fermé', () => {
    const fichier = 'criticals.json';
    const chemin = M.fichiers.get(fichier);
    if (chemin === undefined) throw new Error(`${fichier} est absent du corpus des plages`);
    const mutant: unknown = JSON.parse(readFileSync(chemin, 'utf8'));
    const bras = Array.isArray(mutant) ? mutant.find((table) => estObjet(table) && table.id === 'criticals-ldb-bras') : undefined;
    expect(validateDataset(fichier, mutant, catalogueDuProcessus())).toBeNull();
    verifierLeRefusDuChevauchement(fichier, mutant, estObjet(bras) ? bras.entries : undefined, 100, PLAFOND_HISTORIQUE);
  });

  it('E — le même plafond numérique est valide lorsque le dé d’une table d’effets le déclare', () => {
    const rangee = { min: 1, max: PLAFOND_HISTORIQUE, ops: [] };
    const table = {
      id: 'table-de-couverture', type: 'tables', kind: 'tiree', label: 'Table de couverture',
      source: { book: 'livre-de-base', page: 40 },
      die: { n: 1, sides: PLAFOND_HISTORIQUE }, entries: [rangee],
    };
    expect(validateDataset('tables.json', [table], catalogueDuProcessus())).toBeNull();

    const ouverte = { ...table, borneHauteOuverte: true };
    expect(validateDataset('tables.json', [ouverte], catalogueDuProcessus())).toMatch(REFUS_DU_PLAFOND);
    expect(validateDataset('tables.json', [{ ...ouverte, entries: [{ ...rangee, max: null }] }], catalogueDuProcessus())).toBeNull();

    const sansPlancher = { ...table, entries: [{ ...rangee, min: null }] };
    expect(validateDataset('tables.json', [sansPlancher], catalogueDuProcessus())).toMatch(/commence à null au lieu de 1/);
    expect(validateDataset('tables.json', [{ ...sansPlancher, borneBasseOuverte: true }], catalogueDuProcessus())).toBeNull();
    expect(validateDataset('tables.json', [{ ...table, borneBasseOuverte: true }], catalogueDuProcessus())).toMatch(/sa borne basse reste OUVERTE/);
  });

  it('F — aucun schéma de document n’admet une paire de nombres en TUPLE hors d’une recette de RENDU (`detailRecipeSchema`)', () => {
    // Un paramètre de recette de RENDU est un intervalle géométrique lu POSITIONNELLEMENT,
    // pas une bande de table : aucun d100 ne le traverse. Une paire
    // de bornes de tirage s'écrit `{min, max}`, la forme que `findTableEntry` lit.
    const recette = atteints(detailRecipeSchema);
    const paires = NOEUDS_DE_DOCUMENT.filter(([, n]) => {
      const items = typeDe(n) === 'tuple' ? enfantsDe(n).filter((e) => /^\[\d+\]$/.test(e.segment)) : [];
      return items.length === 2 && items.every((e) => ouverts([e.noeud]).some((x) => typeDe(x) === 'number'));
    });
    expect(paires.filter(([, n]) => recette.has(n)).length, 'aucune recette de rendu n’admet de tuple : la sonde ne mesure plus rien.').toBeGreaterThan(0);
    expect(
      paires.filter(([, n]) => !recette.has(n)).map(([site]) => site),
      'un schéma admet une paire de nombres en TUPLE hors d’une recette de rendu : une paire de bornes s’écrit `{min, max}`.',
    ).toEqual([]);
  });

  it('A — les tables portent des fourchettes explicites dans les deux racines', () => {
    expect(M.seuils).toEqual([]);
  });

  it('B — les bornes d’un RÉGLAGE et celles d’un TIRAGE sont DISJOINTES', () => {
    // Discriminant STRUCTUREL, celui que le lexique déclare (`bornes.coPresence`) : une borne de
    // réglage vit avec sa valeur par défaut ou son pas. Mesuré 2026-08-31 : `kind` seul ne
    // discrimine pas (`oups.json` et `sea-events.json` le portent aussi).
    const estBorne = (s: Site) => s.cles.includes('default') || s.cles.includes('step');
    const bornes = M.deuxBornes.filter(estBorne);
    const tirages = M.deuxBornes.filter((s) => !estBorne(s));
    expect(
      [...new Set(bornes.map((s) => s.doc))].filter((d) => d !== 'reglesOptionnelles.json'),
      'les bornes de DOMAINE d’un réglage ne vivent que dans `reglesOptionnelles.json` : ailleurs, `min,max` est une plage de TIRAGE.',
    ).toEqual([]);
    expect(bornes.length, 'la population des bornes de réglage a disparu : la sonde ne mesure plus rien.').toBeGreaterThan(0);
    expect(
      tirages.filter((s) => s.doc === 'reglesOptionnelles.json'),
      'un réglage porte `min,max` SANS `default` ni `step` : il serait classé plage de tirage (`bornes` passe AVANT `plage` dans le lexique, mais sa co-présence n’est plus vérifiée).',
    ).toEqual([]);
    expect(bornes.filter((b) => tirages.includes(b)), 'intersection non vide entre bornes et tirages.').toEqual([]);
  });

  it('C — la fourchette EMBOÎTÉE `{range: {min, max}}` n’existe NULLE PART', () => {
    // La cible que le lexique déclarait avant le 2026-08-31 (« portée par `range` », #1463 S1) :
    // 0 objet la portait. La cible retenue est la fourchette PLATE, celle que `findTableEntry` lit.
    expect(
      M.emboites,
      'un objet emboîte sa fourchette sous `range` : `findTableEntry` (`src/engine/tables.ts`) lit la forme PLATE `{min, max}` — emboîter fork le lookup partagé.',
    ).toEqual([]);
  });
});

describe('Couverture des tables de création', () => {
  const source = { book: 'livre-de-base', page: 40 };
  const repere = (id: string, min: number, max: number) => ({ id, label: id, min, max });
  const demeure = (id: string, min: number, max: number) => ({
    ...versDisque(celestialHouses[0]), ...repere(id, min, max),
  });

  it('les repères des demeures couvrent 1 à 10 dans tout ordre (ADE II 03 l.504-512)', () => {
    const premieres = demeure('premieres', 1, 5);
    const suivantes = demeure('suivantes', 6, 10);
    expect(validateDataset('astrology.json', [suivantes, premieres], catalogueDuProcessus())).toBeNull();
    expect(validateDataset('astrology.json', [premieres, { ...suivantes, min: 7 }], catalogueDuProcessus())).toMatch(/astrology\.json/);
    expect(validateDataset('astrology.json', [premieres, { ...suivantes, max: 11 }], catalogueDuProcessus())).toMatch(/astrology\.json/);
    expect(validateDataset('astrology.json', [{ ...premieres, max: 5.5 }, { ...suivantes, min: 6.5 }], catalogueDuProcessus())).toMatch(/entier/i);
  });

  it.each(['yeux', 'cheveux'] as const)('%s : les rangées de chaque race couvrent le dé de son tableau, en bornes entières (LDB 05 l.744-768)', (tableau) => {
    const cat = catalogueDuProcessus();
    const races = collectionDuCatalogue('races', cat);
    const avec = (entries: unknown[]) => validateDataset('races.json', races.map((r) => (r.id === 'gnome' ? { ...r, [tableau]: { ...r[tableau], entries } } : r)), cat);
    const de = deDuTableauDeCouleur(tableau, cat);
    const [bas, haut] = [de.n, de.n * de.sides];
    const premiere = repere('premiere', bas, bas + 1);
    const seconde = repere('seconde', bas + 2, haut);
    expect(avec([seconde, premiere])).toBeNull();
    expect(avec([premiere, { ...seconde, min: bas + 3 }])).toMatch(new RegExp(`gnome › ${tableau}.*couvr`, 'i'));
    expect(avec([premiere, { ...seconde, max: haut - 1 }])).toMatch(/couvr/i);
    expect(avec([{ ...premiere, min: bas - 1 }, seconde])).toMatch(/couvr/i);
    expect(avec([{ ...premiere, max: bas + 1.5 }, { ...seconde, min: bas + 2.5 }])).toMatch(/entier/i);
    expect(avec([premiere, { ...seconde, label: '' }])).not.toBeNull();
  });

  it.each([['yeux', 'eyes.json'], ['cheveux', 'hairs.json']] as const)('%s : le document de race refusé sous un dé de tableau que ses rangées ne couvrent plus', (tableau, fichier) => {
    const livre = livreDe(catalogueDuProcessus());
    const document = livre[fichier]!;
    const sous = (die: { n: number; sides: number }) => catalogueDeTest({ ...livre, [fichier]: { ...document, tirage: { die } } });
    expect(validateDataset('races.json', livre['races.json'], sous(document.tirage.die))).toBeNull();
    expect(validateDataset('races.json', livre['races.json'], sous({ n: 1, sides: 10 }))).toMatch(new RegExp(`› ${tableau} : .*couvr`, 'i'));
  });

  it.each(['age', 'taille', 'yeux', 'cheveux'] as const)('%s : la sous-table d’une race porte sa provenance, `source` ou `maison`, jamais ni l’une ni l’autre', (cle) => {
    const cat = catalogueDuProcessus();
    const races = collectionDuCatalogue('races', cat);
    const avec = (provenance: Record<string, unknown>) => validateDataset('races.json', races.map((r) => {
      if (r.id !== 'gnome') return r;
      const { source: _source, ...sansProvenance } = r[cle];
      return { ...r, [cle]: { ...sansProvenance, ...provenance } };
    }), cat);
    expect(avec({ maison: 'valeur d’adaptation d’une race de campagne' })).toBeNull();
    expect(avec({})).toMatch(/provenance manquante/);
  });

  const signe = (id: string, min: number, max: number) => ({
    ...repere(id, min, max), source, desc: 'Un signe.', signe: 'Signe', classique: 'Classique',
    ascendant: 'Ascendant', dates: 'Dates', dieux: 'Dieux', appearance: 'Apparence',
  });
  const simple = signe('simple', 1, 3);
  const rangee = signe('rangee', 4, 6);
  const variante = (id: string, sub: { min: number; max: number }) => ({ ...repere(id, 4, 6), source, sub });
  const varianteA = variante('variante-a', { min: 1, max: 2 });
  const varianteB = variante('variante-b', { min: 3, max: 4 });
  const table = {
    id: 'table-test', type: 'stars', label: 'Table de test', source, die: { n: 1, sides: 6 }, sub: { die: { n: 1, sides: 4 } },
  };
  const erreursDesSignes = (entries: unknown[]) => validateDataset('stars.json', { ...table, entries }, catalogueDuProcessus());

  it('un groupe à largeur et rattachement communs couvre le sous-dé, dans tout ordre', () => {
    expect(erreursDesSignes([varianteB, simple, varianteA, rangee])).toBeNull();
    expect(erreursDesSignes([simple, rangee, varianteA, { ...varianteB, max: 5 }])).toMatch(/stars\.json/);
    expect(erreursDesSignes([simple, rangee, varianteA, { ...varianteB, min: 5 }])).toMatch(/stars\.json/);
    expect(erreursDesSignes([simple, rangee, varianteA])).toMatch(/stars\.json/);
    expect(erreursDesSignes([simple, varianteA, varianteB]), 'une bande à variantes sans sa rangée').toMatch(/stars\.json/);
    expect(erreursDesSignes([simple, rangee, varianteA, signe('intrus', 4, 6), varianteB])).toMatch(/stars\.json/);
    expect(erreursDesSignes([simple, signe('doublon', 1, 3), rangee, varianteA, varianteB])).toMatch(/stars\.json/);
  });

  it('la rangée porte ses champs imprimés, ses variantes ne les répètent pas. ADE II 03 l.42-63', () => {
    expect(erreursDesSignes([simple, rangee, { ...varianteA, desc: 'Un signe.' }, varianteB])).toMatch(/variante « variante-a » porte desc/);
    const { desc: _desc, ...sansDesc } = rangee;
    expect(erreursDesSignes([simple, sansDesc, varianteA, varianteB])).toMatch(/rangée « rangee » ne porte pas desc/);
  });

  it('les plages principales et secondaires couvrent leur dé sans trou, recouvrement ou fraction', () => {
    expect(erreursDesSignes([{ ...simple, max: 2 }, rangee, varianteA, varianteB])).toMatch(/couvr/i);
    expect(erreursDesSignes([{ ...simple, max: 4 }, rangee, varianteA, varianteB])).toMatch(/couvr/i);
    expect(erreursDesSignes([simple, rangee, varianteA, { ...varianteB, sub: { min: 4, max: 4 } }])).toMatch(/couvr/i);
    expect(erreursDesSignes([simple, rangee, varianteA, { ...varianteB, sub: { min: 2, max: 4 } }])).toMatch(/couvr/i);
    expect(erreursDesSignes([
      simple, rangee, { ...varianteA, sub: { min: 1, max: 2.5 } }, { ...varianteB, sub: { min: 3.5, max: 4 } },
    ])).toMatch(/entier/i);
  });
});
