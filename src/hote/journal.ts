/** Le rédacteur commun du journal du noyau : la phrase qu'un hôte affiche pour une entrée (#4574). */
import { texteDeLaRevelation } from './journalDesRevelations';
import {
  compteEnLettres,
  contracter,
  deElide,
  dire,
  elision,
  enPhrase,
  enTete as enCapitale,
  listeEt,
  nomEtNombre,
    t,
  type MsgKey,
} from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { nomDuCamp } from './nomDuCamp';
import { proseDe } from './proseDeRangee';
import { garanti } from '../lib/garanti';
import {
  findFallTable,
  argentEnMots,
  formatMoney,
  fromBrass,
  jourImperial,
  gardeDite,
  libelleDuStatut,
  nomDeSource,
  libelleDeLaCible,
  refLabel,
  nomDeLObjetOuvre,
  seuilDePerteBancaire,
  tauxDInteretBancaire,
  activiteDeMecenat,
  toDate,
  type Designe,
  type EntreeDuCoup,
  type EntreeDuJournal,
  type SujetDeRumeur,
  type EtenduAcheveParUnFait,
  type FaitApplique,
  type ObjetPossede,
  type ChampDeReserve,
  type IconId,
  humanizeLevee,
  humanizeOp,
  lectureDuTotal,
  humanizeRefus,
  distanceEnMots,
  humanizeSansObjet,
  libelleDeLEntite,
  type FaitDuGrappin,
  type FaitDuTour,
  type CompteDeFlux,
  type GesteJoue,
  type EffectSource,
  type MarqueDEtat,
  type SourceDuFait,
  libelleDeLUnite,
  libelleDuTeste,
  entreeDe,
  type LigneDeJet,
  uniteDeScore,
  travelModeLabels,
  type Piste,
  estLeMJ,
  ownsLocal,
  humanizeSommeil,
  avecSesLocalisations,
  designeGaranti,
  DIFFICULTE_PAR_DEFAUT,
} from '../noyau/index';
import { libelleDeLaSource, libelleDuSujet, texteDuJet, texteDeLOpposition } from './desAuJournal';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { avecSigne, enScore } from '../lib/avecSigne';
import { raconter } from './nouvelles';
import { sansRenvoiDePage } from '../lib/sansRenvoiDePage';
import { dir8Schema } from '../data/schemas/grammaire/valeurs/enums';
import {
  fragmentDeSource,
  argent,
  fragmentPendant,
  nomDeLAcquis,
  nomDesDes,
  teteDuCoup,
  TEXTE_DE_PRIVATION,
  texteDeDesignation,
  texteDeDonnee,
  texteDeDuree,
  texteDeDureeDeMaladie,
  texteDeLaFocalisation,
  texteDeLaPlaie,
  texteDeLEtapeDuSort,
  texteDeLIncantation,
  texteDeLIncident,
  texteDeMaladie,
  texteDesBlessures,
  texteDeSequelle,
  texteDEtat,
  texteDExposition,
  texteDIvresse,
  texteDObjet,
  texteDuCritique,
  texteDuCritiqueDeNavire,
  texteDuCritiqueDeStructure,
  texteDuManqueDAir,
  texteDuTirage,
} from './recitDuCoup';
import { motDuCamp, sanctionDuJeu, texteDeLEffetDeBataille, texteDuJalon } from './recitDuJalon';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Le libellé d'une perte du prochain tour (`MarqueDEtat.perte`). */
const LIBELLE_DE_LA_PERTE = { tour: 'fx.perte.tour', action: 'fx.perte.action', mouvement: 'fx.perte.mouvement' } as const satisfies Record<NonNullable<MarqueDEtat['perte']>, MsgKey>;

/** Le nom de l'entité `e` portée à la valeur `valeur` : son nom, suivi de sa valeur au-delà d'un. */
const nomALaValeur = (e: EffectSource, valeur: number, cat: Catalogue = catalogueDuProcessus()): PlayerText => {
  const nom = libelleDeLEntite(e, cat);
  return valeur > 1 ? t('fx.etatCumule', { etat: nom, n: valeur }) : nom;
};

/** Le texte de l'État d'id `id` porté à la valeur `valeur`. */
export const texteDeLEtat = (id: string, valeur: number, cat: Catalogue = catalogueDuProcessus()): PlayerText => nomALaValeur({ kind: 'etat', id }, valeur, cat);

/** Le texte de la marque `m` au-dessus de son porteur : le nom de son entité, suivi de sa valeur au-delà d'un ; d'une
 *  perte, la perte et sa cause (« Tour perdu (Stupide) »). */
export const texteDeLaMarque = (m: MarqueDEtat, cat: Catalogue = catalogueDuProcessus()): PlayerText =>
  m.perte ? t('fx.perteDue', { perte: t(LIBELLE_DE_LA_PERTE[m.perte]), cause: libelleDeLEntite(m.id, cat) }) : nomALaValeur(m.id, m.valeur, cat);

/** Les genres de fait que le journal dit par une phrase : un genre neuf s'y déclare ; les autres sont muets. */
const GENRE_AVEC_LIGNE: Readonly<Record<FaitApplique['genre'], boolean>> = {
  blessures: true, avantage: true, etat: true, corruption: true, argent: true, standing: true, niveauDeCarriere: true, trainDeVie: true, gages: true, pret: true, logement: true, mort: true, mortSuspendue: true, presence: true, teinte: true, reserve: true, peche: true, possession: true, px: true, effet: true, ouvrage: true, depot: true, psychologie: true, privation: true, sequelle: true, maladie: true, mutation: true, monture: true, dureeDeMaladie: true, aideMedicale: true, ivresse: true, localisation: false, prix: true, objet: true, jauge: true, equipage: true, chargement: true, amelioration: true, designation: true, acquis: true, chute: true, martyr: true, activites: true,
};

/** Chaque réserve de Points, par le champ qu'elle écrit : son libellé, celui de la fiche, et l'id de son dessin au registre
 *  des icônes (`null` : sans). LDB 17 ; CRB 116 l.35 */
export const RESERVES = {
  fate: { libelle: 'ecran.destin', icone: 'ressource/destin' },
  fortune: { libelle: 'ecran.fiche.chance', icone: 'interface/etoile' },
  resilience: { libelle: 'ecran.fiche.resilience', icone: 'ressource/resilience' },
  resolve: { libelle: 'ecran.fiche.determination', icone: 'melee/poing' },
  fortuneDeBase: { libelle: 'ecran.fiche.baseDeChance', icone: null },
} as const satisfies { [C in ChampDeReserve]: { libelle: MsgKey; icone: IconId | null } };

/** Le nom du bien d'un fait de possession : son libellé au catalogue, le nom de son profil personnalisé, ou celui de la
 *  Possession du registre. */
export const libelleDeLObjetPossede = (objet: ObjetPossede): string => ('trapping' in objet ? objet.nom : 'custom' in objet ? objet.custom : objet.possession.nom);

/** La phrase qu'un hôte affiche pour `e` ; `null` pour un fait muet par son genre, ou un objet sauvé par son dé. */
export function redigerLEntree(e: EntreeDuJournal, cat: Catalogue = catalogueDuProcessus()): string | null {
  const texte = redigerSansRattache(e, cat);
  return texte !== null && e.rattache ? t('journal.rattache', { texte }) : texte;
}

/** Ce qu'il faut de l'état pour savoir ce que lit son siège local. */
type EtatDuSiege = Parameters<typeof ownsLocal>[0];

/** Le siège local de `s` lit-il l'entrée `e` : réservée au MJ (`auMJ`), il l'est ; au siège d'un porteur (`auSiegeDe`), il le tient. */
export const seLitAuSiege = (e: EntreeDuJournal, s: EtatDuSiege): boolean =>
  !(e.auMJ && !estLeMJ(s)) && !(e.auSiegeDe !== undefined && !ownsLocal(s, e.auSiegeDe));

/** La phrase de l'entrée `e` pour le siège local de `s` : `null` sans texte, ou quand il ne la lit pas (`seLitAuSiege`). */
export const texteAuSiege = (e: EntreeDuJournal, s: EtatDuSiege, cat: Catalogue = catalogueDuProcessus()): string | null => (seLitAuSiege(e, s) ? redigerLEntree(e, cat) : null);

/** Le texte de l'entrée `e` au journal que lit le siège local de `s` (`texteAuSiege`) : `null` aussi quand elle est arrivée
 *  loin du groupe (`ailleurs`). MyEdO/game#7574 */
export const texteAuJournal = (e: EntreeDuJournal, s: EtatDuSiege, cat: Catalogue = catalogueDuProcessus()): string | null => (e.ailleurs ? null : texteAuSiege(e, s, cat));

/** Le détail de l'entrée `e`, une ligne par tirage qu'elle porte (`tirages`) ; `null` pour toute autre. MyEdO/game#7529 */
export const detailDeLEntree = (e: EntreeDuJournal, cat: Catalogue = catalogueDuProcessus()): string | null =>
  (e.sorte === 'tirages' ? e.entrees.flatMap((x) => redigerSansRattache(x, cat) ?? []).join('\n') : null);

/** La phrase d'une entrée sans la marque de son rattachement : celle qu'un hôte range sous l'entrée qu'elle détaille. */
export function redigerSansRattache(e: EntreeDuJournal, cat: Catalogue = catalogueDuProcessus()): string | null {
  const texte = texteDeLEntree(e, cat);
  return texte !== null && e.deFixe ? `${texte} ${t('journal.deFixe')}` : texte;
}

/** Le texte du Round d'un Test étendu, par son test et sa phase : rompu sous `echoue`, atteint à `cumul >= cible` hors des
 *  tests dont un fait dit l'achèvement (`EtenduAcheveParUnFait`), sinon en avance. LDB 12 l.174 ; CRB 076 l.113 */
function texteDeLEtendu(e: Extract<EntreeDuJournal, { sorte: 'etendu' }>): string {
  const params = { porteur: 'porteur' in e ? e.porteur : '', objet: e.objet, deObjet: deElide(e.objet), cumul: e.cumul, cible: e.cible };
  if (e.echoue) return t(`etendu.${e.test}.echoue`, params);
  if (
    e.cumul < e.cible || e.test === ('peur' satisfies EtenduAcheveParUnFait) || e.test === ('ouvrage' satisfies EtenduAcheveParUnFait)
    || e.test === ('degagement' satisfies EtenduAcheveParUnFait)
  ) return t(`etendu.${e.test}.avance`, params);
  return t(`etendu.${e.test}.atteint`, params);
}

