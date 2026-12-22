import type { TriggeredEffect } from '../../engine/flowCore';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { effectOnSchema, effectTriggerSchema } from '../../data/schemas/grammaire/mecanique';
import { genreDArmeSchema } from '../../data/schemas/grammaire/valeurs';
import { t } from '../../i18n';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { humanizeCondition, humanizeFormula } from './humanize';

/** Libellé de la CIBLE d'un effet déclenché — chaîne simple (nœud `effectOnSchema`), géométrie
 *  (`{near, radiusMeters, radiusInnerMeters?, centreCompris?, parmi?, auHasard?}`) ou sélection limitée d'un adversaire engagé (`{pick, sizeAtMost, max}`) :
 *  les deux formes OBJET n'ont pas d'univers de valeurs, elles se composent ici. */
export const onLabel = (on: TriggeredEffect['on'], cat: Catalogue): string =>
  typeof on === 'object'
    ? 'pick' in on
      ? t(on.sizeAtMost === 'soi' ? 'codex.on.engagesTaille' : 'codex.on.engages', { n: on.max })
      : t(on.auHasard ? 'codex.on.uneAuHasard' : 'codex.on.lesCibles')
        + t(on.near === 'soi' ? 'codex.on.rayonSoi' : 'codex.on.rayonVictime', { m: humanizeFormula(on.radiusMeters, cat) })
        + (on.radiusInnerMeters !== undefined ? t('codex.on.auDela', { m: on.radiusInnerMeters }) : '')
        + (on.centreCompris ? t(on.near === 'soi' ? 'codex.on.soiCompris' : 'codex.on.victimeComprise') : '')
        + (on.parmi ? t('codex.on.parmi', { cond: humanizeCondition(on.parmi, [], false, cat) }) : '')
    : libelleDeValeur(effectOnSchema, on);

/** L'en-tête d'un effet déclenché : son déclencheur et le type d'attaque qui le filtre, puis la cible de son effet. */
export const enteteDEffetDeclenche = (e: TriggeredEffect, cat: Catalogue): string =>
  `${libelleDeValeur(effectTriggerSchema, e.trigger)}${e.attackType ? ` (${libelleDeValeur(genreDArmeSchema, e.attackType)})` : ''} — ${onLabel(e.on, cat)}`;
