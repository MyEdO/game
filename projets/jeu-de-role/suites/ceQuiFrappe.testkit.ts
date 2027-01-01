/** « Ce qui frappe » marchée jusqu'à chacun de ses lieux. #5922 */
import { expect } from 'vitest';

/** Ce qu'un parcours demande à la partie `ouvrirLAventure` (`src/noyau/aventureJouee.testkit.ts`). */
export interface Marcheur {
  get(): { scene: { id: string } | null };
  lieu(): string | undefined;
  dialogue(): string | undefined;
  aller(x: number, y: number): void;
  agir(id: string, action: string): void;
  repondre(id: string): void;
  suivre(...ids: string[]): void;
}
export const voitLesMorts = (h: { activeEffects?: { effectId?: string }[] }) => (h.activeEffects ?? []).some((e) => e.effectId === 'vision-des-morts');
const ici = (p: Marcheur) => [p.get().scene?.id, p.lieu()];

export function auBanc(p: Marcheur): void {
  p.aller(9, 17);
  p.repondre('accoster');
}
/** L'épave prise en remorque, la pieuvre chassée par le feu, Yevgeni à bord ou non. */
export function auHameau(p: Marcheur, yevgeni = true): void {
  auBanc(p);
  p.aller(24, 15);
  p.agir('cqf-epave', 'monter');
  p.suivre('blason', 'suite', 'remorquer', 'feu', 'suite', 'pourquoi', yevgeni ? 'viens' : 'salut');
  p.aller(9, 16);
  p.agir('cqf-barge-banc', 'larguer');
  p.repondre('partir');
  expect(ici(p)).toEqual(['cqf-hameau', 'hameau']);
  p.aller(12, 12);
}
export function auxSaules(p: Marcheur, yevgeni = true): void {
  auHameau(p, yevgeni);
  p.aller(9, 9);
  p.agir('cqf-barge-hameau', 'larguer');
  p.repondre('saules');
  expect(ici(p)).toEqual(['cqf-saules', 'saules']);
  expect(p.dialogue()).toBe('cqf-mouillage');
}
/** Les coups entendus, les morts invités, leur récit écouté. */
export function devantLeDoigt(p: Marcheur, yevgeni = true): void {
  auxSaules(p, yevgeni);
  p.suivre('garde', 'frapper', 'parler', 'code', 'qui', 'suite', 'permission', 'inviter', 'sentir', 'suite', 'lui', 'autour', 'eau', 'suite', 'invites', 'parler', 'ombre', 'klara', 'ou', 'ombre', 'accepter');
  expect(p.dialogue()).toBe('cqf-offre');
}
export function surLIle(p: Marcheur): void {
  devantLeDoigt(p);
  p.suivre('tendre', 'jour', 'chercher', 'fouiller', 'passer', 'retourner', 'passer', 'suivre', 'aborder');
  expect(ici(p)).toEqual(['cqf-ile', 'ile']);
  expect(p.dialogue()).toBe('cqf-abords');
}