function texteDeLEntree(e: EntreeDuJournal, cat: Catalogue = catalogueDuProcessus()): string | null {
  switch (e.sorte) {
    case 'donnee': return sansRenvoiDePage(texteDeDonnee(e, cat));
    case 'fait': return texteDuFait(e.fait, e.nom, e.source, cat);
    case 'jet': return texteDuJet(e, cat);
    case 'opposition': return texteDeLOpposition(e, cat);
    case 'coup': return texteDuCoup(e);
    case 'incantation': return texteDeLIncantation(e);
    case 'focalisation': return texteDeLaFocalisation(e);
    case 'fiasco': return texteDuTirage(e.tirage);
    case 'plaie': return texteDeLaPlaie(e);
    case 'critique': return texteDuCritique(e.critique);
    case 'critiqueDeNavire': return texteDuCritiqueDeNavire(e.critique);
    case 'critiqueDeStructure': return texteDuCritiqueDeStructure(e.critique);
    case 'tour': return texteDuTour(e.fait, cat);
    case 'grappin': return texteDuGrappin(e.fait, cat);
    case 'effondrementDeStructure': return t('structCrit.collapse', { name: e.structure });
    case 'pieceTombee': return t('cf.pieceTombee', { name: e.nom });
    case 'chuteDeLaPasserelle': return t(e.enVol ? 'cf.effondrementDeLaPasserelleEnVol' : e.sansSurface ? 'cf.effondrementDeLaPasserelleSansSurface' : 'cf.effondrementDeLaPasserelle', { name: e.nom });
    case 'sommeilDeRune': return e.sommeil
      ? t(`journal.sommeilDeRune.${e.sommeil.motif}`, { objet: e.objet, raison: humanizeSommeil(e.sommeil) })
      : t('journal.sommeilDeRune.eveil', { objet: e.objet });
    case 'jetCache': return t('journal.jetCache', { nom: e.nom, test: libelleDuTeste(e.test, cat) });
    case 'mefiance': return t('mefiance.marchand', { marchand: e.marchand });
    case 'recolteVide': return t('recolte.rien', { name: e.preneur });
    case 'repasDuTalent': return t(!e.siens.length ? 'journal.repasDuTalent' : e.nourri ? 'journal.repasDuTalent.siens' : 'journal.repasDuTalent.autres', { name: e.porteur, noms: listeEt(e.siens) });
    case 'alliePerdu': return t('journal.alliePerdu', { name: e.nom, allie: e.allie });
    case 'corruptionDeRegion': return t(e.effet ? 'journal.corruptionDeRegion.effet' : 'journal.corruptionDeRegion', { region: e.region, nature: e.nature, effet: e.effet ?? '' });
    case 'secret': return t('journal.secret', { name: e.nom, secret: e.secret });
    case 'ravitaillementEchange': return t(e.n > 0 ? 'eff.ravitaillementImporte' : 'eff.ravitaillementVendu', { lieu: e.lieu, n: Math.abs(e.n) });
    case 'etatDuLieu': return t(`eff.etatDuLieu.${e.etat}`, { lieu: e.lieu, n: e.n ?? 0 });
    case 'enfant': return t(e.sexe ? `journal.enfant.${e.sexe}` : 'journal.enfant.concu', { mere: e.mere, pere: e.pere });
    case 'faveur': return texteDeLaFaveur(e);
    case 'qualiteJugee': return t('lm.evaluationDuVin', { name: e.evaluateur, offre: e.lot, qualite: e.qualite });
    case 'chirurgie': {
      const healer = e.soignant;
      if (e.phase === 'interruption') return t('medic.interrupted', { healer });
      return t(e.reussie ? 'medic.chirurgieReussie' : 'medic.chirurgieRatee', { healer, patient: e.patient });
    }
    case 'etendu': return texteDeLEtendu(e);
    case 'sansObjet': return humanizeSansObjet(e.raison, e.nom, cat);
    case 'differe': {
      const fait = texteDuFait(e.fait, e.nom, e.source, cat);
      if (fait === null) return null;
      if (typeof e.echeance === 'object') {
        return 'rounds' in e.echeance ? t('journal.differe.rounds', { n: e.echeance.rounds, fait })
          : t('journal.differe.jours', { n: e.echeance.jours, fait });
      }
      return t(`journal.differe.${e.echeance}`, { fait });
    }
    case 'refus': return humanizeRefus(e.raison, cat);
    case 'consequencePerdue': return t(({ cible: 'cascade.cibleDisparue', navire: 'cascade.coqueDisparue', repos: 'cascade.soinRompu' } as const)[e.absent], { label: libelleDeLaSource(e.source, cat) });
    case 'nouvelles': return e.faits.length ? t('journal.nouvelles', { name: e.acteur.nom, nouvelles: e.faits.map((f) => t('nouvelle.dite', { nouvelle: raconter(f) })).join(' ') }) : t('journal.nouvelles.aucune', { name: e.acteur.nom });
    case 'narration': return e.nombre === undefined ? (e.acteur ? t('journal.narrationDe', { name: e.acteur.nom, texte: e.texte }) : e.texte) : t('op.nombreNarratif', { text: e.texte, n: e.nombre });
    case 'zone':
      if (e.issue === 'dissipee') return t('journal.zone.dissipee', { zone: libelleDeLaSource(e.zone, cat) });
      if (e.issue === 'tombee') return t('journal.zone.tombee', { zone: libelleDeLaSource(e.zone, cat) });
      if (e.issue === 'deplacee') return e.deplacement
        ? t('journal.zone.deplacee', { zone: libelleDeLaSource(e.zone, cat), cap: libelleDeValeur(dir8Schema, e.deplacement.cap), metres: e.deplacement.metres })
        : t('journal.zone.surPlace', { zone: libelleDeLaSource(e.zone, cat) });
      return t(e.duree ? 'journal.zone.posee' : 'journal.zone.posee.sansFin', { zone: libelleDeLaSource(e.zone, cat), duree: e.duree ? texteDeDuree(e.duree) : '', vue: e.bloqueLaVue ? t('journal.zone.bloqueLaVue') : '' });
    case 'revelation': return texteDeLaRevelation(e.revele, cat);
    case 'geste': return texteDuGeste(e.acteur, e.geste, cat);
    case 'etapeDuSort': return texteDeLEtapeDuSort(e.etape, cat);
    case 'jalon': return texteDuJalon(e.jalon, cat);
    case 'compte': return texteDuCompte(e.compte, cat);
    case 'piste': return texteDeLaPiste(e.piste);
    case 'usageDeSeance': return t('journal.usageDeSeance', { name: e.nom, source: libelleDeLaCible(e.source) });
    case 'dePose': {
      const de = e.chacunSous === undefined ? t('journal.dePose.total', { de: nomDesDes(e.des), n: e.roll }) : t('journal.dePose.lot', { de: nomDesDes(e.des), n: e.roll, seuil: e.chacunSous });
      return e.nom != null ? t('journal.dePose', { name: e.nom, de }) : de;
    }
    case 'tirages': return t(e.qui === null ? 'journal.tirages.sansNom' : 'journal.tirages', { ...(e.qui !== null ? { qui: e.qui } : {}), n: e.entrees.length });
    case 'lotDeDes': return t('journal.lotDeDes', { libelle: e.libelle, des: e.des.map((d) => t(d.roll === d.total ? 'journal.lotDeDes.de' : 'journal.lotDeDes.deModifie', { de: d.libelle, n: d.roll, total: d.total })).join(' ; ') });
    case 'testDEquipage': return t('journal.testDEquipage', { libelle: e.libelle, dr: avecSigne(e.dr), issue: t(e.reussi ? 'journal.testDEquipage.reussi' : 'journal.testDEquipage.rate') });
    case 'de': return t(e.nom ? 'casc.dieTrace' : 'casc.dieTraceAnon', {
      ...(e.nom != null ? { who: e.nom } : {}),
      label: e.libelle ?? t('casc.dieTraceLabel'),
      roll: e.roll,
      total: lectureDuTotal(e, e.total, cat),
    });
  }
}

type TirageLu = NonNullable<Extract<LigneDeJet, { genre: 'table' }>['jet']>;

/** L'issue d'un tour de pot, en une phrase ; `undefined` sans conséquence nommable : l'appelant garde le libellé de sa plage. */
function texteDeLIssueDuPot(issue: NonNullable<TirageLu['issueDuPot']>): string | undefined {
  if (issue.wins) return t('seqPot.issueRafle');
  if (issue.out) return t('seqPot.issueSort');
  if (issue.takes) return t('seqPot.issueReprend');
  if (issue.choose) return t('seqPot.issueRemise');
  if (issue.target != null) return t('seqPot.issueCible', { cible: issue.target });
  return undefined;
}

/** Ce que dit un tirage sur table : l'issue du tour de pot qu'il a produite, sinon la plage atteinte. */
export const verdictDuTirage = (jet: TirageLu): string => (jet.issueDuPot && texteDeLIssueDuPot(jet.issueDuPot)) ?? proseDe(jet.ligne);

