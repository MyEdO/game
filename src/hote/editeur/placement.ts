import {
  entiteDeLaSelection,
  projetEdite,
  sceneEditee,
  sceneMetresPerTile,
  dansLaZoneJouable,
  entiteFootTiles,
  ficheEditee,
  footprintN,
  tientDebout,
  memoByRef,
  vueDeLaScene,
  blocDuCamp,
  campsALEntree,
} from '../../noyau/index';
import type { CampDeLaRencontre, Scene, SessionDEdition } from '../../noyau/index';
import { memoParIdentiteEtDeps } from '../../lib/memoParIdentite';
import type { CampEnVue } from '../campDuCombattant';
import { apparenceDuCombattant, cleDeLaCase } from '../figurinesEnVue';
import { nomALEcran } from './selection';

/** Un personnage de la rencontre à placer, tel que le combat le montre. */
export interface PionDuPlacement extends ReturnType<typeof apparenceDuCombattant> {
  id: string;
  nom: string;
  /** Son camp par les yeux du groupe, et celui qu'écrit la rencontre, absent d'un neutre. */
  camp: CampEnVue;
  sien?: CampDeLaRencontre;
  x: number;
  y: number;
  z: number;
  /** Le côté de son empreinte, en cases. */
  empreinte: number;
  choisi: boolean;
}

const figureDuPersonnage = memoParIdentiteEtDeps<Scene['entities'][number], Pick<PionDuPlacement, 'portee' | 'forme' | 'empreinte'> | undefined>(memoByRef);

/** Les membres de la rencontre `combat` de la session `s`, chacun à l'apparence de sa fiche (`ficheEditee`,
 *  `apparenceDuCombattant`) et à son camp. MyEdO/game#7507 */
export function pionsDuPlacement(s: SessionDEdition, combat: string | null): PionDuPlacement[] {
  const scene = sceneEditee(s);
  const { narratif } = projetEdite(s);
  const rencontre = scene.encounters.find((enc) => enc.id === combat);
  const camps = campsALEntree(rencontre?.camps ?? []);
  return (rencontre?.members ?? []).flatMap((m) => {
    const sien = m.camp ?? 'ennemis', bloc = blocDuCamp({ camps }, sien);
    const ent = scene.entities.find((e) => e.id === m.entityId.id);
    const figure = ent && figureDuPersonnage(ent, [narratif, s.catalogue], () => {
      const fiche = ficheEditee(ent, narratif, s.catalogue);
      return fiche && { ...apparenceDuCombattant(fiche, s.catalogue), empreinte: footprintN(fiche, s.catalogue) };
    });
    return figure ? [{
      ...figure, id: ent.id, nom: nomALEcran(s, ent), camp: bloc === 'groupe' || bloc === 'neutre' ? bloc : 'ennemis', ...(sien === 'neutre' ? {} : { sien }),
      x: ent.pos.x, y: ent.pos.y, z: ent.z ?? 0, choisi: s.sel?.type === 'entity' && s.sel.id === ent.id,
    }] : [];
  });
}

/** Le personnage que glisse la session de placement `s` tient-il à la case `p` : toute son empreinte dans la zone
 *  jouable, debout (`tientDebout`), hors des autres personnages ? */
export function tientALaCase(s: SessionDEdition, p: { x: number; y: number }): boolean {
  const scene = vueDeLaScene(s);
  const ent = entiteDeLaSelection(scene, s.sel);
  if (!ent) return true;
  const cases = (e: Scene['entities'][number]) => entiteFootTiles(e, sceneMetresPerTile(scene), s.catalogue);
  const tenues = new Set(scene.entities.filter((e) => e.id !== ent.id && e.kind === 'personnage' && (e.z ?? 0) === s.z).flatMap(cases).map((c) => cleDeLaCase(c.x, c.y, s.z)));
  const tient = tientDebout(scene, { ...p, z: s.z }, tenues, s.catalogue);
  return cases({ ...ent, pos: p }).every((c) => dansLaZoneJouable(scene, c.x, c.y) && tient(c.x, c.y));
}
