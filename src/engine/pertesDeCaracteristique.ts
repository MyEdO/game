/** LES PERTES DE CARACTÉRISTIQUE au profil : leur pose et ce qui s'en regagne. MSRC 55 l.31-40 ; LRCC 23 l.303 */
import type { Combatant } from './types';
import { entreeDeFait, type Applique } from './faits';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { RegainDeCaracteristique } from '../data/schemas/grammaire/valeurs/des';
import { caracDeProfil, solderLesPertes } from './characteristics';
import { campOf } from './relations';
import type { SourceDuFait } from './journal';

/** La perte permanente de Caractéristique `op`, jamais sous 0 au profil (`caracDeProfil`). MSRC 55 l.31-40 */
export function perdreDeLaCaracteristique(
  c: Combatant, op: Omit<Extract<GameOp, { op: 'charDamage' }>, 'amount'> & { amount: number }, source: SourceDuFait | undefined, cat: Catalogue,
): Applique {
  const amount = Math.min(op.amount, Math.max(0, caracDeProfil(c, op.characteristic, cat)));
  if (amount <= 0) return [];
  c.characteristics[op.characteristic] -= amount;
  if (op.regain) c.caracteristiquesPerdues = [...(c.caracteristiquesPerdues ?? []), { characteristic: op.characteristic, reste: amount, regain: op.regain }];
  return [entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { ...op, amount }, valeur: 1 }, source)];
}

/** Chaque perte de `c` qui se regagne en rend `combien`, sans dépasser ce qu'il en reste. Mute `c`. LRCC 23 l.303 */
export function regagnerLesCaracteristiques(c: Combatant, combien: (regain: RegainDeCaracteristique, rang: number) => number): Applique {
  const sortie: Applique = [];
  const gains = (c.caracteristiquesPerdues ?? []).map((perte, rang) => ({ ...perte, gain: Math.min(perte.reste, Math.max(0, combien(perte.regain, rang))) }));
  for (const { characteristic, gain } of gains) {
    if (gain <= 0) continue;
    c.characteristics[characteristic] += gain;
    solderLesPertes(c, characteristic, gain);
    sortie.push(entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'charMod', characteristic, mod: gain }, valeur: 1 }));
  }
  return sortie;
}