/** La phrase du geste `g` que joue `acteur`, le groupe quand il est `null`. */
function texteDuGeste(acteur: Designe | null, g: GesteJoue, cat: Catalogue = catalogueDuProcessus()): string {
  const name = acteur?.nom ?? t('journal.geste.leGroupe');
  switch (g.verbe) {
    case 'joue': return g.cible
      ? t('journal.geste.joue.cible', { name, entite: libelleDeLEntite(g.entite, cat), cible: g.cible.nom })
      : t('journal.geste.joue', { name, entite: libelleDeLEntite(g.entite, cat) });
    case 'utiliser': return t('journal.geste.utiliser', { name, objet: g.objet.nom });
    case 'administrer': return g.traitement
      ? t('journal.geste.administrer.traitement', { name, objet: g.objet.nom, a: g.a.nom, n: g.traitement.n, sur: g.traitement.sur })
      : t('journal.geste.administrer', { name, objet: g.objet.nom, a: g.a.nom });
    case 'degainer': return g.armes.length
      ? t('journal.geste.degainer', { name, armes: listeEt(g.armes.map((a) => a.nom)) })
      : t('journal.geste.degainer.mainsNues', { name });
    case 'servirLaPiece': case 'quitterLaPiece': return t(`journal.geste.${g.verbe}`, { name, piece: g.piece.nom });
    case 'courir':
      if (g.cases === 0) return t('journal.geste.courir.trebuche', { name });
      return t(g.court ? 'journal.geste.courir.court' : 'journal.geste.courir', { name, distance: distanceEnMots(g.cases, g.echelle) });
    case 'seDesengager':
      if (g.voie === 'esquive') return t(g.reussi ? 'journal.geste.seDesengager.esquive.reussi' : 'journal.geste.seDesengager.esquive.rate', { name, cible: g.cible.nom });
      if (g.voie === 'fuite') return t('journal.geste.seDesengager.fuite', { name, cible: g.cible.nom });
      return t(`journal.geste.seDesengager.${g.voie}`, { name });
    case 'subirLeMouvement': return t('journal.geste.subirLeMouvement', { name, source: g.source });
    case 'repousserAuBouclier': case 'entrainer': case 'surgir': case 'briserLEmpoignade': case 'empoigner': case 'lacherPrise': case 'charger': case 'poursuivre': case 'insulter': case 'toiser': return t(`journal.geste.${g.verbe}`, { name, cible: g.cible.nom });
    case 'percuter': return t(g.deFront ? 'journal.geste.percuter.deFront' : 'journal.geste.percuter', { name, cible: g.cible.nom });
    case 'placerUnCritique': return g.piege
      ? t('journal.geste.placerUnCritique.piege', { name, cible: g.cible.nom, parade: g.piege.parade.nom, lame: g.piege.lame.nom })
      : t(`journal.geste.placerUnCritique.${g.circonstance}`, { name, cible: g.cible.nom });
    case 'auContact': return t(`journal.geste.auContact.${g.choix ?? 'aucun'}`, { name, cible: g.cible.nom });
    case 'agirEnDernier': return t('journal.geste.agirEnDernier', { name });
    case 'agirApres': return t('journal.geste.agirApres', { name, apres: g.apres });
    case 'agirEnPremier': return t(g.rapide ? 'journal.geste.agirEnPremier.rapide' : 'journal.geste.agirEnPremier', { name });
    case 'franchir': return t(`journal.geste.franchir.${g.passage}`, { name });
    case 'grimper': return t(g.reste ? 'journal.geste.grimper' : 'journal.geste.grimper.fin', { name, metres: g.metres, reste: g.reste });
    case 'voler': return t(`journal.geste.voler.${g.suite}`, { name });
    case 'tomberDuCiel': return t('journal.geste.tomberDuCiel', { name, metres: g.metres });
    case 'virerDeBord': return t('journal.geste.virerDeBord', { name, cap: g.cap });
    case 'avancer':
    case 'reculer':
    case 'secarter': return t(`journal.geste.${g.verbe}`, { name, distance: distanceEnMots(g.cases, g.echelle), cap: g.cap });
    case 'accepterLOffre': return g.lieu
      ? t('journal.geste.accepterLOffre.lieu', { name, offre: g.offre, lieu: g.lieu })
      : t('journal.geste.accepterLOffre', { name, offre: g.offre });
    case 'sAsseoir': case 'seLever': case 'fouiller': case 'neRepererAucunPiege': case 'monterLaTente': case 'faireSaToilette': case 'seMenager': case 'continuerAPied': case 'reprendreLaSelle': case 'repasserAuPas': case 'refuserLeTribut': case 'abandonnerLaManche': case 'effacerUneChouette': case 'refuserLeMarche': case 'renierLeMarche':
      return t(`journal.geste.${g.verbe}`, { name });
    case 'prendreLeNavire': case 'laisserLeNavire': case 'perdreLeNavire': return t(`journal.geste.${g.verbe}`, { name, navire: g.navire.nom });
    case 'armerLePoste': return t('journal.geste.armerLePoste', { name, piece: g.piece, navire: g.navire.nom });
    case 'laisserLeVehicule': case 'reprendreLeVehicule': return t(`journal.geste.${g.verbe}`, { name, vehicule: g.vehicule.nom });
    case 'fouillerLeLieu': return g.trouves.length
      ? t('journal.geste.fouillerLeLieu', { name, lieu: enPhrase(g.lieu.nom), objets: listeEt(g.trouves.map((o) => o.nom)) })
      : t('journal.geste.fouillerLeLieu.rien', { name, lieu: enPhrase(g.lieu.nom) });
    case 'repererLePiege': case 'declencherLePiege': case 'desarmerLePiege': return t(`journal.geste.${g.verbe}`, { name, piege: enPhrase(g.piege) });
    case 'puiser': return t('journal.geste.puiser', { name, objet: g.objet.nom });
    case 'emmener': case 'delivrer': case 'attacher': return t(`journal.geste.${g.verbe}`, { name, qui: g.qui.nom });
    case 'troquer': return t('journal.geste.troquer', { name, objet: g.objet.nom, contre: listeEt(g.contre.map((o) => o.nom)) });
    case 'ranger': return g.dans
      ? t('journal.geste.ranger.dans', { name, objet: g.objet.nom, dans: g.dans.nom })
      : t('journal.geste.ranger', { name, objet: g.objet.nom });
    case 'liberer': return t('journal.geste.liberer', { name, objet: g.objet.nom });
    case 'verser': return t('journal.geste.verser', { name, objet: g.objet.nom, dans: g.dans.nom });
    case 'inscrire': return t('journal.geste.inscrire', { name, sort: refLabel('spells', g.sort), objet: g.objet.nom });
    case 'sortir': return t('journal.geste.sortir', { name, objet: g.objet.nom });
    case 'transmettre': return t('journal.geste.transmettre', { name, objet: g.objet.nom, a: g.a.nom });
    case 'repartir': {
      const objets = g.objets > 1 ? t('journal.geste.repartir.objets', { objets: enCapitale(compteEnLettres(g.objets)), compte: g.objets }) : t('journal.geste.repartir.unObjet');
      const [premier, ...autres] = g.restent;
      return autres.length ? t('journal.geste.repartir.restent', { objets, qui: listeEt(g.restent.map((r) => t('journal.geste.repartir.de', r))) })
        : premier ? t('journal.geste.repartir.reste', { objets, ...premier }) : t('journal.geste.repartir', { objets });
    }
    case 'presenterLeBillet': return t('journal.geste.presenterLeBillet', { name, mode: travelModeLabels(cat)[g.mode].toLowerCase() });
    case 'demanderLaPause': return t(g.levee ? 'journal.geste.demanderLaPause.levee' : 'journal.geste.demanderLaPause.baissee');
    case 'accorderLaRelache': return t(g.accordee ? 'journal.geste.accorderLaRelache.accordee' : 'journal.geste.accorderLaRelache.refusee', { name });
    case 'renoncer': return t('journal.geste.renoncer', { name, dr: g.dr });
    case 'entonner': return t('journal.geste.entonner', { name, chanson: libelleDeLaCible(g.chanson) });
    case 'deblayer': return t('journal.geste.deblayer', { name, obstacle: libelleDeLaCible(g.obstacle) });
    case 'formerLEquipage': return t('journal.geste.formerLEquipage', { name, competence: g.competence, n: g.n });
    case 'reparerLeCritique': return t('journal.geste.reparerLeCritique', { critique: g.critique, pieces: g.pieces, bois: g.bois });
    case 'remettreEnEtat': return g.materiel
      ? t('journal.geste.remettreEnEtat', { name, critique: g.critique, objet: refLabel('trappings', g.materiel.objet), n: g.materiel.restants })
      : t('journal.geste.rafistoler', { name, critique: g.critique });
    case 'poursuite': return t(`journal.geste.poursuite.${g.choix}.${g.camp}`, { name, retardataire: g.retardataire.nom });
    case 'gener': return t('journal.geste.gener', { name, cible: g.cible.nom, dr: avecSigne(g.dr) });
    case 'laisserLesSiens': return t('journal.geste.laisserLesSiens', { name });
    case 'continuerSansLesSiens': return t('journal.geste.continuerSansLesSiens', { name });
    case 'annoncerLeNombre': return t('journal.geste.annoncerLeNombre', { name, nombre: g.nombre });
    case 'viserLaRangee': return t('journal.geste.viserLaRangee', { name, rangee: g.rangee });
    case 'menerLeCamp': return t('journal.geste.menerLeCamp', { name, camp: g.camp.nom });
    case 'pousser': return 'annule' in g
      ? t('journal.geste.pousser.annule', { name, engin: g.engin.nom })
      : t('journal.geste.pousser', { name, engin: g.engin.nom, distance: distanceEnMots(g.cases, g.echelle) });
    // MDG 72 l.5, l.34, MDG 73 l.73
    case 'lacherLaBordee': {
      const params = { name, cible: g.cible.nom, bord: t(`bord.${g.bord}`), pieces: g.pieces };
      return g.chef ? t('journal.geste.lacherLaBordee.chef', { ...params, chef: g.chef.nom }) : t('journal.geste.lacherLaBordee', params);
    }
    default: { const jamais: never = g; return jamais; }
  }
}

/** La clé de chaque issue d'un indice. */
const CLE_DE_L_INDICE = {
  revele: 'eff.indiceRevele', precise: 'eff.indicePrecise', reactive: 'eff.indiceReactive', ecarte: 'eff.indiceEcarte',
} as const satisfies Record<Extract<Piste, { genre: 'indice' }>['issue'], MsgKey>;

/** La phrase d'un objectif secret qui se révèle, au nom de son porteur. */
const objectifRevele = ({ objectif: { nom: text }, porteur }: { objectif: Designe; porteur?: Designe }): string =>
  (porteur ? t('eff.objectifReveleDuPorteur', { de: elision('de', porteur.nom), porteur: porteur.nom, text }) : t('eff.objectifRevele', { text }));

