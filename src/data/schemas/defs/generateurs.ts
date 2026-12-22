/**
 * Schéma de `generateurs.json` — les générateurs composés : une suite d'étapes tirées, et leur sortie. Le chargement
 * refuse ce que le tirage (`src/noyau/generateur.ts`) ne saurait jouer (`etapesJouables`). MyEdO/game#7489
 */
import { document } from '../grammaire/document';
import { ouvrirPortees } from '../grammaire/collection-cle';
import { etapesDuGenerateurSchema, ETAPES_DU_GENERATEUR, sortieDuGenerateurSchema } from '../grammaire/generateur';
import { affinerAvecCatalogues } from '../grammaire/ref';
import { issueDeTable } from '../catalogue/effectTables';
import { entreeDe, type Catalogue } from '../catalogue/catalogue';
import { formatDice, type DiceSpec } from '../../../engine/dice';
import type { z } from 'zod';

export const file = 'generateurs.json';
export const famille = 'entite';

type Etapes = z.output<typeof etapesDuGenerateurSchema>;
type Tirage = Etapes[number]['tirage'];
type TableTirable = Extract<Tirage, { sur: 'table' }>['table'];
type Document = { etapes: Etapes; sortie: z.output<typeof sortieDuGenerateurSchema> };
type Chemin = readonly (string | number)[];
type Dire = (chemin: Chemin, message: string) => void;

/** Le dé et les ids des rangées d'une table, `undefined` si elle ne se tire pas ; une table absente, sa `ref` la refuse. */
function rangeesDeLaTable({ type, id }: TableTirable, chemin: Chemin, dire: Dire, cat: Catalogue): { die: DiceSpec; ids: string[] } | undefined {
  if (type === 'especesAleatoires') {
    const tableau = entreeDe('especesAleatoires', id, cat);
    return tableau && { die: tableau.die, ids: tableau.entries.map((r) => r.id) };
  }
  const table = entreeDe('effectTables', id, cat);
  if (!table) return undefined;
  const issue = table.die && issueDeTable(table);
  if (!table.die || !issue) {
    dire(chemin, `table « ${id} » non tirable : une étape tire une table à dé, à enjeu, dont chaque rangée a un id`);
    return undefined;
  }
  return { die: table.die, ids: issue.entries.map((r) => r.id) };
}

/** Les fautes d'un générateur sous `cat` : une étape lue qui n'est pas antérieure ; une lecture qui cite une rangée
 *  absente ou n'en couvre pas une ; une table non tirable ; une étape dont les tables n'ont pas le même dé ; une sortie
 *  « PNJ » dont une étape ne rend pas ce qu'elle nomme. Une étape absente, sa `ref` la refuse. */
