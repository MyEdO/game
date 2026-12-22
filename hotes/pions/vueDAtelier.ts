/** La vue de l'atelier au gabarit du kit, ses deux corps assemblés de primitives. Le projet fournit les valeurs,
 *  l'hôte choisit les blocs et leur ordre. MyEdO/game#5236, #5817, #7507 */
import * as catalogue from './catalogueDAtelier';
import * as dialogues from './dialoguesDAtelier';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import type { GesteDeLAtelier, VueDeLAtelier } from '../kit/atelier';
import { menuDeGestes } from '../kit/ecran';
import { esc, plaque } from '../kit/kit';
import { filet, ligneDeListe } from '../kit/listes';
import { caseACocher, champ, segments } from '../kit/saisies';
import { glose, pluriel, rubrique } from '../kit/textes';
import { ficheDuCatalogue, ficheEnHtml, type FicheDuCatalogue } from './ficheDePnj';
import {
  baseDeCreation, bloc, choix, choixDuDieu, COCHE, entreesDuStatbloc, fautesDeSaisie, identiteDeCreation,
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
  | { sorte: 'fiche'; fiche?: FicheDuCatalogue };

export const encadreDAtelier = (f: EncadreDAtelier) => 'fautes' in f
  ? fautesDeSaisie(f.fautes) : ficheEnHtml(f.fiche, f.habillage, f.complements);

/** Le dialogue ouvert `d`, et sous lui `message`, ce que l'atelier vient de dire. */
export function dialogueDAtelier(d: DialogueDAtelier | undefined, message: string): dialogues.Dialogue | undefined {
  if (!d) return undefined;
  const ouvert = dialogueOuvert(d);
  return { ...ouvert, corps: `${ouvert.corps}<p class="message" role="status"${message ? '' : ' hidden'}>${esc(message)}</p>` };
}
function dialogueOuvert(d: DialogueDAtelier): dialogues.Dialogue {
  switch (d.sorte) {
    case 'supprimer': return dialogues.dialogueDeSuppression(d.noms, d.cible);
    case 'troupe': return dialogues.dialogueDeTroupe(d.troupe);
    case 'imprimer': return dialogues.dialogueDImpression(d.texte);
    case 'copier': return dialogues.dialogueDeCopie(d.texte);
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

const petite = { taille: 'petite' } as const;
interface Personnage { nom: string; sousTitre: string; valeur: string }
export interface PersonnagesDAtelier {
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

const nouveauPersonnage = (offre: ListeDAtelier) => bloc('Nouveau personnage', [
  choix('', 'data-a="quelPnj" data-codex="pnj"', offre, undefined, 'Un garde, un prêtre, un gobelin…'),
  `<div class="barre">${plaque('Au hasard', 'data-a="auHasard"', { ...petite, titre: 'Tire l’espèce, la carrière, le Niveau et le nom' })}${
    plaque('PNJ pas à pas', 'data-a="creer" data-k="pnj"', { ...petite, titre: 'Espèce, carrière, caractéristiques… une étape après l’autre' })}${
    plaque('PJ pas à pas', 'data-a="creer" data-k="pj"', { ...petite, titre: 'Comme à la table, avec Destin et Résilience' })}${
    plaque('Partir de rien', 'data-a="partirDeRien"', { ...petite, titre: 'Une fiche vierge, à remplir à la main' })}</div>`,
]);

/** Les lignes de Mes personnages : chacune ouvre le sien, ou le choisit pendant la sélection. Le geste cible le rang dans
 *  le document, y compris après filtrage et tri. */
function lignesDesPersonnages({ total, neuf, lignes, choisis }: PersonnagesDAtelier): string {
  const ligne = (p: Personnage, ouvert: boolean, attrs: string, sousTitre = p.sousTitre) => ligneDeListe({
    nom: esc(p.nom), precision: esc(sousTitre), fin: p.valeur && `<em class="chiffres" data-bulle="Valeur">${p.valeur}</em>`, choisie: ouvert, attrs,
  });
  const ouvrir = (ouvert: boolean) => `role="button" tabindex="0" data-a="ouvrir"${ouvert ? ' aria-current="true"' : ''}`;
  if (choisis !== undefined) return lignes.map((p) => caseACocher(ligne(p, false, ''), `data-a="choisir" data-i="${p.rang}" aria-label="${esc(p.nom)}"`, { cochee: p.choisi, coche: COCHE })).join('');
  const corps = [
    neuf ? ligne(neuf, true, ouvrir(true), ['pas encore gardé', neuf.sousTitre].filter(Boolean).join(' · ')) : '',
    ...lignes.map((p) => ligne(p, p.ouvert, `${ouvrir(p.ouvert)} data-i="${p.rang}"${p.notes ? ` data-bulle="${esc(coupeAuMot(p.notes, 80))}"` : ''}`)),
  ].join('');
  if (!total) return `${corps}${glose({ texte: 'Aucun personnage gardé. Cherchez-en un ci-dessus ou tirez-le au hasard, puis « Garder » : tout reste dans ce navigateur.', variante: 'vide' })}`;
  return corps || glose({ texte: 'Aucun personnage ne répond à cette recherche.', variante: 'vide' });
}

function selection({ choisis: n = 0, lignes }: PersonnagesDAtelier): string {
  const fermee = { ...petite, fermee: !n };
  return `<div class="barre">${lignes.every((l) => l.choisi) ? plaque('Tout laisser', 'data-a="aucunChoisir"', petite) : plaque('Tout choisir', 'data-a="toutChoisir"', petite)
    }<span class="compte-de-la-selection">${n} choisi${n > 1 ? 's' : ''}</span></div><div class="barre">${
    plaque('Imprimer', 'data-a="imprimerLaSelection"', fermee)}${plaque('Exporter', 'data-a="exporterLaSelection"', { ...fermee, titre: 'Un fichier à rouvrir par « Importer un fichier »' })}${
    n ? menuDeGestes('Autres gestes sur les choisis', plaque('Copier le texte', 'data-a="copierTexteLaSelection"') + plaque('Copier pour Word', 'data-a="copierPourWordLaSelection"') + plaque('Supprimer', 'data-a="supprimerLaSelection"')) : ''}</div>`;
}

/** La colonne de Personnages : d'où un personnage naît, et ceux qu'on garde. */
function personnagesDAtelier(v: PersonnagesDAtelier): string {
  const enSelection = v.choisis !== undefined;
  const fin = !v.total ? '' : enSelection ? plaque('Fini', 'data-a="finirDeChoisir"', petite)
    : plaque('Choisir', 'data-a="choisirPlusieurs"', { ...petite, titre: 'Pour en imprimer, exporter ou supprimer plusieurs' });
  const filtre = v.filtre ? `<div class="barre">${champ('', 'data-a="recherche" aria-label="Filtrer mes personnages"', { valeur: v.filtre.recherche, attente: 'Nom, carrière, note…' })}${
    segments(v.filtre.tris.map(([k, t]) => [k, esc(t)] as const), v.filtre.tri, 'data-a="tri"')}</div>` : '';
  return `${nouveauPersonnage(v.offre)}<section class="bloc">${filet()}${rubrique({ texte: `Mes personnages (${v.total})`, fin })}${filtre}${
    enSelection ? selection(v) : ''}<div class="mes-personnages">${lignesDesPersonnages(v)}</div></section>`;
}

export interface RencontreDAtelier {
  nom: string;
  plateau: string;
  enroles: number;
  bilan?: string;
}

function rencontresDAtelier(rencontres: readonly RencontreDAtelier[]): string {
  const corps = rencontres.map(({ nom, plateau, enroles, bilan }) =>
    `<section class="une-rencontre" data-rencontre="${esc(nom)}">${rubrique({ texte: esc(nom), note: esc(plateau), fin: plaque('Ouvrir', `data-a="ouvrirLaRencontre" data-rencontre="${esc(nom)}"`, petite) })}${
      glose({ texte: pluriel(enroles, 'enrôlé') })}${bilan ? `<p class="message bilan">${esc(bilan)}</p>` : ''}</section>`).join('');
  return `<section class="bloc">${rubrique({ texte: `Mes rencontres (${rencontres.length})` })}${corps || glose({ texte: 'Aucune rencontre.', variante: 'vide' })}</section>`;
}

/** Le personnage ouvert : `neuve`, il n'est pas gardé ; `modifiee`, il a changé depuis l'ouverture de ses réglages. */
interface FicheOuverte { id: string; nom: string; neuve: boolean; duHasard: boolean; modifiee: boolean; encadre: EncadreDAtelier; options: Omit<OptionsDAtelier, 'ouvertes'> }
export interface DonneesDAtelier { personnages: number; rencontres: number; message: string; fiche?: FicheOuverte }
export type LieuDAtelier = 'personnages' | 'rencontres';

/** Ce que montre la gauche : la liste d'un lieu, ou les réglages du personnage ouvert, sur un de leurs onglets ;
 *  `ficheMontree` : sur une seule colonne, la fiche prend la place de la liste. */
type GaucheDAtelier =
  | { lieu: 'personnages'; personnages: PersonnagesDAtelier; ficheMontree: boolean }
  | { lieu: 'personnages'; onglets: readonly [OngletDAtelier['onglet'], string][]; saisie: OngletDAtelier }
  | { lieu: 'rencontres'; rencontres: readonly RencontreDAtelier[] };

function gaucheDAtelier(g: GaucheDAtelier, fiche?: FicheOuverte): VueDeLAtelier['gauche'] {
  if ('rencontres' in g) return { corps: { cle: 'rencontres', html: rencontresDAtelier(g.rencontres) } };
  if ('personnages' in g) return { corps: { cle: 'personnages', html: personnagesDAtelier(g.personnages) } };
  const { nom, modifiee, id } = fiche!;
  return {
    tete: {
      retour: { a: 'terminer', libelle: 'Terminé' }, titre: `Modifier ${nom}`,
      geste: { a: 'annulerLesChangements', libelle: 'Annuler', fermee: !modifiee, titre: 'Annuler les changements : rend le personnage tel qu’à l’ouverture de ces réglages' },
      onglets: g.onglets.map(([o, n]) => ({ id: o, nom: n, ouvert: o === g.saisie.onglet })),
    },
    corps: { cle: `${id} ${g.saisie.onglet}`, html: saisieDAtelier(g.saisie) },
  };
}

/** Les gestes de la fiche ouverte, gardée ou neuve. */
function gestesDeLaFiche({ neuve, duHasard }: FicheOuverte): Pick<VueDeLAtelier['droite'], 'retour' | 'gestes' | 'menu'> {
  const gestes: (GesteDeLAtelier | false)[] = [
    neuve && { a: 'garder', libelle: 'Garder', armee: true, titre: 'L’ajoute à Mes personnages' },
    duHasard && { a: 'unAutre', libelle: 'Un autre', titre: 'Retire au hasard ; un cadenas, dans Modifier, garde un trait' },
    { a: 'modifier', libelle: 'Modifier', armee: !neuve },
  ];
  const autres: (GesteDeLAtelier | false)[] = [
    { a: 'imprimer', libelle: 'Imprimer' }, { a: 'copierTexte', libelle: 'Copier le texte' }, { a: 'copierMarkdown', libelle: 'Copier en Markdown' },
    { a: 'copierPourWord', libelle: 'Copier pour Word' }, { a: 'troupe', libelle: 'Garder en troupe…', titre: 'Plusieurs exemplaires d’un coup, aux noms et profils variés' },
    !neuve && { a: 'supprimer', libelle: 'Supprimer' },
  ];
  return { retour: { a: 'liste', libelle: 'Liste' }, gestes: gestes.filter((g) => g !== false), menu: { nom: 'Autres gestes', gestes: autres.filter((g) => g !== false) } };
}

function droiteDAtelier(g: GaucheDAtelier, fiche: FicheOuverte | undefined, optionsOuvertes: boolean): VueDeLAtelier['droite'] {
  if ('rencontres' in g) {
    return { corps: { cle: 'rencontres', html: g.rencontres.length ? glose({ texte: 'Ouvrez une rencontre : ses camps se posent sur un plateau, elle se mesure et se joue.', variante: 'vide' }) : '' } };
  }
  if (!fiche) return { corps: { cle: '', html: glose({ texte: 'Cherchez un PNJ, tirez-en un au hasard ou ouvrez un de vos personnages : sa fiche se lira ici.', variante: 'vide' }) } };
  return {
    ...('personnages' in g ? gestesDeLaFiche(fiche) : {}),
    corps: { cle: fiche.id, html: `<div class="fiche">${encadreDAtelier(fiche.encadre)}</div>${optionsDeLaFiche({ ...fiche.options, ouvertes: optionsOuvertes })}` },
  };
}

/** La vue de l'atelier pour le gabarit du kit. */
export function vueDAtelier({ personnages, rencontres, fiche }: DonneesDAtelier, g: GaucheDAtelier, optionsOuvertes: boolean): VueDeLAtelier {
  return {
    titre: 'Atelier',
    lieux: [
      { id: 'personnages', nom: 'Personnages', compte: personnages, ouvert: g.lieu === 'personnages' },
      { id: 'rencontres', nom: 'Rencontres', compte: rencontres, ouvert: g.lieu === 'rencontres' },
    ],
    fichiers: { nom: 'Fichiers', gestes: [
      { a: 'importerFichier', libelle: 'Importer un fichier', titre: 'Ajoute les personnages et les rencontres d’un export de l’atelier' },
      { a: 'exporterTout', libelle: 'Exporter tout', fermee: !personnages && !rencontres, titre: 'Tout est gardé dans ce navigateur seulement : un export le retrouve ailleurs' },
      { a: 'convertirFichier', libelle: 'Convertir un export v1', titre: 'Un fichier de l’ancien atelier' },
    ] },
    montre: 'ficheMontree' in g && g.ficheMontree ? 'droite' : 'gauche',
    gauche: gaucheDAtelier(g, fiche),
    droite: droiteDAtelier(g, fiche, optionsOuvertes),
  };
}