/** La phrase de la piste `p`. */
export function texteDeLaPiste(p: Piste): string {
  switch (p.genre) {
    case 'indice': return t(CLE_DE_L_INDICE[p.issue], { titre: p.indice.nom });
    case 'objectif': {
      const text = p.objectif.nom;
      if (p.issue === 'revele') return objectifRevele(p);
      if (p.issue !== 'pose') return t(p.issue === 'accompli' ? 'eff.objectifAccompli' : 'eff.objectifEchoue', { text });
      return p.porteur ? t('eff.objectifPoseAuPorteur', { porteur: p.porteur.nom, text }) : t('eff.objectifPose', { text });
    }
    case 'succession': return t(p.sortie === 'retraite' ? 'retraite.depart' : 'retraite.legs', { nom: p.heros.nom, px: p.px });
    case 'rumeur': return t(p.milieu ? `lm.rumeurDuMilieu.${p.milieu}` : 'lm.rumeur', { biens: p.biens.map((b) => libelleDeLaCible(b)).join(', '), lieu: p.lieu.nom });
    case 'oui-dire': return t(p.neeA ? 'rumeur.piste' : 'rumeur.piste.enChemin', { ...(p.neeA ? { lieu: p.neeA.nom } : {}), sujet: texteDuSujetDeRumeur(p.sujet) });
    case 'rumeur-dementie': return t('rumeur.dementie', { site: p.site.nom });
    default: { const jamais: never = p; return jamais; }
  }
}

/** La phrase du mouvement de compteur `c`. */
export function texteDuCompte(c: CompteDeFlux, cat: Catalogue = catalogueDuProcessus()): string {
  switch (c.flux) {
    case 'voyage': return c.quoi === 'travaux'
      ? t('journal.compte.voyage.travaux', { duree: texteDeDuree({ minutes: c.minutes }) })
      : t('journal.compte.voyage.rythmeForce', { m: c.m });
    case 'interlude': return t('journal.compte.interlude.apprentissageRate', { name: c.par.nom, label: refLabel('talents', c.talent), bonus: c.bonus });
    case 'marche':
      switch (c.quoi) {
        case 'disponibilite': return t('journal.compte.marche.disponibilite', { name: c.par.nom, pct: c.pct });
        case 'penurie': case 'saturation': return t(`journal.compte.marche.${c.quoi}`, { port: c.port.nom });
        case 'offre': return t('journal.compte.marche.offre', { cargo: libelleDeLaCible(c.cargaison), enc: c.enc, pct: c.remisePct });
        case 'demande': return t('journal.compte.marche.demande', { cargo: libelleDeLaCible(c.cargaison), port: c.port.nom, delta: avecSigne(c.delta), n: c.jours });
        default: { const jamais: never = c; return jamais; }
      }
    case 'combat':
      switch (c.quoi) {
        case 'domination': return t(`journal.compte.combat.domination.${motDuCamp(c.camp)}.${c.pris ? 'pris' : 'gagne'}`, {
          camp: nomDuCamp(c.camp), faible: t(`journal.compte.combat.domination.reserve.${motDuCamp(c.faible)}`, { camp: nomDuCamp(c.faible) }), reserve: c.reserve, reste: c.reste,
        });
        case 'reserveDAbordage': return t('journal.compte.combat.reserveDAbordage', { navire: c.navire.nom, restant: c.restant });
        default: { const jamais: never = c; return jamais; }
      }
    case 'enfoncement': return c.reste > 0
      ? t('journal.compte.enfoncement.tient', { porte: c.porte, n: c.degats, reste: c.reste })
      : t('journal.compte.enfoncement.cede', { porte: c.porte, n: c.degats });
    case 'poursuite': {
      if (c.quoi === 'facteurs') return t(c.facteurs.length ? 'journal.compte.poursuite.facteurs' : 'journal.compte.poursuite.facteurs.aucun', {
        facteurs: c.facteurs.map((f) => t(`pursuit.facteur.${f}`)).join(', '), requis: c.requis, coureurs: c.coureurs,
      });
      if (c.quoi === 'obstacles') return t('journal.compte.poursuite.obstacles', { franchis: c.franchis, requis: c.requis, coureurs: c.coureurs });
      if (c.quoi === 'distances') return t('journal.compte.poursuite.distances', { n: c.round, evasion: c.evasion, distances: c.distances.map((d) => t('journal.compte.poursuite.distance', { nom: d.qui.nom, distance: d.distance })).join(', ') });
      if (c.quoi === 'casse') return t('journal.compte.poursuite.casse', { n: c.unites });
      const ecart = avecSigne(c.ecart);
      if ('enMer' in c) return t(c.ecart >= 0 ? 'journal.compte.poursuite.mer.gain' : 'journal.compte.poursuite.mer.perte', { ecart });
      const params = { ecart, distance: c.distance, evasion: c.evasion };
      if (c.quoi === 'recalcul') return t('journal.compte.poursuite.recalcul', { ...params, sans: c.sans.nom });
      return t(c.ecart >= 0 ? 'journal.compte.poursuite.manche.gain' : 'journal.compte.poursuite.manche.perte', { ...params, manche: c.manche });
    }
    case 'batailleDeMasse':
      switch (c.quoi) {
        case 'resolution': {
          const [noun, ref] = 'scene' in c ? [t('mbf.nounScene'), c.scene] : [t('mbf.nounActivity'), c.activite];
          const label = libelleDeLaCible(ref);
          const resolue = 'reussie' in c
            ? t(c.reussie ? 'journal.compte.batailleDeMasse.resolution.reussie' : 'journal.compte.batailleDeMasse.resolution.echouee', { noun, label })
            : t('journal.compte.batailleDeMasse.resolution', { noun, label, effets: c.effets.map(texteDeLEffetDeBataille).join(' ; ') });
          const enchainements = c.enchaine.map((s) => t('journal.compte.batailleDeMasse.enchainement', { scene: libelleDeLaCible(s) }));
          return [resolue, ...enchainements].join(' ');
        }
        case 'choc': return t('journal.compte.batailleDeMasse.choc', { round: c.round, allie: c.pertes.allie, ennemi: c.pertes.ennemi });
        case 'tenue': {
          const scene = libelleDeLaCible(c.scene);
          const relance = 'bonus' in c ? t('journal.compte.batailleDeMasse.tenue.relance', { bonus: c.bonus }) : '';
          return c.effets.length
            ? t('journal.compte.batailleDeMasse.tenue', { scene, effets: c.effets.map(texteDeLEffetDeBataille).join(' ; '), relance })
            : t('journal.compte.batailleDeMasse.tenue.sansEffet', { scene, relance });
        }
        case 'rupture': return t('journal.compte.batailleDeMasse.rupture', {
          scene: libelleDeLaCible(c.scene), pointDeRupture: c.pointDeRupture, seuil: c.seuil,
        });
        default: { const jamais: never = c; return jamais; }
      }
    case 'jeuDeTaverne':
      switch (c.quoi) {
        case 'touche': return t('journal.compte.jeuDeTaverne.touche', { who: c.lanceur.nom, rangee: c.rangee, points: c.points, dr: c.dr });
        case 'tour': {
          const params = { jeu: libelleDeLaCible(c.jeu), tour: c.tour, mien: c.dr.joueur, sien: c.dr.adversaire };
          if (!('but' in c)) return t('journal.compte.jeuDeTaverne.tour', params);
          return c.but === 'joueur'
            ? t('journal.compte.jeuDeTaverne.tour.butDuGroupe', params)
            : t('journal.compte.jeuDeTaverne.tour.butAdverse', { ...params, adversaire: c.adversaire.nom });
        }
        case 'lancer': return 'depasse' in c
          ? t('journal.compte.jeuDeTaverne.lancer.depasse', { who: c.lanceur.nom, depasse: c.depasse })
          : t('journal.compte.jeuDeTaverne.lancer', { who: c.lanceur.nom, gain: c.gain });
        case 'ecartage': return t('journal.compte.jeuDeTaverne.ecartage', { who: c.lanceur.nom, depense: c.depense, lancer: c.lancer, reste: c.lancer - c.depense });
        case 'prises': {
          const { joueur, adversaire } = c.prises;
          const critiques = [joueur, adversaire].filter((c2) => c2.critique).map((c2) => c2.cote.nom);
          return t('journal.compte.jeuDeTaverne.prises', {
            mien: joueur.cote.nom, prisesMien: joueur.prises, sien: adversaire.cote.nom, prisesSien: adversaire.prises,
            unite: uniteDeScore(garanti(entreeDe('tavernGames', c.jeu.id, cat), c.jeu.id, 'jeu de taverne'), joueur.prises),
            critique: critiques.length ? t('journal.compte.jeuDeTaverne.prises.critique', { camps: listeEt(critiques) }) : '',
          });
        }
        case 'gorgee': case 'sansMise': return t(`journal.compte.jeuDeTaverne.${c.quoi}`, { who: c.joueur.nom });
        case 'chouette': return t('journal.compte.jeuDeTaverne.chouette', { who: c.joueur.nom, dr: c.dr });
        case 'sanction': {
          const sanction = sanctionDuJeu(c.jeu, cat);
          const points = sanction.points ?? 0;
          return t('journal.compte.sanction', { who: c.lanceur.nom, sanction: sanction.label ?? libelleDeLaCible(c.jeu), points });
        }
        case 'balayage': {
          const prix = sanctionDuJeu(c.jeu, cat).sobrietyPoints ?? 0;
          return t('journal.compte.balayage', { mien: c.sobres.joueur, sien: c.sobres.adversaire, perteMien: c.sobres.joueur * prix, perteSien: c.sobres.adversaire * prix });
        }
        case 'mise': return t('journal.compte.jeuDeTaverne.mise', { manche: c.manche, mise: argent(c.mise), pot: argent(c.pot) });
        case 'totalDuPot': return 'issue' in c
          ? t('journal.compte.jeuDeTaverne.totalDuPot', { who: c.joueur.nom, total: c.total, issue: texteDeLIssueDuPot(c.issue) ?? c.plage })
          : t('journal.compte.jeuDeTaverne.totalDuPot.seul', { who: c.joueur.nom, total: c.total });
        case 'pot': return t(`journal.compte.jeuDeTaverne.pot.${c.mouvement}`, { who: c.joueur.nom, montant: argent(c.montant) });
        case 'rendu': return t('journal.compte.jeuDeTaverne.rendu', { montant: argent(c.montant) });
        default: { const jamais: never = c; return jamais; }
      }
    default: { const jamais: never = c; return jamais; }
  }
}

