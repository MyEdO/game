/**
 * LE CŒUR DE L'HÔTE TEXTE (#2898, plan v3 étape 4) : le fichier de partie, son rejeu et le geste suivant, sans
 * écran ni disque. Le fichier (JSONL) est la vérité de la partie : un en-tête (`EnteteDuFichier`), puis une ligne par geste
 * appliqué (`Geste`). Le rejeu ouvre la partie de l'en-tête, un scénario de test lancé, pris au catalogue de la partie
 * (`ouvrirLaPartie`), ou une campagne du jeu à son écran de campagne (`ouvrirLaCampagne`, MyEdO/game#7230), puis rejoue
 * chaque ligne ; après chaque appel, l'hôte reprend tous les jetons programmés sur l'horloge
 * virtuelle du noyau (`horlogeVirtuelle`), jusqu'à ce qu'il n'en reste aucun. Un geste en erreur (validation, permission,
 * règle) n'est pas écrit. Plusieurs parties s'ouvrent dans un contexte JS, une seule branchée (`proprietaireDuJeu.ts`).
 */
import {
  horlogeVirtuelle,
  type BuiltinCampaign,
  type Jeu,
  type LigneDuJournal,
  type Livre,
  type Partie,
  type ResultatDeLAppel,
  humanizeRefus,
} from '../../src/noyau/index';
import {
  ErreurDeGeste,
  nouvellesEntrees,
  valider,
  type EntreesDeLEntete,
  type JeuOuvert,
  type PartieAuGroupe,
  type TenueDesJetons,
} from '../../src/hote/partie';
import { texteAuJournal } from '../../src/hote/journal';
import { nouvelEntete, ouvrirLaPartie, type Entete } from '../../src/hote/partieDeTest';
import { ouvrirLaCampagne } from '../../src/hote/partieDeCampagne';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import { envoyerLIntention, gesteDuVerbe, intentionDuGeste, lireGeste, type Geste, type PistesDeLecture } from '../../src/hote/geste';
import { estObjet } from '../../src/lib/objet.mjs';
import { appelEcrit } from './outils';
import { tableTotale } from '../../src/lib/tableTotale';

/** Les pistes de lecture de l'hôte texte : l'appel de `lire` qui montre la suite d'un refus. */
export const PISTES_DU_TEXTE: PistesDeLecture = {
  vue: ` (${appelEcrit('lire', { quoi: 'vue' })})`,
  verbe: (id) => ` (${appelEcrit('lire', { quoi: 'verbes', id })})`,
};

/** L'en-tête d'un fichier de partie : un scénario de test (`Entete`), ou une campagne du jeu, et les entrées de la partie.
 *  MyEdO/game#7230 */
export type EnteteDuFichier = Entete | (EntreesDeLEntete & { campagne: string });

/** La campagne `id` des campagnes `campagnes`, ou l'erreur de validation qui la refuse. */
function campagneDeLEntete(campagnes: readonly BuiltinCampaign[], id: string): BuiltinCampaign {
  const campagne = campagnes.find((c) => c.id === id);
  if (!campagne) throw new ErreurDeGeste('validation', `campagne inconnue : ${id} (${campagnes.map((c) => c.id).join(', ') || 'aucune au jeu'})`);
  return campagne;
}

/** L'en-tête d'une partie neuve sur exactement l'un des deux : un scénario du catalogue `catalogue` (`nouvelEntete`), ou une
 *  campagne de `campagnes` ; ou l'erreur de validation qui le refuse. MyEdO/game#7230 */
export function nouvelEnteteDuFichier(
  catalogue: readonly TestScenario[],
  campagnes: readonly BuiltinCampaign[],
  { scenario, campagne, ...options }: { scenario?: unknown; campagne?: unknown } & Parameters<typeof nouvellesEntrees>[0],
): EnteteDuFichier {
  valider((scenario === undefined) !== (campagne === undefined), 'en-tête : `scenario` ou `campagne`, exactement l’un des deux');
  if (scenario !== undefined) return nouvelEntete(catalogue, String(scenario), options);
  return { campagne: campagneDeLEntete(campagnes, String(campagne)).id, ...nouvellesEntrees(options) };
}

/** Le texte d'un fichier : l'en-tête, sur un scénario du catalogue `catalogue` ou une campagne de `campagnes`, puis les
 *  gestes. */
