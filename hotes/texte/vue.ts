/**
 * LA VUE DE L'HÔTE TEXTE (#2898, plan v3 « La forme ») : la projection de l'état (`projeter`, `src/hote/projection.ts`)
 * à ses bornes, et ses rendus bornés en lignes et en caractères (`BORNES`). Aucune règle ne se calcule ici : un champ
 * est un lecteur du noyau, ou un champ de l'état lu tel quel (provenance : `scripts/docs/build-hote-texte.mjs`). Doc
 * généré : `npm run docs:hote-texte`.
 */
import {
  CHAR_KEYS,
  effectiveArmourAt,
  effectiveChar,
  effectiveMovement,
  effectiveTalents,
  reservesPropres,
  actionGate,
  etatDeLaBarre,
  endTurnArmed,
  entiteConnue,
  porteurParId,
  CLIC_DU_CHAMP,
  LOCALISATIONS_DE_COUP,
  ACTIONS,
  cleDuGeste,
  lieuDuGroupe,
  trajetsDepuis,
  libelleDeDistance,
  CADENCES_AU_CHOIX,
  DEFAULT_VOYAGE_ORDERS,
  cadenceAUnEffet,
  fenetreDesParticipants,
  fenetreDIncantation,
  fenetreDuJeu,
  tenueDuLieu,
  type CatalogueDeLaPartie,
  type ConsequenceEnVue,
  type TenantEnVue,
  type GesteDExploration,
  type GesteDuJeu,
  type Jeu,
  type JetEnVue,
  type LigneDeJet,
  type Offre,
  type SiteEnVue,
  type TrajetEnVue,
  type WorldMap,
  catalogueDu,
  elanDe,
  foiDe,
  libelleDeLaLigne,
  libelleDeLUnite,
  montantAffiche,
  uniteDElan,
  carnetEnVue,
  humanizeOp,
  formatMoney,
  fromBrass,
  humanizeRefus,
  type RaisonDuRefus,
  placeById,
  type EntreeDuJournal,
  placeServices,
  visiteursEnVue,
  lieuEnVue,
  type EngagementDeLOffre,
  type IntrigueEnVue,
  etatsPosesDuLieu,
  formatImperial,
  ficheDuPorteur,
  type PossessionDeLaFiche,
  libelleDeTalent,
  nomDIndividu,
  type Catalogue,
} from '../../src/noyau/index';
import type { LigneNumerotee } from './partieTexte';
import { t } from '../../src/i18n';
import { formeEcrite, signature, type ParametreDeVerbe } from '../../src/hote/formes';
import { VERBES } from '../../src/hote/verbes.generated';
import { parametresDuGeste } from '../../src/hote/gestes';
import { libelleDuStupefiant } from '../../src/hote/desAuJournal';
import { texteAuJournal, texteDuSujetDeRumeur, detailDeLEntree, verdictDuTirage } from '../../src/hote/journal';
import { elementsDeLaFoi } from '../../src/hote/pagesDeLaFiche';
import { conduiteDuMode, libelleDuMode } from '../../src/hote/ecran/carte';
import { detailDeLAccueil } from '../../src/hote/ecran/lieu';
import { avecCout } from '../../src/hote/elements';
import { libelleDAltitude } from '../../src/hote/enTeteDeLaFiche';
import { apercuDe, projeter as projeterAuxBornes, type CaseAtteignable } from '../../src/hote/projection';
import { combattantsTries } from '../../src/hote/figurinesEnVue';
import {
  type Apercu,
  type BornesDeLaProjection,
  type CombattantProjete,
  type EtatPourLaProjection,
  type OffreEnVue,
  type Projection,
  type ProprietaireDeLaFenetre,
} from '../../src/hote/formesDeLaProjection';
import { libelleDeLaValeur } from '../../src/hote/proseDeRangee';
import { refusDeRendreLaVisite } from '../../src/hote/tour';
import type { IdDeLieu } from '../../src/lib/idDeLieu';
import { avecSigne } from '../../src/lib/avecSigne';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { appelEcrit, RENDRE_LA_VISITE } from './outils';

/** Les bornes de chaque sortie (#2898, M2) : toute ligne tient en `largeur` caractères ; chaque commande a son nombre
 *  de lignes au plus, donc ses caractères au plus (`caracteresAuPlus`) ;
 *  chaque liste de la vue a son nombre d'éléments au plus, le reste se dit « +N ». */
export const BORNES = {
  largeur: 160,
  lignes: { vue: 18, choix: 16, jouer: 28, offres: 16, carte: 16, journal: 16, carnet: 16, fiche: 24, nouvelle: 16, cases: 10, verbes: 16, erreur: 16 },
  /** Combattants listés par la vue après l'actif et ses engagés. */
  autresEnVue: 5,
  /** Offres ouvertes que la vue nomme (une par action, ses candidats comptés). */
  offresEnVue: 12,
  ciblesEnVue: 8,
  /** Gestes d'exploration que la vue donne prêts à jouer. */
  gestesEnVue: 6,
  /** Lignes de journal d'une réponse de `jouer`. */
  journalEnReponse: 8,
  /** Éléments d'une page de `journal`, `carte`, `carnet` et `offres` (`depuis`). */
  page: 15,
  /** Cases d'une page de `cases` (`depuis`), et cases par ligne. */
  cases: 60,
  casesParLigne: 10,
  /** Noms d'une page de `verbes` (`depuis`). */
  verbesParPage: 80,
} as const;

export type Commande = keyof typeof BORNES.lignes;

/** Les caractères au plus d'une sortie texte : ses lignes au plus, chacune à la largeur, avec sa fin de ligne. */
export const caracteresAuPlus = (commande: Commande): number => BORNES.lignes[commande] * (BORNES.largeur + 1);

/** Une sortie texte bornée : un saut de ligne interne coupe une ligne en deux, chaque ligne est coupée au mot à la largeur
 *  (`coupeAuMot`), et au-delà du nombre de lignes de la commande, la dernière dit combien il en manque. */
export function borner(entrees: readonly string[], commande: Commande): string[] {
  const max = BORNES.lignes[commande];
  const lignes = entrees.flatMap((l) => l.split('\n'));
  const gardees = lignes.length > max ? [...lignes.slice(0, max - 1), `+${lignes.length - max + 1} lignes`] : lignes;
  return gardees.map((l) => coupeAuMot(l, BORNES.largeur));
}

/** Une case écrite `(x,y)`, suivie de son étage hors du sol, `(—)` sans case. */
const pos = (p: readonly [x: number, y: number, z?: number] | null): string => (p ? `(${p[0]},${p[1]})${p[2] ? ` étage ${p[2]}` : ''}` : '(—)');

/** Un État écrit : son id, et sa valeur au-delà de 1 (`id×n`). */
const etatEcrit = (id: string, valeur: number): string => (valeur > 1 ? `${id}×${valeur}` : id);

/** Ce que vise l'aperçu du premier clic : sa cible, ou sa case. */
const versEcrit = (a: Apercu): string => a.cible ?? pos(a.case);

/** Ce qui attend le geste suivant : l'intention armée, l'aperçu du premier clic, la fin de tour armée ; une réponse dit
 *  ceux qu'un geste a levés. */
export function enSuspens(etat: Jeu): string[] {
  const a = apercuDe(etat);
  return [
    ...(etat.localIntent ? [`intention ${etat.localIntent.actionId}`] : []),
    ...(a ? [`aperçu ${a.genre} → ${versEcrit(a)}`] : []),
    ...(etat.battle && endTurnArmed(etat.battle) ? ['fin de tour armée'] : []),
  ];
}

