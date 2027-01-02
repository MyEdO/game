/**
 * LE BILAN DE LA SEMAINE (MyEdO/game#7875) : ce que la semaine a laissé à la bande, lu dans les entrées que le journal en a écrites et que
 * lit le siège local ; à chacun ce qui l'a touché, à chaque quartier tenu ce qu'il a rapporté hors de l'argent, à la bourse ce qui l'a remplie et vidée,
 * et ce que la bande sait des autres.
 */
import {
  buildAdvancementView,
  campEnVue,
  catalogueDu,
  compagnieParId,
  fromBrass,
  iconeDeLObjet,
  lieuDuGroupe,
  membresDeLaCompagnieDuGroupe,
  objetPossede,
  offresDeCarac,
  offresDeCompetence,
  offresDeTalent,
  porteursDuPot,
  rationDe,
  REGLE_DES_GAGES,
  retenusDuGroupe,
  toBrass,
  toDate,
  totalDesBourses,
  unitesDeLObjet,
  type Combatant,
  type EntreeDuJournal,
  type Money,
  argentEnMots,
  libelleDeLaCible,
} from '../noyau/index';
import { regle } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { enPhrase, enTete, listeEt, nomEtNombre, t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { ecuDe } from './citeEnScene';
import { bandeEnScene, groupeEnScene, type MembreDeLaBande } from './enScene';
import type { PartieDeLHote } from './jouerLeJeu';
import { libelleDeLaSource } from './desAuJournal';
import { libelleDeLObjetPossede, redigerLEntree, redigerSansRattache, seLitAuSiege, sortDesPrisonniers } from './journal';
import { nomDeLAcquis } from './recitDuCoup';
import { raconter } from './nouvelles';
import type { Pastille } from './pastille';
import { effetEnJeu, enTeteEtSuite, jourDit } from './semaine';

type Partie = ReturnType<PartieDeLHote['partie']['etat']>;
type Fait = Extract<EntreeDuJournal, { sorte: 'fait' }>;
type FaitDuTour = Extract<EntreeDuJournal, { sorte: 'tour' }>['fait'];

/** Ce qui est arrivé à ceux que la semaine a traités de même : une ligne par effet, et le ton du plus grave. */
export interface CarteDuBilan {
  membres: Pick<MembreDeLaBande, 'id' | 'nom' | 'rang' | 'bete'>[];
  /** Leurs noms, chacun son compte. */
  noms: string;
  lignes: string[];
  /** Les PX que chacun a gagnés. */
  px: number;
  /** Les PX qui lui restent quand il a de quoi en dépenser, `null` sinon. */
  aDepenser: number | null;
  /** Les Blessures qui lui restent sur son total, `null` quand il n'en a perdu aucune. */
  vie: readonly [number, number] | null;
}

export interface BilanDeLaSemaine {
  sous: string;
  meneurs: CarteDuBilan[];
  hommes: CarteDuBilan[];
  /** Ce qui est arrivé à la bande entière, une pastille chacun. */
  bande: Pastille[];
  /** Ce que chaque quartier tenu a rapporté, hors de l'argent, et ce que la semaine a changé à chaque colonie. */
  quartiers: { nom: string; lignes: string[] }[];
  /** La bourse au premier jour, `null` quand le journal ne remonte plus jusque-là ; ce qui l'a changée, son signe et son montant ; et ce qu'il en reste. */
  comptes: { depart: Money | null; lignes: { nom: string; signe: string; depense: boolean; montant: Money }[]; reste: Money };
  ailleurs: Pastille[];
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

/** Ce qui se lit avant les autres nouvelles : un quartier pris, un repaire perdu, le rapport de l'éclaireur. */
const passeDevant = (e: EntreeDuJournal): boolean => e.sorte === 'tour' && (e.fait.genre === 'prise' || e.fait.genre === 'repli' || e.fait.genre === 'eclaireur');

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

/** Le Test de l'occupation de `nom` est-il réussi, d'après les entrées `suite` qui la suivent ? `null` si elle n'en demande aucun. */
function issueDeLOccupation(suite: readonly EntreeDuJournal[], nom: string): boolean | null {
  const fin = suite.findIndex((e) => (e.sorte === 'geste' && e.geste.verbe === 'accepterLOffre') || e.sorte === 'tour' || (e.sorte === 'fait' && e.fait.genre !== 'reserve'));
  return suite.slice(0, fin < 0 ? undefined : fin).reduce<boolean | null>((issue, e) => (e.sorte === 'jet' && e.camp.nom === nom ? e.reussi : issue), null);
}

/** Ce que la semaine a fait au membre `heros`, une ligne par effet, et les PX qu'il y a gagnés. */
function vecuDuMembre(s: Partie, entrees: readonly EntreeDuJournal[], { id, items }: Pick<Combatant, 'id' | 'items'>): Pick<CarteDuBilan, 'lignes' | 'px'> {
  const siens = corruptionReunie(entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.cible === id ? [e] : [])));
  const effets = siens.flatMap(({ fait, source }) => (fait.genre === 'effet' && fait.valeur > 0 && source?.entite?.kind === 'activite' ? effetEnJeu(s, source.entite.id) ?? [] : []));
  const occupations = entrees.flatMap((e, i) => {
    if (e.sorte !== 'geste' || e.acteur?.id !== id || e.geste.verbe !== 'accepterLOffre' || e.geste.lieu) return [];
    const issue = issueDeLOccupation(entrees.slice(i + 1), e.acteur.nom);
    return [issue === null ? e.geste.offre : t(issue ? 'ecran.bilan.occupationReussie' : 'ecran.bilan.occupationRatee', { nom: e.geste.offre })];
  });
  const appris = entrees.flatMap((e) => (e.sorte === 'nouvelles' && e.acteur.id === id ? (e.faits.length ? e.faits.map((f) => t('ecran.bilan.appris', { nouvelle: raconter(f) })) : [t('ecran.bilan.rienAppris')])
    : e.sorte === 'narration' && e.acteur?.id === id ? [e.texte] : []));
  const evenements = entrees.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'evenementDuHeros' && e.detail.heros === id ? [t('ecran.bilan.evenement', { nom: libelleDeLaCible(e.cible) })] : []));
  const activites = siens.reduce((n, { fait }) => n + (fait.genre === 'activites' ? fait.valeur : 0), 0);
  const acquis = [
    ...siens.flatMap(({ fait }) => (fait.genre === 'acquis' ? [fait.acquis] : [])),
    ...entrees.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'plans-suivis' ? e.fait.progres.flatMap((p) => (p.heros.id === id ? p.acquis : [])) : [])),
  ];
  const biens = new Map<string, number>();
  const parQuoi = new Map<string, string>();
  for (const { fait, source } of siens) {
    if (fait.genre !== 'possession') continue;
    const nom = libelleDeLObjetPossede(fait.objet);
    biens.set(nom, (biens.get(nom) ?? 0) + fait.valeur);
    if (fait.valeur < 0) parQuoi.set(nom, (source && libelleDeLaSource(source, s.catalogue)) ?? '');
  }
  const portes = (nom: string): number => (items ?? []).reduce((n, i) => n + (libelleDeLObjetPossede(objetPossede(i, s.catalogue)) === nom ? unitesDeLObjet(i) : 0), 0);
  for (const [nom, n] of biens) biens.set(nom, Math.min(n, portes(nom)));
  const recus = comptes([...biens].flatMap(([nom, n]) => (n > 0 ? fois(nom, n) : [])));
  const partis = [...biens].filter(([, n]) => n < 0);
  const perdus = [...new Set(partis.map(([nom]) => parQuoi.get(nom)!))].map((par) => {
    const quoi = comptes(partis.flatMap(([nom, n]) => (parQuoi.get(nom) === par ? fois(nom, n) : [])));
    return par ? t('ecran.bilan.perduPar', { quoi, par }) : t('ecran.bilan.perdu', { quoi });
  });
  const px = siens.reduce((n, { fait }) => n + (fait.genre === 'px' && fait.valeur > 0 ? fait.valeur : 0), 0);
  return { px, lignes: [
    ...evenements, ...(activites ? [t(activites < 0 ? 'ecran.bilan.occupationsEnMoins' : 'ecran.bilan.occupationsEnPlus', { n: Math.abs(activites) })] : []),
    ...occupations, ...new Set(effets), ...appris,
    ...(acquis.length ? [t('ecran.bilan.progres', { quoi: comptes(acquis.map(nomDeLAcquis)) })] : []),
    ...(recus ? [t('ecran.bilan.recu', { quoi: recus })] : []), ...perdus,
    ...new Set(siens.flatMap((e) => (DURABLES.has(e.fait.genre) || (e.fait.genre === 'gages' && (e.fait.depart || e.fait.valeur === 0)) ? [redigerSansRattache(e, s.catalogue)].flatMap((texte) => (texte ? [sansLeNom(texte, e.nom)] : [])) : []))),
  ] };
}

