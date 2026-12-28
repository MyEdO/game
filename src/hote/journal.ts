/** Le rédacteur commun du journal du noyau : la phrase qu'un hôte affiche pour une entrée (#4574). */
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
  pluriel,
  t,
  type MsgKey,
} from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import {
  CHAR_KEYS,
  CHAR_LABELS,
  charAbr,
  type CharKey,
  conditionLabel,
  exposureFirstFailChars,
  findFallTable,
  SECOND_FAIL,
  libelleDeDifficulte,
  argentEnMots,
  formatMoney,
  fromBrass,
  formatImperial,
  jourImperial,
  gardeDite,
  LIBELLE_DE_GRAVITE,
  libelleDuStatut,
  locationLabel,
  nomDeSource,
  surUnePieceDArmure,
  libelleDeTalent,
  refLabel,
  nomDeLObjetOuvre,
  codexLookupById,
  seuilDePerteBancaire,
  tauxDInteretBancaire,
  activiteDeMecenat,
  designeDe,
  DIFFICULTE_PAR_DEFAUT,
  SIZE_LABEL,
  libelleDeSequelle,
  traumaFicheById,
  stepDetail,
  stepPrecision,
  strandingPenalty,
  swimTestLabel,
  testSkillLabel,
  toDate,
  tonDuFait,
  ventDuDomaine,
  type ContexteDuJet,
  type Designe,
  type FaitRevele,
  type IntentionRevelee,
  type LieuRevele,
  type MaleficeRevele,
  type MortRevelee,
  type DureeDuFait,
  type EntreeDuCoup,
  type EntreeDuJournal,
  type SujetDeRumeur,
  type EtenduAcheveParUnFait,
  type IncidentDuCoup,
  type ToucheDuCoup,
  type Acquis,
  type FaitApplique,
  type ObjetPossede,
  type FaitDeBlessures,
  type EtapeDeConvalescence,
  type FaitDeSequelle,
  type FaitDeDureeDeMaladie,
  type FaitDIvresse,
  type FaitDObjet,
  type IssueDObjet,
  type ChampDeReserve,
  type IconId,
  rangeeDIvresse,
  humanizeLevee,
  humanizeOp,
  lectureDuTotal,
  humanizeRefus,
  distanceEnMots,
  humanizeSansObjet,
  jusquAuxPenitences,
  libelleDeLEntite,
  MINUTES_PER_DAY,
  type CritiqueDuCombattant,
  type CritiqueDuNavire,
  type CritiqueDeStructure,
  type FaitDEtat,
  type FaitDuGrappin,
  type FaitDuTour,
  type CompteDeFlux,
  type EffetDeBataille,
  type GesteJoue,
  type EtapeDuSort,
  type CampDuJet,
  type RecapTone,
  type SujetDuCamp,
  type TirageDeFiasco,
  type VerdictDuJet,
  type EffectSource,
  type MarqueDEtat,
  type SourceDuFait,
  libelleDeLUnite,
  libelleDuTeste,
  catalogueDu,
  coeurDeLaPartie,
  entreeDe,
  texteDeLIssueDuPot,
  uniteDeScore,
  travelModeLabels,
  allureLabel,
  libelleDeDistance,
  type JalonDeFlux,
  type Piste,
  libelleDeLEvenement,
  seaWeatherLabel,
  riverForceLabel,
  type SeaWeather,
  type WindDirection,
  estLeMJ,
  ownsLocal,
  humanizeSommeil,
} from '../noyau/index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { graviteSchema } from '../data/schemas/grammaire/justice';
import { relationDuContactSchema, serviceDuContactSchema } from '../data/schemas/grammaire/contacts';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import { effectTriggerSchema } from '../data/schemas/grammaire/mecanique/declencheurs';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { signalDuPortSchema } from '../data/schemas/defs/naval-ports';
import type { RiverWindDirId } from '../data/schemas/defs/river-navigation';
import { avecSigne, enScore } from '../lib/avecSigne';
import { phraseDesRescapes } from './document';
import { raconter } from './nouvelles';
import { dir8Schema, effetDurableSchema, exposureLevelSchema } from '../data/schemas/grammaire/valeurs';

/** Le libellé d'une perte du prochain tour (`MarqueDEtat.perte`). */
const LIBELLE_DE_LA_PERTE = { tour: 'fx.perte.tour', action: 'fx.perte.action', mouvement: 'fx.perte.mouvement' } as const satisfies Record<NonNullable<MarqueDEtat['perte']>, MsgKey>;

/** Le nom de l'entité `e` portée à la valeur `valeur` : son nom, suivi de sa valeur au-delà d'un. */
const nomALaValeur = (e: EffectSource, valeur: number): PlayerText => {
  const nom = libelleDeLEntite(e);
  return valeur > 1 ? t('fx.etatCumule', { etat: nom, n: valeur }) : nom;
};

/** Le texte de l'État d'id `id` porté à la valeur `valeur`. */
export const texteDeLEtat = (id: string, valeur: number): PlayerText => nomALaValeur({ kind: 'etat', id }, valeur);

/** Le texte de la marque `m` au-dessus de son porteur : le nom de son entité, suivi de sa valeur au-delà d'un ; d'une
 *  perte, la perte et sa cause (« Tour perdu (Stupide) »). */
export const texteDeLaMarque = (m: MarqueDEtat): PlayerText =>
  m.perte ? t('fx.perteDue', { perte: t(LIBELLE_DE_LA_PERTE[m.perte]), cause: libelleDeLEntite(m.id) }) : nomALaValeur(m.id, m.valeur);

/** Le nom de ce qui applique un lot (`SourceDuFait`) : son libellé quand la donnée en porte un, à défaut celui de son entité. */
export const libelleDeLaSource = (s: SourceDuFait): PlayerText => (s.entite ? s.libelle ?? libelleDeLEntite(s.entite) : s.libelle);

