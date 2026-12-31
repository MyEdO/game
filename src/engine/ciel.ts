/**
 * LE CIEL (#6655) : les axes de la météo, le temps de route comme ceux qu'une mer tire à part, et ce que chacun de leurs
 * degrés (`weather.json`) fait au jeu. Terre et mer s'y lisent par les mêmes portes. EDOC 052 l.5-45 ; MDG 63 l.3-87
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import { axeDuCielSchema, type AxeDuCiel, type CielEcrit } from '../data/schemas/grammaire/valeurs/meteo';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { ModLine } from './combat';
import type { ExposureSeverity } from './exposure';
import { estRegleAUneRangee, RANGEES_DE_REGLE } from './ruleRefs';
import { ligneDeRegle } from './reglesChiffrees';
import { deDeLaTableTiree, findTableEntry, tableOuverte, type DeDeTable } from './tables';
import { montantDe, type CharKey, type LigneDeDR, type LigneDeModificateur } from './types';

/** L'id du degré de chaque axe que le ciel dit. */
export type Ciel = { [A in AxeDuCiel]?: NonNullable<CielEcrit[A]>['id'] };
/** Les axes que l'aube d'un jour de mer tire, tous dits. MDG 63 l.5 */
export type CielDeMer = Required<Omit<Ciel, 'temps'>>;

/** Les axes, dans l'ordre où ils se disent. */
export const AXES_DU_CIEL = axeDuCielSchema.options;
const DEGRES = {
  temps: 'weatherConditions', precipitations: 'precipitations', temperature: 'weatherTemperatures', visibilite: 'visibilites', vent: 'vents',
} as const;
type DegreDe<A extends AxeDuCiel> = EntreeDuDataset<(typeof DEGRES)[A]>;
/** Ce que tout degré peut porter. */
type DegreCommun = { label: string } & Partial<Pick<DegreDe<'temps'>, 'mods' | 'attaque' | 'tempete'>>;

/** Les degrés de l'axe `axe`, dans l'ordre du catalogue. */
export const degresDeLAxe = <A extends AxeDuCiel>(axe: A, cat: Catalogue) => collectionDuCatalogue(DEGRES[axe], cat);

/** Le degré `id` de l'axe `axe` ; un id que le catalogue ne porte pas est nommé. */
export function degreDuCiel<A extends AxeDuCiel>(axe: A, id: string, cat: Catalogue = catalogueDuProcessus()): DegreDe<A> {
  const degre = entreeDe(DEGRES[axe], id, cat);
  if (!degre) throw new Error(`weather.json : « ${id} » absent de l’axe ${axe} (ids : ${degresDeLAxe(axe, cat).map((d) => d.id).join(', ')}).`);
  return degre;
}

/** La fiche du degré `id` de l'axe `axe`. */
export const refDuDegre = (axe: AxeDuCiel, id: string) => ({ category: DEGRES[axe], id });

/** Le ciel écrit `ecrit`, en ids. */
export const cielPose = (ecrit: CielEcrit): Ciel => Object.fromEntries(AXES_DU_CIEL.flatMap((axe) => (ecrit[axe] ? [[axe, ecrit[axe].id]] : [])));

/** Les axes que `ecrit` donne à un jour de mer. MDG 79 l.73, l.78, l.167 */
export function cielPoseEnMer(ecrit: CielEcrit): Partial<CielDeMer> {
  const { temps: _temps, ...enMer } = cielPose(ecrit);
  return enMer;
}

/** `ciel` est-il au degré que dit `ecrit`, sur chacun des axes qu'il dit ? */
export const estSousLeCiel = (ciel: Ciel, ecrit: CielEcrit): boolean => AXES_DU_CIEL.every((axe) => ecrit[axe] === undefined || ciel[axe] === ecrit[axe].id);

/** Les degrés que dit `ciel`, chacun avec son axe. */
const degresDu = (ciel: Ciel, cat: Catalogue): { axe: AxeDuCiel; id: string; degre: DegreCommun }[] =>
  AXES_DU_CIEL.flatMap((axe) => (ciel[axe] === undefined ? [] : [{ axe, id: ciel[axe], degre: degreDuCiel(axe, ciel[axe], cat) as DegreCommun }]));

/** Le nom de `ciel`, axe par axe. */
export const libelleDuCiel = (ciel: Ciel, cat: Catalogue): string => degresDu(ciel, cat).map(({ degre }) => dataLabel(degre.label)).join(' · ');

/** Les lignes que `ciel` ajoute au Test de la Compétence `skill` ou de la Caractéristique `ck` : par degré, la première rangée
 *  de `mods` qui le désigne. EDOC 052 l.35 ; MDG 63 l.26-41 */