/** Les PX du membre `heros` quand une Augmentation, un Talent ou un Trait lui est ouvert ; `null` sinon. */
function pxADepenser(s: Partie, heros: Combatant): number | null {
  const vue = buildAdvancementView(s, heros);
  return vue.xp > 0 && [offresDeCarac, offresDeCompetence, offresDeTalent].some((offres) => offres(vue).some((o) => o.refus === null)) ? vue.xp : null;
}

/** L'état du membre `m` au bout d'une route : ses États, puis le Destin qu'il y a dépensé. */
const etatALArrivee = ({ id, etats }: MembreDeLaBande, entrees: readonly EntreeDuJournal[]): string[] => [
  ...(etats.length ? [listeEt(etats)] : []),
  ...entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'reserve' && e.fait.cible === id && e.fait.champ === 'fate' && e.fait.valeur < 0 ? [t('ecran.bilan.destin')] : [])),
];

/** Une carte par membre, ou par groupe de ceux dont les lignes sont les mêmes ; qui n'a rien vécu n'en a pas, sinon au bout d'une route (`arrivee`). */
function cartesDe(s: Partie, membres: readonly MembreDeLaBande[], entrees: readonly EntreeDuJournal[], heros: ReadonlyMap<string, Combatant>, arrivee: boolean): CarteDuBilan[] {
  const parLignes = new Map<string, Omit<CarteDuBilan, 'noms'>>();
  for (const m of membres) {
    const { id, nom, rang, bete, vie } = m;
    const { lignes, px } = vecuDuMembre(s, entrees, heros.get(id)!);
    const vecu = { lignes: arrivee ? [...etatALArrivee(m, entrees), ...lignes] : lignes, px, aDepenser: pxADepenser(s, heros.get(id)!), vie: arrivee || vie[0] < vie[1] ? vie : null };
    if (!lignes.length && !px && !vecu.vie && vecu.aDepenser === null) continue;
    const cle = JSON.stringify(vecu);
    const carte = parLignes.get(cle) ?? { membres: [], ...vecu };
    carte.membres.push({ id, nom, rang, bete });
    parLignes.set(cle, carte);
  }
  return [...parLignes.values()].map((c) => ({ ...c, noms: comptes(c.membres.map((m) => m.nom)) }));
}