/** Les bornes de la projection de l'hôte texte, lues de `BORNES` : les entités d'une scène, une page. */
const BORNES_DE_LA_PROJECTION: BornesDeLaProjection = {
  autres: BORNES.autresEnVue,
  offres: BORNES.offresEnVue,
  cibles: BORNES.ciblesEnVue,
  gestes: BORNES.gestesEnVue,
  entites: BORNES.page,
};

/** Une sélection de la fenêtre (`SelectionNommee`) : son libellé, les valeurs retenues, et chaque option avec la liste
 *  que son clic pose et son refus. */
interface SelectionTexte { libelle: string; choisies: string[]; options: { libelle: string; valeur: string[]; refus: RaisonDuRefus | null }[] }

/** Une option du choix de la fenêtre : la clé que le geste reçoit, son libellé, ce que son libellé tait. */
interface OptionTexte { key: string; label: string; detail?: string }

type FenetreTexte = NonNullable<Projection['fenetre']> & { question?: string; choixNommes?: OptionTexte[]; selection?: SelectionTexte };
/** Une projection de l'hôte texte, et la visite du tour en cours : son site, et ce qui la retient (`refusDeRendreLaVisite`). */
type ProjectionTexte = Projection & { fenetre: FenetreTexte | null; visite?: { nom: string; refus: string | null } | null };

/** La projection de l'état après `pas` gestes, sur un journal de `journal` lignes, aux bornes de l'hôte texte, et la visite
 *  du tour `visite` que la partie joue. */
export function projeter(etat: EtatPourLaProjection, pas: number, journal: number, visite: IdDeLieu | null = null): ProjectionTexte {
  const projection = { ...projeterAuxBornes(etat, pas, journal, BORNES_DE_LA_PROJECTION), visite: visite && { nom: placeById(etat.worldMap!, visite)!.label, refus: refusDeRendreLaVisite(etat, visite) } };
  const { fenetre } = projection;
  const selection = fenetre && (fenetreDesParticipants(etat)?.participants ?? fenetreDIncantation(etat)?.options);
  if (fenetre && selection) return { ...projection, fenetre: { ...fenetre, selection } };
  const { interlude } = projection;
  if (fenetre && interlude) {
    const choixNommes = interlude.heros.flatMap(({ id, composition, pratiquer }) => {
      const composes = composition.filter((c) => c.axe !== 'activite');
      const vues = [...composes.flatMap((c) => c.valeurs.map((v) => ({ ...v, libelle: `${c.libelle}, ${v.libelle}${v.choisie ? ' (choisi)' : ''}` }))), ...(composes.length && pratiquer ? [pratiquer] : [])];
      return vues.map((v) => ({ key: `${id} · ${v.geste.args[1]} ${v.geste.args[2]}`, label: `${avecCout(v.libelle, v.cout)}${v.refus ? ` · fermé : ${humanizeRefus(v.refus, catalogueDu(etat))}` : ''}` }));
    });
    return { ...projection, fenetre: { ...fenetre, choixNommes } };
  }
  if (!fenetre?.etape?.choix.length) return projection;
  const etape = fenetreDuJeu(etat)?.etape;
  const cles = new Set(fenetre.etape.choix);
  const choixNommes = etape?.options
    ?.filter(({ key }) => cles.has(key))
    .map(({ key, label, rangee, refus, detail }) => ({ key, label: `${libelleDeLaValeur({ libelle: label, rangee })}${refus ? ` · fermé : ${humanizeRefus(refus, catalogueDu(etat))}` : ''}`, ...(detail ? { detail } : {}) }));
  return { ...projection, fenetre: { ...fenetre, question: etape?.label, choixNommes } };
}

const enPlus = (n: number, suite: string): string[] => (n > 0 ? [`+${n} ${suite}`] : []);

/** Une ligne de combattant : id, nom, camp, PB, position, distance, engagement, ce qui le cache, hauteur de vol, États, Critiques de coque. */
export function ligneDeCombattant(c: CombattantProjete): string {
  const parts = [`${c.id} ${c.nom}`, c.banniere ? `${c.camp} (${c.banniere.nom})` : c.camp, `PB ${c.pb[0]}/${c.pb[1]}`, pos(c.pos)];
  if (c.distance !== null) parts.push(`d${c.distance}`);
  if (c.engage) parts.push('engagé');
  if (c.horsCombat) parts.push('hors combat');
  if (c.inapercu) parts.push(t(`ecran.inapercu.${c.inapercu}`));
  if (c.altitude) parts.push(libelleDAltitude(c.altitude));
  if (c.etats.length) parts.push(`[${c.etats.map((e) => etatEcrit(e.id, e.valeur)).join(', ')}]`);
  if (c.critiques.length) parts.push(`critiques : ${c.critiques.join(', ')}`);
  return parts.join(' · ');
}

/** La ligne d'en-tête du combat. */
function enteteDeCombat(p: Projection): string {
  const c = p.combat!;
  if (c.fin) return `combat fini : ${c.fin} · R${c.round} · pas ${p.pas}`;
  const a = c.actif;
  const qui = a ? `actif ${a.id} ${a.nom} · PB ${a.pb[0]}/${a.pb[1]} · ${libelleDeLUnite('nom', undefined, a.uniteDElan)} ${a.avantage} · Action ${a.action} · Mvt ${a.mouvement[0]}/${a.mouvement[1]}` : 'aucun actif';
  return `R${c.round} tour ${c.tour ?? '–'}/${c.tours} · ${qui} · pas ${p.pas}`;
}

/** Qui tient la main d'une fenêtre, en mots (`ProprietaireDeLaFenetre`). */
const quiTientLaFenetre = (p: ProprietaireDeLaFenetre): string =>
  p.genre === 'porteur' ? (p.nom ?? t('ecran.proprietaire.sansNom')) : t(p.genre === 'tous' ? 'ecran.proprietaire.tous' : 'ecran.proprietaire.aucun');

const ligneDeFenetre = (f: FenetreTexte): string => {
  const e = f.etape;
  const choix = e?.choix.length && e.genre !== 'personneChoisie' ? ` [${e.choix.join(' | ')}]` : '';
  const consequences = e?.consequences ? ` ⇒ ${e.consequences.map(texteDeConsequence).join(', ')}` : '';
  const etape = e ? ` · étape ${e.id} ${e.genre}, ${e.interaction}${choix}${consequences}` : '';
  return `fenêtre ${f.cle} (à ${quiTientLaFenetre(f.proprietaire)})${etape}`;
};

const ligneDOption = ({ key, label, detail }: OptionTexte): string => `${key} = ${[label, ...(detail ? [detail] : [])].join(' · ').replace(/\s+/g, ' ').trim()}`;

/** Un texte replié à la largeur, au mot, jamais coupé, son retrait gardé : une ligne de plus (en retrait) quand la largeur est atteinte ;
 *  un saut de ligne interne commence une ligne. Un mot plus large que la ligne reste entier, `borner` le coupe. */
export function replier(texte: string): string[] {
  return texte.split('\n').flatMap((paragraphe) => {
    const lignes: string[] = [];
    const [retrait] = /^ */.exec(paragraphe)!;
    let ligne = retrait;
    for (const mot of paragraphe.slice(retrait.length).split(' ')) {
      const suite = ligne.trim() ? `${ligne} ${mot}` : `${ligne}${mot}`;
      if (suite.length > BORNES.largeur && ligne.trim()) {
        lignes.push(ligne);
        ligne = `${retrait}  ${mot}`;
      } else ligne = suite;
    }
    return [...lignes, ligne];
  });
}

