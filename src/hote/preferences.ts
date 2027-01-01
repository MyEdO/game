/**
 * LA PERSISTANCE DES PRÉFÉRENCES d'un hôte (#3041), sur le `Stockage` qu'il fournit : la table et la validation sont
 * celles du noyau (`noyau/preferences.ts`) ; seules les valeurs qui s'écartent de leur défaut s'écrivent. Un stockage
 * absent (`null`) ou qui lève : la valeur reste effective pour la session.
 */
import { choisirLaPreference, poserLesPreferencesPersistees, preferenceDef, valeurDEntree, type Preference } from '../noyau/index';
import { lireDictionnaire, type Stockage } from '../lib/stockage';
import type { SonDEffet } from '../data/schemas/sons/registre';

const CLE = 'wfrp4.prefs';

/** Pose les préférences persistées dans `stockage` (`poserLesPreferencesPersistees`). */
export function chargerLesPreferences(stockage: Stockage | null): void {
  const persiste = lireDictionnaire(stockage, CLE);
  if (persiste) poserLesPreferencesPersistees(persiste);
}

/** Écrit `valeur` dans la préférence `id`, pour toute partie ouverte (`choisirLaPreference`), et dans `stockage`, les autres laissées telles que gardées ; rend son entrée, `undefined` pour un
 *  id inconnu ou une valeur que la forme de l'entrée refuse (`valeurDEntree`) : rien n'est alors écrit. */
export function reglerUnePreference(stockage: Stockage | null, id: string, valeur: unknown): Preference | undefined {
  const def = preferenceDef(id);
  const conforme = def && valeur !== undefined ? valeurDEntree(def.id, valeur) : undefined;
  if (!def || conforme === undefined) return undefined;
  choisirLaPreference(def.id, conforme);
  const { [def.id]: _avant, ...autres } = lireDictionnaire(stockage, CLE) ?? {};
  const persistees = conforme === def.default ? autres : { ...autres, [def.id]: conforme };
  try {
    if (Object.keys(persistees).length) stockage?.setItem(CLE, JSON.stringify(persistees));
    else stockage?.removeItem(CLE);
  } catch {
    // quota plein / stockage indisponible : la valeur reste effective pour la session
  }
  return def;
}

/** Le gain auquel un hôte joue le son `son` (#5792) : son volume propre fois celui de son canal (`volume-<canal>`), nul
 *  quand tout le son est coupé (`son-coupe`). */
export const gainDuSon = (son: SonDEffet): number =>
  preferenceDef('son-coupe')!.get() === true ? 0 : son.volume * (preferenceDef(`volume-${son.canal}`)!.get() as number);

/** Le facteur auquel un hôte déroule les pas d'un combat qu'il montre (`combat-vitesse`). */
export const vitesseDuCombat = (): number => Number(preferenceDef('combat-vitesse')!.get());

/** Le joueur garde-t-il le tutoriel (`tutoriel`) ? MyEdO/game#5215 */
export const tutorielAllume = (): boolean => preferenceDef('tutoriel')!.get() === true;

/** Le joueur a-t-il confié ses combats à la cadence automatique (`combat-cadence`) ? */
export const combatAutomatique = (): boolean => preferenceDef('combat-cadence')!.get() === 'auto';