/** Le rapport d'un quartier que la bande tient. */
const estRapport = (e: EntreeDuJournal, s: Partie): e is Extract<EntreeDuJournal, { sorte: 'tour' }> & { fait: Extract<FaitDuTour, { genre: 'rapport' }> } =>
  e.sorte === 'tour' && e.fait.genre === 'rapport' && e.fait.compagnie.id === s.compagnieDuGroupe;

/** Les quartiers que la bande tient, et ce que chacun a rapporté, hors de l'argent que les comptes disent (`mouvementsDe`) : qui a reçu quoi, qui s'y est exposé à la Corruption. */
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
      ...[...parPorteur].map(([porteur, objets]) => t('ecran.bilan.recuPar', { objets: comptes(objets), nom: porteur })),
      ...siens.flatMap((x) => (x.sorte === 'jalon' && x.jalon.flux === 'corruption' && x.jalon.test === 'exposition' && x.jalon.origine === nom ? [t('ecran.bilan.expose', { nom: x.jalon.porteur.nom })] : [])),
    ];
    return lignes.length || !argent ? [{ nom, lignes: lignes.length ? lignes : [t('ecran.bilan.rienDePris', { temps: tempsDuTour(s) })] }] : [];
  });
}

/** Ce que la semaine a changé à chaque colonie : le fret qu'on lui a apporté, un total par marchandise, puis ce qui s'y est bâti ou détruit. Lustria 86 l.40 */
function coloniesDe(entrees: readonly EntreeDuJournal[]): BilanDeLaSemaine['quartiers'] {
  const lieux = new Map<string, { fret: Map<string, { quoi: string; n: number }>; faits: string[] }>();
  for (const e of entrees) {
    if (e.sorte !== 'donnee' || (e.detail?.nature !== 'fretApporte' && e.detail?.nature !== 'etablissementBati' && e.detail?.nature !== 'etablissementDetruit')) continue;
    const { detail } = e, nom = libelleDeLaCible(e.cible), vu = lieux.get(detail.lieu) ?? { fret: new Map<string, { quoi: string; n: number }>(), faits: [] };
    lieux.set(detail.lieu, vu);
    if (detail.nature === 'fretApporte') vu.fret.set(e.cible.id, { quoi: nom, n: (vu.fret.get(e.cible.id)?.n ?? 0) + detail.enc });
    else vu.faits.push(t(detail.nature === 'etablissementBati' ? 'ecran.bilan.bati' : 'ecran.bilan.detruit', { sorte: nom }));
  }
  return [...lieux].map(([nom, { fret, faits }]) => ({ nom, lignes: [...[...fret.values()].map(({ quoi, n }) => t('ecran.bilan.fret', { n, quoi })), ...faits] }));
}

