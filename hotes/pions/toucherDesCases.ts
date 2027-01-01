/**
 * LE TOUCHER D'UNE CASE DU COMBAT (MyEdO/game#7945) : au doigt, un premier toucher montre la case et ce qu'il fera, le second le joue.
 */
import { t } from '../../src/i18n';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { caseDeLaCle } from '../../src/hote/figurinesEnVue';
import { montrerLaZone } from './mainDuJoueur';
import type { SolDuCombat } from './plateau';

export const auDoigt = (ev: MouseEvent): boolean => (ev as PointerEvent).pointerType === 'touch';
/** Les `mots` d'un premier toucher, et ce que fera le second. */
export const encore = (mots: string): string => [mots, t('ecran.sol.encore')].filter(Boolean).join('\n');

/** Montre au doigt la case `laCase` du plan `plan` de la partie `o`, ce que couvrirait la zone en pose, et `mots` au-dessus d'elle, tenus dans le champ à
 *  l'échelle `k` ; `null` l'efface. */
export function montrerLaCase(o: PartieDeLHote | undefined, plan: HTMLElement, { centre }: Pick<SolDuCombat, 'centre'>, k: number, laCase: SVGElement | null, mots: string): void {
  if (!o) return;
  montrerLaZone(plan, o.partie.etat(), laCase);
  plan.querySelector('.case.touchee')?.classList.remove('touchee');
  plan.querySelector('.mots-de-la-visee.de-la-case')?.remove();
  if (!laCase) return;
  laCase.classList.add('touchee');
  const texte = Object.assign(document.createElement('div'), { className: 'mots-de-la-visee de-la-case', textContent: mots });
  const { x, y, z = 0 } = caseDeLaCle(laCase.dataset.cle!), [gauche, haut] = centre(x, y, 1, z);
  Object.assign(texte.style, { left: `${gauche}px`, top: `${haut}px` });
  plan.append(texte);
  const dit = texte.getBoundingClientRect(), champ = plan.closest('.champ-de-bataille')!.getBoundingClientRect();
  texte.style.marginLeft = `${(Math.max(0, champ.left - dit.left) - Math.max(0, dit.right - champ.right)) / k}px`;
  if (dit.top < champ.top) texte.style.marginTop = `${(champ.top - dit.top - 18) / k}px`;
}
