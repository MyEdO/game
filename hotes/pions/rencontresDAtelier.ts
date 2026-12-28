/** La page Rencontres de l'atelier : la liste et la rencontre ouverte en vue du gabarit `atelier`, et ses dialogues en
 *  données de `dialogue`. Le projet donne les valeurs, la page écoute les gestes (`data-a`). MyEdO/game#7507,
 *  MyEdO/game#6553 */
import { dessinDeLIcone } from '../../src/hote/icones';
import type { VueDeLAtelier } from '../kit/atelier';
import type { dialogue } from '../kit/dialogues';
import { esc, moinsPlus, plaque, portrait } from '../kit/kit';
import { filet, ligneDeListe, separateur } from '../kit/listes';
import { champ, segments } from '../kit/saisies';
import { glose, nom as nomDuKit, pluriel, rubrique } from '../kit/textes';
import type { PionDuPlacement } from '../../src/hote/editeur';
import { buste } from './figures';
import { choix, type ListeDAtelier } from './saisieDAtelier';
import { encadreDAtelier, type EncadreDAtelier } from './vueDAtelier';

type Camp = 'ennemi' | 'allie';
export interface LigneDesRencontres { nom: string; adversaires: number; allies: number; terrain: string; ouverte: boolean }
/** Ce que dit un combat joué : son issue, et qui reste debout dans chaque camp. */
export interface BilanDeLaRencontre { issue: string; camps: readonly { titre: string; survivants: readonly { nom: string; etat: string }[] }[] }
/** Un camp : qui le dirige, et ses lignes ; `figure`, ce que montre le portrait d'une ligne, absente d'une fiche fautive. */
interface CampOuvert {
  camp: Camp;
  titre: string;
  valeur: string;
  main: 'joueur' | 'ordinateur';
  lignes: readonly { id: string; nom: string; sousTitre: string; nombre: number; figure?: Pick<PionDuPlacement, 'portee' | 'forme' | 'camp'> }[];
}
export interface RencontreOuverte {
  nom: string;
  terrain: string;
  /** Pourquoi elle ne se joue ni ne se mesure. */
  refus?: string;
  camps: readonly CampOuvert[];
  /** Ce qu'un camp s'ajoute. */
  offre: ListeDAtelier;
  /** Ce que le dernier tirage a tiré, tant qu'il se retire. */
  tirage?: string;
  /** La cadence du combat : la tenue, celles qu'on choisit (`segments`), et ce que fait la tenue. */
  cadence: { tenue: 'manuel' | 'rapide'; offres: [string, string, string?][]; aide: string };
  /** Combien de combats compte un essai. */
  essais: number;
  /** Son essai ; `bande`, le rang de la bande tirée qu'il corrige. */
  mesure?: { enCours: boolean; joues: number; bande?: number; lecture?: { libelle: string; phrase: string } };
  bilan?: BilanDeLaRencontre;
  /** Combien de combats y gardent leur journal, à lire et à exporter. */
  journaux: number;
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

/** Ce que dit l'écran d'un camp : son ajout, et ce qu'il est tant qu'il est vide. */
const MOTS: Record<Camp, { ajouter: string; vide: string }> = {
  allie: { ajouter: 'Ajouter un allié…', vide: 'Vos personnages, ou tout profil du jeu.' },
  ennemi: { ajouter: 'Ajouter un adversaire…', vide: 'Choisissez-les un à un, ou laissez le hasard composer leur bande.' },
};

function camp({ camp: c, titre, valeur, main, lignes }: CampOuvert, { offre, tirage }: RencontreOuverte): string {
  const lesLignes = lignes.map(({ id, nom, sousTitre, nombre, figure }) => ligneDeListe({
    marque: figure ? portrait(buste(figure, figure.camp), figure.camp, { taille: 'petit' }) : '',
    nom: esc(nom), precision: esc(sousTitre), attrs: `role="button" tabindex="0" data-a="ficheDeLaRencontre" data-id="${esc(id)}"`,
    fin: moinsPlus(`<b class="chiffres">${nombre}</b>`, { dessins: REGLAGE, taille: 'petit', attrsMoins: `data-a="moinsDUn" data-id="${esc(id)}"`, attrsPlus: `data-a="plusDUn" data-id="${esc(id)}"` }),
  })).join('');
  const auHasard = c === 'ennemi' ? `<div class="barre">${plaque('Tirer au hasard…', 'data-a="tirerUneBande"', petite)}${
    tirage ? plaque('Tirer à nouveau', 'data-a="tirerANouveau"', { ...petite, titre: 'Remplace les adversaires tirés auxquels vous n’avez pas touché' }) : ''}</div>${tirage ? glose({ texte: esc(tirage) }) : ''}` : '';
  return `<section class="camp-de-la-rencontre" data-camp="${c}"><div class="tete-du-camp">${nomDuKit({ texte: titre })}${
    lignes.length ? `<span class="valeur" data-bulle="La force du camp en un nombre, pour comparer les deux : la somme de ce que vaut chacun.">valeur <b class="chiffres">${valeur}</b></span>` : ''}</div><div class="qui-dirige">${rubrique({ texte: 'Dirigés par' })}${
    segments([['joueur', 'Vous'], ['ordinateur', 'L’ordinateur']], main, `data-a="quiDirige" data-sorte="${c}"`)}</div>${lesLignes || glose({ texte: MOTS[c].vide, variante: 'vide' })}${
    choix('', `data-a="ajouterALaRencontre" data-sorte="${c}" data-codex="pnj" aria-label="${MOTS[c].ajouter}"`, offre, undefined, MOTS[c].ajouter)}${auHasard}</section>`;
}

/** Ce que « Jouer » va faire, dit avant le clic. */
function ceQuiVaSePasser({ camps, cadence }: RencontreOuverte): { texte: string; geste: string } {
  const [allies, adversaires] = (['allie', 'ennemi'] as const).map((c) => camps.find((x) => x.camp === c)!.main === 'joueur');
  const jets = cadence.tenue === 'manuel' ? 'Chaque jet attend votre geste.' : 'Les jets se lancent seuls.';
  if (allies && adversaires) return { texte: `Vous dirigez les deux camps. ${jets}`, geste: 'Jouer le combat' };
  if (allies) return { texte: `Vous dirigez les alliés, l’ordinateur les adversaires. ${jets}`, geste: 'Jouer le combat' };
  if (adversaires) return { texte: `Vous dirigez les adversaires, l’ordinateur les alliés. ${jets}`, geste: 'Jouer le combat' };
  return { texte: 'L’ordinateur dirige les deux camps, vous regardez.', geste: 'Regarder le combat' };
}

const dernierCombat = ({ issue, camps }: BilanDeLaRencontre): string =>
  `<div class="bilan">${rubrique({ texte: 'Dernier combat' })}<b class="issue">${esc(issue)}</b>${camps.map(({ titre, survivants }) =>
    rubrique({ texte: `${titre} (${survivants.length})` }) + survivants.map(({ nom, etat }) => ligneDeListe({ nom: esc(nom), precision: esc(etat) })).join('')).join('')}</div>`;

/** Le terrain, et où chacun s'y tient. */
const terrain = ({ nom, terrain: ou, camps }: RencontreOuverte): string => `<section class="bloc">${filet()}${rubrique({ texte: 'Où' })}${ligneDeListe({
  nom: `<b>${esc(ou)}</b>`, precision: 'Chacun y a déjà sa place : déplacez-les si vous voulez.',
  fin: plaque('Changer de terrain', 'data-a="changerDeTerrain"', petite) + plaque('Placer les pions', `data-a="placerSurLePlateau" data-k="${esc(nom)}"`, {
    ...petite, ...(camps.some((c) => c.lignes.length) ? {} : { fermee: true, titre: 'Ajoutez d’abord un personnage.' }),
  }),
})}</section>`;

/** La cadence du combat, et ce qu'elle fait. */
const cadenceDuCombat = ({ cadence: { tenue, offres, aide } }: RencontreOuverte): string => `<section class="bloc">${filet()}<div class="qui-dirige">${
  rubrique({ texte: 'Cadence' })}${segments(offres, tenue, 'data-a="cadenceDuCombat"')}</div>${glose({ texte: esc(aide) })}</section>`;

/** Les combats d'essai, que l'ordinateur joue seul, et les combats à relire ; le bilan du dernier combat. Rien tant que la
 *  rencontre ne se joue pas. */
function essais({ mesure, bilan, refus, journaux, essais: total }: RencontreOuverte): string {
  if (refus) return '';
  const { enCours = false, joues = 0, bande, lecture } = mesure ?? {};
  const nom = [enCours ? `${bande ? `Bande ${bande}, combat` : 'Combat'} ${Math.min(joues + 1, total)} sur ${total}` : '', lecture ? `<b>${esc(lecture.libelle)}</b>` : ''].filter(Boolean).join(separateur()) || 'Est-ce équilibré ?';
  return `<section class="bloc">${filet()}${rubrique({ texte: 'Difficulté' })}${ligneDeListe({
    nom, precision: esc(lecture?.phrase ?? (enCours ? 'L’ordinateur joue les deux camps.' : `L’ordinateur joue ${total} fois ce combat, seul, et vous dit qui gagne.`)), attrs: 'role="status"',
    fin: enCours ? plaque('Arrêter', 'data-a="arreterLaMesure"', petite) : plaque(lecture ? 'Refaire l’essai' : 'Faire l’essai', 'data-a="mesurerLaRencontre"', petite),
  })}${journaux ? ligneDeListe({
    nom: journaux > 1 ? `Le récit des ${journaux} combats` : 'Le récit du combat', precision: 'Coup par coup, avec chaque dé. À lire ou à exporter.', fin: plaque('Lire', 'data-a="lireLesCombats"', petite),
  }) : ''}${bilan ? dernierCombat(bilan) : ''}</section>`;
}

const corps = (r: RencontreOuverte): string => [
  `<section class="bloc">${champ('', 'data-a="nomDeLaRencontre" aria-label="Nom de la rencontre"', { valeur: r.nom, enTitre: true })}<div class="face-a-face">${r.camps.map((c) => camp(c, r)).join('')}</div></section>`,
  terrain(r), cadenceDuCombat(r), essais(r),
].join('');

/** Ce que la page Rencontres montre sous la barre de l'atelier. */
export function rencontresDAtelier({ liste: rencontres, ouverte: r }: PageDesRencontres): Pick<VueDeLAtelier, 'montre' | 'gauche' | 'droite'> {
  const gauche = { corps: { cle: 'rencontres', html: liste(rencontres) } };
  if (!r) return { montre: 'gauche', gauche, droite: { corps: { cle: '', html: glose({ texte: 'Ouvrez une rencontre ou commencez-en une : ses deux camps se règlent ici.', variante: 'vide' }) } } };
  const { texte, geste } = ceQuiVaSePasser(r);
  return {
    montre: 'droite', gauche,
    droite: {
      retour: { a: 'quitterLaRencontre', libelle: 'Liste' },
      menu: { nom: 'Autres gestes', gestes: [{ a: 'exporterLaRencontre', libelle: 'Exporter la rencontre', titre: 'Un fichier à rouvrir par « Importer un fichier »' }, { a: 'supprimerLaRencontre', libelle: 'Supprimer la rencontre' }] },
      corps: { cle: r.nom, html: corps(r) },
      pied: { texte: r.refus ?? texte, gestes: [{ a: 'jouerLaRencontre', libelle: geste, armee: !r.refus, fermee: !!r.refus, titre: r.refus }] },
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
      titre: d.combats.length > 1 ? 'Le récit des combats' : 'Le récit du combat', fermer,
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
      titre: 'Ajouter à une rencontre', fermer,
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
      titre: 'Ajouter à une rencontre', fermer, corps: `<p>${esc(d.dit)}</p>${d.refus.map(avertissement).join('')}`,
      pied: plaque('Fermer', fermer) + plaque('Voir la rencontre', `data-a="voirLaRencontre" data-k="${esc(d.nom)}"`, { armee: true }),
    };
  }
}
