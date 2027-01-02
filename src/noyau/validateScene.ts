import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { narratifSchema, type NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import { rapportDeFautes, type Faute } from '../data/schemas/validate';
import type { Scene } from './monde/scene';
import { PLAN_DEFECT_FAMILIES, scenePlanDefects } from './planDefects';
import { validerLArchitecture } from './validateScene/architecture';
import { projetValide, type ArchitectureWarningRef, type ProjetValide, type Warning } from './validateScene/avis';
import { validerLaCarte } from './validateScene/carte';
import { validerLeDepart, validerLesCibles, validerLesEntites, validerLesMarchands, validerLesReperes } from './validateScene/pose';
import {
  avisDialogueJamaisOuvert, validerLaMusique, validerLesArbres, validerLesRencontres, validerLesReponses, vocabulaireDuTag,
} from './validateScene/recit';
import { sceneValidee, type SceneValidee } from './validateScene/scene';
import { fautesDeFormeDuProjet, fautesDeLaScene, signalerLeSchema } from './validateScene/schema';
import { PROJET_AUTRE_FORMAT, ProjetRefuse } from './documentDeProjet';
import { type WorldMap } from './worldMap';

/** Cible architecturale d'un avertissement (clic → sélection par ids stables), `null` hors architecture. */
export function architectureSelectionForWarning(warning: Warning): ArchitectureWarningRef | null {
  return warning.scope === 'architecture' ? warning.architectureRef ?? null : null;
}

/** Refuse le lancement d'un projet `project` (ses scènes, sa carte, son narratif) d'une forme que la porte du projet
 *  refuserait, en `ProjetRefuse` de cause `schema` : un projet bâti hors du parse n'atteint pas l'exécution. */
export function exigerUnProjetJouable(project: Scene[], worldMap: WorldMap | null | undefined = undefined, narratif: NarratifBlock | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): void {
  refuserLesFautes(fautesDeFormeDuProjet(project, cat, worldMap, narratif));
}

/** Refuse, comme `exigerUnProjetJouable`, la scène `scene` qu'un hôte apporte à une partie en cours, sous la carte et le narratif que la partie porte déjà. */
export const exigerUneSceneJouable = (scene: Scene, worldMap: WorldMap | null | undefined, narratif: NarratifBlock | undefined, cat: Catalogue): void =>
  refuserLesFautes(fautesDeLaScene(scene, cat, { worldMap, narratif }));

function refuserLesFautes(fautes: Faute[]): void {
  if (fautes.length) throw new ProjetRefuse('schema', fautes, rapportDeFautes(PROJET_AUTRE_FORMAT, fautes));
}

/** Les défauts de plan (`noyau/planDefects`, la détection de `npm run map:check`), chacun à sa famille et à son endroit. */
function validerLePlan({ p, s }: SceneValidee): void {
  for (const { family, at, message } of scenePlanDefects(s, p.cat))
    p.avis.push({
      level: PLAN_DEFECT_FAMILIES.find((f) => f.id === family)!.level, sceneId: s.id, scope: 'plan',
      refId: at.kind === 'zone' ? at.zoneId : undefined, plan: { family, at }, message,
    });
}

function validerUneScene(p: ProjetValide, s: Scene, vocabulaire: ReturnType<typeof vocabulaireDuTag>): void {
  const v = sceneValidee(p, s);
  validerLesCibles(v);
  validerLesMarchands(v);
  // Une scène vivante de l'éditeur ne repasse pas par le parse : l'auteur apprend ici ses fautes de schéma. #877, #1897
  signalerLeSchema(p, sceneSchema, s, s.id, 'scene');
  validerLaMusique(v);
  validerLesEntites(v);
  validerLesReperes(v);
  validerLeDepart(v);
  validerLArchitecture(v);
  const ouverts = validerLesArbres(v);
  validerLesReponses(v, vocabulaire);
  validerLesRencontres(v);
  for (const { id } of s.dialogues) if (!ouverts.has(id)) v.signaler('warn', 'dialogue', id, avisDialogueJamaisOuvert(id));
  validerLePlan(v);
}

/**
 * Vérifie un PROJET (liste de scènes + carte du monde et narratif optionnels) avant le runtime : réfs cassées
 * (dialogue / rencontre / scène / scène intérieure / nœud de dialogue / lieu et route de la carte), fautes du schéma
 * du narratif (portée `narratif`, sous la scène `narratif`),
 * zones hors-carte, ids dupliqués, musique inconnue du registre (`allMusicDefs`), chaque id jugé sous `cat`. PUR.
 */
export function validateScene(project: Scene[], worldMap: WorldMap | null | undefined = undefined, narratif: NarratifBlock | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Warning[] {
  const p = projetValide(project, worldMap, narratif, cat), vocabulaire = vocabulaireDuTag(cat);
  if (worldMap) validerLaCarte(p, worldMap);
  if (narratif) signalerLeSchema(p, narratifSchema, narratif, 'narratif', 'narratif');
  for (const s of project) validerUneScene(p, s, vocabulaire);
  return p.avis;
}
