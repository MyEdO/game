/** L'architecture d'une scène : ses corps, leurs étages, leurs façades et leurs toitures. */
import { PENTE_TOIT_DEG } from '../../data/schemas/grammaire/bati';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { matieresDuCatalogue } from '../../data/schemas/catalogue/matieres';
import { METRES_PER_LEVEL } from '../monde/relief';
import { isRoomZone } from '../monde/rooms';
import { heightAt, type Scene } from '../monde/scene';
import { appentisDeCourSansCour, effectiveArchitecture, realFloorAt } from '../sceneEdit/toitures';
import type { ArchitectureWarningRef } from './avis';
import type { SceneValidee } from './scene';

type Corps = NonNullable<Scene['architecture']>[number];
type Rect = { x: number; y: number; w: number; h: number };

/** L'élément d'architecture `id` en cours, à l'étage `z`, et ce qui s'y signale. */
interface Element { readonly v: SceneValidee; readonly id: string; readonly z: number; readonly ref: ArchitectureWarningRef }

const signaler = ({ v, ref }: Pick<Element, 'v' | 'ref'>, id: string, message: string): void => v.signaler('error', 'architecture', id, message, ref);

/** Matières de toiture sans couverture dans ce catalogue. Le schéma vérifie déjà l'appartenance à `roof`. */
const matieresSansCouverture = (cat: Catalogue): ReadonlySet<string> =>
  new Set(matieresDuCatalogue('roof', cat).filter((material) => !material.couverture).map((material) => material.id));

const empriseValide = ({ dedans }: SceneValidee, { x, y, w, h }: Rect): boolean =>
  [x, y, w, h].every(Number.isInteger) && w > 0 && h > 0 && dedans(x, y) && dedans(x + w - 1, y + h - 1);

function validerLEtage(e: Element): void {
  if (e.z !== 0 && !e.v.etages.has(e.z)) signaler(e, e.id, `Étage ${e.z} inexistant`);
}

/** Les pièces `ids` sont à l'étage de l'élément. */
function validerLesPieces(e: Element, ids: readonly string[]): void {
  for (const id of ids) {
    const zone = e.v.s.effectZones?.find((z) => z.id === id && isRoomZone(z));
    if (!zone) signaler(e, e.id, `Architecture « ${e.id} » → zone intérieure « ${id} » inexistante`);
    else if ((zone.z ?? 0) !== e.z) signaler(e, e.id, `Architecture « ${e.id} » → zone intérieure « ${id} » inexistante à l’étage ${e.z}`);
  }
}

function validerLArete(e: Element, id: string, arete: { x: number; y: number; side: string; z?: number }): void {
  if (arete.side !== 'N' && arete.side !== 'E') signaler(e, id, `Architecture « ${id} » : arête non canonique « ${arete.side} »`);
  if (!Number.isInteger(arete.x) || !Number.isInteger(arete.y) || !e.v.dedans(arete.x, arete.y)) signaler(e, id, `Architecture « ${id} » : arête hors carte`);
  if (arete.z !== undefined && arete.z !== e.z) signaler(e, id, `Architecture « ${id} » : arête sur étage ${arete.z} différent de la section ${e.z}`);
}

/** L'intention de toiture du corps (`RoofDefaults`) : un appentis se règle sur le corps, égout ou cour déclarés. */
function validerLAppentis(v: SceneValidee, corps: Corps): void {
  const { roofDefaults: toit } = corps;
  if (toit?.profilDuToit !== 'shed') return;
  const nom = `Corps « ${corps.label ?? corps.id} »`, element = { v, ref: { type: 'architectureBody', id: corps.id } } as const;
  if (!toit.eaveSide) return signaler(element, corps.id, `${nom} : toiture en appentis sans côté d’égout — déclare le versant bas (N/E/S/O) ou la cour`);
  if (toit.eaveSide === 'cour' && effectiveArchitecture(v.s, v.p.cat).find((b) => b.id === corps.id)!.masses.some((mass) => mass.derived && appentisDeCourSansCour(mass)))
    signaler(element, corps.id, `${nom} : toiture en appentis de cour sans cour — son emprise n’enclôt aucun vide`);
}