/** La phrase d'une Faveur, par son issue ; une rupture payée d'un Échelon dit le Statut où elle ramène. LDB 23 l.137-149 ;
 *  CRB 048 l.206 */
function texteDeLaFaveur(e: Extract<EntreeDuJournal, { sorte: 'faveur' }>): string {
  const params = { name: e.nom, level: e.niveau, owedTo: e.owedTo };
  if (e.issue === 'avancee') return t('favor.avancee', { ...params, progress: e.progress, required: e.required });
  if (e.issue === 'rompue' && e.statut) return t('favor.rompue.statut', { ...params, status: libelleDuStatut(e.statut) });
  return t(`favor.${e.issue}`, params);
}

/** La phrase d'un fait des lignes de grappin. MSRC 43 l.68-70 ; EDO 80 l.17 */
function texteDuGrappin(f: FaitDuGrappin, cat: Catalogue = catalogueDuProcessus()): string {
  switch (f.genre) {
    case 'tient': return t('grappins.tientSaLigne', { name: f.nom });
    case 'rompue': return t('grappins.rompue', { name: f.nom });
    case 'halage': return t('grappins.halage', { ship: f.coque, n: f.rangees });
    case 'retenue': return t('grappins.halageRetenu', { ship: f.coque, raison: humanizeRefus({ motif: 'pose', pose: f.refus, navire: f.coque }, cat) });
    case 'reunies': return t('grappins.reunies', { ship: f.coque });
    case 'echappee': return t('grappins.echappee');
  }
}

/** Ce qu'il advient des prisonniers du fait `f`, sans le lieu où ils sont gardés. */
export function sortDesPrisonniers(f: Extract<FaitDuTour, { genre: 'prisonniers' }>): string {
  const qui = f.nom ?? t('tour.journal.prisonniers.hommes', { n: f.hommes });
  return f.montant !== undefined && (f.sort === 'rancon' || f.sort === 'rachetes' || f.sort === 'vendus')
    ? t(`tour.journal.prisonniers.${f.sort}`, { qui, montant: formatMoney(fromBrass(f.montant)) })
    : t(`tour.journal.prisonniers.${f.sort}`, { qui, voie: f.voie === undefined ? '' : refLabel('activities', { id: f.voie }) });
}

/** Ce que dit une rumeur qui voyage. MyEdO/game#7128 */
export const texteDuSujetDeRumeur = (sujet: SujetDeRumeur): string => ('site' in sujet
  ? t('rumeur.site', { site: sujet.site.nom })
  : 'garnison' in sujet ? t(sujet.hommes ? 'rumeur.garnison' : 'rumeur.garnison.vide', { lieu: sujet.garnison.nom, n: sujet.hommes })
  : t('rumeur.detenteur', { objet: sujet.objet.nom, compagnie: sujet.detenteur.nom, lieu: sujet.lieu.nom }));
/** Un chef et où il commande : « {chef}, qui commande le Guet de {lieu} ». MyEdO/game#7711 */
const chefDit = (f: Extract<FaitDuTour, { genre: 'loyaute-d-un-chef' | 'defection' }>): string =>
  ('compagnie' in f ? dire('tour.journal.chef.deCompagnie', { chef: f.chef, compagnie: f.compagnie.nom }) : dire('tour.journal.chef.aLieu', { chef: f.chef, lieu: f.lieu.nom, poste: t(`tour.poste.${f.poste}`) }));

/** Un mouvement de garnison, chiffré si le groupe en a vu les hommes. MyEdO/game#7710 */
const phraseDesHommes = (cle: 'tour.journal.equipeRentree' | 'tour.journal.garnisonRepliee' | 'tour.journal.garnisonRejointe' | 'tour.journal.garnisonDispersee' | 'tour.journal.releve' | 'tour.journal.soldeDuLieu.partie', qui: Record<string, string>, n: number | undefined): string =>
  (n === undefined ? dire(`${cle}.sansCompte`, qui) : dire(cle, { ...qui, n }));

/** Les paliers d'une entente que le journal dit d'un verbe ; un autre se nomme. MyEdO/game#7875 */
const PALIERS_DITS = ['alliee', 'neutre', 'rival', 'hostile', 'guerre'] as const;