/** Les genres de fait que le journal dit par une phrase : un genre neuf s'y déclare ; les autres sont muets. */
const GENRE_AVEC_LIGNE: Readonly<Record<FaitApplique['genre'], boolean>> = {
  blessures: true, avantage: true, etat: true, corruption: true, argent: true, standing: true, niveauDeCarriere: true, trainDeVie: true, gages: true, logement: true, mort: true, mortSuspendue: true, presence: true, reserve: true, peche: true, possession: true, px: true, effet: true, ouvrage: true, depot: true, psychologie: true, privation: true, sequelle: true, maladie: true, mutation: true, monture: true, dureeDeMaladie: true, aideMedicale: true, ivresse: true, localisation: false, prix: true, objet: true, jauge: true, equipage: true, chargement: true, amelioration: true, designation: true, acquis: true, chute: true, martyr: true, activites: true,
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
export function redigerLEntree(e: EntreeDuJournal): string | null {
  const texte = redigerSansRattache(e);
  return texte !== null && e.rattache ? t('journal.rattache', { texte }) : texte;
}

/** Ce qu'il faut de l'état pour savoir ce que lit son siège local. */
type EtatDuSiege = Parameters<typeof ownsLocal>[0];

/** Le siège local de `s` lit-il l'entrée `e` : réservée au MJ (`auMJ`), il l'est ; au siège d'un porteur (`auSiegeDe`), il le tient. */
export const seLitAuSiege = (e: EntreeDuJournal, s: EtatDuSiege): boolean =>
  !(e.auMJ && !estLeMJ(s)) && !(e.auSiegeDe !== undefined && !ownsLocal(s, e.auSiegeDe));

/** La phrase de l'entrée `e` pour le siège local de `s` : `null` sans texte, ou quand il ne la lit pas (`seLitAuSiege`). */
export const texteAuSiege = (e: EntreeDuJournal, s: EtatDuSiege): string | null => (seLitAuSiege(e, s) ? redigerLEntree(e) : null);

/** Le texte de l'entrée `e` au journal que lit le siège local de `s` (`texteAuSiege`) : `null` aussi quand elle est arrivée
 *  loin du groupe (`ailleurs`). MyEdO/game#7574 */
export const texteAuJournal = (e: EntreeDuJournal, s: EtatDuSiege): string | null => (e.ailleurs ? null : texteAuSiege(e, s));

/** Le détail de l'entrée `e`, une ligne par tirage qu'elle porte (`tirages`) ; `null` pour toute autre. MyEdO/game#7529 */
export const detailDeLEntree = (e: EntreeDuJournal): string | null =>
  (e.sorte === 'tirages' ? e.entrees.flatMap((x) => redigerSansRattache(x) ?? []).join('\n') : null);

/** La phrase d'une entrée sans la marque de son rattachement : celle qu'un hôte range sous l'entrée qu'elle détaille. */
export function redigerSansRattache(e: EntreeDuJournal): string | null {
  const texte = texteDeLEntree(e);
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

function texteDeLEntree(e: EntreeDuJournal): string | null {
  switch (e.sorte) {
    case 'donnee': return texteDeDonnee(e);
    case 'fait': return texteDuFait(e.fait, e.nom, e.source);
    case 'jet': return texteDuJet(e);
    case 'opposition': return texteDeLOpposition(e);
    case 'coup': return texteDuCoup(e);
    case 'incantation': return texteDeLIncantation(e);
    case 'focalisation': return texteDeLaFocalisation(e);
    case 'fiasco': return texteDuTirage(e.tirage);
    case 'plaie': return texteDeLaPlaie(e);
    case 'critique': return texteDuCritique(e.critique);
    case 'critiqueDeNavire': return texteDuCritiqueDeNavire(e.critique);
    case 'critiqueDeStructure': return texteDuCritiqueDeStructure(e.critique);
    case 'tour': return texteDuTour(e.fait);
    case 'grappin': return texteDuGrappin(e.fait);
    case 'effondrementDeStructure': return t('structCrit.collapse', { name: e.structure });
    case 'chuteDeLaPasserelle': return t(e.enVol ? 'cf.effondrementDeLaPasserelleEnVol' : e.sansSurface ? 'cf.effondrementDeLaPasserelleSansSurface' : 'cf.effondrementDeLaPasserelle', { name: e.nom });
    case 'sommeilDeRune': return e.sommeil
      ? t(`journal.sommeilDeRune.${e.sommeil.motif}`, { objet: e.objet, raison: humanizeSommeil(e.sommeil) })
      : t('journal.sommeilDeRune.eveil', { objet: e.objet });
    case 'jetCache': return t('journal.jetCache', { nom: e.nom, test: libelleDuTeste(e.test, catalogueDu({})) });
    case 'mefiance': return t('mefiance.marchand', { marchand: e.marchand });
    case 'recolteVide': return t('recolte.rien', { name: e.preneur });
    case 'repasDuTalent': return t(!e.siens.length ? 'journal.repasDuTalent' : e.nourri ? 'journal.repasDuTalent.siens' : 'journal.repasDuTalent.autres', { name: e.porteur, noms: listeEt(e.siens) });
    case 'alliePerdu': return t('journal.alliePerdu', { name: e.nom, allie: e.allie });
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
    case 'sansObjet': return humanizeSansObjet(e.raison, e.nom);
    case 'differe': {
      const fait = texteDuFait(e.fait, e.nom, e.source);
      if (fait === null) return null;
      if (typeof e.echeance === 'object') {
        return 'rounds' in e.echeance ? t('journal.differe.rounds', { n: e.echeance.rounds, s: pluriel(e.echeance.rounds), fait })
          : t('journal.differe.jours', { n: e.echeance.jours, s: pluriel(e.echeance.jours), fait });
      }
      return t(`journal.differe.${e.echeance}`, { fait });
    }
    case 'refus': return humanizeRefus(e.raison);
    case 'consequencePerdue': return t(({ cible: 'cascade.cibleDisparue', navire: 'cascade.coqueDisparue', repos: 'cascade.soinRompu' } as const)[e.absent], { label: libelleDeLaSource(e.source) });
    case 'nouvelles': return e.faits.length ? t('journal.nouvelles', { name: e.acteur.nom, nouvelles: e.faits.map((f) => t('nouvelle.dite', { nouvelle: raconter(f) })).join(' ') }) : t('journal.nouvelles.aucune', { name: e.acteur.nom });
    case 'narration': return e.nombre === undefined ? (e.acteur ? t('journal.narrationDe', { name: e.acteur.nom, texte: e.texte }) : e.texte) : t('op.nombreNarratif', { text: e.texte, n: e.nombre });
    case 'zone':
      if (e.issue === 'dissipee') return t('journal.zone.dissipee', { zone: libelleDeLaSource(e.zone) });
      if (e.issue === 'tombee') return t('journal.zone.tombee', { zone: libelleDeLaSource(e.zone) });
      if (e.issue === 'deplacee') return e.deplacement
        ? t('journal.zone.deplacee', { zone: libelleDeLaSource(e.zone), cap: libelleDeValeur(dir8Schema, e.deplacement.cap), metres: e.deplacement.metres })
        : t('journal.zone.surPlace', { zone: libelleDeLaSource(e.zone) });
      return t(e.duree ? 'journal.zone.posee' : 'journal.zone.posee.sansFin', { zone: libelleDeLaSource(e.zone), duree: e.duree ? texteDeDuree(e.duree) : '', vue: e.bloqueLaVue ? t('journal.zone.bloqueLaVue') : '' });
    case 'revelation': return texteDeLaRevelation(e.revele);
    case 'geste': return texteDuGeste(e.acteur, e.geste);
    case 'etapeDuSort': return texteDeLEtapeDuSort(e.etape);
    case 'jalon': return texteDuJalon(e.jalon);
    case 'compte': return texteDuCompte(e.compte);
    case 'piste': return texteDeLaPiste(e.piste);
    case 'usageDeSeance': return t('journal.usageDeSeance', { name: e.nom, source: refLabel(e.source.category, e.source) });
    case 'dePose': {
      const de = e.chacunSous === undefined ? t('journal.dePose.total', { de: nomDesDes(e.des), n: e.roll }) : t('journal.dePose.lot', { de: nomDesDes(e.des), n: e.roll, seuil: e.chacunSous });
      return e.nom != null ? t('journal.dePose', { name: e.nom, de }) : de;
    }
    case 'tirages': return t(e.qui === null ? 'journal.tirages.sansNom' : 'journal.tirages', { ...(e.qui !== null ? { qui: e.qui } : {}), n: e.entrees.length, s: pluriel(e.entrees.length) });
    case 'lotDeDes': return t('journal.lotDeDes', { libelle: e.libelle, des: e.des.map((d) => t(d.roll === d.total ? 'journal.lotDeDes.de' : 'journal.lotDeDes.deModifie', { de: d.libelle, n: d.roll, total: d.total })).join(' ; ') });
    case 'testDEquipage': return t('journal.testDEquipage', { libelle: e.libelle, dr: avecSigne(e.dr), issue: t(e.reussi ? 'journal.testDEquipage.reussi' : 'journal.testDEquipage.rate') });
    case 'de': return t(e.nom ? 'casc.dieTrace' : 'casc.dieTraceAnon', {
      ...(e.nom != null ? { who: e.nom } : {}),
      label: e.libelle ?? t('casc.dieTraceLabel'),
      roll: e.roll,
      total: lectureDuTotal(e, e.total),
    });
  }
}

/** Ce que dit l'intention `i` de `nom`. */
function texteDeLIntention(nom: string, i: IntentionRevelee): string {
  if (i.nature === 'camp') return t(i.hostile ? 'journal.revelation.intention.hostile' : 'journal.revelation.intention.sansHostilite', { nom });
  if (i.nature === 'but') return t('journal.revelation.intention.but', { nom, but: t(`lieu.but.${i.but}`), lieu: i.lieu });
  return t(i.nature === 'attaque' ? 'journal.revelation.intention.attaque' : 'journal.revelation.intention.rien', { nom });
}

/** La cause d'une mort. */
function texteDeLaCause({ genre, auteur, source }: NonNullable<MortRevelee['cause']>): string {
  const nom = source && refLabel(source.category, { id: source.id });
  if (genre === 'coup' && auteur) return t('instructionDestinee.coupAuteur', { auteur });
  if (genre === 'maladie') return t('instructionDestinee.maladie', { nom: nom ?? '' });
  return genre === 'effet' && nom ? t('instructionDestinee.effetSource', { nom }) : t(`instructionDestinee.${genre}`);
}

/** Ce qui se dit d'une mort : l'espèce du mort, la cause et la date. ADE II 02 l.829 ; VDM 09 l.465 */
const texteDeLaMort = ({ espece, cause, a }: MortRevelee): string => [
  espece && refLabel(espece.category, { id: espece.id }), cause && t('journal.revelation.mort.cause', { cause: texteDeLaCause(cause) }), a !== undefined && t('journal.revelation.mort.date', { date: jourImperial(toDate(a)) }),
].filter(Boolean).join(', ') || t('journal.revelation.mort.muette');

/** Les noms des entrées `ids` de la catégorie `category`. */
const libellesDe = (category: string, ids: readonly string[]): string => ids.map((id) => refLabel(category, { id })).join(', ');

/** Un maléfice : son nom, ce qu'il lui reste à courir et ce qui le lève. RM 48 l.51 */
const texteDuMalefice = ({ sort, reste, levee }: MaleficeRevele): string => `${refLabel('spells', { id: sort })} (${[
  !reste ? t('journal.revelation.malefice.sansTerme') : 'rounds' in reste ? t('journal.revelation.malefice.rounds', { n: reste.rounds, s: pluriel(reste.rounds) }) : t('journal.revelation.malefice.jusqua', { date: jourImperial(toDate(reste.jusquA)) }),
  ...(levee.length ? [t('journal.revelation.malefice.levee', { quand: levee.map((d) => libelleDeValeur(effectTriggerSchema, d)).join(', ') })] : []),
].join(' ; ')})`;

/** Un lieu révélé : ce qu'il est, et d'où il est proche. LDB 48 l.702 ; VDM 06 l.506 ; DSLF 018 l.33 */
function texteDuLieuRevele({ milieu, phenomene, etablissement, pres }: LieuRevele): string {
  const nom = milieu !== undefined ? refLabel('milieux', { id: milieu }) : phenomene !== undefined ? refLabel('arcanePhenomena', { id: phenomene }) : etablissement;
  return nom !== undefined && pres !== undefined ? t('journal.revelation.lieu.pres', { nom, pres }) : nom ?? pres ?? '';
}

/** La phrase de ce que l'op `reveler` dit. */
export function texteDeLaRevelation(r: FaitRevele): string {
  switch (r.quoi) {
    case 'corruption': return r.trait && !r.points ? t('journal.revelation.corruption.trait', { nom: r.nom }) : t('journal.revelation.corruption', { nom: r.nom, points: r.points, s: pluriel(r.points) });
    case 'ambitions': return r.ambitions.length ? t('journal.revelation.ambitions', { nom: r.nom, ambitions: r.ambitions.map((a) => t('journal.revelation.ambition', { titre: a.titre, sorte: refLabel('sortesDAmbition', { id: a.sorte }) })).join(' ; ') })
      : t('journal.revelation.ambitions.aucune', { nom: r.nom });
    case 'sante': return t('journal.revelation.sante', { nom: r.nom, maux: [
      t('journal.revelation.sante.blessures', { n: r.blessures, max: r.max }), ...(r.critiques ? [t('journal.revelation.sante.critiques', { n: r.critiques })] : []),
      ...r.etats.map((id) => refLabel('etats', { id })), ...r.maladies.map((id) => refLabel('maladies', { id })),
    ].join(', ') });
    case 'attributPhysique': return t('journal.revelation.attributPhysique', { nom: r.nom, attribut: CHAR_LABELS[r.attribut] });
    case 'profil': return t('journal.revelation.profil', { nom: r.nom, valeurs: [`${t('journal.revelation.profil.mouvement')} ${r.mouvement}`, ...CHAR_KEYS.map((k) => `${CHAR_LABELS[k]} ${r.caracteristiques[k]}`), t('journal.revelation.profil.blessures', { n: r.blessures })].join(', ') });
    case 'competences': return r.competences.length ? t('journal.revelation.competences', { nom: r.nom, ids: r.competences.map(({ valeur, ...x }) => `${refLabel('skills', x)} ${valeur}`).join(', ') }) : t('journal.revelation.competences.aucune', { nom: r.nom });
    case 'talents': return r.talents.length ? t('journal.revelation.talents', { nom: r.nom, ids: r.talents.map(({ rang, ...x }) => `${libelleDeTalent(x, undefined, catalogueDuProcessus())}${rang > 1 ? ` ${rang}` : ''}`).join(', ') }) : t('journal.revelation.talents.aucun', { nom: r.nom });
    case 'traits': return r.ids.length ? t('journal.revelation.traits', { nom: r.nom, ids: libellesDe('traits', r.ids) }) : t('journal.revelation.traits.aucun', { nom: r.nom });
    case 'mutations': return r.ids.length ? t('journal.revelation.mutations', { nom: r.nom, ids: libellesDe('mutations', r.ids) }) : t('journal.revelation.mutations.aucune', { nom: r.nom });
    case 'sorts': return r.ids.length ? t('journal.revelation.sorts', { nom: r.nom, ids: libellesDe('spells', r.ids) }) : t('journal.revelation.sorts.aucun', { nom: r.nom });
    case 'presages': return r.effets.length ? t('journal.revelation.presages', { nom: r.nom, presages: listeEt(r.effets.map((e) => libelleDeValeur(effetDurableSchema, e as never))) }) : t('journal.revelation.presages.aucun', { nom: r.nom });
    case 'malefices': return r.malefices.length ? t('journal.revelation.malefices', { nom: r.nom, malefices: r.malefices.map(texteDuMalefice).join(' ; ') }) : t('journal.revelation.malefices.aucun', { nom: r.nom });
    case 'apparenceFardee': return t('journal.revelation.apparenceFardee', { nom: r.nom });
    case 'mensonge': return t(r.oui ? 'journal.revelation.mensonge' : 'journal.revelation.mensonge.non', { nom: r.nom });
    case 'reticence': return t('journal.revelation.reticence', { nom: r.nom });
    case 'sorcier': return t(r.oui ? 'journal.revelation.sorcier' : 'journal.revelation.sorcier.non', { nom: r.nom });
    case 'specialisation': return r.domaine ? t('journal.revelation.specialisation', { nom: r.nom, domaine: libellesDe('domains', [r.domaine]) }) : t('journal.revelation.specialisation.aucune', { nom: r.nom });
    case 'magie': return r.vents.length ? t('journal.revelation.magie', { nom: r.nom, vents: libellesDe('domains', r.vents) }) : r.sort ? t('journal.revelation.magie.sort', { nom: r.nom }) : t('journal.revelation.magie.aucune', { nom: r.nom });
    case 'metal': {
      const objets = [...r.objets.map((o) => t('journal.revelation.metal.objet', { objet: o.nom, alliage: o.alliage === undefined ? t('journal.revelation.metal.acier') : refLabel('qualities', { id: o.alliage }) })), ...(r.pistoles ? [t('journal.revelation.metal.pistoles', { n: r.pistoles, s: pluriel(r.pistoles) })] : [])];
      return objets.length ? t('journal.revelation.metal', { nom: r.nom, objets: objets.join(', ') }) : t('journal.revelation.metal.aucun', { nom: r.nom });
    }
    case 'auteur': return r.auteur === undefined ? t('journal.revelation.auteur.inconnu', { nom: r.nom }) : t('journal.revelation.auteur', { nom: r.nom, auteur: r.auteur });
    case 'fabrication': return r.ouvrage ? t('journal.revelation.fabrication', { objet: r.objet, dr: r.ouvrage.dr, prix: argent(r.ouvrage.materiaux) }) : t('journal.revelation.fabrication.aucune', { objet: r.objet });
    case 'danger': return r.dangers.length ? t('journal.revelation.danger', { objet: r.objet, dangers: listeEt(r.dangers.map((d) => t(`journal.revelation.danger.${d}`))) }) : t('journal.revelation.danger.aucun', { objet: r.objet });
    case 'objets': return r.objets.length ? t('journal.revelation.objets', { n: r.metres, objets: r.objets.map((o) => (o.chez === undefined ? t('journal.revelation.objet.auSol', { objet: o.nom }) : t('journal.revelation.objet.chez', { objet: o.nom, chez: o.chez }))).join(', ') })
      : t('journal.revelation.objets.aucun', { n: r.metres });
    case 'lieux': return t(r.lieux.length ? `journal.revelation.lieux.${r.nature}` : `journal.revelation.lieux.${r.nature}.aucun`, { km: r.km, lieux: r.lieux.map(texteDuLieuRevele).join(', ') });
    case 'parole': return t(r.muette ? 'journal.revelation.parole.muette' : 'journal.revelation.parole', { nom: r.nom });
    case 'passages': return t(r.nombre ? 'journal.revelation.passages' : 'journal.revelation.passages.aucun', { n: r.nombre, metres: r.metres });
    case 'motivation': return r.motivation === undefined ? t('journal.revelation.motivation.aucune', { nom: r.nom }) : t('journal.revelation.motivation', { nom: r.nom, motivation: refLabel('motivations', { id: r.motivation }) });
    case 'destinee': return r.prediction === undefined ? t('journal.revelation.destinee.aucune', { nom: r.nom }) : t('journal.revelation.destinee', { nom: r.nom, prediction: r.prediction });
    case 'intention': return texteDeLIntention(r.nom, r.intention);
    case 'presences': return r.noms.length ? t('journal.revelation.presences', { n: r.metres, noms: r.noms.join(', ') }) : t('journal.revelation.presences.aucune', { n: r.metres });
    case 'direction': return r.cap === undefined ? t('journal.revelation.direction.aucune', { nom: r.nom ?? '' })
      : r.nom === undefined ? t('journal.revelation.direction.nord', { cap: libelleDeValeur(dir8Schema, r.cap) })
        : t('journal.revelation.direction', { nom: r.nom, cap: libelleDeValeur(dir8Schema, r.cap) });
    case 'mort': return r.mort ? t('journal.revelation.mort', { nom: r.nom, dits: texteDeLaMort(r.mort) }) : t('journal.revelation.mort.vivant', { nom: r.nom });
    case 'morts': return r.morts.length ? t('journal.revelation.morts', { n: r.morts.length, metres: r.metres, morts: r.morts.map(texteDeLaMort).join(' ; ') }) : t('journal.revelation.morts.aucun', { metres: r.metres });
    case 'meteo': return t('journal.revelation.meteo', { n: r.etape, temps: refLabel('weatherConditions', { id: r.temps }) });
    case 'aucuneMeteo': return t('journal.revelation.aucuneMeteo');
    case 'aucuneTempete': return t('journal.revelation.aucuneTempete');
    case 'tempete': return t('journal.revelation.tempete', {
      force: r.vent !== undefined ? seaWeatherLabel({ vent: r.vent }, catalogueDu({})) : refLabel('weatherConditions', { id: r.temps ?? '' }), quand: formatImperial(r.jusquA),
      evolution: t(r.evolution ? `journal.revelation.tempete.${r.evolution}` : 'journal.revelation.tempete.dure'), nature: t(r.magique ? 'journal.revelation.tempete.magique' : 'journal.revelation.tempete.naturelle'),
    });
    case 'objetSansSecret': return t('journal.revelation.objetSansSecret');
    case 'aucunIndice': return t('journal.revelation.aucunIndice');
  }
}

/** La phrase du geste `g` que joue `acteur`, le groupe quand il est `null`. */
function texteDuGeste(acteur: Designe | null, g: GesteJoue): string {
  const name = acteur?.nom ?? t('journal.geste.leGroupe');
  switch (g.verbe) {
    case 'joue': return g.cible
      ? t('journal.geste.joue.cible', { name, entite: libelleDeLEntite(g.entite), cible: g.cible.nom })
      : t('journal.geste.joue', { name, entite: libelleDeLEntite(g.entite) });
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
    case 'repousserAuBouclier': case 'entrainer': case 'surgir': case 'briserLEmpoignade': case 'empoigner': case 'lacherPrise': case 'poursuivre': case 'insulter': case 'toiser': return t(`journal.geste.${g.verbe}`, { name, cible: g.cible.nom });
    case 'percuter': return t(g.deFront ? 'journal.geste.percuter.deFront' : 'journal.geste.percuter', { name, cible: g.cible.nom });
    case 'placerUnCritique': return g.piege
      ? t('journal.geste.placerUnCritique.piege', { name, cible: g.cible.nom, parade: g.piege.parade.nom, lame: g.piege.lame.nom })
      : t(`journal.geste.placerUnCritique.${g.circonstance}`, { name, cible: g.cible.nom });
    case 'auContact': return t(`journal.geste.auContact.${g.choix ?? 'aucun'}`, { name, cible: g.cible.nom });
    case 'agirEnDernier': return t('journal.geste.agirEnDernier', { name });
    case 'agirEnPremier': return t(g.rapide ? 'journal.geste.agirEnPremier.rapide' : 'journal.geste.agirEnPremier', { name });
    case 'franchir': return t(`journal.geste.franchir.${g.passage}`, { name });
    case 'grimper': return t(g.reste ? 'journal.geste.grimper' : 'journal.geste.grimper.fin', { name, metres: g.metres, reste: g.reste });
    case 'virerDeBord': return t('journal.geste.virerDeBord', { name, cap: g.cap });
    case 'avancer':
    case 'reculer':
    case 'secarter': return t(`journal.geste.${g.verbe}`, { name, distance: distanceEnMots(g.cases, g.echelle), cap: g.cap });
    case 'accepterLOffre': return g.lieu
      ? t('journal.geste.accepterLOffre.lieu', { name, offre: g.offre, lieu: g.lieu })
      : t('journal.geste.accepterLOffre', { name, offre: g.offre });
    case 'sAsseoir': case 'seLever': case 'fouiller': case 'monterLaTente': case 'seMenager': case 'continuerAPied': case 'reprendreLaSelle': case 'repasserAuPas': case 'refuserLeTribut': case 'abandonnerLaManche': case 'effacerUneChouette': case 'refuserLeMarche': case 'renierLeMarche':
      return t(`journal.geste.${g.verbe}`, { name });
    case 'prendreLeNavire': return t('journal.geste.prendreLeNavire', { name, navire: g.navire.nom });
    case 'fouillerLeLieu': return g.trouves.length
      ? t('journal.geste.fouillerLeLieu', { name, lieu: enPhrase(g.lieu.nom), objets: listeEt(g.trouves.map((o) => o.nom)) })
      : t('journal.geste.fouillerLeLieu.rien', { name, lieu: enPhrase(g.lieu.nom) });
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
      const objets = g.objets > 1 ? t('journal.geste.repartir.objets', { objets: enCapitale(compteEnLettres(g.objets)) }) : t('journal.geste.repartir.unObjet');
      const [premier, ...autres] = g.restent;
      return autres.length ? t('journal.geste.repartir.restent', { objets, qui: listeEt(g.restent.map((r) => t('journal.geste.repartir.de', r))) })
        : premier ? t('journal.geste.repartir.reste', { objets, ...premier }) : t('journal.geste.repartir', { objets });
    }
    case 'presenterLeBillet': return t('journal.geste.presenterLeBillet', { name, mode: travelModeLabels(catalogueDu({}))[g.mode].toLowerCase() });
    case 'demanderLaPause': return t(g.levee ? 'journal.geste.demanderLaPause.levee' : 'journal.geste.demanderLaPause.baissee');
    case 'accorderLaRelache': return t(g.accordee ? 'journal.geste.accorderLaRelache.accordee' : 'journal.geste.accorderLaRelache.refusee', { name });
    case 'renoncer': return t('journal.geste.renoncer', { name, dr: g.dr });
    case 'entonner': return t('journal.geste.entonner', { name, chanson: refLabel(g.chanson.category, { id: g.chanson.id }) });
    case 'deblayer': return t('journal.geste.deblayer', { name, obstacle: refLabel(g.obstacle.category, { id: g.obstacle.id }) });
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
    // MDG 14 l.9, l.39, l.128
    case 'lacherLaBordee': {
      const params = { name, cible: g.cible.nom, bord: t(`bord.${g.bord}`), pieces: g.pieces, s: pluriel(g.pieces) };
      return g.chef ? t('journal.geste.lacherLaBordee.chef', { ...params, chef: g.chef.nom }) : t('journal.geste.lacherLaBordee', params);
    }
    default: { const jamais: never = g; return jamais; }
  }
}

/** La phrase du jalon de flux `j`. */
export function texteDuJalon(j: JalonDeFlux): string {
  switch (j.flux) {
    case 'combat':
      switch (j.moment) {
        case 'ouverture': return t('journal.jalon.combat.ouverture');
        case 'round': return t('journal.jalon.combat.round', { round: j.round });
        case 'cloture': return t(`journal.jalon.combat.cloture.${j.issue}`);
        case 'reserve': return t(`journal.jalon.combat.reserve.${j.camp}`, { noms: listeEt(j.membres.map((m) => m.nom)) });
        case 'bilan': return [
          t(`journal.jalon.combat.bilan.${j.issue}`, { adversaires: listeEt(j.adversaires.map(nomEtNombre)) }),
          ...(j.horsDeCombat.length ? [t('journal.jalon.combat.bilan.horsDeCombat', { noms: listeEt(j.horsDeCombat.map((h) => h.nom)) })] : []),
          ...(j.morts.length ? [t('journal.jalon.combat.bilan.morts', { noms: listeEt(j.morts.map((h) => h.nom)) })] : []),
        ].join(' ');
        default: { const jamais: never = j; return jamais; }
      }
    case 'interlude': return t('journal.jalon.interlude.ouverture', { semaines: j.semaines, s: pluriel(j.semaines) });
    case 'repos': return j.jours > 1 ? t('journal.jalon.repos.ouverture.jours', { jours: j.jours }) : t('journal.jalon.repos.ouverture.nuit');
    case 'voyage':
      switch (j.moment) {
        case 'depart': {
          const m = j.moyen;
          const params = { vers: j.vers.nom, distance: libelleDeDistance(j.distance) };
          if ('mode' in m) {
            const mode = travelModeLabels()[m.mode].toLowerCase();
            return m.allure
              ? t('journal.jalon.voyage.depart.allure', { ...params, mode, allure: allureLabel(m.allure).toLowerCase() })
              : t('journal.jalon.voyage.depart', { ...params, mode });
          }
          if (m.eaux !== 'mer') return t(`journal.jalon.voyage.depart.${m.eaux}`, { ...params, navire: m.navire.nom });
          return m.jours === undefined
            ? t('journal.jalon.voyage.depart.mer', { ...params, navire: m.navire.nom })
            : t('journal.jalon.voyage.depart.mer.rapide', { ...params, navire: m.navire.nom, jours: m.jours });
        }
        case 'reprise': return t('journal.jalon.voyage.reprise');
        case 'retard': return t('journal.jalon.voyage.retard');
        case 'interruption': return j.rapide ? t('journal.jalon.voyage.interruption.rapide') : t('journal.jalon.voyage.interruption', { vers: j.vers.nom });
        case 'arrivee': {
          const lieu = j.lieu.nom;
          if (j.eaux === 'mer') return j.jours === undefined ? t('journal.jalon.voyage.arrivee.mer', { lieu }) : t('journal.jalon.voyage.arrivee.mer.rapide', { lieu, jours: j.jours });
          return t(j.eaux ? `journal.jalon.voyage.arrivee.${j.eaux}` : 'journal.jalon.voyage.arrivee', { lieu });
        }
        case 'naufrage': return t('journal.jalon.voyage.naufrage');
        case 'ecrasement': return j.lieu ? t('journal.jalon.voyage.ecrasement', { lieu: j.lieu.nom }) : t('journal.jalon.voyage.ecrasement.surPlace');
        default: { const jamais: never = j; return jamais; }
      }
    case 'naufrage': return j.moment === 'ouverture'
      ? t('journal.jalon.naufrage.ouverture')
      : phraseDesRescapes(j.rescapes.map((r) => r.nom), j.rivage.nom);
    case 'poursuite':
      if (j.moment === 'ouverture') {
        if ('parObstacles' in j) return t('journal.jalon.poursuite.ouverture.obstacles', { camp: t(j.role === 'fleeing' ? 'pursuit.openFleeing' : 'pursuit.openPursuing') });
        const params = { distance: j.distance, evasion: j.evasion };
        return 'enMer' in j
          ? t('journal.jalon.poursuite.ouverture.mer', params)
          : t('journal.jalon.poursuite.ouverture', { ...params, camp: t(j.role === 'fleeing' ? 'pursuit.openFleeing' : 'pursuit.openPursuing') });
      }
      return 'enMer' in j ? t(`journal.jalon.poursuite.mer.${j.issue}`) : t(`journal.jalon.poursuite.${j.issue}.${j.role}`);
    case 'prisme': return t('journal.jalon.prisme.pose', { de: ventDuDomaine(j.de.id, catalogueDuProcessus()) ?? j.de.id, vers: ventDuDomaine(j.vers.id, catalogueDuProcessus()) ?? j.vers.id });
    case 'sequence': return t('journal.jalon.sequence.borne', { tours: j.tours });
    case 'jeuDeTaverne':
      switch (j.moment) {
        case 'potVide': return t('journal.jalon.jeuDeTaverne.potVide');
        case 'cloture': return texteDeLaClotureDeTaverne(j);
        case 'arret':
          switch (j.cause) {
            case 'sousLaTable': return t('journal.jalon.jeuDeTaverne.arret.sousLaTable', { nom: j.joueur.nom });
            case 'plusDeMiseur': return t('tavern.potPlusDeJoueurs');
            default: { const jamais: never = j; return jamais; }
          }
        default: { const jamais: never = j; return jamais; }
      }
    case 'detroit': return t('journal.jalon.detroit.courant', { detroit: j.detroit.nom, n: j.milles, s: pluriel(Math.abs(j.milles)) });
    case 'tourbillon': return t('journal.jalon.tourbillon.ouverture', { tourbillon: j.tourbillon.nom, cible: j.cible });
    case 'sceneDeBataille': {
      const scene = refLabel(j.scene.category, { id: j.scene.id });
      if (j.moment === 'ouverture') return t('journal.jalon.sceneDeBataille.ouverture', { scene });
      return j.issue === 'victoire'
        ? t('journal.jalon.sceneDeBataille.cloture.victoire', { scene, touches: j.touches, neutralises: j.neutralises })
        : t('journal.jalon.sceneDeBataille.cloture.defaite', { scene, touches: j.touches });
    }
    case 'batailleDeMasse': {
      if (j.issue === 'egalite') return t('journal.jalon.batailleDeMasse.cloture.egalite');
      const [vainqueur, vaincu] = j.issue === 'allie' ? [j.allie.nom, j.ennemi.nom] : [j.ennemi.nom, j.allie.nom];
      return t(j.detruite ? 'journal.jalon.batailleDeMasse.cloture.detruite' : 'journal.jalon.batailleDeMasse.cloture.superieure', { vainqueur, vaincu });
    }
    case 'corruption': return j.test === 'exposition'
      ? t('journal.jalon.corruption.exposition', { name: j.porteur.nom, level: libelleDeValeur(exposureLevelSchema, j.niveau) })
      : t('journal.jalon.corruption.seuil', { name: j.porteur.nom, de: deElide(nomDuSujet(j.sujet)) });
    default: { const jamais: never = j; return jamais; }
  }
}

/** La phrase de la partie de taverne close `j` : le jeu, ses camps, l'issue, et le score dans la forme jouée (`partie`)
 *  ou l'abandon du joueur. NADJ 16 l.11 */
function texteDeLaClotureDeTaverne(j: Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }>): string {
  const { joueur: mien, adversaire: sien } = j.resultat.dr;
  const { rounds } = j.resultat;
  const who = j.joueur.nom;
  const p = j.partie;
  let score: string;
  switch (p.forme) {
    case 'pot': score = t('tavern.potFinal', { manches: rounds, mise: formatMoney(fromBrass(p.mise)), s: pluriel(rounds) }); break;
    case 'torchon': score = t('tavern.torchonFinal', { mien, sien, lancers: rounds, sm: pluriel(mien), sl: pluriel(rounds) }); break;
    case 'equipe': score = t('tavern.equipeFinal', { mien, sien, tours: rounds, sm: pluriel(mien), st: pluriel(rounds) }); break;
    case 'camps': case 'volee': {
      const unite = uniteDeScore(garanti(entreeDe('tavernGames', j.jeu.id, catalogueDu({})), j.jeu.id, 'jeu de taverne'), mien);
      score = p.forme === 'camps'
        ? t('tavern.sideFinal', { mien, sien, tours: rounds, unite, st: pluriel(rounds) })
        : t('tavern.volleyFinal', { mien, sien, manches: rounds, unite, sm: pluriel(rounds) });
      break;
    }
    case 'etendu': score = t('tavern.extendedDetail', { mien, sien, rounds, s: pluriel(rounds) }); break;
    case 'oppose': score = p.departage
      ? t('tavern.departageDetail', { mien, sien, departage: t('sequence.departageUnites', p.departage) })
      : t('tavern.opposedDetail', { mien, sien }); break;
    default: { const jamais: never = p; return jamais; }
  }
  const texte = !j.abandon ? score : rounds > 0 ? t('tavern.abandonDetail', { who, detail: score }) : t('tavern.abandonSeul', { who });
  const issue = t(j.resultat.winner === 'joueur' ? 'tavern.issueWon' : j.resultat.winner === 'adversaire' ? 'tavern.issueLost' : 'tavern.issueTie');
  return t('tavern.finDePartie', { jeu: refLabel(j.jeu.category, { id: j.jeu.id }), who, adversaire: j.adversaire.nom, issue, texte });
}

