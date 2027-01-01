/** Le rédacteur des refus (`RaisonDuRefus`) : le texte d'un refus est celui de la clé `refus.<motif>`, qu'une valeur du
 *  motif précise au besoin (`cleDuRefus`), ses trous remplis par les champs du motif (`trousDuRefus`). #6853 */
import { DATASET_DU_TENU } from '../../engine/acquisitionTalents';
import type { FermetureDuJet, QuoiRefuse, RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { formatImperial, formatJourImperial, MINUTES_PER_DAY } from '../../engine/clock';
import { estActeDuCorps } from '../../engine/healing';
import { ventDuDomaine } from '../../engine/canauxDeMagie';
import { uniteDElan } from '../../engine/elan';
import { argentEnMots, libelleDuStatut } from '../../engine/money';
import { libelleDePsy } from '../../engine/psych/ciblage';
import { CHAR_LABELS, locationLabel } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { careerLabelFor, groupesLabel, libelleDeLaCible, ouListe, refLabel, testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { reserveVarieeSchema } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { acteDeDeverrouillageSchema } from '../../data/schemas/grammaire/valeurs/difficulte';
import { availabilitySchema, porteeDAssautSchema, preparationSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { deElide, listeEt, pluriel, t, type MsgKey, type Trous } from '../../i18n';
import type { NomDeDonnee, PlayerText } from '../../i18n/playerText';
import { distanceEnMots, humanizeCondition } from './mots/conditions';
import { humanizeSansObjet } from './mots/sansObjet';
import { libelleDeLEvenement } from './mots/noms';

/** Le refus de chaque motif. */
type RefusParMotif = { [R in RaisonDuRefus as R['motif']]: R };
/** Le refus du motif `M`. */
export type RefusDuMotif<M extends keyof RefusParMotif> = RefusParMotif[M];

/** Les motifs que leur texte `refus.<motif>` dit seul : chaque champ est un nom ou un nombre, chaque trou du texte porte
 *  le nom d'un champ. */
type MotifEnClair = { [M in keyof RefusParMotif]:
  `refus.${M}` extends infer K extends MsgKey
    ? [RefusParMotif[M][Exclude<keyof RefusParMotif[M], 'motif'>]] extends [NomDeDonnee | number]
      ? [Trous<K>] extends [keyof RefusParMotif[M]] ? M : never
      : never
    : never }[keyof RefusParMotif];

/** Les motifs dont `trousDuRefus` rédige les trous par un `case` : une référence à résoudre, un montant, une raison
 *  emboîtée, un identifiant adressé à l'auteur. @internal */
export type MotifRedige = Exclude<keyof RefusParMotif, MotifEnClair>;

/** Les motifs `M` laissés sans `case`, tous les motifs en clair et eux seuls. */
type SansCase<M extends MotifEnClair> = [MotifEnClair] extends [M] ? M : 'un motif en clair a un case';

/** La clé du Talent de Prière que nomme un refus. LDB 10 l.109, l.623 */
const CLE_DU_TALENT_DE_PRIERE = {
  beni: 'cf.talentBeni',
  invocation: 'cf.talentInvocation',
} as const satisfies Record<RefusDuMotif<'talentDePriereManquant'>['talent'], MsgKey>;

/** La clé de la réparation fluviale que personne ne peut tenter. */
const CLE_DE_LA_REPARATION = {
  greement: 'step.riverRepair',
  breche: 'step.fleuveReparationDeBreche',
} as const satisfies Record<RefusDuMotif<'reparationNonTentable'>['reparation'], MsgKey>;

/** Ce que nomme un refus de tentative, sous le catalogue : le Test d'une Compétence ou d'une Caractéristique, ou une
 *  action. */
function quoiRefuse(quoi: QuoiRefuse, cat: Catalogue): PlayerText {
  return 'action' in quoi ? t('refus.quoiAction', { action: quoi.action }) : t('refus.quoiTest', { de: deElide(testSkillLabel(quoi, cat)) });
}

/** Le Test que nomme `quoi` demande-t-il une Compétence avancée ? LDB 09 l.30 */
const competenceAApprendre = (quoi: QuoiRefuse, cat: Catalogue): boolean =>
  'skill' in quoi && quoi.skill !== undefined && entreeDe('skills', quoi.skill.id, cat)?.acces === 'avancee';

/** Ce qu'une progression refusée visait, sous le catalogue : une Caractéristique, une Compétence ou un Talent. */
function cibleDeProgression(quoi: RefusDuMotif<'progressionRefusee'>['quoi'], cat: Catalogue): string {
  if ('talent' in quoi) return refLabel('talents', quoi.talent, undefined, cat);
  return quoi.kind === 'caracteristique' ? CHAR_LABELS[quoi.char] : refLabel('skills', quoi.competence, undefined, cat);
}

/** Les Vents qui canaliseraient le sort que `r` empêche de focaliser, nommés ; aucun d'un sort sans Domaine. */
function ventRefuse(r: RefusDuMotif<'noFocusSkill'>, cat: Catalogue) {
  return r.canaux?.map((d) => ventDuDomaine(d, cat)).join(', ');
}

/** La clé du texte d'un refus, seul endroit qui la compose : `refus.<motif>`, ou `refus.<motif>.<valeur>` quand une valeur
 *  du motif choisit le texte. */
function cleDuRefus(r: RaisonDuRefus, cat: Catalogue): MsgKey {
  switch (r.motif) {
    case 'nonTentable': return r.qui === null ? (competenceAApprendre(r.quoi, cat) ? 'refus.nonTentable.aApprendre' : 'refus.nonTentable.personne') : r.source ? 'refus.nonTentable.source' : 'refus.nonTentable';
    case 'pose': return `refus.pose.${r.pose}`;
    case 'jetFerme': return `refus.jetFerme.${r.fermeture}`;
    case 'rienATraiter': return estActeDuCorps(r.acte) ? `refus.rienATraiter.${r.acte}` : 'refus.rienATraiter';
    case 'pasAvecLeGroupe': return r.geste ? `refus.pasAvecLeGroupe.${r.geste}` : 'refus.pasAvecLeGroupe';
    case 'binomeAuBouclier': return r.tientLeBouclier ? 'refus.binomeAuBouclier.tientLeBouclier' : 'refus.binomeAuBouclier.couvert';
    case 'defenseNonGagnee': return `refus.defenseNonGagnee.${r.geste}`;
    case 'elanInsuffisant': return `refus.elanInsuffisant.${uniteDElan(cat)}`;
    case 'noFocusSkill': return ventRefuse(r, cat) ? 'refus.noFocusSkill.vent' : 'refus.noFocusSkill';
    case 'plafondDElan': case 'reglesVerrouilleesEnCombat': return `refus.${r.motif}.${uniteDElan(cat)}`;
    case 'nEntrePas': return `refus.nEntrePas.${r.entree}`;
    case 'gesteFerme': return `refus.gesteFerme.${r.jusqua ?? 'culte'}`;
    case 'doseDejaPrise': return `refus.doseDejaPrise.${r.periode}`;
    case 'preparationRequise': return `refus.preparationRequise.${r.prerequis}`;
    case 'offreAbsente': return r.action === null ? 'refus.offreAbsente.sansNom' : 'refus.offreAbsente';
    case 'mouvementInsuffisant': return `refus.mouvementInsuffisant.${r.geste}`;
    case 'testSansAction': return `refus.testSansAction.${r.test}`;
    case 'aucunChemin': return r.etage === null ? 'refus.aucunChemin' : 'refus.aucunChemin.etage';
    case 'choixAFaire': return `refus.choixAFaire.${r.choix}`;
    case 'poseEnDouble': return `refus.poseEnDouble.${r.pose}`;
    case 'sortDejaActif': return r.uneFois ? `refus.sortDejaActif.${r.uneFois}` : 'refus.sortDejaActif';
    case 'detourneDeLaCible': return r.averti ? 'refus.detourneDeLaCible.averti' : 'refus.detourneDeLaCible';
    case 'cibleInattaquable': return r.sort ? 'refus.cibleInattaquable.sort' : 'refus.cibleInattaquable';
    case 'creationInachevee': return `refus.creationInachevee.${r.reste}`;
    case 'magieEndormie': return r.raison === null ? 'refus.magieEndormie' : 'refus.magieEndormie.raison';
    case 'competencesDEspece': return r.plus3 ? 'refus.competencesDEspece' : 'refus.competencesDEspece.a5';
    case 'augmentationsDeCarriere': case 'augmentationsDeCaracteristiques': case 'destinEtResilience': return r.actuel > r.n ? `refus.${r.motif}.trop` : `refus.${r.motif}`;
    default: return `refus.${r.motif}`;
  }
}

/** Ce que les trous du texte d'un refus reçoivent. Un motif sans `case` donne ses champs tels quels (`MotifEnClair`). */
function trousDuRefus(r: RaisonDuRefus, cat: Catalogue): Parameters<typeof t>[1] {
  switch (r.motif) {
    case 'nonTentable': return { ...(r.qui !== null && { qui: r.qui }), quoi: quoiRefuse(r.quoi, cat), ...(r.source && { source: r.source }) };
    case 'armureInterditeLa': return { qui: r.qui, lieux: r.lieux.map((l) => locationLabel(l)).join(', '), source: r.source };
    case 'attaqueInterdite': return { qui: r.qui, portee: libelleDeValeur(porteeDAssautSchema, r.portee), source: r.source };
    case 'reparationNonTentable': return { reparation: t(CLE_DE_LA_REPARATION[r.reparation]) };
    case 'pose': return { navire: r.navire };
    case 'manoeuvreEnDelai': return { manoeuvre: r.manoeuvre, quand: formatImperial(r.minute, cat) };
    case 'manoeuvreFermee': return { manoeuvre: r.manoeuvre, condition: humanizeCondition(r.condition, [], false, cat, t('codex.qui.porteur')) };
    case 'jetFerme': case 'pasAvecLeGroupe': case 'defenseNonGagnee': case 'poseEnDouble': return {};
    case 'conditionDeLancement': return { sort: refLabel('spells', r.sort, undefined, cat), condition: humanizeCondition(r.condition, [], false, cat) };
    case 'conditionDOptionNonTenue': return { condition: humanizeCondition(r.condition, [], false, cat) };
    case 'binomeAuBouclier': return { bouclier: r.bouclier };
    case 'elanInsuffisant': return { cout: r.cout, qui: r.qui, avantage: r.avantage };
    case 'bordeeNoArc': return { navire: r.navire, cote: t(`bord.${r.cote}`) };
    case 'tirHorsArc': return { arme: r.arme, cote: t(`bord.${r.cote}`) };
    case 'gesteOffertFerme': return { quand: formatImperial(r.rouvre, cat) };
    case 'bourseInsuffisante': return { cout: argentEnMots(r.cout) };
    case 'coffreInsuffisant': return { objet: refLabel('trappings', r.objet, undefined, cat), n: r.n, stock: r.stock };
    case 'charNeedsMentor': return { qui: r.qui, quoi: cibleDeProgression(r.quoi, cat) };
    case 'progressionRefusee': return { qui: r.qui, quoi: cibleDeProgression(r.quoi, cat), raison: humanizeRefus(r.raison, cat) };
    case 'careerRefused': case 'designateRefused': return { qui: r.qui, raison: humanizeRefus(r.raison, cat) };
    case 'repartitionDesPoints': case 'sellRefused': case 'barterRefused': case 'craftRefused': case 'orderRefused': return { raison: humanizeRefus(r.raison, cat) };
    case 'choixAFaire': case 'creationInachevee': return {};
    case 'reussiteSansObjet': return { sansObjet: humanizeSansObjet(r.sansObjet, r.qui, cat), activite: r.activite };
    case 'possessionRequiseManquante': return { qui: r.qui, objets: ouListe(r.objets.map((o) => refLabel('trappings', o, undefined, cat))) };
    case 'incomeBlocked': return { qui: r.qui, evenement: libelleDeLEvenement(r.evenement, cat) };
    case 'sourceInterdite': return { source: r.source, evenement: libelleDeLEvenement(r.evenement, cat) };
    case 'apportHorsBourse': case 'craftMaterialsKo': case 'bourseDuPayeurInsuffisante':
      return { qui: r.qui, cout: argentEnMots(r.cout) };
    case 'orderTooExpensive': case 'apportHorsRichesse': case 'apportAuDela': return { cout: argentEnMots(r.cout) };
    case 'objetAuDelaDuPlafond': return { cout: argentEnMots(r.cout), plafond: argentEnMots(r.plafond) };
    case 'apportMinimal': return { minimum: argentEnMots(r.minimum) };
    case 'sommeAChoisir': return { min: argentEnMots(r.min), max: argentEnMots(r.max) };
    case 'mecenatMin': return { min: argentEnMots(r.min) };
    case 'outilManquant': return { qui: r.qui, objet: refLabel('trappings', r.objet, undefined, cat) };
    case 'equipementInconnu': case 'artefactSansTarif': case 'inventionSansRecette': case 'ouvrageHorsDuRegistre': case 'artefactSansCeGroupe': return { objet: refLabel('trappings', r.objet, undefined, cat) };
    case 'sansRancuneDeSang': return { qui: r.qui, qualite: refLabel('qualities', r.qualite, undefined, cat) };
    case 'qualiteInadmise': case 'qualiteDejaLa': case 'runeHorsForme': return { qualite: refLabel('qualities', r.qualite, undefined, cat) };
    case 'membresTropCharges': return { membres: r.membres.map((m) => t('refus.membresTropCharges.membre', m)).join(', ') };
    case 'reserveInsuffisante': return { qui: r.qui, reserve: libelleDeValeur(reserveVarieeSchema, r.reserve), n: r.n, stock: r.stock };
    case 'orderInShops': return { objet: r.objet, disponibilite: libelleDeValeur(availabilitySchema, r.disponibilite) };
    case 'rituelNoFormula': return { sort: refLabel('spells', r.sort, undefined, cat) };
    case 'composantRequis': return { qui: r.qui, sort: refLabel('spells', r.sort, undefined, cat) };
    case 'composantTropCher': return { sort: refLabel('spells', r.sort, undefined, cat), cout: argentEnMots(r.cout) };
    case 'ecartDeTailleImpayable': case 'ecartDeTailleIrremboursable': return { objet: r.objet, cout: argentEnMots(r.cout) };
    case 'contrepartieInsolvable': return { compagnie: r.compagnie, montant: argentEnMots(r.montant) };
    case 'sortsDuMaitreAtteints': return { qui: r.qui, n: r.n, s: pluriel(r.n) };
    case 'augmentationsDeCarriere': case 'augmentationsDeCaracteristiques': case 'destinEtResilience': { const reste = Math.abs(r.n - r.actuel); return { reste, s: pluriel(reste) }; }
    case 'dotationsDuNiveauSuivant': return { n: r.n, s: pluriel(r.n), actuel: r.actuel };
    case 'competencePrise': return { competence: refLabel('skills', r.competence, undefined, cat), raison: humanizeRefus(r.raison, cat) };
    case 'refuseDInteragir': return { qui: r.qui, psychologie: r.source ?? libelleDePsy(r.psychologie!.id, undefined, undefined, cat) };
    case 'ordreRefuse': return { compagnie: r.compagnie, raison: humanizeRefus(r.raison, cat) };
    case 'leveeRecrueRefusee': return { faction: r.faction, raison: humanizeRefus(r.raison, cat) };
    case 'politiqueButs': return { faction: r.faction, valeur: r.valeur, raison: humanizeRefus(r.raison, cat) };
    case 'departRecrueRefusee': return { lieu: r.lieu, compagnie: r.compagnie, raison: humanizeRefus(r.raison, cat) };
    case 'budgetDeLaRecrue': return { carriere: careerLabelFor({ career: r.carriere.id }, cat), raison: humanizeRefus(r.raison, cat) };
    case 'advancedSkillOutOfCareer': case 'skillNotAcquirable': return { qui: r.qui, competence: refLabel('skills', r.competence, undefined, cat) };
    case 'sansOutils': case 'sansAtelier': return { qui: r.qui, metier: refLabel('skills', r.metier, undefined, cat) };
    case 'metierHorsDeLOuvrage': return { qui: r.qui, objet: refLabel('trappings', r.objet, undefined, cat), metiers: r.metiers.map((m) => refLabel('skills', m, undefined, cat)).join(', ') };
    case 'objetReserveAuxGroupes': return { objet: r.objet, groupes: groupesLabel(r.groupes, cat) };
    case 'matiereManquante': return { objet: refLabel('trappings', r.objet, undefined, cat), matiere: refLabel('trappings', r.matiere, undefined, cat), qui: r.qui };
    case 'objetManquant': return { qui: r.qui, objet: refLabel('trappings', r.objet, undefined, cat) };
    case 'composantManquant': return {
      qui: r.qui, objet: refLabel('trappings', r.objet, undefined, cat), n: r.unites, s: pluriel(r.unites),
      creatures: r.creatures.map((c) => refLabel('creatures', { id: c }, undefined, cat)).join(t('refus.composantManquant.ou')),
    };
    case 'preparationPerimee': return { objet: r.objet, preparation: libelleDeValeur(preparationSchema, r.preparation) };
    case 'preparationSansCompetence': return { objet: r.objet, competence: refLabel('skills', r.competence, undefined, cat) };
    case 'talentOutOfCareer': case 'talentNonApprenable': case 'talentManquant': case 'ouvrageHorsDuTalent': return { qui: r.qui, talent: refLabel('talents', r.talent, undefined, cat) };
    case 'maxiAtteint': case 'utilisationDuTalent': case 'utilisationDuTalentTire': case 'talentCarriereSansSpec':
    case 'talentCarriereAbsent': case 'talentCarriereNonCouvert': return { talent: refLabel('talents', r.talent, undefined, cat) };
    case 'budgetInvalide': return { px: r.px, or: r.argent.gold, argent: r.argent.silver, cuivre: r.argent.brass };
    case 'editionHorsCoeur': return { edition: r.edition, coeur: r.coeur };
    case 'niveauHorsCarriere': return { carriere: careerLabelFor({ career: r.carriere.id }, cat), niveau: r.niveau };
    case 'planHorsCarriere': return { plan: refLabel('plansDeCarriere', r.plan, undefined, cat), carriere: careerLabelFor({ career: r.carriere.id }, cat) };
    case 'especeSansCarriere': return { espece: refLabel('especes', r.espece, undefined, cat), carriere: careerLabelFor({ career: r.carriere.id }, cat) };
    case 'especeRefusee': return { faction: refLabel('factions', r.faction, undefined, cat), espece: refLabel('especes', r.espece, undefined, cat) };
    case 'francTireurRefuse': return { faction: refLabel('factions', r.faction, undefined, cat), nom: refLabel('creatures', r.creature, undefined, cat) };
    case 'aucuneEspeceAdmise': return { faction: refLabel('factions', r.faction, undefined, cat), carriere: careerLabelFor({ career: r.carriere.id }, cat) };
    case 'effectifComplet': return { faction: refLabel('factions', r.faction, undefined, cat), max: r.max };
    case 'aucuneEspece': return { carriere: careerLabelFor({ career: r.carriere.id }, cat) };
    case 'noFocusSkill': return { qui: r.qui, vent: ventRefuse(r, cat) ?? '' };
    case 'offreAbsente': return r.action === null ? {} : { action: typeof r.action === 'string' ? r.action : refLabel('actions', r.action, undefined, cat) };
    case 'piedATerreRequis': return { action: refLabel('actions', r.action, undefined, cat) };
    case 'mouvementInsuffisant': return { qui: r.qui, cout: distanceEnMots(r.cout, r.echelle) };
    case 'testSansAction': case 'nEntrePas': return { qui: r.qui };
    case 'aucunChemin': return { x: r.x, y: r.y, ...(r.etage !== null && { etage: r.etage }) };
    case 'propInerte': return { objet: r.objet ?? t('store.propInerteFallback') };
    case 'toutTrouve': return { objet: r.objet ?? t('store.searchedFallback') };
    case 'fretInsuffisant': return { cargo: refLabel('cargoes', r.cargo, undefined, cat), n: r.n, stock: r.stock };
    case 'posteNonTenu': return { poste: refLabel('activities', r.poste, undefined, cat) };
    case 'ordresAttendus': case 'siegeDistant': return { sieges: r.sieges.join(', ') };
    case 'pointsManquants': return { car: CHAR_LABELS[r.car] };
    case 'pointsSousLeMinimum': return { car: CHAR_LABELS[r.car], min: r.min };
    case 'pointsAuDelaDuMaximum': return { car: CHAR_LABELS[r.car], max: r.max };
    case 'detourneDeLaCible': return { qui: r.qui, cible: r.cible };
    case 'stateLockFlee': return { qui: r.qui, etat: refLabel('etats', r.etat, undefined, cat) };
    case 'componentArcaneOnly': case 'horsListes': case 'horsImprimes': case 'sansApprenti': case 'projectileSansCible': case 'sansLigneDeVue': case 'sansObjetVise': case 'sortDeDeuxLanceurs': case 'sansPorteVisee': case 'cibleHorsDesBetes': case 'rituelNonAppris': case 'rituelNonJouable': case 'rituelEnCombat': case 'sortHorsCommande':
      return { sort: refLabel('spells', r.sort, undefined, cat) };
    case 'rituelSansZone': return { qui: r.qui, sort: refLabel('spells', r.sort, undefined, cat), zone: refLabel('spells', r.zone, undefined, cat) };
    case 'rituelBeteDejaLiee': case 'rituelBeteSansTrait': return { animal: r.animal, trait: refLabel('traits', r.trait, undefined, cat) };
    case 'traitContraireAuFamilier': return { trait: refLabel('traits', r.trait, undefined, cat), familier: refLabel('creatures', r.creature, undefined, cat) };
    case 'componentAlreadyBound': return { objet: r.objet, sort: refLabel('spells', r.sort, undefined, cat) };
    case 'domaineNonPratique': return { qui: r.qui, domaine: refLabel('domains', r.domaine, undefined, cat) };
    case 'quota': return { sort: refLabel('spells', r.sort, undefined, cat), liste: r.liste, n: r.n };
    case 'cibleInattaquable': return { qui: r.qui, ...(r.sort && { sort: refLabel('spells', r.sort, undefined, cat) }) };
    case 'corpsConsacre': case 'sortDejaActif': case 'sortDejaConnu': case 'rituelSansBete': case 'rituelSansFamilier': case 'rituelDUnFamilier': case 'rituelHorsDomaine': case 'rituelSansCreature': case 'rituelSansPortail': case 'rituelSansVies': case 'rituelPrealableManque': case 'sortInapprenable': case 'sortInconnuDuMaitre': case 'sortOublie': case 'grimoireRefuse': case 'grimoireMainsPrises': case 'supportSansCeSort': case 'spellUnknown':
      return { qui: r.qui, sort: refLabel('spells', r.sort, undefined, cat) };
    case 'sortHorsDePortee': case 'zoneHorsDePortee': return { sort: refLabel('spells', r.sort, undefined, cat), portee: distanceEnMots(r.portee, r.echelle) };
    case 'magieEndormie': return { objet: r.objet, ...(r.raison !== null && { raison: libelleDeLaCible(r.raison, cat) }) };
    case 'enCombat': case 'horsCombat': return { effet: libelleEffet(r.effet) };
    case 'regleEteinte': return { regle: refLabel('reglesOptionnelles', r.regle, undefined, cat) };
    case 'leveeAuPlafond':
    case 'poseurAbsent': case 'factionDejaPrise': case 'factionSansDepart': case 'factionSansEspece':
      return { faction: refLabel('factions', r.faction, undefined, cat) };
    case 'statutTropBas': return { statut: libelleDuStatut(r.statut) };
    case 'siegeDUneAutreClasse': return { classes: r.classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(', ') };
    case 'travailFini': return { travail: refLabel('massBattleTravaux', r.travail, undefined, cat) };
    case 'equipeComplete': return { travail: refLabel('massBattleTravaux', r.travail, undefined, cat), places: r.places };
    case 'posteRefuseDeServir': return { poste: t(`tour.poste.${r.poste}`) };
    case 'roleSansTitulaire': case 'roleSansSolde': case 'aucunABord': case 'roleHorsDuProfil': return { role: refLabel('crewRoles', r.role, undefined, cat) };
    case 'maladieDejaPortee': return { qui: r.qui, maladie: refLabel('maladies', r.maladie, undefined, cat) };
    case 'sorteDAmbitionFermee': return { sorte: refLabel('sortesDAmbition', r.sorte, undefined, cat) };
    case 'sansNiveau': case 'autreSorte': case 'etablissementSansCredit': return { sorte: refLabel('lieuxServices', r.sorte, undefined, cat) };
    case 'talentDePriereManquant': return { qui: r.qui, talent: t(CLE_DU_TALENT_DE_PRIERE[r.talent]) };
    case 'ventAbsent': return { qui: r.qui, sort: refLabel('spells', r.sort, undefined, cat), domaine: refLabel('domains', r.domaine, undefined, cat) };
    case 'talentSuspendu': return { qui: r.qui, talent: refLabel('talents', r.talent, undefined, cat) };
    case 'talentRetireParLePeche':
      return { culte: refLabel('gods', r.culte, undefined, cat), qui: r.qui, talent: t(CLE_DU_TALENT_DE_PRIERE[r.talent]), peche: r.peche, seuil: r.seuil };
    case 'gesteFerme': return { qui: r.qui, culte: refLabel('gods', r.culte, undefined, cat) };
    case 'rienATraiter': return estActeDuCorps(r.acte) ? {} : { acte: refLabel('etats', { id: r.acte }, undefined, cat) };
    case 'verrouParActe': case 'verrouJusquALaFinDeLaRencontre': return { acte: libelleDeValeur(acteDeDeverrouillageSchema, r.acte) };
    case 'verrouDeLEtat': {
      const raison = entreeDe('etats', r.etat.id, cat)?.lockedReason;
      return { raison: raison != null ? dataLabel(raison) : humanizeRefus({ motif: 'etatVerrouille' }, cat) };
    }
    case 'verrouDUnPassif': return { par: libelleDeLaCible(r.par, cat), etat: refLabel('etats', r.etat, undefined, cat) };
    case 'determinationSansFenetre':
      return { etat: refLabel('etats', r.etat, undefined, cat), source: libelleDeLaCible(r.source, cat) };
    case 'intrigueTropTot': return { date: formatImperial(r.a, cat) };
    case 'bourseSousPlancher': return { plancher: argentEnMots(r.plancher) };
    case 'venteAuLieuDAchat': case 'venteSansAcheteur':
      return { cargaison: refLabel('cargoes', r.cargaison, undefined, cat), jour: formatJourImperial(r.jour * MINUTES_PER_DAY, cat) };
    case 'bradageRefuse': case 'dumpRefused': case 'carburantHorsVente': case 'cargaisonIllicite': return { cargaison: refLabel('cargoes', r.cargaison, undefined, cat) };
    case 'sansMaterielDeBord': return { objet: refLabel('trappings', r.objet, undefined, cat) };
    case 'vivreHorsVente': return { vivre: refLabel(entreeDe('siegeEngines', r.vivre.id, cat) ? 'siegeEngines' : 'trappings', r.vivre, undefined, cat) };
    case 'upgradeRequires': case 'upgradeSupports':
      return { amelioration: refLabel('navalTraits', r.amelioration, undefined, cat), autre: refLabel('navalTraits', r.autre, undefined, cat) };
    case 'upgradeIsTrait': case 'upgradeNoPrice': case 'upgradeEmbedded': case 'upgradeNeedsShipyard':
      return { amelioration: refLabel('navalTraits', r.amelioration, undefined, cat) };
    case 'challengerAbsent': case 'adversaireAbsent': case 'equipeSansCoequipier': case 'coequipierHorsEquipe':
      return { jeu: refLabel('tavernGames', r.jeu, undefined, cat) };
    case 'coequipierSansProfil': return { jeu: refLabel('tavernGames', r.jeu, undefined, cat), profil: refLabel('creatures', r.profil, undefined, cat) };
    case 'carrierePrealable': return { carrieres: ouListe(r.carrieres.map((id) => refLabel('careers', { id }, undefined, cat))) };
    case 'parcoursSansTalent': return { talent: refLabel('talents', r.talent, undefined, cat) };
    case 'protectionInterdite': return { qui: r.qui, par: libelleDeLaCible(r.par, cat) };
    case 'carriereAProlonger': return { carriere: refLabel('careers', r.carriere, undefined, cat), niveau: r.niveau };
    case 'incompatible': return { avec: refLabel(DATASET_DU_TENU[r.avec.type], r.avec, undefined, cat) };
    case 'conditionsManquantes': return { texte: r.texte, manque: r.manque.map((c) => humanizeCondition(c, [], true, cat)).join(t('refus.conditionsManquantes.puis')) };
    case 'plafondDeFocalisation': return { domaine: refLabel('domains', r.domaine, undefined, cat), n: r.augmentations };
    case 'prevDomain': return { domain: refLabel('domains', r.domain, undefined, cat), augmentations: r.augmentations ? t('refus.prevDomain.augmentations', { advances: r.advances, augmentations: r.augmentations }) : '', known: r.known, sorts: r.sorts };
    case 'herosInconnu': case 'lanceurAbsent': case 'cibleAbsente': case 'sortAbsent': case 'medecinAbsent':
    case 'documentInconnu': case 'entiteAbsente': case 'sceneInconnue': case 'marchandAbsent':
    case 'lieuInconnu': case 'compagnieInconnue': case 'factionInconnue': case 'etablissementInconnu':
    case 'rencontreInconnue': case 'rencontreEnLice': case 'adversaireAttendu': case 'adversaireSansEmplacement': case 'regleOptionnelleInconnue':
    case 'ficheInconnue': case 'pretireInconnu': case 'actionInconnue':
    case 'rangeeInconnue': case 'indiceInconnu': case 'jeuInconnu':
    case 'carriereInconnue': case 'especeInconnue': case 'enginInconnu': case 'vehiculeInconnu':
      return { id: r.id };
    case 'equipeSansPoste': case 'leveeFactionInconnue': case 'leveeProfilInconnu': case 'politiqueInconnue': case 'politiqueSansRepli': case 'politiqueCondition': case 'leveeRythmeNonEntier': case 'leveePlafondNonEntier': case 'scenarioPoidsNonEntier':
    case 'reponseActiviteInconnue': case 'reponseProfilInconnu': case 'routeSansPlateau':
    case 'plateauDeRouteAbsent': case 'routeSansRencontre': case 'sceneDeLieuAbsente': case 'sceneSansRencontre': case 'enceinteSansAssaut':
    case 'departProfilInconnu': case 'ambitionInconnue': case 'ambitionPersonnelle': case 'ambitionSansOrdres':
      return r;
    case 'parcoursNiveauInconnu': case 'parcoursCarriereAProlonger': case 'parcoursTalentsHorsParcours': case 'parcoursCompetencesHorsParcours':
    case 'parcoursTalentNonOffert': case 'parcoursCompetenceSansEmplacement': case 'parcoursDotationSansEmplacement':
    case 'parcoursDotationHorsValeurs': case 'ficheEspeceInconnue': case 'ficheVarianteNonOfferte': case 'ficheOptionNonOfferte': case 'ficheCaracteristiqueInexistante': case 'ficheTalentAuDelaDuMaxi': case 'ficheTalentInterditALEspece': case 'ficheTalentIncompatible':
    case 'baremePosteFixe': case 'baremeHorsFourchette': case 'ordresPoids':
      return r;
    case 'valeurNonConforme': return { id: r.id, valeur: r.valeur };
    case 'gabaritsRefuses': return { id: r.id, fautes: r.fautes.join(' ') };
    case 'membreHorsReserve': return { id: r.id, compagnie: r.compagnie };
    case 'autreEtape': return { vise: r.vise, etape: r.etape, id: r.id, attendu: t(`cascade.attend.${r.attendu}`) };
    case 'pasCetteInteraction': return { etape: r.etape, id: r.id, attendu: t(`cascade.attend.${r.attendu}`), sert: t(`cascade.attend.${r.sert}`) };
    case 'paliersDeVictoireNonCroissants': return { rapports: r.rapports.join(', ') };
    case 'choixInconnu': return { cle: r.cle, etape: r.etape, voies: r.voies.join(', ') };
    case 'plafondDElan': return { n: r.n };
    case 'reglesVerrouilleesEnCombat': case 'preparationRequise': return {};
    case 'doseDejaPrise': return { qui: r.qui, objet: r.objet };
    case 'consommableSansObjet': return { raison: humanizeSansObjet(r.sansObjet, r.qui, cat), objet: r.objet };
    case 'combattantsSansPlace': return { qui: listeEt(r.qui) };
    case 'postedCannot': return { qui: r.qui.join(', '), action: r.action };
    case 'bourseDuHerosInsuffisante': return { qui: r.qui, cout: argentEnMots(r.cout) };
    default: { r.motif satisfies SansCase<typeof r.motif>; return r; }
  }
}

/** La phrase joueur d'un refus, `null` sans refus : la rédaction UNIQUE que lisent le journal de l'hôte et les chaînes du
 *  canal IHM. */
export function humanizeRefus(r: RaisonDuRefus, cat?: Catalogue): PlayerText;
export function humanizeRefus(r: RaisonDuRefus | null, cat?: Catalogue): PlayerText | null;
export function humanizeRefus(r: RaisonDuRefus | null, cat: Catalogue = catalogueDuProcessus()): PlayerText | null {
  return r && t(cleDuRefus(r, cat), trousDuRefus(r, cat));
}

/** Ce qui ferme un verbe du cycle de jet (`FermetureDuJet`), en mots du joueur. */
export const libelleDeLaFermeture = (fermeture: FermetureDuJet): PlayerText => humanizeRefus({ motif: 'jetFerme', fermeture });
