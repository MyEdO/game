/** Les personnages de l'atelier en vue du gabarit `personnageDeScene`, leur saisie et leur fiche assemblées de primitives. Le projet
 *  fournit les valeurs, l'hôte choisit les blocs et leur ordre. MyEdO/game#5236, #5817, #7507, #7945 */
import * as catalogue from './catalogueDAtelier';
import * as dialogues from './dialoguesDAtelier';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { esc, plaque } from '../kit/kit';
import type { VueDuPersonnage } from '../kit/personnageDeScene';
import type { GesteDeScene } from '../kit/piecesDeScene';
import { champ, segments, type ReglageDePage } from '../kit/saisies';
import { ficheDuCatalogue, ficheEnHtml, type FicheDuCatalogue } from './ficheDePnj';
import type { FigureDAtelier } from './page';
import { entreeDuSignalement } from './signalement';
import {
  baseDeCreation, choix, choixDuDieu, entreesDuStatbloc, fautesDeSaisie, identiteDeCreation,
  optionsDeLaFiche, profilDeCreation, variation, type BaseDuPersonnage, type ListeDAtelier,
} from './saisieDAtelier';

export type FicheDAtelier = {
  fiche: Parameters<typeof ficheEnHtml>[0];
  habillage: Parameters<typeof ficheEnHtml>[1];
  complements: Parameters<typeof ficheEnHtml>[2];
};
export type EncadreDAtelier = FicheDAtelier | { fautes: string[] };
export type OptionsDAtelier = Parameters<typeof optionsDeLaFiche>[0];
export type DonneesDuCatalogue<K extends keyof typeof catalogue> = Parameters<(typeof catalogue)[K]>;
type Statbloc = Parameters<typeof entreesDuStatbloc>[0];
type Identite = Omit<Parameters<typeof identiteDeCreation>[0], 'peuple'> & { peuple?: DonneesDuCatalogue<'peuple'> };
type Magie = Omit<DonneesDuCatalogue<'magie'>[0], 'champDuDieu'> & { dieu?: Parameters<typeof choixDuDieu>[0] };

export type OngletDAtelier =
  | { onglet: 'origine'; modes: [string, string, string][]; mode: string; aReprendre: boolean; profil: BaseDuPersonnage;
      recapitulatif: (FicheDuCatalogue | undefined)[]; variation?: Parameters<typeof variation>; aides?: DonneesDuCatalogue<'aides'>; gabarits?: DonneesDuCatalogue<'gabarits'> }
  | { onglet: 'identite'; identite: Identite }
  | { onglet: 'caracteristiques'; grille?: DonneesDuCatalogue<'grille'> } & ({ statbloc: Statbloc } | { competences: DonneesDuCatalogue<'competences'> })
  | { onglet: 'talents'; carriere?: DonneesDuCatalogue<'talentsDeCarriere'>;
      mutations: DonneesDuCatalogue<'liste'> } & ({ statbloc: { talents: Statbloc; traits: Statbloc } }
      | { talents: DonneesDuCatalogue<'talents'>; traits?: DonneesDuCatalogue<'traits'> })
  | { onglet: 'equipement'; possessions: DonneesDuCatalogue<'possessions'>; bourse: DonneesDuCatalogue<'bourse'> }
  | { onglet: 'magie'; magie: Magie };

export type DialogueDAtelier =
  | { sorte: 'supprimer'; noms: readonly string[]; cible: 'selection' | 'fiche' }
  | { sorte: 'troupe'; troupe: Parameters<typeof dialogues.dialogueDeTroupe>[0] }
  | { sorte: 'imprimer' | 'copier'; texte: string }
  | { sorte: 'fichiers'; vide: boolean; theme: ReglageDePage }
  | { sorte: 'sortie' }
  | { sorte: 'fiche'; fiche?: FicheDuCatalogue };

export const encadreDAtelier = (f: EncadreDAtelier) => 'fautes' in f
  ? fautesDeSaisie(f.fautes) : ficheEnHtml(f.fiche, f.habillage, f.complements);

/** Le dialogue `d`, et sous son corps `message`, ce que l'atelier vient de dire. */
export const avecLeMessage = (d: dialogues.Dialogue, message: string): dialogues.Dialogue =>
  ({ ...d, corps: `${d.corps}<p class="message" role="status"${message ? '' : ' hidden'}>${esc(message)}</p>` });