/** Ce qui a rempli et vidé la bourse commune (`porteursDuPot`), par ce qui l'a payé ou versé (`de`), et ce que les autres membres en ont reçu en
 *  plus ; un partage entre ses porteurs s'y annule, et la bourse que tenait un mort de la semaine, ou qui lui succède, y tombe entière. L'avance d'une recrue, versée avant l'ouverture de la semaine, se compte à part des gages. */
function mouvementsDe(entrees: readonly EntreeDuJournal[], s: Partie): { de: string; nom: string; sous: number }[] {
  const bande = membresDeLaCompagnieDuGroupe(s), membres = new Set(bande.map((h) => h.id));
  /** Qui mène, ou menait : sans patron ni gages. Près d'un chef mort de la semaine, le vivant lui succède, si le jeu le veut (`successionDuPatron`) : son contrat fini, il tenait encore sa bourse. */
  const sansContrat = (h: Combatant): boolean => h.patron === undefined && h.gages === undefined;
  const aSuccede = (h: Combatant): boolean => s.successionDuPatron !== null && !h.dead && sansContrat(h) && bande.some((m) => m.dead && sansContrat(m));
  const pot = new Set(porteursDuPot(s, bande).map((h) => h.id)), avant = new Set(porteursDuPot(s, bande.map((h) => ({ ...h, dead: undefined, ...(aSuccede(h) ? { gages: { payeeJusqua: 0 } } : {}) }))).map((h) => h.id));
  // Qui est parti en chemin payait avec les autres, sauf s'il tenait sa bourse.
  if (!regle('solde-des-hommes-de-main', catalogueDu(s))) for (const e of entrees) if (e.sorte === 'fait' && e.fait.genre === 'gages' && e.fait.depart && !membres.has(e.fait.cible)) pot.add(e.fait.cible);
  const ouverture = entrees.findIndex((e) => e.sorte === 'jalon' && e.jalon.flux === 'interlude' && e.jalon.moment === 'ouverture');
  const estAvance = (i: number): boolean => i < ouverture;
  // Ce que mange une bête quitte la bourse commune, même quand elle en porte une part.
  const nourris = new Set(bande.filter((h) => rationDe(h, catalogueDu(s))).map((h) => h.id));
  const payes = (avance: boolean): number => new Set(entrees.flatMap((e, i) => (e.sorte === 'fait' && e.fait.genre === 'gages' && e.fait.valeur > 0 && estAvance(i) === avance && (!pot.has(e.fait.cible) || nourris.has(e.fait.cible)) ? [e.fait.cible] : []))).size;
  const duPot = new Map<string, number>(), desAutres = new Map<string, number>();
  for (const [i, e] of entrees.entries()) {
    if (e.sorte !== 'fait' || (e.fait.genre !== 'argent' && e.fait.genre !== 'logement')) continue;
    const gages = e.fait.genre === 'argent' && e.source?.entite?.id === REGLE_DES_GAGES, n = payes(estAvance(i));
    const de = e.fait.genre === 'logement' ? t('rf.nightInn')
      : gages ? t(estAvance(i) ? (n === 1 ? 'ecran.bilan.recrue' : 'ecran.bilan.recrues') : n === 1 ? 'ecran.bilan.gagesDUn' : 'ecran.bilan.gages', { n })
        : (e.source && libelleDeLaSource(e.source, s.catalogue)) ?? e.nom;
    if (pot.has(e.fait.cible)) duPot.set(de, (duPot.get(de) ?? 0) + e.fait.valeur);
    else if (!gages && membres.has(e.fait.cible)) desAutres.set(de, (desAutres.get(de) ?? 0) + e.fait.valeur);
  }
  const bourses = bande.filter((h) => pot.has(h.id) && !avant.has(h.id)).map((h): [string, number] => {
    const recu = entrees.reduce((n, e) => n + (e.sorte === 'fait' && (e.fait.genre === 'argent' || e.fait.genre === 'logement') && e.fait.cible === h.id ? e.fait.valeur : 0), 0);
    return [t('ecran.bilan.bourseDe', { nom: dataLabel(h.label) }), toBrass(totalDesBourses([h])) - recu];
  });
  return [...duPot, ...bourses].flatMap(([de, sous]) => {
    const autres = desAutres.get(de) ?? 0;
    return sous ? [{ de, sous, nom: sous > 0 && autres > 0 ? t('ecran.bilan.aVosHommes', { nom: de, montant: argentEnMots(fromBrass(autres)) }) : de }] : [];
  });
}

