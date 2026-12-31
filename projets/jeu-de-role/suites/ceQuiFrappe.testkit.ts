/** « Ce qui frappe » jouée jusqu'à chacun de ses lieux, sur le paquet RÉEL. #5922 */
import { expect } from 'vitest';
import type { Combatant } from '../../../src/engine/types';
import { ceQuiFrappeCampaign } from '../campagnes';
import { heros, ouvrirLAventure } from './aventure.testkit';

/** La partie en cours, rouverte par `auBanc`. */
export let p: ReturnType<typeof ouvrirLAventure>;
export const voitLesMorts = (h: Combatant) => (h.activeEffects ?? []).some((e) => e.effectId === 'vision-des-morts');
export const scene = () => p.get().scene?.id;

export function auBanc(): void {
  p = ouvrirLAventure(ceQuiFrappeCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
  p.aller(9, 17);
  p.repondre('accoster');
}
/** L'épave prise en remorque, la pieuvre chassée par le feu, Yevgeni à bord ou non. */
export function auHameau(yevgeni = true): void {
  auBanc();
  p.aller(24, 15);
  p.agir('cqf-epave', 'monter');
  p.suivre('blason', 'suite', 'remorquer', 'feu', 'suite', 'pourquoi', yevgeni ? 'viens' : 'salut');
  p.aller(9, 16);
  p.agir('cqf-barge-banc', 'larguer');
  p.repondre('partir');
  expect([scene(), p.lieu()]).toEqual(['cqf-hameau', 'hameau']);
  p.aller(12, 12);
}
export function auxSaules(yevgeni = true): void {
  auHameau(yevgeni);
  p.aller(9, 9);
  p.agir('cqf-barge-hameau', 'larguer');
  p.repondre('saules');
  expect([scene(), p.lieu()]).toEqual(['cqf-saules', 'saules']);
  expect(p.dialogue()).toBe('cqf-mouillage');
}
/** Les coups entendus, les morts invités, leur récit écouté. */
export function devantLeDoigt(yevgeni = true): void {
  auxSaules(yevgeni);
  p.suivre('garde', 'frapper', 'parler', 'code', 'qui', 'suite', 'permission', 'inviter', 'sentir', 'suite', 'lui', 'autour', 'eau', 'suite', 'invites', 'parler', 'ombre', 'klara', 'ou', 'ombre', 'accepter');
  expect(p.dialogue()).toBe('cqf-offre');
}
export function surLIle(): void {
  devantLeDoigt();
  p.suivre('tendre', 'jour', 'chercher', 'fouiller', 'passer', 'retourner', 'passer', 'suivre', 'aborder');
  expect([scene(), p.lieu()]).toEqual(['cqf-ile', 'ile']);
  expect(p.dialogue()).toBe('cqf-abords');
}
