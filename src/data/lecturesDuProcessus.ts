/**
 * LECTURES DU PROCESSUS (#1686 lot 3a-2, #1463, #5070 fossile 8) — les lectures d'ids d'un appelant sans `cat`, sous le
 * catalogue du processus (`catalogueDuProcessus`), et le RÉGIME VIVANT qu'elles lisent d'abord.
 *
 * Le régime vivant est le recalcul des ids sur les RACINES VIVANTES, seul juste dès qu'une entité est créée ou renommée
 * à l'atelier, avant tout `npm run gen`. La couche DONNÉE (`src/data/overrides.ts`, propriétaire des racines vivantes)
 * POSE ici sa lecture, `lectureDeLEspace` sur les racines vivantes ; sans lecture posée (scripts, gardes, `npm run gen` :
 * aucun état d'application), elle rend `undefined` et la lecture retombe sur l'INDEX DES IDS généré
 * (`_ids.generated.ts`).
 *
 * Un parse n'en lit rien : il juge sous la fenêtre d'un catalogue (`parserSousCatalogue`, `jugerSousCatalogue`,
 * `schemas/catalogue/references.ts`). Ce module importe le contrat (`schemas/grammaire/ref.ts`), que `schemas`
 * n'importe pas en retour.
 */
import { IDS_PAR_ESPACE } from './_ids.generated';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { lecturesDesIds, type LectureDIds, type LecturesDesIds } from './schemas/grammaire/ref';

/** Ce que la couche donnée pose : les ids d'un espace, par sa clé d'espace, sur les racines vivantes —
 *  `undefined` : l'espace n'existe pas, ou son fichier n'est pas une racine vivante. */
export type RegimeVivant = (cle: string) => ReadonlySet<string> | undefined;

let regime: RegimeVivant | undefined;

/** Pose le régime vivant — appelée UNE fois par la couche donnée au chargement de ses racines — et
 *  REND le régime précédent (`undefined` = aucun) : c'est la couture par laquelle un test repose
 *  celui qu'il a trouvé au lieu de muter le registre généré. */
export function poserRegimeVivant(r: RegimeVivant | undefined): RegimeVivant | undefined {
  const precedent = regime;
  regime = r;
  return precedent;
}

/**
 * Ids d'un espace, par sa CLÉ D'ESPACE (`grammaire/cle-d-espace.ts`), tels que les racines vivantes
 * les portent, dans l'ordre de la donnée — `undefined` si aucun régime n'est posé, si l'espace
 * n'existe pas ou si son fichier n'est pas une racine vivante : l'appelant lit alors l'INDEX DES IDS
 * généré.
 */
export function idsVivants(cle: string): ReadonlySet<string> | undefined {
  return regime?.(cle);
}

/** Espace FIGÉ de l'INDEX DES IDS généré, en `Set` construit une fois par clé d'espace. */
const figes = new Map<string, ReadonlySet<string>>();
function fige(cle: string): ReadonlySet<string> | undefined {
  const liste = IDS_PAR_ESPACE[cle];
  if (!liste) return undefined;
  let ids = figes.get(cle);
  if (!ids) figes.set(cle, (ids = new Set(liste)));
  return ids;
}

/** Lecture des ids d'un espace par le processus : le régime vivant d'abord, sinon l'INDEX DES IDS. Constante de
 *  module : la clé du mémo de `lecturesDesIds`. */
const lireLEspace: LectureDIds = (cle) => idsVivants(cle) ?? fige(cle);

/** Les lectures d'ids du processus sous son catalogue : celles d'un appelant sans `cat` (`src/data/index.ts`,
 *  `src/engine/psychology.ts`), que remplacent les lectures de `schemas/catalogue/ids.ts` sous le `cat` reçu. */
export const lecturesDuProcessus = (): LecturesDesIds => lecturesDesIds(lireLEspace, catalogueDuProcessus());
