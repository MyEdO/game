/** CRB 038 l.218+260+272+280. Une main absente peut encore laisser un bras pour un bouclier sanglé. */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant, HitLocation, Main, Trauma } from './types';
import { brasDeLaMain } from './localisations';
import { effetsAgissants } from './suspension';

type Porteur = Pick<Combatant, 'traumas' | 'activeEffects' | 'items'>;

/** Une prothèse ÉQUIPÉE (portée — `items` avec `equipped`, LDB 73 « Enc 0 quand portées ») annule-t-elle
 *  l'`aspect` de la séquelle `t` ? Une prothèse `cancels:'all'` (Merveille d'ingénierie, Nez doré…) annule
 *  tout dès le PORT, sans entraînement (LDB 73 : « ignorer complètement »). Une prothèse `cancels:'movement'`
 *  (Fausse jambe) est PALIÈRE (l.23) : le simple port ne lève RIEN ici (il n'ignore que 1 PM, restauré
 *  POST-halving par `prosthesisMoveRestore`/`effectiveMovement`) ; il faut l'entraînement 100 PX
 *  (`prosthesisMoveTrained`) pour lever le ÷2, et 200 PX (`prosthesisTrained`) pour lever AUSSI l'Esquive.
 *  La simple POSSESSION (objet au sac, non porté) ne suffit jamais. */
export function prosthesisCancels(c: Porteur, t: Trauma, aspect: 'movement' | 'all'): boolean {
  if (!t.prosthesis?.length) return false;
  return t.prosthesis.some((p) => {
    const worn = (c.items ?? []).find((i) => i.trappingId === p.id && i.equipped);
    if (!worn) return false;
    if (p.cancels === 'all') return true;
    if (worn.prosthesisTrained) return true; // 200 PX : mouvement + Esquive (Fausse jambe, LDB 73)
    return aspect === 'movement' && !!worn.prosthesisMoveTrained; // 100 PX : mouvement seul
  });
}

/** Ce que la séquelle `t` a fait perdre : son `atteinte`, celle de sa fiche à défaut. LDB 18 l.243-281 ; CRB 038 l.254-302 */
export const partiePerdue = (t: Trauma, cat: Catalogue): Trauma['atteinte'] =>
  t.atteinte ?? entreeDe('traumas', t.traumaId, cat)?.effetCrb?.atteinte;

/** `c` a-t-il perdu le membre de la Localisation `lieu`, plus haut que le pied ou la main quand sa perte le dit ? LRCC 23 l.173 */
export const membrePerdu = (c: Porteur, lieu: HitLocation, cat: Catalogue): boolean =>
  !!c.traumas?.some((t) => t.location === lieu && ['pied', 'main'].includes(partiePerdue(t, cat) ?? '') && t.partieDeJambe !== 'pied' && t.partieDuBras !== 'main');

/** LDB 18 l.243, l.263 ; CRB 038 l.260+272+280. Une main immobilisée ou privée de quatre doigts existe
 * encore. La prothèse compense l'usage sans effacer la perte ni les PX investis. */
export function perteDeLaMainPrincipale(c: Porteur, cat: Catalogue): Trauma | undefined {
  return c.traumas?.find((t) => t.location === brasDeLaMain('main') && partiePerdue(t, cat) === 'main');
}

/** Partie du membre qui empêche encore l’usage de la main demandée. */
export function partieDuBrasInutilisable(c: Porteur, main: Main): 'main' | 'bras' | undefined {
  let mainSeule = false;
  for (const e of effetsAgissants(c)) {
    if (e.membreInutilisable?.main !== main) continue;
    if (e.membreInutilisable.partie === 'bras') return 'bras';
    mainSeule = true;
  }
  for (const t of c.traumas ?? []) {
    if (t.location !== brasDeLaMain(main) || prosthesisCancels(c, t, 'all')) continue;
    if (!t.crb && !t.partieDuBras && !t.ops?.some((o) => o.op === 'maxWeaponHands' && o.membreInutilisable)) continue;
    if (t.partieDuBras === 'main') mainSeule = true;
    if (t.partieDuBras === 'bras' || (t.crb && t.kind === 'fracture')) return 'bras';
    for (const o of t.ops ?? []) {
      if (o.op !== 'maxWeaponHands' || o.hands >= 2) continue;
      if (o.membreInutilisable === 'bras') return 'bras';
      mainSeule = true;
    }
  }
  return mainSeule ? 'main' : undefined;
}
