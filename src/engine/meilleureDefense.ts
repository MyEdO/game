/** Le choix d'une défense : celle dont le jet, contexte et fiche compris, rend le meilleur DR. LDB 12 l.160 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { modulationDeLaFiche } from './apportsDeLaFiche';
import { defaultParryWeapon, jetDeDefense, rangedDefenseModes, type ContexteDeDefense, type LignesDeDefense, type ModeDeDefenseArmee } from './combat';
import { maxBy } from './pick';
import { rangedOpposeWeapon } from './qualities/dispatch';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { drMoyen, sommeDesDRComptes } from './tests';
import type { Combatant, Weapon } from './types';

/** Le mode de `modes` dont le jet de `defender` contre `contre` rend le meilleur DR moyen (`drMoyen`), à DR égal la plus
 *  haute valeur testée, puis le premier ; `undefined` sans mode. LDB 12 l.160 ; CRB 024 l.50-63 */
export function meilleureDefense(defender: Combatant, modes: readonly ModeDeDefenseArmee[], contre: ContexteDeDefense, cat: Catalogue): ModeDeDefenseArmee | undefined {
  if (modes.length < 2) return modes[0];
  const jets = modes.map((mode) => ({ mode, ...jetDeDefense(defender, mode, contre, undefined, cat) })).sort((a, b) => b.cible.valeur - a.cible.valeur);
  return maxBy(jets, ({ jet, cible, modsDR }) => {
    const modulation = modulationDeLaFiche(defender, jet, cible, cat);
    return modulation ? drMoyen(cible, { ...modulation, dr: modulation.dr + sommeDesDRComptes(cible, modsDR) }, cat) : -Infinity;
  })?.item.mode;
}

/** L'arme que `defender` oppose à un tir : une Protectrice 2 ou plus, sinon celle de la main. LDB 62 l.296 ; LDB 14 l.44 */
export const armeContreLeTir = (defender: Combatant, cat: Catalogue): Weapon | undefined =>
  defaultParryWeapon(defender, cat, rangedOpposeWeapon(defender.weapons, cat)?.uid);

/** Meilleure défense contre un tir, parmi les modes que `rangedDefenseModes` autorise, jugée aux lignes de contexte
 *  `lignes` de l'arme qui s'y oppose (`armeContreLeTir`), rendue l'Esquive fût-elle retenue ; `undefined` : le tir n'est
 *  pas opposé. LDB 13 l.135 ; LDB 62 l.296 ; ZI 13 l.193 */
export function bestRangedDefense(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  distanceTiles: number | undefined,
  los: boolean,
  metresPerTile: number,
  bouclierDuBinome: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  lignes: LignesDeDefense | undefined = undefined,
): { mode: ModeDeDefenseArmee; parryWeapon?: Weapon; bouclierDuBinome?: Weapon } | undefined {
  const parryWeapon = armeContreLeTir(defender, cat);
  const modes = rangedDefenseModes(resolveTrapping, attacker, defender, weapon, distanceTiles, los, metresPerTile, bouclierDuBinome, cat);
  const mode = meilleureDefense(defender, modes, { parryWeapon, vsWeapon: weapon, defenseEnv: lignes }, cat);
  return mode && { mode, parryWeapon, bouclierDuBinome };
}
