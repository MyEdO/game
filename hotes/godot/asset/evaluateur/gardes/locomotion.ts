import type { Mesh, Object3D, SkinnedMesh } from 'three';
import type { ManifesteDeBase } from '../../manifesteDeBase.ts';
import type { Echantillon } from '../echantillonnage.ts';
import type { Ecart } from '../ecart.ts';
import { mesurerAncrage } from './ancrage.ts';
import { mesurerAppuis, poserPieds, surfacesDesPieds, type PoseDuPied } from './appuis.ts';
import { mesurerNage } from './nage.ts';
import { mesurerSuspension, type PoseSuspendue } from './suspension.ts';
import { mesurerReptation, sectionsVentrales, verifierContinuite } from './reptation.ts';

/** Selon la déclaration, suivre des branches, l’extrémité d’une nageoire ou des sections de peau disjointes. */
export function suivreLesAppuis(manifeste: ManifesteDeBase | null, corps: readonly SkinnedMesh[],
  zone: (m: Mesh) => string | undefined, scene: Object3D, racine: string, echelle: number, ecarts: Ecart[]) {
  const appuis = manifeste?.appuis;
  const suspension = manifeste && appuis?.chaineDeSuspension ? manifeste.chaines[appuis.chaineDeSuspension] : undefined;
  if (suspension) verifierContinuite(suspension, scene, ecarts);
  const colonne = appuis?.chaineDeReptation ?? appuis?.chaineFixe;
  const nage = manifeste && appuis?.chaineDeNage ? manifeste.chaines[appuis.chaineDeNage] : undefined;
  // Un nageur sans nageoires doit montrer le battement des flancs eux-mêmes, même si d’autres
  // surfaces suivent l’os terminal.
  const propulseurs = nage && !manifeste?.zones.includes('Nageoires') ? corps.filter(m => zone(m) === 'Flancs') : corps;
  const zoneDeContact = appuis?.chaineFixe && manifeste?.zones.includes('Ancrage') ? 'Ancrage' : 'Abdomen';
  const surfaces = manifeste && colonne
    ? surfacesDesPieds(corps.filter(m => zone(m) === zoneDeContact),
      sectionsVentrales(manifeste.chaines[colonne], scene, ecarts, !!appuis?.chaineFixe), 'os')
    : suspension ? surfacesDesPieds(corps, suspension.slice(-1), 'os')
    : surfacesDesPieds(propulseurs, nage ? nage.slice(-1) : appuis?.pieds ?? []);
  const poses: PoseDuPied[] = [];
  const suspendues: PoseSuspendue[] = [];
  return {
    echantillon(e: Echantillon) {
      if (!manifeste || e.clip !== manifeste.clips.marche) return;
      const instant = poserPieds(e, surfaces, racine);
      if (suspension) {
        const repere = e.os.get(racine);
        if (!repere) throw new Error('Repère de suspension absent');
        suspendues.push({ ...instant[0], versLaRacine: repere.clone().invert() });
      } else poses.push(...instant);
    },
    mesurer(garde = Infinity) {
      if (appuis?.chaineDeSuspension) return mesurerSuspension(suspendues, appuis.vitesseAuSol, garde);
      if (appuis?.chaineFixe) return mesurerAncrage(poses);
      if (appuis?.chaineDeReptation) return mesurerReptation(poses, appuis.vitesseAuSol);
      if (appuis?.chaineDeNage) return mesurerNage(poses, appuis.vitesseAuSol);
      return mesurerAppuis(poses, manifeste ? { [manifeste.clips.marche]: manifeste.appuis.vitesseAuSol * echelle } : {});
    },
  };
}
