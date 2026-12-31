/**
 * LE FORMULAIRE D'UNE EMPRISE tiré de son schéma (`empriseSchema`), hors de toute session d'édition : ce que l'Atelier
 * des villes règle d'une emprise, sur le patron du formulaire de l'atelier du Compendium (`formulaireDeLAtelier`). Il
 * offre l'identifiant, le libellé, la graine et les ajouts ; d'une maison marchande, ses valeurs
 * (`champsDesValeursDeMaison`), ses fenêtres tracées seules et le sens où elle penche ; d'une clôture, sa hauteur et ses teintes.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { auMillieme } from '../../lib/auMillieme';
import {
  ajoutDEmpriseSchema,
  champsDesValeursDeCloture,
  champsDesValeursDeMaison,
  empriseSchema,
  formeDEmprise,
} from '../../data/schemas/grammaire/bati';
import { encombrementDHabillage, estHabillageDeMur, seRecouvrent } from '../../data/schemas/grammaire/encombrementDesAjouts';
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
  maisonMarchande: [...Object.keys(champsDesValeursDeMaison), 'fenetresManuelles', 'devers', 'trousDuToit', 'ruine'],
  cloture: Object.keys(champsDesValeursDeCloture),
};

/** La forme du formulaire de l'emprise `e` : ses champs communs, puis ceux de son bâtisseur (`CHAMPS_DU_BATISSEUR`). */
function formeDe(e: Emprise): FormeDuFormulaire {
  const batisseur = (e.batisseur && CHAMPS_DU_BATISSEUR[e.batisseur.type]) ?? [];
  const champs: CheminsOfferts = [['id'], ['label'], ['graine'], ['ajouts'], ...batisseur.map((cle) => ['batisseur', cle])];
  return { noeud: empriseSchema, champs, retraits: [] };
}

/** Le pas des places essayées le long d'un mur (m), et les parts de sa taille qu'un habillage y prend tour à tour. */
const PAS_DE_POSE_M = 0.25, TAILLES_ESSAYEES = [1, 0.6, 0.35];

/** L'ajout neuf `a` posé comme l'emprise `e` pose ses ajouts (`empriseSchema`), sur une scène de `metresPerTile` mètres par
 *  case : une maison marchande, au repère de son premier côté qui n'est pas aveugle ; un habillage, à la place libre la
 *  plus proche du milieu d'un côté, sous le haut du mur, réduit si aucun ne le tient entier, une cabane au premier étage ; des parties du chantier, d'un côté qui n'en porte pas, réduites aux absentes. */
