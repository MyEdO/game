/** La page Rencontres de l'atelier : la liste et la rencontre ouverte en vue du gabarit `rencontreDeScene`, et ses dialogues en
 *  données de `dialogue`. Le projet donne les valeurs, la page écoute les gestes (`data-a`). MyEdO/game#7507,
 *  MyEdO/game#6553 */
import type { dialogue } from '../kit/dialogues';
import type { DessinsDeLHote } from '../kit/elements';
import { esc, plaque, portrait } from '../kit/kit';
import type { GesteDeScene } from '../kit/piecesDeScene';
import type { CampEnScene, ReglageDuCombat, VueDeLaRencontre } from '../kit/rencontreDeScene';
import { champ, segments } from '../kit/saisies';
import { glose, pluriel, rubrique } from '../kit/textes';
import type { PionDuPlacement } from '../../src/hote/editeur';
import { buste, figurine } from './figures';
import { choix, type ListeDAtelier } from './saisieDAtelier';
import { entreeDuSignalement } from './signalement';
import { encadreDAtelier, type EncadreDAtelier } from './vueDAtelier';

type Camp = 'ennemi' | 'allie';
/** Ce que montre un personnage, sous un id que lui seul porte sur la page. */
type Figure = { id: string } & Pick<PionDuPlacement, 'portee' | 'forme' | 'camp'>;
export interface LigneDesRencontres { nom: string; terrain: string; camps: Record<Camp, readonly Figure[]> }
/** Ce que dit un combat joué : son issue, et qui reste debout dans chaque camp. */
export interface BilanDeLaRencontre { issue: string; camps: readonly { titre: string; survivants: readonly { nom: string; etat: string }[] }[] }
/** Un camp : qui le dirige, et ses lignes, `ids` ceux qu'une ligne réunit ; `figure`, ce que montre le portrait d'une ligne, absente d'une fiche fautive. */
interface CampOuvert {
  camp: Camp;
  titre: string;
  valeur: string;
  main: 'joueur' | 'ordinateur';
  lignes: readonly { id: string; ids: readonly string[]; nom: string; sousTitre: string; nombre: number; figure?: Omit<Figure, 'id'> }[];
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
  /** La cadence du combat : la tenue, toutes celles du jeu, et ce que fait la tenue. */
  cadence: { tenue: string; offres: readonly (readonly [string, string])[]; aide: string };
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

const adversaires = (n: number) => pluriel(n, 'adversaire');

/** Ce que l'écran dit d'un camp : son ajout, et ce qu'il est tant qu'il est vide. */
const MOTS: Record<Camp, { ajouter: string; vide: string }> = {
  allie: { ajouter: 'Ajouter un allié…', vide: 'Vos personnages, ou tout profil du jeu.' },
  ennemi: { ajouter: 'Ajouter un adversaire…', vide: 'Choisissez-les un à un, ou laissez le hasard composer leur bande.' },
};

/** Ce que l'hôte tient de la page : le terrain qui s'arrange seul, le pion choisi, ce qui se défait, et le refus du dernier déplacement. */
export interface TerrainTenu { enPlacement: boolean; choisi: string | null; defait: { annuler: boolean; retablir: boolean }; refus: string | null }

const PERSONNAGES: GesteDeScene = { nom: 'Personnages', attrs: 'data-a="lieu" data-k="personnages"' };
const defaire = ({ defait }: TerrainTenu): GesteDeScene[] => [
  { nom: 'Annuler', attrs: 'data-a="annulerLePlacement"', fermee: defait.annuler ? null : 'Rien à annuler.' },
  { nom: 'Rétablir', attrs: 'data-a="retablirLePlacement"', fermee: defait.retablir ? null : 'Rien à rétablir.' },
];

function camp({ camp: c, titre, valeur, main, lignes }: CampOuvert, { offre, tirage }: RencontreOuverte, choisi: string | null): CampEnScene {
  return {
    cle: c, titre, force: lignes.length ? `Force ${valeur}` : null, vide: MOTS[c].vide,
    quiDirige: ([['joueur', 'Vous'], ['ordinateur', 'L’ordinateur']] as const).map(([k, nom]) => ({ nom, tenue: k === main, attrs: `data-a="quiDirige" data-sorte="${c}" data-k="${k}"` })),
    lignes: lignes.map(({ id, ids, nom, sousTitre, nombre }) => ({
      id, nom, sousTitre, nombre, tenue: choisi !== null && ids.includes(choisi), attrs: `data-a="ficheDeLaRencontre" data-id="${esc(id)}"`,
      moins: `data-a="moinsDUn" data-id="${esc(id)}"`, plus: `data-a="plusDUn" data-id="${esc(id)}"`,
    })),
    ajout: choix('', `data-a="ajouterALaRencontre" data-sorte="${c}" data-codex="pnj" aria-label="${MOTS[c].ajouter}"`, offre, undefined, MOTS[c].ajouter),
    gestes: c === 'ennemi' ? [{ nom: 'Tirer au hasard…', attrs: 'data-a="tirerUneBande"' }, ...(tirage ? [{ nom: 'Tirer à nouveau', attrs: 'data-a="tirerANouveau"' }] : [])] : [],
    dit: (c === 'ennemi' && tirage) || null,
  };
}

/** Ce que « Jouer » va faire, dit avant le clic. */
function ceQuiVaSePasser({ camps, cadence }: RencontreOuverte): { precision: string; nom: string } {
  const [allies, ennemis] = (['allie', 'ennemi'] as const).map((c) => camps.find((x) => x.camp === c)!.main === 'joueur');
  if (!allies && !ennemis) return { precision: 'L’ordinateur dirige les deux camps, vous regardez.', nom: 'Regarder le combat' };
  const jets = cadence.tenue === 'manuel' ? 'Chaque jet attend votre geste.' : 'Les jets se lancent seuls.';
  const qui = allies && ennemis ? 'Vous dirigez les deux camps.' : allies ? 'Vous dirigez les alliés, l’ordinateur les adversaires.' : 'Vous dirigez les adversaires, l’ordinateur les alliés.';
  return { precision: `${qui} ${jets}`, nom: 'Jouer le combat' };
}

const lireLeRecit = (journaux: number): GesteDeScene[] => (journaux ? [{ nom: journaux > 1 ? `Lire les ${journaux} récits` : 'Lire le récit', attrs: 'data-a="lireLesCombats"' }] : []);

/** Les combats d'essai, que l'ordinateur joue seul ; rien tant que la rencontre ne se joue pas. */
function essais({ mesure, bilan, refus, journaux, essais: total }: RencontreOuverte): ReglageDuCombat[] {
  if (refus) return [];
  const { enCours = false, joues = 0, bande, lecture } = mesure ?? {};
  return [{
    nom: [enCours ? `${bande ? `Bande ${bande}, combat` : 'Combat'} ${Math.min(joues + 1, total)} sur ${total}` : '', lecture?.libelle].filter(Boolean).join(' · ') || 'Est-ce équilibré ?',
    precision: lecture?.phrase ?? (enCours ? 'L’ordinateur joue les deux camps.' : `L’ordinateur joue ${total} fois ce combat, seul, et vous dit qui gagne.`),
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
  const { precision, nom: jouer } = ceQuiVaSePasser(r);
  const appel = { nom: jouer, precision, attrs: 'data-a="jouerLaRencontre"', fermee: refus ?? null };
  if (tenu.enPlacement) return {
    sorte: 'placement', nom: 'Placer les pions', aide: 'Glissez chaque personnage sur sa case.', refus: tenu.refus, dit: null,
    outils: defaire(tenu), fini: { nom: 'Terminé', attrs: 'data-a="finirDePlacer"' }, appel,
  };
  const [allies, ennemis] = (['allie', 'ennemi'] as const).map((c) => camp(camps.find((x) => x.camp === c)!, r, tenu.choisi));
  return {
    sorte: 'ouverte', nom: { valeur: nom, nomme: 'Nom de la rencontre', attrs: 'data-a="nomDeLaRencontre"' }, refus: tenu.refus, dit: null,
    outils: [{ nom: 'Toutes les rencontres', attrs: 'data-a="quitterLaRencontre"' }, PERSONNAGES, { nom: 'Exporter', attrs: 'data-a="exporterLaRencontre"' }, { nom: 'Supprimer', attrs: 'data-a="supprimerLaRencontre"' }],
    camps: [allies, ennemis],
    terrain: { nom: terrain, gestes: [
      { nom: 'Placer les pions', attrs: 'data-a="placerSurLePlateau"', fermee: camps.some((c) => c.lignes.length) ? null : 'Ajoutez d’abord un personnage.' },
      { nom: 'Changer de terrain', attrs: 'data-a="changerDeTerrain"' },
      ...(tenu.defait.annuler ? [defaire(tenu)[0]] : []),
    ] },
    reglages: [
      { nom: 'Cadence', precision: cadence.aide, modes: cadence.offres.map(([k, libelle]) => ({ nom: libelle, tenue: k === cadence.tenue, attrs: `data-a="cadenceDuCombat" data-k="${k}"` })) },
      ...essais(r), ...dernierCombat(r),
    ],
    appel,
  };
}

/** Ce que la page Rencontres montre : la rencontre ouverte et son terrain, sinon toutes, chacune ses deux camps face à face. */
export function rencontresEnScene({ liste, ouverte }: PageDesRencontres, tenu: TerrainTenu): VueDeLaRencontre {
  if (ouverte) return ouverteEnScene(ouverte, tenu);
  const aide = entreeDuSignalement();
  return {
    sorte: 'liste', refus: null, dit: null, vide: 'Aucune rencontre. Commencez-en une, puis ajoutez-y vos personnages et des adversaires.',
    outils: [PERSONNAGES, { nom: 'Importer un fichier', attrs: 'data-a="importerFichier"' }, { nom: aide.libelle, attrs: `data-geste="${esc(aide.id)}"` }],
    rencontres: liste.map(({ nom, camps: { allie, ennemi }, terrain }) => ({
      nom, attrs: `data-a="voirLaRencontre" data-k="${esc(nom)}"`, camps: [allie.map((f) => f.id), ennemi.map((f) => f.id)],
      precision: `${ennemi.length || !allie.length ? adversaires(ennemi.length) : ''}${ennemi.length && allie.length ? ', ' : ''}${allie.length ? pluriel(allie.length, 'allié') : ''} · ${terrain}`,
    })),
    appel: { nom: 'Nouvelle rencontre', attrs: 'data-a="nouvelleRencontre"' },
  };
}

/** Les dessins de la page, chaque personnage à sa figure ; rien d'une fiche fautive. */
export function dessinsDesRencontres({ liste, ouverte }: PageDesRencontres, dessins: DessinsDeLHote): DessinsDeLHote {
  const figures = new Map([...liste.flatMap(({ camps }) => [...camps.allie, ...camps.ennemi]), ...(ouverte?.camps.flatMap((c) => c.lignes.flatMap(({ id, figure }) => (figure ? [{ ...figure, id }] : []))) ?? [])].map((f) => [f.id, f]));
  return {
    ...dessins,
    portrait: (id, taille) => { const f = figures.get(id); return f ? portrait(buste(f, f.camp), f.camp, { taille }) : ''; },
    figurine: (id, versLaGauche) => { const f = figures.get(id); return f ? figurine(f, versLaGauche ? 'ennemi' : 'heros') : ''; },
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