export function dialogueDAtelier(d: DialogueDAtelier): dialogues.Dialogue {
  switch (d.sorte) {
    case 'supprimer': return dialogues.dialogueDeSuppression(d.noms, d.cible);
    case 'troupe': return dialogues.dialogueDeTroupe(d.troupe);
    case 'imprimer': return dialogues.dialogueDImpression(d.texte);
    case 'copier': return dialogues.dialogueDeCopie(d.texte);
    case 'fichiers': return dialogues.dialogueDesFichiers(d);
    case 'sortie': return dialogues.dialogueDeSortie();
    case 'fiche': return dialogues.dialogueDuCodex(d.fiche ? ficheDuCatalogue(d.fiche) : '');
  }
}

function saisieDAtelier(v: OngletDAtelier): string {
  switch (v.onglet) {
    case 'origine': return baseDeCreation(v.modes, v.mode, [
      v.aReprendre && plaque('Reprendre pas à pas', 'data-a="creer" data-k="reprise"', { titre: 'Rouvre les choix de sa création, étape par étape' }),
      profilDeCreation(v.profil), v.variation && variation(...v.variation),
      catalogue.recapitulatif(v.recapitulatif.map((f) => f ? ficheDuCatalogue(f) : '')),
      v.aides && catalogue.aides(...v.aides), v.gabarits && catalogue.gabarits(...v.gabarits),
    ].filter(Boolean).join(''));
    case 'identite': return identiteDeCreation({
      ...v.identite, peuple: v.identite.peuple ? catalogue.peuple(...v.identite.peuple) : '',
    });
    case 'caracteristiques': return [
      v.grille && catalogue.grille(...v.grille),
      'statbloc' in v ? entreesDuStatbloc(v.statbloc) : catalogue.competences(...v.competences),
    ].filter(Boolean).join('');
    case 'talents': return [
      'statbloc' in v ? entreesDuStatbloc(v.statbloc.talents) : catalogue.talents(...v.talents),
      v.carriere && catalogue.talentsDeCarriere(...v.carriere),
      'statbloc' in v ? entreesDuStatbloc(v.statbloc.traits) : v.traits && catalogue.traits(...v.traits),
      catalogue.liste(...v.mutations),
    ].join('');
    case 'equipement': return catalogue.possessions(...v.possessions) + catalogue.bourse(...v.bourse);
    case 'magie': return catalogue.magie({ ...v.magie, champDuDieu: v.magie.dieu ? choixDuDieu(v.magie.dieu) : '' });
  }
}

/** Ce que montre un personnage : son portrait et sa figurine, sous un id que lui seul porte sur la page ; `figure` absente d'une fiche fautive. */
interface Personnage { id: string; nom: string; sousTitre: string; valeur: string; figure?: Omit<FigureDAtelier, 'id'> }
/** Ce qu'une création pas à pas crée : un PNJ, un Personnage Joueur, ou le personnage affiché, repris. */
export type SorteDeCreation = 'pnj' | 'pj' | 'reprise';
export interface PersonnagesDAtelier {
  /** Les créations laissées en route, à reprendre. */
  laissees: readonly SorteDeCreation[];
  /** Les PNJ que « Quel PNJ ? » offre de prendre. MyEdO/game#6554 */
  offre: ListeDAtelier;
  total: number;
  /** Le personnage ouvert, s'il n'est pas gardé. */
  neuf?: Personnage;
  lignes: readonly (Personnage & { rang: number; notes?: string; ouvert: boolean; choisi: boolean })[];
  /** Le nombre de choisis, absent hors de la sélection. */
  choisis?: number;
  filtre?: { recherche: string; tris: readonly (readonly [string, string])[]; tri: string };
}
/** Le personnage ouvert : `neuve`, il n'est pas gardé ; `modifiee`, il a changé depuis l'ouverture de ses réglages. */
interface FicheOuverte extends Omit<Personnage, 'valeur' | 'sousTitre'> { neuve: boolean; duHasard: boolean; modifiee: boolean; encadre: EncadreDAtelier; options: Omit<OptionsDAtelier, 'ouvertes'> }
export interface DonneesDAtelier { personnages: number; rencontres: number; message: string; fiche?: FicheOuverte }
export type LieuDAtelier = 'personnages' | 'rencontres';

