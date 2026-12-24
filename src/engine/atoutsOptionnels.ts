import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeSiege, qualityInstance } from '../data/schemas/catalogue/objets';
import type { Combatant, QualityInstance, Weapon } from './types';
import { loadRegister } from './weaponLoad';

/** Les Atouts au choix du profil de `arme`, et les Dégâts que gagne le coup qui n'en prend aucun. AA 08 l.69-77 ; Lustria 38 l.13 ;
 *  TOS 19 l.46 */
function atoutsOptionnelsDe(
  arme: Pick<Weapon, 'trappingId' | 'subType'>,
  cat: Catalogue = catalogueDuProcessus(),
): { options: QualityInstance[]; degatsSansAtout?: number } {
  const profil = groupeDeSiege(arme.subType, cat) ? entreeDe('siegeEngines', arme.trappingId, cat) : entreeDe('trappings', arme.trappingId, cat);
  if (!profil?.qualitesAuChoix) return { options: [] };
  const degatsSansAtout = 'degatsSansAtout' in profil ? profil.degatsSansAtout : undefined;
  return {
    options: profil.qualitesAuChoix.flatMap((id) => {
      const qualite = profil.qualities.find((q) => q.id === id);
      return qualite ? [qualityInstance(qualite)] : [];
    }),
    ...(degatsSansAtout === undefined ? {} : { degatsSansAtout }),
  };
}

/** Le choix de ne payer aucun Atout de la munition, ou de n'en prendre aucun du profil. ADE I 08 l.80 ; TOS 19 l.46 */
export const SANS_ATOUT = 'aucun';

/** Ce que le tireur choisit avant son Test : les Atouts optionnels du profil, ou aucun s'il l'admet, ou de payer ceux de sa munition (`qualite`
 *  absente : aucun) ; un chargeur entamé garde le sien. AA 08 l.69-77 ; ADE I 08 l.80 ; Lustria 38 l.23 */
export function atoutsAChoisir(c: Combatant, arme: Weapon, cat: Catalogue): { id: string; qualite?: QualityInstance; payant?: true }[] {
  if (arme.atoutOptionnel === undefined) return [];
  if (arme.atoutsPayants) return [{ id: SANS_ATOUT }, ...arme.atoutsPayants.map((qualite) => ({ id: qualite.id, qualite, payant: true as const }))];
  const { atoutEntame } = loadRegister(c, arme);
  const { options, degatsSansAtout } = atoutsOptionnelsDe(arme, cat);
  return [...options.map((qualite) => ({ id: qualite.id, qualite })), ...(degatsSansAtout === undefined ? [] : [{ id: SANS_ATOUT }])]
    .filter((o) => atoutEntame === undefined || o.id === atoutEntame);
}

/** L'Atout que ce coup paie d'une munition par cible. ADE I 08 l.80 */
export const atoutPayeDuCoup = (arme: Weapon): string | undefined =>
  arme.atoutsPayants?.find((q) => q.id === arme.atoutOptionnel)?.id;

/** AA 08 l.69-77 ; TOS 19 l.46 */
export function appliquerAtoutOptionnel(arme: Weapon, choix: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Weapon {
  if (arme.atoutOptionnel !== undefined) return arme;
  const { options, degatsSansAtout } = atoutsOptionnelsDe(arme, cat);
  if (!options.length) return arme;
  const indices = options.map((atout) => arme.qualities.findIndex((q) =>
    q.id === atout.id && q.arg === atout.arg && q.value === atout.value && q.majoration === atout.majoration));
  if (indices.includes(-1)) return arme;
  const { damage } = arme;
  if (choix === SANS_ATOUT && degatsSansAtout !== undefined && 'flat' in damage) {
    return {
      ...arme, atoutOptionnel: SANS_ATOUT, damage: { ...damage, flat: damage.flat + degatsSansAtout },
      qualities: arme.qualities.filter((_, i) => !indices.includes(i)),
    };
  }
  const rang = options.findIndex((atout) => atout.id === choix);
  const retenu = rang < 0 ? 0 : rang;
  const ecartees = new Set(indices.filter((_, i) => i !== retenu));
  return {
    ...arme,
    atoutOptionnel: options[retenu].id,
    qualities: arme.qualities.filter((_, i) => !ecartees.has(i)),
  };
}
