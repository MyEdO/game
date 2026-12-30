/** La pose de PNJ dans la rencontre d'une session d'édition de l'Atelier des PNJ, partagée par la bande tirée au hasard
 *  et la conversion de la version 2 (`conversion-v2.ts`). La place de chaque exemplaire est celle que l'éditeur donne à
 *  une copie (geste `dupliquer`) : toute son empreinte debout, hors des autres, joignable à pied de son modèle. Le modèle
 *  se colle donc à une case d'ancrage, d'où l'on rejoint l'autre camp, et se retire une fois ses copies posées.
 *  MyEdO/game#6553 */
import { chebyshev, editer, premiereCaseEnAnneaux, sceneEnJeu, startOf, tientDebout } from '../../src/noyau';
import { auNomFixe, sceneEditee, type SceneEntity, type SessionDEdition } from './atelier';
import type { CampDeLAtelier } from './mesPnj';

/** Un PNJ à poser, et combien de fois. */
export interface APoser { entite: SceneEntity; fois: number }
type Case = { x: number; y: number };
/** Où poser : la case d'ancrage, sur la couche éditée de la session et dans la rencontre `combat`, des PNJ du camp
 *  `camp`. */
export type Ancrage = (s: SessionDEdition, combat: string | null, camp: CampDeLAtelier) => Case | undefined;

/** Les cases dont `s` montre les personnages de l'autre camp que `camp` dans la rencontre `combat`, chacune à son étage. */
function autreCamp(s: SessionDEdition, combat: string | null, camp: CampDeLAtelier): (Case & { z?: number })[] {
  const scene = sceneEditee(s);
  const autres = (scene.encounters.find((r) => r.id === combat)?.members ?? []).filter((m) => (m.camp ?? 'ennemis') !== camp);
  return scene.entities.filter((e) => autres.some((m) => m.entityId.id === e.id)).map((e) => ({ ...e.pos, ...(e.z ? { z: e.z } : {}) }));
}

/** L'autre camp (`autreCamp`), ou, sans lui, le départ des héros. */
function enFace(s: SessionDEdition, combat: string | null, camp: CampDeLAtelier): (Case & { z?: number })[] {
  const cases = autreCamp(s, combat, camp);
  const depart = startOf(sceneEditee(s));
  return cases.length ? cases : depart ? [depart] : [];
}

/** L'écart visé entre une bande et l'autre camp, en cases : valeur d'adaptation de l'atelier. */
const ECART = 8;

/** Les alliés au plus près du départ des héros, à `ECART` cases au moins de tout l'autre camp ; sinon, comme les adversaires, à
 *  `ECART` cases de tout l'autre camp (`enFace`) et au plus près de l'un des siens, puis plus près de case en case, puis plus loin.
 *  Les alliés se cherchent à la gauche de l'écran et les adversaires à sa droite, chacun du côté où la page montre son camp. */
export const faceALAutreCamp: Ancrage = (s, combat, camp) => {
  const vue = sceneEnJeu(sceneEditee(s), s.catalogue);
  const portee = Math.max(vue.dimensions.w, vue.dimensions.h);
  const depart = startOf(sceneEditee(s));
  if (camp === 'groupe' && depart && (depart.z ?? 0) === s.z) {
    const tient = tientDebout(vue, depart, new Set(), s.catalogue);
    const autres = autreCamp(s, combat, camp);
    const auDepart = premiereCaseEnAnneaux(depart, 0, portee, (x, y) => tient(x, y, s.z) && autres.every((p) => chebyshev({ x, y }, p) >= ECART));
    if (auDepart) return auDepart;
  }
  const face = enFace(s, combat, camp).map((p) => ({ p, tient: tientDebout(vue, p, new Set(), s.catalogue) }));
  const ecarts = [...Array.from({ length: ECART }, (_, i) => ECART - i), ...Array.from({ length: Math.max(0, portee - ECART) }, (_, i) => ECART + 1 + i)];
  for (const ecart of ecarts) for (const { p, tient } of face) {
    const deSonCote = (x: number, y: number): Case => (camp === 'groupe' ? { x, y: 2 * p.y - y } : { x: 2 * p.x - x, y });
    const trouvee = premiereCaseEnAnneaux(p, ecart, ecart, (x, y) => {
      const c = deSonCote(x, y);
      return tient(c.x, c.y, s.z) && face.every((f) => chebyshev(c, f.p) >= ecart);
    });
    if (trouvee) return deSonCote(trouvee.x, trouvee.y);
  }
  return undefined;
};