/** Les outils d'une page de l'atelier : l'autre lieu, ses fichiers et son thème, le signalement. */
export function outilsDeLAtelier(autre: LieuDAtelier): GesteDeScene[] {
  const aide = entreeDuSignalement();
  return [
    { nom: autre === 'rencontres' ? 'Rencontres' : 'Personnages', attrs: `data-a="lieu" data-k="${autre}"` },
    { nom: 'Fichiers et thème', attrs: 'data-a="fichiersEtTheme"' },
    { nom: aide.libelle, attrs: `data-geste="${esc(aide.id)}"` },
  ];
}

type Tous = Extract<VueDuPersonnage, { sorte: 'liste' }>;

/** La création pas à pas de `sorte` : l'ouvrir ; laissée en route, la reprendre ou recommencer. */
const pasAPas = (sorte: SorteDeCreation, [un, autre]: readonly [string, string], precision: string, laissee: boolean): Tous['naissances'][number][] => (laissee ? [
  { nom: `Reprendre ${un} en cours`, precision: 'Sa création, là où vous l’avez laissée.', attrs: `data-a="creer" data-k="${sorte}"` },
  { nom: `${autre}, étape par étape`, precision, attrs: `data-a="recreer" data-k="${sorte}"` },
] : [{ nom: `${un[0].toUpperCase()}${un.slice(1)}, étape par étape`, precision, attrs: `data-a="creer" data-k="${sorte}"` }]);

/** Ce qui se fait des choisis, fermé tant qu'aucun ne l'est. */
function selection(n: number): NonNullable<Tous['choix']> {
  const fermee = n ? null : 'Choisissez d’abord un personnage.';
  return {
    dit: `${n} choisi${n > 1 ? 's' : ''}`,
    gestes: ([['Imprimer', 'imprimerLaSelection'], ['Exporter', 'exporterLaSelection'], ['Copier le texte', 'copierTexteLaSelection'], ['Copier pour Word', 'copierPourWordLaSelection'], ['Supprimer', 'supprimerLaSelection']] as const)
      .map(([nom, a]) => ({ nom, attrs: `data-a="${a}"`, fermee })),
    appel: { nom: 'Ajouter à une rencontre', attrs: 'data-a="dansUneRencontre" data-k="selection"', fermee },
  };
}

/** Tous les personnages : d'où un neuf naît, et ceux qu'on garde. Le geste d'une ligne cible son rang dans le document, y compris après filtrage et
 *  tri ; il ouvre le personnage, ou le choisit pendant la sélection. */
export function tousEnScene({ offre, laissees, total, neuf, lignes, choisis, filtre }: PersonnagesDAtelier): VueDuPersonnage {
  const enSelection = choisis !== undefined;
  const montres = [
    ...(neuf && !enSelection ? [{ ...neuf, precision: 'Pas encore gardé', attrs: 'data-a="ouvrir"', courant: true }] : []),
    ...lignes.map(({ rang, ouvert, choisi, notes, sousTitre, ...p }) => ({
      ...p, precision: sousTitre, attrs: `data-a="${enSelection ? 'choisir' : 'ouvrir'}" data-i="${rang}"`, courant: ouvert && !enSelection,
      ...(enSelection ? { choisi } : {}), ...(notes ? { bulle: coupeAuMot(notes, 80) } : {}),
    })),
  ];
  return {
    sorte: 'liste', outils: outilsDeLAtelier('rencontres'),
    recherche: choix('', 'data-a="quelPnj" data-codex="pnj" aria-label="Chercher un personnage du jeu"', offre, undefined, 'Un garde, un prêtre, un gobelin…'),
    naissances: [
      ...pasAPas('pnj', ['un PNJ', 'Un autre PNJ'], 'Vous choisissez son espèce, sa carrière, ses caractéristiques…', laissees.includes('pnj')),
      ...pasAPas('pj', ['un personnage de joueur', 'Un autre personnage de joueur'], 'Comme à la table, avec Destin et Résilience.', laissees.includes('pj')),
      { nom: 'Une fiche vierge', precision: 'Vous remplissez tout à la main.', attrs: 'data-a="partirDeRien"' },
    ],
    hasard: { nom: 'Au hasard', precision: 'Espèce, carrière, Niveau et nom, tirés d’un coup.', attrs: 'data-a="auHasard"' },
    titre: total ? `Mes personnages (${total})` : 'Mes personnages',
    tete: !total ? [] : enSelection ? [
      lignes.every((l) => l.choisi) ? { nom: 'Tout laisser', attrs: 'data-a="aucunChoisir"' } : { nom: 'Tout choisir', attrs: 'data-a="toutChoisir"' }, { nom: 'Fini', attrs: 'data-a="finirDeChoisir"' },
    ] : [{ nom: 'Choisir plusieurs', attrs: 'data-a="choisirPlusieurs"' }],
    filtre: filtre ? `<div class="barre">${champ('', 'data-a="recherche" aria-label="Filtrer mes personnages"', { valeur: filtre.recherche, attente: 'Nom, carrière, note…' })}${
      segments(filtre.tris.map(([k, n]) => [k, esc(n)] as const), filtre.tri, 'data-a="tri"')}</div>` : '',
    personnages: montres,
    vide: !total ? 'Aucun personnage gardé. Cherchez-en un, ou tirez-le au hasard, puis « Garder » : tout reste dans ce navigateur.' : montres.length ? '' : 'Aucun personnage ne répond à cette recherche.',
    ...(enSelection ? { choix: selection(choisis) } : {}),
  };
}

