/** Le document de l'Atelier des PNJ (version 4) : les PNJ gardés, chacun une entité personnage du schéma de Scène dans
 *  son enveloppe (notes, rencontre, apparence et description), et les rencontres où ils se rangent, chacune sa scène du
 *  schéma de Scène et la rencontre du noyau qu'on y lance ; gardé au stockage du navigateur, exporté et importé en
 *  fichier. Validé à sa frontière : l'enveloppe par son schéma, chaque entité par celui du noyau (`fautesDuPersonnage`),
 *  chaque scène par la porte du noyau (`parseSceneDeProjet`), un PNJ ou une rencontre fautif écarté avec sa faute ; un
 *  document de la version 2 ou 3 converti (`conversion-v2.ts`, `conversion-v3.ts`). MyEdO/game#5705, MyEdO/game#6549,
 *  MyEdO/game#6123 */
import { z } from 'zod';
import { areneDuCombat, RENCONTRE_DE_L_ARENE } from '../../src/hote/combat';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { lireLeTexte, retirerLaCle } from '../../src/lib/stockage';
import {
  catalogue,
  fauteLisible,
  fautesDuPersonnage,
  lireLeBrouillon,
  parseSceneDeProjet,
  ProjetRefuse,
  type ChoixDuBrouillon,
  type Scene,
  type SceneEntity,
} from './atelier';
import { CLE_DU_PNJ_EN_COURS_V2, CLE_DU_STOCKAGE_V2, convertirLeDocumentV2 } from './conversion-v2';
import { CLE_DU_PNJ_EN_COURS_V3, CLE_DU_STOCKAGE_V3, convertirLeDocumentV3 } from './conversion-v3';
import { LONGUEURS, SORTES_DE_DESCRIPTIONS, type Descriptions } from '../../src/hote/ficheDePnj';

/** La marque du document de l'atelier. */
export const FORMAT = 'atelier-des-pnj';
/** La clé du document au stockage du navigateur. */
export const CLE_DU_STOCKAGE = 'atelier-des-pnj-v4';
/** La clé du PNJ en cours au stockage du navigateur, repris au rechargement. MyEdO/game#5817 */
export const CLE_DU_PNJ_EN_COURS = 'atelier-des-pnj-v4-en-cours';
/** Les champs que « PNJ au hasard » ne tire pas, figés par leur cadenas. MyEdO/game#5817 ; MyEdO/game#6622 */
export const CADENAS = ['profil', 'carriere', 'classe', 'niveau', 'nom', 'genre', 'dieu'] as const;
export type Cadenas = (typeof CADENAS)[number];

/** Un PNJ gardé : son entité, ses notes, la rencontre qui le range, par son nom ; ce que l'encadré imprime au-dessus de
 *  sa fiche, son sous-titre s'il l'écrit, sa description d'accroche et, si l'auteur les y met, son apparence et ses notes
 *  (MyEdO/game#5815), sa bourse s'il l'y met (MyEdO/game#5816, MyEdO/game#5817), les descriptions qu'il y imprime et les
 *  champs qu'il fige au hasard (MyEdO/game#5817) ; créé façon PJ, les choix du brouillon que sa fiche suit. */
export interface PnjGarde {
  entite: SceneEntity; notes?: string; rencontre?: string; sousTitre?: string;
  apparence?: string; description?: string; apparenceDansLEncadre?: true; notesDansLEncadre?: true; bourseDansLEncadre?: true; descriptions?: Descriptions; cadenas?: Cadenas[]; brouillon?: ChoixDuBrouillon;
}

/** Une rencontre gardée : son nom, que les PNJ qu'elle range portent ; sa scène, et l'id de la rencontre de la scène
 *  qu'on lance, `null` tant qu'aucun PNJ n'y est enrôlé sur un plateau. MyEdO/game#6549 */
export interface RencontreGardee { nom: string; scene: Scene; combat: string | null }

