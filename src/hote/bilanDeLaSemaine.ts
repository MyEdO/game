/**
 * LE BILAN DE LA SEMAINE (MyEdO/game#7875) : ce que la semaine a laissé à la bande, lu dans les entrées que le journal en a écrites et que
 * lit le siège local ; à chacun ce qui l'a touché, à chaque quartier tenu ce qu'il a rapporté, à la bourse ce qui l'a remplie et vidée,
 * et ce que la bande sait des autres.
 */
import {
  formatMoney,
  fromBrass,
  lieuDuGroupe,
  membresDeLaCompagnieDuGroupe,
  objetPossede,
  porteursDuPot,
  REGLE_DES_GAGES,
  retenusDuGroupe,
  toBrass,
  toDate,
  unitesDeLObjet,
  type Combatant,
  type EntreeDuJournal,
  type Money,
} from '../noyau/index';
import { enTete, nomEtNombre, t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { bandeEnScene, groupeEnScene, type MembreDeLaBande } from './enScene';
import type { PartieDeLHote } from './jouerLeJeu';
import { libelleDeLaSource, libelleDeLObjetPossede, nomDeLAcquis, redigerLEntree, redigerSansRattache, seLitAuSiege } from './journal';
import { raconter } from './nouvelles';
import { effetDe, enTeteEtSuite, jourDit } from './semaine';

type Partie = ReturnType<PartieDeLHote['partie']['etat']>;
type Fait = Extract<EntreeDuJournal, { sorte: 'fait' }>;
type FaitDuTour = Extract<EntreeDuJournal, { sorte: 'tour' }>['fait'];

/** Ce qui est arrivé à ceux que la semaine a traités de même : une ligne par effet, et le ton du plus grave. */
export interface CarteDuBilan {
  membres: Pick<MembreDeLaBande, 'id' | 'nom' | 'rang' | 'bete'>[];
  /** Leurs noms, chacun son compte. */
  noms: string;
  lignes: string[];
  ton: 'bien' | 'blesse' | 'nouvelle';
}

export interface BilanDeLaSemaine {
  sous: string;
  meneurs: CarteDuBilan[];
  hommes: CarteDuBilan[];
  /** Ce qui est arrivé à la bande entière, une phrase chacun. */
  bande: string[];
  /** Ce que chaque quartier tenu a rapporté. */
  quartiers: { nom: string; lignes: string[] }[];
  /** La bourse au premier jour, `null` quand le journal ne remonte plus jusque-là ; ce qui l'a changée, son signe et son montant ; et ce qu'il en reste. */
  comptes: { depart: Money | null; lignes: { nom: string; signe: string; depense: boolean; montant: Money }[]; reste: Money };
  ailleurs: string[];
  prets: number;
  membres: number;
}

const estLaCloture = (e: EntreeDuJournal): boolean => e.sorte === 'tour' && e.fait.genre === 'cloture';
/** Ce que la fin d'un tour laisse encore à jouer : l'Exposition de ce qu'un quartier a rapporté. */
const suitLaCloture = (e: EntreeDuJournal): boolean => (e.sorte === 'jalon' && e.jalon.flux === 'corruption') || e.sorte === 'jet' || (e.sorte === 'fait' && e.fait.genre === 'corruption');

/** Une semaine de la bande : ce que le journal en a écrit, et sa bourse commune au premier jour, en sous ; `null` quand le journal ne remonte plus jusque-là. */
export interface SemaineVecue { entrees: EntreeDuJournal[]; depart: number | null }

const bourse = (s: Partie): number => toBrass(groupeEnScene(s).argent);
const somme = (lignes: readonly { sous: number }[]): number => lignes.reduce((n, l) => n + l.sous, 0);

/** Une semaine qui commence. */
export const semaineNeuve = (s: Partie): SemaineVecue => ({ entrees: [], depart: bourse(s) });

/** La semaine en cours au journal de `s` ; `finie` : la dernière que le monde a close. PUR. */
export function semaineAuJournal(s: Partie, finie: boolean): SemaineVecue {
  const { journal, reperesDuJournal } = s;
  const clotures = journal.flatMap((e, i) => (estLaCloture(e) ? [i] : []));
  const avant = clotures[clotures.length - (finie ? 2 : 1)] ?? -1;
  const debut = journal.findIndex((e, i) => i > avant && (avant < 0 || !suitLaCloture(e)));
  if (debut < 0) return semaineNeuve(s);
  const entrees = journal.slice(debut);
  const tenue = s.lignesAuJournal - reperesDuJournal[debut].rang === entrees.length && (avant >= 0 || reperesDuJournal[debut].rang === 0);
  return { entrees, depart: tenue ? bourse(s) - somme(mouvementsDe(entrees, s)) : null };
}

/** Les faits d'un membre que le bilan dit de la phrase du journal : ce qui lui reste une fois la semaine passée. */
const DURABLES: ReadonlySet<Fait['fait']['genre']> = new Set(['corruption', 'mortSuspendue', 'presence', 'maladie', 'mutation', 'sequelle', 'psychologie', 'niveauDeCarriere', 'standing', 'trainDeVie', 'logement', 'privation', 'aideMedicale', 'depot', 'ouvrage'] as const);
/** Les faits du tour de la bande que ses cartes, ses quartiers ou sa bourse disent déjà, ou qui n'annoncent que la suite. */
const DITS_AUTREMENT: ReadonlySet<FaitDuTour['genre']> = new Set(['ordre', 'depart', 'arrivee', 'rencontre', 'cloture', 'rapport', 'plans-suivis', 'hommes-equipes'] as const);

/** Ce qui se lit avant les autres nouvelles de la bande : son repaire perdu, le rapport de son éclaireur. */
const passeDevant = (e: EntreeDuJournal): boolean => e.sorte === 'tour' && (e.fait.genre === 'repli' || e.fait.genre === 'eclaireur');

/** Les noms de `noms`, chacun son compte. */
const comptes = (noms: readonly string[]): string => [...new Set(noms)].map((nom) => nomEtNombre({ nom, nombre: noms.filter((x) => x === nom).length })).join(', ');
const fois = (nom: string, n: number): string[] => Array.from({ length: Math.abs(n) }, () => nom);

/** La phrase `texte` sous la carte de `nom`, qui l'a déjà nommé. */
const sansLeNom = (texte: string, nom: string): string => (texte.startsWith(nom) ? enTete(texte.slice(nom.length).replace(/^[\s:]+/, '')) : texte);

/** Le fait `e` change-t-il le compte de la Corruption ? */
const compteLaCorruption = (e: Fait): e is Fait & { fait: Extract<Fait['fait'], { genre: 'corruption'; total: number }> } => e.fait.genre === 'corruption' && 'total' in e.fait;

/** Les faits `siens` d'un membre, ses Points de Corruption gagnés et perdus réunis en un seul ; aucun s'ils se valent. */
function corruptionReunie(siens: readonly Fait[]): Fait[] {
  const comptes = siens.filter(compteLaCorruption), [dernier] = comptes.slice(-1), net = comptes.reduce((n, { fait }) => n + fait.valeur, 0);
  return [...(dernier && net ? [{ ...dernier, fait: { ...dernier.fait, valeur: net } }] : []), ...siens.filter((e) => !compteLaCorruption(e))];
}

/** Ce que la semaine a fait au membre `heros`, une ligne par effet. */
function lignesDuMembre(entrees: readonly EntreeDuJournal[], { id, items }: Pick<Combatant, 'id' | 'items'>): string[] {
  const siens = corruptionReunie(entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.cible === id ? [e] : [])));
  const effets = siens.flatMap(({ fait, source }) => (fait.genre === 'effet' && fait.valeur > 0 && source?.entite?.kind === 'activite' ? effetDe(source.entite.id) ?? [] : []));
  const occupations = entrees.flatMap((e) => (e.sorte === 'geste' && e.acteur?.id === id && e.geste.verbe === 'accepterLOffre' && !e.geste.lieu ? [e.geste.offre] : []));
  const appris = entrees.flatMap((e) => (e.sorte === 'nouvelles' && e.acteur.id === id ? (e.faits.length ? e.faits.map((f) => t('ecran.bilan.appris', { nouvelle: raconter(f) })) : [t('ecran.bilan.rienAppris')])
    : e.sorte === 'narration' && e.acteur?.id === id ? [e.texte] : []));
  const acquis = [
    ...siens.flatMap(({ fait }) => (fait.genre === 'acquis' ? [fait.acquis] : [])),
    ...entrees.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'plans-suivis' ? e.fait.progres.flatMap((p) => (p.heros.id === id ? p.acquis : [])) : [])),
  ];
  const biens = new Map<string, number>();
  for (const { fait } of siens) if (fait.genre === 'possession') biens.set(libelleDeLObjetPossede(fait.objet), (biens.get(libelleDeLObjetPossede(fait.objet)) ?? 0) + fait.valeur);
  const portes = (nom: string): number => (items ?? []).reduce((n, i) => n + (libelleDeLObjetPossede(objetPossede(i)) === nom ? unitesDeLObjet(i) : 0), 0);
  for (const [nom, n] of biens) biens.set(nom, Math.min(n, portes(nom)));
  const [recus, perdus] = [1, -1].map((sens) => comptes([...biens].flatMap(([nom, n]) => (n * sens > 0 ? fois(nom, n) : []))));
  const px = siens.reduce((n, { fait }) => n + (fait.genre === 'px' && fait.valeur > 0 ? fait.valeur : 0), 0);
  return [
    ...occupations, ...new Set(effets), ...appris,
    ...(px ? [t('ecran.bilan.px', { px })] : []),
    ...(acquis.length ? [t('ecran.bilan.progres', { quoi: comptes(acquis.map(nomDeLAcquis)) })] : []),
    ...(recus ? [t('ecran.bilan.recu', { quoi: recus })] : []), ...(perdus ? [t('ecran.bilan.perdu', { quoi: perdus })] : []),
    ...new Set(siens.flatMap((e) => (DURABLES.has(e.fait.genre) || (e.fait.genre === 'gages' && (e.fait.depart || e.fait.valeur === 0)) ? [redigerSansRattache(e)].flatMap((texte) => (texte ? [sansLeNom(texte, e.nom)] : [])) : []))),
  ];
}

