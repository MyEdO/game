/** Ce qui identifie une scène aux yeux du regard, de la lumière et du tir : tout, sauf son récit et ses entités qui ne
 *  pèsent pas sur eux (`decorsDuRegard`). MyEdO/game#8108 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { decorsDe } from './espaceDeLaScene';
import { memoByRefDeps } from './sceneMemo';
import type { Scene, SceneEntity } from './scene';
import { aUnCorpsSolide } from './sceneRules';

/** Les champs de la scène que ne lisent ni la vue, ni la lumière, ni le tir. */
const CHAMPS_DU_RECIT: ReadonlySet<string> = new Set<keyof Scene>(['couvre', 'desc', 'dialogues', 'encounters', 'entryPoints', 'label', 'seatAssignments', 'startMessage', 'triggers']);

/** Combien de clés une même pile de couches retient, la plus ancienne oubliée d'abord. */
const CLES_AU_PLUS = 8;

/** La clé d'une scène au regard : la même référence pour deux scènes que rien n'y distingue. */
export interface CleDuRegard { readonly champs: ReadonlyMap<string, unknown>; readonly corps: readonly SceneEntity[] }

const memesCorps = (a: readonly SceneEntity[], b: readonly SceneEntity[]): boolean => a.length === b.length && a.every((e, i) => memeJsonCanonique(e, b[i]));
const memesChamps = (a: CleDuRegard['champs'], b: CleDuRegard['champs']): boolean => a.size === b.size && [...a].every(([champ, valeur]) => b.get(champ) === valeur || (champ === 'flags' && memeJsonCanonique(b.get(champ), valeur)));

/** Les décors de `scene` qui pèsent sur un regard ou un tir : sur une grille, ceux qui cachent ou couvrent ; au déplacement
 *  libre, tout corps (`decorsDe`). */
const decorsDuRegard = (scene: Scene, cat: Catalogue): readonly SceneEntity[] => (scene.deplacement === 'libre' ? decorsDe(scene, cat) : decorsDe(scene, cat).filter((e) => {
  const decor = entreeDe('props', e.kind === 'prop' ? e.decor?.id : undefined, cat);
  return !!decor?.opaque || !!decor?.cover;
}));

const clesDesCouches = memoByRefDeps<Scene['layers'], CleDuRegard[]>();

const cles = memoByRefDeps<Scene, CleDuRegard>();

/** La clé de `scene` sous `cat` : un mémo tenu sur elle survit à ce qui ne cache rien, le départ d'une personne, une bougie
 *  qu'on pose, dont la flamme s'écrit à part (`LightSource`). */
export const cleDuRegard = (scene: Scene, cat: Catalogue): CleDuRegard => cles(scene, [cat], () => {
  const champs = new Map(Object.entries(scene).filter(([champ]) => champ !== 'entities' && !CHAMPS_DU_RECIT.has(champ)));
  const corps = [...decorsDuRegard(scene, cat), ...scene.entities.filter((e) => e.kind !== 'prop' && aUnCorpsSolide(scene, e, cat))], connues = clesDesCouches(scene.layers, [cat], () => []);
  const connue = connues.find((c) => memesCorps(c.corps, corps) && memesChamps(c.champs, champs));
  if (connue) return connue;
  const neuve = { champs, corps };
  connues.push(neuve);
  if (connues.length > CLES_AU_PLUS) connues.shift();
  return neuve;
});