/** Sous quels ids le journal nomme la bande du groupe : le sien, celui de sa faction. */
export const nousDeLaSemaine = (s: Partie): ReadonlySet<string> => new Set([s.compagnieDuGroupe, s.compagnies.find((c) => c.id === s.compagnieDuGroupe)?.faction ?? []].flat());

/** La bande du groupe est-elle de ceux que nomme le fait `f`, à toute profondeur ? */
const nousNomme = (f: unknown, nous: ReadonlySet<string>): boolean =>
  typeof f === 'object' && f !== null && (('id' in f && nous.has(String(f.id))) || Object.values(f).some((v) => nousNomme(v, nous)));

/** Le fait `f` dit-il un objectif de la partie, ou d'un héros de `siens` ? */
const estNotreObjectif = (f: FaitDuTour, siens: ReadonlySet<string>): boolean =>
  (f.genre === 'objectif-rempli' || f.genre === 'objectif-echoue' || f.genre === 'objectif-revele') && (!f.porteur || siens.has(f.porteur.id));

/** Le fait `f` comme le bilan le dit au joueur : sa bande et sa faction, `nous`, y sont « vos gens ». */
function nousY<T>(f: T, nous: ReadonlySet<string>): T {
  if (Array.isArray(f)) return f.map((x) => nousY(x, nous)) as T;
  if (typeof f !== 'object' || f === null) return f;
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, k === 'nom' && 'id' in f && nous.has(String(f.id)) ? t('ecran.bilan.vosGens') : nousY(v, nous)])) as T;
}

