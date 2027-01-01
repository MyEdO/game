/** Les gestes sur une porte : l'ouvrir, la révéler, la tenter, défaire ses verrous. */
import { aretesA } from './wallIndex';
import type { PorteDuBati } from './bati/portesDuBati';
import {
  defaireLesVerrous,
  doorIsOpen,
  doorKey,
  porteAuteur,
  porteEnJeu,
  type Scene,
  secretAuteur,
  secretKey,
  secretTenteKey,
  verrousDe,
  verrousDeLArete,
  type WallSeg,
  type WallSide,
} from './scene';

/** La découverte de cette porte secrète a-t-elle été TENTÉE ? Flag runtime (`secretTenteKey`) ; absent =
 *  jamais tentée (false). */
export function porteTentee(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return scene.flags?.[secretTenteKey(seg.x, seg.y, seg.side, seg.z ?? 0)] === true;
}

/** Porte AUTHORÉE non secrète — lecture STATIQUE, sans état runtime (ancrages d'authoring dérivés du
 *  plan : une porte secrète n'y est jamais une entrée). */
export function porteNonSecrete(seg: WallSeg): boolean {
  return porteAuteur(seg) && !secretAuteur(seg);
}

/** Le segment de PORTE EN JEU sur l'arête (x,y,side,z), ou undefined (`porteEnJeu` : une porte secrète
 *  masquée n'en est pas une). */
export function doorAt(scene: Pick<Scene, 'walls' | 'flags'>, x: number, y: number, side: WallSide, z = 0): WallSeg | undefined {
  return aretesA(scene, x, y, side, z).find((w) => porteEnJeu(scene, w));
}

/** `scene` où le flag `cle` de la porte secrète de l'arête vaut `valeur` ; la même si l'arête n'en porte pas. PUR. */
const poserLeFlagDuSecret = <S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, cle: string, valeur: boolean): S =>
  aretesA(scene, x, y, side, z).some((w) => !!secretAuteur(w)) ? { ...scene, flags: { ...scene.flags, [cle]: valeur } } : scene;

/** La porte secrète de l'arête, RÉVÉLÉE ou MASQUÉE (`secretKey`). PUR. */
export function setDoorRevealed<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, revealed: boolean): S {
  return poserLeFlagDuSecret(scene, x, y, side, z, secretKey(x, y, side, z), revealed);
}

/** La porte secrète de l'arête, marquée TENTÉE ou non (`secretTenteKey`). PUR. */
export function setDoorTentee<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, tentee: boolean): S {
  return poserLeFlagDuSecret(scene, x, y, side, z, secretTenteKey(x, y, side, z), tentee);
}

/** Pose l'état OUVERT/FERMÉ d'une porte (flag runtime) — renvoie une NOUVELLE Scène (réf changée →
 *  recompute de la vue + re-rendu). No-op (même réf) si pas de porte à cette arête. Ouverte, ses verrous sont défaits. PUR. */
export function setDoorOpen<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, open: boolean): S {
  const seg = doorAt(scene, x, y, side, z);
  if (!seg) return scene;
  const posee = { ...scene, flags: { ...scene.flags, [doorKey(x, y, side, z)]: open } };
  return open ? defaireLesVerrous(posee, verrousDeLArete(seg)) : posee;
}

/** Bascule une porte (ouverte ↔ fermée). PUR (nouvelle Scène). */
export function toggleDoorIn<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z = 0): S {
  const seg = doorAt(scene, x, y, side, z);
  if (!seg) return scene;
  return setDoorOpen(scene, x, y, side, z, !doorIsOpen(scene, seg));
}

/** Clé de flag d'état d'une porte bâtie (`PorteDuBati.id`) : ce que `doorKey` est à une porte d'arête. */
const porteBatieKey = (id: string): string => `__door_${id}`;

/** La porte bâtie est-elle ouverte ? Flag runtime prioritaire, sinon son état de départ. */
export const porteBatieOuverte = (scene: Pick<Scene, 'flags'>, porte: Pick<PorteDuBati, 'id' | 'ouverteAuDepart'>): boolean =>
  scene.flags?.[porteBatieKey(porte.id)] ?? !!porte.ouverteAuDepart;

/** Bascule une porte bâtie (ouverte ↔ fermée), comme `toggleDoorIn`. PUR (nouvelle Scène). */
export function basculerLaPorteBatie<S extends Pick<Scene, 'flags'>>(scene: S, porte: Pick<PorteDuBati, 'id' | 'ouverteAuDepart' | 'verrous'>): S {
  const ouvre = !porteBatieOuverte(scene, porte);
  const posee = { ...scene, flags: { ...scene.flags, [porteBatieKey(porte.id)]: ouvre } };
  return ouvre ? defaireLesVerrous(posee, verrousDe(porte)) : posee;
}

/** `scene`, ses `portes` bâties ouvertes. PUR (nouvelle Scène). */
export const ouvrirLesPortesBaties = <S extends Pick<Scene, 'flags'>>(scene: S, portes: readonly Pick<PorteDuBati, 'id'>[]): S =>
  ({ ...scene, flags: { ...scene.flags, ...Object.fromEntries(portes.map((p) => [porteBatieKey(p.id), true])) } });
