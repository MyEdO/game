/**
 * Schéma de `generateurs.json` — les générateurs composés : une suite d'étapes tirées, et leur sortie. Le chargement
 * refuse ce que le tirage (`src/noyau/generateur.ts`) ne saurait jouer (`etapesJouables`). MyEdO/game#7489
 */
import { document } from '../../grammaire/document';
import { ouvrirPortees } from '../../grammaire/collection-cle';
import { etapesDuGenerateurSchema, ETAPES_DU_GENERATEUR, sortieDuGenerateurSchema } from '../../grammaire/generateur';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { tableDeLEtape } from '../../catalogue/effectTables';
import { entreeDe, type Catalogue } from '../../catalogue/catalogue';
import { formatDice, type DiceSpec } from '../../../../engine/dice';
import type { z } from 'zod';

export const file = 'generateurs.json';
export const famille = 'entite';

type Etapes = z.output<typeof etapesDuGenerateurSchema>;
type Tirage = Etapes[number]['tirage'];
type TableTirable = Extract<Tirage, { sur: 'table' }>['table'];
type Sortie = z.output<typeof sortieDuGenerateurSchema>;
type Document = { etapes: Etapes; sortie: Sortie };
type Chemin = readonly (string | number)[];
type Dire = (chemin: Chemin, message: string) => void;

/** Le dé et les ids des rangées d'une table, `undefined` si elle ne se tire pas ; une table absente, sa `ref` la refuse. */
function rangeesDeLaTable({ type, id }: TableTirable, chemin: Chemin, dire: Dire, cat: Catalogue): { die: DiceSpec; ids: string[] } | undefined {
  const lue = tableDeLEtape({ type, id }, cat);
  if (!lue && type === 'table' && entreeDe('effectTables', id, cat)) dire(chemin, `table « ${id} » non tirable : une étape tire une table à dé, à enjeu, dont chaque rangée a un id`);
  return lue && { die: lue.die, ids: lue.entries.map((r) => r.id) };
}

/** Les fautes des apports d'un établissement sous `cat` : une offre citée hors du répertoire, ou du répertoire sans apport
 *  qui la pose ; un échange dont aucun apport antérieur n'a pu poser l'offre ; un même id de couchage, ou la qualité du
 *  repos, écrits par deux apports ; un repos sur une sorte sans hébergement. */
function apportsJouables({ sorte, offres, apports }: Extract<Sortie, { genre: 'etablissement' }>, dire: Dire, cat: Catalogue): void {
  const repertoire = new Set(offres.map((o) => o.id));
  const type = entreeDe('lieuxServices', sorte.id, cat);
  /** Les offres et les parts du repos qu'un apport antérieur a pu écrire. */
  const posables = new Set<string>();
  const ecrits = new Set<string>();
  for (const [i, { parRangee }] of apports.entries()) {
    const siennes = new Set<string>();
    const siens = new Set<string>();
    const poser = (id: string, chemin: Chemin) => {
      if (repertoire.has(id)) siennes.add(id);
      else dire(chemin, `offre « ${id} » hors du répertoire du générateur`);
    };
    const ecrire = (part: string, chemin: Chemin, quoi: string) => {
      if (ecrits.has(part)) dire(chemin, `${quoi} : un autre apport l’écrit déjà`);
      siens.add(part);
    };
    for (const [rangee, apport] of Object.entries(parRangee)) {
      const chemin = ['sortie', 'apports', i, 'parRangee', rangee];
      for (const [de, vers] of Object.entries(apport.remplace ?? {})) {
        if (!repertoire.has(de)) dire([...chemin, 'remplace', de], `offre « ${de} » hors du répertoire du générateur`);
        else if (!posables.has(de)) dire([...chemin, 'remplace', de], `offre « ${de} » qu’aucun apport antérieur ne pose`);
        if (vers !== null) poser(vers, [...chemin, 'remplace', de]);
      }
      for (const [j, id] of (apport.offres ?? []).entries()) poser(id, [...chemin, 'offres', j]);
      if (!apport.rest) continue;
      if (type && !type.hebergement) dire([...chemin, 'rest'], `la sorte « ${sorte.id} » n’est pas un hébergement : elle n’a pas de repos`);
      if (apport.rest.qualiteDuRepos) ecrire('quality', [...chemin, 'rest', 'qualiteDuRepos'], 'qualité du repos');
      for (const [j, { id }] of (apport.rest.couchages ?? []).entries()) ecrire(`couchages/${id}`, [...chemin, 'rest', 'couchages', j], `couchage « ${id} »`);
    }
    for (const id of siennes) posables.add(id);
    for (const part of siens) ecrits.add(part);
  }
  for (const [i, { id }] of offres.entries()) if (!posables.has(id)) dire(['sortie', 'offres', i], `offre « ${id} » qu’aucun apport ne pose`);
}

/** Les fautes d'un générateur sous `cat` : une étape lue qui n'est pas antérieure ; une lecture qui cite une rangée
 *  absente ou n'en couvre pas une ; une table non tirable ; une étape dont les tables n'ont pas le même dé ; une sortie
 *  « PNJ » dont une étape ne rend pas ce qu'elle nomme ; une étape facultative lue ailleurs que dans un apport ; un
 *  établissement que ses apports ne sauraient composer (`apportsJouables`) ; un grimoire dont une rangée n'a pas sa valeur. Une étape absente, sa `ref` la refuse. */
