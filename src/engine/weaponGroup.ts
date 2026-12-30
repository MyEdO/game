/**
 * Groupe d'arme CANONIQUE (WFRP4) dérivé de la donnée `Source/` (trappings.subType),
 * pas d'un parsing approximatif du libellé.
 */
import type { Combatant, SkillInstance, Weapon } from './types';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import type { ConsequenceDeManiement, ManiementAlternatif } from '../data/schemas/trappings.types';
import { memoParIdentite } from '../lib/memoParIdentite';
import { tableTotale } from '../lib/tableTotale';
import { maxBy } from './pick';
import { competencesTenues } from './competencesTenues';
import { estDefensive, type QualityCarrier } from './qualities/dispatch';

/** Groupe d'arme ou de munition À POUDRE sous `cat` : marqueur `poudre` de `weaponGroups.json`. LDB 62 l.99 ; LDB 62 l.129 */
export const groupeAPoudre = (id: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): boolean => !!id && porteLeMarqueur('weaponGroup', 'poudre', id, cat);

/** Groupe d'armes LANCÉES sous `cat` : marqueur `lancee` de `weaponGroups.json`. LDB 14 l.142 ; #4330 */
export const groupeLance = (id: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): boolean => !!id && porteLeMarqueur('weaponGroup', 'lancee', id, cat);

/** Les armes du Groupe `id` rattrapent-elles un fuyard. DSLF 104 l.19 */
export const groupePoursuivant = (id: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): boolean => !!id && porteLeMarqueur('weaponGroup', 'poursuivante', id, cat);

/** Arme LANCÉE : son Groupe (`groupeDeLArme`) porte le marqueur `lancee`. LDB 14 l.142 ; #4330 */
export const isThrownWeapon = (
  w: Pick<Weapon, 'weaponGroup' | 'subType'>, cat: Catalogue = catalogueDuProcessus(),
): boolean => groupeLance(groupeDeLArme(w, cat), cat);

/** La pièce `w` tombe-t-elle de l'appareil qui la porte, visée sur une case sous lui ? DPG 27 l.115 */
export const seLargue = (w: Pick<Weapon, 'trappingId'>, cat: Catalogue): boolean => !!entreeDe('siegeEngines', w.trappingId, cat)?.largage;

/** L'arme `w` tire-t-elle sous la surface (`siege-engines.json › sousLEau`) ? DPG 30 l.115 */
export const tireSousLEau = (w: Pick<Weapon, 'trappingId'>, cat: Catalogue): boolean => !!entreeDe('siegeEngines', w.trappingId, cat)?.sousLEau;

/** Spé `groupe` (id de Groupe d'arme) de `c`, ou `undefined` : instance d'une Compétence dont l'entrée puise ses Spés
 *  dans les Groupes d'armes du genre de combat de `groupe` (`specsSource`) : Corps à corps, ou Projectiles. */
export function speDuGroupe(c: Pick<Combatant, 'skills' | 'activeEffects'>, groupe: string, cat: Catalogue = catalogueDuProcessus()): SkillInstance | undefined {
  const g = entreeDe('weaponGroups', groupe, cat);
  const source = g?.kind === 'weapon' && g.combat === 'distance' ? 'weaponGroupsRanged' : 'weaponGroupsMelee';
  return competencesTenues(c).find((s) => entreeDe('skills', s.id, cat)?.specsSource === source && (s.spec ?? '') === groupe);
}

/** Conséquence du Groupe de `weapon` maniée sans Augmentation dans sa Spé (`GroupeDArme.sansAugmentation`) ; `undefined` :
 *  une arme à distance du Groupe ne se tire pas. LDB 62 l.139 ; LDB 62 l.180-184 ; CRB 086 l.19 ; CRB 086 l.104-114 */
export function sansAugmentationDuGroupe(weapon: Pick<Weapon, 'weaponGroup' | 'subType'>, cat: Catalogue = catalogueDuProcessus()): ConsequenceDeManiement | undefined {
  const g = entreeDe('weaponGroups', groupeDeLArme(weapon, cat), cat);
  return g?.kind === 'weapon' ? g.sansAugmentation : undefined;
}

/** Un maniement alternatif retenu (`maniementRetenu`) : le Groupe dont la Spé manie l'arme, et sa déclaration. */
export interface ManiementRetenu extends ManiementAlternatif {
  groupe: string;
}

/** LDB 62 l.151 */
export function armeDefensiveAUneMain(arme: QualityCarrier & Pick<Weapon, 'hands'>, cat: Catalogue): boolean {
  return arme.hands === 1 && estDefensive(arme, cat);
}

/** Groupes de `cat` dont la Spé manie toute arme Défensive à une main (marqueur `manieLesDefensives`). LDB 62 l.151 */
const groupesDesDefensives = memoParIdentite((cat: Catalogue): readonly string[] =>
  collectionDuCatalogue('weaponGroups', cat).map((g) => g.id).filter((id) => porteLeMarqueur('weaponGroup', 'manieLesDefensives', id, cat)));

