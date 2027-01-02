/** CRB 038 l.218+260+272+280. Une main absente peut encore laisser un bras pour un bouclier sanglé. */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type {
  Combatant,
  ItemInstance,
  Main,
  Trauma,
  HitLocation,
} from './types';
import { brasDeLaMain } from './localisations';
import { effetsAgissants, sequellesAgissantes } from './suspension';

type Porteur = Pick<Combatant, 'traumas' | 'activeEffects' | 'items'>;
type Prothese = NonNullable<Trauma['prosthesis']>[number];

/** La prothèse `p` sert-elle la séquelle `t` ? Celle du seul pied ne sert pas une jambe perdue. LDB 73 l.23 ; CRB 098 l.22 */
export const protheseConvient = (p: Prothese, t: Trauma): boolean =>
  p.partieDeJambe !== 'pied' || (t.partieDeJambe !== 'jambe' && t.membreInutilisable !== 'jambe');

/** Les prothèses ÉQUIPÉES qui servent la séquelle `t` : un exemplaire par membre perdu, dans l'ordre des pertes. LDB 73 l.17-25 ;
 *  CRB 098 l.22-28 */
export function prothesesPortees(c: Porteur, t: Trauma): { prothese: Prothese; objet: ItemInstance }[] {
  return (t.prosthesis ?? []).flatMap((prothese) => {
    if (!protheseConvient(prothese, t)) return [];
    const membres = [...new Set((c.traumas ?? []).filter((x) => x.prosthesis?.some((p) => p.id === prothese.id && protheseConvient(p, x))).map((x) => x.location))];
    const objet = (c.items ?? []).filter((i) => i.trappingId === prothese.id && i.equipped)[Math.max(0, membres.indexOf(t.location))];
    return objet ? [{ prothese, objet }] : [];
  });
}

/** Une prothèse portée (`prothesesPortees`) annule-t-elle l'`aspect` de la séquelle `t` ? Une prothèse `cancels:'all'`
 *  (Merveille d'ingénierie, Nez doré…) annule tout dès le PORT, sans entraînement (LDB 73 : « ignorer complètement ») ; seule elle
 *  rend les Caractéristiques perdues, l'aspect `'perte'` (CRB 098 l.24, l.28). Une prothèse `cancels:'movement'`
 *  (Fausse jambe) est PALIÈRE (l.23) : le simple port ne lève RIEN ici (il n'ignore que 1 PM, restauré
 *  POST-halving par `prosthesisMoveRestore`/`effectiveMovement`) ; il faut l'entraînement 100 PX
 *  (`prosthesisMoveTrained`) pour lever le ÷2, et 200 PX (`prosthesisTrained`) pour lever AUSSI l'Esquive.
 *  Une prothèse `cancels:'deuxMains'` (Crochet) ne rend que l'usage des deux mains, une fois la pénalité entière
 *  rachetée (LDB 73 l.19 ; CRB 098 l.26) : la main reste perdue. */
export function prosthesisCancels(c: Porteur, t: Trauma, aspect: 'movement' | 'deuxMains' | 'all' | 'perte'): boolean {
  return prothesesPortees(c, t).some(({ prothese, objet }) => {
    if (prothese.cancels === 'all') return true;
    if (aspect === 'perte') return false;
    if (prothese.cancels === 'deuxMains') return aspect === 'deuxMains' && !!objet.prosthesisTrained;
    if (objet.prosthesisTrained) return true; // 200 PX : mouvement + Esquive (Fausse jambe, LDB 73)
    return aspect === 'movement' && !!objet.prosthesisMoveTrained; // 100 PX : mouvement seul
  });
}

/** Ce que ses prothèses ont racheté de la pénalité de la séquelle `t`, dans l'unité de leurs paliers. LDB 73 l.19 ; CRB 098 l.26 */
export const rachatDeLaProthese = (c: Porteur, t: Trauma): number => prothesesPortees(c, t).reduce((s, { objet }) => s + (objet.prosthesisReduced ?? 0), 0);

/** La pénalité en DR que porte encore, aux Tests des deux mains, la séquelle `t` sous sa prothèse entraînable en DR ;
 *  `undefined` sans une telle prothèse. CRB 098 l.26 */
export function drSousProthese(c: Porteur, t: Trauma): number | undefined {
  const rachetable = prothesesPortees(c, t).flatMap(({ objet }) => objet.prosthesisTraining ?? []).reduce((s, p) => s + (p.reduitDR ?? 0), 0);
  return rachetable ? Math.min(0, rachatDeLaProthese(c, t) - rachetable) : undefined;
}

/** Ce que la séquelle `t` a fait perdre : son `atteinte`, celle de sa fiche à défaut. LDB 18 l.241-279 ; CRB 038 l.254-302 */
export const partiePerdue = (t: Trauma, cat: Catalogue): Trauma['atteinte'] =>
  t.atteinte ?? entreeDe('traumas', t.traumaId, cat)?.effetCrb?.atteinte;

/** `c` a-t-il perdu le membre de la Localisation `lieu`, plus haut que le pied ou la main quand sa perte le dit ? LRCC 23 l.173 */
export const membrePerdu = (c: Porteur, lieu: HitLocation, cat: Catalogue): boolean =>
  !!c.traumas?.some((t) => t.location === lieu && ['pied', 'main'].includes(partiePerdue(t, cat) ?? '') && t.partieDeJambe !== 'pied' && t.partieDuBras !== 'main');

/** LDB 18 l.241, l.261 ; CRB 038 l.260+272+280. Une main immobilisée ou privée de quatre doigts existe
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
  for (const t of sequellesAgissantes(c)) {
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
