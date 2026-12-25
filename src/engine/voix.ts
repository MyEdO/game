/** LA VOIX d'un combattant : ce que lisent l'incantation, la Prière, le mot qui éveille un objet et les ordres. ZI 13 l.905 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { effetsAgissants, passifsRecus } from './suspension';
import { passiveMods, passivePartLine } from './trauma';
import { manqueDAir } from './suffocation';
import { t } from '../i18n';
import type { Combatant } from './types';

/** Le libellé de ce qui prive `c` de sa voix (op `sansVoix`, posée, passive ou projetée par une aura, ou le manque d'air `manqueDAir`), `null`
 *  s'il parle. ZI 13 l.905 ; LDB 18 l.344-346 ; LDB 46 l.117, l.156, l.160 */
export function sansVoix(c: Combatant, cat: Catalogue): string | null {
  const effet = effetsAgissants(c).find((e) => e.sansVoix);
  if (effet) return effet.label;
  const passif = [...passiveMods(c, cat), ...(c.passifsProjetes ?? [])].find(({ op }) => op.op === 'sansVoix');
  if (passif) return passivePartLine(passif, 0, cat).label;
  return manqueDAir(c, cat) ? t('suff.libelle') : null;
}

/** Un son de `emetteur` parvient-il à `auditeur`, sous les auras (op `sonEtouffe`) qui couvrent l'un ou l'autre ? VDM 08 l.301-303 */
export function sonParvient(emetteur: Pick<Combatant, 'passifsProjetes'>, auditeur: Pick<Combatant, 'passifsProjetes'>): boolean {
  const auras = (c: Pick<Combatant, 'passifsProjetes'>) => passifsRecus(c).flatMap(({ op, de }) => (op.op === 'sonEtouffe' ? [{ sens: op.sens, de }] : []));
  const la = auras(emetteur), ici = auras(auditeur);
  const couvre = (liste: typeof la, a: (typeof la)[number]) => liste.some((b) => b.sens === a.sens && b.de === a.de);
  return !la.some((a) => a.sens === 'interieur' || (a.sens === 'sortie' && !couvre(ici, a))) && !ici.some((a) => a.sens === 'entree' && !couvre(la, a));
}
