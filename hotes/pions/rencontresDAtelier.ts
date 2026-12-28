/** La page Rencontres de l'atelier : la liste et la rencontre ouverte en vue du gabarit `atelier`, et ses dialogues en
 *  données de `dialogue`. Le projet donne les valeurs, la page écoute les gestes (`data-a`). MyEdO/game#7507,
 *  MyEdO/game#6553 */
import { dessinDeLIcone } from '../../src/hote/icones';
import type { VueDeLAtelier } from '../kit/atelier';
import type { dialogue } from '../kit/dialogues';
import { esc, moinsPlus, plaque } from '../kit/kit';
import { filet, ligneDeListe, separateur } from '../kit/listes';
import { champ, segments } from '../kit/saisies';
import { glose, ligne, pluriel, rubrique } from '../kit/textes';
import { choix, coche, type ListeDAtelier } from './saisieDAtelier';
import { encadreDAtelier, type EncadreDAtelier } from './vueDAtelier';

type Camp = 'ennemi' | 'allie';
export interface LigneDesRencontres { nom: string; adversaires: number; allies: number; terrain: string; ouverte: boolean }
/** Ce que dit un combat joué : son issue, et qui reste debout dans chaque camp. */
export interface BilanDeLaRencontre { issue: string; camps: readonly { titre: string; survivants: readonly { nom: string; etat: string }[] }[] }
export interface RencontreOuverte {
  nom: string;
  terrain: string;
  /** Pourquoi elle ne se joue ni ne se mesure. */
  refus?: string;
  camps: readonly { camp: Camp; titre: string; valeur: string; lignes: readonly { id: string; nom: string; sousTitre: string; nombre: number }[] }[];
  /** Ce qu'un camp s'ajoute. */
  offre: ListeDAtelier;
  /** Ce que le dernier tirage a tiré, tant qu'il se retire. */
  tirage?: string;
  /** Ses combats d'essai ; `bande`, le rang de la bande tirée qu'ils corrigent. */
  mesure?: { enCours: boolean; joues: number; combats: number; bande?: number; lecture?: { libelle: string; phrase: string } };
  bilan?: BilanDeLaRencontre;
  /** Combien de combats y gardent leur journal, à lire et à exporter. */
  journaux: number;
  adversairesALaMain: boolean;
}
export interface PageDesRencontres { liste: readonly LigneDesRencontres[]; ouverte?: RencontreOuverte }

export type DialogueDesRencontres =
  | { sorte: 'tirage'; lieux: ListeDAtelier; lieu: string; dangers: readonly (readonly [string, string])[]; danger: string; part: string; vise: string; allies?: string }
  | { sorte: 'terrain' }
  | { sorte: 'supprimer'; nom: string }
  | { sorte: 'fiche'; id: string; nom: string; nombre: number; camp: Camp; fiche: EncadreDAtelier }
  | { sorte: 'dans'; qui: readonly string[]; rencontres: readonly string[]; vers: string; nom: string; camps: readonly (readonly [Camp, string])[]; camp: Camp; nombre: number; nombreMax: number; refus?: string }
  | { sorte: 'pose'; dit: string; refus: readonly string[]; nom: string }
  | { sorte: 'journaux'; rang: number; combats: readonly string[]; lu: JournalLu };
/** Le journal d'un combat : son issue, ses lignes et ce qui les détaille, l'état de chaque camp à la fin. */
export interface JournalLu {
  issue: string;
  lignes: readonly { texte: string; details: readonly string[]; round: boolean }[];
  fin: readonly { titre: string; combattants: readonly string[] }[];
}

const petite = { taille: 'petite' } as const;
const REGLAGE = { moins: dessinDeLIcone('interface/retirer'), plus: dessinDeLIcone('interface/ajouter') };
const adversaires = (n: number) => pluriel(n, 'adversaire');

