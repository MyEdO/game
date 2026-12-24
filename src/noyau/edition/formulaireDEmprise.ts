/**
 * LE FORMULAIRE D'UNE EMPRISE tiré de son schéma (`empriseSchema`), hors de toute session d'édition : ce que l'Atelier
 * des villes règle d'une emprise, sur le patron du formulaire de l'atelier du Compendium (`formulaireDeLAtelier`). Il
 * offre l'identifiant, le libellé, la graine et les ajouts ; d'une maison marchande, ses valeurs
 * (`champsDesValeursDeMaison`) et ses fenêtres tracées seules ; d'une clôture, sa hauteur et ses teintes ;
 * d'un monument, sa masse, ses teintes et ses volumes.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { ajoutDEmpriseSchema, champsDesValeursDeCloture, champsDesValeursDeMaison, empriseSchema, formeDEmprise } from '../../data/schemas/grammaire/bati';
import { champsDesValeursDeMonument } from '../../data/schemas/grammaire/monument';
import type { ModeleDeTrace } from '../monde/bati/tracerEmprise';
import type { Emprise } from '../monde/scene';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { valeurNeuveDe, variantesAChoisir } from '../valeursNeuves';
import type { SourceDeLEdition } from './adresseDeProse';
import {
  champsDuFormulaire,
  ecritureAuFormulaire,
  monteeAuFormulaire,
  retraitAuFormulaire,
  type ChoixDuFormulaire,
  type CheminsOfferts,
  type EcritureDeValeur,
  type FormeDuFormulaire,
  type Segment,
} from './formulaire';

type Ajout = NonNullable<Emprise['ajouts']>[number];

/** Une emprise ne porte aucune adresse de prose : aucun `Source/`. */
const SANS_SOURCE: SourceDeLEdition = { manifeste: null, chapitres: {} };

/** Les champs du bâtisseur qu'offre le formulaire, par type de bâtisseur. */
const CHAMPS_DU_BATISSEUR: Partial<Record<NonNullable<Emprise['batisseur']>['type'], readonly string[]>> = {
  maisonMarchande: [...Object.keys(champsDesValeursDeMaison), 'fenetresManuelles'],
  cloture: Object.keys(champsDesValeursDeCloture),
  monument: Object.keys(champsDesValeursDeMonument),
};

/** La forme du formulaire de l'emprise `e` : ses champs communs, puis ceux de son bâtisseur (`CHAMPS_DU_BATISSEUR`). */
function formeDe(e: Emprise): FormeDuFormulaire {
  const batisseur = (e.batisseur && CHAMPS_DU_BATISSEUR[e.batisseur.type]) ?? [];
  const champs: CheminsOfferts = [['id'], ['label'], ['graine'], ['ajouts'], ...batisseur.map((cle) => ['batisseur', cle])];
  return { noeud: empriseSchema, champs, retraits: [] };
}

/** L'ajout neuf `a` posé comme l'emprise `e` pose ses ajouts (`empriseSchema`) : une maison marchande, au repère de son
 *  premier côté qui n'est pas aveugle, ni déjà garni de parties du chantier pour des parties du chantier, réduites aux
 *  parties absentes de l'emprise ; une maison de lieu, au sien. */
function poseeSur(e: Emprise, a: Ajout): Ajout {
  if (e.batisseur?.type === 'maisonDeLieu') {
    const { cote: _cote, ...sansCote } = a as Ajout & { cote?: number };
    return sansCote as Ajout;
  }
  if (e.batisseur?.type !== 'maisonMarchande') return a;
  if (a.type !== 'partiesDuChantier') return { ...a, cote: e.contour.findIndex((_, rang) => !e.cotesAveugles?.includes(rang)) };
  const chantiers = (e.ajouts ?? []).filter((x) => x.type === a.type);
  const cote = e.contour.findIndex((_, rang) => !e.cotesAveugles?.includes(rang) && !chantiers.some((x) => x.cote === rang));
  return { ...a, cote, parties: a.parties.filter((partie) => !chantiers.some((x) => x.parties.includes(partie))) };
}

/** Le refus que la règle de l'emprise `e` (`empriseSchema`) oppose à l'ajout neuf `a`, jugé avec les ajouts de `e` du même
 *  type, sous le catalogue `cat`, ou `null`. */
