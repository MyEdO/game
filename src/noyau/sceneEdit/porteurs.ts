import type { EntreeNommee } from '../../data/schemas/source/dossier';
import type { Scene, Dialogue, DialogueNode, ZoneArea } from '../monde/scene';
import { reposDeScene } from '../monde/sceneDeLaPartie';
import type { QualiteDeRepos } from '../../data/schemas/grammaire/valeurs/enums';
import type { WorldMap } from '../worldMap';
import { refusDeRetirerLEtablissement } from '../worldMapEdit';
import { t as tr } from '../../i18n';
import type { MsgKey } from '../../i18n';
import type { IdDeRegion } from '../../lib/idDeLieu';
import { LISTES_DU_TERRAIN } from '../../data/schemas/grammaire/terrain';
import { champ, ecritureAuFormulaire, monteeAuFormulaire, rescellementAuFormulaire, retraitAuFormulaire, sansLesChamps } from '../edition/formulaire';
import type { ChoixDuFormulaire, EcritureDeValeur, Segment } from '../edition/formulaire';
import { batimentsDeLEmpriseRenommee, batimentsSansLEmprise, elementDuBatimentRenomme } from '../edition/formulaireDeBatiment';
import { refusDId } from '../narratifEdit';
import { choixDuChamp, exclusDuPorteur, formeDuPorteur, projetAvecLePorteur, accesDe } from '../porteursDuProjet';
import { DOCUMENTS } from '../sceneEditLecture';
import type { CadreDuPorteur, ProjetDEdition, DonneeDuPorteur, SorteDePorteur, Sel } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { setSceneEmprises } from './racine';
import { refusDIdDeDialogue, replaceDialogue, renameDialogueNode } from './dialogues';
import type { ScalairesDeScene } from './racine';

/** `q` telle que le document l'écrit : « normale » est l'absence du champ. */
export const qualiteEcrite = (q: QualiteDeRepos): QualiteDeRepos | undefined => (q === 'normale' ? undefined : q);

/** Ce que l'inspecteur écrit sur la zone sélectionnée (`patchZone`) : sa couche ; d'un déclencheur, s'il ne joue
 *  qu'une fois ; d'une zone de repos, ses lieux et sa qualité ; d'une zone d'effet, son nom, sa nature (`null` :
 *  non déclarée), sa forme, son emprise rendue pleine (`clearEffectZoneCarve`), si elle masque la ligne de vue et si
 *  elle barre le passage ; d'un déclencheur ou d'une zone d'effet, les entrées de fiche qu'il couvre (`null` : aucune). */
export interface PatchDeZone {
  z?: number;
  once?: boolean;
  lieux?: NonNullable<Scene['restZones']>[number]['places'];
  qualite?: QualiteDeRepos;
  nom?: string;
  presentation?: 'interior' | 'exterior' | null;
  forme?: ZoneArea['kind'];
  pleine?: true;
  blocksLoS?: boolean;
  barriere?: boolean;
  couvre?: string[] | null;
}

/** `o` où chaque champ de `patch` est posé par `champ` : une clé portée à `undefined` RETIRE le champ. */
export function champs<T extends object>(o: T, patch: Partial<NoInfer<T>>): T {
  const poses: Partial<T> = patch;
  return (Object.keys(poses) as (keyof T)[]).reduce((out, k) => champ<T, keyof T>(out, k, poses[k]), o);
}

/** Les choix du contexte du porteur de sorte `sorte`, de donnée `donnee`, dans le cadre `cadre` (`choixDuChamp`). */
const choixDuPorteur = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): ChoixDuFormulaire =>
  (ici) => choixDuChamp(sorte, donnee, ici, cadre);

/** Le retrait de chaque champ, à son chemin, du formulaire du porteur de sorte `sorte`, de donnée `donnee`, dans le
 *  cadre `cadre`, s'écrit-il (`retraitAuFormulaire`, sur sa forme `formeDuPorteur`, sous le catalogue du cadre) ? */
export const retraitOffert = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): ((chemin: readonly Segment[]) => boolean) =>
  retraitAuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, choixDuPorteur(sorte, donnee, cadre), cadre.catalogue);

