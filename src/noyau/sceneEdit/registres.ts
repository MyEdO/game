import type { EntreeNommee } from '../../data/schemas/source/dossier';
import type { Scene, EncounterDef } from '../monde/scene';
import { majCarte, majLieu, etablissementRetire, offreRenommee, siegeRenomme, supprimerLieu, supprimerRoute, reprojeter } from '../worldMapEdit';
import type { PatchDeCarte } from '../worldMapEdit';
import { t as tr } from '../../i18n';
import { fauteNeuve } from '../edition/formulaire';
import { SOUS_ENTREES, ajouteEntree, etatCouvert, indiceCouple } from '../../data/schemas/defs-scenes/ecritures-du-narratif';
import type { RegistreCreable } from '../../data/schemas/defs-scenes/ecritures-du-narratif';
import type { CibleNarrative } from '../../data/schemas/defs-scenes/refs-narratives';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import { refusDeRenommage, refusDeRetrait as refusDeRetraitNarratif, renommeAuProjet, retireDuProjet } from '../narratifEdit';
import { DOCUMENTS } from '../sceneEditLecture';
import { accesDe } from '../porteursDuProjet';
import type { ProjetDEdition, DonneeDuPorteur, SorteDePorteur } from '../sceneEditLecture';
import { tableTotale } from '../../lib/tableTotale';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { EcritureDuPorteur } from './porteurs';
import {
  remplace,
  deLaScene,
  elementDuDialogueRenomme,
  refusDIdentifierDansLeDialogue,
  patchEntre,
  embuscadesDeLaRencontre,
  elementDeLaSceneRenomme,
  empriseRetiree,
  refusDeRetirerLElement,
} from './porteurs';
import { CORPS_NEUFS, surLaCarte, lieuCree, routeEcrite, routeCreee, lieuxAJoindre, ecritureDuDecor, ECRITURE_DE_LA_REGION } from './surLaCarte';
import { renameTrigger, rencontreRenommee } from './entrees';
import { deleteSel } from './selection';
import { sceneAvecLEntite, actionRenommee, patchEncounter, addEncounter, removeEncounter } from './rencontres';
import { addDialogue, renameDialogue, removeDialogue } from './dialogues';

/** Ce que l'écriture d'une entrée d'un registre du narratif lui fait porter, la règle de son écrivain web : chaque stade
 *  d'un indice couplé à son document (`indiceCouple`), l'identité d'un état couverte (`etatCouvert`). */
const REECRITURES: { readonly [R in RegistreCreable]?: (entree: NarratifBlock[R][number]) => NarratifBlock[R][number] } = {
  indices: indiceCouple,
  etats: etatCouvert,
};

/** L'écriture d'une entrée du registre créable `registre` du narratif, sur le projet : son remplacement (`remplace`),
 *  réécrite par la règle de son registre (`REECRITURES`) ;
 *  sa création, son corps neuf (`CORPS_NEUFS`) sous un identifiant frais (`ajouteEntree`), refusée sans corps ; son
 *  renommage propagé au projet (`renommeAuProjet`), refusé (`refusDeRenommage`) ; son retrait (`retireDuProjet`),
 *  refusé tant qu'une référence la désigne (`refusDeRetrait`) ; du registre à sous-entrées (`SOUS_ENTREES`), le
 *  renommage et le retrait d'une sous-entrée par les mêmes écrivains. #3606 B8, C3 */
