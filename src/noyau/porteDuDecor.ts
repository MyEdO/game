/** LA PORTE OU LE CONTENANT qu'un sort déverrouille ou referme (op `porteDuDecor`), à son état dans les drapeaux de la scène
 *  (`defaireLesVerrous`, `setDoorOpen`, `basculerLaPorteBatie`). LDB 42 l.179 ; LDB 47 l.107, l.265 */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { EntreeDuJournal } from '../engine/journal';
import { distanceEntre } from '../engine/grid';
import { idDeLaStructure, isDoorEdgeStructure, structureFaceCells } from '../engine/structures';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { echelleDe } from '../geometry/grid';
import type { OpsCtx } from '../engine/ops/contexte';
import { DIFFICULTY_LADDER } from '../engine/tests';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { bus, EVT } from './bus';
import { removeEntities } from './combatPlacement';
import { touchActors } from './combatOrParty';
import { caseDuCorps } from './faitsDuLieu';
import type { Get, Set } from './flowTypes';
import { corpsDuMonde } from './marcheDuGroupe';
import { inBattleId } from './monde/combatants';
import { casesDuDecor, corpsDeLArete, decorVise, fermetureDe } from './monde/decorVise';
import { espaceDeLaScene } from './monde/espaceDeLaScene';
import { footprintN, footprintTiles, porteeDuContact } from './monde/footprint';
import { serrureDe } from './monde/moyensDOuverture';
import { portesBatiesAuContact } from './monde/roomPortals';
import { basculerLaPorteBatie, setDoorOpen } from './monde/gestesDePorte';
import { defaireLesVerrous, porteEnJeu, setStructureDown, structureIsDown, verrousMis, type Verrou } from './monde/scene';
import { cederALaForce } from './verrous';

/** `cible` brise ce que nomme `op` de plus proche à sa portée : une porte ou un mur s'abat (sans Structure déclarée, dès que l'op brise une porte), une porte du bâti s'ouvre, un décor disparaît. Vide sans
 *  rien à briser. LSS 55 l.45 ; EDO 80 l.11-17 ; EW 18 l.35 */
function briserAupres(get: Get, set: Set, { renverse = [], abat = [] }: Extract<GameOp, { op: 'porteDuDecor' }>, cible: Combatant): EntreeDuJournal[] {
  const { scene, battle, catalogue: cat } = get(), ici = caseDuCorps(get(), cible);
  if (!scene || !ici) return [];
  const tenues = footprintTiles(ici, footprintN(cible, cat)), z = ici.z ?? 0;
  const ecart = (cases: readonly { x: number; y: number }[]): number => Math.min(...cases.flatMap((a) => tenues.map((b) => distanceEntre(echelleDe(scene), a, b))));
  const brisePorte = renverse.some((id) => { const s = entreeDe('structures', id, cat); return !!s && isDoorEdgeStructure(s); });
  const proies = [
    ...(scene.walls ?? []).filter((w) => (w.z ?? 0) === z && !structureIsDown(scene, w) && (w.structure === undefined ? brisePorte && porteEnJeu(scene, w) : renverse.some((id) => id === w.structure))).map((w) => {
      const id = idDeLaStructure(w), corps = inBattleId(battle, id);
      return { d: ecart(structureFaceCells({ structureEdge: w })), nom: corpsDeLArete(scene, w, cat).label, briser: () => {
        if (corps) { corps.effondree = true; set(touchActors(get())); } else if (fermetureDe(scene, id, cat)) cederALaForce(get, set, id);
        else { set({ scene: setStructureDown(scene, w.x, w.y, w.side, z, true) }); bus.emit(EVT.SCENE_DIRTY); }
      } };
    }),
    ...(brisePorte ? portesBatiesAuContact(scene, ici, cat) : []).filter((p) => p.kind === 'door-closed').map(({ id }) => ({ d: 0, nom: t('decor.porte'), briser: () => cederALaForce(get, set, id) })),
    ...scene.entities.filter((e) => e.kind === 'prop' && (e.z ?? 0) === z && abat.some((id) => id === e.decor?.id)).map((e) => ({ d: ecart(casesDuDecor(scene, e, cat)), nom: decorVise(scene, e.id, cat)?.label ?? e.id, briser: () => removeEntities(get, set, [e.id]) })),
  ].filter(({ d }) => d <= porteeDuContact(scene)).sort((a, b) => a.d - b.d);
  const [proie] = proies;
  proie?.briser();
  return proie ? [{ sorte: 'narration', texte: t('op.fracas', { nom: dataLabel(proie.nom) }) }] : [];
}

/** Le crochet d'`applyOps` qui JOUE l'op `porteDuDecor` (`OpsCtx.onPorteDuDecor`) ; une porte du bâti dont un corps tient la course
 *  reste ouverte. */
export function crochetDeLaPorte(get: Get, set: Set): Required<Pick<OpsCtx, 'onPorteDuDecor'>> {
  return {
    onPorteDuDecor: (op, cible, nombre) => {
      if (op.geste === 'briser') return briserAupres(get, set, op, cible);
      const { scene, catalogue } = get();
      const visee = scene && fermetureDe(scene, cible.id, catalogue);
      if (!visee) return [];
      const jouer = (suite: typeof scene, texte: PlayerText, n?: number) => {
        set({ scene: suite });
        bus.emit(EVT.SCENE_DIRTY);
        return [{ sorte: 'narration' as const, texte, ...(n === undefined ? {} : { nombre: n }) }];
      };
      if (op.geste === 'fermer') {
        if (!visee.ouvert) return [];
        if ('arete' in visee) return jouer(setDoorOpen(scene, visee.arete.x, visee.arete.y, visee.arete.side, visee.arete.z ?? 0, false), t('op.porteRefermee'));
        return 'batie' in visee && espaceDeLaScene(scene, catalogue).courseLibre(visee.batie, corpsDuMonde(get(), scene, catalogue))
          ? jouer(basculerLaPorteBatie(scene, visee.batie), t('op.porteRefermee')) : [];
      }
      const durete = (v: Verrou): number => (v.genre === 'corde' ? -1 : DIFFICULTY_LADDER.indexOf(serrureDe(v, catalogue).difficulty));
      const rangs = (visee.ouvert ? [] : verrousMis(scene, visee.p))
        .filter(({ verrou: v }) => (!op.genres || op.genres.includes(v.genre)) && !(op.saufMagique && v.magique))
        .sort((a, b) => durete(b.verrou) - durete(a.verrou)).slice(0, nombre).map(({ rang }) => rang);
      return rangs.length ? jouer(defaireLesVerrous(scene, visee.p, rangs), t('op.porteDeverrouillee'), rangs.length) : [];
    },
  };
}