/** La phrase de l'effet de bataille `e`. */
function texteDeLEffetDeBataille(e: EffetDeBataille): string {
  const amount = avecSigne(e.amount);
  switch (e.target) {
    case 'might': return t('mbf.outMight', { side: t(e.side === 'allie' ? 'mbf.sideAlly' : 'mbf.sideEnemy'), amount });
    case 'startMight': return t('mbf.outStartMight', { side: t(e.side === 'allie' ? 'mbf.sideAlly' : 'mbf.sideEnemy'), amount });
    case 'allyTestMod': return t('mbf.outAllyTestMod', { amount });
    case 'firstRoundBonus': return t('mbf.outFirstRound', { amount });
    case 'planningBonus': return t('mbf.outPlanning', { amount });
    default: { const jamais: never = e; return jamais; }
  }
}

/** Une somme en sous de cuivre, à l'écran. */
const argent = (sous: number): string => formatMoney(fromBrass(sous));

/** La sanction du lanceur que déclare le jeu de taverne `jeu`, lue dans son entrée déclarée. NADJ 16 l.111 */
const sanctionDuJeu = (jeu: Extract<CompteDeFlux, { quoi: 'sanction' }>['jeu']) => garanti(entreeDe('tavernGames', jeu.id, catalogueDu({}))?.throwerPenalty, jeu.id, 'sanction du jeu');

/** La clé de chaque issue d'un indice. */
const CLE_DE_L_INDICE = {
  revele: 'eff.indiceRevele', precise: 'eff.indicePrecise', reactive: 'eff.indiceReactive', ecarte: 'eff.indiceEcarte',
} as const satisfies Record<Extract<Piste, { genre: 'indice' }>['issue'], MsgKey>;

/** La phrase de la piste `p`. */
export function texteDeLaPiste(p: Piste): string {
  switch (p.genre) {
    case 'indice': return t(CLE_DE_L_INDICE[p.issue], { titre: p.indice.nom });
    case 'objectif': {
      const text = p.objectif.nom;
      if (p.issue !== 'pose') return t(p.issue === 'accompli' ? 'eff.objectifAccompli' : 'eff.objectifEchoue', { text });
      return p.porteur ? t('eff.objectifPoseAuPorteur', { porteur: p.porteur.nom, text }) : t('eff.objectifPose', { text });
    }
    case 'succession': return t(p.sortie === 'retraite' ? 'retraite.depart' : 'retraite.legs', { nom: p.heros.nom, px: p.px });
    case 'rumeur': return t(p.milieu ? `lm.rumeurDuMilieu.${p.milieu}` : 'lm.rumeur', { biens: p.biens.map((b) => refLabel(b.category, { id: b.id })).join(', '), lieu: p.lieu.nom });
    case 'oui-dire': return t(p.neeA ? 'rumeur.piste' : 'rumeur.piste.enChemin', { ...(p.neeA ? { lieu: p.neeA.nom } : {}), sujet: texteDuSujetDeRumeur(p.sujet) });
    case 'rumeur-dementie': return t('rumeur.dementie', { site: p.site.nom });
    default: { const jamais: never = p; return jamais; }
  }
}