function liste(rencontres: readonly LigneDesRencontres[]): string {
  const lignes = rencontres.map(({ nom, adversaires: a, allies, terrain, ouverte }) => ligneDeListe({
    nom: esc(nom), precision: esc(`${a || !allies ? adversaires(a) : ''}${a && allies ? ', ' : ''}${allies ? pluriel(allies, 'allié') : ''} · ${terrain}`), choisie: ouverte,
    attrs: `role="button" tabindex="0" data-a="voirLaRencontre" data-k="${esc(nom)}"${ouverte ? ' aria-current="true"' : ''}`,
  })).join('');
  return `<section class="bloc">${rubrique({ texte: `Mes rencontres (${rencontres.length})`, fin: plaque('Nouvelle', 'data-a="nouvelleRencontre"', petite) })}${
    lignes || glose({ texte: 'Aucune rencontre. Commencez par « Nouvelle », puis ajoutez-y vos personnages et des adversaires.', variante: 'vide' })}</section>`;
}

function camp({ camp: c, titre, valeur, lignes }: RencontreOuverte['camps'][number], { offre, tirage }: RencontreOuverte): string {
  const lesLignes = lignes.map(({ id, nom, sousTitre, nombre }) => ligneDeListe({
    nom: esc(nom), precision: esc(sousTitre), attrs: `role="button" tabindex="0" data-a="ficheDeLaRencontre" data-id="${esc(id)}"`,
    fin: moinsPlus(`<b class="chiffres">${nombre}</b>`, { dessins: REGLAGE, taille: 'petit', attrsMoins: `data-a="moinsDUn" data-id="${esc(id)}"`, attrsPlus: `data-a="plusDUn" data-id="${esc(id)}"` }),
  })).join('');
  const auHasard = c === 'ennemi' ? `<div class="barre">${plaque('Tirer au hasard…', 'data-a="tirerUneBande"', petite)}${
    tirage ? plaque('Tirer à nouveau', 'data-a="tirerANouveau"', { ...petite, titre: 'Remplace les adversaires tirés auxquels vous n’avez pas touché' }) : ''}</div>${tirage ? glose({ texte: esc(tirage) }) : ''}` : '';
  return `<section class="bloc" data-camp="${c}">${filet()}${ligne({ libelle: titre, valeur: `valeur <b class="chiffres">${valeur}</b>` })}${lesLignes}${
    choix('', `data-a="ajouterALaRencontre" data-sorte="${c}" data-codex="pnj" aria-label="Ajouter : ${titre.toLowerCase()}"`, offre, undefined, 'Ajouter un personnage, un profil…')}${auHasard}</section>`;
}

const dernierCombat = ({ issue, camps }: BilanDeLaRencontre): string =>
  `<div class="bilan">${rubrique({ texte: 'Dernier combat' })}<b class="issue">${esc(issue)}</b>${camps.map(({ titre, survivants }) =>
    rubrique({ texte: `${titre} (${survivants.length})` }) + survivants.map(({ nom, etat }) => ligneDeListe({ nom: esc(nom), precision: esc(etat) })).join('')).join('')}</div>`;

/** La mesure, et le geste qui la joue ou l'arrête ; le bilan du dernier combat. */
function combats({ mesure, bilan, refus, journaux, adversairesALaMain }: RencontreOuverte): string {
  const { enCours = false, joues = 0, combats: n = 0, bande, lecture } = mesure ?? {};
  const nom = [enCours ? `${bande ? `Bande ${bande}, combat` : 'Combat'} ${Math.min(joues + 1, n)} sur ${n}` : '', lecture ? `<b>${esc(lecture.libelle)}</b>` : ''].filter(Boolean).join(separateur()) || 'Difficulté';
  return `<section class="bloc">${filet()}${coche('Jouer aussi les adversaires', 'data-a="adversairesALaMain"', adversairesALaMain)}${ligneDeListe({
    nom, precision: esc(lecture?.phrase ?? (enCours ? 'Les deux camps se battent seuls.' : '« Mesurer » l’estime en combats d’essai.')), attrs: 'role="status"',
    fin: enCours ? plaque('Arrêter', 'data-a="arreterLaMesure"', petite) : plaque('Mesurer', 'data-a="mesurerLaRencontre"', { ...petite, fermee: !!refus, titre: esc(refus ?? '') }),
  })}${journaux ? ligneDeListe({
    nom: journaux > 1 ? `Journaux des ${journaux} combats` : 'Journal du combat', precision: 'Chaque coup, chaque dé et ce qui compose sa cible.',
    fin: plaque('Lire', 'data-a="lireLesCombats"', petite) + plaque('Exporter', 'data-a="exporterLesJournaux"', petite),
  }) : ''}${bilan ? dernierCombat(bilan) : ''}</section>`;
}