function poseeSur(e: Emprise, a: Ajout, metresPerTile: number): Ajout {
  const bati = e.batisseur;
  if (bati?.type !== 'maisonMarchande') return a;
  const cotes = e.contour.flatMap((_, rang) => e.cotesAveugles?.includes(rang) ? [] : [rang]);
  if (a.type === 'partiesDuChantier') {
    const chantiers = (e.ajouts ?? []).filter((x) => x.type === a.type);
    const cote = cotes.find((rang) => !chantiers.some((x) => x.cote === rang)) ?? -1;
    return { ...a, cote, parties: a.parties.filter((partie) => !chantiers.some((x) => x.parties.includes(partie))) };
  }
  if (!estHabillageDeMur(a)) return { ...a, cote: cotes[0] };
  const poses = (e.ajouts ?? []).filter(estHabillageDeMur);
  for (const part of 'w' in a && 'h' in a ? TAILLES_ESSAYEES : [1]) for (const cote of cotes) {
    const taille = part < 1 && 'w' in a && 'h' in a ? { ...a, w: auMillieme(a.w * part), h: auMillieme(a.h * part) } : a, { demi, bas, haut } = encombrementDHabillage(taille, bati);
    const descente = Math.min(Math.max(0, haut - bati.h), Math.max(0, bas));
    const p = e.contour[cote], q = e.contour[(cote + 1) % e.contour.length], bout = Math.hypot(q.x - p.x, q.y - p.y) * metresPerTile / 2 - demi;
    for (let k = 0; k * PAS_DE_POSE_M <= Math.max(0, bout); k++) for (const x of k ? [k * PAS_DE_POSE_M, -k * PAS_DE_POSE_M] : [0]) {
      const posee = { ...taille, cote, x, ...('y' in a && { y: a.type === 'cabane' ? bati.story : auMillieme(a.y - descente) }) };
      if (!poses.some((b) => seRecouvrent(posee, b, bati))) return posee;
    }
  }
  return { ...a, cote: cotes[0] };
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
 *  (`refusDeLaPose`), sous le catalogue `cat`, sur une scène de `metresPerTile` mètres par case ; ceux du schéma ailleurs. */
const choixDe = (e: Emprise, cat: Catalogue, metresPerTile: number): ChoixDuFormulaire => (chemin) =>
  chemin.length === 2 && chemin[0] === 'ajouts' && chemin[1] === (e.ajouts?.length ?? 0)
    ? variantesAChoisir(ajoutDEmpriseSchema, undefined, cat)!.map(({ valeur, libelle }) => {
      const posee = poseeSur(e, valeur as Ajout, metresPerTile);
      return { valeur: posee, libelle, refus: refusDeLaPose(e, posee, cat) };
    })
    : undefined;

/** Le libellé de chaque type d'ajout, tiré du schéma de ses variantes, sous le catalogue `cat`. */
export const libellesDesAjouts = (cat: Catalogue): ReadonlyMap<string, string> =>
  new Map(variantesAChoisir(ajoutDEmpriseSchema, undefined, cat)!.map(({ valeur, libelle }) => [(valeur as Ajout).type, libelle]));

/** Ce dont un hôte tire les éléments du formulaire de l'emprise `e` (`elementsDuFormulaireTire`), sous le catalogue
 *  `cat` : ses champs décrits (`champsDuFormulaire`), sa donnée, le retrait de chaque champ, ses retraits déclarés, et
 *  les chemins des champs qu'il offre, hors desquels rien ne s'écrit. */
export function formulaireDEmprise(e: Emprise, cat: Catalogue, metresPerTile: number) {
  const forme = formeDe(e);
  const choix = choixDe(e, cat, metresPerTile);
  return {
    champs: champsDuFormulaire(forme, e, choix, SANS_SOURCE, cat), donnee: e, retire: retraitAuFormulaire(forme, e, choix, cat),
    retraits: forme.retraits, offerts: forme.champs,
  };
}

/** L'emprise `e` où `valeur` s'écrit au chemin `chemin` de son formulaire (`ecritureAuFormulaire`), sous le catalogue
 *  `cat`, ou son refus ; `valeur` absente retire le champ. */
export const ecritureDEmprise = (e: Emprise, chemin: readonly Segment[], valeur: unknown, cat: Catalogue, metresPerTile: number): EcritureDeValeur<Emprise> =>
  ecritureAuFormulaire(formeDe(e), e, chemin, valeur, choixDe(e, cat, metresPerTile), SANS_SOURCE, cat);

/** L'emprise `e` où l'élément de liste au chemin `chemin` de son formulaire passe avant le précédent
 *  (`monteeAuFormulaire`), sous le catalogue `cat`, ou son refus. */
export const monteeDEmprise = (e: Emprise, chemin: readonly Segment[], cat: Catalogue, metresPerTile: number): EcritureDeValeur<Emprise> =>
  monteeAuFormulaire(formeDe(e), e, chemin, choixDe(e, cat, metresPerTile), SANS_SOURCE, cat);

/** La maison NEUVE, modèle des nouveaux murs d'une ville sans maison modèle (`ModeleDeTrace`) : le style et le bâtisseur
 *  d'une emprise, chacun valeur neuve de son schéma (`valeurNeuveDe`), lus sous le catalogue `cat`. Le bâtisseur neuf
 *  est la première variante de son union, la maison marchande. */
export function empriseNeuve(cat: Catalogue): ModeleDeTrace {
  const forme = formeDEmprise.pick({ style: true, batisseur: true }).required();
  const lue = parserSousCatalogue(forme, valeurNeuveDe(forme, cat), cat);
  if (!lue.success) throw lue.error;
  return lue.data;
}
