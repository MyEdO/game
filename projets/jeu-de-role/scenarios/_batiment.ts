/** La Diligence sans son chapitre, pour les scénarios de recette : ses murs, ses meubles, son point d'entrée. */
import { paquetDuJeu, type Scene } from '../../../src/noyau';
import { diligenceCampaign } from '../campagnes';

export function batimentDeLaDiligence(): Scene {
  const scene = structuredClone(paquetDuJeu(diligenceCampaign).scenes[0]);
  return {
    ...scene, dialogues: [], triggers: [], encounters: [],
    entities: scene.entities.filter((e) => e.kind !== 'personnage').map((e) => ({ ...e, usable: undefined })),
  };
}
