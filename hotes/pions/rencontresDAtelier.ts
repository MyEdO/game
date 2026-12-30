/** La page Rencontres de l'atelier : la liste et la rencontre ouverte en vue du gabarit `rencontreDeScene`, et ses dialogues en
 *  données de `dialogue`. Le projet donne les valeurs, la page écoute les gestes (`data-a`). MyEdO/game#7507,
 *  MyEdO/game#6553 */
import type { dialogue } from '../kit/dialogues';
import type { DessinsDeLHote } from '../kit/elements';
import { esc, plaque } from '../kit/kit';
import type { GesteDeScene } from '../kit/piecesDeScene';
import type { CampEnScene, ReglageDuCombat, VueDeLaRencontre } from '../kit/rencontreDeScene';
import { segments } from '../kit/saisies';
import { glose, pluriel, rubrique } from '../kit/textes';
import { dessinsAuxFigures, type FigureDAtelier } from './page';
import { choix, type ListeDAtelier } from './saisieDAtelier';
import { outilsDeLAtelier } from './vueDAtelier';

type Camp = 'groupe' | 'ennemis';
export interface LigneDesRencontres { nom: string; terrain: string; camps: Record<Camp, readonly FigureDAtelier[]> }
/** Ce que dit un combat joué : son issue, et qui reste debout dans chaque camp. */
export interface BilanDeLaRencontre { issue: string; camps: readonly { titre: string; survivants: readonly { nom: string; etat: string }[] }[] }
/** Un camp : qui le dirige, et ses lignes, `ids` ceux qu'une ligne réunit ; `figure`, ce que montre le portrait d'une ligne, absente d'une fiche fautive. */
interface CampOuvert {
  camp: Camp;
  titre: string;
  main: 'joueur' | 'ordinateur';
  lignes: readonly { id: string; ids: readonly string[]; nom: string; sousTitre: string; nombre: number; figure?: Omit<FigureDAtelier, 'id'> }[];
}
export interface RencontreOuverte {
  nom: string;
  terrain: string;
  /** Pourquoi elle ne se joue ni ne se mesure. */
  refus?: string;
  camps: readonly CampOuvert[];
  /** Ce qu'un camp s'ajoute. */
  offre: ListeDAtelier;
  /** Le dernier tirage se retire. */
  tiree: boolean;
  /** La cadence du combat : la tenue, toutes celles du jeu, et ce que fait la tenue. */
  cadence: { tenue: string; offres: readonly (readonly [string, string])[]; aide: string };
  /** Combien de combats compte un essai. */
  essais: number;
  mesure?: { enCours: boolean; joues: number; lecture?: { libelle: string; phrase: string } };
  /** Ce que disait l'essai d'avant le dernier changement. */
  essaiDAvant?: { combats: number; victoires: number };
  bilan?: BilanDeLaRencontre;
  /** Combien de combats y gardent leur journal, à lire et à exporter. */
  journaux: number;
}
export interface PageDesRencontres { liste: readonly LigneDesRencontres[]; ouverte?: RencontreOuverte }

export type DialogueDesRencontres =
  | { sorte: 'tirage'; lieux: ListeDAtelier; lieu: string; dangers: readonly (readonly [string, string])[]; danger: string; ajuste: boolean }
  | { sorte: 'terrain' }
  | { sorte: 'supprimer'; nom: string }
  | { sorte: 'dans'; qui: readonly string[]; rencontres: readonly string[]; vers: string; camps: readonly (readonly [Camp, string])[]; camp: Camp; refus?: string }
  | { sorte: 'journaux'; rang: number; combats: readonly string[]; lu: JournalLu };
/** Le journal d'un combat : son issue, ses lignes et ce qui les détaille, l'état de chaque camp à la fin. */
export interface JournalLu {
  issue: string;
  lignes: readonly { texte: string; details: readonly string[]; round: boolean }[];
  fin: readonly { titre: string; combattants: readonly string[] }[];
}

const adversaires = (n: number) => pluriel(n, 'adversaire');

/** Ce que l'écran dit d'un camp : son ajout, et ce qu'il est tant qu'il est vide. */
const MOTS: Record<Camp, { ajouter: string; vide: string }> = {
  groupe: { ajouter: 'Ajouter un allié…', vide: 'Vos personnages, tout profil du jeu, ou un groupe prêt à jouer.' },
  ennemis: { ajouter: 'Ajouter un adversaire…', vide: 'Choisissez-les un à un, ou laissez le hasard composer leur bande.' },
};

