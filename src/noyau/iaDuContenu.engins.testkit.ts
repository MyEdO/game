/**
 * LES ENGINS PROPOSÉS À L'IA (#5042) : le navire que monte un équipage ; l'engin à réserve dont une station donne une manœuvre au porteur.
 */
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { poserLEtat } from '../engine/poseDesEtats';
import { hydraterLesPostes } from '../engine/items/postes';
import { jaugesTenues } from '../engine/jauges';
import type { Combatant } from '../engine/types';
import { postesDeLaCoque, vehicleCombatant } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { VOIE_D_EAU } from './voyageEnMer/coque';

/** Ce que savent les servants d'un engin. EW 16 l.17-31 */
export const METIERS_DE_L_ENGIN: Combatant['skills'] = [
  { id: 'metier', spec: 'ingenieur', characteristic: 'intelligence', advances: 40 }, { id: 'conduite-d-attelage', characteristic: 'agilite', advances: 40 },
];

const ENGIN = 'engin', PLACE = { x: 3, y: 5 };
/** Où se tiennent les adversaires de l'engin posé en `PLACE` : à distance, ou tout autour. */
const ADVERSAIRES = { aDistance: [[9, 5], [9, 6]], cerne: [[5, 5], [5, 6], [3, 7], [4, 7], [3, 4], [4, 4]] } as const;

/** L'`engin` que mène `servant`, au quart de ses Blessures, sa réserve à `reserve`. */
function coqueServie(engin: EntreeDuDataset<'vehicles'>, reserve: number, servant: string, cat: Catalogue): Combatant {
  const c = garanti(vehicleCombatant(engin, ENGIN, 'terrestre', cat), engin.id, 'coque');
  const [jauge] = jaugesTenues(c, cat);
  return { ...c, camp: 'ennemis', pos: { ...PLACE }, crewIds: [servant], wounds: { ...c.wounds, current: Math.ceil(c.wounds.max / 4) }, jauges: { [jauge.id]: { score: reserve } } };
}

/** Les situations d'un engin à réserve dont une station, ou l'Amélioration qui en arme les servants, donne le Trait `trait` : à distance et
 *  cerné, la réserve presque vide puis au-delà de sa sûreté. */
export function servantsDUnEngin(trait: string, cat: Catalogue) {
  const donne = (ops: readonly GameOp[] | undefined): boolean => !!ops?.some((o) => o.op === 'grantTrait' && o.trait.id === trait);
  const pose = collectionDuCatalogue('navalTraits', cat).find((a) => donne(a.servants?.passive));
  const station = pose?.servants?.station?.id ?? collectionDuCatalogue('stations', cat).find((x) => donne(x.passive))?.id;
  const engin = station && collectionDuCatalogue('vehicles', cat).find((v) => v.reserve && v.stations?.some((x) => x.station.id === station));
  if (!engin) return [];
  const equipe = { ...engin, upgrades: pose ? [{ id: pose.id }] : [] };
  return ([1, 14] as const).flatMap((reserve) => (['aDistance', 'cerne'] as const).map((lieu) => ({
    nom: `engin, ${lieu}, ${reserve}`, station, scene: { entities: [{ id: ENGIN, kind: 'personnage' as const, vehicule: { id: engin.id }, pos: PLACE, facing: 'E' as const }] }, adversaires: ADVERSAIRES[lieu], engin: (servant: string) => coqueServie(equipe, reserve, servant, cat),
  })));
}

export type PoseDeCoque = [id: string, camp: 'groupe' | 'ennemis', x: number, y: number, crewIds: string[], modele?: string];
/** La coque d'un navire qui prend l'eau, que son équipage monte. */
export function coqueQuiPrendLEau(cat: Catalogue, ...[id, camp, x, y, crewIds, modele = 'cogue']: PoseDeCoque): Combatant {
  const fiche = garanti(entreeDe('vehicles', modele, cat), modele, 'véhicule');
  const c = { ...garanti(vehicleCombatant(fiche, id, 'maritime', cat), modele, 'coque'), camp, pos: { x, y }, crewIds, postes: hydraterLesPostes(postesDeLaCoque(undefined, fiche) ?? [], id, cat) };
  poserLEtat(c, VOIE_D_EAU, 1, cat, { auteur: null });
  return c;
}
