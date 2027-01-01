/** Les personnages de l'atelier en vue du gabarit `personnageDeScene`, leur saisie et leur fiche assemblées de primitives. Le projet
 *  fournit les valeurs, l'hôte choisit les blocs et leur ordre. MyEdO/game#5236, #5817, #7507, #7945 */
import * as catalogue from './catalogueDAtelier';
import * as dialogues from './dialoguesDAtelier';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { esc, plaque } from '../kit/kit';
import type { VueDeLaFiche } from '../kit/ficheDeScene';
import type { CreationAMener } from './creationDAtelier';
import type { VueDuPersonnage } from '../kit/personnageDeScene';
import type { GesteDeScene } from '../kit/piecesDeScene';
import { champ, type ReglageDePage } from '../kit/saisies';
import { ficheSurPapier } from './ficheDePnj';
import type { FigureDAtelier } from './page';
import { entreeDuSignalement } from './signalement';
import {
  baseDeCreation, choix, choixDuDieu, entreesDuStatbloc, fautesDeSaisie, identiteDeCreation,
  profilDeCreation, variation, type BaseDuPersonnage, type ListeDAtelier,
} from './saisieDAtelier';
import { pluriel } from '../../src/i18n';

/** Ce qui s'imprime et se copie d'un personnage. */
export type FicheDAtelier = Record<'fiche', Parameters<typeof ficheSurPapier>[0]> & { habillage: Parameters<typeof ficheSurPapier>[1]; complements: Parameters<typeof ficheSurPapier>[2] };
export type EncadreDAtelier = FicheDAtelier | { fautes: string[] };
export type DonneesDuCatalogue<K extends keyof typeof catalogue> = Parameters<(typeof catalogue)[K]>;
type Statbloc = Parameters<typeof entreesDuStatbloc>[0];
type Identite = Omit<Parameters<typeof identiteDeCreation>[0], 'peuple'> & { peuple?: DonneesDuCatalogue<'peuple'> };
type Magie = Omit<DonneesDuCatalogue<'magie'>[0], 'champDuDieu'> & { dieu?: Parameters<typeof choixDuDieu>[0] };

export type OngletDAtelier =
  | { onglet: 'origine'; modes: [string, string, string][]; mode: string; aReprendre: boolean; profil: BaseDuPersonnage; variation?: Parameters<typeof variation>; aides?: DonneesDuCatalogue<'aides'>; gabarits?: DonneesDuCatalogue<'gabarits'> }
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
  | { sorte: 'sortie'; encadre: EncadreDAtelier; options: Parameters<typeof dialogues.dialogueDeSortie>[1] };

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
    case 'sortie': return dialogues.dialogueDeSortie('fautes' in d.encadre ? fautesDeSaisie(d.encadre.fautes) : ficheSurPapier(d.encadre.fiche, d.encadre.habillage, d.encadre.complements), d.options);
  }
}

