import type { Combatant, ItemInstance, Main } from '../types';
import { valeurSansTirage } from '../formule';
import { passifsPosesSur } from '../suspension';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bandesDe } from '../../data/schemas/catalogue/objets';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { bouclierSangle } from '../qualities/dispatch';
import { garanti } from '../../lib/garanti';
import { cocherLaDotation } from '../casesDeCarriere';
import { faitsParBien } from '../faits';
import type { Applique } from '../faits';
import type { SourceDuFait } from '../journal';
import { unitesDeLObjet } from './inventaire';
import { poserLInventaire } from './pose';
import { canStow } from './contenants';
import { defaultContainerFor } from './rangement';
import { armuresSousLesRegles, recomputeLoadout, setCompatibleAvecSangle, objetDeSlot } from './armesDuPorteur';
import { activeLoadout, casesDeMain, deuxMainsUtilisables, loadoutSetSlot } from './lots';
import { mainsDuPorteur, setADeuxMains, isOffHandEligible } from './maniement';

/** Auto-rangement (#204) : à l'ACQUISITION d'un objet, le laisse dans le contenant de `c` où il naît (`inventaireDesDotations`),
 *  s'il y tient (`canStow`), sinon pose `it.inside` sur son contenant par défaut (`defaultContainerFor`) s'il y en a un — sinon `it` reste porté/en vrac. JAMAIS pour un objet ÉQUIPÉ
 *  explicitement par l'appelant (le port choisi prime). SOURCE UNIQUE : à appeler juste après avoir
 *  poussé `it` dans `c.items`, avant `recomputeLoadout`. */
export function autoStowNewItem(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): void {
  if (it.equipped) return;
  const autres = { items: c.items?.filter((i) => i.uid !== it.uid) };
  if (it.inside && canStow(autres, it, it.inside, cat)) return;
  const uid = defaultContainerFor(c, it, cat);
  if (uid) it.inside = uid;
}

/** Ce qu'on garde au côté, prêt à servir. */
const AU_COTE: ReadonlySet<ItemInstance['kind']> = new Set(['melee', 'distance', 'ammo']);
/** `c` range dans ses contenants (`autoStowNewItem`) ce qu'il a en vrac : ni ce qu'il porte, ni ses armes et ses munitions, ni son
 *  argent, ni un contenant. Mute `c`. LDB 64 ; MyEdO/game#7875 */
export function rangerSonVrac(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  for (const it of c.items ?? []) if (!it.inside && !it.horsDuMonde && !it.container && !it.money && !AU_COTE.has(it.kind)) autoStowNewItem(c, it, cat);
}

/** Retire de `it` les enchantements passagers qu'aucun effet de `c`, qui le reçoit, ne tient. LRCC 23 l.447 */
function quitterSesEnchantementsPassagers(c: Combatant, it: ItemInstance): void {
  const restent = it.enchants?.filter((x) => !x.passager || c.activeEffects?.some((e) => e.enchantRef?.enchantId === x.id));
  if (restent?.length === it.enchants?.length) return;
  if (restent?.length) it.enchants = restent;
  else delete it.enchants;
}

/** Range `objets` dans l'inventaire de `c`, sans fait (`poserLInventaire`) : chacun à sa place (`autoStowNewItem`), ses armures sous les règles
 *  en vigueur (`armuresSousLesRegles`), son équipement actif re-dérivé, et la case de carrière d'une dotation du niveau suivant cochée
 *  (`cocherLesDotationsRecues`). Rend, pour chacun, l'objet où il se trouve : lui-même, ou l'armure d'une pièce qui l'a fondu. Mute `c`.
 *  CRB 018 l.25 ; #4208 */
export function rangerLesObjets(c: Combatant, objets: readonly ItemInstance[], cat: Catalogue = catalogueDuProcessus()): ItemInstance[] {
  for (const it of objets) {
    quitterSesEnchantementsPassagers(c, it);
    poserLInventaire(c, [...(c.items ?? []), it]);
    autoStowNewItem(c, it, cat);
  }
  poserLInventaire(c, armuresSousLesRegles(c.items ?? [], cat));
  recomputeLoadout(c, cat);
  if (objets.some((it) => it.container)) rangerSonVrac(c, cat);
  cocherLesDotationsRecues(c, objets, cat);
  return objets.map((it) =>
    garanti(c.items?.find((i) => i.uid === it.uid) ?? c.items?.find((i) => i.trappingId === armureQuiAFondu(c, it.trappingId, cat)?.id), it.uid, 'objet reçu'));
}