function ecritureDuRegistre<R extends RegistreCreable>(registre: R): EcritureDuPorteur<DonneeDuPorteur[R]> {
  const cible = (id: string, sous?: string): CibleNarrative => (sous === undefined ? { registre, id } : { registre, id, sous });
  const sousEntrees = SOUS_ENTREES[registre] && {
    renommerElement: (projet: ProjetDEdition, _sceneId: string, id: string, de: string, vers: string, _parent: string | undefined, cat: Catalogue) => renommeAuProjet(projet, cible(id, de), vers, cat),
    retirerElement: (projet: ProjetDEdition, _sceneId: string, id: string, element: string, cat: Catalogue) => retireDuProjet(projet, cible(id, element), cat),
  };
  const reecrite = (REECRITURES[registre] ?? ((entree) => entree)) as (entree: DonneeDuPorteur[R]) => DonneeDuPorteur[R];
  return {
    ecrire: (projet, sceneId, avant, apres, cat) => remplace(registre)(projet, sceneId, avant, reecrite(apres), cat),
    creer: (projet, _sceneId, _depuis, _avec, _entrees, cat) => {
      const corps = CORPS_NEUFS[registre](projet.narratif, cat);
      if (typeof corps === 'string') return undefined;
      const { narratif, id } = ajouteEntree(projet.narratif, registre, corps);
      return { projet: { ...projet, narratif }, id };
    },
    refusDeCreer: (projet, _sceneId, _depuis, cat = catalogueDuProcessus()) => {
      const corps = CORPS_NEUFS[registre](projet.narratif, cat);
      return typeof corps === 'string' ? corps : undefined;
    },
    renommer: (projet, _sceneId, de, vers, _entrees, cat) => renommeAuProjet(projet, cible(de), vers, cat),
    refusDeRenommer: (projet, _sceneId, id, vers, element, _entrees, _parent, cat) => refusDeRenommage(projet.narratif, cible(id, element), vers, cat),
    retirer: (projet, _sceneId, id, cat) => retireDuProjet(projet, cible(id), cat),
    refusDeRetirer: (projet, _sceneId, id, element, cat) => refusDeRetraitNarratif(projet, cible(id, element), cat),
    ...sousEntrees,
  };
}

/** Les écarts du projet `projet`, absents lus vides. */
const ecartsDe = (projet: ProjetDEdition): NonNullable<NarratifBlock['ecartes']> => projet.narratif.ecartes ?? [];

/** Le projet `projet` dont les écarts deviennent `ecartes`, retirés vides. */
const avecLesEcarts = (projet: ProjetDEdition, ecartes: NonNullable<NarratifBlock['ecartes']>): ProjetDEdition =>
  ({ ...projet, narratif: { ...projet.narratif, ecartes: ecartes.length ? ecartes : undefined } });

/** Les entrées `entrees` des fiches de dossier que l'hôte sert, qu'aucun écart du projet `projet` n'écarte encore
 *  (`NarratifEditor.tsx`, `EcartesForm`). */
const entreesLibres = (projet: ProjetDEdition, entrees: readonly EntreeNommee[]): readonly string[] =>
  entrees.map((e) => e.id).filter((e) => !ecartsDe(projet).some((x) => x.entree === e));

/** Le refus de donner l'entrée `vers` à l'écart `id` du projet `projet` : une entrée hors des entrées `entrees` que
 *  l'hôte sert, ou qu'un autre écart écarte déjà ; `null` : retenue ou inchangée. */
function refusDEntree(projet: ProjetDEdition, id: string, vers: string, entrees: readonly EntreeNommee[]): string | null {
  const entree = vers.trim();
  if (entree === id || entreesLibres(projet, entrees).includes(entree)) return null;
  return entrees.some((e) => e.id === entree) ? tr('ecran.editeur.ecart.entreePrise', { entree }) : tr('ecran.editeur.ecart.entreeInconnue', { entree });
}

/** L'écriture d'un écart du narratif : son remplacement (`remplace`) ; sa création avec l'entrée `avec`, à motif vide,
 *  parmi les entrées libres (`entreesLibres`), qu'il offre ; le changement de son entrée vers une entrée libre
 *  (`refusDEntree`) ; son retrait, la liste vidée retirée (`avecLesEcarts`). #3606 B7 */
const ECRITURE_DE_L_ECART: EcritureDuPorteur<DonneeDuPorteur['ecart']> = {
  ecrire: remplace('ecart'),
  creer: (projet, _sceneId, _depuis, avec, entrees) => (avec !== undefined && entreesLibres(projet, entrees).includes(avec)
    ? { projet: avecLesEcarts(projet, [...ecartsDe(projet), { entree: avec, motif: '' }]), id: avec } : undefined),
  avecs: (projet, _sceneId, _depuis, entrees) => entreesLibres(projet, entrees),
  renommer: (projet, _sceneId, de, vers, entrees) => (refusDEntree(projet, de, vers, entrees) === null && vers.trim() !== de
    ? avecLesEcarts(projet, ecartsDe(projet).map((e) => (e.entree === de ? { ...e, entree: vers.trim() } : e))) : projet),
  refusDeRenommer: (projet, _sceneId, id, vers, _element, entrees) => refusDEntree(projet, id, vers, entrees),
  retirer: (projet, _sceneId, id) => avecLesEcarts(projet, ecartsDe(projet).filter((e) => e.entree !== id)),
};