/** Une carte par membre, ou par groupe de ceux dont les lignes sont les mêmes ; qui n'a rien vécu n'en a pas. */
function cartesDe(membres: readonly MembreDeLaBande[], entrees: readonly EntreeDuJournal[], heros: ReadonlyMap<string, Combatant>): CarteDuBilan[] {
  const parLignes = new Map<string, Omit<CarteDuBilan, 'noms'>>();
  for (const { id, nom, rang, bete, vie: [reste, max] } of membres) {
    const lignes = [...lignesDuMembre(entrees, heros.get(id)!), ...(reste < max ? [t('ecran.bilan.blesse', { reste, max })] : [])];
    if (!lignes.length) continue;
    const cle = lignes.join('\n');
    const carte = parLignes.get(cle) ?? { membres: [], lignes, ton: reste < max ? 'blesse' as const : 'bien' as const };
    carte.membres.push({ id, nom, rang, bete });
    parLignes.set(cle, carte);
  }
  return [...parLignes.values()].map((c) => ({ ...c, noms: comptes(c.membres.map((m) => m.nom)) }));
}

/** Le rapport d'un quartier que la bande tient. */
const estRapport = (e: EntreeDuJournal, s: Partie): e is Extract<EntreeDuJournal, { sorte: 'tour' }> & { fait: Extract<FaitDuTour, { genre: 'rapport' }> } =>
  e.sorte === 'tour' && e.fait.genre === 'rapport' && e.fait.compagnie.id === s.compagnieDuGroupe;