/** La signature d'un geste (`parametresDuGeste`) : le flux d'un verbe de jet y est écrit en valeur. */
const signatureDuGeste = (g: GesteDuJeu): string =>
  signature(g.verbe, parametresDuGeste(g).map((p) => (p.nom === 'flux' && g.flux ? { ...p, forme: { genre: 'litteral' as const, valeur: g.flux } } : p)));

/** Les gestes ouverts de la fenêtre, chacun par sa signature (`signatureDuGeste`), repliés, et l'id que leurs
 *  paramètres `pid` attendent ; puis ceux que son jet ferme maintenant, par raison (`Projection.fenetre.fermes`). */
const ligneDeVerbes = (f: NonNullable<Projection['fenetre']>): string[] => {
  const ouverts = f.gestes.filter((g) => !(cleDuGeste(g) in f.fermes));
  const fermes = new Map<string, string[]>();
  for (const [geste, refus] of Object.entries(f.fermes)) {
    const raison = humanizeRefus(refus);
    fermes.set(raison, [...(fermes.get(raison) ?? []), geste]);
  }
  return [
    ...(ouverts.length ? replier(`verbes${f.pid ? ` (pid ${f.pid})` : ''} : ${ouverts.map(signatureDuGeste).join(' · ')}`) : []),
    ...(fermes.size ? replier(`fermés : ${[...fermes].map(([raison, gestes]) => `${raison} (${gestes.join(' · ')})`).join(' ')}`) : []),
  ];
};

/** Une sélection : les valeurs retenues, puis chaque option et la liste que son clic pose, ou son refus. */
const lignesDeSelection = (sel: SelectionTexte): string[] => replier(`${sel.libelle} : [${sel.choisies.join(', ')}] · ${
  sel.options.map((o) => `${o.libelle.replace(/\s+/g, ' ').trim()} → ${o.refus === null ? `[${o.valeur.join(', ')}]` : `fermé : ${humanizeRefus(o.refus)}`}`).join(' · ')}`);

function lignesDeFenetre(f: FenetreTexte): string[] {
  return [
    ligneDeFenetre(f), ...(f.question ? replier(f.question) : []),
    ...(f.choixNommes?.length ? [`${f.choixNommes.length} choix · ${appelEcrit('lire', { quoi: 'choix' })}`, ...f.choixNommes.slice(0, 2).map(ligneDOption).flatMap(replier)] : []),
    ...ligneDeVerbes(f), ...(f.selection ? lignesDeSelection(f.selection) : []),
  ];
}


/** L'objet qu'une conséquence nomme : l'arme ou l'armure, avec son issue ; le bien entré ou sorti. */
function texteDeLObjet(d: Extract<NonNullable<ConsequenceEnVue['detail']>, { objet: unknown }>): string {
  if ('issue' in d) return `${'armure' in d.objet ? `armure ${d.objet.armure}` : d.objet.nom} ${d.issue}`;
  return 'trapping' in d.objet ? d.objet.trapping : 'custom' in d.objet ? d.objet.custom : d.objet.possession.id;
}

/** Une conséquence : qui la subit, son genre (et l'État, l'objet, le champ de réserve, la raison ou la cause qu'elle nomme), sa valeur signée ou l'id qu'elle
 *  désigne. */
function texteDeConsequence(c: ConsequenceEnVue): string {
  const d = c.detail;
  const nomme = !d ? '' : 'id' in d ? ` ${d.id}` : 'contenu' in d ? ` ${d.contenu}${d.objet ? ` ${d.objet.id}` : ''}` : 'amelioration' in d ? ` ${d.amelioration.id}` : 'objet' in d ? ` ${texteDeLObjet(d)}` : 'champ' in d ? ` ${d.champ}` : 'raison' in d ? ` ${d.raison}` : 'cause' in d ? ` ${d.cause}` : '';
  return `${c.qui ?? 'hors de vue'} ${c.genre}${nomme} ${typeof c.valeur === 'number' ? avecSigne(c.valeur) : c.valeur}`;
}

/** Une ligne de jet, suivie des conséquences qu'il a appliquées. */
function texteDeLigneDeJet(l: LigneDeJet): string {
  return `${texteDuDeDeLigne(l)}${l.consequences ? ` ⇒ ${l.consequences.map(texteDeConsequence).join(', ')}` : ''}`;
}

/** Une ligne de jet : qui jette, quoi, puis le dé tombé (un Test : d100 sur la cible, DR, verdict à son palier ; une table : d100, la
 *  valeur lue et sa ligne ; un dé : naturel, total et lecture), ou ce qu'il reste à jeter. */
function texteDuDeDeLigne(l: LigneDeJet): string {
  const qui = l.qui ? `${l.qui} ` : '';
  switch (l.genre) {
    case 'test': {
      const sujet = `${qui}${l.test}`;
      if (l.etat === 'masque') return `${sujet} ${t('ecran.jet.cache')}`;
      const sources = [...(l.mods ?? []).filter((m) => m.by), ...(l.sources ?? [])].map((s) => ` ${libelleDeLaLigne(s)} : ${montantAffiche(s)}`).join('');
      if (!l.jet) return `${sujet} à jeter${l.cible === null ? '' : ` (cible ${l.cible})`}${sources}`;
      const dr = l.jet.dr === null ? '' : ` DR ${avecSigne(l.jet.dr)}`;
      const verdict = l.jet.sansDe ? t('jet.reussiteDOffice') : l.jet.stupefiant ? libelleDuStupefiant(l.jet.verdict) : l.jet.verdict === 'reussite' ? 'réussi' : 'raté';
      return `${sujet} ${l.jet.d100}/${l.cible ?? '—'}${dr} ${verdict}${l.jet.ecarte === undefined ? '' : ` ${t('ecran.jet.deEcarte')} : ${l.jet.ecarte}`}${sources}`;
    }
    case 'table': return `${qui}${l.table} ${l.jet ? `${l.jet.d100} (${l.jet.effectif}) : ${verdictDuTirage(l.jet)}` : 'à tirer'}`;
    case 'de': return `${qui}${l.de} ${l.jet ? `${l.jet.naturel} → ${l.jet.total}${l.jet.lecture ? ` : ${l.jet.lecture}` : ''}` : 'à jeter'}`;
  }
}

/** Les jets d'un flux : chaque ligne, puis le vainqueur et le DR net du Test opposé tranché. */
const ligneDeJets = (j: JetEnVue): string[] => replier(`jet ${j.flux} : ${j.lignes.map(texteDeLigneDeJet).join(' · ')}${
  j.oppose ? ` · ${j.oppose.gagnante === null ? 'égalité' : `gagne : ${j.lignes[j.oppose.gagnante]?.qui ?? `ligne ${j.oppose.gagnante + 1}`}`} · DR net ${avecSigne(j.oppose.drNet)}` : ''}`);

const ligneDApercu = (a: Apercu): string =>
  `aperçu : ${a.genre} → ${versEcrit(a)}${a.cout === null ? '' : ` · coût ${a.cout}`} (le même clic confirme)`;

/** Un geste d'exploration : son libellé et l'appel qui le joue. */
export const ligneDeGeste = (g: GesteDExploration): string[] =>
  replier(g.refus === undefined ? `${g.libelle} : ${appelEcrit('jouer', { gestes: g.gestes })}` : `${g.libelle} (fermé : ${humanizeRefus(g.refus)})`);