function etapesJouables({ etapes, sortie }: Document, dire: Dire, cat: Catalogue): void {
  /** Les ids des rangées que chaque étape peut tirer ; `undefined` : une faute de l'étape les tait. */
  const rangees = new Map<string, ReadonlySet<string> | undefined>();
  const connues = new Set(etapes.map((e) => e.id));
  const lire = (etape: string, chemin: Chemin): ReadonlySet<string> | undefined => {
    if (connues.has(etape) && !rangees.has(etape)) dire(chemin, `étape « ${etape} » lue avant d’être tirée : une étape ne lit qu’une étape antérieure`);
    return rangees.get(etape);
  };
  const couvrir = (etape: string, parRangee: Readonly<Record<string, unknown>>, chemin: Chemin, champ: string): void => {
    const tirees = lire(etape, [...chemin, 'etape']);
    if (!tirees) return;
    for (const id of Object.keys(parRangee)) if (!tirees.has(id)) dire([...chemin, champ, id], `rangée « ${id} » absente de l’étape « ${etape} »`);
    const nues = [...tirees].filter((id) => !(id in parRangee));
    if (nues.length) dire([...chemin, champ], `chaque rangée de l’étape « ${etape} » a sa valeur ; sans la sienne : ${nues.map((id) => `« ${id} »`).join(', ')}`);
  };
  const especesDe = (etape: string, chemin: Chemin) => {
    const ids = [...(lire(etape, chemin) ?? [])];
    const inconnue = ids.find((id) => !entreeDe('species', id, cat));
    if (inconnue !== undefined) dire(chemin, `l’étape « ${etape} » ne tire pas une espèce : sa rangée « ${inconnue} » n’en désigne aucune`);
    return inconnue === undefined ? ids.map((id) => entreeDe('species', id, cat)!) : [];
  };
  const tablesDe = (tirage: Tirage, chemin: Chemin): ({ die: DiceSpec; ids: string[] } | undefined)[] => {
    switch (tirage.sur) {
      case 'table': return [rangeesDeLaTable(tirage.table, [...chemin, 'table'], dire, cat)];
      case 'selon':
        couvrir(tirage.etape.id, tirage.tables, chemin, 'tables');
        return Object.entries(tirage.tables).map(([rangee, table]) => rangeesDeLaTable(table, [...chemin, 'tables', rangee], dire, cat));
      case 'carrieres':
        return [...new Set(especesDe(tirage.etape.id, [...chemin, 'etape']).map((sp) => sp.refCareer))].map((id) => {
          const colonne = entreeDe('carrieresAleatoires', id, cat);
          return colonne?.die && { die: colonne.die, ids: colonne.entries.map((r) => r.id) };
        });
    }
  };
  etapes.forEach((etape, rang) => {
    const chemin = ['etapes', rang, 'tirage'];
    const tables = tablesDe(etape.tirage, chemin);
    const lues = tables.flatMap((t) => t ?? []);
    if (new Set(lues.map(({ die }) => formatDice(die))).size > 1) dire(chemin, `les tables de l’étape « ${etape.id} » se tirent au même dé : l’étape n’en garde qu’un`);
    if (etape.mod) couvrir(etape.mod.etape.id, etape.mod.parRangee, ['etapes', rang, 'mod'], 'parRangee');
    rangees.set(etape.id, lues.length && lues.length === tables.length ? new Set(lues.flatMap((t) => t.ids)) : undefined);
  });
  if (sortie.genre !== 'pnj') return;
  const sansProfil = especesDe(sortie.espece.id, ['sortie', 'espece']).find((sp) => !sp.profilStandard);
  if (sansProfil) dire(['sortie', 'espece'], `espèce « ${sansProfil.id} » sans profil standard : un PNJ part du profil du Bestiaire de son espèce`);
  const horsCarriere = [...(rangees.get(sortie.carriere.id) ?? [])].find((id) => !entreeDe('careers', id, cat));
  if (horsCarriere !== undefined) dire(['sortie', 'carriere'], `l’étape « ${sortie.carriere.id} » ne tire pas une carrière : sa rangée « ${horsCarriere} » n’en désigne aucune`);
  for (const champ of ['niveau', 'sexe'] as const) couvrir(sortie[champ].etape.id, sortie[champ].parRangee, ['sortie', champ], 'parRangee');
}

const doc = document(
  'generateurs',
  famille,
  { etapes: etapesDuGenerateurSchema, sortie: sortieDuGenerateurSchema },
  {
    etapes: { label: 'Étapes', hint: 'Tirées dans l’ordre ; chacune peut lire une étape antérieure' },
    sortie: { label: 'Sortie', hint: 'Ce que les étapes tirées composent' },
  },
  {
    codex: { keys: ['generateurs'] },
    edit: { dataset: 'generateurs' },
  },
  {
    affinerEntree: (entree) => ouvrirPortees(affinerAvecCatalogues(entree, (lire) => {
      const cat = lire.catalogueLu('table', 'especesAleatoires', 'carrieresAleatoires', 'species', 'career');
      return (valeur, ctx) => etapesJouables(valeur as unknown as Document, (path, message) => ctx.addIssue({ code: 'custom', path: [...path], message }), cat());
    }), [ETAPES_DU_GENERATEUR]),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