/** La donnée `donnee` du porteur de sorte `sorte` où `valeur` s'écrit au chemin `chemin` de son formulaire
 *  (`ecritureAuFormulaire`, sur sa forme `formeDuPorteur`, aux choix que son contexte offre à `donnee`, sur le `Source/`
 *  et sous le catalogue du cadre `cadre`), sans ce qu'elle exclut (`exclusDuPorteur`), retiré par son retrait
 *  (`sansLesChamps`) ; ou son refus. */
export const avecLaValeurDuPorteur = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], valeur: unknown, cadre: CadreDuPorteur): EcritureDeValeur<DonneeDuPorteur[S]> => {
  const choix = choixDuPorteur(sorte, donnee, cadre);
  const retire = sansLesChamps(formeDuPorteur(sorte, donnee, cadre).noeud, donnee, exclusDuPorteur(sorte, chemin, valeur), choix, cadre.catalogue);
  return retire.ok ? ecritureAuFormulaire(formeDuPorteur(sorte, retire.valeur, cadre), retire.valeur, chemin, valeur, choix, cadre.source, cadre.catalogue) : retire;
};

/** La donnée `donnee` du porteur de sorte `sorte` où l'élément de liste au chemin `chemin` de son formulaire passe
 *  avant le précédent (`monteeAuFormulaire`, sur sa forme `formeDuPorteur`, aux choix de son contexte, sur le
 *  `Source/` et sous le catalogue du cadre `cadre`) ; ou son refus. */
export const avecLElementMonte = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], cadre: CadreDuPorteur): EcritureDeValeur<DonneeDuPorteur[S]> =>
  monteeAuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, chemin, choixDuPorteur(sorte, donnee, cadre), cadre.source, cadre.catalogue);

/** La donnée `donnee` du porteur de sorte `sorte` où l'adresse de prose au chemin `chemin` de son formulaire est
 *  rescellée après relecture (`rescellementAuFormulaire`, sur le `Source/` du cadre `cadre`) ; ou son refus. */
export const avecLAdresseRescellee = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], cadre: CadreDuPorteur): EcritureDeValeur<DonneeDuPorteur[S]> =>
  rescellementAuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, chemin, cadre.source);

/** Le patch qui fait de `avant` l'objet `apres` : chaque champ de premier niveau qui change, posé à sa valeur
 *  d'`apres`, `undefined` s'il en est absent. */
export function patchEntre<T extends object>(avant: T, apres: T): Partial<T> {
  const cles = new Set([...Object.keys(avant), ...Object.keys(apres)]);
  return Object.fromEntries([...cles].flatMap((cle) => {
    const v = (apres as Record<string, unknown>)[cle];
    return v === (avant as Record<string, unknown>)[cle] ? [] : [[cle, v]];
  })) as Partial<T>;
}

/** Ce qu'une table d'écriture déclare d'un porteur de la scène : la scène où sa donnée `avant` devient `apres`, sous le
 *  catalogue `cat`, ou son refus ; et, pour la sorte qui les a, la scène où un porteur neuf est créé, sous son identifiant ; celle où le porteur
 *  `de` prend l'identifiant `vers`, propagé à ce qui le désigne dans la scène ; celle où le porteur `id` est retiré ;
 *  celle où l'élément `de` de la sous-collection à clé du porteur `id`, adressé par son parent `parent` quand sa clé n'est
 *  unique que dans lui, prend l'identifiant `vers`, et ce qui refuse de donner l'identifiant `vers` à cet élément, dit
 *  (`null` : retenu) ; celle où son élément `element` est retiré. Un renommage sous un identifiant vide ou déjà pris rend
 *  la scène telle quelle. */
interface EcritureDeScene<D> {
  ecrire: (scene: Scene, avant: D, apres: D, cat: Catalogue) => EcritureDeValeur<Scene>;
  creer?: (scene: Scene) => { scene: Scene; id: string };
  renommer?: (scene: Scene, de: string, vers: string, cat: Catalogue) => Scene;
  retirer?: (scene: Scene, id: string, cat: Catalogue) => Scene;
  renommerElement?: (scene: Scene, id: string, de: string, vers: string, parent: string | undefined, cat: Catalogue) => Scene;
  retirerElement?: (scene: Scene, id: string, element: string, cat: Catalogue) => Scene;
  refusDeRenommer?: (scene: Scene, id: string, vers: string, element: string | undefined, parent?: string) => string | null;
}

