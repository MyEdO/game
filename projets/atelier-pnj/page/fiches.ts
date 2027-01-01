/** Ce que la page montre d'un personnage ou d'une liste, et ce qu'elle exporte. */
import {
  motsDuFiltre,
  pourLeFiltre,
  type ProjetDAtelier,
  type EncadreDAtelier,
  type SourceDeListe,
  type FicheLue,
} from '../../../hotes/pions/pageDAtelier';
import { parseRefKey } from '../../../src/noyau';
import {
  aidesDeCreation,
  bonusDEndurance,
  valeurDuPersonnage,
  sousTitreDOffice,
  editionDeLaRencontre,
  fauteLisible,
  ficheDeSceneDe,
  ficheDuPersonnage,
  catalogue,
  sceneEditee,
  type FicheDuPorteur,
  type SessionDEdition,
} from '../atelier';
import { sortsDuPersonnage } from '../magie';
import { faitsDuSort, termeDuCodex, type Complements, type Habillage } from '../../../src/hote/ficheDePnj';
import { cleDAide, ficheDeLAide, ficheDuCodex, piecesDArmure, type CleDuCodex } from '../listes';
import { ecrireLeDocument, type PnjGarde } from '../mesPnj';
import { type Atelier, rangOuvert, presenter, nomDe } from './tenue';
import { enregistrer, courant, selection } from './garde';

/** Le nombre de personnages gardés à partir duquel leur liste se filtre. */
export const SEUIL_DU_FILTRE = 8;

/** La fiche de l'entrée `cle` de la liste `liste` : celle d'un Niveau de la carrière que ses attributs nomment, d'une
 *  aide de création, d'une entrée de « Quel PNJ ? » (`pnj`, `arbreDesPnj`), ou de l'entrée du Compendium de la catégorie
 *  qu'ils nomment. */
export function ficheDeLaListe({ carriere, aide: estAide, codex }: SourceDeListe, cle: string) {
  if (carriere) return ficheDuCodex('careers', carriere, [Number(cle)]);
  const aide = estAide || codex === 'pnj' ? aidesDeCreation().find((x) => cleDAide(x) === cle) : undefined;
  if (aide) return ficheDeLAide(aide);
  if (codex === 'pnj') {
    const { id: source, spec: id } = parseRefKey(cle);
    return source === 'profil' ? ficheDuCodex('creatures', id!) : ficheDuCodex('careers', id!, [Number(source)]);
  }
  return codex ? ficheDuCodex(codex as CleDuCodex, cle) : undefined;
}

/** Ce que la fiche de `p` imprime autour de sa fiche. */
const habillageDe = (p: PnjGarde): Habillage => ({
  sousTitre: p.sousTitre || sousTitreDOffice(p.entite),
  ...(p.description ? { description: p.description } : {}),
  ...(p.apparenceDansLEncadre && p.apparence ? { apparence: p.apparence } : {}), ...(p.notesDansLEncadre && p.notes ? { notes: p.notes } : {}),
  ...(p.bourseDansLEncadre ? { bourse: true } : {}), ...(p.descriptions ? { descriptions: p.descriptions } : {}),
});

/** Ce que l'imprimé de `p`, de fiche `f`, lit hors de la fiche du noyau. MyEdO/game#5817 */
const complementsDe = (p: PnjGarde, f: FicheDuPorteur): Complements => {
  const b = bonusDEndurance(p.entite);
  const valeur = valeurDuPersonnage(p.entite);
  return {
    lire: (r) => termeDuCodex(r, catalogue()), faitsDuSort: (r) => faitsDuSort(r, catalogue()), ...(b === undefined ? {} : { bonusDEndurance: b }), ...(valeur === undefined ? {} : { valeur }), armures: piecesDArmure(f.possessions),
    listesDeSorts: sortsDuPersonnage(p.entite).listes.map((l) => ({ libelle: l.libelle, ids: l.connus })),
  };
};

/** L'imprimé de `p` : la fiche que rend le noyau, ou ses fautes. */
export const encadreDe = (p: PnjGarde): EncadreDAtelier => {
  const r = ficheDuPersonnage(p.entite);
  return 'fiche' in r ? { fiche: r.fiche, habillage: habillageDe(p), complements: complementsDe(p, r.fiche) } : { fautes: r.fautes.map((x) => fauteLisible(x)) };
};

/** La fiche en scène de `p` à sa chose `objet`, et ce que l'Atelier garde de lui. */
export const ficheEnSceneDe = ({ entite, description, apparence, notes }: PnjGarde, objet?: string): FicheLue =>
  ficheDeSceneDe(entite, [['Apparence', apparence], ['Description', description], ['Notes, pour vous seul', notes]].flatMap(([titre, texte]) => (titre && texte ? [{ titre, texte }] : [])), objet);

/** Mes personnages, chacun à son rang du document ; à partir de `SEUIL_DU_FILTRE`, filtrés par la recherche (nom,
 *  sous-titre, notes). MyEdO/game#5817 */
export function personnagesMontres(e: Atelier) {
  const ouvert = rangOuvert(e);
  const lignes = e.mes.map((p, rang) => ({ ...presenter(p), rang, notes: p.notes, ouvert: rang === ouvert, choisi: !!e.choisis?.has(rang) }));
  if (e.mes.length < SEUIL_DU_FILTRE) return lignes;
  const mots = motsDuFiltre(e.recherche);
  return lignes.filter((l) => {
    const texte = pourLeFiltre([l.nom, l.sousTitre, l.notes ?? ''].join(' '));
    return mots.every((m) => texte.includes(m));
  });
}

/** La scène de la rencontre `nom`, dont l'hôte montre le terrain, et ce que ses gestes en écrivent. */
export function rencontre(e: Atelier, nom: string): ReturnType<ProjetDAtelier['rencontre']> {
  const r = e.rencontres.find((x) => x.nom === nom)!;
  return {
    combat: r.combat,
    edition: (tenue) => (tenue && sceneEditee(tenue) === r.scene ? tenue : editionDeLaRencontre(r.nom, r.scene)),
    editer(s: SessionDEdition) {
      const scene = sceneEditee(s);
      if (scene === r.scene) return;
      e.pageDesRencontres.effacer(r.nom);
      r.scene = scene;
      enregistrer(e);
    },
  };
}

/** Le document à télécharger : les seuls personnages choisis, celui de la fiche ouverte, ou le document entier. */
export function exporter(e: Atelier, quoi: Parameters<ProjetDAtelier['exporter']>[0]) {
  if (quoi === 'tout') return { nom: 'Atelier des PNJ', contenu: ecrireLeDocument(e.mes, e.rencontres, e.ecartes) };
  const pnj = quoi === 'fiche' ? [courant(e)] : selection(e);
  return { nom: pnj.length === 1 ? nomDe(pnj[0].entite) : `Mes personnages (${pnj.length})`, contenu: ecrireLeDocument(pnj, []) };
}

/** L'acteur Foundry du PNJ courant, son encadré en biographie ; `undefined` s'il est refusé. MyEdO/game#7946 */
export async function exporterPourFoundry(e: Atelier) {
  const p = courant(e);
  const { acteurFoundry } = await import('../foundry');
  const h = habillageDe(p);
  const acteur = acteurFoundry(p.entite, { biographie: [h.sousTitre, p.apparence, h.description].flatMap((x) => (x ? [x] : [])), notes: p.notes });
  return acteur && { nom: `${acteur.name} (Foundry)`, contenu: JSON.stringify(acteur, null, 1) };
}