/** SOURCE UNIQUE du « donner des objets à un combattant » : `objets` rejoignent l'inventaire PERSONNEL de `c` (`rangerLesObjets`) ; dit dans `a`,
 *  sous `source`, un fait `possession` par bien reçu, ses unités sommées. L'appelant crée chaque instance UNE fois (`itemFromTrappingById`,
 *  `itemFromGive`). Mute `c`. MyEdO/game#6783 */
export function recevoirLesObjets(c: Combatant, objets: readonly ItemInstance[], a: Applique, source: SourceDuFait | undefined, cat: Catalogue): ItemInstance[] {
  a.push(...faitsParBien(c, objets.map((it) => ({ it, n: unitesDeLObjet(it) })), source, cat));
  return rangerLesObjets(c, objets, cat);
}

/** La plus grande armure d'une pièce que possède `c` et qui peut absorber la pièce `id` (`bandesDe`). #4208 */
const armureQuiAFondu = (c: Pick<Combatant, 'items'>, id: string | undefined, cat: Catalogue): TrappingData | undefined =>
  (id ? bandesDe(id, cat) : []).filter((b) => c.items?.some((i) => i.trappingId === b.id)).pop();

/** Coche la dotation de carrière de chaque objet de `recus` (`cocherLaDotation`), lu dans la plus grande armure d'une
 *  pièce possédée qui peut l'absorber (`bandesDe`), celle où la fonte l'a rangé. CRB 018 l.25 ; #4208 */
export function cocherLesDotationsRecues(c: Combatant, recus: readonly ItemInstance[], cat: Catalogue = catalogueDuProcessus()): void {
  for (const it of recus) {
    const id = armureQuiAFondu(c, it.trappingId, cat)?.id ?? it.trappingId;
    if (id) cocherLaDotation(c, { id, qualities: it.qualities }, cat);
  }
}

/** La main libre du set actif de `c` qui peut tenir `it`, la principale d'abord ; `undefined` sans set ni main libre.
 *  CRB 021 l.195 ; LDB 10 l.306 ; LDB 14 l.136 */
export function mainLibrePour(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): Main | undefined {
  const lo = activeLoadout(c);
  if (!lo) return undefined;
  const uneMain = mainsDuPorteur(c, it, true, cat) === 1;
  const cases = casesDeMain(c, cat);
  if (!uneMain && !deuxMainsUtilisables(c, cat)) return undefined;
  const main = cases.main && !lo.main && (uneMain || !lo.secondaire) ? 'main'
    : cases.secondaire && uneMain && !lo.secondaire && !setADeuxMains(c, lo, cat) && isOffHandEligible(it, cat, bouclierSangle(c, cat)) ? 'secondaire' : undefined;
  return main && setCompatibleAvecSangle(c, lo, cat, { main, objet: it }) ? main : undefined;
}

/** `c` reçoit `it` (`recevoirLesObjets`) et le prend dans sa main libre qui peut le tenir (`mainLibrePour`), sinon le garde
 *  dans son inventaire. CRB 021 l.195 ; LDB 14 l.136 */
export function recevoirEnMainLibre(c: Combatant, it: ItemInstance, a: Applique, source: SourceDuFait | undefined, cat: Catalogue): void {
  recevoirLesObjets(c, [it], a, source, cat);
  tenirEnMainLibre(c, it.uid, cat);
}

/** `c` prend l'objet `uid` de son inventaire dans sa main libre qui peut le tenir (`mainLibrePour`), sinon l'y garde.
 *  CRB 036 l.80 */
export function tenirEnMainLibre(c: Combatant, uid: string, cat: Catalogue = catalogueDuProcessus()): void {
  const it = objetDeSlot(c, uid, cat);
  if (it) prendreEnMain(c, it, mainLibrePour(c, it, cat), cat);
}

/** `c` prend dans sa main `libre` l'objet `it` de ses possessions, sorti de son contenant ; sans set ni main, il l'a sous la main, hors de
 *  tout contenant. LDB 47 l.146 */
export function prendreEnMain(c: Combatant, it: ItemInstance, libre: Main | undefined, cat: Catalogue): void {
  const lo = activeLoadout(c);
  if (!lo || !libre) return;
  loadoutSetSlot(c, lo.id, libre, it.uid, cat);
  recomputeLoadout(c, cat);
}

/** À combien de mètres la main de `c` atteint un objet d'Encombrement `enc`, 0 sans op `prendreEnMain` de `sol`. DSLF 018 l.23 */
export const allongeDeLaPrise = (c: Combatant, enc: number, cat: Catalogue): number =>
  Math.max(0, ...passifsPosesSur(c).flatMap((o) => (o.op === 'prendreEnMain' && o.de === 'sol' && enc <= valeurSansTirage(o.encMax!, c, cat) ? [valeurSansTirage(o.rangeM!, c, cat)] : [])));