/** Ce que la table d'écriture d'une sorte de porteur déclare, sur le projet `projet` où la scène `sceneId` est
 *  montrée : le projet où sa donnée `avant` devient `apres`, sous le catalogue `cat`, ou son refus ; et, pour la sorte qui les a, le projet où un
 *  porteur neuf est créé depuis la sélection `depuis`, avec l'identifiant `avec` qu'elle offre (`avecs`), sous son
 *  identifiant (`undefined` : refusé), et ce qui refuse cette création, dit ; celui où le porteur `de` prend
 *  l'identifiant `vers` sous le catalogue `cat`, propagé à ce qui le désigne, et ce qui refuse de donner l'identifiant `vers` au porteur `id`, ou
 *  à son élément `element`, adressé par son parent `parent` quand sa clé n'est unique que dans lui, dit (`null` :
 *  retenu) ; celui où le porteur `id` est retiré ; celui où l'élément `de` de la sous-collection à clé du porteur `id`,
 *  adressé de même, prend l'identifiant `vers` sous `cat` ; celui où son élément `element` est retiré ; et ce
 *  qui refuse le retrait du porteur `id`, ou de son élément `element`, dit. Un renommage sous un identifiant vide ou déjà
 *  pris rend le projet tel quel. `entrees` : les entrées des fiches de dossier que l'hôte sert à la
 *  session (`SessionDEdition`, `entreesDeFiche`). #3606 */
export interface EcritureDuPorteur<D> {
  ecrire: (projet: ProjetDEdition, sceneId: string, avant: D, apres: D, cat: Catalogue) => EcritureDeValeur<ProjetDEdition>;
  creer?: (projet: ProjetDEdition, sceneId: string, depuis: Sel, avec: string | undefined, entrees: readonly EntreeNommee[], cat: Catalogue, cadre: IdDeRegion | null) => { projet: ProjetDEdition; id: string } | undefined;
  refusDeCreer?: (projet: ProjetDEdition, sceneId: string, depuis: Sel, cat?: Catalogue) => string | undefined;
  avecs?: (projet: ProjetDEdition, sceneId: string, depuis: Sel, entrees: readonly EntreeNommee[]) => readonly string[];
  /** La sorte des porteurs que ces identifiants désignent, qui les nomme (`nomDuPorteur`). */
  avecsDe?: SorteDePorteur;
  renommer?: (projet: ProjetDEdition, sceneId: string, de: string, vers: string, entrees: readonly EntreeNommee[], cat: Catalogue) => ProjetDEdition;
  refusDeRenommer?: (projet: ProjetDEdition, sceneId: string, id: string, vers: string, element: string | undefined, entrees: readonly EntreeNommee[], parent: string | undefined, cat: Catalogue) => string | null;
  retirer?: (projet: ProjetDEdition, sceneId: string, id: string, cat: Catalogue) => ProjetDEdition;
  renommerElement?: (projet: ProjetDEdition, sceneId: string, id: string, de: string, vers: string, parent: string | undefined, cat: Catalogue) => ProjetDEdition;
  retirerElement?: (projet: ProjetDEdition, sceneId: string, id: string, element: string, cat: Catalogue) => ProjetDEdition;
  refusDeRetirer?: (projet: ProjetDEdition, sceneId: string, id: string, element: string | undefined, cat: Catalogue) => string | undefined;
}

/** L'écriture du porteur que la table `e` écrit dans la scène montrée du projet (`DOCUMENTS`, `scene`) : chacun de ses
 *  écrivains relevé au projet, la scène lue puis réécrite, le projet tel quel quand elle l'est. */