const libelleDOffre = (o: OffreEnVue): string => `${o.id}${o.n > 1 ? `×${o.n}` : ''}→${o.cout ?? '—'}${o.refus === null ? '' : ` (fermée : ${humanizeRefus(o.refus)})`}`;

/** La vue par défaut (`BORNES.lignes.vue`). */
export function rendreLaVue(p: ProjectionTexte): string[] {
  const lignes: string[] = [];
  if (p.combat) {
    const c = p.combat;
    lignes.push(enteteDeCombat(p));
    if (p.fenetre) lignes.push(...lignesDeFenetre(p.fenetre));
    lignes.push(...p.jets.flatMap(ligneDeJets));
    if (c.apercu) lignes.push(ligneDApercu(c.apercu));
    if (c.intention || c.finDeTourArmee) lignes.push([c.intention && `intention armée : ${c.intention} (un clic du champ la commet)`, c.finDeTourArmee && 'fin de tour armée (la même offre la confirme)'].filter(Boolean).join(' · '));
    for (const x of c.voisins.liste.filter((v) => v.id !== c.actif?.id)) lignes.push(ligneDeCombattant(x));
    lignes.push(...enPlus(c.voisins.enPlus, `autres (${appelEcrit('lire', { quoi: 'carte' })})`));
    if (c.offres) {
      const liste = c.offres.liste.map(libelleDOffre);
      lignes.push(`offres : ${liste.length ? [...liste, ...enPlus(c.offres.enPlus, `(${appelEcrit('lire', { quoi: 'offres' })})`)].join(' · ') : 'aucune offre légale'}`);
      if (c.cibles.liste.length) lignes.push(`cibles : ${[...c.cibles.liste, ...enPlus(c.cibles.enPlus, 'autres')].join(', ')}`);
      lignes.push(...replier(`champ : ${signature(CLIC_DU_CHAMP, VERBES[CLIC_DU_CHAMP] ?? [])}`));
    } else if (!c.fin) lignes.push(`barre ${c.barre.forme} : ${humanizeRefus(c.barre.raison)}`);
  } else {
    lignes.push(`${p.scene ? `scène ${p.scene.id} « ${p.scene.nom} »` : 'aucune scène'} · écran ${p.ecran} · pas ${p.pas}`);
    if (p.interlude || p.fenetre?.cle === 'ecranDuLieu') lignes.push(`offres : ${appelEcrit('lire', { quoi: 'offres' })}`);
    if (p.fenetre) lignes.push(...lignesDeFenetre(p.fenetre));
    lignes.push(...p.jets.flatMap(ligneDeJets));
    if (p.exploration) {
      const x = p.exploration;
      lignes.push(`groupe ${pos(x.groupe)}${x.etage === null ? '' : ` étage ${x.etage}`}${x.cap ? ` · cap ${x.cap}` : ''} : ${x.heros.map((h) => h.nom).join(', ')}`);
    }
    if (p.visite) lignes.push(...replier(`visite du tour, ${p.visite.nom} : ${p.visite.refus ?? appelEcrit('jouer', { gestes: [{ verbe: RENDRE_LA_VISITE }] })}`));
    if (p.site) lignes.push(...lignesDuSite(p.site));
    const g = p.gestes;
    if (g && (p.exploration || g.liste.length)) {
      lignes.push(...(g.liste.length ? g.liste.flatMap(ligneDeGeste) : ['gestes : aucun depuis cette case']));
      lignes.push(...enPlus(g.enPlus, `gestes (${appelEcrit('lire', { quoi: 'offres' })})`));
    }
  }
  if (p.refus) lignes.push(`dernier refus (#${p.refus.nonce}) : ${humanizeRefus(p.refus.raison)}`);
  return borner(lignes, 'vue');
}

/** Le site où se tient le groupe : sa rangée et les règles que ses fouilles désignent, puis chaque fouille, ses jours, et les héros qui la mènent ou son refus. */
function lignesDuSite(v: SiteEnVue): string[] {
  const fouilles = v.fouilles.map((f) => {
    const ouverts = f.gestes.filter((g) => g.refus === null).map((g) => g.heros);
    const etat = ouverts.length ? `fouillerLeSite par ${ouverts.join(', ')}` : (humanizeRefus(f.gestes[0]?.refus ?? null) ?? 'aucun héros');
    return `  fouille ${f.activite} « ${f.nom} » · ${f.jours} j${f.repetable ? ' · répétable' : ''}${f.close ? ' · close' : ''} : ${etat}${f.combat ? ` ; ${humanizeRefus(f.combat.refus) ?? `affronterLaGarde à ${f.combat.engages} contre ${f.combat.adversaires.map((a) => t('site.adversaire', a)).join(', ')}`}` : ''}`;
  });
  return [`site ${v.rangee.id} « ${v.rangee.nom} »${v.surPiste ? ' · sur la piste' : ''}${v.regles.length ? ` · règles ${v.regles.join(', ')}` : ''}`, ...fouilles];
}

/** Ce qu'il faut de l'état pour lire le journal du siège local. */
type EtatDuJournal = Parameters<typeof texteAuJournal>[1];
/** L'entrée que porte une ligne de journal. */
const entreeDeLaLigne = (l: LigneNumerotee): EntreeDuJournal => (l.ligne.de === 'journal' ? l.ligne.entree : l.ligne.evenement.entree);

/** Le texte d'une ligne de journal pour le siège local de `s` ; `null` pour une entrée muette. */
const texteDe = (s: EtatDuJournal, l: LigneNumerotee): string | null => texteAuJournal(entreeDeLaLigne(l), s);

/** Une page d'une liste : `BORNES.page` éléments depuis `depuis` (par défaut la fin, ou le début), et la suite. */
function page<T>(liste: readonly T[], depuis: number | undefined, defaut: 'debut' | 'fin', suite: (k: number) => string): { elements: T[]; suite: string[] } {
  const debut = Math.max(0, depuis ?? (defaut === 'fin' ? liste.length - BORNES.page : 0));
  const elements = liste.slice(debut, debut + BORNES.page);
  const k = debut + elements.length;
  return { elements, suite: k < liste.length ? [`+${liste.length - k} : ${suite(k)}`] : [] };
}

/** Les choix nommés de la fenêtre courante, une option par ligne, repliée ; à l'interlude, ceux que compose chaque héros. */
export function rendreLesChoix(p: ProjectionTexte, depuis?: number): string[] {
  const choix = p.fenetre?.choixNommes ?? [];
  if (!choix.length) return ['aucun choix nommé dans la fenêtre courante'];
  const { elements, suite } = page(choix.flatMap((c) => replier(ligneDOption(c))), depuis, 'debut', (k) => appelEcrit('lire', { quoi: 'choix', depuis: k }));
  return borner([...elements, ...suite], 'choix');
}

/** Le journal : une page de ce qu'il donne à lire, les dernières lignes, ou celles depuis le rang `depuis`, chaque tirage
 *  d'une entrée à sa ligne (`detailDeLEntree`). */
