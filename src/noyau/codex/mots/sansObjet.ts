/** Pourquoi un effet serait sans objet, en mots. */
import type { MotifDeRefusDeRecuperation } from '../../../engine/rest';
import type { PlayerText } from '../../../i18n/playerText';
import { t } from '../../../i18n';
import type { RaisonSansObjet } from '../../../engine/ops/sansObjet';
import type { FaitDeDureeDeMaladie } from '../../../engine/faits';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { refLabel } from '../../../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { HIT_LOCATION_LABELS, locationLabel } from '../../../engine/types';
import { libelleDeLEntite, libelleDuFacteur } from './noms';
import { garanti } from '../../../lib/garanti';
import { findSeaHazard } from '../../../engine/seaPerils';
import { assertNever } from './nombres';
import { estContinue } from '../../../geometry/grid';

/** Le fragment qui dit pourquoi le repos ne rend aucune Blessure (`refusDeRecuperation`) : seul lecteur de
 *  `rest.refus.*`, que lisent le journal (`humanizeSansObjet`) et l'écran du repos (`hote/ecran/`). */
export const fragmentDeRecuperation = (motif: MotifDeRefusDeRecuperation): PlayerText => t(`rest.refus.${motif}`);

/** La phrase qu'une rune répète, à la suite de son alerte. DPG 34 l.271 */
const phraseRetenue = (phrase: PlayerText | undefined): string => (phrase === undefined ? '' : t('sansObjet.phraseRetenue', { phrase }));

/** La phrase joueur de la raison pour laquelle une op, un Effet, un événement tiré ou une étape est resté sans objet sur
 *  son sujet `name` (`RaisonSansObjet`) : la table UNIQUE que lisent le journal de l'hôte et les verdicts du noyau, patron
 *  de `humanizeRefus` ; une Durée de maladie inchangée n'y passe qu'aux verdicts, le journal la rédigeant par son fait
 *  (`texteDeDureeDeMaladie`, `hote/recitDuCoup.ts`). */
export function humanizeSansObjet(r: RaisonSansObjet | FaitDeDureeDeMaladie, name: PlayerText, cat: Catalogue = catalogueDuProcessus()): string {
  if ('genre' in r) return t('rest.diseaseUnchanged', { name, disease: refLabel('maladies', { id: r.id }, undefined, cat) });
  return 'motif' in r ? sansObjetDuFlux(r, name, cat) : sansObjetDeLOp(r, name, cat);
}

