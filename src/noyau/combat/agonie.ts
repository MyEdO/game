/**
 * L'AGONIE de qui saigne inconscient (#1474) : son dé, à la porte des jets, et ce qu'il lui coûte. En combat, la mort qu'il
 * décide attend le franchissement du Round (`battle.bleedDoomed`) ; hors combat, elle se tranche avec le reste du Round.
 * LDB 16 l.105 ; AA 42 l.7 ; CRB 042 l.55
 */
import type { Combatant } from '../../engine/types';
import type { Get } from '../flowTypes';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import type { BuiltCascadeStep } from '../stepBrand';
import type { Applique } from '../../engine/faits';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { causeDeLaMortLente, deDAgonie, inDeathCondition, lireLeDeDAgonie, tickDeath } from '../../engine/conditions';
import { sourceDeLEtat } from '../../engine/poseDesEtats';
import { fateSaveOrDie } from '../../engine/fortune';
import { regimeDesBlessures } from '../../engine/regimeDesBlessures';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../../i18n';
import { touchActors } from '../combatOrParty';
import { dieStep } from '../etapesSansTest';
import { idDansLaSequence } from '../rollSeam';
import { COND } from '../../engine/etatsNommes';

const AGONIE = 'agonie';

/** Le dé que l'agonie de `c` lui doit à la fin du Round, `undefined` s'il n'en doit aucun (`deDAgonie`). */
export function etapeDAgonie(get: Get, c: Combatant): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  const de = deDAgonie(c, catalogue);
  return de && dieStep({
    id: idDansLaSequence(get, `${AGONIE}-${c.id}`, get().battle ? undefined : 'upkeep'), kind: AGONIE, actorId: c.id, icon: 'etat/hemorragique', label: t('step.agonie', { seuil: de.seuil }), spec: de.spec,
    stake: combatStakeRef(regimeDesBlessures(catalogue).regime === 'crb' ? 'combat-crb-agonie' : 'combat-agonie', undefined, catalogue),
    meta: { differeLaSuite: true, seuilDAgonie: de.seuil },
  });
}

/** Le reste du Round hors combat de `c`, tué ou non par son hémorragie (`mort`). LDB 18 l.15, l.34 */
export function finDuRoundDAgonie(c: Combatant, mort: boolean, catalogue: Catalogue): Applique {
  const sortie: Applique = [];
  if (!mort && regimeDesBlessures(catalogue).regime !== 'crb') tickDeath(c, sortie, catalogue);
  if (mort || inDeathCondition(c, catalogue)) fateSaveOrDie(c, mort ? { genre: 'hemorragie' } : causeDeLaMortLente(c), mort ? sourceDeLEtat(c, COND.hemorragique) : null, false, sortie, catalogue);
  return sortie;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [AGONIE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [AGONIE]: (get, set, step, porteur) => {
      const seuil = step.meta?.seuilDAgonie;
      if (!porteur || !step.de?.result || seuil === undefined) return;
      const { battle, catalogue } = get();
      const { mort, applique } = lireLeDeDAgonie(porteur, step.de.result.total, seuil, catalogue);
      if (!battle) applique.push(...finDuRoundDAgonie(porteur, mort, catalogue));
      else if (mort) battle.bleedDoomed = [...(battle.bleedDoomed ?? []), porteur.id];
      set(touchActors(get(), [porteur.id]));
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