export function lireLeFichier(catalogue: readonly TestScenario[], campagnes: readonly BuiltinCampaign[], texte: string): { entete: EnteteDuFichier; gestes: Geste[] } {
  const lignes = texte.split('\n').filter((l) => l.trim() !== '');
  valider(lignes.length > 0, `fichier de partie vide : ${appelEcrit('nouvelle')} d’abord`);
  const json = lignes.map((l, i) => {
    try {
      return JSON.parse(l) as unknown;
    } catch {
      throw new ErreurDeGeste('validation', `ligne ${i + 1} du fichier : JSON illisible`);
    }
  });
  const [tete, ...reste] = json;
  valider(estObjet(tete), 'en-tête : objet JSON attendu');
  const e = tete as Record<string, unknown>;
  const entete = nouvelEnteteDuFichier(catalogue, campagnes, { scenario: e.scenario, campagne: e.campagne, graine: e.graine as number, cadence: e.cadence, desFixes: e.desFixes, regles: estObjet(e.regles) ? e.regles : {}, coeur: e.coeur });
  return { entete, gestes: reste.map(lireGeste) };
}

/** La ligne écrite d'un en-tête ou d'un geste. */
export const ligneDuFichier = (v: EnteteDuFichier | Geste): string => `${JSON.stringify(v)}\n`;

/** Une ligne du journal de la partie, numérotée depuis le lancement, avec le pas qui l'a écrite (0 : le lancement)
 *  et l'acteur courant au moment de l'écriture. */
export interface LigneNumerotee {
  n: number;
  pas: number;
  ligne: LigneDuJournal;
  /** Écrite pendant une reprise de jeton (tour de l'IA, beat différé), et non par le geste lui-même. */
  differee: boolean;
}

/** Une partie rejouée : la partie ouverte, la tenue de ses jetons, son en-tête, ses gestes, son journal entier, et le nombre de jetons repris
 *  après chaque pas (0 : le lancement). */
export interface PartieRejouee {
  partie: Partie;
  jetons: TenueDesJetons;
  entete: EnteteDuFichier;
  gestes: Geste[];
  journal: LigneNumerotee[];
  reprises: number[];
}

/** Absorbe le résultat d'un appel : ses lignes au journal, puis la reprise de tous ses jetons sur l'horloge virtuelle
 *  du noyau (`horlogeVirtuelle`), le nombre de reprises noté au pas. */
function absorber(r: PartieRejouee, resultat: ResultatDeLAppel, pas: number): void {
  const { jetons } = r;
  const lire = (res: ResultatDeLAppel, differee: boolean) => {
    for (const ligne of res.journal) r.journal.push({ n: r.journal.length, pas, ligne, differee });
    return jetons.programmes(res);
  };
  r.reprises[pas] = horlogeVirtuelle((id) => lire(jetons.reprendre(id), true), lire(resultat, false)).vider();
}

/** Joue un geste sur la partie rejouée : son verbe et ses arguments contrôlés sur l'état courant (`gesteDuVerbe`), au
 *  jeu comme au rejeu, l'intention contrôlée, envoyée, ses jetons repris. L'issue de la partie fait foi : `hors-allowlist`
 *  est une erreur de validation, `refusee` une erreur de permission ; un verbe qui lève est une erreur de validation. Le
 *  geste écrit est le geste contrôlé. Rend les lignes de journal du geste. */
export function jouerUnGeste(r: PartieRejouee, lu: Geste): LigneNumerotee[] {
  const geste = gesteDuVerbe(r.partie.etat(), lu, PISTES_DU_TEXTE);
  const intention = intentionDuGeste(r.partie.etat(), geste);
  // Le moteur mute en place (combattants, scène) : l'empreinte se prend AVANT l'appel, jamais sur l'état d'avant relu après.
  const avant = r.partie.etat();
  const faitsAvant = empreinteDesFaits(avant);
  const refusAvant = avant.refus;
  const resultat = envoyerLIntention(r.partie, intention);
  // Un geste a un effet s'il change les FAITS ou programme une suite ; un événement émis seul (`move_blocked`) informe.
  if (!resultat.evenements.some((e) => e.type === 'programme') && empreinteDesFaits(r.partie.etat()) === faitsAvant) {
    throw new ErreurDeGeste('regle', `${intention.type} sans effet${ceQueDitLeJeu(refusAvant, r.partie.etat(), resultat)}`);
  }
  const debut = r.journal.length;
  r.gestes.push(geste);
  absorber(r, resultat, r.gestes.length);
  return r.journal.slice(debut);
}

