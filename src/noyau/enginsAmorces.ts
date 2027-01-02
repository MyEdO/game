/** LES ENGINS AMORCÉS : la durée que leur mèche reçoit, et leur éclat à la fin du Round où elle s'éteint, à terre ou dans les mains
 *  de qui ne les a pas tirés. AA 64 l.9-15 ; LRCC 21 l.121 */
import { dataLabel } from '../data/schemas/dataLabel';
import { forceDuPorteur } from '../engine/characteristics';
import { issueDeMarge } from '../engine/issueDeTest';
import { entreeDeConsequencePerdue, entreeDeNarration, type EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { Combatant, Weapon } from '../engine/types';
import { effectiveWeaponDamage } from '../engine/weaponDamage';
import { loadRegister } from '../engine/weaponLoad';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { confierLaSuiteDeLEtape } from './combat/attaque';
import { resoudreLeCoup } from './combat/coupAuJet';
import { exploser } from './combat/critique';
import { checkBattleOver } from './combat/finDeCombat';
import { perdreLaBombe } from './combat/mecheDEngin';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import { changerLesZones } from './effets/echeances';
import type { Get, Set as SetFn } from './flowTypes';
import { sansChoix } from './infraction';
import { inBattleId } from './monde/combatants';
import { zoneEpuisee, type BattleZone } from './monde/zones';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['mecheDuChargement', 'retardDuCoup'] as const;

/** La bombe chargée dans `arme` éclate aux mains de `porteur`. AA 64 l.15 */
function eclaterEnMain(get: Get, set: SetFn, porteur: Combatant, arme: Weapon): EntreeDuJournal[] {
  const { catalogue: cat } = get(), perdue: EntreeDuJournal[] = [];
  const { bombe, amorcee } = perdreLaBombe(get, porteur, arme, perdue);
  const lignes = [entreeDeNarration(t('engin.enMain', { nom: nomDe(porteur), arme: bombe.label })), ...perdue];
  if (porteur.pos) lignes.push(...exploser(get, set, porteur, {
    passe: sansChoix('attaqueSubie'), attaquantId: porteur.id, distanceTiles: 0, arme: amorcee, degats: effectiveWeaponDamage(amorcee, forceDuPorteur(porteur, cat), cat),
    jet: { roll: 0, critical: false }, issue: issueDeMarge(0), lieu: 'corps',
  }, porteur.pos));
  return lignes;
}

/** L'engin de `zone` éclate où il est posé. AA 64 l.15 */
function eclaterATerre(get: Get, set: SetFn, { engin, casterId }: BattleZone & Required<Pick<BattleZone, 'engin'>>): EntreeDuJournal[] {
  const poseur = inBattleId(get().battle, casterId ?? '');
  return poseur ? exploser(get, set, poseur, engin.souffle, engin.centre) : [entreeDeConsequencePerdue({ libelle: dataLabel(engin.souffle.arme.label) }, 'cible')];
}

/** Un Round de moins à chaque mèche, qu'une arme chargée tient encore ou que son engin brûle à terre : celles qui s'éteignent le font
 *  éclater. AA 64 l.15 ; LRCC 21 l.121 */
export function brulerLesMeches(get: Get, set: SetFn): void {
  const zones = get().battle?.zones ?? [], dus = zones.filter((z): z is BattleZone & Required<Pick<BattleZone, 'engin'>> => !!z.engin && zoneEpuisee(z, get().gameTime));
  if (dus.length) journaliser(get, set, changerLesZones(get, set, zones.filter((z) => !dus.some((due) => due === z))), 'tir');
  const eclats = dus.map((zone) => ({ id: zone.casterId, lignes: () => eclaterATerre(get, set, zone) }));
  for (const c of get().battle?.combatants ?? []) for (const arme of c.weapons) {
    const reg = loadRegister(c, arme, 'ecriture');
    if (reg.meche === undefined) continue;
    reg.meche -= 1;
    if (reg.meche <= 0) eclats.push({ id: c.id, lignes: () => eclaterEnMain(get, set, c, arme) });
  }
  if (!eclats.length) return;
  for (const { id, lignes } of eclats) journaliser(get, set, lignes(), 'tir', { actorId: id });
  set(touchActors(get()));
  checkBattleOver(get, set);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    mecheDuChargement: (get, _set, step) => {
      const porteur = inBattleId(get().battle, step.actorId ?? ''), arme = porteur?.weapons.find((w) => w.uid === step.meta?.arme);
      if (!porteur || !arme || !step.chosen) return;
      loadRegister(porteur, arme, 'ecriture').meche = Number(step.chosen);
      return { applique: [entreeDeNarration(t('engin.allumee', { nom: nomDe(porteur), n: Number(step.chosen) }))] };
    },
    retardDuCoup: (get, set, step) => {
      const du = garanti(step.meta?.retardDuCoup, step.id, 'coup dont le retard se règle');
      const coup = resoudreLeCoup(get, set, { ...du.pa, retard: Number(step.chosen ?? 0) }, du.victimeId);
      return confierLaSuiteDeLEtape(set, step, coup);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