export function rendreLeJournal(s: EtatDuJournal, journal: readonly LigneNumerotee[], depuis?: number, ligne = 0): string[] {
  const lisibles = journal.filter((l) => depuis === undefined || l.n >= depuis)
    .flatMap((l) => {
      const redige = texteDe(s, l);
      return redige === null ? [] : [{ n: l.n, pas: l.pas, redige: [redige, detailDeLEntree(entreeDeLaLigne(l)) ?? []].flat().join('\n') }];
    });
  const debut = depuis === undefined ? Math.max(0, lisibles.length - BORNES.page) : 0;
  const place = BORNES.lignes.journal - 1;
  // Une entrée à saut de ligne prend plusieurs lignes : la page s'arrête avant de déborder, la suite comprise. Une entrée
  // plus haute que la page se lit seule, page après page de ses lignes (`ligne`).
  const lignes: string[] = [];
  let hauteur = 0;
  let lues = 0;
  for (const [i, l] of lisibles.slice(debut, debut + BORNES.page).entries()) {
    const texte = `${l.n} [pas ${l.pas}] ${l.redige}`.split('\n').slice(i === 0 ? ligne : 0);
    if (i === 0 && texte.length > place) {
      const vues = texte.slice(0, place - 1);
      const reste = texte.length - vues.length;
      return borner([...vues, `+${reste} lignes de l’entrée ${l.n} : ${appelEcrit('lire', { quoi: 'journal', depuis: l.n, ligne: ligne + vues.length })}`], 'journal');
    }
    if (hauteur + texte.length > place) break;
    lignes.push(texte.join('\n'));
    hauteur += texte.length;
    lues++;
  }
  const restent = lisibles.slice(debut + lues);
  const suite = restent.length ? [`+${restent.length} : ${appelEcrit('lire', { quoi: 'journal', depuis: restent[0].n })}`] : [];
  return borner(lignes.length ? [...lignes, ...suite] : ['journal vide'], 'journal');
}

/** Les lignes de journal d'un geste, condensées : les détails (`detail`) tombent, une suite de lignes différées d'un
 *  même acteur (un tour de l'IA) tient en une ligne. */
function condenser(s: EtatDuJournal, lignes: readonly LigneNumerotee[]): { n: number; texte: string }[] {
  const sortie: { n: number; texte: string; acteur?: string; plus: number }[] = [];
  for (const l of lignes) {
    if (l.ligne.de === 'combat' && l.ligne.evenement.kind === 'detail') continue;
    const texte = texteDe(s, l);
    if (texte === null) continue;
    const acteur = l.differee && l.ligne.de === 'combat' ? l.ligne.evenement.actorId : undefined;
    const prec = sortie[sortie.length - 1];
    if (acteur && prec?.acteur === acteur) prec.plus++;
    else sortie.push({ n: l.n, texte, acteur, plus: 0 });
  }
  return sortie.map((s) => ({ n: s.n, texte: s.plus ? `${s.texte} (+${s.plus})` : s.texte }));
}

/** La réponse à `jouer` (`BORNES.lignes.jouer`) : l'issue de la suite, son journal condensé dans la place que l'issue et
 *  la vue laissent, au plus `BORNES.journalEnReponse` lignes, et la suite, puis la vue d'après. */
export function rendreLaSuite(s: EtatDuJournal, issue: readonly string[], lignes: readonly LigneNumerotee[], vue: readonly string[]): string[] {
  const sortie = [...issue];
  const condensees = condenser(s, lignes);
  // Une entrée à saut de ligne compte plusieurs lignes ; la suite du journal en prend une.
  const place = Math.min(BORNES.journalEnReponse, BORNES.lignes.jouer - issue.flatMap((l) => l.split('\n')).length - vue.length - 1);
  let prises = 0;
  let k = 0;
  for (; k < condensees.length; k++) {
    const hauteur = condensees[k].texte.split('\n').length;
    if (prises + hauteur > place) break;
    sortie.push(`  ${condensees[k].n}  ${condensees[k].texte}`);
    prises += hauteur;
  }
  if (k < condensees.length) sortie.push(`  +${condensees.length - k} lignes : ${appelEcrit('lire', { quoi: 'journal', depuis: condensees[k].n })}`);
  return borner([...sortie, ...vue], 'jouer');
}

/** La signature de lecture, avec la forme complète des options de départ. */
function signatureLue(verbe: string, parametres: readonly ParametreDeVerbe[]): string[] {
  const lignes = replier(signature(verbe, parametres));
  if (parametres === VERBES.partirEnVoyage) {
    const [, , options] = VERBES.partirEnVoyage;
    lignes.push(...replier(`${options.nom} : ${formeEcrite(options.forme)}`));
  }
  return lignes;
}

/** `verbes` (`BORNES.lignes.verbes`) : la signature du verbe `id` ; sinon les verbes dont le nom contient `id` (tous sans
 *  `id`), par page de `BORNES.verbesParPage` (`depuis`). */
export function rendreLesVerbes(verbes: Readonly<Record<string, readonly ParametreDeVerbe[]>>, id?: string, depuis?: number): string[] {
  if (id && Object.prototype.hasOwnProperty.call(verbes, id)) return borner(signatureLue(id, verbes[id]), 'verbes');
  const noms = Object.keys(verbes).filter((v) => !id || v.toLowerCase().includes(id.toLowerCase()));
  if (!noms.length) return [`aucun verbe ne contient « ${id} » (${appelEcrit('lire', { quoi: 'verbes' })} les liste)`];
  const debut = Math.max(0, depuis ?? 0);
  const pageDeNoms = noms.slice(debut, debut + BORNES.verbesParPage);
  const k = debut + pageDeNoms.length;
  const suite = k < noms.length ? [`+${noms.length - k} : ${appelEcrit('lire', { quoi: 'verbes', id, depuis: k })}`] : [];
  const tete = noms.length === 1 ? [] : [`${noms.length} verbes ; la signature d’un verbe : ${appelEcrit('lire', { quoi: 'verbes', id: pageDeNoms[0] })}`];
  const corps = noms.length === 1 ? signatureLue(noms[0], verbes[noms[0]]) : replier(pageDeNoms.join(', '));
  return borner([...tete, ...corps, ...suite], 'verbes');
}

/** Les offres que liste `offres` : les ouvertes, ou toutes (`toutes`) ; pour un id, les siennes. */
function offresListees(offres: readonly Offre[], options: { id?: string; toutes: boolean }): Offre[] {
  return offres.filter((o) => (!options.id || o.actionId === options.id) && (options.toutes || o.gate.ok));
}

/** Les offres de l'actif, une par ligne, en pages (`depuis`), chacune avec le geste qui la joue : ouvertes, ou fermées
 *  comprises avec leur raison (`toutes`), une sortie de ciblage avec son libellé ; pour un id, ses candidats, ou la raison de l'absence (le gate de pertinence). */
export function rendreLesOffres(etat: Jeu, offres: readonly Offre[], options: { id?: string; toutes: boolean; depuis?: number }): string[] {
  const choisies = offresListees(offres, options);
  if (!choisies.length) {
    const barre = etatDeLaBarre(etat);
    const pertinence = options.id && barre.forme === 'ouverte' && ACTIONS.some((a) => a.id === options.id)
      ? actionGate(options.id, { active: barre.active, battle: barre.battle, scene: etat.scene, netMode: etat.net.mode, gameTime: etat.gameTime, state: etat, campaignNarratif: etat.campaignNarratif })
      : undefined;
    const raison = pertinence && !pertinence.ok ? ` : ${humanizeRefus(pertinence.reason ?? null)}` : '';
    return [`aucune offre${options.id ? ` ${options.id}` : options.toutes ? '' : ` ouverte (${appelEcrit('lire', { quoi: 'offres', toutes: true })})`}${raison}`];
  }
  const { elements, suite } = page(choisies, options.depuis, 'debut', (k) => appelEcrit('lire', { quoi: 'offres', id: options.id, toutes: options.toutes || undefined, depuis: k }));
  const lignes = elements.map((o) => {
    const tete = `${o.actionId}${o.candidat ? `[${o.candidat}]` : ''}${o.def.surface === 'interlude' ? ` « ${o.label} »` : ''} → ${o.cost ?? '—'}`;
    const geste = o.geste ? ` · ${JSON.stringify({ verbe: o.geste.verbe, ...(o.geste.args.length ? { args: o.geste.args } : {}) })}` : ' · paramètre de la case à choisir';
    return `${tete}${geste} · ${o.gate.ok ? 'ouverte' : `fermée : ${humanizeRefus(o.gate.reason ?? null) ?? 'sans raison'}`}`;
  });
  return borner([...lignes, ...suite], 'offres');
}