/** L'écriture d'une entrée de chaque registre créable du narratif (`ecritureDuRegistre`), sous sa clé. */
const ecrituresDesRegistres = tableTotale(Object.keys(CORPS_NEUFS) as RegistreCreable[], (registre) => ecritureDuRegistre(registre)) as { readonly [R in RegistreCreable]: EcritureDuPorteur<DonneeDuPorteur[R]> };

/** La table d'écriture des porteurs de formulaire, par sorte : d'une zone d'effet, d'un déclencheur, d'un dialogue,
 *  ou de la scène, le remplacement dans son document (`remplace`) ; d'une entité, sa porte (`sceneAvecLEntite`), et le
 *  renommage d'une action d'un décor (`actionRenommee`) ; de la scène, le renommage d'une de ses emprises, d'un de
 *  ses bâtiments, de ses quais ou de ses pontons (`elementDeLaSceneRenomme`) et le retrait d'une de ses emprises (`empriseRetiree`) ; d'un déclencheur, son renommage (`renameTrigger`) et son
 *  retrait (`deleteSel`) ; d'un dialogue, sa création (`addDialogue`), son renommage (`renameDialogue`), son retrait
 *  (`removeDialogue`), le renommage d'un de ses nœuds ou de la réponse d'un nœud (`elementDuDialogueRenomme`) et son refus
 *  dit (`refusDIdentifierDansLeDialogue`) ; d'une rencontre, son écriture (`patchEncounter`), sa création
 *  (`addEncounter`), son renommage propagé aux embuscades de route (`rencontreRenommee`), son retrait
 *  (`removeEncounter`), refusé tant qu'une embuscade de route la lance (`embuscadesDeLaRencontre`) ; d'un lieu, son
 *  écriture (`majLieu`), sa création (`lieuCree`) et son retrait, ses routes avec lui (`supprimerLieu`), et celui d'un de
 *  ses établissements (`etablissementRetire`), refusé tant qu'un point d'intérêt le vise (`refusDeRetirerLElement`), et le
 *  renommage de l'offre d'un de ses établissements, adressée par lui (`offreRenommee`), ou d'un siège de son gouvernement (`siegeRenomme`) ; d'une route,
 *  son écriture (`routeEcrite`), sa création depuis le lieu
 *  sélectionné vers l'un de ceux qu'il rejoint (`routeCreee`, `lieuxAJoindre`) et son retrait (`supprimerRoute`) ; d'une
 *  pose, d'une zone et d'un tracé du décor, la sienne (`ecritureDuDecor`) ; d'une région, la sienne
 *  (`ECRITURE_DE_LA_REGION`) ; de la
 *  carte, son écriture (`majCarte`) et son retrait du projet, qui n'offre plus de voyage ; des réglages du projet et du
 *  narratif, leur remplacement (`remplace`) ; d'une entrée d'un registre créable du narratif, la sienne
 *  (`ecrituresDesRegistres`) ; d'un écart, la sienne (`ECRITURE_DE_L_ECART`). Les écrivains de la scène y sont relevés
 *  au projet (`deLaScene`). */