/** L'enveloppe d'un PNJ, l'entité jugée à part. */
const enveloppeSchema = z.strictObject({
  entite: z.unknown(), notes: z.string().optional(), rencontre: z.string().optional(), sousTitre: z.string().optional(),
  apparence: z.string().optional(), description: z.string().optional(), apparenceDansLEncadre: z.literal(true).optional(), notesDansLEncadre: z.literal(true).optional(),
  bourseDansLEncadre: z.literal(true).optional(), brouillon: z.unknown().optional(),
  descriptions: z.strictObject({ sortes: z.array(z.enum(SORTES_DE_DESCRIPTIONS.map(([k]) => k))), longueur: z.enum(LONGUEURS.map(([k]) => k)) }).optional(),
  cadenas: z.array(z.enum(CADENAS)).optional(),
});
/** Une rencontre, sa scène jugée à part. */
const rencontreSchema = z.strictObject({ nom: z.string().min(1), scene: z.unknown(), combat: z.string().nullable() });
/** Le document : sa marque, sa version, ses PNJ, ses rencontres. */
const documentSchema = z.strictObject({ format: z.literal(FORMAT), version: z.literal(4), pnj: z.array(z.unknown()), rencontres: z.array(z.unknown()) });

/** Ce qu'une lecture du document garde, et ce qu'elle écarte, chaque refus dit. */
export interface Lecture { pnj: PnjGarde[]; rencontres: RencontreGardee[]; refus: string[] }

/** Le refus d'un export de l'atelier d'origine. */
export const REFUS_DE_LA_VERSION_1 = 'export de l’ancien atelier : passez-le d’abord par Convertir un export v1';

/** Le PNJ `x`, `rang`-ième du document, admis, ou le refus qui l'écarte. */
export function lireUnPnj(x: unknown, rang: number): PnjGarde | { refus: string } {
  const env = enveloppeSchema.safeParse(x);
  if (!env.success) return { refus: `PNJ ${rang} : ${env.error.issues[0].message}` };
  const fautes = fautesDuPersonnage(env.data.entite);
  if (fautes.length || (env.data.entite as { kind?: unknown }).kind !== 'personnage') {
    return { refus: `PNJ ${rang} : ${fautes.map(fauteLisible).join(' ; ') || 'ce n’est pas un personnage'}` };
  }
  const { brouillon: brut, ...enveloppe } = env.data;
  const entite = env.data.entite as SceneEntity;
  const lu = brut === undefined ? {} : lireLeBrouillon(entite, brut);
  return 'refus' in lu ? { refus: `PNJ ${rang} : ${lu.refus}` } : { ...enveloppe, entite, ...lu };
}

/** La rencontre neuve `nom` : l'arène vide en plein jour (`areneDuCombat`), et sa rencontre. MyEdO/game#6549 */
export const rencontreNeuve = (nom: string): RencontreGardee =>
  ({ nom, scene: areneDuCombat({ effectif: 0, adversaires: [], lumiere: 'jour' }), combat: RENCONTRE_DE_L_ARENE });

/** `rencontres`, et une rencontre neuve (`rencontreNeuve`) pour chaque rencontre que nomme un PNJ de `pnj` sans y être.
 *  MyEdO/game#6549 */
export function avecLesRencontresDe(pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[]): RencontreGardee[] {
  const noms = new Set(rencontres.map((r) => r.nom));
  const neuves = [...new Set(pnj.flatMap((p) => (p.rencontre && !noms.has(p.rencontre) ? [p.rencontre] : [])))];
  return [...rencontres, ...neuves.map(rencontreNeuve)];
}

/** Les rencontres `bruts` admises, et le refus de chaque écartée : d'un nom déjà pris, d'une scène que la porte du noyau
 *  refuse sous le catalogue de l'atelier, ou dont la rencontre à lancer n'est pas dans sa scène. MyEdO/game#6549 */
function lireLesRencontres(bruts: readonly unknown[]): { rencontres: RencontreGardee[]; refus: string[] } {
  const lues: { rencontres: RencontreGardee[]; refus: string[] } = { rencontres: [], refus: [] };
  bruts.forEach((x, i) => {
    const r = rencontreSchema.safeParse(x);
    if (!r.success) return void lues.refus.push(`Rencontre ${i + 1} : ${r.error.issues[0].message}`);
    const { nom, combat } = r.data;
    if (lues.rencontres.some((l) => l.nom === nom)) return void lues.refus.push(`Rencontre « ${nom} » : ce nom est déjà celui d’une autre rencontre`);
    let scene: Scene;
    try {
      scene = parseSceneDeProjet(r.data.scene, catalogue());
    } catch (err) {
      if (!(err instanceof ProjetRefuse)) throw err;
      return void lues.refus.push(`Rencontre « ${nom} » : ${err.message}`);
    }
    if (combat !== null && !scene.encounters.some((enc) => enc.id === combat)) return void lues.refus.push(`Rencontre « ${nom} » : la rencontre « ${combat} » n’est pas dans sa scène`);
    lues.rencontres.push({ nom, scene, combat });
  });
  return lues;
}

