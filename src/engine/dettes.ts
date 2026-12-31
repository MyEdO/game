/**
 * LES DETTES D'UN PERSONNAGE : ce que l'op `dette` lui laisse à payer (`ActiveEffect.dette`), réclamé à la clôture de chaque
 * intermède (`devisDeCloture`, `noyau/verdictsDInterlude/cloture.ts`), et son prêt (`ActiveEffect.pret`), dont l'intérêt court ;
 * la créance d'un prêteur, sur une personne ou sur une Entreprise (`noyau/entreprises.ts`). DSLF 040 l.19 ; ADE3 07 l.13-29
 */
import type { ActiveEffect, Combatant } from './types';
import type { z } from 'zod';
import type { refusDeLaDetteSchema } from '../data/schemas/grammaire/valeurs/enums';

/** Ce que refuse un débiteur : l'intérêt (`interet`), ou la dette qu'il renie (`dette`). ADE3 07 l.23, l.29 */
export type RefusDeLaDette = z.infer<typeof refusDeLaDetteSchema>;

/** L'intérêt manqué dont le créancier fait un Exemple. ADE3 07 l.29 */
export const IMPAYES_DE_L_EXEMPLE = 3;

/** Ce que l'on doit à un prêteur : `montant` sous de cuivre au `creancier`, les intérêts manqués depuis que la dette court
 *  (`impayes`), le facteur qui majore l'intérêt suivant jusqu'au premier payé (`majoration`), ce que le débiteur refuse à la prochaine
 *  échéance (`refus`), et, au tour de campagne, la minute d'où elle court (`depuis`). ADE3 07 l.13, l.19, l.23, l.27, l.29 */
export interface Creance { montant: number; creancier: string; impayes: number; majoration?: number; refus?: RefusDeLaDette; depuis?: number }

/** Le prêt d'une personne : sa créance, et l'intérêt de chaque échéance, en sous de cuivre. ADE3 07 l.13-29 */
export interface Pret extends Creance { interet: number }

/** L'effet durable qui porte le prêt d'une personne (`ActiveEffect.pret`). */
export const EFFET_DU_PRET = 'pret';

/** La créance `c` diminuée de `montant`, `undefined` soldée. PUR. ADE3 07 l.15 */
export const creanceDiminuee = <C extends Creance>(c: C, montant: number): C | undefined => (c.montant > montant ? { ...c, montant: c.montant - montant } : undefined);

/** La créance `c` dont l'intérêt suivant est multiplié par `facteur`, jusqu'au premier payé. PUR. ADE3 07 l.27 */
export const creanceMajoree = <C extends Creance>(c: C, facteur: number): C => ({ ...c, majoration: facteur });

/** La créance `c` dont le débiteur refuse la prochaine échéance (`refus`), ou la paie (`undefined`). PUR. ADE3 07 l.23, l.29 */
export function creanceRefusee<C extends Creance>(c: C, refus: RefusDeLaDette | undefined): C {
  const { refus: _, ...sans } = c;
  return { ...sans, ...(refus ? { refus } : {}) } as C;
}

/** La créance `c` après une échéance, son refus levé : `payee`, sa majoration effacée ; sinon un impayé de plus, au moins le
 *  troisième (`IMPAYES_DE_L_EXEMPLE`) quand la dette est reniée. PUR. ADE3 07 l.23, l.27, l.29 */
export function creanceApresLEcheance<C extends Creance>(c: C, payee: boolean): C {
  const { majoration, ...sans } = creanceRefusee(c, undefined);
  if (payee) return sans as C;
  return { ...sans, ...(majoration ? { majoration } : {}), impayes: Math.max(c.impayes + 1, c.refus === 'dette' ? IMPAYES_DE_L_EXEMPLE : 0) } as C;
}

/** Le prêt de `c`, `undefined` sans prêt : il n'en a qu'un. */
export const pretDe = (c: Pick<Combatant, 'activeEffects'>): Pret | undefined => (c.activeEffects ?? []).find((e) => e.pret)?.pret;

/** L'intérêt de la prochaine échéance du prêt `p`, majoré s'il l'est, en sous de cuivre. ADE3 07 l.19, l.27 */
export const interetDuPret = (p: Pret): number => p.interet * (p.majoration ?? 1);

/** Les effets de `c` où son prêt devient `f(pret)`, l'effet levé quand il n'en reste rien. PUR. */
export const effetsAuPret = (c: Pick<Combatant, 'activeEffects'>, f: (p: Pret) => Pret | undefined): ActiveEffect[] =>
  (c.activeEffects ?? []).flatMap((e) => {
    if (!e.pret) return [e];
    const pret = f(e.pret);
    return pret ? [{ ...e, pret }] : [];
  });

/** Ce que `c` doit en tout, en sous de cuivre. */
export const dettesDe = (c: Pick<Combatant, 'activeEffects'>): number => (c.activeEffects ?? []).reduce((n, e) => n + (e.dette ?? 0), 0);

/** Les effets de `c` une fois `paye` sous de cuivre versés sur ses dettes, la plus ancienne d'abord ; une dette éteinte n'en est
 *  plus. PUR. */
export function dettesPayees(c: Pick<Combatant, 'activeEffects'>, paye: number): Combatant['activeEffects'] {
  let reste = paye;
  return (c.activeEffects ?? []).flatMap((e) => {
    if (!e.dette) return [e];
    const verse = Math.min(reste, e.dette);
    reste -= verse;
    return verse === e.dette ? [] : [{ ...e, dette: e.dette - verse }];
  });
}