export function deLaScene<D>(e: EcritureDeScene<D>): EcritureDuPorteur<D>;
export function deLaScene(e: Omit<EcritureDeScene<never>, 'ecrire'>): Omit<EcritureDuPorteur<never>, 'ecrire'>;
export function deLaScene<D>(e: Partial<EcritureDeScene<D>>): Partial<EcritureDuPorteur<D>> {
  const releve = (projet: ProjetDEdition, sceneId: string, f: (scene: Scene) => Scene): ProjetDEdition => {
    const { lire, ecrire } = DOCUMENTS.scene;
    const scene = lire(projet, sceneId)!;
    const ecrite = f(scene);
    return ecrite === scene ? projet : ecrire(projet, sceneId, ecrite);
  };
  const { ecrire: ecrireLaScene, creer, renommer, retirer, renommerElement, retirerElement, refusDeRenommer } = e;
  return {
    ...(ecrireLaScene && { ecrire: (projet: ProjetDEdition, sceneId: string, avant: D, apres: D, cat: Catalogue): EcritureDeValeur<ProjetDEdition> => {
      const { lire, ecrire } = DOCUMENTS.scene;
      const ecrite = ecrireLaScene(lire(projet, sceneId)!, avant, apres, cat);
      return ecrite.ok ? { ok: true, valeur: ecrire(projet, sceneId, ecrite.valeur) } : ecrite;
    } }),
    ...(creer && { creer: (projet: ProjetDEdition, sceneId: string) => {
      const { lire, ecrire } = DOCUMENTS.scene;
      const cree = creer(lire(projet, sceneId)!);
      return { projet: ecrire(projet, sceneId, cree.scene), id: cree.id };
    } }),
    ...(renommer && { renommer: (projet: ProjetDEdition, sceneId: string, de: string, vers: string, _entrees: readonly EntreeNommee[], cat: Catalogue) => releve(projet, sceneId, (sc) => renommer(sc, de, vers, cat)) }),
    ...(retirer && { retirer: (projet: ProjetDEdition, sceneId: string, id: string, cat: Catalogue) => releve(projet, sceneId, (sc) => retirer(sc, id, cat)) }),
    ...(renommerElement && { renommerElement: (projet: ProjetDEdition, sceneId: string, id: string, de: string, vers: string, parent: string | undefined, cat: Catalogue) => releve(projet, sceneId, (sc) => renommerElement(sc, id, de, vers, parent, cat)) }),
    ...(retirerElement && { retirerElement: (projet: ProjetDEdition, sceneId: string, id: string, element: string, cat: Catalogue) => releve(projet, sceneId, (sc) => retirerElement(sc, id, element, cat)) }),
    ...(refusDeRenommer && { refusDeRenommer: (projet: ProjetDEdition, sceneId: string, id: string, vers: string, element: string | undefined, _entrees: readonly EntreeNommee[], parent?: string) => refusDeRenommer(DOCUMENTS.scene.lire(projet, sceneId)!, id, vers, element, parent) }),
  };
}

/** L'écriture du porteur de sorte `sorte` qui remplace sa donnée dans son document (`projetAvecLePorteur`). */
export const remplace = <S extends SorteDePorteur>(sorte: S): EcritureDuPorteur<DonneeDuPorteur[S]>['ecrire'] =>
  (projet, sceneId, avant, apres) => ({ ok: true, valeur: projetAvecLePorteur(accesDe(sorte), projet, sceneId, avant, apres) });

/** Les routes de la carte du monde du projet `projet` dont l'embuscade lance la rencontre `id` de la scène `sceneId`
 *  (`WorldMap.routes[].ambush`). */
export const routesDeLEmbuscade = (projet: ProjetDEdition, sceneId: string, id: string): WorldMap['routes'] =>
  (projet.worldMap?.routes ?? []).filter((r) => r.ambush?.scene.id === sceneId && r.ambush.encounter === id);

/** Ce qui, sur la carte du monde du projet `projet`, désigne la rencontre `id` de la scène `sceneId` : les embuscades
 *  de route qui la lancent (`routesDeLEmbuscade`), dites ; `undefined` sans elles. #3606 */
