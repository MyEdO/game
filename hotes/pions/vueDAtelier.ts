/** Les données d'un onglet de l'atelier. Le projet fournit les valeurs du personnage, l'hôte choisit les blocs
 *  et leur ordre, y compris les deux blocs qui se rafraîchissent après une saisie. MyEdO/game#5236, #5817 */
import * as catalogue from './catalogueDAtelier';
import * as dialogues from './dialoguesDAtelier';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { cadre, esc, plaque } from '../kit/kit';
import { ligneDeListe } from '../kit/listes';
import { caseACocher, champ, segments } from '../kit/saisies';
import { glose, rubrique } from '../kit/textes';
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
  | { sorte: 'imprimer'; texte: string }
  | { sorte: 'fiche'; fiche?: FicheDuCatalogue };

export const encadreDAtelier = (f: EncadreDAtelier) => 'fautes' in f
  ? fautesDeSaisie(f.fautes) : ficheEnHtml(f.fiche, f.habillage, f.complements);

export function dialogueDAtelier(d?: DialogueDAtelier): string {
  if (!d) return '';
  switch (d.sorte) {
    case 'supprimer': return dialogues.dialogueDeSuppression(d.noms, d.cible);
    case 'troupe': return dialogues.dialogueDeTroupe(d.troupe);
    case 'imprimer': return dialogues.dialogueDImpression(d.texte);
    case 'fiche': return dialogues.dialogueDuCodex(d.fiche ? ficheDuCatalogue(d.fiche) : '');
  }
}

export const grilleDAtelier = (g?: DonneesDuCatalogue<'grille'>) => g ? catalogue.grille(...g) : '';
export const competencesDAtelier = (c: DonneesDuCatalogue<'competences'>) => catalogue.competences(...c);

export function saisieDAtelier(v: OngletDAtelier): string {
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
      grilleDAtelier(v.grille),
      'statbloc' in v ? entreesDuStatbloc(v.statbloc) : competencesDAtelier(v.competences),
    ].join('');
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
const panneau = (contenu: string) => cadre(contenu, { fond: 'parchemin', classe: 'saisie' });
/** Un menu ⋮ : ses gestes, sous un bouton que `nom` nomme. */
export const autresGestes = (nom: string, gestes: string): string =>
  `<details class="autres-gestes"><summary aria-label="${nom}" data-bulle="${nom}">⋮</summary><div class="menu">${gestes}</div></details>`;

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

const nouveauPersonnage = (offre: ListeDAtelier) => panneau(bloc('Nouveau personnage', [
  choix('', 'data-a="quelPnj" data-codex="pnj"', offre, undefined, 'Un garde, un prêtre, un gobelin…'),
  `<div class="barre">${plaque('Au hasard', 'data-a="auHasard"', { ...petite, titre: 'Tire l’espèce, la carrière, le Niveau et le nom' })}${
    plaque('PNJ pas à pas', 'data-a="creer" data-k="pnj"', { ...petite, titre: 'Espèce, carrière, caractéristiques… une étape après l’autre' })}${
    plaque('PJ pas à pas', 'data-a="creer" data-k="pj"', { ...petite, titre: 'Comme à la table, avec Destin et Résilience' })}${
    plaque('Partir de rien', 'data-a="partirDeRien"', { ...petite, titre: 'Une fiche vierge, à remplir à la main' })}</div>`,
]));

/** Les lignes de Mes personnages : chacune ouvre le sien, ou le choisit pendant la sélection. Le geste cible le rang dans
 *  le document, y compris après filtrage et tri. */