/** Le Groupe `groupe` oppose-t-il une attaque sans la pénalité de main secondaire sous `cat` (marqueur
 *  `opposeSansMainSecondaire`) ? LDB 62 l.151 ; LDB 14 l.78 */
export const opposeSansMainSecondaire = (groupe: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !!groupe && porteLeMarqueur('weaponGroup', 'opposeSansMainSecondaire', groupe, cat);

/** Une Compétence de combat sans Spécialisation vaut-elle pour le Groupe `groupe` sous `cat`
 *  (`GroupeDArme.couvertSansSpecialisation`) ? CRB 115 l.260 */
export function couvertSansSpecialisation(groupe: string, cat: Catalogue): boolean {
  const g = entreeDe('weaponGroups', groupe, cat);
  return g?.kind === 'weapon' && g.couvertSansSpecialisation === true;
}

/** Maniement alternatif (`Weapon.manieAussi`, `GroupeDArme.manieAussi`) retenu pour `weapon` tenue par `c`,
 *  ou `undefined` quand le Groupe de l'arme l'emporte. Déclarés : ceux de l'arme, de son Groupe, et ceux des
 *  Groupes `manieLesDefensives` pour une arme Défensive à une main d'un autre Groupe. Ouverts : les maniements
 *  dont `c` possède la Spé (`speDuGroupe`, AA 08 l.343), ceux `aPied` seulement si `c` n'est pas monté. `mainsTenues` : les mains qui tiennent
 *  l'arme, quand elles sont fixées ; à une main, un maniement à une main l'emporte s'il en est un ouvert, à
 *  deux mains aucun ne l'est. Arbitrage (règle 7, la source laisse le choix au porteur) : la Spé aux
 *  Augmentations les plus hautes ; à égalité, celui qui ne change pas les qualités de l'arme, puis
 *  le Groupe de l'arme, puis l'ordre déclaré. `bonusDOpposition` : en opposition, la pénalité de main secondaire
 *  qu'évite un Groupe `opposeSansMainSecondaire`, ajoutée à ses Augmentations. Lu par `acceptableSpecs` (Compétence), `mainsDuPorteur`
 *  (mains) et `effectiveWeapon` (qualités). LDB 62 l.142-143 ; AA 08 l.188 ; AA 08 l.190 ; AA 08 l.194 ;
 *  AA 08 l.314 ; AA 08 l.343 ; LDB 62 l.151 ; LDB 62 l.188-192 ; CRB 086 l.27 ; CRB 086 l.110 ; CRB 086 l.118 */
export function maniementRetenu(
  c: Pick<Combatant, 'mountId' | 'skills'>,
  weapon: Pick<Weapon, 'manieAussi' | 'weaponGroup' | 'subType' | 'qualities' | 'hands'>,
  mainsTenues: 1 | 2 | undefined,
  cat: Catalogue = catalogueDuProcessus(),
  bonusDOpposition = 0,
): ManiementRetenu | undefined {
  const sonGroupe = groupeDeLArme(weapon, cat);
  const famille = entreeDe('weaponGroups', sonGroupe, cat);
  const derives = armeDefensiveAUneMain(weapon, cat)
    ? tableTotale(groupesDesDefensives(cat).filter((g) => g !== sonGroupe), (): ManiementAlternatif => ({}))
    : undefined;
  const declares: Readonly<Record<string, ManiementAlternatif>> = { ...derives, ...(famille?.kind === 'weapon' ? famille.manieAussi : undefined), ...weapon.manieAussi };
  const ouverts = Object.entries(declares)
    .filter(([groupe, m]) => !(m.aPied && c.mountId) && speDuGroupe(c, groupe, cat))
    .map(([groupe, m]): ManiementRetenu => ({ groupe, ...m }));
  if (!ouverts.length) return undefined;
  const aUneMain = ouverts.filter((m) => m.mains === 1);
  // `undefined` = le Groupe de l'arme elle-même, candidat en tête.
  const candidats = mainsTenues === 1 && aUneMain.length ? aUneMain : [undefined, ...ouverts.filter((m) => mainsTenues !== 2 || !m.mains)];
  // Valeur de la Spé possédée du Groupe, la pénalité de main secondaire qu'elle évite comprise ; -1 sans la Spé.
  const valeur = (groupe?: string | null) => {
    const augmentations = groupe ? speDuGroupe(c, groupe, cat)?.advances : undefined;
    return augmentations === undefined ? -1 : augmentations + (opposeSansMainSecondaire(groupe, cat) ? bonusDOpposition : 0);
  };
  const gardeLesQualites = (m?: ManiementRetenu) => !m?.qualities?.length && !m?.removeQualities?.length && !m?.removeType;
  return maxBy(candidats, (m) => 2 * valeur(m ? m.groupe : sonGroupe) + (gardeLesQualites(m) ? 1 : 0))?.item;
}