export function embuscadesDeLaRencontre(projet: ProjetDEdition, sceneId: string, id: string): string | undefined {
  const routes = routesDeLEmbuscade(projet, sceneId, id).map((r) => `« ${r.id} »`);
  return routes.length ? tr('ecran.editeur.rencontre.embuscade', { id, routes: routes.join(', ') }) : undefined;
}

/** Ce qui refuse de retirer l'établissement `element` du lieu `id` de la carte du projet `projet`
 *  (`refusDeRetirerLEtablissement`) ; `undefined` hors d'un établissement. #4277 */
export function refusDeRetirerLElement(projet: ProjetDEdition, _sceneId: string, id: string, element: string | undefined, cat: Catalogue): string | undefined {
  const lieu = projet.worldMap?.places.find((p) => p.id === id);
  return lieu && element !== undefined ? refusDeRetirerLEtablissement(lieu, element, cat) : undefined;
}

/** La scène `scene` où son élément `de`, adressé par sa liste `parent`, prend l'identifiant `vers` (rogné) : une emprise
 *  sans parent, par son écrivain (`setSceneEmprises`), suivie dans les bâtiments, un bâtiment (`batiments`), un élément du bâtiment qu'il nomme (`elementDuBatimentRenomme`), un quai (`quais`), un ponton (`pontons`) ou ce qu'on trace du terrain (`LISTES_DU_TERRAIN`) ; telle quelle, l'élément
 *  absent, l'identifiant vide, inchangé ou déjà porté par une autre de sa liste (`listeCle`), ou par un autre quai ou ponton,
 *  qui partagent leurs identifiants (`sceneSchema`). */
export function elementDeLaSceneRenomme(scene: Scene, _id: string, de: string, vers: string, parent?: string): Scene {
  const { emprises = [], batiments = [], quais = [], pontons = [] } = scene;
  const duTerrain = LISTES_DU_TERRAIN.find((liste) => liste === parent), traces: readonly { id: string }[] = (duTerrain && scene[duTerrain]) ?? [];
  const id = vers.trim();
  const batiment = batiments.find((b) => b.id === parent);
  if (batiment) {
    const renomme = elementDuBatimentRenomme(batiment, de, id);
    return renomme === batiment ? scene : { ...scene, batiments: batiments.map((b) => (b === batiment ? renomme : b)) };
  }
  const freres = parent === undefined ? emprises : parent === 'batiments' ? batiments : duTerrain ? traces : [...quais, ...pontons];
  if (!id || id === de || freres.some((e) => e.id === id)) return scene;
  const porte = (liste: readonly { id: string }[]) => liste.some((e) => e.id === de);
  const renomme = <E extends { id: string }>(liste: readonly E[]): E[] => liste.map((e) => (e.id === de ? { ...e, id } : e));
  if (parent === undefined && porte(emprises)) return champ(setSceneEmprises(scene, renomme(emprises)), 'batiments', scene.batiments && batimentsDeLEmpriseRenommee(batiments, de, id));
  if (parent === 'batiments' && porte(batiments)) return { ...scene, batiments: renomme(batiments) };
  if (parent === 'quais' && porte(quais)) return { ...scene, quais: renomme(quais) };
  if (parent === 'pontons' && porte(pontons)) return { ...scene, pontons: renomme(pontons).map((p) => (p.traversee?.vers === de ? { ...p, traversee: { ...p.traversee, vers: id } } : p)) };
  if (duTerrain && porte(traces)) return { ...scene, [duTerrain]: renomme(traces) };
  return scene;
}

/** La scène `scene` sans son emprise `element`, par son écrivain (`setSceneEmprises`), ses bâtiments sans elle ; une liste vidée se retire. */
export function empriseRetiree(scene: Scene, _id: string, element: string): Scene {
  const batiments = batimentsSansLEmprise(scene.batiments ?? [], element);
  return champ(setSceneEmprises(scene, (scene.emprises ?? []).filter((e) => e.id !== element)), 'batiments', batiments.length ? batiments : undefined);
}

/** Les éléments du dialogue `dialogue` sœurs de celui qu'adresse le parent `parent`, et le texte qui nomme le n-ième :
 *  ses nœuds sans parent, les réponses du nœud `parent` (`dialogueNodeSchema.choix`, liste-clé du nœud) ; `undefined`
 *  pour un nœud absent. */
