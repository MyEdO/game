/**
 * LA CIBLE DÉSIGNÉE d'un bénéfice gagné entre deux aventures : une personne d'une scène du projet, un lieu de sa carte ou
 * une faction. La même forme s'écrit dans la donnée (Effet `confierUneActivite`) et vit dans l'état (`JetonDInversion`,
 * `ActiveEffect.cible`). LDB 23 l.218, l.238 ; CRB 048 l.129, l.212
 */
import { z } from 'zod';
import '../../../lib/zodEnFrancais';
import { SCENES_DU_PROJET } from '../defs-scenes/communs';
import { controlerSousPortee } from './collection-cle';
import { tenantDeFactionSchema } from './faction';
import { nommerChamps, nommerNoeud } from './meta';
import { ref } from './ref';
import { LIEUX_DU_PROJET } from './route';
import { enumNomme } from './valeurs/enums';

/** Ce que peut être la cible qu'une Activité fait désigner (`ActivityDef.designe`). */
export const natureDeCibleSchema = enumNomme({ personne: 'Une personne', lieu: 'Un lieu', faction: 'Une faction' });
export type NatureDeCible = z.output<typeof natureDeCibleSchema>;

/** Un personnage d'une scène du projet, jugé contre les entités de la scène désignée. */
const personneDUneSceneSchema = controlerSousPortee(nommerChamps(z.strictObject({
  scene: ref(SCENES_DU_PROJET),
  entite: ref(z.string().min(1)),
}), { scene: { label: 'scène', texte: { regime: 'technique' } }, entite: { label: 'personnage', texte: { regime: 'technique' } } }), SCENES_DU_PROJET, (valeur, entree) => {
  const v: { scene?: { id?: string }; entite?: { id?: string } } = valeur;
  if (v.scene?.id === undefined || v.entite?.id === undefined) return [];
  const scene = entree(v.scene.id) as { entities?: readonly { id: string; kind: string }[] } | undefined;
  if (scene === undefined || (scene.entities ?? []).some((e) => e.id === v.entite!.id && e.kind === 'personnage')) return [];
  return [{ path: ['entite', 'id'], message: `« ${v.entite.id} » n’est aucun personnage de la scène « ${v.scene.id} ».` }];
});

/** `CibleDesignee` : une personne, un lieu ou une faction. */
export const cibleDesigneeSchema = z.union([
  nommerNoeud(nommerChamps(z.strictObject({ personne: personneDUneSceneSchema }), { personne: { label: 'personne' } }), { label: 'Personne' }),
  nommerNoeud(nommerChamps(z.strictObject({ lieu: ref(LIEUX_DU_PROJET) }), { lieu: { label: 'lieu', texte: { regime: 'technique' } } }), { label: 'Lieu' }),
  nommerNoeud(tenantDeFactionSchema, { label: 'Faction' }),
]);
export type CibleDesignee = z.output<typeof cibleDesigneeSchema>;

/** Une cible et le nom que le groupe lui connaît quand il la désigne : ce que porte le bénéfice gagné contre elle. */
export const cibleNommeeSchema = nommerChamps(z.strictObject({ designee: cibleDesigneeSchema, nom: z.string().min(1) }),
  { designee: { label: 'cible' }, nom: { label: 'nom', texte: { regime: 'designation' } } });
export type CibleNommee = z.output<typeof cibleNommeeSchema>;

/** Les champs d'une op ou d'un Effet qui porte sur une cible désignée : `aDesigner` en donnée, que la
 *  composition ou l'offre remplace par la `target` choisie (`avecLaCible`, `noyau/cibleDesignee.ts`). */
export const champsDeCible = { aDesigner: z.literal(true).optional(), target: cibleNommeeSchema.optional() };
export const META_DE_CIBLE = { aDesigner: { label: 'cible à désigner' }, target: { label: 'cible désignée' } };
export const cibleUnique = (v: { aDesigner?: true; target?: unknown }): boolean => !(v.aDesigner && v.target);
export const CIBLE_UNIQUE = { path: ['target'], message: 'La cible est à désigner ou désignée, pas les deux.' };

/** `v` porte-t-il, à toute profondeur, une cible à désigner (`aDesigner`) ? */
export const porteUneCibleADesigner = (v: unknown): boolean =>
  typeof v === 'object' && v !== null && (Reflect.get(v, 'aDesigner') === true || Object.values(v).some(porteUneCibleADesigner));