/** La phrase d'un fait du tour de campagne. MyEdO/game#5753 */
function texteDuTour(f: FaitDuTour, cat: Catalogue = catalogueDuProcessus()): string {
  const noms = (camp: readonly { nom: string }[]) => listeEt(camp.map((c) => enPhrase(c.nom)));
  /** Ce qui accorde le verbe d'un camp : son compte, ou le nom de sa seule bande. */
  const nb = (camp: readonly { nom: string }[]) => (camp.length === 1 ? camp[0].nom : camp.length);
  switch (f.genre) {
    case 'ordre':
      if (f.travail) return dire('tour.journal.travaille', { numero: f.numero, compagnie: f.compagnie.nom });
      if (f.assaut) return dire('tour.journal.assaille', { numero: f.numero, compagnie: f.compagnie.nom });
      if (f.approche) return dire(`tour.journal.ordre.${f.approche.verbe}`, { numero: f.numero, compagnie: f.compagnie.nom, lieu: f.approche.lieu.nom });
      if (f.but && f.cible) return dire(`tour.journal.but.${f.but}`, { numero: f.numero, compagnie: f.compagnie.nom, cible: f.cible.nom });
      if (f.guet) return 'nom' in f.guet ? dire('tour.journal.guetteUnLieu', { numero: f.numero, compagnie: f.compagnie.nom, lieu: deElide(f.guet.nom) })
        : dire('tour.journal.guette', { numero: f.numero, compagnie: f.compagnie.nom, de: deElide(f.guet[0].nom), a: f.guet[1].nom });
      if (f.camp && f.vers) return dire('tour.journal.campe', { numero: f.numero, compagnie: f.compagnie.nom, lieu: contracter('à', f.vers.nom) });
      return f.vers ? dire('tour.journal.marche', { numero: f.numero, compagnie: f.compagnie.nom, lieu: f.vers.nom }) : dire('tour.journal.tient', { numero: f.numero, compagnie: f.compagnie.nom });
    case 'depart': {
      const date = jourImperial(toDate(f.arrivee, cat));
      return dire('tour.journal.depart', { compagnie: f.compagnie.nom, mode: f.mode.nom.toLowerCase(), le: elision('le', date), date });
    }
    case 'approche': return f.issue === 'compte' ? dire(f.hommes ? 'tour.journal.approche.compte' : 'tour.journal.approche.compte.vide', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, n: f.hommes })
      : dire(`tour.journal.approche.${f.issue}`, { compagnie: f.compagnie.nom, lieu: f.lieu.nom });
    case 'arrivee': return dire('tour.journal.arrivee', { compagnie: f.compagnie.nom, lieu: f.lieu.nom });
    case 'rencontre': {
      const camps = { camp: noms(f.camps[0]), nb: nb(f.camps[0]), adverse: listeEt(f.camps.slice(1).map(noms)) };
      if (f.rixe && 'lieu' in f) return dire('tour.journal.rixe', { lieu: f.lieu.nom, ...camps });
      const date = jourImperial(toDate(f.minute, cat));
      const quand = { le: elision('le', date), date };
      return 'lieu' in f ? dire('tour.journal.rencontre', { lieu: f.lieu.nom, ...quand, ...camps })
        : dire('tour.journal.rencontreEnRoute', { de: deElide(f.route[0].nom), a: f.route[1].nom, ...quand, ...camps });
    }
    case 'issue': {
      const camp = f.vainqueurs && { camp: noms(f.vainqueurs), nb: nb(f.vainqueurs) };
      const enLice = [...f.vainqueurs ?? [], ...f.attendent ?? []];
      const encore = f.vaincus && { camp: noms(enLice), nb: nb(enLice), vaincus: noms(f.vaincus), defaits: nb(f.vaincus) };
      const issue = (): string => {
        if (encore) return 'lieu' in f ? dire('tour.journal.enLice', { lieu: f.lieu.nom, ...encore }) : dire('tour.journal.enLiceEnRoute', { de: deElide(f.route[0].nom), a: f.route[1].nom, ...encore });
        if ('lieu' in f) return camp ? dire('tour.journal.victoire', { lieu: f.lieu.nom, ...camp }) : dire('tour.journal.impasse', { lieu: f.lieu.nom });
        const route = { de: deElide(f.route[0].nom), a: f.route[1].nom };
        return camp ? dire('tour.journal.victoireEnRoute', { ...route, ...camp }) : dire('tour.journal.impasseEnRoute', route);
      };
      return f.cause ? dire('tour.journal.issueParLaRegle', { issue: issue(), regle: libelleDeLaSource(f.cause, cat) }) : issue();
    }
    case 'prise': return f.ancien ? dire('tour.journal.prise.reprise', { lieu: f.lieu.nom, ancien: f.ancien.nom, tenant: f.tenant.nom }) : dire('tour.journal.prise', { lieu: f.lieu.nom, tenant: f.tenant.nom });
    case 'mort': return f.cause ? dire('tour.journal.mort.cause', { heros: f.heros.nom, compagnie: f.compagnie.nom, cause: t(`tour.mort.${f.cause}`) }) : dire('tour.journal.mort', { heros: f.heros.nom, compagnie: f.compagnie.nom });
    case 'dissolution':
      return 'lieu' in f ? dire('tour.journal.dissolution', { compagnie: f.compagnie.nom, lieu: f.lieu.nom })
        : dire('tour.journal.dissolutionEnRoute', { compagnie: f.compagnie.nom, de: deElide(f.route[0].nom), a: f.route[1].nom });
    case 'levee':
      return f.grief ? dire('tour.journal.leveePourUnGrief', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, objet: f.grief.objet.nom })
        : f.pretention ? dire('tour.journal.leveePourUnLieu', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, place: f.pretention.lieu.nom })
        : dire('tour.journal.levee', { compagnie: f.compagnie.nom, lieu: f.lieu.nom });
    case 'cloture': return dire('tour.journal.cloture', { numero: f.numero });
    case 'objectif-rempli': {
      const objectif = f.objectif.nom, montant = formatMoney(fromBrass(f.paye));
      if (!f.porteur) return !f.enEntier ? t('tour.journal.objectifAtteintEnPartie', { objectif, montant }) : f.paye > 0 ? t('tour.journal.objectifAtteintPaye', { objectif, montant }) : t('eff.objectifAccompli', { text: objectif });
      const sujet = { porteur: f.porteur.nom, objectif, montant };
      if (!f.enEntier) return dire('tour.journal.objectifRempliEnPartie', sujet);
      return f.paye > 0 ? dire('tour.journal.objectifRempliPaye', sujet) : dire('tour.journal.objectifRempli', sujet);
    }
    case 'objectif-echoue': return f.porteur ? dire('tour.journal.objectifEchoue', { porteur: f.porteur.nom, objectif: f.objectif.nom }) : t('eff.objectifEchoue', { text: f.objectif.nom });
    case 'objectif-revele': return objectifRevele(f);
    case 'hommes-equipes': return dire(f.hommes === 1 ? 'tour.journal.hommeEquipe' : 'tour.journal.hommesEquipes', { compagnie: f.compagnie.nom, n: f.hommes, cout: formatMoney(fromBrass(f.depense)) });
    case 'eclaireur': {
      const sujet = { heros: f.heros.nom, lieu: f.lieu.nom };
      return !f.vues ? dire('tour.journal.eclaireur.bredouille', sujet) : !f.vues.length ? dire('tour.journal.eclaireur.personne', sujet)
        : dire('tour.journal.eclaireur.vues', { ...sujet, bandes: listeEt(f.vues.map(({ bande, effectif }) => `${enPhrase(bande.nom)}, ${effectif}`)) });
    }
    case 'plans-suivis': return dire(f.hommes === 1 ? 'tour.journal.planSuivi' : 'tour.journal.plansSuivis', { compagnie: f.compagnie.nom, n: f.hommes });
    case 'repli': return dire('tour.journal.repli', { compagnie: f.compagnie.nom, repaire: f.repaire.nom, camp: f.camp.nom });
    case 'piste': return dire(`tour.journal.piste.${f.issue}`, { compagnie: f.compagnie.nom, suivie: f.suivie.nom });
    case 'expedition-partie': return dire('tour.journal.expeditionPartie', { compagnie: f.compagnie.nom, site: f.site.nom });
    case 'expedition-rentree': return dire('tour.journal.expeditionRentree', { compagnie: f.compagnie.nom, site: f.site.nom, lieu: f.lieu.nom });
    case 'expedition-perdue': return dire('tour.journal.expeditionPerdue', { compagnie: f.compagnie.nom, site: f.site.nom });
    case 'grief-deplace': return dire('tour.journal.griefDeplace', { objet: f.objet.nom, de: f.de.nom, a: f.a.nom });
    case 'grief-eteint': return dire('tour.journal.griefEteint', { objet: f.objet.nom, compagnie: f.compagnie.nom });
    case 'delit': return f.auteur ? dire('tour.journal.delit', { compagnie: f.auteur.nom, acte: f.acte.nom, lieu: f.lieu.nom }) : dire('tour.journal.delitAnonyme', { acte: f.acte.nom, lieu: f.lieu.nom });
    case 'chasse': return dire(`tour.journal.chasse.${f.issue}`, { chasseur: f.chasseur.nom, cible: f.cible.nom });
    case 'embuscade': return dire(`tour.journal.embuscade.${f.issue}`, { de: deElide(f.route[0].nom), a: f.route[1].nom, bande: f.bande.nom, proie: f.proie.nom });
    case 'reponse-rentree': return dire('tour.journal.reponseRentree', { compagnie: f.compagnie.nom, lieu: f.lieu.nom });
    case 'pertes': return dire('tour.journal.pertes', { compagnie: f.compagnie.nom, n: f.hommes });
    case 'equipe-rentree': return phraseDesHommes('tour.journal.equipeRentree', { lieu: f.lieu.nom, compagnie: f.compagnie.nom }, f.hommes);
    case 'garnison-rejointe': return phraseDesHommes('tour.journal.garnisonRejointe', { lieu: f.lieu.nom, compagnie: f.compagnie.nom }, f.hommes);
    case 'garnison-repliee':
      return f.refuge ? phraseDesHommes('tour.journal.garnisonRepliee', { lieu: f.lieu.nom, refuge: f.refuge.nom }, f.hommes)
        : phraseDesHommes('tour.journal.garnisonDispersee', { lieu: f.lieu.nom }, f.hommes);
    case 'poste-vacant': {
      const ou = { lieu: f.lieu.nom, poste: t(`tour.poste.${f.poste}`) };
      return f.chef === undefined ? dire('tour.journal.posteVacant', ou) : dire('tour.journal.posteVacantDe', { ...ou, chef: f.chef });
    }
    case 'poste-pris': {
      const ou = { lieu: f.lieu.nom, poste: t(`tour.poste.${f.poste}`) };
      const heros = f.heros?.nom ?? f.chef;
      return heros === undefined ? dire('tour.journal.postePris', ou) : dire('tour.journal.postePrisPar', { ...ou, heros });
    }
    case 'releve': return phraseDesHommes('tour.journal.releve', { lieu: f.lieu.nom }, f.hommes);
    case 'aguerris': return dire('tour.journal.aguerris', { compagnie: f.compagnie.nom, n: f.hommes });
    case 'recrues-formees': return dire('tour.journal.recruesFormees', { lieu: f.lieu.nom, poste: t(`tour.poste.${f.poste}`) });
    case 'travail-fini': return dire('tour.journal.travailFini', { lieu: f.lieu.nom, travail: f.travail.nom });
    case 'construction': return dire(`tour.journal.construction.${f.suite}`, { lieu: f.lieu.nom, construction: f.construction.nom });
    case 'solde-du-lieu':
      return f.etat === 'partie' ? phraseDesHommes('tour.journal.soldeDuLieu.partie', { lieu: f.lieu.nom }, f.hommes)
        : dire(`tour.journal.soldeDuLieu.${f.etat}`, { lieu: f.lieu.nom, ...('jours' in f ? { n: f.jours } : {}) });
    case 'affaire-tranchee': return dire(`tour.journal.affaireTranchee.${f.par}`, { lieu: f.lieu.nom, affaire: f.affaire.nom, issue: f.issue.nom });
    case 'siege-de-ville': return dire(f.elu ? 'tour.journal.siegeGagne' : 'tour.journal.siegePerdu', { lieu: f.lieu.nom, heros: f.heros.nom, siege: f.siege.nom });
    case 'pays-du-lieu': return dire('tour.journal.paysDuLieu', { lieu: f.lieu.nom, palier: f.palier.nom });
    case 'refugies': {
      const cle = f.vers.id === f.lieu.id ? 'tour.journal.refugiesRentres' : f.depuis.id === f.lieu.id ? 'tour.journal.refugiesPartis' : 'tour.journal.refugiesPlusLoin';
      return dire(cle, { lieu: f.lieu.nom, depuis: f.depuis.nom, vers: f.vers.nom, n: f.hommes });
    }
    case 'deserteurs': return dire(f.neuve ? 'tour.journal.deserteursEnBande' : 'tour.journal.deserteurs', { lieu: f.lieu.nom, compagnie: f.compagnie.nom, n: f.hommes });
    case 'humeur-du-lieu': return dire('tour.journal.humeurDuLieu', { lieu: f.lieu.nom, palier: f.palier.nom });
    case 'accord': return dire(`tour.journal.accord.${f.suite}`, { accord: f.accord.nom, par: f.par.nom, envers: f.envers.nom, ...(f.suite === 'fief' ? { lieu: f.lieu.nom } : {}) });
    case 'franche': {
      const compagnie = f.compagnie.nom;
      if (f.suite === 'libre') return dire('tour.journal.franche.libre', { compagnie });
      return f.suite === 'engagee' ? dire('tour.journal.franche.engagee', { compagnie, employeur: f.employeur.nom }) : dire(`tour.journal.franche.${f.suite}`, { compagnie, capitaine: f.capitaine });
    }
    case 'entente': {
      const palier = PALIERS_DITS.find((id) => id === f.palier.id), entre = { faction: f.faction.nom, envers: f.envers.nom };
      return palier ? dire(`tour.journal.entente.${palier}`, entre) : dire('tour.journal.entente', { ...entre, palier: f.palier.nom });
    }
    case 'politique': return dire('tour.journal.politique', { choix: f.choix.nom });
    case 'loyaute-d-un-chef': return dire('tour.journal.loyauteDUnChef', { qui: chefDit(f), palier: f.palier.nom });
    case 'defection': {
      const sujet = { qui: chefDit(f), n: f.hommes };
      if (f.faction && f.livre) return dire('tour.journal.defection.livre', { ...sujet, faction: f.faction.nom });
      if (f.pour) return dire('tour.journal.defection.engage', { ...sujet, pour: f.pour.nom });
      return f.faction ? dire('tour.journal.defection.passe', { ...sujet, faction: f.faction.nom }) : dire('tour.journal.defection.deserte', sujet);
    }
    case 'solde': return dire(`tour.journal.solde.${f.etat}`, { compagnie: f.compagnie.nom, n: f.jours });
    case 'troupe-partie':
      return f.refuge ? dire('tour.journal.troupePartieA', { compagnie: f.compagnie.nom, n: f.hommes, refuge: f.refuge.nom })
        : dire('tour.journal.troupePartie', { compagnie: f.compagnie.nom, n: f.hommes });
    case 'rumeur': {
      const sujet = { compagnie: f.compagnie.nom, sujet: texteDuSujetDeRumeur(f.sujet) };
      return f.de ? dire(f.contre ? `tour.journal.rumeurAchetee.${f.contre}` : 'tour.journal.rumeurPassee', { ...sujet, de: f.de.nom }) : dire('tour.journal.rumeur', sujet);
    }
    case 'prisonniers': {
      if (f.nom !== undefined && (f.sort === 'fideles' || f.sort === 'enroles')) return dire(`tour.journal.prisonniers.${f.sort}.seul`, { qui: f.nom });
      return dire('tour.journal.prisonniers.aLieu', { lieu: f.lieu.nom, sort: sortDesPrisonniers(f) });
    }
    case 'siege-d-une-place': {
      const { suite } = f, lieu = f.lieu.nom;
      switch (suite) {
        case 'retenue': return dire('tour.journal.siege.retenue', { lieu, n: f.jours });
        case 'maladie': return dire('tour.journal.siege.maladie', { lieu, par: f.par.nom, n: f.hommes });
        case 'consent': return dire(`tour.journal.siege.consent.${f.condition}`, { lieu });
        case 'rendue': return dire(`tour.journal.siege.rendue.${f.condition}`, { lieu, par: f.par.nom });
        case 'refus': return dire(`tour.journal.siege.refus.${f.condition}`, { lieu, par: f.par.nom });
        case 'enfermee': case 'dispersee': return dire(`tour.journal.siege.${suite}`, { lieu, par: f.par.nom });
        default: return dire(`tour.journal.siege.${suite}`, { lieu });
      }
    }
    case 'rapport': {
      const gain = [...(f.argent ? [formatMoney(fromBrass(f.argent))] : []), ...f.objets.map(({ nom, n }) => nomEtNombre({ nom, nombre: n }))];
      return gain.length ? dire('tour.journal.rapport', { lieu: f.lieu.nom, compagnie: f.compagnie.nom, gain: listeEt(gain) }) : dire('tour.journal.rapport.rien', { lieu: f.lieu.nom, compagnie: f.compagnie.nom });
    }
    case 'bras-de-fer': {
      const [camp, ...adverses] = f.camps;
      const [dr, ...drAdverses] = f.dr;
      const sujet = { lieu: f.lieu.nom, camp: noms(camp), nb: nb(camp), adverse: noms(adverses.flat()), dr, drAdverse: listeEt(drAdverses.map(String)) };
      const { vainqueurs } = f;
      if (!vainqueurs) return dire('tour.journal.brasDeFerNul', sujet);
      const perdant = f.camps.flat().filter((c) => !vainqueurs.some((v) => v.id === c.id));
      return dire('tour.journal.brasDeFer', { ...sujet, perdant: noms(perdant), nbDuPerdant: nb(perdant) });
    }
    case 'croisement': return f.compagnies.length === 1 ? dire('tour.journal.croisement.seule', { lieu: f.lieu.nom, bande: f.compagnies[0].nom }) : dire(f.fouilles ? 'tour.journal.croisement.fouille' : 'tour.journal.croisement', { lieu: f.lieu.nom, bandes: noms(f.compagnies) });
    case 'defense': return dire('tour.journal.defense', { bande: f.compagnie.nom, lieu: enPhrase(f.lieu.nom) });
    case 'fouille': return f.main ? dire('tour.journal.fouille.main', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, rangee: f.rangee.nom, des: f.main.des.map((d) => d.face).join(' '), n: f.main.n, objet: f.main.objet.nom })
      : dire('tour.journal.fouille', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, rangee: f.rangee.nom });
    case 'coffre': {
      const quoi = { compagnie: f.compagnie.nom, objet: f.objet.nom, n: Math.abs(f.n) };
      if (f.pilleur) return dire('tour.journal.coffre.pille', { ...quoi, pilleur: f.pilleur.nom });
      if (f.argent !== undefined) return dire('tour.journal.coffre.vente', { ...quoi, argent: argentEnMots(fromBrass(f.argent)) });
      return dire(f.n > 0 ? 'tour.journal.coffre.mise' : 'tour.journal.coffre.usage', quoi);
    }
    case 'contrat-offert': return dire('tour.journal.contratOffert', { contrat: f.contrat.nom, etablissement: f.etablissement.nom, lieu: f.lieu.nom });
    case 'bande-partie': return dire('tour.journal.bandePartie', { compagnie: f.compagnie.nom });
    case 'oubli': {
      const oubli = 'lieu' in f ? dire('tour.journal.oubli', { compagnie: f.compagnie.nom, lieu: f.lieu.nom })
        : 'route' in f ? dire('tour.journal.oubliEnRoute', { compagnie: f.compagnie.nom, de: deElide(f.route[0].nom), a: f.route[1].nom })
          : dire('tour.journal.oubliHorsCarte', { compagnie: f.compagnie.nom });
      return f.membres.length ? dire('tour.journal.oubliDesMembres', { oubli, membres: listeEt(f.membres.map((m) => m.nom)) }) : oubli;
    }
  }
}