/** La phrase du mouvement de compteur `c`. */
export function texteDuCompte(c: CompteDeFlux): string {
  switch (c.flux) {
    case 'voyage': return c.quoi === 'travaux'
      ? t('journal.compte.voyage.travaux', { duree: texteDeDuree({ minutes: c.minutes }) })
      : t('journal.compte.voyage.rythmeForce', { m: c.m });
    case 'interlude': return t('journal.compte.interlude.apprentissageRate', { name: c.par.nom, label: refLabel('talents', c.talent), bonus: c.bonus });
    case 'marche':
      switch (c.quoi) {
        case 'disponibilite': return t('journal.compte.marche.disponibilite', { name: c.par.nom, pct: c.pct });
        case 'penurie': case 'saturation': return t(`journal.compte.marche.${c.quoi}`, { port: c.port.nom });
        case 'offre': return t('journal.compte.marche.offre', { cargo: refLabel(c.cargaison.category, { id: c.cargaison.id }), enc: c.enc, pct: c.remisePct });
        case 'demande': return t('journal.compte.marche.demande', { cargo: refLabel(c.cargaison.category, { id: c.cargaison.id }), port: c.port.nom, delta: avecSigne(c.delta), n: c.jours, s: pluriel(c.jours) });
        default: { const jamais: never = c; return jamais; }
      }
    case 'combat':
      switch (c.quoi) {
        case 'reserveAlimentee': return t(`journal.compte.combat.reserveAlimentee.${c.camp}`, { name: c.par.nom, n: c.n, s: pluriel(c.n), total: c.total });
        case 'domination': return t(`journal.compte.combat.domination.${c.camp}.${c.pris ? 'pris' : 'gagne'}`, { ...c.reserves });
        case 'reserveDAbordage': return t('journal.compte.combat.reserveDAbordage', { navire: c.navire.nom, restant: c.restant });
        default: { const jamais: never = c; return jamais; }
      }
    case 'enfoncement': return c.reste > 0
      ? t('journal.compte.enfoncement.tient', { porte: c.porte, n: c.degats, s: pluriel(c.degats), reste: c.reste, sB: pluriel(c.reste) })
      : t('journal.compte.enfoncement.cede', { porte: c.porte, n: c.degats, s: pluriel(c.degats) });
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
          const label = refLabel(ref.category, { id: ref.id });
          const resolue = 'reussie' in c
            ? t(c.reussie ? 'journal.compte.batailleDeMasse.resolution.reussie' : 'journal.compte.batailleDeMasse.resolution.echouee', { noun, label })
            : t('journal.compte.batailleDeMasse.resolution', { noun, label, effets: c.effets.map(texteDeLEffetDeBataille).join(' ; ') });
          const enchainements = c.enchaine.map((s) => t('journal.compte.batailleDeMasse.enchainement', { scene: refLabel(s.category, { id: s.id }) }));
          return [resolue, ...enchainements].join(' ');
        }
        case 'choc': return t('journal.compte.batailleDeMasse.choc', { round: c.round, allie: c.pertes.allie, ennemi: c.pertes.ennemi });
        case 'tenue': {
          const scene = refLabel(c.scene.category, { id: c.scene.id });
          const relance = 'bonus' in c ? t('journal.compte.batailleDeMasse.tenue.relance', { bonus: c.bonus }) : '';
          return c.effets.length
            ? t('journal.compte.batailleDeMasse.tenue', { scene, effets: c.effets.map(texteDeLEffetDeBataille).join(' ; '), relance })
            : t('journal.compte.batailleDeMasse.tenue.sansEffet', { scene, relance });
        }
        case 'rupture': return t('journal.compte.batailleDeMasse.rupture', {
          scene: refLabel(c.scene.category, { id: c.scene.id }), pointDeRupture: c.pointDeRupture, seuil: c.seuil,
        });
        default: { const jamais: never = c; return jamais; }
      }
    case 'jeuDeTaverne':
      switch (c.quoi) {
        case 'touche': return t('journal.compte.jeuDeTaverne.touche', { who: c.lanceur.nom, rangee: c.rangee, points: c.points, s: pluriel(c.points), dr: c.dr });
        case 'tour': {
          const params = { jeu: refLabel(c.jeu.category, { id: c.jeu.id }), tour: c.tour, mien: c.dr.joueur, sien: c.dr.adversaire };
          if (!('but' in c)) return t('journal.compte.jeuDeTaverne.tour', params);
          return c.but === 'joueur'
            ? t('journal.compte.jeuDeTaverne.tour.butDuGroupe', params)
            : t('journal.compte.jeuDeTaverne.tour.butAdverse', { ...params, adversaire: c.adversaire.nom });
        }
        case 'lancer': return 'depasse' in c
          ? t('journal.compte.jeuDeTaverne.lancer.depasse', { who: c.lanceur.nom, depasse: c.depasse })
          : t('journal.compte.jeuDeTaverne.lancer', { who: c.lanceur.nom, gain: c.gain });
        case 'prises': {
          const { joueur, adversaire } = c.prises;
          const critiques = [joueur, adversaire].filter((c2) => c2.critique).map((c2) => c2.cote.nom);
          return t('journal.compte.jeuDeTaverne.prises', {
            mien: joueur.cote.nom, prisesMien: joueur.prises, sien: adversaire.cote.nom, prisesSien: adversaire.prises,
            unite: uniteDeScore(garanti(entreeDe('tavernGames', c.jeu.id, catalogueDu({})), c.jeu.id, 'jeu de taverne'), joueur.prises),
            critique: critiques.length ? t('journal.compte.jeuDeTaverne.prises.critique', { camps: listeEt(critiques) }) : '',
          });
        }
        case 'gorgee': case 'sansMise': return t(`journal.compte.jeuDeTaverne.${c.quoi}`, { who: c.joueur.nom });
        case 'chouette': return t('journal.compte.jeuDeTaverne.chouette', { who: c.joueur.nom, dr: c.dr });
        case 'sanction': {
          const sanction = sanctionDuJeu(c.jeu);
          const points = sanction.points ?? 0;
          return t('journal.compte.sanction', { who: c.lanceur.nom, sanction: sanction.label ?? refLabel(c.jeu.category, { id: c.jeu.id }), points, s: pluriel(points) });
        }
        case 'balayage': {
          const prix = sanctionDuJeu(c.jeu).sobrietyPoints ?? 0;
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

/** La phrase d'une Faveur, par son issue ; une rupture payée d'un Échelon dit le Statut où elle ramène. LDB 23 l.139-151 ;
 *  CRB 048 l.206 */
function texteDeLaFaveur(e: Extract<EntreeDuJournal, { sorte: 'faveur' }>): string {
  const params = { name: e.nom, level: e.level, owedTo: e.owedTo };
  if (e.issue === 'avancee') return t('favor.avancee', { ...params, progress: e.progress, required: e.required });
  if (e.issue === 'rompue' && e.statut) return t('favor.rompue.statut', { ...params, status: libelleDuStatut(e.statut) });
  return t(`favor.${e.issue}`, params);
}

/** La phrase d'un fait des lignes de grappin. MSRC 14 l.159-161 ; EDO 11 l.95 */
function texteDuGrappin(f: FaitDuGrappin): string {
  switch (f.genre) {
    case 'tient': return t('grappins.tientSaLigne', { name: f.nom });
    case 'rompue': return t('grappins.rompue', { name: f.nom });
    case 'halage': return t('grappins.halage', { ship: f.coque, n: f.rangees });
    case 'retenue': return t('grappins.halageRetenu', { ship: f.coque, raison: humanizeRefus({ motif: 'pose', pose: f.refus, navire: f.coque }) });
    case 'reunies': return t('grappins.reunies', { ship: f.coque });
    case 'echappee': return t('grappins.echappee');
  }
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
const phraseDesHommes = (cle: 'tour.journal.equipeRentree' | 'tour.journal.garnisonRepliee' | 'tour.journal.garnisonRejointe' | 'tour.journal.garnisonDispersee' | 'tour.journal.releve', qui: Record<string, string>, n: number | undefined): string =>
  (n === undefined ? dire(`${cle}.sansCompte`, qui) : dire(cle, { ...qui, n }));

/** Les paliers d'une entente que le journal dit d'un verbe ; un autre se nomme. MyEdO/game#7875 */
const PALIERS_DITS = ['alliee', 'neutre', 'rival', 'hostile', 'guerre'] as const;

/** La phrase d'un fait du tour de campagne. MyEdO/game#5753 */
function texteDuTour(f: FaitDuTour): string {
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
      const date = jourImperial(toDate(f.arrivee));
      return dire('tour.journal.depart', { compagnie: f.compagnie.nom, mode: f.mode.nom.toLowerCase(), le: elision('le', date), date });
    }
    case 'approche': return f.issue === 'compte' ? dire(f.hommes ? 'tour.journal.approche.compte' : 'tour.journal.approche.compte.vide', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, n: f.hommes })
      : dire(`tour.journal.approche.${f.issue}`, { compagnie: f.compagnie.nom, lieu: f.lieu.nom });
    case 'arrivee': return dire('tour.journal.arrivee', { compagnie: f.compagnie.nom, lieu: f.lieu.nom });
    case 'rencontre': {
      const camps = { camp: noms(f.camps[0]), nb: nb(f.camps[0]), adverse: noms(f.camps[1]) };
      if ('lieu' in f) return dire(f.rixe ? 'tour.journal.rixe' : 'tour.journal.rencontre', { lieu: f.lieu.nom, ...camps });
      const date = jourImperial(toDate(f.minute));
      return dire('tour.journal.rencontreEnRoute', { de: deElide(f.route[0].nom), a: f.route[1].nom, le: elision('le', date), date, ...camps });
    }
    case 'issue': {
      const camp = f.vainqueurs && { camp: noms(f.vainqueurs), nb: nb(f.vainqueurs) };
      const issue = (): string => {
        if ('lieu' in f) return camp ? dire('tour.journal.victoire', { lieu: f.lieu.nom, ...camp }) : dire('tour.journal.impasse', { lieu: f.lieu.nom });
        const route = { de: deElide(f.route[0].nom), a: f.route[1].nom };
        return camp ? dire('tour.journal.victoireEnRoute', { ...route, ...camp }) : dire('tour.journal.impasseEnRoute', route);
      };
      return f.cause ? dire('tour.journal.issueParLaRegle', { issue: issue(), regle: libelleDeLaSource(f.cause) }) : issue();
    }
    case 'prise': return f.ancien ? dire('tour.journal.prise.reprise', { lieu: f.lieu.nom, ancien: f.ancien.nom, tenant: f.tenant.nom }) : dire('tour.journal.prise', { lieu: f.lieu.nom, tenant: f.tenant.nom });
    case 'mort': return f.cause ? dire('tour.journal.mort.cause', { heros: f.heros.nom, compagnie: f.compagnie.nom, cause: t(`tour.mort.${f.cause}`) }) : dire('tour.journal.mort', { heros: f.heros.nom, compagnie: f.compagnie.nom });
    case 'dissolution':
      return 'lieu' in f ? dire('tour.journal.dissolution', { compagnie: f.compagnie.nom, lieu: f.lieu.nom })
        : dire('tour.journal.dissolutionEnRoute', { compagnie: f.compagnie.nom, de: deElide(f.route[0].nom), a: f.route[1].nom });
    case 'levee':
      return f.grief ? dire('tour.journal.leveePourUnGrief', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, objet: f.grief.objet.nom })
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
      const sujet = { lieu: f.lieu.nom, qui: f.nom ?? t('tour.journal.prisonniers.hommes', { n: f.hommes }) };
      if (f.montant !== undefined && (f.sort === 'rancon' || f.sort === 'rachetes')) return dire(`tour.journal.prisonniers.${f.sort}`, { ...sujet, montant: formatMoney(fromBrass(f.montant)) });
      return dire(`tour.journal.prisonniers.${f.sort}`, sujet);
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
      const sujet = { lieu: f.lieu.nom, camp: noms(f.camps[0]), nb: nb(f.camps[0]), adverse: noms(f.camps[1]), dr: f.dr[0], drAdverse: f.dr[1] };
      if (!f.vainqueurs) return dire('tour.journal.brasDeFerNul', sujet);
      const perdant = f.vainqueurs[0].id === f.camps[0][0].id ? f.camps[1] : f.camps[0];
      return dire('tour.journal.brasDeFer', { ...sujet, perdant: noms(perdant), nbDuPerdant: nb(perdant) });
    }
    case 'croisement': return f.compagnies.length === 1 ? dire('tour.journal.croisement.seule', { lieu: f.lieu.nom, bande: f.compagnies[0].nom }) : dire(f.fouilles ? 'tour.journal.croisement.fouille' : 'tour.journal.croisement', { lieu: f.lieu.nom, bandes: noms(f.compagnies) });
    case 'fouille': return dire('tour.journal.fouille', { compagnie: f.compagnie.nom, lieu: f.lieu.nom, rangee: f.rangee.nom });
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

const STUPEFIANT = { reussite: 'jet.succesStupefiant', echec: 'jet.echecStupefiant' } as const satisfies Record<VerdictDuJet, MsgKey>;

/** Le palier Stupéfiant d'un Test tombé, à son verdict. LDB 12 l.104-114, l.127 */
export const libelleDuStupefiant = (verdict: VerdictDuJet): string => t(STUPEFIANT[verdict]);

/** Le DR `dr` d'un camp : signé, suivi du DR accordé quand il y en a un, puis de son palier Stupéfiant et de sa
 *  réussite d'office. */
function drDuCamp(c: CampDuJet, dr: number): string {
  const signe = `${avecSigne(dr)}${c.drAccorde ? `+${c.drAccorde}` : ''}`;
  const palier = c.stupefiant ? t('casc.drStupefiant', { dr: signe, palier: libelleDuStupefiant(c.stupefiant) }) : signe;
  return c.sansDe ? t('casc.drDOffice', { dr: palier }) : palier;
}

/** Ce que nomme un Test : sa Compétence ou sa Caractéristique, ou la Puissance d'une armée (ADE II 08 l.120). */
const nomDuTeste = (teste: Extract<SujetDuCamp, { teste: unknown }>['teste']): PlayerText => ('puissance' in teste ? t('ecran.bataille.puissance') : testSkillLabel(teste));

/** Ce que nomme un sujet : son Test (`nomDuTeste`), ou le libellé de sa donnée. */
const nomDuSujet = (s: SujetDuCamp): PlayerText => ('libelle' in s ? s.libelle : nomDuTeste(s.teste));

/** La Difficulté d'un sujet de Test ; rien pour un dé qui n'en est pas un. */
const difficulteDuSujet = (s: SujetDuCamp): string => ('teste' in s ? libelleDeDifficulte(s.difficulte, coeurDeLaPartie(catalogueDu({}))) : '');

/** Le libellé d'un Test résolu sans fenêtre : la Compétence ou la Caractéristique, sa précision, sa Difficulté. */
function libelleDuSujet(s: SujetDuCamp): string {
  if ('libelle' in s) return s.libelle;
  const sujet = s.precision ? stepPrecision(nomDuTeste(s.teste), libelleDeLaSource(s.precision)) : nomDuTeste(s.teste);
  return t('casc.traceTestLabel', { sujet: deElide(sujet), diff: libelleDeDifficulte(s.difficulte, coeurDeLaPartie(catalogueDu({}))) });
}

/** Ce que la ligne d'un jet dit : son libellé, son issue, si elle nomme le porteur et si elle montre le DR. */
interface GabaritDuJet { label: string; issue: string; nomme: boolean; dr: boolean }

type Jet = Extract<EntreeDuJournal, { sorte: 'jet' }>;
type GabaritDuContexte<C extends ContexteDuJet> = (c: C, e: Jet) => GabaritDuJet;

const GABARIT_DU_CONTEXTE: { [Id in ContexteDuJet['id']]: GabaritDuContexte<ContexteDuJet & { id: Id }> } = {
  naufrage: (_c, e) => ({
    label: 'teste' in e.camp.sujet ? swimTestLabel(e.camp.sujet.difficulte) : e.camp.sujet.libelle,
    // LDB 18 l.344
    issue: t(e.reussi ? 'wreck.issueSwims' : 'wreck.issueDrowns'),
    nomme: true, dr: false,
  }),
  dansLeDos: (_c, e) => ({
    label: stepPrecision(nomDuSujet(e.camp.sujet), t('casc.dansLeDos')),
    issue: t(e.reussi ? 'casc.autoRowHit' : 'casc.autoRowMiss'),
    nomme: true, dr: true,
  }),
  calfatage: (_c, e) => ({
    label: t('fleuve.calfatageLabel', { skill: nomDuSujet(e.camp.sujet), diff: difficulteDuSujet(e.camp.sujet) }),
    issue: t(e.reussi ? 'fleuve.voieDEauColmatee' : 'fleuve.calfatageRate'),
    nomme: false, dr: true,
  }),
  renflouage: (c, e) => ({
    label: t('fleuve.renflouageLabel', {
      skill: nomDuSujet(e.camp.sujet),
      diff: difficulteDuSujet(e.camp.sujet),
      enc: c.encombrement ? t('fleuve.malusDEncombrement', { total: -strandingPenalty(c.encombrement.bateau, c.encombrement.cargaison), boat: c.encombrement.bateau, cargo: c.encombrement.cargaison }) : '',
    }),
    issue: t(e.reussi ? 'fleuve.renflouageReussi' : 'fleuve.renflouageRate'),
    nomme: false, dr: true,
  }),
  detection: (_c, e) => {
    const s = e.camp.sujet;
    return {
      label: 'teste' in s
        ? t('fleuve.detectionLabel', { peril: s.precision ? libelleDeLaSource(s.precision) : '', skill: nomDuTeste(s.teste), diff: difficulteDuSujet(s) })
        : s.libelle,
      issue: t(e.reussi ? 'fleuve.detectionReussie' : 'fleuve.detectionRatee'),
      nomme: false, dr: true,
    };
  },
  contreSort: (c, e) => ({
    label: t('contreSort.trace', { name: e.camp.nom ?? '' }),
    issue: e.reussi ? t('contreSort.dissipe') : t('contreSort.insuffisant', { dr: avecSigne(c.net) }),
    nomme: false, dr: true,
  }),
  disponibilite: (c, e) => ({
    label: stepDetail(nomDuSujet(e.camp.sujet), t('mf.traceDeDisponibilite')),
    issue: t('mf.quantiteDisponible', { qty: c.quantite }),
    nomme: false, dr: false,
  }),
  seuil: (c, e) => ({ label: libelleDuSujet(e.camp.sujet), issue: c.verdict, nomme: true, dr: false }),
  testDAgir: (_c, e) => ({
    label: libelleDuSujet(e.camp.sujet),
    issue: t(e.reussi ? 'turn.issueAgirLibre' : 'turn.issueAgirEntrave'),
    nomme: true, dr: true,
  }),
};