/** Ce que l'hôte tient du terrain : le pion choisi, ce qui se défait, et le refus du dernier déplacement. */
export interface TerrainTenu { choisi: string | null; defait: { annuler: boolean; retablir: boolean }; refus: string | null }

/** Ce qui défait les déplacements, dès le premier. */
const defaire = ({ defait }: TerrainTenu): GesteDeScene[] => (defait.annuler || defait.retablir ? [
  { nom: 'Annuler', attrs: 'data-a="annulerLePlacement"', fermee: defait.annuler ? null : 'Rien à annuler.' },
  { nom: 'Rétablir', attrs: 'data-a="retablirLePlacement"', fermee: defait.retablir ? null : 'Rien à rétablir.' },
] : []);

function camp({ camp: c, titre, main, lignes }: CampOuvert, { offre, tiree }: RencontreOuverte, choisi: string | null): CampEnScene {
  return {
    cle: c, titre, vide: MOTS[c].vide,
    quiDirige: ([['joueur', 'Vous'], ['ordinateur', 'L’ordinateur']] as const).map(([k, nom]) => ({ nom, tenue: k === main, attrs: `data-a="quiDirige" data-sorte="${c}" data-k="${k}"` })),
    lignes: lignes.map(({ id, ids, nom, sousTitre, nombre }) => ({
      id, nom, sousTitre, nombre, tenue: choisi !== null && ids.includes(choisi), attrs: `data-a="ficheDeLaRencontre" data-id="${esc(id)}"`,
      moins: `data-a="moinsDUn" data-id="${esc(id)}"`, plus: `data-a="plusDUn" data-id="${esc(id)}"`, compte: `data-a="combienDansLeCamp" data-id="${esc(id)}"`,
    })),
    ajout: choix('', `data-a="ajouterALaRencontre" data-sorte="${c}" data-codex="pnj" aria-label="${MOTS[c].ajouter}"`, offre, undefined, MOTS[c].ajouter),
    gestes: c === 'ennemis' ? [{ nom: 'Tirer au hasard…', attrs: 'data-a="tirerUneBande"' }, ...(tiree ? [{ nom: 'Tirer à nouveau', attrs: 'data-a="tirerANouveau"' }] : [])]
      : lignes.length ? [] : [{ nom: 'Quatre aventuriers débutants', attrs: 'data-a="groupeDebutant"' }],
  };
}

const lireLeRecit = (journaux: number): GesteDeScene[] => (journaux ? [{ nom: journaux > 1 ? `Lire les ${journaux} récits` : 'Lire le récit', attrs: 'data-a="lireLesCombats"' }] : []);

/** Les combats d'essai, que l'ordinateur joue seul ; rien tant que la rencontre ne se joue pas. */
function essais({ mesure, essaiDAvant: avant, bilan, refus, journaux, essais: total }: RencontreOuverte): ReglageDuCombat[] {
  if (refus) return [];
  const { enCours = false, joues = 0, lecture } = mesure ?? {};
  return [{
    nom: [enCours ? `Essai ${Math.min(joues + 1, total)} sur ${total}` : '', lecture?.libelle].filter(Boolean).join(' · ') || 'Est-ce équilibré ?',
    precision: [
      lecture?.phrase ?? (enCours ? 'L’ordinateur joue les deux camps.' : `L’ordinateur joue ${total} fois ce combat, seul, et vous dit qui gagne.`),
      avant ? `L’essai d’avant : ${pluriel(avant.victoires, 'victoire')} sur ${avant.combats}.` : '',
    ].filter(Boolean).join(' '),
    gestes: [enCours ? { nom: 'Arrêter', attrs: 'data-a="arreterLaMesure"' } : { nom: lecture ? 'Refaire l’essai' : 'Faire l’essai', attrs: 'data-a="mesurerLaRencontre"' }, ...(bilan ? [] : lireLeRecit(journaux))],
  }];
}

/** Le dernier combat joué : son issue, et qui y reste debout. */
const dernierCombat = ({ bilan, journaux }: RencontreOuverte): ReglageDuCombat[] => (bilan ? [{
  nom: bilan.issue, gestes: lireLeRecit(journaux),
  precision: bilan.camps.map(({ titre, survivants }) => `${titre} : ${survivants.map(({ nom, etat }) => `${nom} (${etat})`).join(', ') || 'personne'}.`).join(' '),
}] : []);