/** La phrase d'une op restée sans objet (`humanizeSansObjet`). */
function sansObjetDeLOp(r: Extract<RaisonSansObjet, { op: string }>, name: PlayerText, cat: Catalogue): string {
  const psych = (id: string) => refLabel('psychologies', { id }, undefined, cat);
  switch (r.op) {
    case 'removeCondition': return r.etat ? t('op.sansPionDEtatARetirer', { name, cond: refLabel('etats', { id: r.etat }, undefined, cat) }) : t('op.sansEtatARetirer', { name });
    case 'condition': return t(r.magieSeule ? 'op.etatReserveALaMagie' : 'op.etatImmunise', { name, cond: refLabel('etats', { id: r.etat }, undefined, cat) });
    case 'indiceMod': return t('op.sansIndiceAChanger', { name, trait: refLabel('traits', r.trait, undefined, cat) });
    case 'removeTrait': return t('op.sansTraitARetirer', { name, trait: refLabel('traits', r.trait, undefined, cat) });
    case 'endPsych': return r.psych ? t('op.sansPsychologieAFinir', { name, psych: psych(r.psych) }) : t('op.sansInstanceDePsychologie', { name });
    case 'beginPsych': return r.immunisePar ? t('op.psychologieImmunisee', { name, psych: psych(r.psych), etat: psych(r.immunisePar) }) : t('op.sansPsychologieAPoser', { name, psych: psych(r.psych) });
    case 'transform': return t('op.dejaDansLaForme', { name });
    case 'endTransform': return t('op.horsDeLaForme', { name });
    case 'removePsychTrait': return t('op.sansPsychologieARetirer', { name });
    case 'rollMutation': return t('op.sansCorpsAMuter', { name });
    case 'freeReroll': return t('op.relancesAuPlafond', { name });
    case 'sinMod': return t('op.sansPecheARetirer', { name });
    case 'penitenceAchevee': return t('op.sansPenitenceDue', { name });
    case 'oublierLesCauchemars': return t('op.sansCauchemarAOublier', { name });
    case 'testDActivite': return t('op.testDActiviteDejaFait', { name });
    case 'retirerLIvresse': return t('op.sansIvresseARetirer', { name });
    case 'consacrerLeCorps': return t('op.corpsDejaConsacre', { name });
    case 'ranimer': return t('op.sansMortARanimer', { name });
    case 'cureDisease': return t('op.sansMaladieAGuerir', { name });
    case 'cureCriticalWound': return t('op.sansCritiqueAGuerir', { name });
    case 'ouvrageEnCours': return t(`sansObjet.ouvrageEnCours.${r.cause}`, { name });
    case 'abregerLaFracture': return t('op.sansFractureAAbreger', { name });
    case 'reduceDiseaseDays': return t('rest.noDiseaseToBless', { name, ciblee: r.ciblee ? t('rest.fragTargeted') : '', benie: r.benie ? t('rest.fragAlreadyBlessed') : '' });
    case 'aideMedicale': return t('op.sansAideMedicaleAttendue', { name });
    case 'toilette': return t('op.sansSouillure', { name });
    case 'nourrir': return t(`sansObjet.nourrir.${r.cause}`, { name });
    case 'heal': return r.perdues ? t('op.sansSoinAApporter.exposition', { name, volet: t(`step.${r.perdues}`) }) : t('op.sansSoinAApporter', { name });
    case 'suppressSymptom': return t('op.sansInfectionATraiter', { name });
    case 'preventInfection': return t('op.sansCritiqueAPanser', { name });
    case 'convalescenceAbregee': return t('op.sansLesionAAbreger', { name });
    case 'leverLEffetDurable': return 'origine' in r
      ? t('op.sansEffetDOrigine', { name, objet: refLabel('trappings', { id: r.origine }, undefined, cat) })
      : 'sort' in r ? t('op.sansEffetDOrigine', { name, objet: refLabel('spells', { id: r.sort }, undefined, cat) })
      : t('op.sansEffetDurableALever', { name, effet: libelleDeValeur(effetDurableSchema, r.effet) });
    case 'augmentWeapon': return t('op.sansArmeAEnchanter', { name });
    case 'grantTalent': return t('op.talentAccorde.maximum', { name, talent: refLabel('talents', r.talent, undefined, cat) });
    case 'entrerEnCarriere': return t('op.carriereDejaSuivie', { name });
    case 'ouvrirLePassage': return t('op.sansPassageAOuvrir', { name });
    case 'effetDurable': return t('op.sansObjetAEnduire', { name, objet: refLabel('trappings', { id: r.objet }, undefined, cat) });
    case 'echecDExposition': return t('op.sansEchecDExposition', { name, volet: t(`step.${r.volet}`) });
    case 'damageArmour': return r.loc ? t('op.sansArmureAUser.localisation', { name, loc: HIT_LOCATION_LABELS[r.loc] }) : t(r.loc === null ? 'op.paSansLocalisation' : 'op.sansArmureAUser', { name });
    case 'suspendreLObjet': return t('op.rienASuspendre', { name });
    case 'taillerLObjet': return t('op.sansArmureARajuster', { name });
    case 'objetPerdu': case 'reparerUnObjet': case 'prixFeint': case 'horsDuMonde': case 'poserLEtatDeLObjet': case 'transformerLObjet': case 'prendreEnMain': case 'inapercu': return t('op.sansObjetVise', { name });
    case 'ap': return t('op.sansArmureARenforcer', { name });
    case 'suppressPsych': return t('op.sansPsychologieASuspendre', { name });
    case 'interruptFocus': return t('op.sansFocalisationAInterrompre', { name });
    case 'deitySkillMod': return t('op.modificateurDeCompetenceDivine.sansListe', { name });
    case 'oublierLeSort': return t(r.auHasard ? 'op.sortNonOublie.auHasard' : 'op.sortNonOublie', { name });
    case 'suppressTalents': return t('op.talentDuSortAbsent', { name });
    case 'perdreUnAcquis': return t('op.acquisAbsent', { name });
    case 'disarm': return r.fixee ? t('op.desarmementImmunise', { name, item: r.fixee.nom }) : t('op.desarmementVain', { name });
    case 'deityBan': case 'gardeDesCommandements': return t('op.interditDivin.sansDivinite', { name });
    case 'martyr': return t('op.martyrSansPretre', { name });
    case 'contractDisease': return t(`sansObjet.contagion.${r.cause}`, { name, maladie: refLabel('maladies', { id: r.maladie }, undefined, cat) });
    case 'commission': return t('eff.commissionSansPort', { label: name });
    case 'provisions': return t(r.suivi === 'vivres' ? 'eff.provisionsSansSuivi' : 'eff.eauSansSuivi');
    case 'equipage': return r.role === undefined ? t('sansObjet.equipageAuComplet', { name }) : t('sansObjet.equipageComplet', { name, role: refLabel('crewRoles', { id: r.role }, undefined, cat) });
    case 'jauge': {
      const jauge = refLabel('jauges', { id: r.jauge }, undefined, cat);
      return r.cause === 'nonTenue' ? t('sansObjet.jauge.nonTenue', { name, jauge }) : t(`sansObjet.jauge.${r.cause}`, { name, jauge, facteur: libelleDuFacteur(r.jauge, r.facteur, cat) });
    }
    case 'embuscadeDeRoute': return t('sansObjet.embuscadeSansRencontre', { name });
    case 'aLaVictoireEnRoute': return t('sansObjet.victoireSansEmbuscade', { name });
    case 'marcheDuPort': return t(r.cause === 'horsPort' ? 'sansObjet.marcheHorsPort' : 'sansObjet.marcheSansAutrePort', { name });
    case 'perilDeMer': return t('sansObjet.perilEvite', { name, peril: garanti(findSeaHazard(r.peril, cat), r.peril, 'péril en mer').label, par: r.evitePar });
    case 'navireHostile': return t('sv.hostilePasse', { label: name });
  }
  return assertNever(r);
}