/** La ligne d'un coup : ce qu'il a fait, puis ses incidents. */
function texteDuCoup(e: EntreeDuCoup): string {
  const cible = 'cible' in e.issue ? e.issue.cible : null;
  return [teteDuCoup(e), ...(e.incidents ?? []).map((i) => texteDeLIncident(i, e.issue.attaquant, cible))].join(' ');
}

/** La phrase d'une progression acquise, dite hors carrière quand le fait le porte. LDB 07 l.91-148 ; LDB 46 l.14-20 ;
 *  ACE 93 l.55 ; CRB 038 l.280 ; LDB 73 l.19, l.23 */
function texteDAcquis(f: Extract<FaitApplique, { genre: 'acquis' }>, name: string): string {
  const hors = f.horsCarriere ? t('journal.acquis.horsCarriere') : '';
  const a = f.acquis;
  switch (a.quoi) {
    case 'caracteristique': return t('journal.acquis.caracteristique', { name, what: nomDeLAcquis(a), hors });
    case 'competence': return t('journal.acquis.competence', { name, what: nomDeLAcquis(a), hors });
    case 'talent': return t('journal.acquis.talent', { name, label: nomDeLAcquis(a), hors, offerts: a.sortsOfferts ? t('pf.sortsOfferts', { n: a.sortsOfferts }) : '' });
    case 'talentQuitte': return t('journal.acquis.talentQuitte', { name, label: refLabel('talents', a.talent), sorts: a.sortsPerdus ? t('journal.acquis.sortsPerdus', { n: a.sortsPerdus }) : '' });
    case 'sort': return a.inclus ? t('pf.spellGranted', { name, spell: refLabel('spells', a.sort) })
      : t('journal.acquis.sort', { name, spell: refLabel('spells', a.sort), remise: a.remise ? t('pf.fragSpellDiscount', { n: a.remise }) : '' });
    case 'main': return t('journal.acquis.main', { name });
    case 'maitrise': return t('journal.acquis.maitrise', { name, item: a.objet.nom });
    case 'carriere': return t('journal.acquis.carriere', { name, career: a.carriere.nom, level: a.niveau });
    case 'passage': return t('journal.acquis.passage', { name, career: a.carriere.nom, level: a.niveau });
    case 'palier': return t('journal.acquis.palier', { name, item: a.objet.nom, tier: a.palier });
  }
}

/** La phrase d'un fait : `name`, le nom de sa cible à sa naissance ; `lot`, ce qui applique son lot, dit par son nom
 *  (`nomDeSource`), et pour une Psychologie par le seul libellé que la donnée lui donne. `null` pour un genre muet
 *  (`GENRE_AVEC_LIGNE`) ou un objet sauvé par son dé. */
