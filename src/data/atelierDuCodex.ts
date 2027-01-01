/**
 * Atelier du Codex, TRANSACTIONS (#3059, #4020, #5081) : l'enregistrement et la suppression d'une entrée se décident
 * sur une bibliothèque candidate en valeur, jugée sous son catalogue composé ; rien n'est posé. L'hôte écrit le texte au
 * disque, puis, l'écriture confirmée, pose l'écriture à la base vivante (`poserALaBaseVivante`, fossile 10, #4919) et
 * remplace sa bibliothèque par la candidate. Sous le livre d'un projet, c'est lui seul qu'elle écrit (#5218). Les lectures
 * pures sont dans `schemas/catalogue/atelier.ts`.
 */
import { datasetObjectFile, setDataset, setEnTete, setObjectDataset, type DatasetKey, type ObjectDatasetKey } from './overrides';
import { pasDeLaSuite, suivreLeChemin, type PasResolu } from './schemas/grammaire/cle-d-espace';
import { bibliothequeDe, documentsDe, type Catalogue } from './schemas/catalogue/catalogue';
import { composerLaComposition, refusDuDocumentEtDeSesLecteurs, texteDuRefus, type Livre } from './schemas/catalogue/composition';
import { versDisque } from './schemas/grammaire/prose';
import { serialiserLaComposition, serializeDataset } from './schemas/serialize';
import {
  cheminDeLaCategorie,
  designations,
  editableDataset,
  editableObjectDataset,
  entreesDeLaCategorie,
  refusHorsDuLivre,
  validateEntry,
  type EcritureDEnTete,
  type PaquetLu,
} from './schemas/catalogue/atelier';
import { estObjet } from '../lib/objet.mjs';

type Entry = Record<string, unknown>;
type Bibliotheque = Readonly<Record<string, unknown>>;

/** Issue d'une transaction : la bibliothèque candidate, le fichier du dataset, sa source entière sérialisée après elle et
 *  avant elle, et la pose de l'écriture à la base vivante, que l'hôte joue après la confirmation disque ; ou les refus.
 *  `livre` : celui du projet après elle, quand c'est lui qu'elle écrit, la bibliothèque gardée. */
export type Enregistrement =
  | { ok: true; bibliotheque: Bibliotheque; fichier: string; texte: string; avant: string; poserALaBaseVivante: () => void; livre?: Livre }
  | { ok: false; erreurs: string[] };

/** `racine`, copiée le long de `chemin`, la valeur au bout remplacée par `f` de l'ancienne : les nœuds hors du chemin
 *  sont partagés. */
function avecAuChemin(racine: unknown, chemin: readonly PasResolu[], f: (v: unknown) => unknown): unknown {
  if (!chemin.length) return f(racine);
  const [pas, ...reste] = chemin;
  if ('champ' in pas) {
    const objet = racine as Entry;
    return { ...objet, [pas.champ]: avecAuChemin(objet[pas.champ], reste, f) };
  }
  return (racine as unknown[]).map((el) => (estObjet(el) && el[pas.par] === pas.cle ? avecAuChemin(el, reste, f) : el));
}

/** Compose la bibliothèque `candidate` sous la composition de `cat` (`composerLaComposition`, dont les refus sont ceux de
 *  la mutation), puis valide la racine écrite de `fichier` et celles des schémas qui lisent son catalogue. */
function validerMutation(fichier: string, candidate: Bibliotheque, cat: Catalogue): string | null {
  const composee = composerLaComposition(candidate, cat.composition);
  if (!composee.ok) return composee.refus.map(texteDuRefus).join('\n');
  return refusDuDocumentEtDeSesLecteurs(fichier, candidate, composee.catalogue)?.message ?? null;
}

/** La transaction qui remplace la racine de `fichier` de la bibliothèque de `cat` par `racine` : refusée par
 *  `validerMutation`, sinon la bibliothèque candidate, les textes disque d'après et d'avant, et la pose `poser`. */
function transaction(fichier: string, racine: unknown, cat: Catalogue, poser: (candidate: Bibliotheque) => void): Enregistrement {
  const bib = bibliothequeDe(cat);
  const candidate = { ...bib, [fichier]: racine };
  const refus = validerMutation(fichier, candidate, cat);
  if (refus) return { ok: false, erreurs: refus.split('\n') };
  return {
    ok: true,
    bibliotheque: candidate,
    fichier,
    texte: serializeDataset(versDisque(racine)),
    avant: serializeDataset(versDisque(bib[fichier])),
    poserALaBaseVivante: () => poser(candidate),
  };
}

/** La transaction qui pose la collection `apres` du dataset-liste de `categoryKey`, et les écritures d'en-tête
 *  `enTete`, dans la bibliothèque de `cat`. */
function transactionDeLaListe(categoryKey: string, apres: readonly Entry[], enTete: readonly EcritureDEnTete[], cat: Catalogue): Enregistrement {
  const ds = editableDataset(categoryKey) as DatasetKey;
  const { fichier, chemin } = cheminDeLaCategorie(categoryKey, bibliothequeDe(cat));
  const avecEnTete = enTete.reduce((r, { ancetre, champ, valeur }) => avecAuChemin(r, chemin.slice(0, pasDeLaSuite(ancetre).length), (noeud) => {
    const { [champ]: _retire, ...reste } = noeud as Entry;
    return valeur === undefined ? reste : { ...reste, [champ]: valeur };
  }), bibliothequeDe(cat)[fichier]);
  const racine = avecAuChemin(avecEnTete, chemin, () => apres);
  return transaction(fichier, racine, cat, (candidate) => {
    setEnTete(ds, enTete);
    setDataset(ds, suivreLeChemin(candidate[fichier], chemin) as never);
  });
}

