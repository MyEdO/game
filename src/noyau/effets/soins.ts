/** Les soins et les prières qui durent, tenus jusqu'à leur échéance : qui les tient, ce qui les rompt. LDB 43 l.20, l.97 */
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import type { ScheduledEffect } from '../pendings/echeances';
import type { Combatant, EffectSource } from '../../engine/types';
import { dataLabel } from '../../data/schemas/dataLabel';
import { catalogueDu } from '../../engine/catalogueDu';
import { canTakeAction } from '../../engine/porteeDUnTest';
import { isActionLocked } from '../../engine/conditions';
import { flowEffects } from '../../engine/flowCore';
import { entreeDeConsequencePerdue } from '../../engine/journal';
import { sansVoix } from '../../engine/voix';
import { t } from '../../i18n';
import type { PriereTenue } from '../monde/ai/contrat';
import { acteurOuPnjDeScene } from '../monde/sceneNpc';

type EtatEnJeu = Jeu & Partial<CatalogueDeLaPartie>;
type Interruptible = NonNullable<ScheduledEffect['interruptible']>;

/** Ceux que l'entrée `e` tient au repos : le lanceur d'une prière, ou le lanceur et la cible d'un soin. LDB 43 l.20, l.97 */
const tenusAuRepos = ({ interruptible }: ScheduledEffect): readonly string[] =>
  (interruptible?.priere ? [interruptible.priere.de] : interruptible?.entre ?? []);

/** `c` peut-il continuer de prier ? LDB 40 l.17 ; LDB 16 l.52, l.125 */
const peutPrier = (s: EtatEnJeu, c: Combatant): boolean => {
  const cat = catalogueDu(s);
  return canTakeAction(c, cat) && !isActionLocked(c, cat) && sansVoix(c, cat) === null;
};

/** Le lanceur ou la cible de l'entrée `e` est parti ou mort, l'un de ceux qu'elle tient au repos blessé depuis, ou son priant ne
 *  peut plus prier. LDB 43 l.20, l.97 */
export const soinRompu = (s: EtatEnJeu, e: ScheduledEffect): boolean => !!e.interruptible?.entre.some((id) => {
  const c = acteurOuPnjDeScene(s, id, null);
  return !c || !!c.dead || !!c.outOfRencontre || (tenusAuRepos(e).includes(id) && (c.soinJusqua ?? 0) < e.executeAt)
    || (e.interruptible?.priere?.de === id && !peutPrier(s, c));
});

/** Les entrées que `id` tient encore, au repos ou en prière. */
const soinsTenus = (s: EtatEnJeu, id: string): ScheduledEffect[] =>
  s.scheduledEffects.filter((e) => tenusAuRepos(e).includes(id) && !soinRompu(s, e));

/** Les Sorts dont `id` tient encore le soin ou la prière. */
export const sourcesDesSoinsTenus = (s: EtatEnJeu, id: string): EffectSource[] =>
  soinsTenus(s, id).flatMap(({ flow }) => (flow ? flowEffects(flow) : []).flatMap((e) => (e.type === 'ops' && e.source ? [e.source] : [])));

/** Les prières que tient `id`. LDB 43 l.97 */
export const prieresTenues = (s: EtatEnJeu, id: string): PriereTenue[] =>
  soinsTenus(s, id).flatMap(({ flow, executeAt, interruptible }) => (interruptible?.priere
    ? [{ cibleId: interruptible.entre[0], ops: (flow ? flowEffects(flow) : []).flatMap((e) => (e.type === 'ops' ? e.ops : [])), rounds: executeAt - s.gameTime }] : []));

/** Les minutes de prière qui restent à `id`, 0 quand il ne prie pas. LDB 43 l.97 */
export const minutesDePriere = (s: EtatEnJeu, id: string): number => Math.max(0, ...prieresTenues(s, id).map(({ rounds }) => rounds));

/** Dit au journal le soin interrompu de l'entrée `e`. LDB 43 l.20, l.97 */
export function direLeSoinPerdu(get: Get, { flow }: ScheduledEffect): void {
  const [feuille] = flow ? flowEffects(flow) : [];
  get().ecrireAuJournal(entreeDeConsequencePerdue({ libelle: dataLabel((feuille?.type === 'ops' && feuille.label) || t('eff.titreDEvenement')) }, 'repos'));
}

/** Retire les soins rompus (`soinRompu`) et ceux que désigne `perdu`, chacun dit au journal. LDB 43 l.20, l.97 */
export function perdreLesSoins(get: Get, set: SetFn, perdu: (e: Interruptible) => boolean = () => false): void {
  const perdus = get().scheduledEffects.filter((e) => e.interruptible && (perdu(e.interruptible) || soinRompu(get(), e)));
  if (!perdus.length) return;
  set((s: Jeu) => ({ scheduledEffects: s.scheduledEffects.filter((e) => !perdus.includes(e)) }));
  for (const e of perdus) direLeSoinPerdu(get, e);
}

/** Interrompt les prières de `id`. LDB 43 l.97 */
export const rompreSesPrieres = (get: Get, set: SetFn, id: string): void => perdreLesSoins(get, set, ({ priere }) => priere?.de === id);

/** Le tour de `id` finit, son Action prise (`acted`) ou non : elle rompt la prière commencée avant ce tour ; celle de ce tour
 *  devient `engagee`. LDB 43 l.97 */
export function passerLeTourEnPriere(get: Get, set: SetFn, id: string | undefined, acted: boolean): void {
  perdreLesSoins(get, set, ({ priere }) => acted && !!priere?.engagee && priere.de === id);
  const priant = ({ interruptible }: ScheduledEffect): boolean => interruptible?.priere?.de === id && !interruptible?.priere?.engagee;
  if (id === undefined || !get().scheduledEffects.some(priant)) return;
  set((s: Jeu) => ({ scheduledEffects: s.scheduledEffects.map((e) => (e.interruptible && priant(e) ? { ...e, interruptible: { ...e.interruptible, priere: { de: id, engagee: true } } } : e)) }));
}
