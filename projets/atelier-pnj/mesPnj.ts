/** Le document de l'Atelier des PNJ (version 2) : les PNJ gardés, chacun une entité personnage du schéma de Scène dans
 *  son enveloppe (notes, rencontre, apparence et description), gardé au stockage du navigateur, exporté et importé en fichier. Validé à sa
 *  frontière : l'enveloppe par son schéma, chaque entité par celui du noyau (`fautesDuPersonnage`), une entité fautive
 *  écartée avec sa faute. MyEdO/game#5705 */
import { z } from 'zod';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { cheminLisible, fautesDuPersonnage, lireLeBrouillon, type ChoixDuBrouillon, type SceneEntity } from './atelier';

/** La marque du document de l'atelier. */
export const FORMAT = 'atelier-des-pnj';
/** La clé du document au stockage du navigateur ; `pnj-saved` est celle de la version 1. */
export const CLE_DU_STOCKAGE = 'atelier-des-pnj-v2';

/** Un PNJ gardé : son entité, ses notes, la rencontre qui le range ; ce que l'encadré imprime au-dessus de sa fiche, son
 *  sous-titre s'il l'écrit, sa description d'accroche et, si l'auteur les y met, son apparence et ses notes
 *  (MyEdO/game#5815), sa bourse sauf s'il l'en ôte (MyEdO/game#5816) ; créé façon PJ, les choix du brouillon que sa
 *  fiche suit. */
export interface PnjGarde {
  entite: SceneEntity; notes?: string; rencontre?: string; sousTitre?: string;
  apparence?: string; description?: string; apparenceDansLEncadre?: true; notesDansLEncadre?: true; bourseHorsDeLEncadre?: true; brouillon?: ChoixDuBrouillon;
}

/** L'enveloppe d'un PNJ, l'entité jugée à part. */
const enveloppeSchema = z.strictObject({
  entite: z.unknown(), notes: z.string().optional(), rencontre: z.string().optional(), sousTitre: z.string().optional(),
  apparence: z.string().optional(), description: z.string().optional(), apparenceDansLEncadre: z.literal(true).optional(), notesDansLEncadre: z.literal(true).optional(),
  bourseHorsDeLEncadre: z.literal(true).optional(), brouillon: z.unknown().optional(),
});
/** Le document : sa marque, sa version, ses PNJ. */
const documentSchema = z.strictObject({ format: z.literal(FORMAT), version: z.literal(2), pnj: z.array(z.unknown()) });

/** Ce qu'une lecture du document garde, et ce qu'elle écarte, chaque refus dit. */
interface Lecture { pnj: PnjGarde[]; refus: string[] }

/** Le refus d'un export de l'atelier d'origine. */
export const REFUS_DE_LA_VERSION_1 = 'export de l’ancien atelier : passez-le d’abord par Convertir un export v1';

/** Le document lu dans `texte` : ses PNJ admis et le refus de chaque écarté ; un document illisible, d'un autre format
 *  ou de la version 1 est refusé entier. */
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
  const doc = documentSchema.safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const lecture: Lecture = { pnj: [], refus: [] };
  doc.data.pnj.forEach((x, i) => {
    const env = enveloppeSchema.safeParse(x);
    if (!env.success) return void lecture.refus.push(`PNJ ${i + 1} : ${env.error.issues[0].message}`);
    const fautes = fautesDuPersonnage(env.data.entite);
    if (fautes.length || (env.data.entite as { kind?: unknown }).kind !== 'personnage') {
      return void lecture.refus.push(`PNJ ${i + 1} : ${fautes.map((f) => `${cheminLisible(f.lieu)} : ${f.message}`).join(' ; ') || 'ce n’est pas un personnage'}`);
    }
    const { brouillon: brut, ...enveloppe } = env.data;
    const entite = env.data.entite as SceneEntity;
    const lu = brut === undefined ? {} : lireLeBrouillon(entite, brut);
    if ('refus' in lu) return void lecture.refus.push(`PNJ ${i + 1} : ${lu.refus}`);
    lecture.pnj.push({ ...enveloppe, entite, ...lu });
  });
  return lecture;
}

/** Le document des PNJ `pnj`, en texte. */
export const ecrireLeDocument = (pnj: readonly PnjGarde[]): string => JSON.stringify({ format: FORMAT, version: 2, pnj }, null, 1);

/** Les PNJ gardés au stockage du navigateur (`stockageWeb`), et le refus de chaque écarté ; aucun sans stockage ni
 *  document. */
export function chargerMesPnj(): Lecture {
  let texte: string | null;
  try {
    texte = stockageWeb('localStorage')?.getItem(CLE_DU_STOCKAGE) ?? null;
  } catch {
    texte = null;
  }
  if (texte === null) return { pnj: [], refus: [] };
  const lu = lireLeDocument(texte);
  return 'erreur' in lu ? { pnj: [], refus: [lu.erreur] } : lu;
}

/** Garde les PNJ `pnj` au stockage du navigateur ; faux si le stockage est absent ou refuse. */
export function garderMesPnj(pnj: readonly PnjGarde[]): boolean {
  try {
    const s = stockageWeb('localStorage');
    if (!s) return false;
    s.setItem(CLE_DU_STOCKAGE, ecrireLeDocument(pnj));
    return true;
  } catch {
    return false;
  }
}