function validerLeNiveau(v: SceneValidee, corps: Corps, niveau: Corps['storeys'][number]): void {
  const e: Element = { v, id: niveau.id, z: niveau.z, ref: { type: 'architectureStorey', bodyId: corps.id, id: niveau.id } };
  validerLEtage(e);
  for (const { id, foot } of niveau.parts)
    if (!empriseValide(v, foot)) signaler({ v, ref: { type: 'architecturePart', bodyId: corps.id, storeyId: niveau.id, id } }, id, `Partie « ${id} » hors carte ou d’emprise invalide`);
  validerLesPieces(e, niveau.roomZoneIds);
}

function validerLaFacade(v: SceneValidee, corps: Corps, facade: Corps['facades'][number]): void {
  const e: Element = { v, id: facade.id, z: facade.z, ref: { type: 'facadeSection', bodyId: corps.id, id: facade.id } };
  validerLEtage(e);
  for (const arete of facade.edges) validerLArete(e, facade.id, arete);
  validerLesPieces(e, facade.roomZoneIds ?? []);
  for (const { id, edge, offset, width } of facade.features ?? []) {
    validerLArete(e, id, edge);
    if (offset !== undefined && (offset < 0 || offset > 1)) signaler(e, id, `Feature « ${id} » : offset hors 0-1`);
    if (width !== undefined && width <= 0) signaler(e, id, `Feature « ${id} » : largeur invalide`);
  }
}

/** Le plancher d'un étage domine celui du dessous d'au moins la hauteur qu'un étage représente (`METRES_PER_LEVEL`), aux cotes que
 *  lisent la toiture et les murs (`heightAt`) ; là où l'étage a un plancher réel (`realFloorAt`) : une volée ou un puits de rampe n'empile rien. */
function validerLEmpilement(e: Element, emprises: readonly Rect[], plancherA: ReturnType<typeof realFloorAt>): void {
  const { v: { s, etages }, z } = e;
  if (z <= 0 || !etages.has(z - 1)) return;
  const plancher = plancherA(z);
  for (const rect of emprises)
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        if (!plancher.has(`${x},${y}`)) continue;
        const h = heightAt(s, x, y, z), sous = heightAt(s, x, y, z - 1);
        if (h - sous < METRES_PER_LEVEL - 1e-6)
          return signaler(e, e.id, `Masse « ${e.id} » : plancher (${x},${y}) à ${h} m alors que l’étage ${z - 1} y est coté ${sous} m — un étage se pose sur le dessus de celui du dessous (${METRES_PER_LEVEL} m) ; côte la couche ${z} ou change l’étage de la masse`);
      }
}

function validerLaMasse(v: SceneValidee, corps: Corps, masse: Corps['masses'][number], nues: ReadonlySet<string>, plancherA: ReturnType<typeof realFloorAt>): void {
  const e: Element = { v, id: masse.id, z: masse.z, ref: { type: 'roofSection', bodyId: corps.id, id: masse.id } };
  const fautive = (faute: string) => signaler(e, masse.id, `Masse « ${masse.id} »${faute}`);
  validerLEtage(e);
  if (masse.footprint.length === 0) fautive(' sans partie');
  for (const partie of masse.footprint) if (!empriseValide(v, partie)) fautive(' hors carte ou d’emprise invalide');
  if (masse.profilDuToit === 'shed' && !masse.eaveSide) fautive(' : profil appentis sans côté d’égout');
  if (appentisDeCourSansCour(masse)) fautive(' : appentis de cour sans cour — son emprise n’enclôt aucun vide');
  if (nues.has(masse.material.id)) fautive(` : « ${masse.material.id} » n’est pas une couverture de toit`);
  if (!Number.isInteger(masse.niveaux) || masse.niveaux < 1) fautive(' : niveaux invalides');
  if (masse.pitchDeg < PENTE_TOIT_DEG.min || masse.pitchDeg > PENTE_TOIT_DEG.max) fautive(' : pente hors plage');
  validerLEmpilement(e, masse.footprint, plancherA);
}

export function validerLArchitecture(v: SceneValidee): void {
  const { s, p: { cat } } = v;
  const nues = matieresSansCouverture(cat), plancherA = realFloorAt(s, cat);
  for (const corps of s.architecture ?? []) {
    validerLAppentis(v, corps);
    for (const niveau of corps.storeys) validerLeNiveau(v, corps, niveau);
    for (const facade of corps.facades) validerLaFacade(v, corps, facade);
    for (const masse of corps.masses) validerLaMasse(v, corps, masse, nues, plancherA);
  }
}