/** Les quartiers que la bande tient, et ce que chacun a rapporté : l'argent, qui a reçu quoi, qui s'y est exposé à la Corruption. */
function quartiersDe(entrees: readonly EntreeDuJournal[], s: Partie): BilanDeLaSemaine['quartiers'] {
  return entrees.flatMap((e, i) => {
    if (!estRapport(e, s)) return [];
    const { lieu: { nom }, argent } = e.fait;
    const suite = entrees.slice(i + 1), fin = suite.findIndex((x) => x.sorte === 'tour');
    const siens = fin < 0 ? suite : suite.slice(0, fin);
    const faits = siens.flatMap((x) => (x.sorte === 'fait' && x.source?.libelle === nom ? [x] : []));
    const parPorteur = new Map<string, string[]>();
    for (const { fait, nom: porteur } of faits) if (fait.genre === 'possession' && fait.valeur > 0) parPorteur.set(porteur, [...parPorteur.get(porteur) ?? [], ...fois(libelleDeLObjetPossede(fait.objet), fait.valeur)]);
    const lignes = [
      ...(argent > 0 ? [formatMoney(fromBrass(argent))] : []),
      ...[...parPorteur].map(([porteur, objets]) => t('ecran.bilan.recuPar', { objets: comptes(objets), nom: porteur })),
      ...siens.flatMap((x) => (x.sorte === 'jalon' && x.jalon.flux === 'corruption' && x.jalon.test === 'exposition' ? [t('ecran.bilan.expose', { nom: x.jalon.porteur.nom })] : [])),
    ];
    return [{ nom, lignes: lignes.length ? lignes : [t('ecran.bilan.rienDePris')] }];
  });
}

/** Ce qui a rempli et vidé la bourse commune (`porteursDuPot`), par ce qui l'a payé ou versé ; un partage entre ses porteurs s'y annule. */
function mouvementsDe(entrees: readonly EntreeDuJournal[], s: Partie): { nom: string; sous: number }[] {
  const pot = new Set(porteursDuPot(s, membresDeLaCompagnieDuGroupe(s)).map((h) => h.id));
  const payes = new Set(entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'gages' && e.fait.valeur > 0 && !pot.has(e.fait.cible) ? [e.fait.cible] : []))).size;
  const parNom = new Map<string, number>();
  for (const e of entrees) {
    if (e.sorte !== 'fait' || (e.fait.genre !== 'argent' && e.fait.genre !== 'logement') || !pot.has(e.fait.cible)) continue;
    const nom = e.fait.genre === 'logement' ? t('rf.nightInn')
      : e.source?.entite?.id === REGLE_DES_GAGES ? t(payes === 1 ? 'ecran.bilan.gagesDUn' : 'ecran.bilan.gages', { n: payes })
        : (e.source && libelleDeLaSource(e.source)) ?? e.nom;
    parNom.set(nom, (parNom.get(nom) ?? 0) + e.fait.valeur);
  }
  return [...parNom].flatMap(([nom, sous]) => (sous ? [{ nom, sous }] : []));
}