/** Le service `persisterLeHeros` de l'hôte texte : il ne persiste aucun héros, une partie se rejoue de son fichier
 *  (en-tête et gestes), sans roster. */
const ignorerLeHeros = (): void => {};

/** Rejoue un fichier : la partie ouverte sur l'en-tête et sur ce que le jeu `jeu` déclare, son scénario lancé, pris au
 *  catalogue `catalogue`, ou sa campagne, prise à `campagnes`, à son écran de campagne, son lancement absorbé s'il y en a
 *  un, chaque geste rejoué. Une ligne qui ne se rejoue plus ferme la partie et lève, avec son rang (1 : l'en-tête, le
 *  lancement). */
export function rejouer(catalogue: readonly TestScenario[], campagnes: readonly BuiltinCampaign[], jeu: JeuOuvert<Livre>, entete: EnteteDuFichier, gestes: readonly Geste[]): PartieRejouee {
  let r: PartieRejouee | null = null;
  let ligne = 1;
  try {
    const o: PartieAuGroupe & { lancement?: ResultatDeLAppel } = 'campagne' in entete
      ? ouvrirLaCampagne(campagneDeLEntete(campagnes, entete.campagne), jeu, entete, ignorerLeHeros, 0)
      : ouvrirLaPartie(catalogue, jeu, entete, ignorerLeHeros);
    r = { partie: o.partie, jetons: o.jetons, entete, gestes: [], journal: [], reprises: [] };
    if (o.lancement) absorber(r, o.lancement, 0);
    for (const geste of gestes) {
      ligne++;
      jouerUnGeste(r, geste);
    }
    return r;
  } catch (erreur) {
    r?.partie.fermer();
    const message = erreur instanceof Error ? erreur.message : String(erreur);
    throw new ErreurDeGeste('validation', `ligne ${ligne} du fichier ne se rejoue plus : ${message}`);
  }
}

/** L'empreinte de données JSON : FNV-1a 32 bits (fonctions exclues, `Map` et `Set` par leurs entrées). */
function fnv1a(donnees: object): string {
  const texte = JSON.stringify(donnees, (_cle, v: unknown) => (typeof v === 'function' ? undefined : v instanceof Map || v instanceof Set ? [...v] : v));
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Les champs qui DISENT sans être un fait de jeu : le journal de la partie, son compte (`lignesAuJournal`), l'archive de
 *  ses faits du tour (`faitsDuTour`), et le refus opposé au geste (`refusVisible.ts`). Un geste qui ne change qu'eux n'a
 *  rien changé à la partie. */
const PAROLE = ['journal', 'lignesAuJournal', 'faitsDuTour', 'refus'] as const satisfies readonly (keyof Jeu)[];

/** L'empreinte de l'état, pour comparer deux rejeux ou l'état d'avant et d'après un geste : ses données hors de son
 *  catalogue, le contenu que la partie possède (`CatalogueDeLaPartie.catalogue`), que seul `Partie.recomposer` remplace,
 *  jamais un geste. */
export const empreinte = (etat: Jeu): string => fnv1a({ ...etat, catalogue: null });

/** L'empreinte des FAITS de l'état : l'état sans sa parole (`PAROLE`). */
const empreinteDesFaits = (etat: Jeu): string => fnv1a({ ...etat, catalogue: null, ...tableTotale(PAROLE, () => null) });

/** Ce que le jeu a dit d'un geste sans effet : le refus neuf, sinon les lignes du journal de la partie, sinon les événements
 *  informatifs émis (`move_blocked`). */
function ceQueDitLeJeu(refusAvant: Jeu['refus'], apres: Jeu, resultat: ResultatDeLAppel): string {
  if (apres.refus && apres.refus !== refusAvant) return ` : ${humanizeRefus(apres.refus.raison)}`;
  const dites = resultat.journal.flatMap((l) => { const texte = l.de === 'journal' ? texteAuJournal(l.entree, apres) : null; return texte === null ? [] : [texte]; });
  if (dites.length) return ` : ${dites.join(' ')}`;
  const emis = resultat.evenements.flatMap((e) => (e.type === 'emis' ? [e.evt] : []));
  return emis.length ? ` : ${[...new Set(emis)].join(', ')}` : '';
}
