/** Les objets qu'un sort lancé vise sur une cible (`SpellData.cibleObjet`), à l'étape du choix, à l'application et pour l'IA. */
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { opsRetenues } from './flowCore';
import { valeurAuDR, type DrsDuCtx } from './formule';
import { objetsVisables, type ObjetVise } from './items/usure';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { degatsSubis } from './repair';
import type { Combatant } from './types';

type SortAObjet = Pick<EntreeDuDataset<'spells'>, 'cibleObjet' | 'effects'>;

/** Le sort porte-t-il l'op que retient `retenir` ? */
const porteLOp = (spell: SortAObjet, retenir: (o: Partial<GameOp>) => boolean): boolean =>
  !opsRetenues(spell.effects, (n) => retenir(n as Partial<GameOp>)).next().done;

/** Le sort détruit-il l'objet qu'il vise ? CRB 071 l.444 */
export const detruitSonObjet = (spell: SortAObjet): boolean => porteLOp(spell, (o) => (o.op === 'objetPerdu' && o.tirage === 'vise') || (o.op === 'transformerLObjet' && !!o.en && 'matierePremiere' in o.en));

/** Les objets de `cible` que vise `spell` de `lanceur`, le choix d'office en tête : pour un sort qui répare, les objets
 *  brisés aussi, le détruit puis le plus endommagé d'abord. `drs` : ceux du lancer, absents avant lui, où rien ne borne encore
 *  l'Encombrement. VDM 33 l.179, l.256 ; ISS 09 l.47 */
export function objetsDuSort(lanceur: Combatant, cible: Combatant, spell: SortAObjet, drs: DrsDuCtx | undefined, cat: Catalogue): ObjetVise[] {
  const { cibleObjet } = spell;
  if (!cibleObjet) return [];
  const encMax = drs && cibleObjet.encMax !== undefined ? { encMax: valeurAuDR(cibleObjet.encMax, lanceur, drs, cat) } : {};
  if (!porteLOp(spell, (o) => o.op === 'reparerUnObjet')) return objetsVisables(cible, cibleObjet, cat, encMax);
  const abime = ({ uid }: ObjetVise): number => {
    const it = cible.items?.find((i) => i.uid === uid);
    return !it ? 0 : it.destroyed ? Infinity : degatsSubis(it);
  };
  const objets = objetsVisables(cible, cibleObjet, cat, { ...encMax, brises: true });
  return objets.map((o) => ({ o, n: abime(o) })).sort((a, b) => (a.n === b.n ? 0 : b.n > a.n ? 1 : -1)).map(({ o }) => o);
}