/** Ce qu'offre l'écran qui tient la main, par pages (`depuis`) : à l'interlude, les Activités de chaque héros ; au lieu, les
 *  offres de chaque service et ce qu'elles engagent (`EngagementDeLOffre`). Les fermées se comptent, ou se disent avec leur
 *  raison (`toutes`, ou l'`id` de l'une). `null` : ni interlude ni lieu. MyEdO/game#7489 */
export function rendreLesOffresDeLEcran(etat: EtatPourLaProjection, { interlude }: Pick<Projection, 'interlude'>, { id: voulue, toutes, depuis }: { id?: string; toutes?: boolean; depuis?: number }): string[] | null {
  const lieu = interlude ? null : lieuEnVue(etat);
  if (!interlude && !lieu) return null;
  const montant = (sous: number) => formatMoney(fromBrass(sous));
  const groupe = (tete: string, offres: readonly { id: string; libelle: string; refus: RaisonDuRefus | null; engage?: EngagementDeLOffre }[]): string[] => {
    const vues = offres.filter((o) => (voulue ? o.id === voulue : toutes || o.refus === null));
    const tues = voulue ? 0 : offres.length - vues.length;
    return [`${tete}${tues ? ` · ${tues} fermée(s) (${appelEcrit('lire', { quoi: 'offres', toutes: true })})` : ''}`, ...vues.map(({ id, libelle, refus, engage: e }) => `  ${[
      id, libelle, ...(e?.montantAuSolde === undefined ? [] : [`au solde ${montant(e.montantAuSolde)}`]), ...(e?.gages === undefined ? [] : [`gages ${montant(e.gages)} par semaine`]),
      ...(e?.recit ? [e.recit] : []), ...(refus ? [`fermée : ${humanizeRefus(refus, catalogueDu(etat))}`] : []),
    ].join(' · ')}`)];
  };
  const lignes = (interlude
    ? interlude.heros.flatMap((h) => groupe(`${h.id} · ${h.restantes}/${h.recues} Activités`, [
      ...h.composition.filter((c) => c.axe === 'activite').flatMap((c) => c.valeurs.map((v) => ({ id: String(v.geste.args[2]), libelle: v.libelle, refus: v.refus }))), ...h.activites]))
    : lieu!.services.flatMap((svc) => groupe(`${svc.id} · ${svc.nom}`, svc.gestes))
  ).flatMap((ligne) => (ligne.length > BORNES.largeur ? replier(ligne) : [ligne]));
  const { elements, suite } = page(lignes, depuis, 'debut', (k) => appelEcrit('lire', { quoi: 'offres', id: voulue, toutes: toutes || undefined, depuis: k }));
  return borner([...elements, ...suite], 'offres');
}

/** Les gestes d'exploration du groupe, par pages, chacun prêt à jouer. */
export function rendreLesGestes(gestes: readonly GesteDExploration[], depuis?: number): string[] {
  if (!gestes.length) return ['aucun geste d’exploration depuis la case du groupe'];
  const { elements, suite } = page(gestes, depuis, 'debut', (k) => appelEcrit('lire', { quoi: 'offres', depuis: k }));
  return borner([...elements.flatMap(ligneDeGeste), ...suite], 'offres');
}

/** La foi de la fiche (`elementsDeLaFoi`) : une ligne par rubrique, ses puces à la suite. */
const lignesDeLaFoi = (foi: Parameters<typeof elementsDeLaFoi>[0]): string[] =>
  elementsDeLaFoi(foi).reduce<string[]>((lignes, e) => {
    if (e.type === 'ligne') return [...lignes, `${e.texte} : `];
    const dite = [e.libelle, e.id.startsWith('foi/commandement/') ? `(${e.valeur})` : e.valeur].filter((x) => x !== null).join(' ');
    const rubrique = lignes[lignes.length - 1] as string | undefined;
    return rubrique !== undefined && !e.id.startsWith('foi/semaine') ? [...lignes.slice(0, -1), `${rubrique}${rubrique.endsWith(' : ') ? '' : ' · '}${dite}`] : [...lignes, dite];
  }, []);

/** La possession `o` de la fiche : son uid, son nom, son nombre, `*` tenue ou portée, ses runes et leur défaut révélé, ses autres Qualités
 *  connues, ce qui reste à en apprendre, le sommeil de sa magie. */
function possessionEcrite(o: PossessionDeLaFiche): string {
  const runes = o.runes.map((q) => `${q.libelle}${q.defaut ? `, défaut : ${t(`rune.defaut.${q.defaut}`)}` : ''}`);
  const savoir = o.aApprendre && [o.aApprendre.identifie ? 'peut cacher des Particularités' : 'non identifié', ...(o.aApprendre.magie ? ['magique'] : []),
    ...o.aApprendre.soupcons.map((q) => t('ecran.objet.savoir.soupcon', { particularite: q.libelle }))].join(' · ');
  return `${o.uid} ${o.libelle}${o.nombre > 1 ? ` ×${o.nombre}` : ''}${o.etat ? '*' : ''}${runes.length ? ` [${runes.join(' ; ')}]` : ''}${
    o.qualites.length ? ` [${o.qualites.map((q) => q.libelle).join(' ; ')}]` : ''}${savoir ? ` (${savoir})` : ''}${o.dort ? ` (dort${o.dort.cause ? ` · ${o.dort.cause}` : ''})` : ''}`;
}

/** La fiche d'un combattant (ou d'un héros hors combat) : ses champs de l'état, ses Caractéristiques et son
 *  Mouvement effectifs (`effectiveChar`, `effectiveMovement`), l'armure en PA par localisation (`effectiveArmourAt`). */
export function rendreLaFiche(etat: EtatPourLaProjection, id: string): string[] | null {
  const c = porteurParId(etat, id);
  if (!c) return null;
  const { resilience, determination } = reservesPropres(c);
  const cat = catalogueDu(etat);
  const foi = foiDe(c, etat.gameTime, cat);
  const ch = CHAR_KEYS.map((k) => `${k} ${effectiveChar(c, k, cat)}`).join(' · ');
  return borner([
    `${c.id} ${c.label} · ${c.camp}${c.species ? ` · ${c.species}` : ''}${c.career ? ` · ${c.career}` : ''}`,
    `PB ${c.wounds.current}/${c.wounds.max} · ${libelleDeLUnite('nom', undefined, uniteDElan(cat))} ${elanDe(c)} · Mvt ${effectiveMovement(c, cat)} · Destin ${c.fate ?? 0} · Fortune ${c.fortune ?? 0}${resilience === null ? '' : ` · Résilience ${resilience}`}${determination === null ? '' : ` · Détermination ${determination}`}`,
    `carac : ${ch}`,
    `armes : ${c.weapons.map((w) => w.label).join(' · ') || 'aucune'}`,
    `armure (PA) : ${LOCALISATIONS_DE_COUP.map((loc) => `${loc} ${effectiveArmourAt(c, loc, cat)}`).join(' · ')}`,
    `États : ${c.conditions.map((e) => etatEcrit(e.id, e.value)).join(', ') || 'aucun'}`,
    `compétences : ${c.skills.map((s) => s.id).join(', ') || 'aucune'}`,
    ...replier(`talents : ${effectiveTalents(c, cat).map((x) => libelleDeTalent({ id: x.talentId, spec: x.spec }, nomDIndividu(etat), cat)).join(', ') || 'aucun'}`),
    ...(foi ? lignesDeLaFoi(foi).flatMap(replier) : []),
    ...replier(`objets : ${(ficheDuPorteur(etat, id)?.possessions ?? []).map(possessionEcrite).join(' · ') || 'aucun'}`),
  ], 'fiche');
}

