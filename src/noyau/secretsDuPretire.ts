/**
 * LES SECRETS D'UN PRÉTIRÉ engagé (`pregens.json`, `secrets`) : ceux que son joueur prend, un à un, et la somme que l'un d'eux
 * vole à un compagnon. EDOC 145 l.508-518
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { bourseOf } from '../engine/bourse';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { fromBrass, toBrass, type Money } from '../engine/money';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { debitBourse } from './bourseFlow';
import { pushStep } from './cascade';
import type { IdDePretire } from './designations';
import type { Get, Set } from './flowTypes';
import { choiceStep } from './rollSeam';

/** Le genre du choix d'un secret du prétiré engagé (`offrirUnSecret`), et la clé de qui n'en prend plus. EDOC 145 l.510 */
export const SECRET_DU_PRETIRE = 'secretDuHeros';
const AUCUN_SECRET = 'aucun';

/** Le plus riche compagnon de `heros` dans le groupe perd `montant`, ou ce qu'il en a. EDOC 145 l.1296 (maison) */
export function volerUnCompagnon(get: Get, set: Set, heros: Combatant, montant: Money): EntreeDuJournal[] {
  const compagnon = get().party.filter((h) => h.id !== heros.id && !h.dead).reduce<Combatant | undefined>((a, h) => (a && toBrass(bourseOf(a)) >= toBrass(bourseOf(h)) ? a : h), undefined);
  const perdu = Math.min(toBrass(montant), compagnon ? toBrass(bourseOf(compagnon)) : 0);
  if (!compagnon || !perdu || !debitBourse(get, set, compagnon.id, fromBrass(perdu), { motif: 'perte' })) return [];
  return [entreeDeFait(compagnon, faitDArgent(compagnon, -perdu), { libelle: t('pf.pochesFaites') })];
}

/** Offre au joueur de `heros` un secret au choix de son prétiré `pretire` (`EntreeDuDataset<'pregens'>.secrets`), hors des `pris`, tant qu'il en
 *  reste. EDOC 145 l.508-518 ; MSRC 72 l.383-393 ; PDTP 01 l.167-177 ; ZI 52 l.148-160 */
export function offrirUnSecret(get: Get, set: Set, heros: Pick<Combatant, 'id' | 'label'>, pretire: IdDePretire, pris: readonly string[] = []): void {
  const restants = entreeDe('pregens', pretire, get().catalogue)?.secrets?.auChoix.filter((x) => !pris.includes(x.id)) ?? [];
  if (restants.length) pushStep(set, (i) => choiceStep({
    id: `${SECRET_DU_PRETIRE}-${heros.id}-${i}`, kind: SECRET_DU_PRETIRE, actorId: heros.id, label: t('step.secretDuPretire'),
    options: [...restants.map((x) => ({ key: x.id, label: dataLabel(x.label), ...(x.desc && { detail: x.desc }) })), { key: AUCUN_SECRET, label: t('step.aucunSecret') }],
    defaultChoice: AUCUN_SECRET, meta: { secretDuPretire: pretire, secretsPris: [...pris] },
  }), 'test');
}