/** Le document lu dans `texte` : ses PNJ et ses rencontres admis, une rencontre neuve pour chaque rencontre nommée sans
 *  scène (`avecLesRencontresDe`), et le refus de chaque écarté ; un document de la version 2 ou 3 converti
 *  (`convertirLeDocumentV2`, `convertirLeDocumentV3`) ; un document illisible, d'un autre format ou de la version 1 est refusé entier. */
export function lireLeDocument(texte: string): Lecture | { erreur: string } {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return { erreur: 'Ce fichier n’est pas un document de l’atelier.' };
  }
  const tete = z.looseObject({ format: z.literal(FORMAT), version: z.number() }).safeParse(brut);
  if (!tete.success) return { erreur: 'Ce fichier n’est pas un document de l’atelier.' };
  if (tete.data.version === 1) return { erreur: REFUS_DE_LA_VERSION_1 };
  if (tete.data.version === 2) return convertirLeDocumentV2(brut);
  const doc = documentSchema.safeParse(tete.data.version === 3 ? convertirLeDocumentV3(brut) : brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const lecture: Lecture = { pnj: [], rencontres: [], refus: [] };
  doc.data.pnj.forEach((x, i) => {
    const lu = lireUnPnj(x, i + 1);
    if ('refus' in lu) lecture.refus.push(lu.refus);
    else lecture.pnj.push(lu);
  });
  const { rencontres, refus } = lireLesRencontres(doc.data.rencontres);
  return { pnj: lecture.pnj, rencontres: avecLesRencontresDe(lecture.pnj, rencontres), refus: [...lecture.refus, ...refus] };
}

/** Le document des PNJ `pnj` et des rencontres `rencontres`, en texte. */
export const ecrireLeDocument = (pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[]): string =>
  JSON.stringify({ format: FORMAT, version: 4, pnj, rencontres }, null, 1);

/** Garde les PNJ `pnj` et les rencontres `rencontres` sous la clé `cle` au stockage du navigateur ; faux si le stockage
 *  est absent ou refuse. */
function garder(cle: string, pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[]): boolean {
  try {
    const s = stockageWeb('localStorage');
    if (!s) return false;
    s.setItem(cle, ecrireLeDocument(pnj, rencontres));
    return true;
  } catch {
    return false;
  }
}

/** Le document gardé sous la clé `cle` au stockage du navigateur (`stockageWeb`), et le refus de chaque écarté ; sans
 *  lui, celui de la première des clés `anciennes` qui en garde un, converti, réécrit sous `cle` et retiré de la sienne ;
 *  vide sans stockage ni document. */
function charger(cle: string, anciennes: readonly string[]): Lecture {
  const stockage = stockageWeb('localStorage');
  const tenue = [cle, ...anciennes].find((k) => lireLeTexte(stockage, k) !== null);
  if (tenue === undefined) return { pnj: [], rencontres: [], refus: [] };
  const lu = lireLeDocument(lireLeTexte(stockage, tenue)!);
  if ('erreur' in lu) return { pnj: [], rencontres: [], refus: [lu.erreur] };
  if (tenue !== cle && garder(cle, lu.pnj, lu.rencontres)) retirerLaCle(stockage, tenue);
  return lu;
}

/** Les PNJ et les rencontres gardés au stockage du navigateur, et le refus de chaque écarté. */
export const chargerMesPnj = (): Lecture => charger(CLE_DU_STOCKAGE, [CLE_DU_STOCKAGE_V3, CLE_DU_STOCKAGE_V2]);
/** Garde les PNJ `pnj` et les rencontres `rencontres` au stockage du navigateur ; faux si le stockage est absent ou
 *  refuse. */
export const garderMesPnj = (pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[]): boolean => garder(CLE_DU_STOCKAGE, pnj, rencontres);
/** Le PNJ en cours gardé au stockage du navigateur, `undefined` s'il n'y en a pas. MyEdO/game#5817 */
export const chargerLePnjEnCours = (): PnjGarde | undefined => charger(CLE_DU_PNJ_EN_COURS, [CLE_DU_PNJ_EN_COURS_V3, CLE_DU_PNJ_EN_COURS_V2]).pnj[0];
/** Garde le PNJ en cours `p` au stockage du navigateur. MyEdO/game#5817 */
export const garderLePnjEnCours = (p: PnjGarde): boolean => garder(CLE_DU_PNJ_EN_COURS, [p], []);
