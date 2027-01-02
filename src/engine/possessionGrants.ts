/**
 * Grants de POSSESSION portés par des dotations (Classe/Carrière) — #617/#618 SOCLE POSSESSIONS.
 * `inventaireDesDotations` (engine/items/armesDuPorteur.ts) ignore les dotations de possession (`{id, type}`) d'un `TrappingRef`
 * (pas des objets de sac) : ce module les MATÉRIALISE en `PossessionInput[]`, même shape que l'Effet
 * `givePossession` (noyau/effets/) — bête, véhicule ou engin de siège `avec-son-proprietaire`, `count` respecté.
 */
import type { Somme, TrappingRef } from '../data';
import type { Possession, PossessionInput } from './possession';
import { jaugesNeuves } from './jauges';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { DiceSpec } from './dice';
import type { MentionDuPorteur } from './types';
import { enPieces, type Money } from './money';
import { nomAuDeDeLaDotation } from '../data/schemas/catalogue/libelles';

/** Le nombre d'unités qu'une ref de dotation donne : `count.fixed`, `count.roll` par `jet` (le total des dés, que
 *  l'appelant roule ou a gardé, #663), sinon 1. */
export function compteDeLaDotation(ref: TrappingRef, jet: (de: DiceSpec) => number): number {
  return 'count' in ref && ref.count ? ('fixed' in ref.count ? ref.count.fixed : jet(ref.count.roll)) : 1;
}

/** La somme `s`, son nombre de pièces rendu par `jet` (`compteDeLaDotation`). LDB 57 */
export function sommeTiree(s: Somme, jet: (de: DiceSpec) => number): Money {
  return enPieces(s.monnaie, compteDeLaDotation(s, jet));
}

/** La possession neuve du modèle `modele` du catalogue, née à l'heure `now` : une bête, un engin de siège, un véhicule, ou le
 *  navire qu'est un véhicule à coque (`ship`), ses jauges neuves (`jaugesNeuves`). SEULE naissance d'une possession de
 *  catalogue. PUR. MDG 74 l.11-13 ; AA 10 l.230-234 */
export function possessionNeuve(modele: { id: string; type: 'creature' | 'vehicle' | 'engin' }, commun: Pick<Possession, 'ownerId' | 'location' | 'items' | 'label' | 'bien'>, now: number, cat: Catalogue): PossessionInput {
  switch (modele.type) {
    case 'creature': return { nature: 'bete', ref: { id: modele.id }, ...commun };
    case 'engin': return { nature: 'engin', trappingId: modele.id, ...commun };
    case 'vehicle': return entreeDe('vehicles', modele.id, cat)?.ship
      ? { nature: 'navire', vehicleId: modele.id, jauges: jaugesNeuves('navire', now, cat), ...commun }
      : { nature: 'vehicule', vehicleId: modele.id, ...commun };
  }
}

/** PUR — n'écrit rien, l'appelant (noyau/possessionsFlow.ts) matérialise via `ajouterLaPossession`. Ne lit que
 *  les dotations de possession `{id, type}`. `count.fixed` spawn N
 *  possessions ; `count.roll` (dé, ex. « Bateaux de patrouille » 1d10) en tire N au total que rend `jet` pour sa dotation
 *  (#663) ; sans `count`, 1 possession. */
export function possessionGrantsFromRefs(refs: TrappingRef[], ownerId: string, jet: (de: DiceSpec, dotee: PossessionInput) => number, now: number, cat: Catalogue): PossessionInput[] {
  const grants: PossessionInput[] = [];
  for (const ref of refs) {
    if (!('type' in ref)) continue;
    // Objet NEUF à CHAQUE itération (jamais la même réf poussée N fois) — `ajouterLaPossession` ne fait
    // qu'un spread SUPERFICIEL (`{...p, uid}`, possessionsFlow.ts) : un `items`/`location` partagé
    // entre N possessions dupliquées les ferait muter ensemble (embarquer sur l'une affecterait
    // les autres).
    const neuve = () => possessionNeuve({ id: ref.id, type: ref.type }, { ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ...(ref.label ? { label: ref.label } : {}) }, now, cat);
    const n = compteDeLaDotation(ref, (de) => jet(de, neuve()));
    for (let i = 0; i < n; i++) grants.push(neuve());
  }
  return grants;
}

/** Les dotations de possession de `refs` en mentions, pour un PNJ : l'équipement de sa Carrière se répertorie, sans entrer au
 *  registre des possessions du groupe. `jet` : `compteDeLaDotation`. EDO 79 l.15 ; MyEdO/game#3004 */
export function mentionsDesPossessions(refs: readonly TrappingRef[], jet: (de: DiceSpec, ref: TrappingRef) => number, cat: Catalogue): MentionDuPorteur[] {
  return refs.flatMap((ref) => ('type' in ref ? [{
    nature: ref.type === 'creature' ? 'bete' as const : 'vehicule' as const,
    label: nomAuDeDeLaDotation(ref, cat),
    nombre: compteDeLaDotation(ref, (de) => jet(de, ref)),
  }] : []));
}
