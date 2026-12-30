/**
 * STATIONS — index PUR des « postes » d'une scène pour la vue du dessus : pièces d'artillerie d'équipage (postes
 * navals / emplacements de siège) et scènes de bataille imbriquées. Une Station est un point d'ancrage + une
 * identité (label/icône/faction/équipage) ; AUCUN effet de règle — la vérité mécanique reste la coque et ses
 * `postes` (cf. `monde/shipPostes.ts`). PUR.
 */
import { adverseAuGroupe, campOf, type Camp, type Equipe } from '../engine/relations';
import type { IconId } from '../data/schemas/icons';
import { isPosteManned } from './monde/shipPostes';
import { battleSceneById } from './chocDeBataille';
import type { Combatant, ShipPoste, FireArc } from '../engine/types';
import { rectJouable, type Scene } from './monde/scene';

export type StationKind = 'poste' | 'battleScene';

/** Référence STABLE d'une Station vers son entité-source. */
export type StationRef =
  | { kind: 'poste'; hullId: string; posteUid: string }
  | { kind: 'battleScene'; sceneId: string };

export interface Station {
  id: string;
  kind: StationKind;
  pos: { x: number; y: number; z?: number };
  label: string;
  /** id `ICON_DEFS` (registre `src/data/schemas/icons`) — pièce d'artillerie servie = `action/servir-l-engin`. */
  icon: IconId;
  /** Le côté de la coque, vu du groupe : le sien, un adverse, ou neutre. */
  faction: Equipe | 'neutre';
  assignedIds: string[];
  manned: boolean;
  side?: FireArc;
  ref: StationRef;
}

const factionDe = (camp: Camp): Station['faction'] => (camp === 'neutre' ? camp : adverseAuGroupe(camp) ? 'ennemi' : 'allie');

/**
 * Indexe en Stations chaque poste des Combattants-coque (coque navale OU emplacement de siège — indifférent).
 * `anchorOf` résout la position spatiale de la pièce ; par défaut = la position de la coque (trivial pour un
 * emplacement au sol ; le consommateur naval injectera `posteAnchor` avec le cap). Un poste dont l'ancre est
 * indéfinie est ignoré. Le label et l'état d'équipage réutilisent les sources uniques existantes
 * (`poste.item.name`, `isPosteManned`). PUR.
 */
export function postesToStations(
  combatants: Combatant[],
  anchorOf: (hull: Combatant, poste: ShipPoste) => { x: number; y: number; z?: number } | undefined = (hull) => hull.pos,
): Station[] {
  const out: Station[] = [];
  for (const hull of combatants) {
    if (!hull.postes?.length) continue;
    for (const poste of hull.postes) {
      const pos = anchorOf(hull, poste);
      if (!pos) continue;
      out.push({
        id: `poste:${hull.id}:${poste.item.uid}`,
        kind: 'poste',
        pos,
        label: poste.item.label,
        icon: 'action/servir-l-engin',
        faction: factionDe(campOf(hull)),
        assignedIds: poste.crewIds ?? [],
        manned: isPosteManned(poste, combatants),
        side: poste.side,
        ref: { kind: 'poste', hullId: hull.id, posteUid: poste.item.uid },
      });
    }
  }
  return out;
}

/**
 * Indexe en Stations les Scènes cinématiques de la SITUATION d'un Round de Puissance de Bataille (S2) :
 * chaque `sceneId` présent devient une Station spatiale posée sur le plan du champ de bataille. La position
 * vient de l'ancre AUTHORÉE (`scene.stations`) ; à défaut, un repli DÉTERMINISTE l'étale (la démo reste
 * jouable sans authoring d'ancres). L'AFFECTATION explicite (`assignment[sceneId]` = ids des PJ postés,
 * Scène MULTI-PJ ADE II 29) alimente `assignedIds`/`manned` — une Scène postée s'affiche « servie ». Une Scène inconnue du catalogue
 * (`battleSceneById` undefined) est ignorée. Faction : `ennemi` pour une Scène MENACE (`threat`, elle
 * s'impose au camp allié), `neutre` sinon (l'action se joue au contact, pas un camp fixe). PUR.
 */
export function battleScenesToStations(
  situation: string[],
  assignment: Record<string, string[]>,
  scene: Scene | null | undefined,
): Station[] {
  const anchors = new Map((scene?.stations ?? []).map((a) => [a.sceneId, a.pos] as const));
  const zone = scene ? rectJouable(scene) : { x: 0, y: 0, w: 20, h: 12 };
  const out: Station[] = [];
  situation.forEach((sceneId, i) => {
    const def = battleSceneById(sceneId);
    if (!def) return;
    // Ancre authorée prioritaire ; sinon étalement déterministe en grille sur le tiers droit du champ
    // (côté ennemi) pour que la démo sans ancres reste lisible, borné au rectangle jouable (`rectJouable`).
    const anchor = anchors.get(sceneId);
    const pos = anchor ?? {
      x: zone.x + Math.min(zone.w - 1, Math.round(zone.w * 0.5) + (i % 3) * 2),
      y: zone.y + Math.min(zone.h - 1, 2 + Math.floor(i / 3) * 3),
    };
    const heroIds = assignment[sceneId] ?? [];
    out.push({
      id: `battleScene:${sceneId}`,
      kind: 'battleScene',
      pos,
      label: def.label,
      icon: 'action/attaquer',
      faction: def.sceneKind === 'threat' ? 'ennemi' : 'neutre',
      assignedIds: heroIds,
      manned: heroIds.length > 0,
      ref: { kind: 'battleScene', sceneId },
    });
  });
  return out;
}