/** L'entrée `e` du journal, d'une pastille : ce que la bande `nous`, ou une autre, a pris, fouillé, atteint ou se voit offrir ; le reste, de sa phrase. */
function nouvelleEnPastille(s: Partie, e: Extract<EntreeDuJournal, { sorte: 'tour' | 'etatDuLieu' }>, nous: ReadonlySet<string>): Pastille {
  const f = e.sorte === 'tour' ? e.fait : null, cat = catalogueDu(s);
  switch (f?.genre) {
    case 'prise': {
      const icone = ecuDe(compagnieParId(s, f.tenant.id)?.faction ?? f.tenant.id, cat);
      return nous.has(f.tenant.id) ? { icone, nom: f.lieu.nom, valeur: f.ancien ? t('ecran.bilan.prisA', { ancien: f.ancien.nom }) : t('ecran.cite.aVous') }
        : { icone, nom: f.lieu.nom, ...(f.ancien && nous.has(f.ancien.id) ? { valeur: t('ecran.bilan.lieuPerdu', { tenant: enPhrase(f.tenant.nom) }), mal: true } : { valeur: t('ecran.bilan.tenant', { tenant: enPhrase(f.tenant.nom) }) }) };
    }
    case 'fouille': if (nous.has(f.compagnie.id)) return { icone: 'action/ramasser', nom: f.lieu.nom, valeur: t(f.main?.n ? 'ecran.bilan.fouilleEtMise' : 'ecran.bilan.fouille', { rangee: f.rangee.nom, n: f.main?.n ?? 0, objet: f.main?.objet.nom ?? '' }) }; break;
    case 'coffre': return { icone: iconeDeLObjet({ trappingId: f.objet.id }, cat), nom: f.compagnie.nom, valeur: t('ecran.bilan.pille', { pilleur: enPhrase(f.pilleur?.nom ?? ''), n: -f.n, objet: f.objet.nom }), mal: nous.has(f.compagnie.id) };
    case 'objectif-rempli': if (!f.porteur || nous.has(f.porteur.id)) {
      const montant = argentEnMots(fromBrass(f.paye));
      return { icone: 'interface/etoile', nom: f.objectif.nom, valeur: !f.enEntier ? t('ecran.bilan.atteintEnPartie', { montant }) : f.paye > 0 ? t('ecran.bilan.atteintPaye', { montant }) : t('ecran.bilan.atteint') };
    } break;
    case 'objectif-echoue': if (!f.porteur || nous.has(f.porteur.id)) return { icone: 'interface/etoile', nom: f.objectif.nom, valeur: t('ecran.bilan.echoue'), mal: true }; break;
    case 'levee': if (f.pretention) return { icone: ecuDe(compagnieParId(s, f.compagnie.id)?.faction ?? f.compagnie.id, cat), nom: f.compagnie.nom, valeur: t('ecran.bilan.pretend', { lieu: f.pretention.lieu.nom }), ...(nous.has(f.pretention.tenante.id) ? { mal: true } : {}) }; break;
    case 'repli': return { icone: ecuDe(compagnieParId(s, f.compagnie.id)?.faction ?? f.compagnie.id, cat), nom: f.compagnie.nom, valeur: t('ecran.bilan.repli', { camp: f.camp.nom }), ...(nous.has(f.compagnie.id) ? { mal: true } : {}) };
    case 'prisonniers': if (f.nom === undefined) return { icone: 'objet/menottes', nom: f.lieu.nom, valeur: sortDesPrisonniers(f) }; break;
    case 'contrat-offert': return { icone: 'marchand/marche-conclu', nom: f.contrat.nom, valeur: t('ecran.bilan.contrat', { lieu: f.lieu.nom }) };
  }
  const phrase = redigerLEntree(nousY(e, nous), cat)!;
  if (!f || !('compagnie' in f) || !f.compagnie) return { nom: phrase };
  const icone = ecuDe(compagnieParId(s, f.compagnie.id)?.faction ?? null, cat);
  return f.genre === 'fouille' ? { icone, nom: t('ecran.bilan.fouilleDAutrui', { lieu: f.lieu.nom }), dit: phrase } : { icone, nom: phrase };
}