/** Une page de la carte : les combattants en vue, l'actif d'abord, puis ses engagés, puis par distance (`depuis`). */
export function pageDeLaCarte(etat: Jeu, depuis?: number): { combattants: CombattantProjete[]; suite: string[] } {
  const { elements, suite } = page(combattantsTries(etat), depuis, 'debut', (k) => appelEcrit('lire', { quoi: 'carte', depuis: k }));
  return { combattants: elements, suite };
}

/** Un choix d'un trajet : sa ligne, puis son geste, ou son refus. */
function lignesDuChoix(libelle: string, { geste, refus, donne }: Pick<TrajetEnVue['modes'][number], 'geste' | 'refus' | 'donne'>): string[] {
  const ligne = `  ${libelle}${donne ? ' · ordre donné, ce geste le retire' : ''}`;
  return refus === null ? [ligne, `  ${appelEcrit('jouer', { gestes: [geste] })}`] : [`${ligne} · refus : ${humanizeRefus(refus)}`];
}

/** Un trajet, puis ses modes avec le devis, et les ordres qui s'y donnent sans partir, chacun avec son geste ou son refus. */
function lignesDuTrajet(trajet: TrajetEnVue, cat: Catalogue): string[] {
  return [
    `${trajet.route} · ${trajet.vers} (${trajet.destination}) · ${libelleDeDistance(trajet.distance)}`,
    ...trajet.modes.flatMap((mode) => lignesDuChoix(`${[mode.mode.id, conduiteDuMode(mode)].filter(Boolean).join(' ')} · ${libelleDuMode(mode, cat)}`, mode)),
    ...trajet.ordres.flatMap((o) => lignesDuChoix(`${o.ordre} · ${t(`ecran.carte.${o.ordre}`)}`, o)),
  ];
}

/** Ce que l'hôte écrit de chaque sorte de tenant. */
const SORTE_DE_TENANT: Readonly<Record<TenantEnVue['genre'], string>> = { faction: 'faction', compagnie: 'compagnie', pnj: 'PNJ', heros: 'héros' };

/** Le tenant `tenant` : sa sorte, son nom quand il en a un, son id. */
const ligneDuTenant = (tenant: TenantEnVue | null): string =>
  (tenant ? `${SORTE_DE_TENANT[tenant.genre]} ${tenant.nom ?? tenant.id} (${tenant.id})` : 'personne');

/** La tenue du lieu `lieu` (`tenueDuLieu`) : son tenant, puis ses factions présentes ; rien d'un lieu sans tenant ni présence. */
function lignesDeLaTenue(etat: Jeu, lieu: WorldMap['places'][number]): string[] {
  const tenue = tenueDuLieu(etat, lieu.id);
  if (!tenue.tenant && !tenue.presentes.length) return [];
  const presentes = tenue.presentes.map((f) => `${f.nom ?? f.id} (${f.id})`);
  return [`Tenant de ${lieu.label} : ${ligneDuTenant(tenue.tenant)}`, `Factions présentes : ${presentes.length ? presentes.join(' · ') : 'aucune'}`];
}

/** Les états posés au lieu `lieu` en cours, chacun jusqu'à sa date. RM 48 l.67 ; LDB 48 l.708 ; LDB 49 l.20 ; ADE3 64 l.21 */
const lignesDesEtatsPoses = (etat: EtatPourLaProjection, lieu: WorldMap['places'][number]): string[] =>
  etatsPosesDuLieu(etat, lieu.id).map(({ nom, jusqua }) => `État de ${lieu.label} : ${nom} jusqu’au ${formatImperial(jusqua, catalogueDu(etat))}`);

/** L'accueil que chaque établissement du lieu `lieu` réserve aux héros du groupe selon leur Statut (`visiteursEnVue`). */
const lignesDeLAccueil = (etat: EtatPourLaProjection, lieu: WorldMap['places'][number]): string[] =>
  placeServices(lieu, undefined, catalogueDu(etat)).flatMap((svc) => (lieu.services ?? []).filter((sv) => sv.id === svc.id).flatMap((sv) => visiteursEnVue(etat, sv)).map((v) => `Accueil · ${svc.label} · ${v.nom} (${v.id}) : ${v.traits.join(' · ')} · ${detailDeLAccueil(v)}`));

/** La carte (`BORNES.lignes.carte`) : les combattants en vue en combat, la tenue du lieu du groupe, l'accueil de ses établissements et les trajets qui en
 *  partent, et les entités connues hors combat, par page (`depuis`). */
export function rendreLaCarte(etat: EtatPourLaProjection, p: Projection, depuis?: number): string[] {
  const presences = p.presences.map((c) => `présence révélée · ${c.nom} · ${pos([c.pos.x, c.pos.y, c.pos.z])}`);
  if (!p.combat) {
    const entites = (etat.scene?.entities ?? []).filter((e) => entiteConnue(etat, e));
    const tete = p.exploration
      ? [`groupe ${pos(p.exploration.groupe)} · ${etat.party.length} héros · ${entites.length} entité(s)`, ...etat.party.map((h) => `  ${h.id} · ${h.camp} · ${h.label}`)]
      : ['aucune scène'];
    tete.push(...presences);
    const scene = entites.map((e) => `  ${e.id} · ${e.kind}${e.label ? ` · ${e.label}` : ''} · ${pos([e.pos.x, e.pos.y])}`);
    const suiteDeLaCarte = (k: number) => appelEcrit('lire', { quoi: 'carte', depuis: k });
    const ici = lieuDuGroupe(etat);
    if (etat.worldMap && ici) {
      const trajets = trajetsDepuis(etat, etat.worldMap, ici);
      const depart = [...lignesDeLaTenue(etat, ici), ...lignesDesEtatsPoses(etat, ici), ...lignesDeLAccueil(etat, ici), `Trajets depuis ${ici.label} (${ici.id}) · devis et refus aux réglages par défaut`];
      if (cadenceAUnEffet(etat)) {
        const cadences = CADENCES_AU_CHOIX.map((id) => `${t(`ecran.cadence.${id}`)} (${id}${id === DEFAULT_VOYAGE_ORDERS.cadence ? ', par défaut' : ''})`);
        depart.push(`Cadence de voyage (champ cadence du 3ᵉ argument) : ${cadences.join(' · ')}`);
      }
      const lignes = [...depart, ...(trajets.length ? trajets.flatMap((x) => lignesDuTrajet(x, catalogueDu(etat))) : ['aucun trajet']), ...tete, ...scene]
        .flatMap((ligne) => ligne.split('\n'))
        .flatMap((ligne) => ligne.length > BORNES.largeur ? replier(ligne) : [ligne]);
      const { elements, suite } = page(lignes, depuis, 'debut', suiteDeLaCarte);
      return borner([...elements, ...suite], 'carte');
    }
    const { elements, suite } = page(scene, depuis, 'debut', suiteDeLaCarte);
    return borner([...tete, ...elements, ...suite], 'carte');
  }
  const { combattants, suite } = pageDeLaCarte(etat, depuis);
  return borner([...combattants.map((c) => `${c.id === p.combat!.actif?.id ? '> ' : '  '}${ligneDeCombattant(c)}`), ...presences, ...suite], 'carte');
}