/** La phrase d'un Effet, d'un événement tiré ou d'une étape resté sans objet (`humanizeSansObjet`). */
function sansObjetDuFlux(r: Extract<RaisonSansObjet, { motif: string }>, name: PlayerText, cat: Catalogue): string {
  switch (r.motif) {
    case 'dispenseDuTest': return t('sansObjet.dispenseDuTest', { name, talent: refLabel('talents', { id: r.talent }, undefined, cat) });
    case 'soinMagiqueSeul': return t('sansObjet.soinMagiqueSeul', { name });
    case 'guerisonReservee': return t('sansObjet.guerisonReservee', { name });
    case 'sansRecuperation': return t('sansObjet.sansRecuperation', { name, raison: fragmentDeRecuperation(r.cause) });
    case 'critiqueEcartee':
      if (r.cause === 'relance' || r.cause === 'visee') return t(r.cause === 'relance' ? 'cf.critiqueRelance' : 'cf.critiqueVise', { name, critique: refLabel('rangeesDeCritiqueDeCoque', { id: r.rangee }, undefined, cat) });
      if (r.cause === 'inapplicable') return 'rangee' in r
        ? t('cf.critiqueSansObjet', { name, critique: refLabel('rangeesDeCritiqueDeCoque', { id: r.rangee }, undefined, cat), par: refLabel('rangeesDeCritiqueDeCoque', { id: r.par }, undefined, cat) })
        : t('cf.localisationSansObjet', { name, loc: refLabel('localisationsDeCoque', { id: r.localisation }, undefined, cat), vers: refLabel('localisationsDeCoque', { id: r.vers }, undefined, cat) });
      if (r.cause === 'armure' || r.cause === 'localisationAbsente') return t(r.cause === 'armure' ? 'cf.critiqueIgnoreParLArmure' : 'cf.critiqueLocalisationAbsente', { name, loc: locationLabel(r.localisation, r.forme) });
      return t(r.cause === 'immunite' ? 'cf.critiqueImmunite' : r.cause === 'sansTable' ? 'cf.coqueSansCritique' : r.cause === 'equipageEpargne' ? 'cf.equipageEpargne' : r.cause === 'mortSubite' ? 'cf.critiqueMortSubite' : 'cf.critiquePremiereDuJour', { name });
    case 'vapeurPercee': return t('cf.vapeurPercee', { name, etat: refLabel('etats', { id: r.etat }, undefined, cat) });
    case 'etatEcarte': return t('cf.etatEcarteParLArmure', { name, loc: locationLabel(r.localisation, r.forme), etat: refLabel('etats', { id: r.etat }, undefined, cat) });
    case 'imparfaiteAbsorbee': return r.par ? t('sansObjet.imparfaiteEvitee', { name, source: libelleDeLEntite(r.par, cat) }) : t('cf.composanteAbsorbe', { name });
    case 'immuniteAuxSorts': return t('cf.immuniteAuxSorts', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'priereInterdite': return t('cf.priereInterdite', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortDejoue': return t('cf.sortDejoue', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortTropCourt': return t('cf.sortTropCourt', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'contactManque': return t('cf.contactManque', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortResiste': return t('cf.sortResiste', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortSousLeNi': return t('cf.resistanceALaMagieNI', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat), dr: r.dr, ni: r.ni });
    case 'souffleSansType': return t('cf.souffleSansGenre', { name });
    case 'meteoConjuree': return t('eff.meteoConjuree', { name, what: t(r.volet === 'froid' ? 'eff.protectionDuFroid' : 'rf.heat') });
    case 'sortRenonce': return t('cf.sortRenonce', { spell: name });
    case 'partDeSortSeule': return t('cf.partDeSortSeule', { spell: name });
    case 'sortDetourne': case 'sortPerdu': case 'sortPartage': case 'sortDetourneSansCible': return t(`cf.${r.motif}`, { spell: name, par: r.par });
    case 'zoneSansCible': return t('cf.zoneSansCible', { spell: name });
    case 'zoneSansPlace': return t('cf.zonePersiste', { spell: name });
    case 'invocationSansCase': return t(estContinue(r.echelle) ? 'summon.noRoom.libre' : 'summon.noRoom', { name });
    case 'invocationHorsRencontre': return t('sansObjet.invocationHorsRencontre', { name });
    case 'invocationDissipee': return t('sansObjet.invocationDissipee', { name, label: r.invoque });
    case 'voixCouverte': return t('sansObjet.voixCouverte', { name, orateur: r.orateur });
    case 'invocationSansRenfort': return t('summon.personne', { name, label: r.invoque });
    case 'intrusSignale': case 'graveurPrevenu': return t(`sansObjet.${r.motif}`, { name, objet: r.objet }) + phraseRetenue(r.phrase);
    case 'surpriseDejouee': return t('sansObjet.surpriseDejouee', { name, objet: r.objet }) + (r.nombre === undefined ? '' : t('sansObjet.surpriseDejouee.nombre', { n: r.nombre })) + phraseRetenue(r.phrase);
    case 'sansPersonneADesigner': return t('op.personneAbsente', { name });
    case 'cibleAcquiseAbsente': return t('op.cibleAcquiseAbsente', { name });
    case 'roleSansTitulaire': return t('sansObjet.roleSansTitulaire', { name, role: refLabel('crewRoles', { id: r.role }, undefined, cat) });
    case 'sansVolontaire': return t('eff.volontairesAucun', { question: name });
    case 'pillageSansCargaison': return t('sansObjet.pillageSansCargaison', { name });
    case 'passageConnu': return t('sansObjet.passageConnu', { name, peril: r.peril });
    case 'salissuresAuPire': return t('sansObjet.salissuresAuPire', { name, niveau: r.niveau });
    case 'bourseIntacte': return t('if.noPurseEvent');
    case 'etatPendantLEtape': return t('sansObjet.etatPendantLEtape', { name, etat: refLabel('etats', r.etat, undefined, cat), activite: r.activite });
    case 'sansRumeurNeuve': return t('sansObjet.sansRumeurNeuve', { name });
    case 'chuteSansDegat': return t('fall.jumpSafe', { name });
    case 'evenementDePortEcarte': return r.cause === 'relacheRefusee' ? t('sv.relacheRefusee', { label: name }) : t('sv.portTropGrand', { label: name, taille: r.tailleMax });
  }
  return assertNever(r);
}
