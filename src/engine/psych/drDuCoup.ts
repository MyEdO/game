/** Ce que la Psychologie met au DR d'un coup. */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { Combatant, LigneDeDR } from '../types';
import { afflictionsDe, isPsychImmune, PSY, psychImmuneToFrom, sourceCombattant, sousPeur, traitsToujoursEnvers, vise } from '../psychology';

/**
 * Les lignes de DR psychologiques de l'attaquant contre `target`, portées par l'`attackDR` de chaque Psychologie active, aucune sous
 * immunité (`isPsychImmune`) ; comptées une fois par résolution d'attaque (`drDeLAttaque`). LDB 21 l.21, l.27, l.41, l.75,
 * l.81 ; LDB 17 l.59 ; CRB 041 l.39
 */
export function psychDRAdjust(attacker: Combatant, target: Combatant | null, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (!target || isPsychImmune(attacker, undefined, cat)) return [];
  const psy = afflictionsDe(attacker, cat);
  // Siège unique de l'immunité de canal, partagé avec `fearSourceFor`. LDB 21 l.41, l.75
  const fearCancelled = psychImmuneToFrom(attacker, sourceCombattant(target), PSY.peur, cat);
  const lignes: LigneDeDR[] = [];
  const compter = ({ id, label }: EntreeDuDataset<'psychologies'>, dr: number) => lignes.push({ label, dr, famille: 'jet', ref: { category: 'psychologies', id } });
  // CRB 041 l.39
  const toujours = traitsToujoursEnvers(attacker, sourceCombattant(target), cat);
  for (const d of toujours) if (d.attackDR?.vs === 'group') compter(d, d.attackDR.amount);
  // LDB 21 l.27
  const dejaComptees = new Set<string>();
  for (const p of psy) {
    const entree = entreeDe('psychologies', p.type, cat);
    const adr = entree?.attackDR;
    if (!adr || (adr.vs === 'group' && entree.enversLaCibleToujours)) continue;
    const applies = adr.vs === 'source'
      ? p.sourceId === target.id && sousPeur(p) && !dejaComptees.has(p.type)
      : adr.vs === 'group'
        ? !!p.active && !!p.cible && vise(p.cible, sourceCombattant(target), 'appartenance', attacker, cat) // LDB 21 l.41 ; #3045
        : !!p.active; // 'any' : Amour/Camaraderie (défense), dès lors qu'actif
    if (!applies || (adr.amount < 0 && fearCancelled)) continue; // malus de Peur effacé par Haine/Amour
    if (adr.vs === 'source') dejaComptees.add(p.type);
    compter(entree, adr.amount);
  }
  return lignes;
}