/** L'intrigue d'un objectif au carnet. MyEdO/game#7489 */
function lignesDeLIntrigue(i: IntrigueEnVue): string[] {
  return [
    `  intrigue · cible ${i.cible} · complexité ${i.complexite}${i.adhesion ? ` · adhésion ${i.adhesion}` : ''}${i.rivaux ? ` · rivaux ${i.rivaux}` : ''}`,
    ...i.leviers.map((l) => `  levier ${l.nom} · ${l.tactique}${l.dr === undefined ? '' : ` · ${montantAffiche({ dr: l.dr })}`}${l.contrecoup === undefined ? '' : ` · contrecoup ${l.contrecoup} %`}${l.sourd ? ' · sans prise' : ''}`),
    ...i.modificateurs.map((m) => `  modificateur ${[m.nom, m.tactique, m.heros].filter((x) => x !== undefined).join(' · ')} · ${montantAffiche(m)}`),
    ...(i.reponse ? [`  réponse attendue le ${i.reponse.date}${i.reponse.devinee ? ` · ${i.reponse.devinee}` : ''}`] : []),
    ...i.actes.map((a) => `  acte ${a.acte.nom} (${a.acte.id})${a.refus ? ` · ${humanizeRefus(a.refus)}` : ''}`),
  ];
}

/** `carnet` (`BORNES.lignes.carnet`) : les parts de `carnetEnVue`, par page de `BORNES.page` lignes (`depuis`) ;
 *  chaque affaire et ses indices, chaque rumeur, chaque objectif du groupe (son poseur, son échéance, son montant, son
 *  état) et chaque Ambition, accomplie ou non, ses étapes franchies ou à faire et le verbe qui en déclare une,
 *  chaque jauge de campagne, son palier et ses effets, puis chaque Ambition offerte et le verbe qui la choisit, à sa sorte ou comme une autre. Les noms sont ceux que le noyau désigne. MyEdO/game#7231 */
export function rendreLeCarnet(etat: Jeu & Partial<CatalogueDeLaPartie>, depuis?: number): string[] {
  const { affaires, rumeurs, objectifs, choix, jauges } = carnetEnVue(etat);
  const lignes = [
    ...affaires.flatMap((a) => [`affaire ${a.titre} (${a.id})`, ...a.indices.map((i) => `  indice ${i.titre} (${i.id})${i.epingle ? ' · épinglé' : ''}${i.ecarte ? ' · écarté' : ''}`)]),
    ...rumeurs.map((r) => r.genre !== 'prix' ? `rumeur · jour ${r.jour}${r.neeA ? ` · ${r.neeA.nom}` : ''} : ${texteDuSujetDeRumeur(r.sujet)}` : `rumeur ${r.lieu.nom} · jour ${r.jour}${r.biens.length ? ` · ${r.biens.map((b) => b.nom).join(', ')}` : ''} : ${r.texte}`),
    ...objectifs.flatMap((o) => o.nature === 'objectif'
      ? [`objectif ${o.objectif.nom} (${o.objectif.id})${o.porteur ? ` · ${o.porteur.nom}` : ''}${o.secret ? ' · secret' : ''}${o.poseur ? ` · poseur ${o.poseur.nom}` : ''}${o.echeance === undefined ? '' : ` · échéance jour ${o.echeance}`}${o.montantAuSolde === undefined ? '' : ` · ${formatMoney(fromBrass(o.montantAuSolde))}`} · ${o.etat}`, ...(o.intrigue ? lignesDeLIntrigue(o.intrigue) : [])]
      : [`ambition ${o.ambition.nom} (${o.ambition.id})${o.porteur ? ` · ${o.porteur.nom}` : ''}${o.comme ? ` · prise comme ${o.comme.nom}` : ''}${o.accomplie ? ' · accomplie' : ''}`, ...o.etapes.map((e) => `  étape ${e.etape.nom} (${e.etape.id}) · ${e.franchie ? 'franchie' : 'à faire'}${e.declarer ? ` · ${e.declarer.verbe}(${e.declarer.args.join(', ')})` : ''}`)]),
    ...jauges.flatMap((j) => [`jauge ${j.jauge.nom} (${j.jauge.id}) · ${j.palier.nom}`, ...j.effets.map((op) => `  ${humanizeOp(op, catalogueDu(etat))}`)]),
    ...choix.flatMap((c) => [`choix d’Ambition · ${c.heros?.nom ?? 'groupe'} · ${c.place.nom}${c.tenue ? ` · à la place de ${c.tenue}` : ''}${c.prochaine ? ` · coûte ${c.prochaine} Chance à la séance suivante` : ''}${c.refus ? ` · ${humanizeRefus(c.refus)}` : ''}`,
      ...c.offertes.map((o) => `  ${o.ambition.nom} : ${o.etapes.map((e) => e.nom).join(' ')} · ${[o, ...o.comme].map(({ choisir }) => `${choisir.verbe}(${choisir.args.join(', ')})`).join(' · ')}`)]),
  ].flatMap((ligne) => ligne.length > BORNES.largeur ? replier(ligne) : [ligne]);
  if (!lignes.length) return ['carnet vide'];
  const { elements, suite } = page(lignes, depuis, 'debut', (k) => appelEcrit('lire', { quoi: 'carnet', depuis: k }));
  return borner([...elements, ...suite], 'carnet');
}

/** `cases` (`BORNES.lignes.cases`) : les zones et leur compte, puis une ligne par zone et par tranche de
 *  `BORNES.casesParLigne` cases, « (x,y)·coût ». */
export function rendreLesCases(cases: readonly CaseAtteignable[], depuis?: number): string[] {
  if (!cases.length) return ['aucune case atteignable (hors combat, ou hors du tour d’un héros de ce siège)'];
  const debut = Math.max(0, depuis ?? 0);
  const pageDeCases = cases.slice(debut, debut + BORNES.cases);
  const lignes: string[] = [];
  for (let i = 0; i < pageDeCases.length;) {
    const zone = pageDeCases[i].zone;
    const tranche: typeof pageDeCases = [];
    while (i < pageDeCases.length && pageDeCases[i].zone === zone && tranche.length < BORNES.casesParLigne) tranche.push(pageDeCases[i++]);
    lignes.push(`${zone} : ${tranche.map((c) => `${pos([c.case.x, c.case.y])}·${c.cout}`).join(' ')}`);
  }
  const k = debut + pageDeCases.length;
  const zones = [...new Set(cases.map((c) => c.zone))].map((z) => `${z} ${cases.filter((c) => c.zone === z).length}`);
  return borner([`zones : ${zones.join(' · ')}`, ...lignes, ...(k < cases.length ? [`+${cases.length - k} : ${appelEcrit('lire', { quoi: 'cases', depuis: k })}`] : [])], 'cases');
}
