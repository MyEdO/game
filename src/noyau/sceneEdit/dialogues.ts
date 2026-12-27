import { dialoguesDeLaScene } from '../monde/scene';
import type { Scene, Dialogue, DialogueChoice } from '../monde/scene';
import { nextEntityId } from '../../lib/entityId';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { sitesDeLaPortee } from '../../data/schemas/grammaire/collection-cle';
import { DIALOGUES_DE_LA_SCENE } from '../../data/schemas/defs-scenes/communs';
import { refusDId } from '../narratifEdit';
import { noeudNeuf } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { reecritSites } from './racine';

/** Crée un dialogue d'un seul nœud de départ, sans choix (id frais). */
export function addDialogue(scene: Scene): { scene: Scene; id: string } {
  const id = nextEntityId('dlg', [...dialoguesDeLaScene(scene).keys()]);
  return { scene: { ...scene, dialogues: [...scene.dialogues, { id, start: { id: 'n1' }, nodes: [{ id: 'n1', choices: [] }] }] }, id };
}

/** Remplace le dialogue `id` par `dialogue` (son id compris). */
export function replaceDialogue(scene: Scene, id: string, dialogue: Dialogue): Scene {
  return { ...scene, dialogues: scene.dialogues.map((d) => (d.id === id ? dialogue : d)) };
}

/** Retire le dialogue `id`. */
export function removeDialogue(scene: Scene, id: string): Scene {
  return { ...scene, dialogues: scene.dialogues.filter((d) => d.id !== id) };
}

/** Le refus d'un identifiant de dialogue vide ou pris dans sa scène. */
export function refusDIdDeDialogue(scene: Scene, de: string, vers: string): string | null {
  return refusDId(de, vers.trim(), (candidat) => dialoguesDeLaScene(scene).has(candidat) ? `« ${candidat} »` : null);
}

/** Renomme le dialogue et propage son identifiant à ses ouvreurs par la portée des dialogues de sa scène, jugée sous `cat`. */
export function renameDialogue(scene: Scene, from: string, to: string, cat: Catalogue): Scene {
  const next = to.trim();
  if (next === from || !dialoguesDeLaScene(scene).has(from) || refusDIdDeDialogue(scene, from, next)) return scene;
  const sites = jugerSousCatalogue(cat, () => sitesDeLaPortee(sceneSchema, scene, DIALOGUES_DE_LA_SCENE)).filter((site) => site.id === from);
  const copie = reecritSites(scene, sites, next);
  return { ...copie, dialogues: copie.dialogues.map((d) => (d.id === from ? { ...d, id: next } : d)) };
}

/** Ajoute au dialogue son nœud neuf (`noeudNeuf`). */
export function addDialogueNode(dialogue: Dialogue): { dialogue: Dialogue; id: string } {
  const noeud = noeudNeuf(dialogue);
  return { dialogue: { ...dialogue, nodes: [...dialogue.nodes, noeud] }, id: noeud.id };
}

/** Renomme le nœud `from` et le PROPAGE au départ et à chaque `next`, la boucle du nœud sur lui-même
 *  comprise. Refusé (dialogue inchangé) pour un id vide ou déjà porté par un autre nœud. `dialogueSchema`
 *  (portée `nodes`). */
export function renameDialogueNode(dialogue: Dialogue, from: string, to: string): Dialogue {
  const next = to.trim();
  if (!next || next === from || dialogue.nodes.some((n) => n.id === next) || !dialogue.nodes.some((n) => n.id === from)) return dialogue;
  return {
    ...dialogue,
    start: dialogue.start.id === from ? { id: next } : dialogue.start,
    ...(dialogue.reprises ? { reprises: dialogue.reprises.map((r) => (r.noeud.id === from ? { ...r, noeud: { id: next } } : r)) } : {}),
    nodes: dialogue.nodes.map((n) => ({
      ...n,
      id: n.id === from ? next : n.id,
      choices: n.choices.map((c) => (c.next?.id === from ? { ...c, next: { id: next } } : c)),
    })),
  };
}

/** Supprime le nœud `id` et COUPE chaque `next` qui le visait : le choix mène à la fin
 *  (`dialogueChoiceSchema.next` facultatif). Refusé (dialogue inchangé) pour le nœud de départ, que
 *  `dialogueSchema.start` exige. Une reprise qui le visait s'en va avec lui. */
export function removeDialogueNode(dialogue: Dialogue, id: string): Dialogue {
  if (dialogue.start.id === id || !dialogue.nodes.some((n) => n.id === id)) return dialogue;
  const coupe = (c: DialogueChoice): DialogueChoice => {
    if (c.next?.id !== id) return c;
    const { next: _coupe, ...reste } = c;
    return reste;
  };
  const { reprises, ...reste } = dialogue;
  const gardees = reprises?.filter((r) => r.noeud.id !== id);
  return { ...reste, ...(gardees?.length ? { reprises: gardees } : {}), nodes: dialogue.nodes.filter((n) => n.id !== id).map((n) => ({ ...n, choices: n.choices.map(coupe) })) };
}