/** Le fichier de la composition d'un projet, dans son dossier : ce qu'elle change à la base, et son livre. */
const FICHIER_DE_LA_COMPOSITION = 'composition.json';

/** La transaction qui écrit `entry` au livre `livre` de la composition de `cat`, au rang `index` de la catégorie
 *  `categoryKey` parmi les documents de `cat` (`-1` l'ajoute, sans `entry` l'en retire) : refusée hors du livre
 *  (`refusHorsDuLivre`), ou par la composition du livre candidat (`composerLaComposition`). MyEdO/game#5218 */
function transactionDuLivre(categoryKey: string, index: number, entry: Entry | undefined, livre: Livre, cat: Catalogue): Enregistrement {
  const hors = refusHorsDuLivre(categoryKey, index, cat);
  if (hors) return { ok: false, erreurs: [hors] };
  const bibliotheque = bibliothequeDe(cat);
  const { fichier } = cheminDeLaCategorie(categoryKey, bibliotheque);
  const { [fichier]: siennes = [], ...autres } = livre;
  const rang = index - entreesDeLaCategorie(categoryKey, bibliotheque).length;
  const apres = index < 0 ? [...siennes, entry] : siennes.flatMap((e, i) => (i !== rang ? [e] : entry ? [entry] : []));
  const candidat: Livre = apres.length ? { ...livre, [fichier]: apres } : autres;
  const composee = composerLaComposition(bibliotheque, { ...cat.composition, livre: candidat });
  const texteDe = (l: Livre) => serialiserLaComposition(versDisque({ modifications: cat.composition.modifications, livre: l }));
  if (!composee.ok) return { ok: false, erreurs: composee.refus.map(texteDuRefus) };
  return {
    ok: true,
    bibliotheque,
    livre: candidat,
    fichier: FICHIER_DE_LA_COMPOSITION,
    texte: texteDe(candidat),
    avant: texteDe(livre),
    poserALaBaseVivante: () => {},
  };
}

/**
 * Enregistre `entry` dans le dataset de `categoryKey` de la bibliothèque de `cat` (#176, #1530) : à la position `index`
 * d'un dataset-liste (`-1` l'ajoute), en remplacement d'un dataset-objet ; `enTete` écrit des champs de l'EN-TÊTE de
 * sa collection (#1667) dans la MÊME transaction. Refuse une entrée que `validateEntry` refuse ; sinon juge la
 * bibliothèque candidate (`validerMutation`). Le texte rendu est la forme disque de la source entière. Sous le livre d'un
 * projet, l'écrit à ce livre (`transactionDuLivre`).
 */
export function enregistrerEntree(categoryKey: string, entry: Entry, index: number, enTete: readonly EcritureDEnTete[], cat: Catalogue): Enregistrement {
  const { livre } = cat.composition;
  const obj = editableObjectDataset(categoryKey);
  if (obj && !livre) {
    const ds = obj.ds as ObjectDatasetKey;
    return transaction(datasetObjectFile(ds), entry, cat, (candidate) => setObjectDataset(ds, structuredClone(candidate[datasetObjectFile(ds)]) as never));
  }
  const erreurs = validateEntry(categoryKey, entry, index, cat);
  if (erreurs.length) return { ok: false, erreurs };
  if (livre) return transactionDuLivre(categoryKey, index, entry, livre, cat);
  const entries = entreesDeLaCategorie(categoryKey, bibliothequeDe(cat));
  const apres = index < 0 ? [...entries, entry] : entries.map((x, i) => (i === index ? entry : x));
  return transactionDeLaListe(categoryKey, apres, enTete, cat);
}

/**
 * Retire l'entrée au rang `index` du dataset-liste de `categoryKey` de la bibliothèque de `cat` (#4020), même
 * transaction qu'`enregistrerEntree` : refuse une entrée que d'autres désignent (`designations`, sur les paquets
 * `paquets`, sous `cat`), ou une catégorie qui n'est pas un dataset-liste ; sinon juge la bibliothèque candidate.
 */
export function supprimerEntree(categoryKey: string, index: number, paquets: readonly PaquetLu[], cat: Catalogue): Enregistrement {
  if (!editableDataset(categoryKey)) return { ok: false, erreurs: [`« ${categoryKey} » n’est pas une liste d’entrées : rien ne s’y supprime`] };
  const { livre } = cat.composition;
  const entries = entreesDeLaCategorie(categoryKey, documentsDe(cat));
  const entree = entries[index];
  if (!entree) return { ok: false, erreurs: [`aucune entrée au rang ${index}`] };
  const designee = typeof entree.id === 'string' ? designations(categoryKey, entree.id, paquets, cat) : [];
  if (designee.length) return { ok: false, erreurs: designee.map((d) => `désignée par ${d}`) };
  if (livre) return transactionDuLivre(categoryKey, index, undefined, livre, cat);
  return transactionDeLaListe(categoryKey, entries.filter((_, i) => i !== index), [], cat);
}
