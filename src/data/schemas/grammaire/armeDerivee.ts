/** Le profil d'arme propre à un objet qui n'en est pas une (`TrappingData.derivedWeapon`). LDB 73 ; CRB 100 l.64 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from './meta';
import { weaponSchema } from './reference';
import { triggeredEffectSchema } from './mecanique/declarationsRecursives';

export const armeDeriveeSchema = nommerChamps(z.strictObject({ ...weaponSchema.shape, onHitEffects: z.array(triggeredEffectSchema).optional() }), {
  ...metaDesChamps(weaponSchema, { exigees: true }),
  onHitEffects: { label: 'Effets à la touche', hint: 'Effets déclenchés au moment où l’arme touche sa cible' },
});
