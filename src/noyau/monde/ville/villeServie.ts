/** UNE VILLE SERVIE, OUVERTE : ses gens et leurs lieux tels que sa publication les donne, et le point du relevé de chaque place qu'ils tiennent. PUR. MyEdO/game#8168 */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { Ou, PointDeVille, RefDeTenue, UsageDePlace } from './gens';
import type { Assise, PlacesDeVille } from './placesDeVille';
import type { VillePeuplee } from './changements';
import { placesDevant, type EvenementTenu } from './presences';
import type { GensServis, LocalServi } from './publication';
import { ouvrirLesRues } from './rues';

/** Où se tient un corps : au relevé (m), son cap en degrés horaires du nord, la cote de son plancher quand il n'est pas à la rue, ce qui le porte s'il est assis ou `couche` (m au-dessus du plancher), et le local où il est, ou son rang
 *  devant un lieu. */
export interface PlaceTenue extends PointDeVille { lacet?: number; solM?: number; assise?: Assise; couche?: number; local?: string; devant?: { ref: RefDeTenue; rang: number } }

/** À qui n'a plus de place de cet usage, celles qui se prennent à défaut. */
const REPLIS: Readonly<Record<UsageDePlace, readonly UsageDePlace[]>> = { dormir: ['dormir', 'debout'], travailler: ['travailler', 'debout'], asseoir: ['asseoir', 'debout'], debout: ['debout', 'asseoir'] };

function placeDuLocal({ id, places }: LocalServi, usage: UsageDePlace, rang: number): PlaceTenue | undefined {
  for (const u of REPLIS[usage]) {
    const offerte = places[u]?.[rang];
    if (!offerte) continue;
    const [x, z, solM, hautM, lacet] = offerte;
    return { x, z, solM, lacet, local: id, ...(u === 'asseoir' && { assise: { sur: 'siege' as const, hautM } }), ...(u === 'dormir' && { couche: hautM }) };
  }
  return undefined;
}

/** Ouvre la ville que sert `servis`, avec les adresses, les places et les événements de son relevé. */
export function ouvrirLaVille(servis: Pick<GensServis, 'gens' | 'locaux' | 'rues'> & Partial<Pick<GensServis, 'peuplement'>>, { adresses, places, evenements, cat }: {
  adresses: ReadonlyMap<string, { arrivee: PointDeVille }>; places: PlacesDeVille; evenements: readonly EvenementTenu[]; cat: Catalogue;
}) {
  const locaux = new Map(servis.locaux.map((l) => [l.id, l])), rues = ouvrirLesRues(servis.rues), combienDevant = placesDevant(locaux.values());
  const etals = new Map<string, RefDeTenue[]>();
  for (const { id, adresse } of places.values()) if (adresse) etals.set(adresse, [...etals.get(adresse) ?? [], { place: id }]);
  const point = (ref: RefDeTenue): PointDeVille | undefined => ('local' in ref ? locaux.get(ref.local)?.acces : 'adresse' in ref ? adresses.get(ref.adresse)?.arrivee : places.get(ref.place));
  const ville: VillePeuplee = { gens: servis.gens, locaux, point, etals: (adresse) => etals.get(adresse) ?? [], evenements, cat, peuplement: servis.peuplement };
  return {
    ville, rues, point, locaux,
    /** Où se tient qui occupe `ou` ; `undefined` en chemin, en file, hors de la ville, ou dans une pièce dérobée. */
    placeDe(ou: Ou): PlaceTenue | undefined {
      if ('local' in ou) { const local = locaux.get(ou.local); return local && placeDuLocal(local, ou.usage, ou.rang); }
      if ('devant' in ou) { const { devant: ref, rang } = ou, la = rang < combienDevant(ref) ? point(ref) : undefined; return la && { x: la.x, z: la.z, devant: { ref, rang } }; }
      return 'place' in ou ? places.get(ou.place) : undefined;
    },
  };
}
export type VilleOuverte = ReturnType<typeof ouvrirLaVille>;