function gabaritDuJet(e: Jet): GabaritDuJet {
  if (!e.contexte) return { label: libelleDuSujet(e.camp.sujet), issue: t(e.reussi ? 'casc.autoRowHit' : 'casc.autoRowMiss'), nomme: true, dr: true };
  const gabarit = GABARIT_DU_CONTEXTE[e.contexte.id] as GabaritDuContexte<ContexteDuJet>;
  return gabarit(e.contexte, e);
}

/** La ligne d'un jet : porteur — libellé : dé/cible, issue (DR). */
function texteDuJet(e: Jet): string {
  const g = gabaritDuJet(e);
  const nom = g.nomme ? e.camp.nom : null;
  const dr = g.dr && e.camp.dr != null ? drDuCamp(e.camp, e.camp.dr) : null;
  const key = nom
    ? (dr != null ? 'casc.autoRowTrace' : 'casc.rowTraceNoDr')
    : (dr != null ? 'casc.rowTraceAnon' : 'casc.rowTraceAnonNoDr');
  return t(key, {
    ...(nom != null ? { who: nom } : {}),
    label: g.label,
    roll: e.camp.roll,
    target: e.camp.cible,
    issue: g.issue,
    ...(dr != null ? { dr } : {}),
  });
}

/** L'issue d'une opposition vue du défenseur, sur les trois verdicts (LDB 12 l.160). */
const ISSUE_DE_L_OPPOSITION = {
  defenseur: 'casc.opposedResists',
  attaquant: 'casc.opposedPrevails',
  egalite: 'casc.opposedTie',
} as const satisfies Record<Extract<EntreeDuJournal, { sorte: 'opposition' }>['vainqueur'], MsgKey>;

/** Le libellé d'un camp d'opposition : son sujet, précisé de la donnée qui le déclenche. */
const libelleDuCampOppose = (s: SujetDuCamp): string =>
  ('teste' in s && s.precision ? stepDetail(nomDuTeste(s.teste), libelleDeLaSource(s.precision)) : nomDuSujet(s));

/** Les deux jets d'une opposition sur une ligne. */
function texteDeLOpposition(e: Extract<EntreeDuJournal, { sorte: 'opposition' }>): string {
  const { attaquant: a, defenseur: d } = e;
  return t('casc.opposedTrace', {
    who: a.nom, label: libelleDuCampOppose(a.sujet), roll: a.roll, target: a.cible, dr: drDuCamp(a, a.dr),
    who2: d.nom, label2: libelleDuCampOppose(d.sujet), roll2: d.roll, target2: d.cible, dr2: drDuCamp(d, d.dr),
    issue: t(ISSUE_DE_L_OPPOSITION[e.vainqueur]),
  });
}

/** La ligne d'un coup : ce qu'il a fait, puis ses incidents. */
function texteDuCoup(e: EntreeDuCoup): string {
  const cible = 'cible' in e.issue ? e.issue.cible : null;
  return [teteDuCoup(e), ...(e.incidents ?? []).map((i) => texteDeLIncident(i, e.issue.attaquant, cible))].join(' ');
}

function teteDuCoup(e: EntreeDuCoup): string {
  if ('chiffres' in e) return phraseDeTouche(e.issue, e.chiffres, e.sansPrise, !!e.incidents?.some((i) => i.id === 'martyr'));
  const i = e.issue;
  switch (i.id) {
    // CRB 025 l.25
    case 'manque': return i.sort ? t('touche.sortDejoue', { attaquant: i.attaquant, sort: refLabel('spells', i.sort), cible: i.cible }) : t('touche.manque', { attaquant: i.attaquant, cible: i.cible });
    // EERC 030 l.39 ; EDOC 12 l.102
    case 'localisationAbsente': return t('touche.localisationAbsente', { attaquant: i.attaquant, cible: i.cible, lieu: locationLabel(i.lieu, i.forme) });
    case 'echangeNeutre': return t('touche.echangeNeutre', { attaquant: i.attaquant, cible: i.cible });
    case 'rateEtAvantage': return t('touche.rateEtAvantage', { attaquant: i.attaquant, cible: i.cible, gain: libelleDeLUnite('fragmentDeGain', { n: i.n }, i.unite) });
    case 'horsDePortee': return t('touche.horsDePortee', { attaquant: i.attaquant });
    // LDB 62 l.272
    case 'repoussement': return t('cf.repoussement', { name: i.attaquant, foe: i.cible, meters: i.metres, bloque: i.bloque ? t('cf.repoussementBloque') : '' });
    // CRB 021 l.592
    case 'repousseAuBouclier': return t('cf.repousseAuBouclier', { name: i.attaquant, foe: i.cible });
    // CRB 021 l.63
    case 'battement': return t('cf.battement', { name: i.attaquant, foe: i.cible });
    // LDB 16 l.113
    case 'sansDefense': return t('touche.sansDefense', { attaquant: i.attaquant, cible: i.cible });
    // CRB 021 l.195
    case 'desarmement': return t('cf.desarmement', { name: i.attaquant, foe: i.cible });
    // CRB 021 l.191
    case 'coupBas': return t('cf.coupBas', { name: i.attaquant, foe: i.cible });
  }
}

/** La ligne d'une incantation. LDB 46 l.22-24, l.28-32 ; VDM 02 l.55 ; #98 */
function texteDeLIncantation(e: Extract<EntreeDuJournal, { sorte: 'incantation' }>): string {
  const i = e.issue;
  const nom = { name: e.lanceur, sort: refLabel('spells', e.sort) };
  switch (i.id) {
    case 'echec': return t('incantation.echec', nom);
    case 'sousLeNi': return t('incantation.sousLeNi', { ...nom, dr: i.dr, ni: i.ni });
    case 'lance': return t(i.garanti ? 'incantation.garanti' : i.critique ? `incantation.critique.${i.critique}` : 'incantation.lance', { ...nom, dr: i.dr });
    case 'puissanceTotale': return t('incantation.puissanceTotale', nom);
    case 'rituelEchoue': return t('incantation.rituelEchoue', nom);
    case 'nonMaitrisee': return t('incantation.nonMaitrisee', { ...nom, competence: testSkillLabel(i.competence) });
  }
}

/** La phrase de l'étape `e` du déroulé d'un Sort. LDB 46 l.111 ; LDB 85 l.302 ; LDB 47 l.340 ; LDB 40 l.36 */
function texteDeLEtapeDuSort(e: EtapeDuSort): string {
  switch (e.etape) {
    case 'imparfaiteDegradee': return t('journal.etapeDuSort.imparfaiteDegradee', { name: e.lanceur.nom });
    case 'resistanceALaMagie': return t('journal.etapeDuSort.resistanceALaMagie', { name: e.cible.nom, reduction: e.reduction });
    case 'rebond': return t('journal.etapeDuSort.rebond', { sort: refLabel('spells', e.sort), name: e.cible.nom });
    case 'colere': return t('journal.etapeDuSort.colere', { name: e.lanceur.nom, unites: e.unites, peche: e.peche });
    case 'prixDeSurincantation': return t('journal.etapeDuSort.prixDeSurincantation', { name: e.lanceur.nom, source: libelleDeLEntite(e.source) });
  }
}

/** La ligne d'un Round de Focalisation, et son critique. LDB 46 l.128-132, l.136 ; VDM 02 l.145 */
function texteDeLaFocalisation(e: Extract<EntreeDuJournal, { sorte: 'focalisation' }>): string {
  const i = e.issue;
  const nom = { name: e.lanceur, sort: refLabel('spells', e.sort) };
  switch (i.id) {
    case 'reussie': return t(i.critique ? `focalisation.critique.${i.critique}` : 'focalisation.reussie', { ...nom, dr: i.dr });
    case 'echec': return t('focalisation.echec', nom);
    case 'perdue': return t('focalisation.perdue', { ...nom, dr: i.dr });
    case 'evacuee': return t('focalisation.evacuee', { ...nom, dr: i.dr });
  }
}

/** La ligne d'un tirage d'Incantation Imparfaite ou de Colère des dieux : sa table, son jet, sa rangée. LDB 46 l.34-80 ;
 *  LDB 40 l.52-89 */
const texteDuTirage = (f: TirageDeFiasco): string =>
  t('fiasco.tirage', { gravite: t(LIBELLE_DE_GRAVITE[f.gravite]), jet: f.jet, rangee: refLabel(f.rangee.category, { id: f.rangee.id }) });

/** La phrase ponctuée une fois : un point, sauf si elle finit déjà sur une ponctuation forte. */
const ponctuee = (phrase: string): string => (/[.!?…]$/.test(phrase) ? phrase : `${phrase}.`);

function texteDeLaPlaie(e: Extract<EntreeDuJournal, { sorte: 'plaie' }>): string {
  switch (e.issue) {
    case 'infectee': return t('plaie.infectee', { name: e.nom });
    case 'pansee': return t('plaie.pansee', { name: e.nom });
    case 'traitee': return t('plaie.traitee', { name: e.nom });
    case 'persiste': return t('heal.infectionPersiste');
  }
}

/** La ligne d'une Blessure critique : sa Localisation, sa rangée, sa létalité. LDB 18 l.53 ; AA 07 l.32 */
function texteDuCritique(c: CritiqueDuCombattant): string {
  const phrase = t('critique.ligne', { lieu: locationLabel(c.localisation, c.forme), rangee: refLabel(c.rangee.category, { id: c.rangee.id }) });
  return ponctuee(c.mortelle ? t('critique.mortelle', { phrase }) : phrase);
}

/** La ligne d'un Critique de navire : le marin exposé qui encaisse le coup à l'Équipage (MDG 13 l.584), ou la coque — le
 *  repli d'un coup à l'Équipage sans marin exposé (MSRC 07 l.70), sa Localisation, sa rangée, l'Indice d'Éclats qui
 *  s'applique, la pièce mise hors service (EW 17 l.32), les stations visées que la coque n'a pas (MSRC 07 l.94). MDG 13 l.664/696 ; MSRC 07 l.72-94 */
function texteDuCritiqueDeNavire(c: CritiqueDuNavire): string {
  if (c.marin !== undefined) return t('shipCrit.crewExpose', { name: c.marin });
  const phrase = t('shipCrit.line', { loc: refLabel('localisationsDeCoque', { id: c.localisation }), label: refLabel(c.rangee.category, { id: c.rangee.id }) });
  return [
    ...(c.repliSansExpose ? [t('shipCrit.crewNoneExposed', { loc: refLabel('localisationsDeCoque', { id: c.localisation }) })] : []),
    ponctuee(c.eclats ? t('shipCrit.eclats', { phrase, n: c.eclats }) : phrase),
    ...(c.anonymes ? [t('shipCrit.anonymes', { n: c.anonymes, s: pluriel(c.anonymes) })] : []),
    ...(c.piece ? [t('shipCrit.pieceHorsService', { arme: c.piece.nom })] : []),
    ...(c.stationsFermees ?? []).map((id) => t('shipCrit.stationFermee', { loc: refLabel('stations', { id }) })),
  ].join(' ');
}

/** La ligne d'un Critique de Structure : sa rangée, Triviale ou Effondrement. AA 10 l.116-127 */
function texteDuCritiqueDeStructure(c: CritiqueDeStructure): string {
  const phrase = t('structCrit.line', { label: refLabel(c.rangee.category, { id: c.rangee.id }) });
  return ponctuee(c.effondree ? t('structCrit.effondree', { phrase }) : c.triviale ? t('structCrit.triviale', { phrase }) : phrase);
}

/** Le libellé de ce qui a mitigé les Dégâts d'une touche. AA 10 l.98 */
function libelleDeMitigation(touche: ToucheDuCoup): string {
  const s = touche.structure;
  if (s) return t('touche.mitigationStructure', { be: s.be, mult: s.mult, taille: SIZE_LABEL[s.taille], tailleAttaquant: SIZE_LABEL[s.tailleAttaquant], total: s.be * s.mult });
  const m = touche.mitigation;
  const termes = m === 'sans' ? [] : [m.be === 'deduit' ? t('touche.mitigationBE') : null, m.pa === 'touches' ? t('touche.mitigationPA') : null].filter((x) => x !== null);
  return termes.length ? listeEt(termes) : t('touche.mitigationNulle');
}

/** La ligne de touche : Localisation, Dégâts et Blessures, marque Critique, Localisation relancée ; sans prise ni Dégâts
 *  sur la cible, la ligne ne chiffre rien. LDB 14 l.159 ; LDB 43 l.107 ; LDB 18 l.53, l.55 ; AA 07 l.32 ; LDB 85 l.134, l.174 */
function phraseDeTouche(touche: ToucheDuCoup, chiffres: Extract<EntreeDuCoup, { chiffres: unknown }>['chiffres'], sansPrise: Extract<EntreeDuCoup, { chiffres: unknown }>['sansPrise'], transferee: boolean): string {
  if (sansPrise === 'ethere') return t('touche.ethere', { attaquant: touche.attaquant, cible: touche.cible });
  if (sansPrise === 'bouclier-anti-fleches') return t('cf.bouclierAntiFlechesDesagrege', { name: touche.cible });
  const tete = touche.surSoi ? t('touche.teteSurSoi', { attaquant: touche.attaquant }) : touche.sort ? t('touche.teteDuSort', { attaquant: touche.attaquant, sort: refLabel('spells', touche.sort), cible: touche.cible }) : t('touche.tete', { attaquant: touche.attaquant, cible: touche.cible });
  if (touche.coque) return t('touche.sansEffetCoque', { tete, raison: t(touche.coque === 'petites-armes' ? 'touche.coquePetitesArmes' : 'touche.coqueTropPetit') });
  const nomme = chiffres.emplacement ? refLabel('localisationsDeCoque', { id: chiffres.emplacement.id }) : chiffres.lieu ? locationLabel(chiffres.lieu, touche.forme) : '';
  const { blessures } = chiffres;
  const aTirer = chiffres.relance === 'aTirer';
  const lieu = aTirer ? t('touche.nouvelleLocalisationATirer') : nomme && chiffres.relance ? t('touche.nouvelleLocalisation', { lieu: nomme }) : nomme;
  const localisee = lieu ? t('touche.localisee', { tete, lieu }) : tete;
  if (sansPrise === 'sauvegarde') return t('touche.sauvegarde', { tete: localisee });
  if (touche.immunite) return t('touche.immunite', { tete: localisee, type: refLabel('damageTypes', { id: touche.immunite }) });
  const damage = chiffres.degats * (touche.siege ?? 1);
  const degats = touche.siege ? t('touche.degatsDoubles', { degats: chiffres.degats, total: damage }) : damage;
  const phrase = sansPrise || transferee ? localisee : aTirer || blessures === undefined ? t('touche.degatsSeuls', { tete: localisee, degats }) : t('touche.chiffree', { tete: localisee, degats, absorbes: damage - blessures, mitigation: libelleDeMitigation(touche), blessures, s: pluriel(blessures) });
  const dite = ponctuee(chiffres.critique ? t('touche.critique', { phrase }) : phrase);
  // LDB 14 l.159
  return sansPrise === 'empoignade' ? `${dite} ${t('cf.debutDEmpoignade', { name: touche.attaquant, foe: touche.cible })}` : dite;
}