function refusDeLaPose(e: Emprise, a: Ajout, cat: Catalogue): string | null {
  const memes = (e.ajouts ?? []).filter((x) => x.type === a.type);
  const lue = parserSousCatalogue(empriseSchema, { ...e, ajouts: [...memes, a] }, cat);
  return lue.success ? null : lue.error.issues.find((faute) => faute.path[0] === 'ajouts' && faute.path[1] === memes.length)?.message ?? null;
}

/** Les choix que le contexte de l'emprise `e` pose : au rang qui suit son dernier ajout, chaque variante d'ajout, à sa
 *  valeur neuve (`variantesAChoisir`) posée comme l'emprise pose ses ajouts (`poseeSur`), avec le refus de sa règle
 *  (`refusDeLaPose`), sous le catalogue `cat` ; ceux du schéma ailleurs. */
const choixDe = (e: Emprise, cat: Catalogue): ChoixDuFormulaire => (chemin) =>
  chemin.length === 2 && chemin[0] === 'ajouts' && chemin[1] === (e.ajouts?.length ?? 0)
    ? variantesAChoisir(ajoutDEmpriseSchema, undefined, cat)!.map(({ valeur, libelle }) => {
      const posee = poseeSur(e, valeur as Ajout);
      return { valeur: posee, libelle, refus: refusDeLaPose(e, posee, cat) };
    })
    : undefined;

/** Le libellé de chaque type d'ajout, tiré du schéma de ses variantes, sous le catalogue `cat`. */
export const libellesDesAjouts = (cat: Catalogue): ReadonlyMap<string, string> =>
  new Map(variantesAChoisir(ajoutDEmpriseSchema, undefined, cat)!.map(({ valeur, libelle }) => [(valeur as Ajout).type, libelle]));

/** Ce dont un hôte tire les éléments du formulaire de l'emprise `e` (`elementsDuFormulaireTire`), sous le catalogue
 *  `cat` : ses champs décrits (`champsDuFormulaire`), sa donnée, le retrait de chaque champ, ses retraits déclarés, et
 *  les chemins des champs qu'il offre, hors desquels rien ne s'écrit. */
export function formulaireDEmprise(e: Emprise, cat: Catalogue) {
  const forme = formeDe(e);
  const choix = choixDe(e, cat);
  return {
    champs: champsDuFormulaire(forme, e, choix, SANS_SOURCE, cat), donnee: e, retire: retraitAuFormulaire(forme, e, choix, cat),
    retraits: forme.retraits, offerts: forme.champs,
  };
}

/** L'emprise `e` où `valeur` s'écrit au chemin `chemin` de son formulaire (`ecritureAuFormulaire`), sous le catalogue
 *  `cat`, ou son refus ; `valeur` absente retire le champ. */
export const ecritureDEmprise = (e: Emprise, chemin: readonly Segment[], valeur: unknown, cat: Catalogue): EcritureDeValeur<Emprise> =>
  ecritureAuFormulaire(formeDe(e), e, chemin, valeur, choixDe(e, cat), SANS_SOURCE, cat);

/** L'emprise `e` où l'élément de liste au chemin `chemin` de son formulaire passe avant le précédent
 *  (`monteeAuFormulaire`), sous le catalogue `cat`, ou son refus. */
export const monteeDEmprise = (e: Emprise, chemin: readonly Segment[], cat: Catalogue): EcritureDeValeur<Emprise> =>
  monteeAuFormulaire(formeDe(e), e, chemin, choixDe(e, cat), SANS_SOURCE, cat);

/** La maison NEUVE, modèle des nouveaux murs d'une ville sans maison modèle (`ModeleDeTrace`) : le style et le bâtisseur
 *  d'une emprise, chacun valeur neuve de son schéma (`valeurNeuveDe`), lus sous le catalogue `cat`. Le bâtisseur neuf
 *  est la première variante de son union, la maison marchande. */
export function empriseNeuve(cat: Catalogue): ModeleDeTrace {
  const forme = formeDEmprise.pick({ style: true, batisseur: true }).required();
  const lue = parserSousCatalogue(forme, valeurNeuveDe(forme, cat), cat);
  if (!lue.success) throw lue.error;
  return lue.data;
}
