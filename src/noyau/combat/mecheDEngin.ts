/** LA MÈCHE D'UN ENGIN : allumée au chargement, ou réglée au lancer, elle laisse la bombe à terre jusqu'à son éclat. AA 64 l.9-15 ;
 *  LRCC 21 l.121 */
import { consumeAmmo } from '../../engine/items/inventaire';
import { loadedAmmo, mecheAuPlus, unloadWeapon, weaponWithAmmo } from '../../engine/items/munitions';
import { entreeDeNarration, type EntreeDuJournal } from '../../engine/journal';
import { resolveQualities } from '../../engine/qualities/dispatch';
import type { Combatant, ItemInstance, Weapon } from '../../engine/types';
import { loadRegister } from '../../engine/weaponLoad';
import { isThrownWeapon } from '../../engine/weaponGroup';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { dataLabel } from '../../data/schemas/dataLabel';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { echelleDe } from '../../geometry/grid';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { blastRadiusTiles } from '../combatArea';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Pt } from '../monde/path';
import { casesDeLaZdE, type BattleZone } from '../monde/zones';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import type { SouffleAuPoint } from '../pendings/cloture';
import { pushChoice } from '../rollSeam';
import type { PlayerText } from '../../i18n/playerText';

/** Ce qui montre la mèche qui fume. */
const RENDU_DE_LA_MECHE = 'souffle-de-fumee';

/** Les Rounds qui restent à la mèche du coup de `weapon`, allumée au chargement. AA 64 l.13-15 */
export const mecheAllumee = (c: Combatant, weapon: Weapon): number | undefined => loadRegister(c, weapon).meche;

/** Les Rounds dont l'arme de jet `weapon` se règle au plus avant d'être lancée. LRCC 21 l.121 */
export const retardAuPlus = (weapon: Weapon, cat: Catalogue): number | undefined => (isThrownWeapon(weapon, cat) ? mecheAuPlus(weapon, cat) : undefined);

/** Les options d'une mèche de `de` à `auPlus` Rounds. */
export const optionsDeLaMeche = (de: 0 | 1, auPlus: number): { key: string; label: PlayerText; detail: string }[] =>
  Array.from({ length: auPlus + 1 - de }, (_, i) => de + i).map((n) => ({
    key: String(n), label: n ? t('engin.meche', { n }) : t('engin.impact'),
    detail: n === 0 ? t('engin.impact.detail') : n === 1 ? t('engin.meche.ceRound') : t('engin.meche.detail', { n: n - 1 }),
  }));

/** `porteur` qui vient de charger `arme` choisit la durée de la mèche du coup, la plus longue à défaut. AA 64 l.13-15 */
export function choisirLaMeche(set: SetFn, porteur: Combatant, arme: Weapon): void {
  const auPlus = mecheAllumee(porteur, arme);
  if (!auPlus) return;
  pushChoice(set, (index) => ({
    id: `mecheDuChargement-${porteur.id}-${index}`, kind: 'mecheDuChargement', actorId: porteur.id, label: dataLabel(arme.label),
    options: optionsDeLaMeche(1, auPlus), defaultChoice: String(auPlus), meta: { arme: arme.uid },
  }));
}

/** `porteur` perd la bombe amorcée de `arme`, qui se recharge ; rend la bombe et l'arme fusionnée à elle. AA 64 l.15 */
export function perdreLaBombe(get: Get, porteur: Combatant, arme: Weapon, lignes: EntreeDuJournal[]): { bombe: ItemInstance; amorcee: Weapon } {
  const { campaignNarratif, catalogue: cat } = get();
  const pile = garanti(loadedAmmo(objetDuNarratif(campaignNarratif, cat), porteur, arme, cat), arme.label, 'bombe amorcée');
  const bombe = structuredClone(pile); // #2097
  consumeAmmo(porteur, pile, lignes, { libelle: dataLabel(arme.label) }, cat);
  unloadWeapon(porteur, arme);
  return { bombe, amorcee: structuredClone(weaponWithAmmo(arme, bombe, cat)) };
}

/** Le combat fini, chacun jette au loin la bombe amorcée qu'il n'a pas tirée. AA 64 l.13-15 */
export function jeterLesBombes(get: Get, combattants: readonly Combatant[], lignes: EntreeDuJournal[]): void {
  for (const c of combattants) for (const arme of c.weapons) if (mecheAllumee(c, arme)) perdreLaBombe(get, c, arme, lignes);
}

/** Le souffle `s` attend à la case `centre` que sa mèche brûle. AA 64 l.15 ; LRCC 21 l.121 */
export function poserLEngin(get: Get, set: SetFn, s: SouffleAuPoint, centre: Pt): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get();
  const combat = garanti(battle, s.arme.label, 'combat de l’engin posé'), { meche, ...engin } = s, rounds = garanti(meche, s.arme.label, 'mèche de l’engin');
  const rayon = Math.max(0, ...resolveQualities(s.arme, cat).filter((r) => r.caps?.explosion).map((r) => blastRadiusTiles(r, echelleDe(scene))));
  const nom = s.arme.munition ? refLabel('trappings', { id: s.arme.munition }, undefined, cat) : s.arme.label;
  const zone: BattleZone = {
    id: get().forgerUnId('zone'), label: nom, tiles: casesDeLaZdE({ kind: 'disque', rayon }, centre, centre, centre.z, scene), duration: { scale: 'rounds', left: rounds },
    casterId: s.attaquantId, rendu: { id: RENDU_DE_LA_MECHE }, engin: structuredClone({ centre, souffle: engin }), // #2097
  };
  set({ battle: { ...combat, zones: [...(combat.zones ?? []), zone] } });
  return [entreeDeNarration(t('engin.pose', { arme: nom, n: rounds }))];
}