const corps = (r: RencontreOuverte): string => [
  `<section class="bloc">${champ('', 'data-a="nomDeLaRencontre" aria-label="Nom de la rencontre"', { valeur: r.nom, enTitre: true })}${
    ligneDeListe({ nom: `Terrain : <b>${esc(r.terrain)}</b>`, fin: plaque('Changer', 'data-a="changerDeTerrain"', petite) })}</section>`,
  ...r.camps.map((c) => camp(c, r)), combats(r),
].join('');

/** Ce que la page Rencontres montre sous la barre de l'atelier. */
export function rencontresDAtelier({ liste: rencontres, ouverte: r }: PageDesRencontres): Pick<VueDeLAtelier, 'montre' | 'gauche' | 'droite'> {
  const gauche = { corps: { cle: 'rencontres', html: liste(rencontres) } };
  if (!r) return { montre: 'gauche', gauche, droite: { corps: { cle: '', html: glose({ texte: 'Ouvrez une rencontre ou commencez-en une : ses deux camps se règlent ici.', variante: 'vide' }) } } };
  return {
    montre: 'droite', gauche,
    droite: {
      retour: { a: 'quitterLaRencontre', libelle: 'Liste' },
      gestes: [{ a: 'jouerLaRencontre', libelle: 'Jouer', armee: !r.refus, fermee: !!r.refus, titre: r.refus }, { a: 'placerSurLePlateau', k: r.nom, libelle: 'Placer', titre: 'Placer les personnages sur le plateau' }],
      menu: { nom: 'Autres gestes', gestes: [{ a: 'exporterLaRencontre', libelle: 'Exporter', titre: 'Un fichier à rouvrir par « Importer un fichier »' }, { a: 'supprimerLaRencontre', libelle: 'Supprimer' }] },
      corps: { cle: r.nom, html: corps(r) },
      ...(r.refus ? { pied: { texte: r.refus } } : {}),
    },
  };
}

const fermer = 'data-a="fermerDialogue"';
const avertissement = (texte: string) => glose({ texte: esc(texte), variante: 'avertissement' });

const journalLu = ({ issue, lignes, fin }: JournalLu): string => [
  `<p><b>${esc(issue)}</b></p>`,
  ...lignes.map((l) => (l.round ? rubrique({ texte: esc(l.texte) }) : `<p>${esc(l.texte)}</p>`) + l.details.map((x) => glose({ texte: esc(x) })).join('')),
  ...fin.map((camp) => rubrique({ texte: `${camp.titre} à la fin` }) + camp.combattants.map((x) => `<p>${esc(x)}</p>`).join('')),
].join('');