/** La phrase d'un incident du coup, sur les noms du coup. LDB 14 l.106, l.116 ; LDB 43 l.107 ; LDB 47 l.277 */
function texteDeLIncident(i: IncidentDuCoup, attaquant: PlayerText, cible: PlayerText | null): string {
  const visee = (): PlayerText => garanti(cible, i.id, 'cible du coup');
  switch (i.id) {
    case 'tirDansLeTas': return t('cf.touchePerdue', { name: visee(), rescued: i.reussiteDueAuBonus ? t('cf.reussiteDueAuBonus') : '' });
    case 'tirDevieDansLaMelee': return t('cf.touchePerdueEnMelee', { name: visee() });
    case 'renvoi': return i.sur ? t('cf.coupRenvoye', { name: i.sur }) : t('cf.coupRenvoyePerdu');
    case 'riposte': return t('cf.riposte', { name: attaquant });
    case 'reactionDeBouclier': return t('cf.reactionDeBouclierDegats', { name: attaquant, foe: visee() });
    case 'reveil': return t('cf.reveilDuDormeur', { name: attaquant, foe: visee() });
    case 'martyr': return t('cf.martyrEncaisse', { priest: i.pretre, name: visee() });
  }
}

const caracteristiquesTirees = (tirees: Record<(typeof CHAR_KEYS)[number], number>): string =>
  CHAR_KEYS.filter((k) => tirees[k] > 0).map((k) => `${CHAR_LABELS[k]} ${tirees[k]}`).join(', ');

/** Le texte de ce que devient le facteur environnemental `label` d'une bataille de masse. ADE II 08 l.309-322 */
function texteDeLAlea(detail: Extract<Extract<EntreeDuJournal, { sorte: 'donnee' }>['detail'], { nature: 'aleaDeBataille' }>, label: string): string {
  switch (detail.suite) {
    case undefined: return t('mbf.hazard', { label });
    case 'releve': return t('mbf.hazard.releve', { label, puissance: detail.puissance });
    case 'finira': return t('mbf.hazard.finira', { label, rounds: detail.rounds });
    case 'surLEnnemi': return t('mbf.hazard.surLEnnemi', { label });
    case 'fini': return t(detail.puissance ? 'mbf.hazard.fini.puissance' : 'mbf.hazard.fini', { label, puissance: detail.puissance });
  }
}

const OUVRAGE_AU_TRAVAIL = { commande: 'if.ouvrageCommande', recommence: 'if.ouvrageRecommence', enRetard: 'if.ouvrageEnRetard' } as const;
function texteDeDonnee(e: Extract<EntreeDuJournal, { sorte: 'donnee' }>): string {
  const { cible, detail } = e;
  const libelle = (): string => refLabel(cible.category, { id: cible.id });
  switch (detail?.nature) {
    case undefined: return libelle();
    case 'evenementRegional': return t('if.regionalLine', { roll: detail.jet, label: detail.libelle });
    case 'rangeeCommune': return ponctuee(t('eff.tirageCommun.ligne', { roll: detail.jet, label: detail.libelle }));
    case 'employeDisparu': return t('gages.depart.escroc', { name: libelle() });
    case 'conscienceTiree': return t('gages.conscience', { name: detail.nom, roll: detail.jet, label: libelle() });
    case 'defautDeRune': {
      const noms = { objet: detail.objet, rune: cible.category === 'qualities' ? libelle() : t('rune.inconnue') };
      if (detail.moment === 'revele') return t('rune.defaut.revele', { ...noms, issue: t(`rune.defaut.${detail.issue}`), jet: detail.jet ?? 0 });
      if (detail.moment === 'reveil') return t('rune.defaut.reveil', noms);
      if (detail.moment === 'usure') return t(detail.brise ? 'rune.defaut.brise' : 'rune.defaut.degat', noms);
      return t(detail.issue === 'consumee' ? 'rune.defaut.fin.consumee' : 'rune.defaut.fin', noms);
    }
    case 'recolteSansRegion': return t('if.marcheRegionInconnue');
    case 'prixDesAlimentsSansRegion': return t('refus.prixDesAlimentsRegionInconnue');
    case 'prose': return codexLookupById(cible.category, cible.id)?.desc ?? libelle();
    case 'revele': return t('op.revele', { name: detail.nom, label: libelle() });
    case 'especeTiree': return t('crea.journal.especeTiree', { jet: detail.jet, espece: libelle() });
    case 'carriereTiree': return t('crea.journal.carriereTiree', { jet: detail.jet, carriere: libelle() });
    case 'mutationTiree': return t('crea.journal.mutationTiree', { jet: detail.jet, mutation: libelle() });
    case 'signeTire': return t('crea.journal.signeTire', { jet: detail.jet, signe: libelle() });
    case 'astreTire': return detail.demeure
      ? t('crea.journal.demeureTiree', { jet: detail.jet, demeure: refLabel('celestialHouses', { id: detail.demeure }), signe: libelle() })
      : t('crea.journal.ascendantTire', { jet: detail.jet, signe: libelle() });
    case 'talentTire': return t('crea.journal.talentTire', { jet: detail.jet, talent: refLabel(cible.category, { id: cible.id, spec: detail.spec }) });
    case 'destinee': return t('if.destineePredite', { name: detail.nom, label: libelle() });
    case 'prophetieDeDestinee': return t('instructionDestinee.prophetie', { prediction: detail.prediction });
    case 'causeDeDestinee': return t('instructionDestinee.cause', { cause: texteDeLaCause(detail) });
    case 'disciplineApprise': return t('if.disciplineApprise', { animal: detail.animal, discipline: libelle() });
    case 'disciplinePerdue': return t('if.disciplinePerdue', { animal: detail.animal, discipline: libelle() });
    case 'beteLiee': return t('if.beteLiee', { animal: detail.animal, maitre: detail.maitre, lien: libelle(), caracteristiques: caracteristiquesTirees(detail.caracteristiques) });
    case 'familierCree': return t('if.familierCree', { animal: detail.animal, maitre: detail.maitre, caracteristiques: caracteristiquesTirees(detail.caracteristiques) });
    case 'activiteOfferteAuFamilier': return t('if.activiteOfferteAuFamilier', { nom: detail.nom, activites: detail.activites.map((id) => refLabel('activities', { id })).join(', ') });
    case 'beteEnFuite': return t('if.montureEnFuite', { animal: detail.animal, proprietaire: detail.proprietaire });
    case 'beteConvalescente': return t(detail.guerie ? 'bete.guerie' : 'bete.convalescente', { animal: detail.animal });
    case 'objetAmeliore': return t('if.objetAmeliore', { name: detail.nom, objet: detail.objet, qualite: libelle() });
    case 'activiteEnAttente': return t('if.activiteEnAttente', { name: detail.nom, activite: libelle(), autres: detail.autres.join(', ') });
    case 'accueilRefuse': return t(detail.exceptions ? 'if.accueilRestreint' : 'if.nonAccueilli', { name: detail.nom });
    case 'problemeDeVehicule': return t('tf.problemeDeVehicule', { vehicule: detail.vehicule, label: libelle() });
    case 'sequelleDeMonte': return t(detail.levee ? 'mt.incidentLeve' : 'mt.incident', { mount: detail.animal, label: libelle() });
    case 'integrite': return t(`integrite.${detail.issue}`, { risque: detail.risque, jet: detail.jet, score: detail.score, total: detail.jet + detail.score, palier: detail.palier });
    case 'degagement': return t(detail.reussi ? 'integrite.degage' : 'integrite.enseveli', { dr: detail.dr, cible: detail.cible });
    case 'occupantEnMain': return t('op.occupantEnMain', { bruit: detail.bruit, objet: libelle() });
    case 'fretApporte': return t('op.fretApporte', { enc: detail.enc, cargo: libelle() });
    case 'etablissementBati': return t('eff.batir.bati', { sorte: libelle(), lieu: detail.lieu });
    case 'etablissementDetruit': return t('eff.destructions.detruit', { sorte: libelle(), lieu: detail.lieu });
    case 'ravitaillementEnPlus': return t('eff.ravitaillementEnPlus', { sorte: libelle(), lieu: detail.lieu });
    case 'perche': return t(detail.redescend ? 'ecrasement.redescend' : 'ecrasement.perche', { name: detail.nom, m: detail.hauteur });
    case 'coqueSinistree': return t('eff.sinistreDesCoques.detruite', { nom: detail.nom });
    case 'ouvrageAuTravail': return t(OUVRAGE_AU_TRAVAIL[detail.etat], { name: detail.nom, objet: libelle(), semaines: detail.semaines });
    case 'detteRemboursee': return t(detail.reste > 0 ? 'entreprise.remboursee' : 'entreprise.detteSoldee', { name: detail.nom, entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), reste: formatMoney(fromBrass(detail.reste)) });
    case 'interetPaye': return t('entreprise.interetPaye', { entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), creancier: detail.creancier });
    case 'interetMajore': return t('entreprise.interetMajore', { entreprise: libelle(), facteur: detail.facteur, creancier: detail.creancier });
    case 'entrepriseSaisie': return t('entreprise.saisie', { entreprise: libelle(), creancier: detail.creancier });
    case 'interetMultiplie': return t('entreprise.interetMultiplie', { entreprise: libelle(), facteur: detail.facteur, creancier: detail.creancier });
    case 'niveauPerdu': return t(detail.suspendu ? 'entreprise.niveauSuspendu' : 'entreprise.niveauPerdu', { entreprise: libelle() });
    case 'detteReduite': return t(detail.reste > 0 ? 'entreprise.detteReduite' : 'entreprise.detteEffacee', { entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), reste: formatMoney(fromBrass(detail.reste)) });
    case 'entrepriseRachetee': return t(detail.nom === undefined ? 'entreprise.rachetee' : 'etablissement.rachete', { entreprise: libelle(), nom: detail.nom ?? '', montant: formatMoney(fromBrass(detail.montant)) });
    case 'marquePosee': return t(detail.compte === undefined ? 'marque.posee' : 'marque.comptee', { sorte: libelle(), marque: detail.marque, compte: detail.compte ?? '' });
    case 'gensAbsents': return t('marque.absents', { sorte: libelle(), marque: detail.marque, n: detail.n });
    case 'rival': return t(`entreprise.rival.${detail.etat}`, { sorte: libelle(), lieu: detail.lieu, niveau: detail.niveau });
    case 'gensDuRival': return t(`entreprise.rival.${detail.geste}`, { sorte: libelle(), marque: detail.marque, n: detail.n });
    case 'consacre': return t(`entreprise.consacre.${detail.quoi}`, { entreprise: libelle(), a: detail.a });
    case 'bienDEntreprise': return t(`entreprise.bien.${detail.fait}`, { entreprise: libelle(), bien: detail.bien }) + (detail.par ? t('entreprise.bien.par', { par: detail.par }) : '.');
    case 'biensPerdus': return t('entreprise.biensPerdus', { entreprise: libelle(), n: detail.n });
    case 'gensPromus': return t('marque.promus', { sorte: libelle(), marque: detail.marque, n: detail.n });
    case 'marqueLevee': return t(detail.reste === undefined ? 'marque.levee' : 'marque.reduite', { sorte: libelle(), marque: detail.marque, perdus: detail.perdus ?? '', reste: detail.reste ?? '' });
    case 'exploitationReglee': return t('exploitation.reglee', { sorte: libelle(), gains: formatMoney(fromBrass(detail.gains)), charges: formatMoney(fromBrass(detail.charges)) })
      + (detail.part ? t('exploitation.part', { part: formatMoney(fromBrass(detail.part)) }) : '') + (detail.impaye ? t('exploitation.impaye', { impaye: formatMoney(fromBrass(detail.impaye)) }) : '');
    case 'detention': {
      const sujet = { nom: detail.nom, lieu: detail.lieu };
      if (detail.jours !== undefined) return t(`justice.detention.${detail.geole}.jours`, { ...sujet, jours: detail.jours });
      return detail.amende !== undefined ? t(`justice.detention.${detail.geole}.amende`, { ...sujet, montant: formatMoney(fromBrass(detail.amende)) }) : t(`justice.detention.${detail.geole}.aVie`, sujet);
    }
    case 'liberation': return t('justice.liberation', { nom: detail.nom, lieu: detail.lieu });
    case 'horsLaLoi': return t('justice.horsLaLoi', { nom: detail.nom, lieu: detail.lieu });
    case 'acquittement': return t('justice.acquittement', { nom: detail.nom });
    case 'mandat': return t('justice.mandat', { nom: detail.nom, lieu: detail.lieu, montant: formatMoney(fromBrass(detail.montant)) });
    case 'condamnation': return t('justice.condamnation', { nom: detail.nom, gravite: libelleDeValeur(graviteSchema, detail.gravite).toLowerCase() });
    case 'contact': return t(`contact.${detail.fait}`, {
      nom: detail.nom, sorte: libelle(), lieu: detail.lieu,
      service: libelleDeValeur(serviceDuContactSchema, detail.service).toLowerCase(), relation: libelleDeValeur(relationDuContactSchema, detail.relation).toLowerCase(),
    });
    case 'renseignement': return t(`renseignement.${detail.fait}`, { nom: detail.nom, cible: detail.cible, fait: libelle() });
    case 'expert': return t('journal.expert', { nom: detail.nom, expert: detail.expert, metier: detail.metier });
    case 'adhesion': return t(`adhesion.${detail.fait}`, { nom: detail.nom, sorte: libelle(), lieu: detail.lieu });
    case 'quota': return t(detail.paye ? 'adhesion.quotaPaye' : 'adhesion.quotaDu', { nom: detail.nom, sorte: libelle(), montant: formatMoney(fromBrass(detail.montant)) });
    case 'creancierChange': return t('entreprise.creancierChange', { entreprise: libelle(), ancien: detail.ancien, creancier: detail.creancier });
    case 'statutDeSource': return t(detail.source === undefined ? 'entreprise.statutDesSources' : 'entreprise.statutDeSource', { entreprise: libelle(), source: detail.source ?? '', standing: avecSigne(detail.standing) });
    case 'sourceInventee': return t('entreprise.sourceInventee', { entreprise: libelle(), source: detail.source });
    case 'modDeGain': return t('entreprise.modDeGainPose', { entreprise: libelle(), mod: avecSigne(detail.mod) });
    case 'interetManque': return t('entreprise.interetManque', { entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), creancier: detail.creancier, impayes: detail.impayes });
    case 'diviniteTiree': return detail.devots.length
      ? t('op.tirageDeDivinite', { dieu: libelle(), devots: detail.devots.join(', ') })
      : t('op.tirageDeDivinite.sansDevot', { dieu: libelle() });
    case 'meteoEnMer': return texteDeLaMeteoEnMer(detail);
    case 'ventDuFleuve': return texteDuVentDuFleuve(detail);
    case 'reperes': return detail.phare
      ? t('sv.orientationAuPhare', { dr: avecSigne(detail.dr), signal: libelleDeValeur(signalDuPortSchema, detail.phare.signal), bonus: detail.phare.dr, repere: detail.repere })
      : t('sv.orientation', { dr: avecSigne(detail.dr), repere: detail.repere });
    case 'zoneDeMer': return t('sv.zoneDeMer', { zone: detail.zone, dr: avecSigne(detail.dr), repere: detail.repere });
    case 'caleSurchargee': return t('port.overloaded', { pct: detail.pct, label: detail.palier, m: detail.m, dr: detail.dr });
    case 'changementDeCap': return detail.cote ? t('sv.courseChange', { side: t(`bord.${detail.cote}`), desc: detail.rangee }) : t(detail.dejaCompte ? 'sv.courseChangeDejaCompte' : 'sv.courseChangeSansDerive', { desc: detail.rangee });
    case 'maladresse': return t('journal.maladresse', { name: detail.nom, jet: detail.jet, effet: detail.libelle });
    case 'evenementDuHeros': return t('if.eventLine', { name: detail.nom, label: libelle() });
    case 'aleaDeBataille': return texteDeLAlea(detail, libelle());
    case 'modDeLaPeriode': {
      const event = libelleDeLEvenement(detail.rangee);
      if (detail.meilleurDeDeux) return t('if.eventRevenueMeilleur', { event });
      return detail.sur === 'revenus' ? t('if.eventRevenue', { event, pct: avecSigne(detail.pct) }) : t('if.eventBankPct', { event, pct: detail.pct });
    }
    case 'rencontreDuJour': return t(detail.survenue ? 'tf.rencontreSurvenue' : 'tf.sansRencontre');
    default: { const jamais: never = detail; return jamais; }
  }
}

