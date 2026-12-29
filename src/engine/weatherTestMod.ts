import type { CharKey } from './types';
import type { ModLine } from './combat';
import { isPhysicalTestChar, weatherCondition, weatherRef, type Weather } from './travelStages';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';

/** EDOC 052 l.35 */
export function weatherTestMods(
  weather: Weather | undefined,
  ck: CharKey | null,
  cat: Catalogue = catalogueDuProcessus(),
): ModLine[] {
  if (!weather || !ck) return [];
  const { label, physicalTestMod } = weatherCondition(weather, cat);
  if (!physicalTestMod || !isPhysicalTestChar(ck, cat)) return [];
  return [{ label: t('tp.modWeather', { weather: label }), value: physicalTestMod, famille: 'circonstance', ref: weatherRef(weather) }];
}
