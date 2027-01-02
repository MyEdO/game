import type { TriggeredEffect } from '../../engine/flowCore';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { effectOnSchema, effectTriggerSchema, natureDEntreeSchema } from '../../data/schemas/grammaire/mecanique/declencheurs';
import { genreDArmeSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { type PeriodeDHorloge } from '../../data/schemas/grammaire/valeurs/durees';
import { MINUTES_PER_DAY, estPeriodeDHorloge } from '../../engine/clock';
import { t } from '../../i18n';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { humanizeCondition } from './mots/conditions';
import { humanizeFormula } from './mots/nombres';

/** Libellé de la CIBLE d'un effet déclenché — chaîne simple (nœud `effectOnSchema`), géométrie
 *  (`{near, radiusM, radiusInnerM?, centreCompris?, parmi?, auHasard?}`), sélection limitée d'un adversaire
 *  engagé (`{pick, sizeAtMost, max}`) ou station d'un véhicule (`{station, enMarche?, vacante?}`) : les formes OBJET
 *  n'ont pas d'univers de valeurs, elles se composent ici. */
export const onLabel = (on: TriggeredEffect['on'], cat: Catalogue): string =>
  typeof on === 'object'
    ? 'station' in on
      ? t(on.vacante ? 'codex.on.stationVacante' : 'codex.on.station', { station: refLabel('stations', on.station, undefined, cat) }) + (on.enMarche ? t('codex.on.enMarche') : '')
      : 'pick' in on
      ? t(on.sizeAtMost === 'soi' ? 'codex.on.engagesTaille' : 'codex.on.engages', { n: on.max })
      : t(on.auHasard ? 'codex.on.uneAuHasard' : 'codex.on.lesCibles')
        + t(on.near === 'soi' ? 'codex.on.rayonSoi' : 'codex.on.rayonVictime', { m: humanizeFormula(on.radiusM, cat) })
        + (on.radiusInnerM !== undefined ? t('codex.on.auDela', { m: on.radiusInnerM }) : '')
        + (on.centreCompris ? t(on.near === 'soi' ? 'codex.on.soiCompris' : 'codex.on.victimeComprise') : '')
        + (on.parmi ? t('codex.on.parmi', { cond: humanizeCondition(on.parmi, [], false, cat) }) : '')
    : libelleDeValeur(effectOnSchema, on);

/** Une période d'horloge, telle qu'elle se lit. */
export const libelleDePeriode = (tousLes: PeriodeDHorloge): string => {
  if ('minutes' in tousLes && tousLes.minutes > MINUTES_PER_DAY && tousLes.minutes % MINUTES_PER_DAY === 0) return t('codex.periode.jours', { n: tousLes.minutes / MINUTES_PER_DAY });
  if ('minutes' in tousLes) return tousLes.minutes === 1 ? t('codex.periode.minute') : t('codex.periode.minutes', { n: tousLes.minutes });
  if ('jours' in tousLes && tousLes.heure !== undefined) return tousLes.jours === 1 ? t('codex.periode.jourA', { h: tousLes.heure }) : t('codex.periode.joursA', { n: tousLes.jours, h: tousLes.heure });
  if ('jours' in tousLes) return tousLes.jours === 1 ? t('codex.periode.jour') : t('codex.periode.jours', { n: tousLes.jours });
  if ('semaines' in tousLes) return tousLes.semaines === 1 ? t('codex.periode.semaine') : t('codex.periode.semaines', { n: tousLes.semaines });
  return tousLes.mois === 1 ? t('codex.periode.unMois') : t('codex.periode.mois', { n: tousLes.mois });
};

/** Le moment d'un effet déclenché : la période de l'effet d'horloge, sinon le nom de son déclencheur. */
export const momentLabel = ({ trigger, tousLes, uneFois }: TriggeredEffect): string => {
  if (!estPeriodeDHorloge(tousLes)) return libelleDeValeur(effectTriggerSchema, trigger);
  return uneFois && 'minutes' in tousLes ? t('codex.periode.uneFois', { n: tousLes.minutes }) : libelleDePeriode(tousLes);
};

/** L'en-tête d'un effet déclenché : son moment et ce qui le filtre (type d'attaque, État psychologique, Caractéristique ou Compétences du Test, Sorts), puis la cible de son effet. */
export const enteteDEffetDeclenche = (e: TriggeredEffect, cat: Catalogue): string =>
  `${momentLabel(e)}${e.attackType ? ` (${libelleDeValeur(genreDArmeSchema, e.attackType)})` : ''}${e.enDefense ? t('codex.declencheur.enDefense') : ''}${e.entree ? ` (${libelleDeValeur(natureDEntreeSchema, e.entree)})` : ''}${e.psychType ? ` (${refLabel('psychologies', { id: e.psychType }, undefined, cat)})` : ''}${e.characteristic ? ` (${refLabel('characteristics', { id: e.characteristic }, undefined, cat)})` : ''}${e.skills ? ` (${e.skills.map((s) => refLabel('skills', s, undefined, cat)).join(', ')})` : ''}${e.memeRange ? t('codex.trigger.memeRange') : ''}${e.surLeSortOuvert ? t('codex.declencheur.surLeSortOuvert') : ''}${e.spells ? ` (${e.spells.map((id) => refLabel('spells', { id }, undefined, cat)).join(', ')})` : ''}${e.parLeLanceur ? t('codex.declencheur.parLeLanceur') : ''} — ${onLabel(e.on, cat)}`;
