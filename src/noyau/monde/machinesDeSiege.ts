/**
 * LES MACHINES DE SIÈGE d'un camp qui donne l'assaut (`EncounterDef.siege`, MyEdO/game#7632) : les engins que possède son
 * effectif, l'équipe que chacun demande, et leur mise en batterie devant l'enceinte, servis par le camp.
 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { leDieuReprouveLePort } from '../../engine/magic';
import type { Possession } from '../../engine/possession';
import { weaponHasCap } from '../../engine/structures';
import { warMachineCrewPenalty } from '../../engine/warMachineCrew';
import type { Combatant } from '../../engine/types';
import { DIR8_DELTA, type Dir8 } from '../../geometry/dir8';
import { garanti } from '../../lib/garanti';
import { premiereCaseEnAnneaux, tientDebout } from './combatGeometry';
import { footprintTiles } from './footprint';
import { tileKey, type Pt } from './path';
import type { Scene } from './scene';
import { crewFormationSlots, equipeDeLaPiece } from './shipPostes';

export type MachineDeSiege = Extract<Possession, { nature: 'engin' }>;

const ficheDe = (machine: MachineDeSiege, cat: Catalogue) => garanti(entreeDe('siegeEngines', machine.trappingId, cat), machine.trappingId, 'engin de siège');
const qualitesDe = (machine: MachineDeSiege, cat: Catalogue) => ({ qualities: ficheDe(machine, cat).qualities });

const coteDe = (machine: MachineDeSiege, cat: Catalogue): number => ficheDe(machine, cat).siegeFootprint ?? 1;
const equipeDe = (machine: MachineDeSiege, cat: Catalogue): number => equipeDeLaPiece(qualitesDe(machine, cat), cat);

/** `servants` hommes servent-ils `machine` ? ADE II 08 l.233 */
const serviePar = (machine: MachineDeSiege, servants: number, cat: Catalogue): boolean =>
  servants > 0 && !warMachineCrewPenalty(servants, equipeDe(machine, cat)).unusable;

/** Les machines de siège intactes que l'effectif `effectif` a avec lui. PUR. */
export function machinesDe(possessions: readonly Possession[], effectif: readonly Pick<Combatant, 'id'>[]): MachineDeSiege[] {
  return possessions.filter((p): p is MachineDeSiege => p.nature === 'engin' && !p.destroyed && p.location.kind === 'avec-son-proprietaire' && effectif.some((c) => c.id === p.ownerId));
}

/** `servants` hommes ont-ils parmi `machines` de quoi forcer une enceinte : une machine à l'Atout Siège qu'ils servent ?
 *  PUR. ADE II 08 l.296 */
export const forceLEnceinte = (machines: readonly MachineDeSiege[], servants: number, cat: Catalogue): boolean =>
  machines.some((m) => weaponHasCap(qualitesDe(m, cat), 'siege', cat) && serviePar(m, servants, cat));

/** Ce que les machines de guerre `machines`, servies par `servants` hommes, ajoutent à la Puissance de leur camp : à
 *  l'assaut d'un `siege`, 10 pour celle à l'Atout Siège, 5 sinon ; la moitié, arrondie à l'inférieur, sans son Équipe entière, chacune prenant la
 *  sienne aux hommes qui restent. PUR. ADE II 08 l.304 */
export function puissanceDesMachines(machines: readonly MachineDeSiege[], servants: number, siege: boolean, cat: Catalogue): number {
  let libres = servants;
  return machines.reduce((puissance, m) => {
    const apport = siege && weaponHasCap(qualitesDe(m, cat), 'siege', cat) ? 10 : 5;
    const complete = !warMachineCrewPenalty(libres, equipeDe(m, cat)).incomplete;
    libres = Math.max(0, libres - equipeDe(m, cat));
    return puissance + (complete ? apport : Math.floor(apport / 2));
  }, 0);
}

/** Une machine en batterie : sa case, ses servants, le chef en tête, et la case de ceux qui tiennent sa formation. */
export interface MiseEnBatterie {
  machine: MachineDeSiege;
  pos: Pt;
  servants: string[];
  places: ReadonlyMap<string, Pt>;
}

/** Met en batterie sur `scene` les `machines` du camp `hommes`, tournées vers `cap`, chacune à la case libre la plus proche
 *  de `depart` qui loge son empreinte et sa formation (`crewFormationSlots`), hors des cases `prises`, qu'elle prend avec
 *  ses servants : son propriétaire en tête s'il est du camp, puis les hommes sans machine, jusqu'à son équipe, hors ceux dont le dieu la réprouve (`leDieuReprouveLePort`). Une machine
 *  que les hommes restants ne servent pas (`serviePar`), ou sans place, n'entre pas. `arriere` : la case d'où se forment les
 *  autres hommes, derrière la plus grande machine et sa formation. MyEdO/game#7632 */
export function mettreEnBatterie(scene: Scene, depart: Pt, hommes: readonly Combatant[], machines: readonly MachineDeSiege[], cap: Dir8, prises: Set<string>, cat: Catalogue): { mises: MiseEnBatterie[]; arriere: Pt } {
  const z = depart.z ?? 0;
  const libres = new Set(hommes.map((h) => h.id));
  const tient = tientDebout(scene, depart, prises, cat);
  const rayon = Math.max(scene.dimensions.w, scene.dimensions.h);
  const mises = machines.flatMap((machine): MiseEnBatterie[] => {
    const equipe = equipeDe(machine, cat);
    const reprouve = new Set(hommes.filter((h) => leDieuReprouveLePort(h, { trappingId: machine.trappingId, subType: ficheDe(machine, cat).subType?.id }, cat)).map((h) => h.id));
    const servants = [...libres].filter((id) => !reprouve.has(id)).sort((a, b) => Number(b === machine.ownerId) - Number(a === machine.ownerId)).slice(0, equipe);
    if (!serviePar(machine, servants.length, cat)) return [];
    const cote = coteDe(machine, cat);
    const formation = (pos: Pt) => crewFormationSlots({ pos, footprint: cote }, { crewIds: servants }, { heading: cap });
    const complete = Math.min(servants.length, formation(depart).length);
    const occupables = (pos: Pt) => formation(pos).filter((p) => tient(p.x, p.y));
    const pos = premiereCaseEnAnneaux(depart, 0, rayon, (x, y) => footprintTiles({ x, y }, cote).every((t) => tient(t.x, t.y)) && occupables({ x, y }).length >= complete);
    if (!pos) return [];
    const places = new Map(occupables(pos).slice(0, complete).map((p, i) => [servants[i], z ? { ...p, z } : p]));
    for (const p of [...footprintTiles(pos, cote), ...places.values()]) prises.add(tileKey(p.x, p.y, z));
    for (const id of servants) libres.delete(id);
    return [{ machine, pos: z ? { ...pos, z } : pos, servants, places }];
  });
  const recul = mises.length ? 1 + Math.max(...mises.map(({ machine }) => coteDe(machine, cat))) : 0;
  const { gx, gy } = DIR8_DELTA[cap];
  return { mises, arriere: { ...depart, x: depart.x - gx * recul, y: depart.y - gy * recul } };
}
