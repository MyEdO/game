import type { Get, Set } from '../flowTypes';
import type { IdDeCompagnie, IdDeProfil } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Id } from '../../data/schemas/grammaire/ref';
import { refusDuProfil } from '../profilsDeCompagnie';
import type { ProfilsDeCompagnie } from '../profilsDeCompagnie';
import { especesAdmises, newDraft } from '../creation/tiragesDuBrouillon';
import type { Livre } from '../../data/schemas/catalogue/composition';
import type { CompagnieDeDepart, MapPlace, WorldMap } from '../worldMap';
import { nomLibre } from '../../lib/numerote';
import { jouerLesOpsDuMonde } from '../opsDuMonde';
import { creerLaCompagnie } from '../compositionDuGroupe';
import { sorteDe } from '../partyFlow';
import type { OptionsDeCreationDeCompagnie } from '../compositionDuGroupe';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Ambition } from '../../data/schemas/defs-scenes/narratif';

/** Une compagnie de départ de la carte, et son lieu. */
type DepartDeLaCarte = { lieu: MapPlace; compagnie: CompagnieDeDepart };

/** Les compagnies de départ de la carte `carte`, dans l'ordre de ses lieux puis de chaque liste. */
export const departsDe = (carte: Pick<WorldMap, 'places'>): DepartDeLaCarte[] =>
  carte.places.flatMap((lieu) => (lieu.compagnies ?? []).map((compagnie) => ({ lieu, compagnie })));

/** Le premier des `departs` que la faction `faction` a pour sien, hors des compagnies franches qu'elle loue. */
export const departDeLaFaction = (departs: readonly DepartDeLaCarte[], faction: string | undefined): DepartDeLaCarte | undefined =>
  departs.find(({ compagnie }) => compagnie.franche === undefined && compagnie.faction !== undefined && compagnie.faction.id === faction);

/** Ce qui refuse les compagnies de départ de la carte `carte` (`MapPlace.compagnies`) sous les profils `profils` que le jeu
 *  déclare et les Ambitions `ambitions` de la partie : une compagnie d'un profil qu'il ne déclare pas ; une Ambition
 *  (`CompagnieDeDepart.ambitionId`) qu'elle n'a pas, personnelle, ou donnée sous un profil sans ordres ;
 *  une recrue que sa faction n'engage pas sous `cat` (`refusDuProfil`) ; et les factions `humaines` des
 *  compagnies qu'aucun profil ne pilote : une faction prise deux fois, sans compagnie de départ, ou qui n'admet aucune
 *  espèce offerte (`especesAdmises`) ;
 *  `null` si elles sont admises. MyEdO/game#7020 ; MyEdO/game#5215 */
export function refusDesCompagniesDeDepart(
  carte: Pick<WorldMap, 'places'>, profils: ProfilsDeCompagnie<Livre>, ambitions: readonly Pick<Ambition, 'id' | 'sorte'>[], cat: Catalogue, humaines: readonly string[] = [],
): RaisonDuRefus | null {
  for (const { lieu, compagnie: { label: compagnie, profil, faction, ambitionId: ambition } } of departsDe(carte)) {
    if (!Object.keys(profils).includes(profil)) return { motif: 'departProfilInconnu', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), profil };
    const raison = refusDuProfil(profils[profil], cat, null, faction?.id);
    if (raison) return { motif: 'departRecrueRefusee', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), raison };
    if (ambition === undefined) continue;
    const entree = ambitions.find((a) => a.id === ambition);
    if (!entree) return { motif: 'ambitionInconnue', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), ambition };
    if (sorteDe(entree, { ambitionsPrises: [], catalogue: cat }).portee === 'heros') return { motif: 'ambitionPersonnelle', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), ambition };
    if (!profils[profil]!.ordres) return { motif: 'ambitionSansOrdres', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), ambition, profil };
  }
  for (const [rang, id] of humaines.entries()) {
    if (humaines.indexOf(id) !== rang) return { motif: 'factionDejaPrise', faction: { id } };
    if (!departDeLaFaction(departsDe(carte), id)) return { motif: 'factionSansDepart', faction: { id } };
    if (!especesAdmises({ ...newDraft(0, cat), faction: id, deLaCampagne: true }, cat).length) return { motif: 'factionSansEspece', faction: { id } };
  }
  return null;
}

/** Joue les ops du monde `ops`, sans référent ni héros visé. */
export const jouerAuMonde = (get: Get, set: Set, ops: readonly GameOp[]): void =>
  void jouerLesOpsDuMonde(get, set, ops, { referent: () => undefined, heros: () => [] });

/** Crée la compagnie `label` sous le profil `profil` et selon `o` (`creerLaCompagnie`), numérotée quand une autre porte
 *  son nom (`nomLibre`, MyEdO/game#7576), et rend son id. */
export function creerUneCompagnie(get: Get, set: Set, label: string, profil?: IdDeProfil, o?: OptionsDeCreationDeCompagnie): IdDeCompagnie {
  const noms = new Set(get().compagnies.map((c) => c.label));
  creerLaCompagnie(get, set, nomLibre(label, noms), profil, o);
  const { compagnies } = get();
  return compagnies[compagnies.length - 1].id;
}

/** Pose la compagnie `id` au lieu `lieu` et la rallie à la faction `faction` si elle en a une, par les ops du monde
 *  `deplacerCompagnie` et `changerDeFaction`. */
export const rallierAuLieu = (get: Get, set: Set, id: IdDeCompagnie, faction: Id<'faction'> | undefined, lieu: IdDeLieu): void =>
  jouerAuMonde(get, set, [{ op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } }, ...(faction === undefined ? [] : [{ op: 'changerDeFaction' as const, compagnie: { id }, faction: { id: faction } }])]);