function texteDuFait(f: FaitApplique, name: string, lot?: SourceDuFait, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (!GENRE_AVEC_LIGNE[f.genre]) return null;
  const source = lot && libelleDeLaSource(lot, cat);
  switch (f.genre) {
    case 'blessures': return texteDesBlessures(f, name, source);
    case 'avantage':
      if (f.valeur < 0) return f.total === 0 ? libelleDeLUnite('faitToutPerdu', { name }, f.unite) : libelleDeLUnite('faitPerdu', { name, n: -f.valeur, total: f.total }, f.unite);
      return f.complete ? libelleDeLUnite('faitComplete', { name, n: f.total }, f.unite) : libelleDeLUnite('faitGain', { name, n: f.valeur }, f.unite);
    case 'etat': return texteDEtat(f, name, lot?.entite?.kind === 'etat' && lot.entite.id === f.id ? undefined : source);
    case 'corruption':
      if ('contre' in f) return t('journal.corruption.ecartee', { name });
      return f.valeur <= 0
        ? t('op.corruptionRetiree', { name, delta: f.valeur, total: f.total })
        : t('op.corruptionAjoutee', { name, amount: f.valeur, total: f.total });
    case 'argent': {
      const montant = argentEnMots(fromBrass(Math.abs(f.valeur)));
      // LDB 22 l.36
      if (f.pct !== undefined) return t('if.purseLoss', { name, pct: f.pct, money: montant });
      return t('op.argent', { name, sens: f.valeur > 0 ? t('op.argent.gagne') : t('op.argent.perd'), montant, src: fragmentDeSource(source) });
    }
    case 'standing': return t(f.raison ? `journal.standing.${f.raison}` : f.valeur > 0 ? 'trainDeVie.regagne' : 'trainDeVie.perdu', { name, statut: libelleDuStatut(f.statut) });
    case 'niveauDeCarriere': return t(`journal.niveauDeCarriere.${f.raison}`, { name, level: f.niveau });
    case 'trainDeVie': return t('trainDeVie.manque', { name, cost: formatMoney(fromBrass(-f.valeur)) });
    case 'gages': return f.depart ? t(`gages.depart.${f.depart}`, { name }) : f.valeur === 0 ? t('gages.impayes', { name }) : t('gages.payes', { name, cost: formatMoney(fromBrass(f.valeur)) });
    case 'pret': {
      const { creancier } = f;
      if (f.geste === 'interetMajore') return t('gages.pret.interetMajore', { name, creancier, facteur: f.valeur });
      const montant = formatMoney(fromBrass(f.valeur));
      if (f.geste === 'rembourse') return t(f.reste ? 'gages.pret.rembourse' : 'gages.pret.solde', { name, creancier, montant, reste: formatMoney(fromBrass(f.reste ?? 0)) });
      return t(`gages.pret.${f.geste}`, { name, creancier, montant, impayes: f.impayes ?? 0 });
    }
    case 'logement': return f.depart ? t('logement.depart', { name }) : t(`logement.paye.${f.prise}`, { name, cost: formatMoney(fromBrass(-f.valeur)) });
    case 'mort': return t(`journal.mort.${f.cause}`, { name, src: fragmentDeSource(source) });
    case 'mortSuspendue': return t('journal.mortSuspendue', { name });
    case 'presence': return t(`journal.presence.${f.raison}`, { name, src: nomDeSource({ label: source }) });
    case 'psychologie': {
      const src = fragmentDeSource(lot?.libelle);
      if ('trauma' in f) return t(`journal.psychologie.${f.trauma}`, { name, src });
      const psych = refLabel('psychologies', { id: f.id });
      return f.valeur > 0 ? t('op.debutDePsychologie', { name, psych, src }) : t('op.finDePsychologie', { name, de: elision('de', psych), psych, src });
    }
    case 'privation': {
      switch (f.besoin) {
        case 'froid': case 'chaleur': return texteDExposition(f, name);
        case 'air': return texteDuManqueDAir(f, name);
      }
      const textes = TEXTE_DE_PRIVATION[f.besoin];
      if (f.valeur < 0) return t(textes.sort, { name });
      if (f.desavantage) {
        if (f.endurancePerdue != null) return t('prov.endurancePerdue', { name, n: f.endurancePerdue });
        if (f.joursAvantMort != null) return t('prov.soifMortelle', { name, n: f.joursAvantMort });
        if ('aggrave' in f) return t('prov.desavantageGeneral', { name, besoin: t(f.besoin === 'faim' ? 'prov.faim' : 'prov.soif') });
        return t(f.besoin === 'faim' ? 'prov.desavantageFaim' : 'prov.desavantageSoif', { name });
      }
      return 'aggrave' in f ? t(textes.aggrave, { name }) : t(textes.tombe, { name });
    }
    case 'reserve': {
      const n = Math.abs(f.valeur);
      const fragments = { name, n, res: t(RESERVES[f.champ].libelle), src: fragmentDeSource(source), total: f.total };
      if (f.valeur < 0) return t('op.ressourcePerdue', fragments);
      return t('op.ressourceGagnee', { ...fragments, duree: fragmentPendant(f.duree) });
    }
    case 'teinte': return t('op.teinte', { name, couleur: refLabel('materials', f.couleur) });
    case 'peche': return t(f.valeur > 0 ? 'op.pecheAjoute' : 'op.pecheRetire', { name, n: Math.abs(f.valeur), total: f.total });
    case 'sequelle': return texteDeSequelle(f, name, cat);
    case 'maladie': return texteDeMaladie(f, name);
    case 'mutation': return t('journal.mutation', { name, mutation: avecSesLocalisations(refLabel('mutations', { id: f.id }), f.lieux, f.forme), duree: fragmentPendant(f.duree) });
    case 'monture': return t(f.valeur > 0 ? 'journal.monture.monte' : 'journal.monture.descend', { name, monture: f.monture.nom });
    case 'chute': return f.table
      ? t('journal.chute.table', { name, m: f.valeur, table: garanti(findFallTable(f.table.id, cat), f.table.id, 'table de chute').label })
      : t('journal.chute', { name, m: f.valeur });
    case 'martyr': return t('cf.martyrEncaisse', { priest: f.pretre, name });
    case 'dureeDeMaladie': return texteDeDureeDeMaladie(f, name);
    case 'aideMedicale': return t('tra.medicalAid', { name });
    case 'ivresse': return texteDIvresse(f, name, cat);
    case 'prix': {
      const variation = avecSigne(f.valeur);
      return f.prix
        ? t(f.sens === 'achat' ? 'prix.achatConclu' : 'prix.venteConclu', { name, variation, de: formatMoney(f.prix.de), vers: formatMoney(f.prix.vers) })
        : t(f.sens === 'achat' ? 'prix.achat' : 'prix.vente', { name, variation });
    }
    case 'possession': {
      const n = Math.abs(f.valeur);
      return t(f.valeur > 0 ? 'journal.possession.gain' : 'journal.possession.perte', {
        name, count: n > 1 ? `${n}× ` : '', item: libelleDeLObjetPossede(f.objet),
        reste: f.total !== undefined ? t('journal.possession.reste', { total: f.total }) : '', src: fragmentDeSource(source),
      });
    }
    case 'chargement': return t(f.total === 0 && f.valeur < 0 ? `journal.chargement.vide.${f.contenu}` : `journal.chargement.${f.contenu}.${f.valeur > 0 ? 'gain' : 'perte'}`, {
      name, n: Math.abs(f.valeur), total: f.total, objet: f.objet?.nom ?? '',
      porteur: f.porteur ? t('journal.chargement.porteur', { porteur: f.porteur.nom }) : '',
      src: fragmentDeSource(source),
    });
    case 'objet': return texteDObjet(f, name, cat);
    case 'amelioration': return t('journal.amelioration', {
      name, amelioration: f.amelioration.nom, n: f.valeur > 1 ? ` ×${f.valeur}` : '', src: fragmentDeSource(source),
    });
    case 'jauge': {
      const valeurs = {
        name, delta: avecSigne(f.valeur), total: enScore(f.total),
        facteur: f.facteur ? t('journal.jauge.facteur', { facteur: f.facteur.nom }) : '',
        bande: f.bande ? t('journal.jauge.bande', { bande: f.bande.nom }) : '',
        src: fragmentDeSource(source),
      };
      return typeof f.jauge === 'string' ? t(`journal.jauge.${f.jauge}`, valeurs) : t('journal.jauge', { ...valeurs, jauge: f.jauge.nom });
    }
    case 'equipage': return t(`journal.equipage.${f.raison}`, {
      name, n: Math.abs(f.valeur), delta: avecSigne(f.valeur), effectif: f.effectif, nominal: f.nominal,
      role: f.role ? t('journal.equipage.role', { role: f.role.nom }) : '',
      solde: f.solde !== undefined ? t('journal.equipage.solde', { solde: formatMoney(fromBrass(f.solde)) }) : '',
      terme: f.jusqua === undefined ? t('journal.equipage.jusquAuPort') : t('journal.equipage.jusquAu', { date: jourImperial(toDate(f.jusqua, cat)) }),
    });
    case 'designation': return texteDeDesignation(f.designe, name, source);
    case 'acquis': return texteDAcquis(f, name);
    case 'activites': return t('if.activitesDeLaPeriode', { name, n: avecSigne(f.valeur), event: nomDeSource({ label: source }) });
    case 'px': return t(f.valeur > 0 ? 'op.px' : 'op.pxDepenses', { name, n: Math.abs(f.valeur), src: fragmentDeSource(source) });
    case 'ouvrage': {
      const label = 'ouvrage' in f ? nomDeLObjetOuvre(f.ouvrage, cat) : refLabel('activities', f.activite);
      if (f.etape === 'abandonne') return t('journal.ouvrage.abandonne', { name, label });
      if (f.etape === 'perdu') return t('journal.ouvrage.perdu', { name, label });
      if (f.etape === 'commence') return t('journal.ouvrage.commence', { name, label, dr: f.dr });
      if (f.etape === 'engage') return t('journal.ouvrage.engage', { name, label, dr: f.dr, skill: refLabel('skills', f.metier) });
      return f.valeur === 1 ? t('journal.ouvrage.plan.reussi', { name, label, dr: f.bonus }) : t('journal.ouvrage.plan.rate', { name, label });
    }
    case 'depot': {
      const montant = formatMoney(fromBrass(f.montant));
      if (f.valeur === 0) return t('journal.depot.solde', { name, montant });
      const issue = f.valeur === 1 ? 'pose' : 'perdu';
      if (f.depot === 'investir') return t(`journal.depot.${issue}.investir`, { name, montant, indice: f.indice, pct: tauxDInteretBancaire('investir', f.indice), seuil: seuilDePerteBancaire('investir', f.indice) });
      if (f.depot === 'planque') return t(`journal.depot.${issue}.planque`, { name, montant, seuil: f.decouverte ?? seuilDePerteBancaire('planque', 0) });
      if (issue === 'perdu') return t('journal.depot.perdu.mecenat', { name, montant });
      const retrait = activiteDeMecenat(cat)?.flow;
      const essai = garanti(retrait?.kind === 'test' ? retrait.test : undefined, f.depot, 'Test de retrait du Mécénat');
      // lecture déclarée : la ligne dit la Difficulté que la donnée écrit
      return t('journal.depot.pose.mecenat', { name, montant, test: libelleDuSujet({ teste: designeGaranti(essai, f.depot), difficulte: essai.difficulty ?? DIFFICULTE_PAR_DEFAUT }, cat) });
    }
    case 'effet': {
      const duree = fragmentPendant(f.duree);
      if ('effetActif' in f) {
        const effet = libelleDeLaSource(f.effetActif, cat);
        if (f.valeur === 1) return t('journal.effet.debut', { name, effet, duree });
        return f.valeur === 0 ? t('journal.effet.prolonge', { name, effet, duree }) : t(f.demeure ? 'journal.effet.finPartielle' : 'journal.effet.fin', { name, effet });
      }
      if (f.arme && f.op.op === 'poserDesQualites' && f.op.qualities?.length)
        return t('journal.effet.qualites', { name, arme: f.arme.nom, qualites: f.op.qualities.map((q) => qualityRefLabel(q, cat)).join(', '), duree, src: fragmentDeSource(source) });
      const effet = f.valeur === -1 ? humanizeLevee(f.op, cat) : humanizeOp(f.envers && f.op.op === 'grantPsychTrait' ? { ...f.op, target: undefined } : f.op, cat);
      if (f.op.op === 'gardeDesCommandements') return t('journal.effet.garde', { name, src: nomDeSource({ label: source }), duree, effet: gardeDite(f.op.flow, f.envers?.nom ?? null, cat) });
      const envers = f.envers ? t('journal.effet.envers', { envers: f.envers.nom }) : '';
      const lieu = f.lieu ? t('journal.effet.lieu', { lieu: f.lieu.nom }) : '';
      const src = fragmentDeSource(source);
      return f.arme ? t('journal.effet.arme', { name, effet, arme: f.arme.nom, duree, src }) : t('journal.effet', { name, effet, envers, lieu, duree, src });
    }
    default: return null;
  }
}