/** Ce que n'ouvre plus à la bande `nous` le quartier que l'entrée `e` lui prend, s'il ouvrait quelque chose et qu'elle ne l'a pas repris. */
function portesFermees(s: Partie, e: EntreeDuJournal, nous: ReadonlySet<string>): Pastille[] {
  if (e.sorte !== 'tour' || e.fait.genre !== 'prise' || !e.fait.ancien || !nous.has(e.fait.ancien.id)) return [];
  const { lieu } = e.fait, vu = campEnVue(s)?.lieux.find((l) => l.id === lieu.id);
  return vu && !vu.sien && vu.ouvertures.length ? [{ icone: 'interface/verrou', nom: lieu.nom, valeur: t('ecran.bilan.ferme', { lieux: listeEt(vu.ouvertures.map((o) => o.nom)) }), mal: true }] : [];
}

/** Les entrées `lues`, celles d'un même sort des prisonniers d'autrui au même lieu réunies en une, qui les compte et somme leur rançon. */
function captifsReunis(lues: readonly EntreeDuJournal[], estDesNotres: (f: FaitDuTour) => boolean): EntreeDuJournal[] {
  const ensemble = new Map<string, EntreeDuJournal>();
  lues.forEach((e, i) => {
    if (e.sorte !== 'tour' || e.fait.genre !== 'prisonniers' || estDesNotres(e.fait)) { ensemble.set(`${i}`, e); return; }
    const { nom: _, ...f } = e.fait, cle = ['captifs', f.sort, f.lieu.id, f.par?.id, f.voie].join('/'), deja = ensemble.get(cle);
    const avant = deja?.sorte === 'tour' && deja.fait.genre === 'prisonniers' ? deja.fait : null;
    ensemble.set(cle, { ...e, fait: { ...f, hommes: f.hommes + (avant?.hommes ?? 0), ...(f.montant === undefined ? {} : { montant: f.montant + (avant?.montant ?? 0) }) } });
  });
  return [...ensemble.values()];
}

/** Les nouvelles des entrées `lues`, une pastille chacune, dans l'ordre où elles se lisent : celles de la bande du groupe, ou celles des autres. */
function nouvellesDe(s: Partie, toutes: readonly EntreeDuJournal[]): (deNous: boolean) => Pastille[] {
  const nous = nousDeLaSemaine(s), siens = new Set(membresDeLaCompagnieDuGroupe(s).map((h) => h.id)), noms = new Set([...membresDeLaCompagnieDuGroupe(s), ...retenusDuGroupe(s).map((d) => d.heros)].map((h) => h.label));
  const estDesNotres = (f: FaitDuTour): boolean => nousNomme(f, nous) || (f.genre === 'prisonniers' && f.nom !== undefined && noms.has(f.nom));
  // Qui la bande a chassé de son repaire se lit avec le quartier qu'elle lui a pris.
  const pris = new Set(toutes.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'prise' && nous.has(e.fait.tenant.id) ? [e.fait.lieu.id] : [])));
  const chasse = (f: FaitDuTour): boolean => f.genre === 'repli' && pris.has(f.repaire.id);
  const lues = captifsReunis(toutes, estDesNotres);
  const nouvelles = [...lues.filter(passeDevant), ...lues.filter((e) => !passeDevant(e))].flatMap((e) => (e.sorte === 'etatDuLieu' || (e.sorte === 'tour' && !DITS_AUTREMENT.has(e.fait.genre) && !(e.fait.genre === 'coffre' && !e.fait.pilleur) && !(e.fait.genre === 'croisement' && (e.fait.compagnies.length === 1 || !nousNomme(e.fait, nous))))
    ? [{ dite: nouvelleEnPastille(s, e, nous), nous: e.sorte === 'tour' && (estNotreObjectif(e.fait, siens) || estDesNotres(e.fait) || chasse(e.fait)) }] : []));
  return (deNous) => [...new Map(nouvelles.flatMap((n) => (n.nous === deNous ? [[`${n.dite.nom}/${n.dite.valeur}/${n.dite.dit}`, n.dite] as const] : []))).values()];
}

/** Ce que montre une semaine qui se joue : son jour, et les dernières nouvelles des autres bandes. */
export interface SemaineQuiPasse { titre: string; jour: string; nouvelles: Pastille[] }