const ficheMontree = ({ id, encadre, options }: FicheOuverte, ouvertes: boolean) =>
  ({ cle: id, html: `<div class="fiche">${encadreDAtelier(encadre)}</div>${optionsDeLaFiche({ ...options, ouvertes })}` });

/** Le personnage ouvert, gardé ou neuf : sa fiche, et ce qui se fait de lui. */
export function ouvertEnScene(f: FicheOuverte, optionsOuvertes: boolean): VueDuPersonnage {
  const { id, nom, neuve, duHasard } = f;
  return {
    sorte: 'ouvert', id, nom, fiche: ficheMontree(f, optionsOuvertes),
    outils: [
      { nom: 'Tous les personnages', attrs: 'data-a="liste"' }, { nom: 'Rencontres', attrs: 'data-a="lieu" data-k="rencontres"' },
      ...(neuve ? [] : [{ nom: 'Supprimer', attrs: 'data-a="supprimer"' }]),
    ],
    gestes: [
      { nom: 'Modifier', precision: 'Son nom, son profil, son équipement, ses sorts.', attrs: 'data-a="modifier"' },
      ...(duHasard ? [{ nom: 'Tirer un autre', precision: 'Un cadenas, dans Modifier, garde un trait.', attrs: 'data-a="unAutre"' }] : []),
      { nom: 'Garder en troupe…', precision: 'Plusieurs d’un coup, aux noms et profils variés.', attrs: 'data-a="troupe"' },
      { nom: 'Imprimer ou copier…', precision: 'Sur papier, en texte, dans Word ou Foundry.', attrs: 'data-a="sortirLaFiche"' },
    ],
    appel: neuve ? { nom: 'Garder', precision: 'Il rejoint vos personnages, dans ce navigateur.', attrs: 'data-a="garder"' }
      : { nom: 'Ajouter à une rencontre', precision: 'Chez les alliés ou les adversaires.', attrs: 'data-a="dansUneRencontre" data-k="fiche"' },
  };
}

/** Les réglages du personnage ouvert, sur un de leurs onglets, à côté de sa fiche. */
export function reglagesEnScene(f: FicheOuverte, onglets: readonly [OngletDAtelier['onglet'], string][], saisie: OngletDAtelier, optionsOuvertes: boolean): VueDuPersonnage {
  return {
    sorte: 'reglages', nom: `Modifier ${f.nom}`, fiche: ficheMontree(f, optionsOuvertes),
    outils: [{ nom: 'Annuler les changements', attrs: 'data-a="annulerLesChangements"', fermee: f.modifiee ? null : 'Rien n’a changé.' }],
    onglets: onglets.map(([k, nom]) => ({ nom, tenue: k === saisie.onglet, attrs: `data-a="onglet" data-k="${k}"` })),
    saisie: { cle: `${f.id} ${saisie.onglet}`, html: saisieDAtelier(saisie) },
    appel: { nom: 'Terminé', precision: f.neuve ? 'Retour à sa fiche, où le garder.' : 'Tout est déjà gardé.', attrs: 'data-a="terminer"' },
  };
}