export function lignesDesPersonnages({ total, neuf, lignes, choisis }: PersonnagesDAtelier): string {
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
    n ? autresGestes('Autres gestes sur les choisis', plaque('Copier le texte', 'data-a="copierTexteLaSelection"') + plaque('Copier pour Word', 'data-a="copierPourWordLaSelection"') + plaque('Supprimer', 'data-a="supprimerLaSelection"')) : ''}</div>`;
}

/** La colonne de Personnages : d'où un personnage naît, et ceux qu'on garde. */
export function personnagesDAtelier(v: PersonnagesDAtelier): string {
  const enSelection = v.choisis !== undefined;
  const fin = !v.total ? '' : enSelection ? plaque('Fini', 'data-a="finirDeChoisir"', petite)
    : plaque('Choisir', 'data-a="choisirPlusieurs"', { ...petite, titre: 'Pour en imprimer, exporter ou supprimer plusieurs' });
  const filtre = v.filtre ? `<div class="barre">${champ('', 'data-a="recherche" aria-label="Filtrer mes personnages"', { valeur: v.filtre.recherche, attente: 'Un nom, une carrière, une note…' })}${
    segments(v.filtre.tris.map(([k, t]) => [k, esc(t)] as const), v.filtre.tri, 'data-a="tri"')}</div>` : '';
  return nouveauPersonnage(v.offre) + panneau(`<section class="bloc">${rubrique({ texte: `Mes personnages (${v.total})`, fin })}${filtre}${
    enSelection ? selection(v) : ''}<div class="mes-personnages">${lignesDesPersonnages(v)}</div></section>`);
}

/** Les gestes de la fiche ouverte, gardée ou neuve. */
export function gestesDeLaFiche({ neuve, duHasard }: { neuve: boolean; duHasard: boolean }): string {
  const modifier = plaque('Modifier', 'data-a="modifier"', { armee: !neuve });
  return [
    plaque('‹ Liste', 'data-a="liste"'),
    neuve ? plaque('Garder', 'data-a="garder"', { armee: true, titre: 'L’ajoute à Mes personnages' }) : '',
    duHasard ? plaque('Un autre', 'data-a="unAutre"', { titre: 'Retire au hasard ; un cadenas, dans Modifier, garde un trait' }) : '', modifier,
    autresGestes('Autres gestes', [
      plaque('Imprimer', 'data-a="imprimer"'), plaque('Copier le texte', 'data-a="copierTexte"'), plaque('Copier en Markdown', 'data-a="copierMarkdown"'),
      plaque('Copier pour Word', 'data-a="copierPourWord"'), plaque('Garder en troupe…', 'data-a="troupe"', { titre: 'Plusieurs exemplaires d’un coup, aux noms et profils variés' }),
      neuve ? '' : plaque('Supprimer', 'data-a="supprimer"'),
    ].join('')),
  ].join('');
}

/** Ce que les réglages disent en tête : qui l'on règle, et de quoi annuler ce qu'on y a changé. */
export const teteDesReglages = (nom: string, modifiee: boolean) => `<b>Modifier ${esc(nom)}</b>${
  plaque('Annuler les changements', 'data-a="annulerLesChangements"', { ...petite, fermee: !modifiee, titre: 'Rend le personnage tel qu’à l’ouverture de ces réglages' })}`;

export interface RencontreDAtelier {
  nom: string;
  plateau: string;
  enroles: number;
  bilan?: string;
}

export function rencontresDAtelier(rencontres: readonly (RencontreDAtelier & { ranges: number })[]): string {
  const corps = rencontres.map(({ nom, plateau, ranges, enroles, bilan }) => {
    const compte = `${ranges} PNJ rangé${ranges > 1 ? 's' : ''}, ${enroles} enrôlé${enroles > 1 ? 's' : ''}`;
    return `<section class="une-rencontre" data-rencontre="${esc(nom)}">${rubrique({ texte: esc(nom), note: esc(plateau), fin: plaque('Ouvrir', `data-a="ouvrirLaRencontre" data-rencontre="${esc(nom)}"`, petite) })}${
      glose({ texte: esc(compte) })}${bilan ? `<p class="message bilan">${esc(bilan)}</p>` : ''}</section>`;
  }).join('');
  return panneau(`<section class="bloc">${rubrique({ texte: `Mes rencontres (${rencontres.length})` })}${
    corps || glose({ texte: 'Aucune rencontre. Écrivez-en le nom au champ Rencontre d’un personnage (Modifier, Identité), ou gardez une troupe dans une rencontre.', variante: 'vide' })}</section>`);
}
