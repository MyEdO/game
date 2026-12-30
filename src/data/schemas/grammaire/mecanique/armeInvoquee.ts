import { z } from 'zod';
import { estObjet } from '../../../../lib/objet.mjs';
import type { ControleSousPortee } from '../collection-cle';
import { ref, refs } from '../ref';
import { formulaSchema } from '../valeurs/formules';
import { objetDonneSchema } from '../valeurs/objets';
import { nomDOpGrantWeapon } from './valeursDOp';

/** Champs communs aux deux registres de l'arme invoquée (op `grantWeapon`), neufs à chaque registre, sauf son nom d'op. */
export const champsDeLArmeInvoquee = () => ({
  ...nomDOpGrantWeapon,
  damage: formulaSchema,
  damagePlus: z.number().optional(),
  plusBF: z.boolean().optional(),
  qualities: refs('quality').optional(),
  hands: z.union([z.literal(1), z.literal(2)]).optional(),
  teinte: ref('material', undefined, 'objet').optional(),
  objet: objetDonneSchema.optional(),
});
export const metaDeLArmeInvoquee = { op: { label: "opération"  }, damage: { label: "dégâts" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, damagePlus: { label: "dégâts supplémentaires" }, plusBF: { label: "ajouter le Bonus de Force" }, qualities: { label: "qualités" , texte: { regime: "technique"} }, subType: { label: "sous-type" , texte: { regime: "technique"} }, hands: { label: "mains" }, onHitEffects: { label: "à la touche" }, teinte: { label: "teinte" }, objet: { label: "forme" , texte: { regime: "technique"} } } as const;

/** La forme fixe de campagne d'une arme invoquée doit déclarer une forme, et exclut le choix de la forme. */
export const controleDeLaFormeInvoquee: ControleSousPortee = (valeur, entree) => {
  if (!estObjet(valeur.objet) || typeof valeur.objet.id !== 'string') return [];
  const modele = entree(valeur.objet.id);
  if (!estObjet(modele)) return [];
  if (valeur.chooseForm === true) return [{ path: ['objet', 'id'], message: 'Une forme fixe de campagne est incompatible avec le choix de la forme.' }];
  return estObjet(modele.shape) ? [] : [{ path: ['objet', 'id'], message: 'L’objet de campagne choisi doit déclarer une forme.' }];
};