/** Le dialogue `d` de la page Rencontres, en données de `dialogue`. */
export function dialogueDesRencontres(d: DialogueDesRencontres): Parameters<typeof dialogue>[0] {
  switch (d.sorte) {
    case 'tirage': return {
      titre: 'Tirer des adversaires au hasard', fermer,
      corps: `${choix('Lieu', 'data-a="lieuDuTirage"', d.lieux, d.lieu)}${rubrique({ texte: 'Danger' })}${segments(d.dangers.map(([k, n]) => [k, esc(n)] as const), d.danger, 'data-a="dangerDuTirage"')}<p>Valeur visée : <b>${
        d.vise}</b>, soit ${d.part} de ce que valent ${d.allies ? `vos alliés (${d.allies})` : 'quatre personnages joueurs neufs'}. ${
        d.allies ? 'Des combats d’essai corrigent ensuite la bande jusqu’au danger demandé.' : 'Ajoutez d’abord vos alliés pour que des combats d’essai vérifient le danger.'}</p>`,
      pied: plaque('Annuler', fermer) + plaque('Tirer', 'data-a="tirerLaBande"', { armee: true }),
    };
    case 'terrain': return { titre: 'Choisir un terrain', fermer, corps: '', pied: plaque('Terrain vide', 'data-a="terrainVide"') };
    case 'journaux': return {
      titre: d.combats.length > 1 ? 'Journaux des combats' : 'Journal du combat', fermer,
      corps: `${d.combats.length > 1 ? choix('Combat', 'data-a="combatALire"', { entrees: d.combats.map((nom, i) => ({ cle: String(i), nom })) }, String(d.rang)) : ''}<div class="journal-lu">${journalLu(d.lu)}</div>`,
      pied: (d.combats.length > 1 ? plaque('Exporter tous les combats', 'data-a="exporterLesJournaux"') : '') + plaque('Exporter ce combat', `data-a="exporterLesJournaux" data-i="${d.rang}"`, { armee: true }),
    };
    case 'supprimer': return {
      titre: `Supprimer ${d.nom} ?`, fermer, corps: '<p>Rien ne le défait. Vos personnages gardés restent dans Personnages.</p>',
      pied: plaque('Annuler', fermer) + plaque('Supprimer', 'data-a="oublierLaRencontre"', { armee: true }),
    };
    case 'fiche': {
      const enFace = d.camp === 'ennemi' ? 'allie' : 'ennemi';
      return {
        titre: `${d.nom}${d.nombre > 1 ? ` ×${d.nombre}` : ''}`, fermer, corps: encadreDAtelier(d.fiche),
        pied: plaque(`Passer chez les ${enFace === 'allie' ? 'alliés' : 'adversaires'}`, `data-a="passerEnFace" data-k="${enFace}" data-id="${esc(d.id)}"`),
      };
    }
    case 'dans': return {
      titre: 'Dans une rencontre', fermer,
      corps: [
        `<p>${esc(d.qui.join(', '))}</p>`,
        choix('Rencontre', 'data-a="versLaRencontre"', { entrees: [{ cle: '', nom: 'Nouvelle rencontre' }, ...d.rencontres.map((nom) => ({ cle: nom, nom }))] }, d.vers),
        d.vers ? '' : champ('Son nom', 'data-a="nomDeLaNeuve"', { valeur: d.nom }),
        rubrique({ texte: 'Camp' }), segments(d.camps.map(([k, n]) => [k, n] as const), d.camp, 'data-a="campDansLaRencontre"'),
        champ(d.qui.length > 1 ? 'Nombre de chacun' : 'Nombre', `data-a="nombreDansLaRencontre" min="1" max="${d.nombreMax}"`, { valeur: String(d.nombre), nature: 'nombre' }),
        d.refus ? avertissement(d.refus) : '',
      ].join(''),
      pied: plaque('Annuler', fermer) + plaque('Ajouter', 'data-a="poserDansLaRencontre"', { armee: true }),
    };
    case 'pose': return {
      titre: 'Dans une rencontre', fermer, corps: `<p>${esc(d.dit)}</p>${d.refus.map(avertissement).join('')}`,
      pied: plaque('Fermer', fermer) + plaque('Voir la rencontre', `data-a="voirLaRencontre" data-k="${esc(d.nom)}"`, { armee: true }),
    };
  }
}