/** La phrase de la météo du jour en mer `meteo`, le vent venant de `ventDe` au cap `cap` : le journal et l'écran du voyage. */
export function texteDeLaMeteoEnMer({ meteo, ventDe, cap }: { meteo: SeaWeather; ventDe: WindDirection; cap: WindDirection }): string {
  return t('sv.weatherOfDay', { weather: seaWeatherLabel(meteo, catalogueDu({})), from: ventDe, heading: cap });
}

/** La phrase du vent du jour sur le fleuve, de force `force` (id de `windForces`) et de direction `direction` : le journal
 *  et l'écran du voyage. */
export function texteDuVentDuFleuve({ force, direction }: { force: string; direction: RiverWindDirId }): string {
  const dir = t(direction === 'arriere' ? 'fleuve.ventArriere' : direction === 'cote' ? 'fleuve.ventDeCote' : 'fleuve.ventContraire');
  return t('fleuve.ventDuJour', { force: riverForceLabel(force, catalogueDu({})), dir });
}

/** LE ton d'une entrée : celui du camp que vise un fait, différé ou non (`tonDuFait`), neutre pour une donnée,
 *  pour un dé, pour un tirage, pour une Blessure critique, pour un Critique de coque, pour un Critique de Structure, pour
 *  un Effondrement, pour une chute de passerelle, pour une qualité jugée, pour une Faveur, pour un échange de ravitaillement, pour une op
 *  sans objet, pour une conséquence perdue, pour une narration, pour des nouvelles apprises, pour une zone, pour un geste, pour un jalon de flux, pour une piste, pour une étape de Sort et pour le Round d'un Test étendu qui tient ; l'échec du
 *  groupe pour la méfiance d'un marchand, le verdict d'un Test d'équipage, et pour un Test étendu rompu ou échoué. */
export function tonDeLEntree(e: EntreeDuJournal): RecapTone {
  switch (e.sorte) {
    case 'fait': case 'differe': return tonDuFait(e.fait);
    case 'plaie': case 'revelation': return 'neutre';
    case 'donnee': case 'jet': case 'opposition': case 'de': case 'dePose': case 'lotDeDes': case 'tirages': case 'usageDeSeance': case 'coup': case 'incantation': case 'focalisation': case 'fiasco': case 'critique': case 'critiqueDeNavire': case 'critiqueDeStructure':
    case 'effondrementDeStructure': case 'chuteDeLaPasserelle': case 'tour': case 'grappin': case 'qualiteJugee': case 'repasDuTalent': case 'alliePerdu': case 'ravitaillementEchange': case 'etatDuLieu': case 'enfant': case 'faveur': case 'sansObjet': case 'refus': case 'sommeilDeRune': case 'consequencePerdue': case 'narration': case 'nouvelles': case 'zone': case 'geste': case 'jalon': case 'compte': case 'piste': case 'etapeDuSort': return 'neutre';
    case 'chirurgie': return 'neutre';
    case 'etendu': return e.echoue ? 'echec' : 'neutre';
    case 'testDEquipage': return e.reussi ? 'reussite' : 'echec';
    case 'jetCache': return 'neutre';
    case 'mefiance': case 'recolteVide': return 'echec';
  }
}

/** Le fragment « pendant <durée> » d'une durée bornée, vide sans durée ou pour une pose récurrente. */
const fragmentPendant = (d?: DureeDuFait): string => (!d || 'parRound' in d ? '' : t('penitences' in d ? 'op.frag.jusquALEcheance' : 'op.frag.pendant', { dureeTxt: texteDeDuree(d), echeance: texteDeDuree(d) }));

/** Le fragment d'une durée bornée, en Rounds ou à l'horloge. */
export function texteDeDuree(d: Exclude<DureeDuFait, { parRound: number }>): string {
  if ('rencontre' in d) return t('op.frag.finDeRencontre');
  if ('penitences' in d) return jusquAuxPenitences(d.penitences);
  if ('minutes' in d) {
    const min = d.minutes;
    if (min >= MINUTES_PER_DAY) {
      const jours = Math.round(min / MINUTES_PER_DAY);
      return t('op.frag.jours', { n: jours, s: pluriel(jours) });
    }
    const heures = Math.round(min / 60);
    return min >= 60 ? t('op.frag.heures', { n: heures, s: pluriel(heures) }) : t('op.frag.minutes', { n: min });
  }
  return t('op.frag.plafondDeRounds', { n: d.rounds, s: d.rounds > 1 ? 's' : '' });
}

/** Le fragment de la source d'un fait, vide sans elle. */
const fragmentDeSource = (source: string | undefined): string => (source ? t('op.frag.source', { src: source }) : '');

function texteDEtat(f: FaitDEtat, name: string, source: string | undefined): string {
  const cond = conditionLabel(f.id);
  const d = f.duree;
  if (f.porte) {
    const src = f.porte.src ? refLabel(f.porte.src.category, { id: f.porte.src.id }) : t('cond.derivedSrcFallback');
    if (f.valeur <= 0) return t('cond.derivedLoss', { name, cond, src });
    return t('cond.derivedGain', { name, cond, src, duree: d && !('parRound' in d) ? ` (${texteDeDuree(d)})` : '' });
  }
  if (f.verrouLeve) return t('cond.lockReleased', { name, cond });
  const src = fragmentDeSource(source);
  if (f.valeur < 0) return t('op.etatRetire', { name, what: f.tous ? t('op.etatsTous') : t('op.etatsCertains', { n: -f.valeur }), cond, src });
  if (d && 'parRound' in d) return t('op.etatParRound', { name, v: d.parRound, cond, src: nomDeSource({ label: source }) });
  const v = f.valeur;
  if (d) return t('op.etatTemporaire', { name, v, cond, roundsTxt: texteDeDuree(d), src });
  return t('op.etat', { name, v, cond, src });
}

function texteDesBlessures(f: FaitDeBlessures, name: string, source: string | undefined): string {
  if (f.valeur === 0) return t('op.soinNul', { name });
  if (f.valeur > 0) return t(f.vol ? 'op.volDeVie' : 'op.soin', { name, n: f.valeur, s: pluriel(f.valeur) });
  const m = f.mitigation;
  const mitig = m == null ? '' : m === 'sans' ? t('op.frag.sansAttenuation')
    : ` (${m.pa === 'touches' ? t('op.frag.paTouches') : t('op.frag.paIgnores')}, ${m.be === 'deduit' ? t('op.frag.beDeduit') : t('op.frag.beIgnore')})`;
  return t('op.blessures', { name, n: -f.valeur, s: pluriel(f.valeur), mitig, src: fragmentDeSource(source) });
}

/** L'effet d'une séquelle, dérivé des ops de sa fiche : pénalités chiffrées regroupées par valeur, puis effets structurels
 *  (Mouvement, main, sens) ; vide si la fiche n'en déclare aucun. */
function effetDeLaFiche(fiche: string): string {
  const parMod = new Map<number, string[]>();
  const autres: string[] = [];
  for (const o of traumaFicheById(fiche).ops ?? []) {
    if (o.op === 'charMod') parMod.set(o.mod, [...(parMod.get(o.mod) ?? []), CHAR_LABELS[o.characteristic]]);
    else if (o.op === 'skillMod') parMod.set(o.mod, [...(parMod.get(o.mod) ?? []), refLabel('skills', o.skill)]);
    else if (o.op === 'moveScale') autres.push(t('tra.effetMouvement'));
    else if (o.op === 'maxWeaponHands') autres.push(t('tra.effetUneMain'));
    else if (o.op === 'senseLoss' && (o.sense === 'vue' || o.sense === 'ouie')) autres.push(t(o.sense === 'vue' ? 'tra.effetVue' : 'tra.effetOuie'));
  }
  const chiffres = [...parMod].map(([mod, noms]) => t('tra.effetMod', { n: avecSigne(mod), noms: noms.join(', ') }));
  return [...chiffres, ...autres].join(' · ');
}

/** Le libellé de ce qu'un fait de séquelle nomme : sa fiche, ou la marque de son critique. */
export const libelleDuTraumatisme = (x: FaitDeSequelle['fiches'][number]): string =>
  ('marque' in x ? x.marque : libelleDeSequelle(traumaFicheById(x.fiche)));

/** La phrase d'une étape de convalescence. LDB 18 l.204, l.222, l.231 ; CRB 038 l.240 */
function texteDeConvalescence(e: EtapeDeConvalescence, de: Record<'name' | 'label' | 'loc', string>): string {
  switch (e.etape) {
    case 'remission': return t(e.crb ? 'tra.remissionCrb' : 'tra.remission', de);
    case 'reduite': return t('tra.fractureSet', de);
    case 'raccourcie': return t('tra.recoveryShortened', { ...de, jours: e.jours, s: pluriel(e.jours), reste: e.reste });
    case 'diagnostiquee': return t('tra.tornDiagnosed', { ...de, reste: e.reste, s: pluriel(e.reste) });
    case 'soinManque': return t('tra.treatFailed', de);
  }
}

/** La phrase d'une pose de séquelles, ses fiches jointes, chacune précédée de ses unités au-delà d'une ; d'une escalade,
 *  la séquelle atteinte, son effet et ce qui l'atteint (LDB 18 l.251, l.273, l.277). */
function texteDeSequelle(f: FaitDeSequelle, name: string): string {
  const loc = locationLabel(f.localisation, f.forme);
  if ('convalescence' in f) return texteDeConvalescence(f.convalescence, { name, label: libelleDuTraumatisme(f.fiches[0]), loc });
  if (f.valeur < 0) return t('tra.recovered', { name, label: listeEt(f.fiches.map(libelleDuTraumatisme)), loc });
  if (!('cumul' in f && f.cumul)) {
    const label = listeEt(f.fiches.map((x) => `${'unites' in x && x.unites > 1 ? t('op.sequelle.unites', { n: x.unites }) : ''}${libelleDuTraumatisme(x)}`));
    return t('op.sequelle', { name, label, loc });
  }
  const [{ fiche: atteinte }] = f.fiches;
  const fiche = traumaFicheById(atteinte);
  const source = traumaFicheById(f.cumul.de);
  const label = source.cumul?.portee === 'localisation' ? t('tra.locSuffix', { label: libelleDeSequelle(fiche), loc }) : libelleDeSequelle(fiche);
  const effet = effetDeLaFiche(atteinte);
  return t(effet ? 'tra.cumulEscalated' : 'tra.cumulEscalatedPlain', { name, count: f.cumul.nombre, source: libelleDeSequelle(source), label, effet });
}

const TEXTE_DE_PRIVATION = {
  faim: { tombe: 'prov.starving', aggrave: 'prov.wasting', sort: 'prov.fedAgain' },
  soif: { tombe: 'prov.parched', aggrave: 'prov.dehydrating', sort: 'prov.quenched' },
  froid: { tombe: 'exp.shivers', aggrave: 'exp.frozen' },
  chaleur: { tombe: 'exp.heatstruck', aggrave: 'exp.overwhelmed' },
  air: { tombe: 'suff.noAir', souffle: 'suff.holding', roundsAvantMort: 'suff.countdown' },
} satisfies Record<'faim' | 'soif', Record<'tombe' | 'aggrave' | 'sort', MsgKey>> & Record<'froid' | 'chaleur', Record<'tombe' | 'aggrave', MsgKey>>
  & Record<'air', Record<'tombe' | 'souffle' | 'roundsAvantMort', MsgKey>> & Record<Extract<FaitApplique, { genre: 'privation' }>['besoin'], object>;

/** Les dés d'un jet, nommés sans compte pour un seul. */
const nomDesDes = (d: Extract<EntreeDuJournal, { sorte: 'dePose' }>['des']): string => `${d.n > 1 ? d.n : ''}d${d.sides}`;

/** La phrase d'une Exposition : les heures avant la mort, sa pénalité, ou le Désavantage qu'elle impose au régime du cœur 5e. LDB 18 l.330, l.334 ;
 *  CRB 037 l.57-59 */
function texteDExposition(f: Extract<FaitApplique, { genre: 'privation'; besoin: 'froid' | 'chaleur' }>, name: string): string {
  if ('heuresAvantMort' in f) return t('exp.heuresAvantMort', { name, heures: f.heuresAvantMort });
  if (f.desavantage) {
    const cause = t(f.besoin === 'froid' ? 'exp.labelFroid' : 'exp.labelChaleur');
    return t('exp.desavantage', { name, cause, tests: f.aggrave ? t('exp.tousLesTests') : exposureFirstFailChars(f.besoin) });
  }
  const textes = TEXTE_DE_PRIVATION[f.besoin];
  return f.aggrave
    ? t(textes.aggrave, { name, caracs: SECOND_FAIL[f.besoin].map((k) => CHAR_LABELS[k]).join('/') })
    : t(textes.tombe, { name, caracs: exposureFirstFailChars(f.besoin) });
}

/** La phrase d'une privation d'air : privé d'air, le souffle qui reste, ou les Rounds avant la mort. LDB 18 l.344-346 */
function texteDuManqueDAir(f: Extract<FaitApplique, { genre: 'privation'; besoin: 'air' }>, name: string): string {
  const textes = TEXTE_DE_PRIVATION.air;
  if ('souffle' in f) return t(textes.souffle, { name, s: f.souffle });
  if ('roundsAvantMort' in f) return t(textes.roundsAvantMort, { name, n: f.roundsAvantMort });
  return t(textes.tombe, { name });
}

/** La phrase d'une maladie par son issue. LDB 20 l.10-14, l.176, l.200 ; EDOC 08 l.122 */
function texteDeMaladie(f: Extract<FaitApplique, { genre: 'maladie' }>, name: string): string {
  const disease = refLabel('maladies', { id: f.id });
  switch (f.issue) {
    case 'perteLocalisee': return t(f.perdue ? 'journal.maladie.perteLocalisee.perdue' : 'journal.maladie.perteLocalisee', { name, disease, echecs: f.echecs, localisation: locationLabel(f.localisation) });
    case 'aggravee': case 'muee': return t(`journal.maladie.${f.issue}`, { name, disease, vers: refLabel('maladies', { id: f.vers }) });
    case 'incisee': return t('journal.maladie.incisee', { name, disease, symptome: refLabel('symptoms', { id: f.symptome }) });
    default: return t(`journal.maladie.${f.issue}`, { name, disease });
  }
}

/** La phrase d'une Durée de maladie allongée, raccourcie ou inchangée. EDOC 08 l.122 ; LDB 41 l.84 ; LDB 20 l.200 */
function texteDeDureeDeMaladie(f: FaitDeDureeDeMaladie, name: string): string {
  const disease = refLabel('maladies', { id: f.id });
  if (f.valeur > 0) return t('dz.persists', { name, disease, days: f.valeur });
  if (f.valeur < 0) return t('rest.diseaseShortened', { name, disease, days: -f.valeur, s: pluriel(-f.valeur) });
  return t('rest.diseaseUnchanged', { name, disease });
}

/** La phrase d'un Test de Résistance à l'alcool raté : les échecs et leur pénalité, puis la rangée du Tableau d'Ivresse
 *  tirée, son texte lu au Codex (AGENTS.md règle 5), son libellé sans texte ; ou celle du dessoûlage et de son délai.
 *  LDB 09 l.475, l.485 ; CRB 028 l.212 */