function soeursDansLeDialogue(dialogue: Dialogue, parent: string | undefined): { elements: readonly { id: string }[]; porteur: MsgKey } | undefined {
  if (parent === undefined) return { elements: dialogue.nodes, porteur: 'ecran.editeur.noeud.porteur' };
  const noeud = dialogue.nodes.find((n) => n.id === parent);
  return noeud && { elements: noeud.choix, porteur: 'ecran.editeur.choix.porteur' };
}

/** Le refus de donner l'identifiant `vers` à l'élément `element` du dialogue `id` de la scène `scene`, adressé par son
 *  parent `parent` (`soeursDansLeDialogue`) : vide, ou déjà porté par un de ses sœurs (`refusDId`) ; `null` s'il est
 *  retenu, inchangé, ou sans élément désigné. */
export function refusDIdentifierDansLeDialogue(scene: Scene, id: string, vers: string, element: string | undefined, parent?: string): string | null {
  if (element === undefined) return refusDIdDeDialogue(scene, id, vers);
  const dialogue = scene.dialogues.find((d) => d.id === id);
  const soeurs = dialogue && soeursDansLeDialogue(dialogue, parent);
  if (!soeurs?.elements.some((e) => e.id === element)) return null;
  return refusDId(element, vers.trim(), (candidat) => {
    const j = soeurs.elements.findIndex((e) => e.id === candidat);
    return j >= 0 ? tr(soeurs.porteur, { n: j + 1 }) : null;
  });
}

/** La scène `scene` où l'élément `de` du dialogue `id`, adressé par son parent `parent`, prend l'identifiant `vers`
 *  (rogné) : le nœud, propagé (`renameDialogueNode`), ou la réponse du nœud `parent` ; telle quelle, l'élément absent,
 *  l'identifiant inchangé ou refusé (`refusDIdentifierDansLeDialogue`). */
export function elementDuDialogueRenomme(scene: Scene, id: string, de: string, vers: string, parent?: string): Scene {
  const dialogue = scene.dialogues.find((d) => d.id === id);
  const next = vers.trim();
  if (!dialogue || !soeursDansLeDialogue(dialogue, parent)?.elements.some((e) => e.id === de) || next === de || refusDIdentifierDansLeDialogue(scene, id, next, de, parent)) return scene;
  const reponseRenommee = (n: DialogueNode): DialogueNode => (n.id === parent ? { ...n, choix: n.choix.map((c) => (c.id === de ? { ...c, id: next } : c)) } : n);
  return replaceDialogue(scene, id, parent === undefined ? renameDialogueNode(dialogue, de, next) : { ...dialogue, nodes: dialogue.nodes.map(reponseRenommee) });
}

/** Pose les champs scalaires de `patch` ; une clé portée à `undefined` RETIRE le champ du document. */
export function setSceneScalaires(scene: Scene, patch: ScalairesDeScene): Scene {
  return champs(scene, patch);
}

/** Pose la piste `piste` de la musique de scène : un id du registre, `null` pour le silence, `undefined` pour la
 *  piste du contexte ; sans aucune piste posée, le champ quitte le document. */
export function setSceneMusic(scene: Scene, piste: keyof NonNullable<Scene['music']>, v: string | null | undefined): Scene {
  const pistes = { ...scene.music, [piste]: v };
  const music = champs<NonNullable<Scene['music']>>({}, { ambient: pistes.ambient, combat: pistes.combat });
  return champ(scene, 'music', Object.keys(music).length ? music : undefined);
}

/** Patche l'offre de repos de la scène entière, à partir de l'offre effective (`reposDeScene`). */
export function setSceneRest(scene: Scene, patch: Partial<NonNullable<Scene['rest']>>): Scene {
  const rest = { ...reposDeScene(scene), ...patch };
  return { ...scene, rest: patch.qualiteDuRepos ? champ(rest, 'qualiteDuRepos', qualiteEcrite(patch.qualiteDuRepos)) : rest };
}