/** Au plus près du coin nord-ouest de la carte. */
export const auCoinNordOuest: Ancrage = (s, combat, camp) => {
  const vue = sceneEnJeu(sceneEditee(s), s.catalogue);
  const [face] = enFace(s, combat, camp);
  const tient = face && tientDebout(vue, face, new Set(), s.catalogue);
  return tient && premiereCaseEnAnneaux({ x: 0, y: 0 }, 0, Math.max(vue.dimensions.w, vue.dimensions.h), (x, y) => tient(x, y, s.z));
};

/** Les couches où poser le camp `camp` dans `s`, ponts des navires compris : d'abord les plus proches de l'étage de
 *  l'autre camp (`enFace`). */
function etagesDuCamp(s: SessionDEdition, combat: string | null, camp: CampDeLAtelier): number[] {
  const depuis = enFace(s, combat, camp)[0]?.z ?? 0;
  return sceneEnJeu(sceneEditee(s), s.catalogue).layers.map((l) => l.z).sort((a, b) => Math.abs(a - depuis) - Math.abs(b - depuis));
}

/** La session `s` où chacun des PNJ `aPoser` est posé autant de fois qu'il le dit, au camp `camp` de la rencontre
 *  `combat`, née de la pose si elle est `null`, une couche pleine laissant la suite à la
 *  prochaine (`etagesDuCamp`) ; les ids posés, la rencontre, et le refus de chaque pose manquée. Un PNJ dont aucun
 *  exemplaire ne tient laisse la session telle quelle. */
export function poser(s: SessionDEdition, aPoser: readonly APoser[], { combat, camp, ancrage }: { combat: string | null; camp: CampDeLAtelier; ancrage: Ancrage }): { session: SessionDEdition; combat: string | null; ids: string[]; refus: string[] } {
  let session = s;
  let rencontre = combat;
  const ids: string[] = [];
  const refus: string[] = [];
  for (const { entite, fois } of aPoser) {
    const poses: string[] = [];
    for (const z of etagesDuCamp(session, rencontre, camp)) {
      if (poses.length === fois) break;
      const aLaCouche = editer(session, { geste: 'couche', z });
      const posee = poserUnPnj(aLaCouche, { entite, fois: fois - poses.length }, rencontre, camp, ancrage(aLaCouche, rencontre, camp));
      if (posee.ids.length) ({ session, combat: rencontre } = posee);
      poses.push(...posee.ids);
    }
    ids.push(...poses);
    if (poses.length < fois) refus.push(`${auNomFixe(entite).label ?? entite.id} : posé ${poses.length} fois sur ${fois}, faute de place`);
  }
  return { session, combat: rencontre, ids, refus };
}

/** `poser` d'un seul PNJ, son modèle collé à la case `ancre`. */
function poserUnPnj(s: SessionDEdition, { entite, fois }: APoser, combat: string | null, camp: CampDeLAtelier, ancre: Case | undefined): { session: SessionDEdition; combat: string | null; ids: string[] } {
  const manquee = { session: s, combat, ids: [] };
  if (!ancre) return manquee;
  const pointee = (['appui', 'relache'] as const).reduce((x, geste) => editer(x, { geste, point: { case: ancre, f: ancre } }), s);
  const collee = editer(pointee, { geste: 'coller', entite });
  if (collee === pointee || collee.sel?.type !== 'entity') return manquee;
  const modele = { sorte: 'entite', id: collee.sel.id } as const;
  let session = editer(collee, { geste: 'membre', patch: { rencontre: combat, enrole: true } });
  const enrolee = sceneEditee(session).encounters.find((r) => r.members?.some((m) => m.entityId.id === modele.id))!.id;
  if (camp === 'groupe') session = editer(session, { geste: 'membre', patch: { rencontre: enrolee, camp } });
  const ids: string[] = [];
  while (ids.length < fois) {
    const copiee = editer(session, { geste: 'dupliquer' });
    if (copiee === session || copiee.sel?.type !== 'entity') break;
    ids.push(copiee.sel.id);
    session = editer(copiee, { geste: 'selectionner', porteur: modele });
  }
  return ids.length ? { session: editer(session, { geste: 'supprimer' }), combat: enrolee, ids } : manquee;
}