function texteDIvresse(f: FaitDIvresse, name: string): string {
  if (f.valeur === -1) return t('drunk.soberUp', { name, duree: texteDeDuree(f.duree) });
  const ivre = f.ivre === undefined ? undefined : rangeeDIvresse(f.ivre);
  const etat = ivre && t('drunk.isDrunk', { name, desc: ivre.desc ?? ivre.label });
  if (f.valeur === 0) return garanti(etat, f.ivre, 'rangée d’un Ivre');
  const parMalus = new Map<number, CharKey[]>();
  for (const key of CHAR_KEYS) if (f.malus[key]) parMalus.set(f.malus[key], [...(parMalus.get(f.malus[key]) ?? []), key]);
  const malus = [...parMalus].map(([n, keys]) => t('drunk.malus', { malus: avecSigne(n), caracteristiques: listeEt(keys.map((k) => charAbr(k, catalogueDuProcessus()))) })).join('');
  const echecs = t('drunk.failedTest', { name, n: f.total, malus });
  return etat ? `${echecs} ${etat}` : echecs;
}

/** La phrase d'un objet tenu par l'issue d'un fait d'objet ; `null` : un objet sauvé par son dé, que sa rangée dit. */
const TEXTE_DE_L_OBJET_TENU = {
  usee: 'journal.objet.usee', brisee: 'journal.objet.brisee', lachee: 'journal.objet.lachee', perdue: 'journal.objet.perdue',
  intacte: 'journal.objet.intacte', epargnee: 'journal.objet.epargnee', sauvee: null, imperdable: 'journal.objet.imperdable',
  bloquee: 'journal.objet.bloquee', debloquee: 'journal.objet.debloquee',
} as const satisfies Record<IssueDObjet, MsgKey | null>;

/** La phrase d'un fait d'objet : la pièce d'armure par sa Localisation, l'objet tenu par son nom ; `null` pour un objet
 *  sauvé par son dé. */
function texteDObjet(f: FaitDObjet, name: string): string | null {
  if (surUnePieceDArmure(f)) return t(`journal.objet.armure.${f.issue}`, { name, lieu: locationLabel(f.objet.armure, f.forme) });
  const objet = f.objet.nom;
  switch (f.issue) {
    case 'identifiee': return t(f.magie ? 'journal.objet.identifiee.magie' : 'journal.objet.identifiee', { name, objet });
    case 'evaluee': return f.estimation
      ? t('journal.objet.evaluee', { name, objet, estimation: texteDeLEstimation(f.estimation) })
      : t('journal.objet.evaluee.sansPrix', { name, objet });
    case 'menacee': return t('journal.objet.menacee', { name, objet, lieu: locationLabel(f.lieu) });
    case 'magique': return t('journal.objet.magique', { name, objet });
    case 'sansAura': return t('journal.objet.sansAura', { name, objet });
    case 'dressageJuge': return f.dressages.length
      ? t('journal.objet.dressageJuge', { name, objet, dressages: f.dressages.map((d) => refLabel('traits', d)).join(', ') })
      : t('journal.objet.dressageJuge.aucun', { name, objet });
    case 'meprise': return f.soupcons
      ? t('journal.objet.meprise.soupcons', { name, objet, soupcons: texteDesSoupcons(f.soupcons) })
      : t('journal.objet.meprise', { name, objet });
    case 'bien': return t('journal.objet.bien', { name, objet });
    case 'mal': return t('journal.objet.mal', { name, objet });
    case 'non': return t('journal.objet.non', { name, objet });
    case 'reparee': return f.pa === undefined ? t('mf.reparationFaite', { name, objet }) : t('journal.objet.reparee', { name, objet, n: f.pa });
    case 'ajustee':
      if (f.pa === undefined) return t('mf.ajustementFait', { name, objet });
      if (f.reste !== undefined) return t('journal.objet.ajustement', { name, objet, n: f.pa, reste: f.reste });
      return f.pour === undefined ? t('journal.objet.ajustee', { name, objet }) : t('journal.objet.ajustee.pour', { name, objet, pour: f.pour });
    default: {
      const cle = TEXTE_DE_L_OBJET_TENU[f.issue];
      return cle && t(cle, { name, objet });
    }
  }
}

/** L'estimation d'une Évaluation : sa valeur, ou sa fourchette. LDB 59 l.41 */
export const texteDeLEstimation = ({ min, max }: { min: number; max: number }): string =>
  (min === max ? argent(min) : t('mf.fourchetteDEstimation', { min: argent(min), max: argent(max) }));

/** Les Particularités soupçonnées `soupcons`, citées et énumérées. */
export const texteDesSoupcons = (soupcons: readonly { id: string }[]): string =>
  listeEt(soupcons.map((q) => t('codex.guillemets', { nom: refLabel('qualities', q) })));

/** La phrase d'une désignation : l'option d'un emplacement de carrière, le Sort d'un composant lié, la personne désignée
 *  par ce qui applique son lot. LDB 09 l.34-44 ; LDB 46 l.113 ; VDM 10 l.327 */
function texteDeDesignation(d: Extract<FaitApplique, { genre: 'designation' }>['designe'], name: string, source: string | undefined): string {
  switch (d.quoi) {
    case 'creneau': return t('journal.designation.creneau', { name, label: 'competence' in d ? refLabel('skills', d.competence) : refLabel('talents', d.talent) });
    case 'composant': return t('journal.designation.composant', { name, objet: d.objet.nom, spell: refLabel('spells', d.sort) });
    case 'domaine': return t('journal.designation.domaine', { name, objet: d.objet.nom, domaine: refLabel('domains', d.domaine) });
    case 'personne': return t('journal.designation.personne', { name, personne: d.personne.nom, src: nomDeSource({ label: source }) });
    case 'nom': return t('journal.designation.nom', { name, nom: d.nom });
  }
}

/** Ce qui s'est acquis, par son seul nom. */
export function nomDeLAcquis(a: Acquis): string {
  switch (a.quoi) {
    case 'caracteristique': return CHAR_LABELS[a.caracteristique.id];
    case 'competence': return refLabel('skills', a.competence);
    case 'talent': case 'talentQuitte': return refLabel('talents', a.talent);
    case 'sort': return refLabel('spells', a.sort);
    case 'main': return t('ecran.bilan.main');
    case 'maitrise': case 'palier': return a.objet.nom;
    case 'carriere': case 'passage': return a.carriere.nom;
  }
}

/** La phrase d'une progression acquise, dite hors carrière quand le fait le porte. LDB 07 l.91-148 ; LDB 46 l.14-20 ;
 *  ACE 12 l.55 ; CRB 038 l.280 ; LDB 73 l.19, l.23 */
function texteDAcquis(f: Extract<FaitApplique, { genre: 'acquis' }>, name: string): string {
  const hors = f.horsCarriere ? t('journal.acquis.horsCarriere') : '';
  const a = f.acquis;
  switch (a.quoi) {
    case 'caracteristique': return t('journal.acquis.caracteristique', { name, what: nomDeLAcquis(a), hors });
    case 'competence': return t('journal.acquis.competence', { name, what: nomDeLAcquis(a), hors });
    case 'talent': return t('journal.acquis.talent', { name, label: nomDeLAcquis(a), hors, offerts: a.sortsOfferts ? t('pf.sortsOfferts', { n: a.sortsOfferts, s: pluriel(a.sortsOfferts) }) : '' });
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
function texteDuFait(f: FaitApplique, name: string, lot?: SourceDuFait): string | null {
  if (!GENRE_AVEC_LIGNE[f.genre]) return null;
  const source = lot && libelleDeLaSource(lot);
  switch (f.genre) {
    case 'blessures': return texteDesBlessures(f, name, source);
    case 'avantage':
      if (f.valeur < 0) return f.total === 0 ? libelleDeLUnite('faitToutPerdu', { name }, f.unite) : libelleDeLUnite('faitPerdu', { name, n: -f.valeur, s: pluriel(-f.valeur), total: f.total }, f.unite);
      return f.complete ? libelleDeLUnite('faitComplete', { name, n: f.total }, f.unite) : libelleDeLUnite('faitGain', { name, n: f.valeur, s: pluriel(f.valeur) }, f.unite);
    case 'etat': return texteDEtat(f, name, source);
    case 'corruption':
      if ('contre' in f) return t('journal.corruption.ecartee', { name });
      return f.valeur <= 0
        ? t('op.corruptionRetiree', { name, delta: f.valeur, s: pluriel(f.valeur), total: f.total })
        : t('op.corruptionAjoutee', { name, amount: f.valeur, s: pluriel(f.valeur), total: f.total });
    case 'argent': {
      const montant = argentEnMots(fromBrass(Math.abs(f.valeur)));
      // LDB 22 l.36
      if (f.pct !== undefined) return t('if.purseLoss', { name, pct: f.pct, money: montant });
      return t('op.argent', { name, sens: f.valeur > 0 ? t('op.argent.gagne') : t('op.argent.perd'), montant, src: nomDeSource({ label: source }) });
    }
    case 'standing': return t(f.raison ? `journal.standing.${f.raison}` : f.valeur > 0 ? 'trainDeVie.regagne' : 'trainDeVie.perdu', { name, statut: libelleDuStatut(f.statut) });
    case 'niveauDeCarriere': return t(`journal.niveauDeCarriere.${f.raison}`, { name, level: f.niveau });
    case 'trainDeVie': return t('trainDeVie.manque', { name, cost: formatMoney(fromBrass(-f.valeur)) });
    case 'gages': return f.depart ? t(`gages.depart.${f.depart}`, { name }) : f.valeur === 0 ? t('gages.impayes', { name }) : t('gages.payes', { name, cost: formatMoney(fromBrass(f.valeur)) });
    case 'logement': return f.depart ? t('logement.depart', { name }) : t(`logement.paye.${f.prise}`, { name, cost: formatMoney(fromBrass(-f.valeur)) });
    case 'mort': return t(`journal.mort.${f.cause}`, { name, src: nomDeSource({ label: source }) });
    case 'mortSuspendue': return t('journal.mortSuspendue', { name });
    case 'presence': return t(`journal.presence.${f.raison}`, { name, src: nomDeSource({ label: source }) });
    case 'psychologie': {
      const src = lot?.libelle ? ` (${lot.libelle})` : '';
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
      const fragments = { name, n, s: pluriel(n), res: t(RESERVES[f.champ].libelle), src: source ? ` (${source})` : '', total: f.total };
      if (f.valeur < 0) return t('op.ressourcePerdue', fragments);
      return t('op.ressourceGagnee', { ...fragments, duree: fragmentPendant(f.duree) });
    }
    case 'peche': return t(f.valeur > 0 ? 'op.pecheAjoute' : 'op.pecheRetire', { name, n: Math.abs(f.valeur), s: pluriel(Math.abs(f.valeur)), total: f.total });
    case 'sequelle': return texteDeSequelle(f, name);
    case 'maladie': return texteDeMaladie(f, name);
    case 'mutation': {
      const note = entreeDe('mutations', f.id, catalogueDu({}))?.note;
      const params = { name, mutation: refLabel('mutations', { id: f.id }), duree: fragmentPendant(f.duree) };
      return note ? t('journal.mutation.note', { ...params, note }) : t('journal.mutation', params);
    }
    case 'monture': return t(f.valeur > 0 ? 'journal.monture.monte' : 'journal.monture.descend', { name, monture: f.monture.nom });
    case 'chute': return f.table
      ? t('journal.chute.table', { name, m: f.valeur, table: findFallTable(f.table.id, catalogueDuProcessus())?.label ?? f.table.id })
      : t('journal.chute', { name, m: f.valeur });
    case 'martyr': return t('cf.martyrEncaisse', { priest: f.pretre, name });
    case 'dureeDeMaladie': return texteDeDureeDeMaladie(f, name);
    case 'aideMedicale': return t('tra.medicalAid', { name });
    case 'ivresse': return texteDIvresse(f, name);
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
        reste: f.total !== undefined ? t('journal.possession.reste', { total: f.total }) : '', src: nomDeSource({ label: source }),
      });
    }
    case 'chargement': return t(f.total === 0 && f.valeur < 0 ? `journal.chargement.vide.${f.contenu}` : `journal.chargement.${f.contenu}.${f.valeur > 0 ? 'gain' : 'perte'}`, {
      name, n: Math.abs(f.valeur), total: f.total, objet: f.objet?.nom ?? '',
      porteur: f.porteur ? t('journal.chargement.porteur', { porteur: f.porteur.nom }) : '',
      src: source ? ` (${source})` : '',
    });
    case 'objet': return texteDObjet(f, name);
    case 'amelioration': return t('journal.amelioration', {
      name, amelioration: f.amelioration.nom, n: f.valeur > 1 ? ` ×${f.valeur}` : '', src: source ? ` (${source})` : '',
    });
    case 'jauge': {
      const valeurs = {
        name, delta: avecSigne(f.valeur), total: enScore(f.total),
        facteur: f.facteur ? t('journal.jauge.facteur', { facteur: f.facteur.nom }) : '',
        bande: f.bande ? t('journal.jauge.bande', { bande: f.bande.nom }) : '',
        src: source ? ` (${source})` : '',
      };
      return typeof f.jauge === 'string' ? t(`journal.jauge.${f.jauge}`, valeurs) : t('journal.jauge', { ...valeurs, jauge: f.jauge.nom });
    }
    case 'equipage': return t(`journal.equipage.${f.raison}`, {
      name, n: Math.abs(f.valeur), delta: avecSigne(f.valeur), effectif: f.effectif, nominal: f.nominal,
      role: f.role ? t('journal.equipage.role', { role: f.role.nom }) : '',
      solde: f.solde !== undefined ? t('journal.equipage.solde', { solde: formatMoney(fromBrass(f.solde)) }) : '',
      terme: f.jusqua === undefined ? t('journal.equipage.jusquAuPort') : t('journal.equipage.jusquAu', { date: jourImperial(toDate(f.jusqua)) }),
    });
    case 'designation': return texteDeDesignation(f.designe, name, source);
    case 'acquis': return texteDAcquis(f, name);
    case 'activites': return t('if.activitesDeLaPeriode', { name, n: avecSigne(f.valeur), event: nomDeSource({ label: source }) });
    case 'px': return t('op.px', { name, sens: f.valeur > 0 ? t('op.argent.gagne') : t('op.argent.perd'), n: Math.abs(f.valeur), src: nomDeSource({ label: source }) });
    case 'ouvrage': {
      const label = 'ouvrage' in f ? nomDeLObjetOuvre(f.ouvrage) : refLabel('activities', f.activite);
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
      const essai = garanti(activiteDeMecenat(catalogueDu({}))?.tests?.[0], f.depot, 'Test de retrait du Mécénat');
      return t('journal.depot.pose.mecenat', { name, montant, test: libelleDuSujet({ teste: designeDe(essai), difficulte: essai.difficulty ?? DIFFICULTE_PAR_DEFAUT }) });
    }
    case 'effet': {
      const duree = fragmentPendant(f.duree);
      if ('effetActif' in f) {
        const effet = libelleDeLaSource(f.effetActif);
        return f.valeur === 0 ? t('journal.effet.prolonge', { name, effet, duree }) : t(f.demeure ? 'journal.effet.finPartielle' : 'journal.effet.fin', { name, effet });
      }
      if (f.arme && f.op.op === 'poserDesQualites' && f.op.qualites?.length)
        return t('journal.effet.qualites', { name, arme: f.arme.nom, qualites: f.op.qualites.map((q) => qualityRefLabel(q, catalogueDu({}))).join(', '), duree, src: nomDeSource({ label: source }) });
      const effet = f.valeur === -1 ? humanizeLevee(f.op) : humanizeOp(f.envers && f.op.op === 'grantPsychTrait' ? { ...f.op, cible: undefined } : f.op);
      const src = nomDeSource({ label: source });
      if (f.op.op === 'gardeDesCommandements') return t('journal.effet.garde', { name, src, duree, effet: gardeDite(f.op.flow, f.envers?.nom ?? null, catalogueDu({})) });
      const envers = f.envers ? t('journal.effet.envers', { envers: f.envers.nom }) : '';
      const lieu = f.lieu ? t('journal.effet.lieu', { lieu: f.lieu.nom }) : '';
      return f.arme ? t('journal.effet.arme', { name, effet, arme: f.arme.nom, duree, src }) : t('journal.effet', { name, effet, envers, lieu, duree, src });
    }
    default: return null;
  }
}