export function lignesDuCiel(ciel: Ciel | undefined, { ck, skill }: { ck?: CharKey | null; skill?: RefDesignee }, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  if (!ciel) return [];
  const physique = !!ck && !!cat['weather.json']?.physicalTestChars.includes(ck);
  return degresDu(ciel, cat).flatMap(({ axe, id, degre }) => {
    const mod = degre.mods?.find((m) => (m.skills ? m.skills.some((r) => refCouvre(r, skill ?? {})) : !m.physiques || physique))?.mod;
    return mod ? [{ label: t('tp.modWeather', { weather: degre.label }), value: mod, famille: 'circonstance', ref: refDuDegre(axe, id) }] : [];
  });
}

/** La ligne d'une attaque de portée `canal` sous `ciel` : celle du degré qui la gêne le plus. LDB 14 l.76 ; EDOC 052 l.31, l.35 ;
 *  CRB 036 l.160 */
export function ligneDAttaqueDuCiel(ciel: Ciel, canal: 'melee' | 'distance', cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  const lignes = degresDu(ciel, cat).flatMap(({ degre }) => {
    const regle = degre.attaque?.id;
    return regle !== undefined && estRegleAUneRangee(regle) ? ligneDeRegle(regle, RANGEES_DE_REGLE[regle][0], { canal }, cat) ?? [] : [];
  });
  return lignes.reduce<LigneDeModificateur | null>((pire, l) => (pire && montantDe(pire) <= montantDe(l) ? pire : l), null);
}

/** Le malus de DR du degré de visibilité `visibilite` à un Test de Projectiles, d'Orientation ou de Perception fondé sur la vue, la
 *  cible à `distanceM` mètres. MDG 63 l.67-83 */
export function lignesDeVisibilite(visibilite: string | undefined, distanceM: number, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (visibilite === undefined) return [];
  const { label, drPenalty, beyondM } = degreDuCiel('visibilite', visibilite, cat);
  return drPenalty !== undefined && beyondM !== undefined && distanceM > beyondM
    ? [{ label, dr: drPenalty, famille: 'circonstance', ref: refDuDegre('visibilite', visibilite) }] : [];
}

/** Fait-il une tempête sous `ciel` ? HEPG 46 l.111 */
export const tempeteDuCiel = (ciel: Ciel, cat: Catalogue): boolean => degresDu(ciel, cat).some(({ degre }) => degre.tempete);

/** La température de `ciel` : la sienne, sinon celle de son temps. EDOC 052 l.43 ; MDG 63 l.43-65 */
export const temperatureDuCiel = (ciel: Ciel, cat: Catalogue): Id<'temperature'> | undefined =>
  ciel.temperature ?? (ciel.temps && degreDuCiel('temps', ciel.temps, cat).temperature?.id);

/** La sévérité d'Exposition de `ciel`, dérivée de la cadence de Test de sa température. LDB 18 l.326 ; EDOC 052 l.43 */
export function severiteDExposition(ciel: Ciel, cat: Catalogue = catalogueDuProcessus()): ExposureSeverity {
  const temperature = temperatureDuCiel(ciel, cat);
  const heures = temperature && degreDuCiel('temperature', temperature, cat).testEveryHours;
  if (!heures) return 'clement';
  return heures <= 2 ? 'extreme' : 'difficile';
}

/** La table de météo `id` (`weather.json › saisons[]`), nommée quand le catalogue ne la porte pas. */
const tableDuCiel = (id: string, cat: Catalogue) => garanti(entreeDe('weather', id, cat), id, 'table de weather.json');

/** Le dé de la table `id`, jeté pour chacun de ses axes. EDOC 052 l.7-14 ; MDG 63 l.5 */
export const deDuCiel = (id: string, cat: Catalogue = catalogueDuProcessus()): DeDeTable => deDeLaTableTiree(tableDuCiel(id, cat));

/** Les axes que tire la table `id`. */
export const axesTires = (id: string, cat: Catalogue): AxeDuCiel[] => AXES_DU_CIEL.filter((axe) => tableDuCiel(id, cat).entries.some((r) => r[axe]));

/** Les rangées de la table `id` pour l'axe `axe`, l'id étant celui du degré : la dernière lit au-delà de la dernière face
 *  (`tableOuverte`). EDOC 052 l.7-14, EDOC 054 l.51 ; LDB 40 l.86 ; MDG 63 l.5-23 ; MDG 79 l.95 */
export const rangeesDuCiel = <A extends AxeDuCiel>(id: string, axe: A, cat: Catalogue): { id: NonNullable<Ciel[A]>; min: number; max: number }[] =>
  tableOuverte(tableDuCiel(id, cat).entries).flatMap((r) => {
    const degre = cielPose(r)[axe];
    return degre ? [{ id: degre, min: r.min, max: r.max }] : [];
  });

/** Le degré de l'axe `axe` au total `total` de la table `id`. */
export const degreTire = <A extends AxeDuCiel>(total: number, id: string, axe: A, cat: Catalogue = catalogueDuProcessus()): NonNullable<Ciel[A]> =>
  findTableEntry(rangeesDuCiel(id, axe, cat), total).id;
