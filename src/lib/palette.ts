/** Emplacements de base d'une palette (ordre stable), lus par les palettes de matières, la palette d'une composition et
 *  les surfaces des modèles 3D ; leur libellé vit sur `slotSchema` (`src/data/schemas/grammaire/valeurs/apparence.ts`). */
export const SLOTS = ['peau', 'cheveux', 'yeux', 'vet1', 'vet2', 'cuir', 'metal', 'metal2', 'corps', 'accent', 'bois', 'corne', 'fourrure', 'plume', 'vegetal', 'planche', 'joint', 'gravats', 'barreau', 'traverse', 'vitre'] as const;
export type Slot = (typeof SLOTS)[number];