function etapesJouables({ etapes, sortie }: Document, dire: Dire, cat: Catalogue): void {
  /** Les ids des rangées que chaque étape peut tirer ; `undefined` : une faute de l'étape les tait. */
  const rangees = new Map<string, ReadonlySet<string> | undefined>();
  const connues = new Set(etapes.map((e) => e.id));
  const facultatives = new Set(etapes.flatMap((e) => (e.si ? [e.id] : [])));
  const lire = (etape: string, chemin: Chemin): ReadonlySet<string> | undefined => {
    if (connues.has(etape) && !rangees.has(etape)) dire(chemin, `étape « ${etape} » lue avant d’être tirée : une étape ne lit qu’une étape antérieure`);
    if (facultatives.has(etape)) dire(chemin, `étape « ${etape} » facultative : seul un apport la lit`);
    return rangees.get(etape);
  };
  const connaitre = (etape: string, tirees: ReadonlySet<string> | undefined, id: string, chemin: Chemin): void => {
    if (tirees && !tirees.has(id)) dire(chemin, `rangée « ${id} » absente de l’étape « ${etape} »`);
  };
  const couvrir = (etape: string, parRangee: Readonly<Record<string, unknown>>, chemin: Chemin, champ: string): void => {
    const tirees = lire(etape, [...chemin, 'etape']);
    if (!tirees) return;
    for (const id of Object.keys(parRangee)) connaitre(etape, tirees, id, [...chemin, champ, id]);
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
        return [...new Set(especesDe(tirage.etape.id, [...chemin, 'etape']).map((sp) => sp.refCareer?.id))].map((id) => {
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
    if (etape.si) {
      const tirees = lire(etape.si.etape.id, ['etapes', rang, 'si', 'etape']);
      for (const [i, id] of etape.si.rangees.entries()) connaitre(etape.si.etape.id, tirees, id, ['etapes', rang, 'si', 'rangees', i]);
    }
    rangees.set(etape.id, lues.length && lues.length === tables.length ? new Set(lues.flatMap((t) => t.ids)) : undefined);
  });
  if (sortie.genre === 'etablissement') {
    lire(sortie.nom.id, ['sortie', 'nom']);
    const nom = etapes.find((e) => e.id === sortie.nom.id)?.tirage;
    const tables = nom && (nom.sur === 'table' ? [nom.table] : nom.sur === 'selon' ? Object.values(nom.tables) : []);
    const muette = (t: TableTirable) => t.type !== 'table' || entreeDe('effectTables', t.id, cat)?.entries.some((r) => !r.label);
    if (tables && (!tables.length || tables.some(muette))) dire(['sortie', 'nom'], `l’étape « ${sortie.nom.id} » ne nomme pas un établissement : elle tire une table dont chaque rangée a son libellé`);
    for (const [i, { etape, parRangee }] of sortie.apports.entries())
      for (const id of Object.keys(parRangee)) connaitre(etape.id, rangees.get(etape.id), id, ['sortie', 'apports', i, 'parRangee', id]);
    return apportsJouables(sortie, dire, cat);
  }
  if (sortie.genre === 'grimoire') {
    for (const [i, { tirage, mod, si }] of etapes.entries()) if (tirage.sur !== 'table' || tirage.table.type !== 'table' || mod || si) dire(['etapes', i], 'une étape de grimoire se tire à plat, sur une table de `tables.json`');
    for (const champ of ['count', 'niMax', 'fonds'] as const) couvrir(sortie[champ].etape.id, sortie[champ].parRangee, ['sortie', champ], 'parRangee');
    for (const [i, { etape, parRangee }] of sortie.apports.entries()) couvrir(etape.id, parRangee, ['sortie', 'apports', i], 'parRangee');
    return;
  }
  if (sortie.genre !== 'pnj') return;
  const sansProfil = especesDe(sortie.race.id, ['sortie', 'race']).find((sp) => !sp.profilStandard);
  if (sansProfil) dire(['sortie', 'race'], `espèce « ${sansProfil.id} » sans profil standard : un PNJ part du profil du Bestiaire de son espèce`);
  const horsCarriere = [...(lire(sortie.carriere.id, ['sortie', 'carriere']) ?? [])].find((id) => !entreeDe('careers', id, cat));
  if (horsCarriere !== undefined) dire(['sortie', 'carriere'], `l’étape « ${sortie.carriere.id} » ne tire pas une carrière : sa rangée « ${horsCarriere} » n’en désigne aucune`);
  for (const champ of ['niveau', 'sex'] as const) couvrir(sortie[champ].etape.id, sortie[champ].parRangee, ['sortie', champ], 'parRangee');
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
      const cat = lire.catalogueLu('table', 'especesAleatoires', 'carrieresAleatoires', 'species', 'career', 'serviceDeLieu');
      return (valeur, ctx) => etapesJouables(valeur as unknown as Document, (path, message) => ctx.addIssue({ code: 'custom', path: [...path], message }), cat());
    }), [ETAPES_DU_GENERATEUR]),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