/** Combien de nouvelles se lisent pendant que la semaine se joue. */
const NOUVELLES_QUI_PASSENT = 5;

/** Le tour de campagne de `s` dure une semaine, et non une journée. MyEdO/game#7801 */
export const tourDUneSemaine = (s: Pick<Partie, 'reglageDuTour'>): boolean => typeof s.reglageDuTour?.duree === 'object';

const SEMAINE = 'semaine';
/** Le temps que prend un tour de `s`, comme l'écran le nomme. */
export const tempsDuTour = (s: Pick<Partie, 'reglageDuTour' | 'tourDeCampagne'>): string => (s.tourDeCampagne && !tourDUneSemaine(s) ? 'journée' : SEMAINE);

/** La semaine, ou la journée, que le monde de `s` joue. PUR. */
export const semaineQuiPasse = (s: Partie): SemaineQuiPasse => ({
  titre: t('ecran.cite.passe', { temps: s.interlude ? SEMAINE : tempsDuTour(s) }), jour: jourDit(s.gameTime, s.catalogue),
  nouvelles: nouvellesDe(s, semaineAuJournal(s, false).entrees.filter((e) => !e.ailleurs && seLitAuSiege(e, s)))(false).slice(-NOUVELLES_QUI_PASSENT),
});

/** Le bilan de la semaine `entrees`, que la bourse a commencée à `depart`, dans l'état `s` ; `arrivee` : ces entrées sont celles d'une route finie, chacun y dit comment il arrive. PUR. */
export function bilanDeLaSemaine(s: Partie, { entrees, depart }: SemaineVecue, arrivee = false): BilanDeLaSemaine {
  const lues = entrees.filter((e) => !e.ailleurs && seLitAuSiege(e, s));
  const bande = bandeEnScene(s), [meneurs, hommes] = enTeteEtSuite(bande), { prets, argent } = groupeEnScene(s);
  const nous = nousDeLaSemaine(s);
  const heros = new Map([...membresDeLaCompagnieDuGroupe(s), ...retenusDuGroupe(s).map((d) => d.heros)].map((h) => [h.id, h]));
  const nouvelles = nouvellesDe(s, lues);
  const lignes = mouvementsDe(lues, s);
  // Ce qu'un quartier rapporte se lit chez lui ; ce qui s'achète et se vend, aux comptes ; ce qu'une règle consomme en route (les repas) ne se compte pas.
  const ditAilleurs = new Set([...lues.flatMap((e) => (estRapport(e, s) ? [e.fait.lieu.nom] : [])), ...lignes.map((l) => l.de)]);
  const auxMembres = lues.filter((e) => !(e.sorte === 'fait' && e.fait.genre === 'possession' && ((e.source?.libelle && ditAilleurs.has(e.source.libelle)) || (arrivee && e.fait.valeur < 0 && e.source?.entite?.kind === 'regle'))));
  return {
    sous: [lieuDuGroupe(s)?.label, t('ecran.bilan.jour', { jour: jourDit(s.gameTime, s.catalogue), an: toDate(s.gameTime, s.catalogue).annee })].filter(Boolean).join(', '),
    meneurs: cartesDe(s, meneurs, auxMembres, heros, arrivee), hommes: cartesDe(s, hommes, auxMembres, heros, arrivee),
    bande: [...lues.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'gages' && e.fait.depart && !heros.has(e.fait.cible) ? [{ nom: redigerLEntree(e, s.catalogue)!, mal: true }] : [])), ...nouvelles(true), ...lues.flatMap((e) => portesFermees(s, e, nous))], ailleurs: nouvelles(false), quartiers: [...quartiersDe(lues, s), ...coloniesDe(lues)],
    comptes: { depart: depart === null ? null : fromBrass(depart), reste: argent, lignes: lignes.map(({ nom, sous }) => ({ nom: enTete(nom), signe: avecSigne(sous, () => ''), depense: sous < 0, montant: fromBrass(Math.abs(sous)) })) },
    prets, membres: bande.length,
  };
}