function saisieDAtelier(v: OngletDAtelier): string {
  switch (v.onglet) {
    case 'origine': return baseDeCreation(v.modes, v.mode, [
      v.aReprendre && plaque('Reprendre pas à pas', 'data-a="creer" data-k="reprise"', { titre: 'Rouvre les choix de sa création, étape par étape' }),
      profilDeCreation(v.profil), v.variation && variation(...v.variation),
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
/** Une création laissée en route : le brouillon d'où elle est partie, celui où elle en est, et l'étape montrée. */
export type CreationLaissee = Record<'depart' | 'brouillon', CreationAMener['brouillon']> & Required<Pick<CreationAMener, 'page'>>;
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
  /** Ce que cherche leur filtre, absent tant qu'ils sont peu. */
  recherche?: string;
}
/** Le personnage ouvert : `neuve`, il n'est pas gardé ; `modifiee`, il a changé depuis l'ouverture de ses réglages. */
interface FicheOuverte extends Personnage { neuve: boolean; duHasard: boolean; modifiee: boolean; lire: (objet?: string) => FicheLue }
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
    dit: `${n} choisi${pluriel(n)}`,
    gestes: ([['Imprimer', 'imprimerLaSelection'], ['Copier', 'copierLaSelection'], ['Exporter', 'exporterLaSelection'], ['Supprimer', 'supprimerLaSelection']] as const)
      .map(([nom, a]) => ({ nom, attrs: `data-a="${a}"`, fermee })),
    appel: { nom: 'Ajouter à une rencontre', attrs: 'data-a="dansUneRencontre" data-k="selection"', fermee },
  };
}

/** `p` debout, comme un membre d'une compagnie. */
const enPied = ({ id, nom, sousTitre, figure }: Personnage) => ({ id, nom, qui: sousTitre, etats: figure ? [] : ['À corriger'] });
/** Tous les personnages : d'où un neuf naît, et ceux qu'on garde. Le geste d'une ligne cible son rang dans le document, y compris après filtrage et
 *  tri ; il ouvre le personnage, ou le choisit pendant la sélection. */
export function tousEnScene({ offre, laissees, total, neuf, lignes, choisis, recherche }: PersonnagesDAtelier): VueDuPersonnage {
  const enSelection = choisis !== undefined;
  const montres = [
    ...(neuf && !enSelection ? [{ ...enPied(neuf), etats: ['Pas encore gardé'], attrs: 'data-a="ouvrir"', courant: true }] : []),
    ...lignes.map(({ rang, ouvert, choisi, notes, ...p }) => ({
      ...enPied(p), attrs: `data-a="${enSelection ? 'choisir' : 'ouvrir'}" data-i="${rang}"`, courant: ouvert && !enSelection,
      ...(enSelection ? { choisi } : {}), ...(notes ? { bulle: coupeAuMot(notes, 80) } : {}),
    })),
  ];
  return {
    sorte: 'liste', outils: outilsDeLAtelier('rencontres'),
    recherche: choix('', 'data-a="quelPnj" data-codex="pnj" aria-label="Chercher un personnage du jeu"', offre, undefined, 'Un garde, un prêtre, un gobelin…'),
    naissances: [
      ...pasAPas('pnj', ['un PNJ', 'Un autre PNJ'], 'Espèce, carrière, caractéristiques…', laissees.includes('pnj')),
      ...pasAPas('pj', ['un personnage de joueur', 'Un autre personnage de joueur'], 'Comme à la table, avec Destin et Résilience.', laissees.includes('pj')),
      { nom: 'Une fiche vierge', precision: 'Vous remplissez tout à la main.', attrs: 'data-a="partirDeRien"' },
    ],
    hasard: { nom: 'Au hasard', precision: 'Un personnage complet, tiré d’un coup.', attrs: 'data-a="auHasard"' },
    titre: total ? `Mes personnages (${total})` : 'Mes personnages',
    tete: !total ? [] : enSelection ? [
      lignes.every((l) => l.choisi) ? { nom: 'Tout laisser', attrs: 'data-a="aucunChoisir"' } : { nom: 'Tout choisir', attrs: 'data-a="toutChoisir"' }, { nom: 'Fini', attrs: 'data-a="finirDeChoisir"' },
    ] : [{ nom: 'Choisir plusieurs', attrs: 'data-a="choisirPlusieurs"' }],
    filtre: recherche === undefined ? '' : champ('', 'data-a="recherche" aria-label="Filtrer mes personnages"', { valeur: recherche, attente: 'Nom, carrière, note…' }),
    personnages: montres,
    vide: !total ? 'Aucun personnage gardé. Cherchez-en un, ou tirez-le au hasard, puis « Garder » : tout reste dans ce navigateur.' : montres.length ? '' : 'Aucun personnage ne répond à cette recherche.',
    ...(enSelection ? { choix: selection(choisis) } : {}),
  };
}

/** La fiche d'un personnage ouverte à une chose, ou les fautes qui l'empêchent de se lire. */
export type FicheLue = Pick<VueDeLaFiche, 'zones' | 'scene'> | { fautes: readonly string[] };
/** Où la page tient cette fiche : son onglet, la chose qu'elle ouvre à droite, pressée ou d'office. */
type Regard = Pick<VueDeLaFiche, 'onglet' | 'objet' | 'pressee'>;
type Fiche = Extract<VueDuPersonnage, { sorte: 'fiche' }>;
const ficheEnVue = (lue: FicheLue, regard: Regard): Fiche['fiche'] =>
  'fautes' in lue ? { fautes: fautesDeSaisie(lue.fautes) } : { ...lue, ...regard, deroule: '' };
/** Ce qui se lit sous le nom d'un personnage, et ce qu'en explique le survol. */
const sousLeNom = ({ sousTitre, valeur }: Pick<Personnage, 'sousTitre' | 'valeur'>) => ({
  sous: [sousTitre, valeur && `Force au combat ${valeur} PX`].filter(Boolean).join(' · '),
  aide: valeur && 'Estimée sur ses Caractéristiques, ses Traits et sa Taille, en points d’expérience. Pour savoir si un combat est équilibré, lancez l’essai depuis Rencontres.',
});

/** Le personnage ouvert, gardé ou neuf : sa fiche, et ce qui se fait de lui. */
export function ouvertEnScene(f: FicheOuverte, lue: FicheLue, regard: Regard): VueDuPersonnage {
  return {
    sorte: 'fiche', nom: f.nom, ...sousLeNom(f), fiche: ficheEnVue(lue, regard),
    outils: [
      { nom: 'Personnages', attrs: 'data-a="liste"' }, { nom: 'Modifier', attrs: 'data-a="modifier"' },
      ...(f.duHasard ? [{ nom: 'Tirer un autre', attrs: 'data-a="unAutre"' }] : []),
      { nom: 'En troupe…', attrs: 'data-a="troupe"' }, { nom: 'Imprimer ou envoyer…', attrs: 'data-a="sortirLaFiche"' },
      ...(f.neuve ? [] : [{ nom: 'Supprimer', attrs: 'data-a="supprimer"' }]),
    ],
    appel: f.neuve ? { nom: 'Garder ce personnage', attrs: 'data-a="garder"' } : { nom: 'Ajouter à une rencontre', attrs: 'data-a="dansUneRencontre" data-k="fiche"' },
  };
}

/** Les réglages du personnage ouvert, sur un de leurs onglets, sous les fautes qui empêchent de lire sa fiche. */
export function reglagesEnScene(f: FicheOuverte, onglets: readonly [OngletDAtelier['onglet'], string][], saisie: OngletDAtelier): VueDuPersonnage {
  const lue = f.lire();
  return {
    sorte: 'reglages', id: f.id, nom: f.nom, ...sousLeNom(f),
    outils: [{ nom: 'Annuler les changements', attrs: 'data-a="annulerLesChangements"', fermee: f.modifiee ? null : 'Rien n’a changé.' }],
    appel: { nom: 'Voir la fiche', precision: f.neuve ? 'Elle reste à garder.' : 'Chaque changement est déjà gardé.', attrs: 'data-a="terminer"' },
    onglets: onglets.map(([k, nom]) => ({ nom, tenue: k === saisie.onglet, attrs: `data-a="onglet" data-k="${k}"` })), cle: `${f.id} ${saisie.onglet}`,
    html: ('fautes' in lue ? fautesDeSaisie(lue.fautes) : '') + saisieDAtelier(saisie),
  };
}

/** Un membre d'une rencontre, dont on regarde la fiche ; `camp`, celui qu'il rejoint d'un geste. */
export interface MembreRegarde extends Personnage { nombre: number; enFace: 'groupe' | 'ennemis'; lire: (objet?: string) => FicheLue }
export const membreEnScene = (m: MembreRegarde, lue: FicheLue, regard: Regard): VueDuPersonnage => ({
  sorte: 'fiche', nom: `${m.nom}${m.nombre > 1 ? ` ×${m.nombre}` : ''}`, ...sousLeNom(m), fiche: ficheEnVue(lue, regard),
  outils: [{ nom: `Passer chez les ${m.enFace === 'groupe' ? 'alliés' : 'adversaires'}`, attrs: `data-a="passerEnFace" data-k="${m.enFace}" data-id="${esc(m.id)}"` }],
  appel: { nom: 'Revenir à la rencontre', attrs: 'data-a="quitterLaFiche"' },
});