export const ECRITURES_DES_PORTEURS: { readonly [S in SorteDePorteur]: EcritureDuPorteur<DonneeDuPorteur[S]> } = {
  zone: { ecrire: remplace('zone') },
  declencheur: { ...deLaScene({ renommer: renameTrigger, retirer: (scene, id, cat) => deleteSel(scene, { type: 'trigger', id }, cat) }), ecrire: remplace('declencheur') },
  entite: deLaScene({ ecrire: sceneAvecLEntite, renommerElement: actionRenommee }),
  dialogue: { ...deLaScene({ creer: addDialogue, renommer: renameDialogue, retirer: removeDialogue, renommerElement: elementDuDialogueRenomme, refusDeRenommer: refusDIdentifierDansLeDialogue }), ecrire: remplace('dialogue') },
  rencontre: {
    ...deLaScene({
      ecrire: (scene: Scene, avant: EncounterDef, apres: EncounterDef, cat: Catalogue) => ({ ok: true, valeur: patchEncounter(scene, avant.id, patchEntre(avant, apres), cat) }),
      creer: addEncounter,
      retirer: removeEncounter,
    }),
    renommer: (projet, sceneId, de, vers, _entrees, cat) => rencontreRenommee(projet, sceneId, de, vers, cat),
    refusDeRetirer: embuscadesDeLaRencontre,
  },
  scene: { ...deLaScene({ renommerElement: elementDeLaSceneRenomme, retirerElement: empriseRetiree }), ecrire: remplace('scene') },
  lieu: {
    ecrire: (projet, _sceneId, avant, apres) => ({ ok: true, valeur: surLaCarte(projet, (carte) => reprojeter(carte, majLieu(carte, avant.id, patchEntre(avant, apres)))) }),
    creer: (projet, _sceneId, _depuis, _avec, _entrees, cat, cadre) => lieuCree(projet, cadre, cat),
    retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => supprimerLieu(carte, id)),
    retirerElement: (projet, _sceneId, id, element) => surLaCarte(projet, (carte) => {
      const patch = etablissementRetire(carte.places.find((p) => p.id === id)!, element);
      return patch ? majLieu(carte, id, patch) : carte;
    }),
    renommerElement: (projet, _sceneId, id, de, vers, parent) => {
      const lieu = projet.worldMap?.places.find((p) => p.id === id);
      const patch = lieu && (parent === undefined ? siegeRenomme(lieu, de, vers) : offreRenommee(lieu, parent, de, vers));
      return patch ? surLaCarte(projet, (carte) => majLieu(carte, id, patch)) : projet;
    },
    refusDeRetirer: refusDeRetirerLElement,
  },
  route: {
    ecrire: routeEcrite,
    creer: routeCreee,
    avecs: lieuxAJoindre,
    retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => supprimerRoute(carte, id)),
  },
  pose: ecritureDuDecor('poses'),
  etendue: ecritureDuDecor('zones'),
  trace: ecritureDuDecor('traces'),
  region: ECRITURE_DE_LA_REGION,
  carte: {
    ecrire: (projet, _sceneId, avant, apres) => ({ ok: true, valeur: surLaCarte(projet, (carte) => majCarte(carte, patchEntre(avant, apres) as PatchDeCarte)) }),
    retirer: (projet) => {
      const { worldMap: _carte, ...sans } = projet;
      return sans;
    },
  },
  projet: { ecrire: remplace('projet') },
  ...ecrituresDesRegistres,
  ecart: ECRITURE_DE_L_ECART,
  narratif: { ecrire: remplace('narratif') },
};

/** Le projet `projet`, où la scène `sceneId` est montrée, sans le porteur `porteur`, ou sans son élément `element` de sa
 *  sous-collection à clé, retiré par la table de sa sorte (`ECRITURES_DES_PORTEURS`, `retirer`, `retirerElement`) ; ou
 *  son refus : celui que la table dit (`refusDeRetirer`), sinon la première faute du parse de son document (`DOCUMENTS`,
 *  `schema`) sous le catalogue `cat` que le document d'avant ne portait pas (`fauteNeuve`), dite ; un document retiré avec son porteur singulier
 *  n'en porte aucune. `undefined` : sa sorte ne le retire pas par la table. */
export function projetSansLePorteur(projet: ProjetDEdition, sceneId: string, porteur: { sorte: SorteDePorteur; id: string }, element: string | undefined, cat: Catalogue): { ok: true; valeur: ProjetDEdition } | { ok: false; regle: string } | undefined {
  const { retirer, retirerElement, refusDeRetirer } = ECRITURES_DES_PORTEURS[porteur.sorte];
  const retrait = element === undefined
    ? retirer && ((p: ProjetDEdition) => retirer(p, sceneId, porteur.id, cat))
    : retirerElement && ((p: ProjetDEdition) => retirerElement(p, sceneId, porteur.id, element, cat));
  if (!retrait) return undefined;
  const refus = refusDeRetirer?.(projet, sceneId, porteur.id, element, cat);
  if (refus !== undefined) return { ok: false, regle: refus };
  const apres = retrait(projet);
  const document = DOCUMENTS[accesDe(porteur.sorte).document] as { lire: (p: ProjetDEdition, id: string) => unknown; schema: unknown };
  const lu = document.lire(apres, sceneId);
  const faute = lu === undefined ? undefined : fauteNeuve(document.schema, document.lire(projet, sceneId), lu, cat);
  return faute === undefined ? { ok: true, valeur: apres } : { ok: false, regle: faute };
}
