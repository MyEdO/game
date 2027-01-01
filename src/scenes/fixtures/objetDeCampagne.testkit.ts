/** Porteur équipé d’un objet narratif à plusieurs formes, absent du catalogue. #2948 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { TrappingData } from '../../data';
import { createHero } from '../../engine/character';
import { apparencesCandidates } from '../../engine/items/apparence';
import { itemFromGive } from '../../engine/items/don';
import { loadoutCreate, loadoutSetSlot } from '../../engine/items/lots';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { emptyNarratif } from '../../noyau/monde/campaignNarratif';
import { objetDuNarratif } from '../../noyau/monde/resolveursDuNarratif';
import type { DescRef } from '../../data/schemas/source/decoupe/bloc';
import { entree as trappingEntree } from '../../data/schemas/defs/objets/trappings';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poserLInventaire } from '../../engine/items/pose';

/** Un objet de campagne : une entrée du catalogue des possessions à profil fixe, sans ses variantes réservées au
 *  catalogue global ni sa prose, sous son id de campagne, entrée par le parse de son schéma sous le catalogue `cat` (#4171) ; une entrée refusée lève. */
export function objetDeCampagne(proprietes: Partial<TrappingData>, cat: Catalogue) {
  const { variants: _variants, desc: _prose, descRef: _adresse, ...profilFixe }: Partial<TrappingData> & { type?: string; descRef?: DescRef } = { ...entreeDe('trappings', 'arme-simple', cat)!, type: 'trappings', id: 'arme-de-campagne', label: 'Arme de campagne', shape: { id: 'epee' }, formChoices: ['epee', 'hache'], ...proprietes };
  const lu = parserSousCatalogue(trappingEntree, profilFixe, cat);
  if (!lu.success) throw lu.error;
  return lu.data;
}

export function porteurDObjetDeCampagne(idNeuf: FabriqueDId, apparence: string, proprietes: Partial<TrappingData>, cat: Catalogue) {
  const objet = objetDeCampagne(proprietes, cat);
  const narratif = { ...emptyNarratif(), objets: [objet] };
  const resolveTrapping = objetDuNarratif(narratif, cat);
  const item = itemFromGive({ trappingId: objet.id, appearance: { id: apparence } }, idNeuf, undefined, resolveTrapping);
  const hero = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Porteur de campagne', seed: 3 });
  poserLInventaire(hero, [item]);
  hero.loadouts = [];
  const set = loadoutCreate(hero);
  loadoutSetSlot(hero, set, 'main', item.uid);
  recomputeLoadout(hero);
  return { objet, narratif, resolveTrapping, item, hero, candidats: apparencesCandidates(item) };
}
