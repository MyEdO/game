import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeSiege, qualityInstance } from '../data/schemas/catalogue/objets';
import type { Combatant, QualityInstance, Weapon } from './types';
import { loadRegister } from './weaponLoad';

/** AA 08 l.69-77 ; Lustria 38 l.13 */
function atoutsOptionnelsDe(
  arme: Pick<Weapon, 'trappingId' | 'subType'>,
  cat: Catalogue = catalogueDuProcessus(),
): QualityInstance[] {
  const profil = groupeDeSiege(arme.subType, cat) ? entreeDe('siegeEngines', arme.trappingId, cat) : entreeDe('trappings', arme.trappingId, cat);
  if (!profil?.qualitesAuChoix) return [];
  return profil.qualitesAuChoix.flatMap((id) => {
    const qualite = profil.qualities.find((q) => q.id === id);
    return qualite ? [qualityInstance(qualite)] : [];
  });
}

/** Le choix de ne payer aucun Atout de la munition. ADE I 08 l.80 */
export const SANS_ATOUT = 'aucun';

/** Ce que le tireur choisit avant son Test : les Atouts optionnels du profil, ou de payer ceux de sa munition (`qualite`
 *  absente : aucun) ; un chargeur entamé garde le sien. AA 08 l.69-77 ; ADE I 08 l.80 ; Lustria 38 l.23 */
export function atoutsAChoisir(c: Combatant, arme: Weapon, cat: Catalogue): { id: string; qualite?: QualityInstance; payant?: true }[] {
  if (arme.atoutOptionnel === undefined) return [];
  if (arme.atoutsPayants) return [{ id: SANS_ATOUT }, ...arme.atoutsPayants.map((qualite) => ({ id: qualite.id, qualite, payant: true as const }))];
  const { atoutEntame } = loadRegister(c, arme);
  return atoutsOptionnelsDe(arme, cat).filter((q) => atoutEntame === undefined || q.id === atoutEntame).map((qualite) => ({ id: qualite.id, qualite }));
}

/** L'Atout que ce coup paie d'une munition par cible. ADE I 08 l.80 */
export const atoutPayeDuCoup = (arme: Weapon): string | undefined =>
  arme.atoutsPayants?.find((q) => q.id === arme.atoutOptionnel)?.id;

/** AA 08 l.69-77 */
export function appliquerAtoutOptionnel(arme: Weapon, choix: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Weapon {
  if (arme.atoutOptionnel !== undefined) return arme;
  const options = atoutsOptionnelsDe(arme, cat);
  if (!options.length) return arme;
  const indices = options.map((atout) => arme.qualities.findIndex((q) =>
    q.id === atout.id && q.arg === atout.arg && q.value === atout.value && q.majoration === atout.majoration));
  if (indices.includes(-1)) return arme;
  const rang = options.findIndex((atout) => atout.id === choix);
  const retenu = rang < 0 ? 0 : rang;
  const ecartees = new Set(indices.filter((_, i) => i !== retenu));
  return {
    ...arme,
    atoutOptionnel: options[retenu].id,
    qualities: arme.qualities.filter((_, i) => !ecartees.has(i)),
  };
}