function ouverteEnScene(r: RencontreOuverte, tenu: TerrainTenu): VueDeLaRencontre {
  const { nom, terrain, camps, cadence, refus } = r;
  const regarder = camps.every((c) => c.main === 'ordinateur');
  const [allies, ennemis] = (['groupe', 'ennemis'] as const).map((c) => camp(camps.find((x) => x.camp === c)!, r, tenu.choisi));
  return {
    sorte: 'ouverte', nom: { valeur: nom, nomme: 'Nom de la rencontre', attrs: 'data-a="nomDeLaRencontre"' }, refus: tenu.refus,
    outils: [{ nom: 'Toutes les rencontres', attrs: 'data-a="quitterLaRencontre"' }, { nom: 'Exporter', attrs: 'data-a="exporterLaRencontre"' }, { nom: 'Supprimer', attrs: 'data-a="supprimerLaRencontre"' }],
    camps: [allies, ennemis],
    terrain: {
      nom: terrain, aide: camps.some((c) => c.lignes.length) ? 'Glissez un pion pour le déplacer.' : null,
      gestes: [{ nom: 'Changer de terrain', attrs: 'data-a="changerDeTerrain"' }, ...defaire(tenu)],
    },
    reglages: [
      { nom: 'Cadence', precision: cadence.aide, modes: cadence.offres.map(([k, libelle]) => ({ nom: libelle, tenue: k === cadence.tenue, attrs: `data-a="cadenceDuCombat" data-k="${k}"` })) },
      ...essais(r), ...dernierCombat(r),
    ],
    appel: { nom: regarder ? 'Regarder le combat' : 'Jouer le combat', attrs: 'data-a="jouerLaRencontre"', fermee: refus ?? null },
  };
}

/** Ce que la page Rencontres montre : la rencontre ouverte et son terrain, sinon toutes, chacune ses deux camps face à face. */
export function rencontresEnScene({ liste, ouverte }: PageDesRencontres, tenu: TerrainTenu): VueDeLaRencontre {
  if (ouverte) return ouverteEnScene(ouverte, tenu);
  return {
    sorte: 'liste', refus: null, vide: 'Aucune rencontre. Commencez-en une, puis ajoutez-y vos personnages et des adversaires.',
    outils: outilsDeLAtelier('personnages'),
    rencontres: liste.map(({ nom, camps: { groupe, ennemis }, terrain }) => ({
      nom, attrs: `data-a="voirLaRencontre" data-k="${esc(nom)}"`, camps: [groupe.map((f) => f.id), ennemis.map((f) => f.id)],
      precision: `${ennemis.length || !groupe.length ? adversaires(ennemis.length) : ''}${ennemis.length && groupe.length ? ', ' : ''}${groupe.length ? pluriel(groupe.length, 'allié') : ''} · ${terrain}`,
    })),
    appel: { nom: 'Nouvelle rencontre', attrs: 'data-a="nouvelleRencontre"' },
  };
}

/** Les dessins de la page, chaque personnage à sa figure ; rien d'une fiche fautive. */
export const dessinsDesRencontres = ({ liste, ouverte }: PageDesRencontres, dessins: DessinsDeLHote): DessinsDeLHote => dessinsAuxFigures([
  ...liste.flatMap(({ camps }) => [...camps.groupe, ...camps.ennemis]), ...(ouverte?.camps.flatMap((c) => c.lignes.flatMap(({ id, figure }) => (figure ? [{ ...figure, id }] : []))) ?? []),
], dessins);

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
      corps: `${choix('Lieu', 'data-a="lieuDuTirage"', d.lieux, d.lieu)}${rubrique({ texte: 'Danger' })}${segments(d.dangers.map(([k, n]) => [k, esc(n)] as const), d.danger, 'data-a="dangerDuTirage"')}<p>${
        d.ajuste ? 'L’ordinateur joue ensuite quelques essais et ajuste leur nombre à vos alliés.' : 'Sans allié ajouté, le danger est celui de quatre personnages débutants.'}</p>`,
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
    case 'dans': return {
      titre: 'Ajouter à une rencontre', fermer,
      corps: [
        `<p>${esc(d.qui.join(', '))}</p>`,
        d.rencontres.length ? choix('Rencontre', 'data-a="versLaRencontre"', { entrees: [{ cle: '', nom: 'Nouvelle rencontre' }, ...d.rencontres.map((nom) => ({ cle: nom, nom }))] }, d.vers) : '',
        rubrique({ texte: 'Camp' }), segments(d.camps.map(([k, n]) => [k, n] as const), d.camp, 'data-a="campDansLaRencontre"'),
        d.refus ? avertissement(d.refus) : '',
      ].join(''),
      pied: plaque('Annuler', fermer) + plaque('Ajouter', 'data-a="poserDansLaRencontre"', { armee: true }),
    };
  }
}
