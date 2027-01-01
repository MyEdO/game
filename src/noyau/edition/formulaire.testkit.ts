/** Le cadre des essais de formulaire. */
import { type SourceDeLEdition } from './adresseDeProse';
import { emptyNarratif } from '../monde/campaignNarratif';
import { type Dialogue, type EncounterDef, type Scene } from '../monde/scene';
import { addTrigger } from '../sceneEdit/entrees';
import { type Segment } from './formulaire';
import { type CadreDuPorteur } from '../sceneEditLecture';
import { champDeLElement, champsOfferts, formeAuPoint, type FieldDesc } from '../codex/editFields';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { emptyScene } from '../monde/sceneNeuve';

/** Le catalogue sous lequel le formulaire juge chaque parse. */
export const CAT = catalogueDuProcessus();

/** Un narratif vide : aucun preset de PNJ, aucune entrée à référencer. */
export const NARRATIF_VIDE = emptyNarratif();

/** Aucun `Source/` servi : aucun chapitre. */
export const SANS_SOURCE: SourceDeLEdition = { manifeste: null, chapitres: {} };

/** Le cadre d'un porteur d'une scène vide, au narratif vide. */
export const CADRE_VIDE: CadreDuPorteur = { scene: emptyScene('s', 4, 4), projet: { scenes: [], narratif: NARRATIF_VIDE }, source: SANS_SOURCE, catalogue: catalogueDuProcessus() };
export type Declencheur = Scene['triggers'][number];
export type Condition = NonNullable<Declencheur['when']>;

/** Un déclencheur neuf, sa condition d'entrée `when` posée. */
export const declencheur = (when?: Condition): Declencheur => ({ ...addTrigger(emptyScene('s', 4, 4), { x: 0, y: 0, w: 1, h: 1 }).scene.triggers[0], ...(when ? { when } : {}) });

/** Le champ au chemin `[cle, ...reste]` de la donnée `donnee`, décrit comme l'hôte le descend : l'élément d'une liste à
 *  son rang (`champDeLElement`), les champs d'un objet ou de la variante courante d'une union (`formeAuPoint`,
 *  `champsOfferts`). */
export function champ(champs: readonly FieldDesc[], donnee: unknown, cle: Segment, ...reste: Segment[]): FieldDesc {
  const trouve = champs.find((c) => c.key === String(cle));
  if (!trouve) throw new Error(`aucun champ ${cle}`);
  if (!reste.length) return trouve;
  const sous = (donnee as Record<Segment, unknown>)[cle];
  const [suivant] = reste;
  if (typeof suivant === 'number') return champ([champDeLElement(trouve, suivant)], sous, String(suivant), ...reste.slice(1));
  const forme = formeAuPoint(trouve.noeud, sous)!;
  return champ(champsOfferts(forme.noeud, sous as Record<string, unknown>, forme.tenus), sous, ...(reste as [Segment, ...Segment[]]));
}

/** Un dialogue à deux nœuds : le départ `a` porte une réponse gardée, payante, à effet, qui mène à `b`. */
export const DIALOGUE: Dialogue = {
  id: 'd',
  start: { id: 'a' },
  nodes: [
    { id: 'a', choix: [{ id: 'suivre', label: 'Suivre', when: { kind: 'flag', expr: 'x' }, price: { montant: { brass: 240 }, payeur: 'groupe' }, flow: { kind: 'effet', effet: { type: 'fall', target: 'groupe', metres: 4 } }, next: { id: 'b' } }] },
    { id: 'b', choix: [] },
  ],
};

/** Une scène qui déclare `DIALOGUE`, un personnage `pnj` et un décor `table`. */
export const SCENE_DU_DIALOGUE: Scene = {
  ...emptyScene('s', 4, 4),
  dialogues: [DIALOGUE],
  entities: [{ kind: 'personnage', id: 'pnj', pos: { x: 0, y: 0 }, creature: { id: 'humain' } }, { kind: 'prop', id: 'table', ref: 'x', pos: { x: 1, y: 1 } }] as Scene['entities'],
};

/** Le cadre de `DIALOGUE`, dans sa scène. */
export const CADRE_DU_DIALOGUE: CadreDuPorteur = { ...CADRE_VIDE, scene: SCENE_DU_DIALOGUE };

/** La rencontre `enc` : `cavalier` y chevauche la monture `cheval`, `archer` va à pied ; sa victoire, au seuil de 50 %. */
export const RENCONTRE: EncounterDef = {
  id: 'enc',
  members: [{ entityId: { id: 'cavalier' }, ridesEntityId: { id: 'cheval' } }, { entityId: { id: 'cheval' }, mount: true }, { entityId: { id: 'archer' } }],
  victoryCondition: { type: 'woundsThreshold', atOrBelowPercent: 50 },
};

/** Le cadre de `RENCONTRE`, dans une scène où `badaud` est un personnage hors de la rencontre. */
export const CADRE_DE_LA_RENCONTRE: CadreDuPorteur = {
  ...CADRE_VIDE,
  scene: {
    ...emptyScene('s', 4, 4),
    encounters: [RENCONTRE],
    entities: ['cavalier', 'cheval', 'archer', 'badaud'].map((id) => ({ kind: 'personnage', id, pos: { x: 0, y: 0 }, creature: { id: 'humain' } })) as Scene['entities'],
  },
};