/** La bande du groupe est-elle de ceux que nomme le fait `f` ? */
const nousNomme = (f: FaitDuTour, nous: ReadonlySet<string>): boolean =>
  Object.values(f).flat(2).some((v) => typeof v === 'object' && v !== null && 'id' in v && nous.has(String(v.id)));

/** Le fait `f` comme le bilan le dit au joueur : sa bande et sa faction, `nous`, y sont « vos gens ». */
function nousY<T>(f: T, nous: ReadonlySet<string>): T {
  if (Array.isArray(f)) return f.map((x) => nousY(x, nous)) as T;
  if (typeof f !== 'object' || f === null) return f;
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, k === 'nom' && 'id' in f && nous.has(String(f.id)) ? t('ecran.bilan.vosGens') : nousY(v, nous)])) as T;
}

/** La phrase du bilan pour l'entrée `e` : un objectif que la bande `nous` porte est celui du joueur. */
const phraseDuBilan = (e: Extract<EntreeDuJournal, { sorte: 'tour' | 'etatDuLieu' }>, nous: ReadonlySet<string>): string =>
  redigerLEntree(e.sorte === 'tour' && (e.fait.genre === 'objectif-rempli' || e.fait.genre === 'objectif-echoue') && e.fait.porteur && nous.has(e.fait.porteur.id) ? { ...e, fait: { ...e.fait, porteur: undefined } } : nousY(e, nous))!;

/** Le bilan de la semaine `entrees`, que la bourse a commencée à `depart`, dans l'état `s`. PUR. */
export function bilanDeLaSemaine(s: Partie, { entrees, depart }: SemaineVecue): BilanDeLaSemaine {
  const lues = entrees.filter((e) => !e.ailleurs && seLitAuSiege(e, s));
  const bande = bandeEnScene(s), [meneurs, hommes] = enTeteEtSuite(bande), { prets, argent } = groupeEnScene(s);
  const nous = new Set<string>([s.compagnieDuGroupe, s.compagnies.find((c) => c.id === s.compagnieDuGroupe)?.faction ?? []].flat());
  const heros = new Map([...membresDeLaCompagnieDuGroupe(s), ...retenusDuGroupe(s).map((d) => d.heros)].map((h) => [h.id, h]));
  const nouvelles = [...lues.filter(passeDevant), ...lues.filter((e) => !passeDevant(e))].flatMap((e) => (e.sorte === 'etatDuLieu' || (e.sorte === 'tour' && !DITS_AUTREMENT.has(e.fait.genre) && !(e.fait.genre === 'croisement' && e.fait.compagnies.length === 1))
    ? [{ texte: phraseDuBilan(e, nous), nous: e.sorte === 'tour' && (((e.fait.genre === 'objectif-rempli' || e.fait.genre === 'objectif-echoue') && !e.fait.porteur) || nousNomme(e.fait, nous)) }] : []));
  const phrases = (deNous: boolean) => [...new Set(nouvelles.flatMap((n) => (n.nous === deNous ? [n.texte] : [])))];
  const tenus = new Set(lues.flatMap((e) => (estRapport(e, s) ? [e.fait.lieu.nom] : [])));
  const horsQuartiers = lues.filter((e) => !(e.sorte === 'fait' && e.fait.genre === 'possession' && e.source?.libelle && tenus.has(e.source.libelle)));
  const lignes = mouvementsDe(lues, s);
  return {
    sous: [lieuDuGroupe(s)?.label, t('ecran.bilan.jour', { jour: jourDit(s.gameTime), an: toDate(s.gameTime).annee })].filter(Boolean).join(', '),
    meneurs: cartesDe(meneurs, horsQuartiers, heros), hommes: cartesDe(hommes, horsQuartiers, heros),
    bande: [...lues.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'gages' && e.fait.depart && !heros.has(e.fait.cible) ? [redigerLEntree(e)!] : [])), ...phrases(true)], ailleurs: phrases(false), quartiers: quartiersDe(lues, s),
    comptes: { depart: depart === null ? null : fromBrass(depart), reste: argent, lignes: lignes.map(({ nom, sous }) => ({ nom, signe: avecSigne(sous, () => ''), depense: sous < 0, montant: fromBrass(Math.abs(sous)) })) },
    prets, membres: bande.length,
  };
}
