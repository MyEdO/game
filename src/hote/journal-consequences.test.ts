/** Le journal rédige les ops, les conséquences d’une bataille et les rapports. */
import { nomDe } from '../engine/nom';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { rangeesDeVoyage } from '../engine/travelTables.testkit';
import { libelleDuCiel } from '../engine/ciel';
import { describe, it, expect } from 'vitest';
import { entreeSansObjet, type RaisonSansObjet } from '../engine/ops/sansObjet';
import { entreeDeCompte, entreeDePiste, entreeDeConsequencePerdue, entreeDeDonnee, entreeDeJalon, type CompteDeFlux, type Piste } from '../engine/journal';
import { formatMoney, fromBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { locationLabel } from '../engine/types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../data/schemas/grammaire/valeurs/enums';
import { refLabel } from '../data';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { libelleDeLEntite, riverForceLabel, EMPTY_FLOW } from '../noyau/index';
import type { EntreeDuJournal, JalonDeFlux } from '../engine/journal';
import { redigerLEntree, texteDeLaPiste, texteDuCompte } from './journal';
import { texteDuJalon } from './recitDuJalon';
import { tonDeLEntree } from './recitDuCoup';
import type { TavernGameResult } from '../engine/tavernGame';
import type { CodexTarget } from '../engine/ruleRefs';
import { heros } from '../cobaye.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

describe('le journal rédige l’op, l’Effet, l’événement ou l’étape resté sans objet, raison par raison, en ton neutre', () => {
  /** Un péril de la collection, quel qu'il soit : sa phrase le nomme par son libellé. */
  const PERIL = garanti(catalogueDuProcessus()['sea-perils.json']?.hazards[0], 'hazards', 'un péril en mer au catalogue');
  const psych = (id: string) => refLabel('psychologies', { id });
  const RAISONS = {
    removeCondition: [[{ op: 'removeCondition' }, t('op.sansEtatARetirer', { name: 'Cobaye' })], [{ op: 'removeCondition', etat: 'sonne' }, t('op.sansPionDEtatARetirer', { name: 'Cobaye', cond: refLabel('etats', { id: 'sonne' }) })]],
    condition: [[{ op: 'condition', etat: 'sonne' }, t('op.etatImmunise', { name: 'Cobaye', cond: refLabel('etats', { id: 'sonne' }) })],
      [{ op: 'condition', etat: 'empoisonne', magieSeule: true }, t('op.etatReserveALaMagie', { name: 'Cobaye', cond: refLabel('etats', { id: 'empoisonne' }) })]],
    removeTrait: [[{ op: 'removeTrait', trait: { id: 'amphibie' } }, t('op.sansTraitARetirer', { name: 'Cobaye', trait: refLabel('traits', { id: 'amphibie' }) })]],
    indiceMod: [[{ op: 'indiceMod', trait: { id: 'demoniaque' } }, t('op.sansIndiceAChanger', { name: 'Cobaye', trait: refLabel('traits', { id: 'demoniaque' }) })]],
    endPsych: [[{ op: 'endPsych', psych: 'peur' }, t('op.sansPsychologieAFinir', { name: 'Cobaye', psych: psych('peur') })], [{ op: 'endPsych' }, t('op.sansInstanceDePsychologie', { name: 'Cobaye' })]],
    beginPsych: [
      [{ op: 'beginPsych', psych: 'peur', immunisePar: 'frenesie' }, t('op.psychologieImmunisee', { name: 'Cobaye', psych: psych('peur'), etat: psych('frenesie') })],
      [{ op: 'beginPsych', psych: 'haine' }, t('op.sansPsychologieAPoser', { name: 'Cobaye', psych: psych('haine') })],
    ],
    transform: [[{ op: 'transform' }, t('op.dejaDansLaForme', { name: 'Cobaye' })]],
    endTransform: [[{ op: 'endTransform' }, t('op.horsDeLaForme', { name: 'Cobaye' })]],
    rollMutation: [[{ op: 'rollMutation' }, t('op.sansCorpsAMuter', { name: 'Cobaye' })]],
    removePsychTrait: [[{ op: 'removePsychTrait' }, t('op.sansPsychologieARetirer', { name: 'Cobaye' })]],
    sinMod: [[{ op: 'sinMod' }, t('op.sansPecheARetirer', { name: 'Cobaye' })]],
    freeReroll: [[{ op: 'freeReroll' }, t('op.relancesAuPlafond', { name: 'Cobaye' })]],
    penitenceAchevee: [[{ op: 'penitenceAchevee' }, t('op.sansPenitenceDue', { name: 'Cobaye' })]],
    convalescenceAbregee: [[{ op: 'convalescenceAbregee' }, t('op.sansLesionAAbreger', { name: 'Cobaye' })]],
    ranimer: [[{ op: 'ranimer' }, t('op.sansMortARanimer', { name: 'Cobaye' })]],
    cureDisease: [[{ op: 'cureDisease' }, t('op.sansMaladieAGuerir', { name: 'Cobaye' })]],
    abregerLaFracture: [[{ op: 'abregerLaFracture' }, t('op.sansFractureAAbreger', { name: 'Cobaye' })]],
    cureCriticalWound: [[{ op: 'cureCriticalWound' }, t('op.sansCritiqueAGuerir', { name: 'Cobaye' })]],
    reduceDiseaseDays: [
      [{ op: 'reduceDiseaseDays' }, t('rest.noDiseaseToBless', { name: 'Cobaye', ciblee: '', benie: '' })],
      [{ op: 'reduceDiseaseDays', ciblee: true, benie: true }, t('rest.noDiseaseToBless', { name: 'Cobaye', ciblee: t('rest.fragTargeted'), benie: t('rest.fragAlreadyBlessed') })],
    ],
    ouvrageEnCours: [
      [{ op: 'ouvrageEnCours', cause: 'aucun' }, 'Cobaye n’a aucun ouvrage en cours, sans effet.'],
      [{ op: 'ouvrageEnCours', cause: 'dejaAmeliore' }, 'Cobaye : son ouvrage en cours a déjà reçu un Sort, sans effet.'],
      [{ op: 'ouvrageEnCours', cause: 'horsDeSaCible' }, 'Cobaye : ce Sort ne vise pas son ouvrage en cours, sans effet.'],
    ],
    aideMedicale: [[{ op: 'aideMedicale' }, t('op.sansAideMedicaleAttendue', { name: 'Cobaye' })]],
    toilette: [[{ op: 'toilette' }, t('op.sansSouillure', { name: 'Cobaye' })]],
    nourrir: [
      [{ op: 'nourrir', cause: 'journeeCouverte' }, 'Cobaye a déjà mangé à sa faim aujourd’hui.'],
      [{ op: 'nourrir', cause: 'enCasDeSuite' }, 'Les en-cas ne suffisent plus à Cobaye : il lui faut un vrai repas.'],
    ],
    heal: [[{ op: 'heal' }, t('op.sansSoinAApporter', { name: 'Cobaye' })]],
    preventInfection: [[{ op: 'preventInfection' }, t('op.sansCritiqueAPanser', { name: 'Cobaye' })]],
    suppressSymptom: [[{ op: 'suppressSymptom' }, t('op.sansInfectionATraiter', { name: 'Cobaye' })]],
    augmentWeapon: [[{ op: 'augmentWeapon' }, t('op.sansArmeAEnchanter', { name: 'Cobaye' })]],
    objetPerdu: [[{ op: 'objetPerdu' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    reparerUnObjet: [[{ op: 'reparerUnObjet' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    prixFeint: [[{ op: 'prixFeint' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    horsDuMonde: [[{ op: 'horsDuMonde' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    poserLEtatDeLObjet: [[{ op: 'poserLEtatDeLObjet' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    transformerLObjet: [[{ op: 'transformerLObjet' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    prendreEnMain: [[{ op: 'prendreEnMain' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    inapercu: [[{ op: 'inapercu' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    grantTalent: [[{ op: 'grantTalent', talent: { id: 'affable' } }, t('op.talentAccorde.maximum', { name: 'Cobaye', talent: refLabel('talents', { id: 'affable' }) })]],
    suspendreLObjet: [[{ op: 'suspendreLObjet' }, t('op.rienASuspendre', { name: 'Cobaye' })]],
    effetDurable: [[{ op: 'effetDurable', objet: 'epee' }, t('op.sansObjetAEnduire', { name: 'Cobaye', objet: refLabel('trappings', { id: 'epee' }) })]],
    echecDExposition: [[{ op: 'echecDExposition', volet: 'froid' }, t('op.sansEchecDExposition', { name: 'Cobaye', volet: t('step.froid') })]],
    damageArmour: [
      [{ op: 'damageArmour' }, t('op.sansArmureAUser', { name: 'Cobaye' })],
      [{ op: 'damageArmour', loc: 'tete' }, 'Cobaye n’a plus de Point d’Armure à perdre (Tête).'],
      [{ op: 'damageArmour', loc: null }, t('op.paSansLocalisation', { name: 'Cobaye' })],
    ],
    ap: [[{ op: 'ap' }, 'Cobaye ne porte pas d’armure à renforcer.']],
    taillerLObjet: [[{ op: 'taillerLObjet' }, 'Cobaye n’a aucune armure à rajuster.']],
    suppressPsych: [[{ op: 'suppressPsych' }, t('op.sansPsychologieASuspendre', { name: 'Cobaye' })]],
    interruptFocus: [[{ op: 'interruptFocus' }, t('op.sansFocalisationAInterrompre', { name: 'Cobaye' })]],
    deitySkillMod: [[{ op: 'deitySkillMod' }, t('op.modificateurDeCompetenceDivine.sansListe', { name: 'Cobaye' })]],
    disarm: [
      [{ op: 'disarm' }, t('op.desarmementVain', { name: 'Cobaye' })],
      [{ op: 'disarm', fixee: { id: 'gantelet', nom: fixtureText('Gantelet fixé') } }, t('op.desarmementImmunise', { name: 'Cobaye', item: fixtureText('Gantelet fixé') })],
    ],
    leverLEffetDurable: [
      [{ op: 'leverLEffetDurable', effet: 'accuse-de-sorcellerie' }, t('op.sansEffetDurableALever', { name: 'Cobaye', effet: libelleDeValeur(effetDurableSchema, 'accuse-de-sorcellerie') })],
      [{ op: 'leverLEffetDurable', sort: 'garde-du-wyrd' }, t('op.sansEffetDOrigine', { name: 'Cobaye', objet: refLabel('spells', { id: 'garde-du-wyrd' }) })],
      [{ op: 'leverLEffetDurable', origine: 'epee' }, t('op.sansEffetDOrigine', { name: 'Cobaye', objet: refLabel('trappings', { id: 'epee' }) })],
    ],
    oublierLeSort: [
      [{ op: 'oublierLeSort' }, t('op.sortNonOublie', { name: 'Cobaye' })],
      [{ op: 'oublierLeSort', auHasard: true }, t('op.sortNonOublie.auHasard', { name: 'Cobaye' })],
    ],
    perdreUnAcquis: [[{ op: 'perdreUnAcquis' }, t('op.acquisAbsent', { name: 'Cobaye' })]],
    suppressTalents: [[{ op: 'suppressTalents' }, t('op.talentDuSortAbsent', { name: 'Cobaye' })]],
    deityBan: [[{ op: 'deityBan' }, 'Cobaye : le lanceur n’a aucune divinité, sans effet.']],
    gardeDesCommandements: [[{ op: 'gardeDesCommandements' }, 'Cobaye : le lanceur n’a aucune divinité, sans effet.']],
    martyr: [[{ op: 'martyr' }, t('op.martyrSansPretre', { name: 'Cobaye' })]],
    contractDisease: [
      [{ op: 'contractDisease', maladie: 'infection-de-test', cause: 'porteur' }, `Cobaye est déjà porteur d’Infection de test : rien de nouveau.`],
      [{ op: 'contractDisease', maladie: 'infection-de-test', cause: 'immunise' }, `Cobaye est immunisé contre Infection de test : rien de nouveau.`],
      [{ op: 'contractDisease', maladie: 'infection-de-test', cause: 'horsDeSaCible' }, `Infection de test ne touche pas Cobaye : rien de nouveau.`],
    ],
    commission: [[{ op: 'commission' }, t('eff.commissionSansPort', { label: 'Cobaye' })]],
    provisions: [[{ op: 'provisions', suivi: 'vivres' }, t('eff.provisionsSansSuivi')], [{ op: 'provisions', suivi: 'eauDouce' }, t('eff.eauSansSuivi')]],
    equipage: [
      [{ op: 'equipage', role: 'vigie' }, `Cobaye : plus aucune place à bord, ni dans la cale avant son plafond de surcharge : aucun « ${refLabel('crewRoles', { id: 'vigie' })} » de plus.`],
      [{ op: 'equipage' }, 'Cobaye : plus aucune place à bord, ni dans la cale avant son plafond de surcharge.'],
    ],
    entrerEnCarriere: [[{ op: 'entrerEnCarriere' }, t('op.carriereDejaSuivie', { name: 'Cobaye' })]],
    ouvrirLePassage: [[{ op: 'ouvrirLePassage' }, 'Cobaye n’a pas de Niveau de plus à se voir reconnaître ici.']],
    jauge: [
      [{ op: 'jauge', jauge: 'humeur-de-manann', facteur: 'vaincre-stromfels', cause: 'dejaCompte' }, `Cobaye, ${refLabel('jauges', { id: 'humeur-de-manann' })} : « Vaincre ou contrer des suivants de Stromfels » ne joue qu’une fois, sans effet.`],
      [{ op: 'jauge', jauge: 'humeur-de-manann', facteur: 'vaincre-stromfels', cause: 'depasse' }, `Cobaye, ${refLabel('jauges', { id: 'humeur-de-manann' })} : « Vaincre ou contrer des suivants de Stromfels » n’ajoute rien, un effet au moins aussi fort compte déjà.`],
      [{ op: 'jauge', jauge: 'humeur-de-manann', cause: 'nonTenue' }, `Cobaye, ${refLabel('jauges', { id: 'humeur-de-manann' })} : sans objet pour ce personnage.`],
    ],
    marcheDuPort: [
      [{ op: 'marcheDuPort', cause: 'horsPort' }, 'Cobaye : aucun port d’escale, le marché ne change pas.'],
      [{ op: 'marcheDuPort', cause: 'sansAutrePort' }, 'Cobaye : aucun autre port connu sur la carte, la rumeur ne mène nulle part.'],
    ],
    embuscadeDeRoute: [[{ op: 'embuscadeDeRoute' }, 'Route de Cobaye : aucune embuscade ne s’y tient, l’alerte reste sans suite.']],
    aLaVictoireEnRoute: [[{ op: 'aLaVictoireEnRoute' }, 'Cobaye : aucune embuscade n’a eu lieu, il n’y a rien à y gagner.']],
    perilDeMer: [[{ op: 'perilDeMer', peril: PERIL.id, evitePar: fixtureText('Talisman') }, `Cobaye évite ${PERIL.label} (Talisman).`]],
    navireHostile: [[{ op: 'navireHostile' }, 'Cobaye : le navire ne lui paraît pas une cible vulnérable, il passe son chemin.']],
    testDActivite: [[{ op: 'testDActivite' }, 'Cobaye a déjà fait ce Test aujourd’hui.']],
    oublierLesCauchemars: [[{ op: 'oublierLesCauchemars' }, 'Cobaye ne fait pas de cauchemars.']],
    retirerLIvresse: [[{ op: 'retirerLIvresse' }, 'Cobaye n’est pas sous les effets de l’alcool.']],
    consacrerLeCorps: [[{ op: 'consacrerLeCorps' }, 'Le corps de Cobaye est déjà soustrait aux Sorts.']],
  } as const satisfies { [O in Extract<RaisonSansObjet, { op: string }>['op']]: readonly (readonly [RaisonSansObjet & { op: O }, string])[] };
  const sort = (id: string) => refLabel('spells', { id });
  const MOTIFS = {
    dispenseDuTest: [[{ motif: 'dispenseDuTest', talent: 'beni' }, `Cobaye n’a pas à tenter ce Test (${refLabel('talents', { id: 'beni' })}).`]],
    sansRecuperation: [
      [{ motif: 'sansRecuperation', cause: 'instable' }, `Cobaye ne récupère aucune Blessure : ${t('rest.refus.instable')}.`],
      [{ motif: 'sansRecuperation', cause: 'soinBloque' }, `Cobaye ne récupère aucune Blessure : ${t('rest.refus.soinBloque')}.`],
      [{ motif: 'sansRecuperation', cause: 'prive' }, `Cobaye ne récupère aucune Blessure : ${t('rest.refus.prive')}.`],
    ],
    critiqueEcartee: [
      [{ motif: 'critiqueEcartee', cause: 'premiereDuJour' }, 'Cobaye ignore sa première Blessure Critique du jour.'],
      [{ motif: 'critiqueEcartee', cause: 'equipageEpargne' }, "Cobaye : le Critique vise l'Équipage, que ce voyage épargne."],
      [{ motif: 'critiqueEcartee', cause: 'sansTable' }, t('cf.coqueSansCritique', { name: 'Cobaye' })],
      [{ motif: 'critiqueEcartee', cause: 'inapplicable', rangee: 'canon-perdu', par: 'canon-detache' },
        `Cobaye : « ${refLabel('rangeesDeCritiqueDeCoque', { id: 'canon-perdu' })} » est sans objet à bord, « ${refLabel('rangeesDeCritiqueDeCoque', { id: 'canon-detache' })} » joue à la place.`],
      [{ motif: 'critiqueEcartee', cause: 'inapplicable', localisation: 'equipements', vers: 'coque' },
        `Cobaye n’a rien à la localisation ${refLabel('localisationsDeCoque', { id: 'equipements' })} : le Critique porte sur la localisation ${refLabel('localisationsDeCoque', { id: 'coque' })}.`],
      [{ motif: 'critiqueEcartee', cause: 'mortSubite' }, 'Cobaye relève de la Mort subite : la Blessure critique est écartée.'],
      [{ motif: 'critiqueEcartee', cause: 'immunite' }, t('cf.critiqueImmunite', { name: 'Cobaye' })],
      [{ motif: 'critiqueEcartee', cause: 'localisationAbsente', localisation: 'tete' }, 'Localisation absente chez Cobaye (Tête) : la Blessure critique est écartée.'],
      [{ motif: 'critiqueEcartee', cause: 'armure', localisation: 'tete' }, t('cf.critiqueIgnoreParLArmure', { name: 'Cobaye', loc: locationLabel('tete') })],
      [{ motif: 'critiqueEcartee', cause: 'armure', localisation: 'brasG', forme: 'quadrupede' }, t('cf.critiqueIgnoreParLArmure', { name: 'Cobaye', loc: locationLabel('brasG', 'quadrupede') })],
    ],
    imparfaiteAbsorbee: [
      [{ motif: 'imparfaiteAbsorbee' }, t('cf.composanteAbsorbe', { name: 'Cobaye' })],
      [{ motif: 'imparfaiteAbsorbee', par: { kind: 'talent', id: 'beni' } }, `Cobaye : ${libelleDeLEntite({ kind: 'talent', id: 'beni' })}, aucune Incantation Imparfaite.`],
    ],
    vapeurPercee: [[{ motif: 'vapeurPercee', etat: 'aveugle' }, t('cf.vapeurPercee', { name: 'Cobaye', etat: 'Aveuglé' })]],
    etatEcarte: [[{ motif: 'etatEcarte', etat: 'en-flammes', localisation: 'corps' }, t('cf.etatEcarteParLArmure', { name: 'Cobaye', loc: locationLabel('corps'), etat: 'En flammes' })]],
    immuniteAuxSorts: [[{ motif: 'immuniteAuxSorts', sort: 'flechette' }, t('cf.immuniteAuxSorts', { name: 'Cobaye', spell: sort('flechette') })]],
    priereInterdite: [[{ motif: 'priereInterdite', sort: 'flechette' }, t('cf.priereInterdite', { name: 'Cobaye', spell: sort('flechette') })]],
    sortDejoue: [[{ motif: 'sortDejoue', sort: 'flechette' }, `${sort('flechette')} échoue contre Cobaye.`]],
    sortTropCourt: [[{ motif: 'sortTropCourt', sort: 'flechette' }, `Cobaye est hors de portée : ${sort('flechette')} n’a pas pris l’option qui étend sa Portée.`]],
    contactManque: [[{ motif: 'contactManque', sort: 'flechette' }, `Le contact échoue : ${sort('flechette')} reste sans effet sur Cobaye.`]],
    sortResiste: [[{ motif: 'sortResiste', sort: 'flechette' }, `Cobaye résiste à ${sort('flechette')} (Test opposé).`]],
    sortSousLeNi: [[{ motif: 'sortSousLeNi', sort: 'flechette', dr: 3, ni: 4 }, `${sort('flechette')} n’atteint plus le NI sur Cobaye : DR 3 < NI 4 — le Sort ne l’affecte pas.`]],
    souffleSansType: [[{ motif: 'souffleSansType' }, 'Cobaye : Souffle sans Type.']],
    meteoConjuree: [
      [{ motif: 'meteoConjuree', volet: 'froid' }, t('eff.meteoConjuree', { name: 'Cobaye', what: t('eff.protectionDuFroid') })],
      [{ motif: 'meteoConjuree', volet: 'chaleur' }, t('eff.meteoConjuree', { name: 'Cobaye', what: t('rf.heat') })],
    ],
    partDeSortSeule: [[{ motif: 'partDeSortSeule' }, 'Cobaye : la part est lancée, celle de l’autre lanceur l’attend avant la fin du Round.']],
    sortRenonce: [[{ motif: 'sortRenonce' }, 'Cobaye : le lanceur y renonce, sans effet.']],
    zoneSansCible: [[{ motif: 'zoneSansCible' }, t('cf.zoneSansCible', { spell: 'Cobaye' })]],
    sortDetourne: [[{ motif: 'sortDetourne', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortDetourne', { spell: 'Cobaye', par: 'Ailred' })]],
    sortPartage: [[{ motif: 'sortPartage', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortPartage', { spell: 'Cobaye', par: 'Ailred' })]],
    sortPerdu: [[{ motif: 'sortPerdu', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortPerdu', { spell: 'Cobaye', par: 'Ailred' })]],
    sortDetourneSansCible: [[{ motif: 'sortDetourneSansCible', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortDetourneSansCible', { spell: 'Cobaye', par: 'Ailred' })]],
    zoneSansPlace: [[{ motif: 'zoneSansPlace' }, t('cf.zonePersiste', { spell: 'Cobaye' })]],
    invocationHorsRencontre: [[{ motif: 'invocationHorsRencontre' }, 'Cobaye : aucune rencontre où placer son invocation, sans effet.']],
    invocationSansCase: [[{ motif: 'invocationSansCase' }, 'Cobaye ne trouve aucune place libre pour son invocation.']],
    invocationDissipee: [[{ motif: 'invocationDissipee', invoque: 'Jack des Cendres' }, 'Cobaye : Jack des Cendres a disparu, son temps écoulé avant que le groupe ne se remette en route.']],
    voixCouverte: [[{ motif: 'voixCouverte', orateur: fixtureText('Mage du banc') }, 'Cobaye n’entend pas Mage du banc dans le bruit.']],
    invocationSansRenfort: [[{ motif: 'invocationSansRenfort', invoque: 'Racketteur' }, 'Cobaye appelle : Racketteur. Personne ne vient.']],
    surpriseDejouee: [[{ motif: 'surpriseDejouee', objet: fixtureText('Crâne du banc') }, 'Cobaye n’est pas pris par surprise : Crâne du banc donne l’alerte.']],
    graveurPrevenu: [
      [{ motif: 'graveurPrevenu', objet: fixtureText('Relique du banc') }, t('sansObjet.graveurPrevenu', { name: 'Cobaye', objet: 'Relique du banc', phrase: '' })],
    ],
    intrusSignale: [[{ motif: 'intrusSignale', objet: fixtureText('Relique du banc') }, 'Cobaye entre dans la portée : Relique du banc donne l’alerte.']],
    sansPersonneADesigner: [[{ motif: 'sansPersonneADesigner' }, 'Cobaye : aucune personne à désigner, sans effet.']],
    cibleAcquiseAbsente: [[{ motif: 'cibleAcquiseAbsente' }, 'Cobaye : aucune Cible retenue pour son Trait psychologique acquis, sans effet.']],
    roleSansTitulaire: [[{ motif: 'roleSansTitulaire', role: 'vigie' }, `Cobaye : aucun marin ne tient le rôle « ${refLabel('crewRoles', { id: 'vigie' })} », sans effet.`]],
    sansVolontaire: [[{ motif: 'sansVolontaire' }, t('eff.volontairesAucun', { question: 'Cobaye' })]],
    pillageSansCargaison: [[{ motif: 'pillageSansCargaison' }, 'Cobaye : les pillards ne trouvent aucune cargaison à prendre.']],
    passageConnu: [[{ motif: 'passageConnu', peril: 'Rochers' }, 'Cobaye connaît le passage : Rochers, sans Test.']],
    salissuresAuPire: [[{ motif: 'salissuresAuPire', niveau: 5 }, 'Cobaye : les Salissures sont déjà au pire (niveau 5).']],
    bourseIntacte: [[{ motif: 'bourseIntacte' }, t('if.noPurseEvent')]],
    etatPendantLEtape: [[{ motif: 'etatPendantLEtape', etat: { id: 'extenue' }, activite: 'Récupérer' }, 'Cobaye, Exténué pendant cette Étape, ne peut pas Récupérer.']],
    sansRumeurNeuve: [[{ motif: 'sansRumeurNeuve' }, 'Cobaye n’apprend aucune rumeur neuve sur un marché connu.']],

    chuteSansDegat: [[{ motif: 'chuteSansDegat' }, t('fall.jumpSafe', { name: 'Cobaye' })]],
    guerisonReservee: [[{ motif: 'guerisonReservee' }, 'Cobaye ne se soigne pas ainsi : sa nature le lui interdit.']],
    soinMagiqueSeul: [[{ motif: 'soinMagiqueSeul' }, 'Seule la magie peut soigner Cobaye.']],
    evenementDePortEcarte: [
      [{ motif: 'evenementDePortEcarte', cause: 'relacheRefusee' }, t('sv.relacheRefusee', { label: 'Cobaye' })],
      [{ motif: 'evenementDePortEcarte', cause: 'portTropGrand', tailleMax: 2 }, t('sv.portTropGrand', { label: 'Cobaye', taille: 2 })],
    ],
  } as const satisfies { [M in Extract<RaisonSansObjet, { motif: string }>['motif']]: readonly (readonly [RaisonSansObjet & { motif: M }, string])[] };
  for (const [op, cas] of [...Object.entries(RAISONS), ...Object.entries(MOTIFS)] as [string, readonly (readonly [RaisonSansObjet, string])[]][]) {
    it(op, () => {
      for (const [raison, phrase] of cas) {
        const e = entreeSansObjet(heros(), raison);
        expect(e).toEqual({ sorte: 'sansObjet', nom: 'Cobaye', raison });
        expect(redigerLEntree(e)).toBe(phrase);
        expect(tonDeLEntree(e)).toBe('neutre');
      }
    });
  }
});

describe('le journal rédige la conséquence perdue par sa source et ce qui manque, en ton neutre', () => {
  it('la cible ou le navire absent, la source nommée par son libellé ou par son entité', () => {
    const sort = { kind: 'sort', id: 'flechette' } as const;
    const cas: [EntreeDuJournal, string][] = [
      [entreeDeConsequencePerdue({ libelle: fixtureText('Sonde') }, 'cible'), t('cascade.cibleDisparue', { label: fixtureText('Sonde') })],
      [entreeDeConsequencePerdue({ libelle: fixtureText('Sonde') }, 'navire'), t('cascade.coqueDisparue', { label: fixtureText('Sonde') })],
      [entreeDeConsequencePerdue({ entite: sort }, 'cible'), t('cascade.cibleDisparue', { label: libelleDeLEntite(sort) })],
    ];
    for (const [e, phrase] of cas) {
      expect(redigerLEntree(e)).toBe(phrase);
      expect(tonDeLEntree(e)).toBe('neutre');
    }
  });
});

describe('le journal dit une narration telle quelle, en ton neutre (#4574)', () => {
  /** MUTATION : rendre `e.texte` sans son `nombre` au `case 'narration'` (`texteDeLEntree`) — l'annonce perd son nombre. */
  it('la prose seule, ou la prose et le nombre qu’elle annonce', () => {
    const seule: EntreeDuJournal = { sorte: 'narration', texte: fixtureText('Une prose d’auteur.') };
    const annonce: EntreeDuJournal = { sorte: 'narration', texte: fixtureText('combien'), nombre: 7 };
    expect([redigerLEntree(seule), redigerLEntree(annonce)]).toEqual(['Une prose d’auteur.', t('op.nombreNarratif', { text: fixtureText('combien'), n: 7 })]);
    expect([tonDeLEntree(seule), tonDeLEntree(annonce)]).toEqual(['neutre', 'neutre']);
  });
});

describe('le journal dit la prose d’une donnée désignée, lue au Codex (#4574 ; AGENTS.md règle 5)', () => {
  /** MUTATION : rendre `libelle` au lieu de la `desc` de la fiche pour la nature `prose` (`texteDeDonnee`). */
  it('chaque entrée des collections désignées se dit par sa `desc`, celle que le noyau écrivait, en ton neutre', () => {
    const cat = catalogueDuProcessus();
    for (const moment of ['rapide', 'escale'] as const) {
      for (const { id, desc } of rangeesDeVoyage(moment, cat)) {
        const e = entreeDeDonnee({ category: 'effectTableRows', id }, { nature: 'prose' });
        expect(redigerLEntree(e), `${moment}/${id}`).toBe(desc);
        expect(tonDeLEntree(e)).toBe('neutre');
      }
    }
  });

  it('une donnée que le Codex ne connaît pas lève en la nommant (#3065)', () => {
    expect(() => redigerLEntree(entreeDeDonnee({ category: 'effectTableRows', id: 'evenement-supprime' }, { nature: 'prose' }))).toThrow('evenement-supprime');
  });

  it('la prédiction d’un défunt se lit à sa rangée, ou se cite telle que la table l’a convenue', () => {
    const talent = { category: 'talents', id: 'destinee-5e' } as const;
    const rangee = garanti(findEffectTableById('tableau-des-destinees-5e', catalogueDuProcessus())?.entries[0], 'tableau-des-destinees-5e', 'première rangée');
    expect(redigerLEntree(entreeDeDonnee(talent, { nature: 'prophetieDeDestinee', rangee: garanti(rangee.id, 'première rangée', 'id') })))
      .toBe(t('instructionDestinee.prophetie', { prediction: garanti(rangee.desc, 'première rangée', 'prose') }));
    expect(redigerLEntree(entreeDeDonnee(talent, { nature: 'prophetieDeDestinee', prediction: 'La cloche sonnera pour toi.' })))
      .toBe('Prédiction — La cloche sonnera pour toi.');
  });
});

describe('C21 — l’hôte rédige chaque jalon de flux (#7051)', () => {
  const lieu = (nom: string) => ({ id: `lieu-${nom}`, nom: fixtureText(nom) });
  const navire = { id: 'navire', nom: fixtureText('La Mouette') };
  const scene = { category: 'activities', id: 'scene-de-fixture' } as const;
  const allie = { id: 'allie', nom: fixtureText('L’Ost') }, ennemi = { id: 'ennemi', nom: fixtureText('La Horde') };
  it.each<[string, JalonDeFlux, string]>([
    ['combat, ouverture', { flux: 'combat', moment: 'ouverture' }, 'Le combat commence ! (Round 1)'],
    ['combat, round', { flux: 'combat', moment: 'round', round: 2 }, '— Round 2 —'],
    ['combat, victoire', { flux: 'combat', moment: 'cloture', issue: 'victoire' }, 'Victoire !'],
    ['combat, défaite', { flux: 'combat', moment: 'cloture', issue: 'defaite' }, 'Défaite…'],
    ['combat, un évènement', { flux: 'combat', moment: 'evenement', nom: 'Séisme', texte: 'Le sol se dérobe.' }, 'Séisme : Le sol se dérobe.'],
    ['combat, la réserve du groupe', { flux: 'combat', moment: 'reserve', camp: { camp: 'groupe' }, membres: [lieu('Anna'), lieu('Clara')] }, 'Votre réserve entre dans la bataille : Anna et Clara.'],
    ['combat, la réserve adverse', { flux: 'combat', moment: 'reserve', camp: { camp: 'ennemis' }, membres: [lieu('Anna')] }, 'La réserve adverse entre dans la bataille : Anna.'],
    ['combat gagné, sans perte', { flux: 'combat', moment: 'bilan', issue: 'victoire', adversaires: [{ nom: fixtureText('Rat'), nombre: 2 }], morts: [], horsDeCombat: [] }, 'Combat gagné contre 2 × Rat.'],
    ['combat perdu, ses pertes', { flux: 'combat', moment: 'bilan', issue: 'defaite', adversaires: [{ nom: fixtureText('Rat'), nombre: 2 }, { nom: fixtureText('Ogre'), nombre: 1 }], morts: [lieu('Anna')], horsDeCombat: [lieu('Berthold'), lieu('Clara')] },
      'Combat perdu contre 2 × Rat et Ogre. Hors de combat : Berthold et Clara. Tués : Anna.'],
    ['combat rompu', { flux: 'combat', moment: 'bilan', issue: 'fuite', adversaires: [{ nom: fixtureText('Rat'), nombre: 1 }], morts: [], horsDeCombat: [] }, 'Combat rompu contre Rat.'],
    ['interlude, une semaine', { flux: 'interlude', moment: 'ouverture', semaines: 1 }, '— Entre deux aventures : 1 semaine —'],
    ['interlude, trois semaines', { flux: 'interlude', moment: 'ouverture', semaines: 3 }, '— Entre deux aventures : 3 semaines —'],
    ['repos, une nuit', { flux: 'repos', moment: 'ouverture', jours: 1 }, '— Le groupe dort jusqu’à l’aube —'],
    ['repos, trois jours', { flux: 'repos', moment: 'ouverture', jours: 3 }, '— Le groupe se repose 3 jours —'],
    ['départ à pied', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'pied' } }, '— En route vers Altdorf (12 km, à pied) —'],
    ['départ en selle, au trot', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'monture', allure: 'trot' } }, '— En route vers Altdorf (12 km, en selle, trot) —'],
    ['départ par le fleuve', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 30, unite: 'km' }, moyen: { navire, eaux: 'fleuve' } }, '— La Mouette descend le fleuve vers Altdorf (30 km, navigation fluviale) —'],
    ['départ en vol', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 300, unite: 'km' }, moyen: { navire, eaux: 'air' } }, '— La Mouette décolle vers Altdorf (300 km) —'],
    ['départ en mer', { flux: 'voyage', moment: 'depart', vers: lieu('Marienburg'), distance: { valeur: 80, unite: 'milles' }, moyen: { navire, eaux: 'mer' } }, '— La Mouette appareille vers Marienburg (80 milles) —'],
    ['départ en mer, traversée rapide', { flux: 'voyage', moment: 'depart', vers: lieu('Marienburg'), distance: { valeur: 80, unite: 'milles' }, moyen: { navire, eaux: 'mer', jours: 2 } }, '— La Mouette appareille vers Marienburg (traversée rapide, ~2 jours, 80 milles) —'],
    ['reprise', { flux: 'voyage', moment: 'reprise' }, '— Le voyage reprend —'],
    ['interruption', { flux: 'voyage', moment: 'interruption', vers: lieu('Altdorf') }, '(Voyage vers Altdorf interrompu — il pourra reprendre depuis la carte.)'],
    ['interruption de la traversée rapide', { flux: 'voyage', moment: 'interruption', vers: lieu('Altdorf'), rapide: true }, "La traversée rapide est rompue : une voile hostile surgit sans que la vigie l'ait vue venir (Surprise) !"],
    ['arrivée', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Altdorf') }, '— Arrivée à Altdorf —'],
    ['arrivée par le fleuve', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Altdorf'), eaux: 'fleuve' }, '— Altdorf : la barge accoste —'],
    ['arrivée en vol', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Altdorf'), eaux: 'air' }, '— Atterrissage à Altdorf —'],
    ['arrivée par la mer', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Marienburg'), eaux: 'mer' }, '— Accostage à Marienburg —'],
    ['arrivée par la mer, traversée rapide', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Marienburg'), eaux: 'mer', jours: 2 }, '— Accostage à Marienburg (traversée rapide, 2 jours) —'],
    ['voyage achevé par l’écrasement (EER 014 l.109)', { flux: 'voyage', moment: 'ecrasement', lieu: lieu('Nuln') }, '— L’appareil est perdu : le groupe gagne Nuln à pied —'],
    ['voyage achevé par l’écrasement, hors carte', { flux: 'voyage', moment: 'ecrasement', lieu: null }, '— L’appareil est perdu : le voyage s’arrête là —'],
    ['naufrage, ouverture', { flux: 'naufrage', moment: 'ouverture' }, '— NAUFRAGE —'],
    ['naufrage, rescapés', { flux: 'naufrage', moment: 'cloture', rescapes: [lieu('Anna'), lieu('Berthold')], rivage: lieu('la grève') }, "Les rescapés (Anna, Berthold) s'échouent à la grève."],
    ['naufrage, nul rescapé', { flux: 'naufrage', moment: 'cloture', rescapes: [], rivage: lieu('la grève') }, 'Nul rescapé ne touche terre.'],
    ['poursuite, le groupe fuit', { flux: 'poursuite', moment: 'ouverture', role: 'fleeing', distance: 4, evasion: 10 }, 'Poursuite — le groupe prend la fuite (Distance 4, évasion à 10).'],
    ['poursuite, le groupe poursuit', { flux: 'poursuite', moment: 'ouverture', role: 'pursuing', distance: 4, evasion: 10 }, 'Poursuite — le groupe se lance à la poursuite (Distance 4, évasion à 10).'],
    ['poursuite par Obstacles, le groupe fuit', { flux: 'poursuite', moment: 'ouverture', role: 'fleeing', parObstacles: true }, 'Poursuite — le groupe prend la fuite.'],
    ['poursuite en mer', { flux: 'poursuite', moment: 'ouverture', enMer: true, distance: 4, evasion: 10 }, 'Le navire prend la fuite — Poursuite (Distance de départ 4, évasion à 10).'],
    ['semés', { flux: 'poursuite', moment: 'cloture', role: 'fleeing', issue: 'escaped' }, 'Le groupe a semé ses poursuivants — fuite réussie.'],
    ['proie échappée', { flux: 'poursuite', moment: 'cloture', role: 'pursuing', issue: 'escaped' }, 'La proie s’est échappée — la poursuite est perdue.'],
    ['rattrapés', { flux: 'poursuite', moment: 'cloture', role: 'fleeing', issue: 'caught' }, 'Rattrapés ! Les poursuivants fondent sur le groupe.'],
    ['proie rejointe', { flux: 'poursuite', moment: 'cloture', role: 'pursuing', issue: 'caught' }, 'Le groupe rejoint sa proie.'],
    ['fuite abandonnée', { flux: 'poursuite', moment: 'cloture', role: 'fleeing', issue: 'abandon' }, 'Le groupe cesse de fuir et fait face.'],
    ['poursuite abandonnée', { flux: 'poursuite', moment: 'cloture', role: 'pursuing', issue: 'abandon' }, 'Le groupe abandonne la poursuite.'],
    ['navire échappé', { flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'escaped' }, "Le poursuivant abandonne : le navire s'est échappé."],
    ['navire rattrapé', { flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'caught' }, "Rattrapés ! Le poursuivant vient à l'abordage."],
    ['borne de séquence', { flux: 'sequence', moment: 'borne', tours: 50 }, '— Borne atteinte : 50 tours, sans issue —'],
    ['joueur sous la table', { flux: 'jeuDeTaverne', moment: 'arret', cause: 'sousLaTable', joueur: lieu('Anna') }, 'Anna roule sous la table : la partie s’arrête là.'],
    ['plus de miseur', { flux: 'jeuDeTaverne', moment: 'arret', cause: 'plusDeMiseur' }, 'Il ne reste personne pour miser : la partie s’arrête.'],
    ['pot vide', { flux: 'jeuDeTaverne', moment: 'potVide' }, 'Le pot est vide : la manche s’arrête.'],
    ['detroit', { flux: 'detroit', moment: 'courant', detroit: lieu('Fort'), milles: -40 }, 'Fort : le courant entraîne le navire de -40 milles.'],
    ['tourbillon', { flux: 'tourbillon', moment: 'ouverture', tourbillon: lieu('Le Maelström'), cible: 6 }, 'Le Maelström : Évasion = Test étendu de Manœuvre pour 6 DR.'],
    ['Scène de bataille, ouverture', { flux: 'sceneDeBataille', moment: 'ouverture', scene }, "Scène « Duel de fixture » : les Personnages s'engagent dans la mêlée."],
    ['Scène de bataille remportée', { flux: 'sceneDeBataille', moment: 'cloture', scene, issue: 'victoire', touches: 4, neutralises: 3 }, 'Combat « Duel de fixture » remporté : 4 touches, 3 ennemis neutralisés.'],
    ['Scène de bataille perdue', { flux: 'sceneDeBataille', moment: 'cloture', scene, issue: 'defaite', touches: 1 }, 'Combat « Duel de fixture » perdu : les Personnages sont repoussés (1 touche portée).'],
    ['bataille sans vainqueur', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'egalite', allie, ennemi, detruite: false }, "La bataille s'achève sans vainqueur clair."],
    ['ennemi anéanti', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'allie', allie, ennemi, detruite: true }, "La Horde est anéantie ! L’Ost l'emporte."],
    ['allié supérieur', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'allie', allie, ennemi, detruite: false }, "L’Ost l'emporte (Puissance supérieure). La Horde prend la fuite."],
    ['ennemi supérieur', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'ennemi', allie, ennemi, detruite: false }, "La Horde l'emporte (Puissance supérieure). L’Ost prend la fuite."],
    ['Test d’Exposition dû', { flux: 'corruption', moment: 'ouverture', porteur: lieu('Hilde'), test: 'exposition', niveau: 'moderee' }, "Hilde doit réaliser un Test d'Exposition Modérée à la Corruption."],
    ['Test de seuil de Corruption dû', { flux: 'corruption', moment: 'ouverture', porteur: lieu('Hilde'), test: 'seuil', sujet: { teste: { skill: { id: 'competence-de-fixture' } }, difficulte: 'difficile', precision: { entite: { kind: 'regle', id: 'corrompu' } } } }, 'Hilde : la Corruption déborde son seuil — Test de Compétence de fixture.'],
  ])('%s', (_cas, jalon, texte) => {
    const source = { book: 'livre-de-base', page: 1 };
    const cat = catalogueDeTest({
      'skills.json': [{ id: 'competence-de-fixture', type: 'skills', label: 'Compétence de fixture', characteristic: 'intelligence', acces: 'base', specs: [], source }],
      'activities.json': [{ id: scene.id, type: 'activities', label: 'Duel de fixture', icon: 'scenario/opera', contexts: ['interlude'], temps: { activites: 1 }, flow: { kind: 'test', test: { skill: { id: 'competence-de-fixture' }, difficulty: 'difficile' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }, source }],
    });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect({ texte: texteDuJalon(jalon), entree: redigerLEntree(entreeDeJalon(jalon)), ton: tonDeLEntree(entreeDeJalon(jalon)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});

describe('C18 — l’hôte rédige chaque compte de flux (#7064)', () => {
  const nom = (n: string) => ({ id: `id-${n}`, nom: fixtureText(n) });
  const scene = { category: 'activities', id: 'tenue-de-fixture' } as const;
  const activite = { category: 'activities', id: 'harangue-de-fixture' } as const;
  const suite = { category: 'activities', id: 'motivation-de-fixture' } as const;
  const equipe = { category: 'tavernGames', id: 'equipe-de-fixture' } as const;
  const argent = (sous: number) => formatMoney(fromBrass(sous));
  const tour = { flux: 'jeuDeTaverne', quoi: 'tour', jeu: equipe, tour: 1, dr: { joueur: 1, adversaire: 4 } } as const;
  const prises = (jeu: string, mien: number) => ({
    flux: 'jeuDeTaverne', quoi: 'prises', jeu: { category: 'tavernGames', id: jeu },
    prises: { joueur: { cote: nom('Défenseurs'), prises: mien }, adversaire: { cote: nom('Assaillants'), prises: 1 } },
  }) as const;
  const avecCritiques = (camps: readonly ('joueur' | 'adversaire')[]) => {
    const compte = prises('cotes-de-fixture', 3);
    const du = (camp: 'joueur' | 'adversaire') => ({ ...compte.prises[camp], ...(camps.includes(camp) ? { critique: true as const } : {}) });
    return { ...compte, prises: { joueur: du('joueur'), adversaire: du('adversaire') } };
  };
  const source = { book: 'livre-de-base', page: 1 };
  const torchon = { category: 'tavernGames', id: 'torchon-de-fixture' } as const;
  const SANCTION = { flux: 'jeuDeTaverne', quoi: 'sanction', jeu: torchon, lanceur: { id: 's0', nom: fixtureText('Siège zéro') } } as const;
  const cat = catalogueDeTest({
    'skills.json': [{ id: 'competence-de-fixture', type: 'skills', label: 'Compétence de fixture', characteristic: 'intelligence', acces: 'base', specs: [], source }],
    'activities.json': [['Tenue de fixture', scene.id], ['Harangue de fixture', activite.id], ['Motivation de fixture', suite.id]].map(([label, id]) => ({
      id, type: 'activities', label, icon: 'scenario/opera', contexts: ['interlude'],
      temps: { activites: 1 }, flow: { kind: 'test', test: { skill: { id: 'competence-de-fixture' }, difficulty: 'difficile' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }, source,
    })),
    'talents.json': [{ id: 'beni', type: 'talents', label: 'Béni', max: 1, source }],
    'cargoes.json': [{ id: 'cereales', type: 'cargoes', label: 'Céréales', icon: 'marchand/grain', voie: 'mer', price: { printemps: 2, ete: 1, automne: 0.5, hiver: 1 }, source }],
    'tavernGames.json': [
      { id: equipe.id, type: 'tavernGames', label: 'Équipe de fixture', source, mode: 'oppose', skill: { id: 'competence-de-fixture' } },
      { id: 'cotes-de-fixture', type: 'tavernGames', label: 'Côtés de fixture', source, mode: 'oppose', skill: { id: 'competence-de-fixture' }, scoreUnit: 'pièces prises', scoreUnitSingular: 'pièce prise' },
      {
        id: torchon.id, type: 'tavernGames', label: 'Torchon de fixture', source, mode: 'oppose', skill: { id: 'competence-de-fixture' }, roundShape: 'thrower',
        team: { size: 2 }, dancers: 2, campScore: 'sum', table: [{ min: 0, max: null, points: 1, label: 'Touche (fixture)' }],
        throwerPenalty: { test: { skill: { id: 'competence-de-fixture' }, difficulty: 'intermediaire' }, label: 'Vider la chope (fixture)', points: 2, sobrietyPoints: 1 },
      },
    ],
  });
  it.each<[string, CompteDeFlux, string]>([
    ['manche perdue', { flux: 'poursuite', quoi: 'manche', manche: 2, ecart: -4, distance: 0, evasion: 10 }, 'Manche 2 : les poursuivants gagnent du terrain (−4 → Distance 0/10).'],
    ['manche gagnée', { flux: 'poursuite', quoi: 'manche', manche: 1, ecart: 3, distance: 5, evasion: 10 }, 'Manche 1 : les poursuivis creusent l’écart (+3 → Distance 5/10).'],
    ['recalcul', { flux: 'poursuite', quoi: 'recalcul', sans: nom('Alix'), ecart: 2, distance: 3, evasion: 10 }, 'Distance recalculée sans Alix : +2 → Distance 3/10.'],
    ['la porte tient', { flux: 'enfoncement', porte: fixtureText('Porte de chêne'), degats: 3, reste: 1 }, 'Porte de chêne : 3 dégâts, reste 1 Blessure.'],
    ['la porte cède', { flux: 'enfoncement', porte: fixtureText('Porte de chêne'), degats: 1, reste: 0 }, 'Porte de chêne cède ! (1 dégât)'],
    ['Distances de la poursuite complexe', { flux: 'poursuite', quoi: 'distances', round: 2, evasion: 10, distances: [{ qui: nom('Alix'), distance: 3 }, { qui: nom('Bruno'), distance: 5 }] }, 'Round 2 : Alix à 3, Bruno à 5 (évasion à 10).'],
    ['marchandises cassées', { flux: 'poursuite', quoi: 'casse', unites: 11 }, 'Marchandises cassées : 11.'],
    ['Facteurs de poursuite', { flux: 'poursuite', quoi: 'facteurs', facteurs: ['oppose', 'allure'], requis: 2, coureurs: 4 }, 'En faveur du groupe : Test opposé remporté, allure supérieure. Obstacles à franchir : 2 sur 4.'],
    ['aucun Facteur', { flux: 'poursuite', quoi: 'facteurs', facteurs: [], requis: 4, coureurs: 4 }, 'Rien ne favorise le groupe. Obstacles à franchir : 4 sur 4.'],
    ['Obstacles franchis', { flux: 'poursuite', quoi: 'obstacles', franchis: 1, requis: 2, coureurs: 4 }, 'Obstacles franchis : 1 sur 4, il en fallait 2.'],
    ['manche en mer gagnée', { flux: 'poursuite', quoi: 'manche', enMer: true, ecart: 2 }, "Poursuite : le navire creuse l'écart (+2)."],
    ['manche en mer perdue', { flux: 'poursuite', quoi: 'manche', enMer: true, ecart: -1 }, 'Poursuite : le poursuivant gagne du terrain (−1).'],
    ['Scène résolue', { flux: 'batailleDeMasse', quoi: 'resolution', scene, effets: [{ target: 'might', side: 'ennemi', amount: -10 }, { target: 'allyTestMod', amount: 10 }], enchaine: [] },
      'Scène « Tenue de fixture » résolue : Puissance ennemie −10 ; +10 aux Tests de Puissance alliés.'],
    ['Activité réussie sans effet', { flux: 'batailleDeMasse', quoi: 'resolution', activite, effets: [], reussie: true, enchaine: [] }, 'Activité « Harangue de fixture » réussie — aucun effet chiffré.'],
    ['Scène échouée qui enchaîne', { flux: 'batailleDeMasse', quoi: 'resolution', scene, effets: [], reussie: false, enchaine: [suite] },
      "Scène « Tenue de fixture » échouée — aucun effet. Enchaînement : la Scène « Motivation de fixture » s'impose au prochain Round."],
    ['choc', { flux: 'batailleDeMasse', quoi: 'choc', round: 2, pertes: { allie: 5, ennemi: 7 } },
      "Round 2 — Test spectaculaire de Puissance : les Personnages réduisent l'ennemi de 7, l'ennemi réduit les Personnages de 5."],
    ['position tenue, l’ennemi redouble', { flux: 'batailleDeMasse', quoi: 'tenue', scene, effets: [{ target: 'startMight', side: 'allie', amount: 2 }], bonus: 10 },
      "Tenue de fixture : la position tient — Puissance de départ alliée +2. L'ennemi redoublera d'efforts (opposition +10 au prochain Round)."],
    ['position tenue sans effet', { flux: 'batailleDeMasse', quoi: 'tenue', scene, effets: [] }, 'Tenue de fixture : la position tient.'],
    ['rupture', { flux: 'batailleDeMasse', quoi: 'rupture', scene, pointDeRupture: 12, seuil: 10 },
      'Tenue de fixture : la position CÈDE (Point de rupture 12/10) — les Personnages sont submergés, déroute.'],
    ['touche d’un point', { flux: 'jeuDeTaverne', quoi: 'touche', lanceur: nom('Anna'), rangee: fixtureText('à la jambe'), points: 1, dr: 2 }, 'Anna touche à la jambe : 1 point (2 DR).'],
    ['touche de deux points', { flux: 'jeuDeTaverne', quoi: 'touche', lanceur: nom('Anna'), rangee: fixtureText('au corps'), points: 2, dr: 3 }, 'Anna touche au corps : 2 points (3 DR).'],
    ['tour sans but', tour, 'Équipe de fixture — tour 1 : 1 DR contre 4'],
    ['but du groupe', { ...tour, but: 'joueur' }, 'Équipe de fixture — tour 1 : 1 DR contre 4 — BUT pour votre équipe !'],
    ['but adverse', { ...tour, but: 'adversaire', adversaire: nom('Les Rouges') }, 'Équipe de fixture — tour 1 : 1 DR contre 4 — BUT pour les Rouges !'],
    ['lancer qui marque', { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: nom('Anna'), gain: 2 }, 'Anna marque 2.'],
    ['lancer qui dépasse', { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: nom('Anna'), depasse: 501 }, 'Anna dépasse 501 : son tour est terminé, ce dernier lancer ne compte pas.'],
    ['prises, l’unité du jeu au pluriel', prises('cotes-de-fixture', 3), 'Défenseurs : 3 pièces prises — Assaillants : 1.'],
    ['prise, l’unité du jeu au singulier', prises('cotes-de-fixture', 1), 'Défenseurs : 1 pièce prise — Assaillants : 1.'],
    ['prises d’un jeu sans unité : des DR', prises('equipe-de-fixture', 3), 'Défenseurs : 3 DR — Assaillants : 1.'],
    ['gorgée', { flux: 'jeuDeTaverne', quoi: 'gorgee', joueur: nom('Anna') }, 'Anna lâche le nom d’une carte : grosse gorgée.'],
    ['joueur sans mise', { flux: 'jeuDeTaverne', quoi: 'sansMise', joueur: nom('Anna') }, 'Anna n’a pas de quoi miser : il quitte la table.'],
    ['chouette', { flux: 'jeuDeTaverne', quoi: 'chouette', joueur: nom('Anna'), dr: -2 }, 'Anna perd le tour (-2 DR au Pari) et marque une chouette.'],
    ['prises et Critique', avecCritiques(['joueur']), 'Défenseurs : 3 pièces prises — Assaillants : 1. Critique pour Défenseurs.'],
    ['prises et deux Critiques', avecCritiques(['joueur', 'adversaire']), 'Défenseurs : 3 pièces prises — Assaillants : 1. Critique pour Défenseurs et Assaillants.'],
    ['Talent raté', { flux: 'interlude', quoi: 'apprentissageRate', par: nom('Anna'), talent: { id: 'beni' }, bonus: 20 }, 'Anna échoue à apprendre Béni ; +20 à la prochaine tentative.'],
    ['recherche au marché', { flux: 'marche', quoi: 'disponibilite', par: nom('Anna'), pct: 10 }, 'Anna : une journée aux marchés porte ses fruits (Disponibilité +10 %).'],
    ['pénurie au port', { flux: 'marche', quoi: 'penurie', port: nom('Port du banc') }, 'Pénurie à Port du banc : les marchandises de la Production, la cargaison de commerce comprise, ne sont plus disponibles, celles du Surplus passent en Production, jusqu’au départ.'],
    ['saturation au port', { flux: 'marche', quoi: 'saturation', port: nom('Port du banc') }, 'Saturation à Port du banc : les marchandises de la Production passent en Surplus (+1), le Surplus double, jusqu’au départ.'],
    ['offre au port', { flux: 'marche', quoi: 'offre', cargaison: { category: 'cargoes', id: 'cereales' }, enc: 300, remisePct: 50 }, 'Un client propose jusqu’à 300 Enc de Céréales à 50 % sous le prix de base, à l’étal du port jusqu’au départ.'],
    ['Demande d’un jour', { flux: 'marche', quoi: 'demande', cargaison: { category: 'cargoes', id: 'cereales' }, port: nom('Port du banc'), delta: 2, jours: 1 }, 'La Demande de Céréales à Port du banc change de +2 pendant 1 jour.'],
    ['mise', { flux: 'jeuDeTaverne', quoi: 'mise', manche: 1, mise: 10, pot: 30 }, `Manche 1 : chacun mise ${argent(10)} — le pot est de ${argent(30)}.`],
    ['total qui sort', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 2, issue: { out: true }, plage: fixtureText('Sortie') }, 'Anna obtient 2 — sortie de la manche.'],
    ['total qui fixe la cible', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 9, issue: { target: 9 }, plage: fixtureText('Cible') }, 'Anna obtient 9 — raté : 9 devient le nombre cible du suivant.'],
    ['total sans issue annoncée : la plage', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 8, issue: {}, plage: fixtureText('Passe') }, 'Anna obtient 8 — Passe.'],
    ['total que la clôture dit', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 7 }, 'Anna obtient 7.'],
    ['rafle', { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'rafle', joueur: nom('Anna'), montant: 30 }, `Anna remporte la manche et empoche ${argent(30)}.`],
    ['reprise', { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'reprise', joueur: nom('Anna'), montant: 10 }, `Anna reprend ${argent(10)} dans le pot.`],
    ['remise', { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'remise', joueur: nom('Anna'), montant: 10 }, `Anna remet ${argent(10)} au pot.`],
    ['rendu', { flux: 'jeuDeTaverne', quoi: 'rendu', montant: 30 }, `Partie interrompue : ${argent(30)} de mises reprises sur la table.`],
    ['sanction ratée', SANCTION, 'Siège zéro échoue à « Vider la chope (fixture) » : son équipe perd 2 points.'],
    ['balayage', { flux: 'jeuDeTaverne', quoi: 'balayage', jeu: torchon, sobres: { joueur: 1, adversaire: 1 } }, 'Trop sobres : 1 de votre équipe, 1 en face — points perdus : 1 et 1.'],
    ['rythme forcé', { flux: 'voyage', quoi: 'rythmeForce', m: 2 }, 'Rythme forcé : +2 M aujourd’hui.'],
    ['travaux en heures', { flux: 'voyage', quoi: 'travaux', minutes: 180 }, 'Les travaux prennent 3 heures.'],
    ['travaux en jours', { flux: 'voyage', quoi: 'travaux', minutes: 4 * 1440 }, 'Les travaux prennent 4 jours.'],
    ['domination du groupe', { flux: 'combat', quoi: 'domination', camp: { camp: 'groupe' }, faible: { camp: 'ennemis' }, pris: true, reserve: 3, reste: 1 }, 'Plus nombreux, votre camp prend 1 Avantage à la réserve adverse (3 contre 1).'],
    ['domination adverse, réserve vide', { flux: 'combat', quoi: 'domination', camp: { camp: 'ennemis' }, faible: { camp: 'groupe' }, pris: false, reserve: 2, reste: 0 }, 'Plus nombreux, vos adversaires gagnent 1 Avantage (2 contre 0).'],
    ['domination d’un camp nommé sur un autre', { flux: 'combat', quoi: 'domination', camp: { camp: 'camp-3', nom: fixtureText('Le guet') }, faible: { camp: 'camp-4', nom: fixtureText('Les mutins') }, pris: true, reserve: 3, reste: 1 }, 'Le plus nombreux prend 1 Avantage à la réserve d’un autre camp (Les mutins) : Le guet (3 contre 1).'],
  ])('%s', (_cas, compte, texte) => {
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect({ texte: texteDuCompte(compte), entree: redigerLEntree(entreeDeCompte(compte)), ton: tonDeLEntree(entreeDeCompte(compte)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });

  it('la sanction se relit dans l’entrée déclarée du jeu, même sous les jeux de taverne rapides (#7082)', () => {
    const livre = livreDe(cat);
    const rapides = catalogueDeTest({ ...livre, regles: { ...livre.regles, 'jeux-de-taverne-rapides': true } });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => rapides);
    try {
      expect(redigerLEntree(entreeDeCompte(SANCTION))).toBe('Siège zéro échoue à « Vider la chope (fixture) » : son équipe perd 2 points.');
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});

describe('le journal rédige une piste (#7082)', () => {
  const designe = (id: string, nom: string) => ({ id, nom: fixtureText(nom) });
  const indice = (issue: 'revele' | 'precise' | 'reactive' | 'ecarte'): Piste => ({ genre: 'indice', issue, indice: { id: 'indice-de-fixture', nom: fixtureText('Le sceau brisé') } });
  const objectif = (issue: 'pose' | 'accompli' | 'echoue'): Extract<Piste, { genre: 'objectif' }> => ({ genre: 'objectif', issue, objectif: { id: 'gue-fixture', nom: fixtureText('Tenir le gué.') } });
  it.each<[string, Piste, string]>([
    ['indice révélé', indice('revele'), '« Le sceau brisé » — nouvel indice au carnet.'],
    ['indice précisé', indice('precise'), '« Le sceau brisé » — l\'indice se précise.'],
    ['indice réactivé', indice('reactive'), '« Le sceau brisé » — la piste écartée refait surface.'],
    ['indice écarté', indice('ecarte'), '« Le sceau brisé » — fausse piste écartée.'],
    ['objectif posé', objectif('pose'), 'Objectif : Tenir le gué.'],
    ['objectif posé à son porteur', { ...objectif('pose'), porteur: { id: 'bande-fixture', nom: fixtureText('Bande') } }, 'Objectif de Bande : Tenir le gué.'],
    ['objectif accompli', objectif('accompli'), 'Objectif atteint : Tenir le gué.'],
    ['objectif manqué', objectif('echoue'), 'Objectif manqué : Tenir le gué.'],
    ['rumeur à deux biens', { genre: 'rumeur', biens: [{ category: 'cargoes', id: 'vin-fixture' }, { category: 'cargoes', id: 'laine-fixture' }], lieu: { id: 'bourg-fixture', nom: fixtureText('Bourg (fixture)') } },
      'Rumeur au marché : Vin (fixture), Laine (fixture) se vendraient le double à Bourg (fixture).'],
    ['rumeur d’un site, entendue à un lieu', { genre: 'oui-dire', sujet: { site: designe('ruines-fixture', 'Ruines (fixture)') }, neeA: designe('bourg-fixture', 'Bourg (fixture)') },
      'On raconte à Bourg (fixture) : des ruines que nul n’aurait encore vidées : Ruines (fixture).'],
    ['rumeur d’un détenteur, entendue en chemin', { genre: 'oui-dire', sujet: { objet: designe('or-fixture', 'Idole (fixture)'), detenteur: designe('bande-fixture', 'Bande'), lieu: designe('bourg-fixture', 'Bourg (fixture)') } },
      'On raconte en chemin : Bande détiendrait Idole (fixture), à Bourg (fixture).'],
    ['rumeur démentie', { genre: 'rumeur-dementie', site: designe('ruines-fixture', 'Ruines (fixture)') }, 'Ruines (fixture) : la rumeur mentait, il ne reste rien à y trouver.'],
  ])('%s', (_cas, piste, texte) => {
    const source = { book: 'livre-de-base', page: 1 };
    const bien = (id: string, label: string) => ({ id, type: 'cargoes' as const, label, voie: 'terre' as const, price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source });
    const cat = catalogueDeTest({ 'cargoes.json': [bien('vin-fixture', 'Vin (fixture)'), bien('laine-fixture', 'Laine (fixture)')] });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect({ texte: texteDeLaPiste(piste), entree: redigerLEntree(entreeDePiste(piste)), ton: tonDeLEntree(entreeDePiste(piste)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});

describe('C15 — l’hôte rédige chaque rapport de calcul ou de tirage, nature par nature et forme par forme (#7079)', () => {
  const cat = catalogueDuProcessus();
  const navigation = { category: 'seaNavigation', id: 'sea-navigation' } as const;
  const meteo = { precipitations: 'aucune', temperature: 'froide', visibilite: 'degage', vent: 'legere-brise' } as const;
  it.each<[string, NonNullable<Parameters<typeof entreeDeDonnee>[1]>, CodexTarget, string]>([
    ['météo en mer (MDG 63 l.5)', { nature: 'meteoEnMer', meteo, ventDe: 'nord', cap: 'est' }, { category: 'weather', id: 'mer-des-griffes' },
      t('sv.weatherOfDay', { weather: libelleDuCiel(meteo, cat), from: 'nord', heading: 'est', aspect: 'vent latéral' })],
    ['vent du fleuve (MSRC 28 l.5-17)', { nature: 'ventDuFleuve', force: 'modere', direction: 'contraire' }, { category: 'riverNavigation', id: 'river-navigation' },
      t('fleuve.ventDuJour', { force: riverForceLabel('modere', cat), dir: t('fleuve.ventContraire') })],
    ['repères au signal (MDG 64 l.31, l.47)', { nature: 'reperes', dr: 3, phare: { signal: 'clocher', dr: 2 }, repere: fixtureText('Le cap tient.') }, navigation,
      'Orientation (DR +3, Clocher +2) : Le cap tient.'],
    ['repères sans signal (MDG 64 l.3-27)', { nature: 'reperes', dr: 2, repere: fixtureText('Le cap tient.') }, navigation, 'Orientation (DR +2) : Le cap tient.'],
    ['cale surchargée (MDG 54 l.71-76)', { nature: 'caleSurchargee', palier: fixtureText('Lourde'), pct: 130, m: -1, dr: -2 }, { category: 'vehicles', id: 'cogue' },
      'Cale SURCHARGÉE (130 % de la Contenance) : Lourde — -1 M, -2 DR Manœuvre.'],
    ['changement de cap (MDG 64 l.18)', { nature: 'changementDeCap', cote: 'babord', rangee: fixtureText('Le navire pique.') }, navigation,
      'Changement de cap (dérive bâbord) : Le navire pique.'],
    ['lieu risqué, dégradé (LSS 38 l.96-98)', { nature: 'integrite', risque: fixtureText('Secousse'), jet: 40, score: 10, issue: 'degradation', palier: fixtureText('Fragile') }, { category: 'regles', id: 'souterrain' },
      'Secousse : 50 (40 + 10), le plafond se fissure. Le lieu est désormais Fragile.'],
    ['lieu risqué, sans suite (LSS 38 l.106-118)', { nature: 'integrite', risque: fixtureText('Secousse'), jet: 40, score: 0, issue: 'aucune', palier: fixtureText('Solide') }, { category: 'regles', id: 'souterrain' },
      'Secousse : 40 (40 + 0), le plafond tient.'],
    ['dans les branches, au combat (EER 014 l.109)', { nature: 'perche', nom: fixtureText('Anna'), hauteur: 7, redescend: false }, { category: 'etats', id: 'ecrase' }, 'Anna est dans les branches, à 7 mètres du sol, sans une blessure, jusqu’à la fin du combat.'],
    ['dans les branches, en route (EER 014 l.109)', { nature: 'perche', nom: fixtureText('Anna'), hauteur: 7, redescend: true }, { category: 'etats', id: 'ecrase' }, 'Anna finit dans les branches, à 7 mètres du sol, sans une blessure, puis redescend.'],
    ['ensevelis dégagés (LSS 38 l.104)', { nature: 'degagement', dr: 11, cible: 10, reussi: true }, { category: 'regles', id: 'souterrain' }, 'Les ensevelis se dégagent (DR 11 sur 10).'],
    ['Problème de véhicule (EDOC 044 l.78-83)', { nature: 'problemeDeVehicule', vehicule: fixtureText('Coche') }, { category: 'effectTableRows', id: 'accident' },
      `Problème de véhicule (Coche) : ${refLabel('effectTableRows', { id: 'accident' })}.`],
    ['ouvrage commandé (ADE II 21 l.83)', { nature: 'ouvrageAuTravail', etat: 'commande', nom: fixtureText('Brawn'), semaines: 8 }, { category: 'trappings', id: 'epee' },
      `Brawn commande ${refLabel('trappings', { id: 'epee' })} : 8 semaines de travail.`],
    ['ouvrage recommencé (ADE II 21 l.114-115)', { nature: 'ouvrageAuTravail', etat: 'recommence', nom: fixtureText('Brawn'), semaines: 8 }, { category: 'trappings', id: 'epee' },
      `L’artisan recommence à ses frais ${refLabel('trappings', { id: 'epee' })} de Brawn : 8 semaines de travail.`],
    ['ouvrage en retard (ADE II 21 l.111)', { nature: 'ouvrageAuTravail', etat: 'enRetard', nom: fixtureText('Brawn'), semaines: 2 }, { category: 'trappings', id: 'epee' },
      `${refLabel('trappings', { id: 'epee' })} de Brawn demande encore 2 semaines de travail.`],
  ])('%s', (_cas, detail, cible, texte) => {
    expect(redigerLEntree(entreeDeDonnee(cible, detail))).toEqual(texte);
  });

  const source = { book: 'livre-de-base', page: 1 };
  const jeu = (id: string, label: string, unite?: [string, string]) => ({
    id, type: 'tavernGames' as const, label, source, mode: 'oppose' as const, skill: { id: 'competence-de-fixture' },
    ...(unite ? { scoreUnit: unite[0], scoreUnitSingular: unite[1] } : {}),
  });
  const livre = catalogueDeTest({
    'skills.json': [{ id: 'competence-de-fixture', type: 'skills', label: 'Compétence de fixture', characteristic: 'intelligence', acces: 'base', specs: [], source }],
    'tavernGames.json': [
      jeu('pot-de-fixture', 'Pot de fixture'), jeu('torchon-de-fixture', 'Torchon de fixture'), jeu('equipe-de-fixture', 'Équipe de fixture'),
      jeu('camps-de-fixture', 'Camps de fixture', ['marques', 'marque']), jeu('volee-de-fixture', 'Volée de fixture', ['pièces prises', 'pièce prise']),
      jeu('etendu-de-fixture', 'Étendu de fixture'), jeu('oppose-de-fixture', 'Opposé de fixture'),
    ],
  });
  type Cloture = Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }>;
  const cloture = (id: string, partie: Cloture['partie'], resultat: TavernGameResult, abandon?: true): Cloture => ({
    flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id }, joueur: { id: 'anna', nom: fixtureText('Anna') },
    adversaire: { id: 'berthold', nom: fixtureText('Berthold') }, resultat, partie, ...(abandon ? { abandon } : {}),
  });
  const gagne = (joueur: number, adversaire: number, rounds: number): TavernGameResult => ({ winner: 'joueur', dr: { joueur, adversaire }, rounds });
  it.each<[string, Cloture, string]>([
    ['pot (NADJ 55 l.7)', cloture('pot-de-fixture', { forme: 'pot', mise: 10, soldes: [['anna', 'Anna', 20], ['berthold', 'Berthold', 0], ['carla', 'Carla', -20]].map(([id, nom, montant]) => ({ joueur: { id: String(id), nom: fixtureText(String(nom)) }, montant: Number(montant) })) }, gagne(2, 0, 3)),
      `Pot de fixture — Anna contre Berthold, gagné : 3 manches à ${formatMoney(fromBrass(10))} la mise. Anna gagne ${formatMoney(fromBrass(20))}, Berthold rentre dans ses frais et Carla perd ${formatMoney(fromBrass(20))}.`],
    ['torchon', cloture('torchon-de-fixture', { forme: 'torchon' }, gagne(1, 0, 2)), 'Torchon de fixture — Anna contre Berthold, gagné : 1 point contre 0 en 2 lancers.'],
    ['équipe', cloture('equipe-de-fixture', { forme: 'equipe' }, gagne(2, 1, 6)), 'Équipe de fixture — Anna contre Berthold, gagné : 2 buts contre 1 en 6 tours.'],
    ['camps, l’unité du jeu au singulier', cloture('camps-de-fixture', { forme: 'camps' }, gagne(1, 3, 1)), 'Camps de fixture — Anna contre Berthold, gagné : 1 marque contre 3 en 1 tour.'],
    ['volée, l’unité du jeu au pluriel', cloture('volee-de-fixture', { forme: 'volee' }, gagne(3, 1, 2)), 'Volée de fixture — Anna contre Berthold, gagné : 3 pièces prises contre 1 en 2 manches.'],
    ['étendu', cloture('etendu-de-fixture', { forme: 'etendu' }, gagne(10, 4, 3)), 'Étendu de fixture — Anna contre Berthold, gagné : 10 DR cumulés contre 4 en 3 manches'],
    ['opposé', cloture('oppose-de-fixture', { forme: 'oppose' }, gagne(3, 1, 1)), 'Opposé de fixture — Anna contre Berthold, gagné : DR 3 contre 1'],
    ['opposé au départage (NADJ 63 l.7)', cloture('oppose-de-fixture', { forme: 'oppose', departage: { mien: 2, sien: 7 } }, gagne(2, 2, 1)),
      'Opposé de fixture — Anna contre Berthold, gagné : DR 2 contre 2 — À DR égal, dé d’unités 2 contre 7 : le plus bas l’emporte'],
    ['abandon', cloture('etendu-de-fixture', { forme: 'etendu' }, { winner: 'adversaire', dr: { joueur: 1, adversaire: 0 }, rounds: 2 }, true),
      'Étendu de fixture — Anna contre Berthold, perdu : Anna abandonne. 1 DR cumulé contre 0 en 2 manches'],
    ['abandon sans manche jouée', cloture('etendu-de-fixture', { forme: 'etendu' }, { winner: 'adversaire', dr: { joueur: 0, adversaire: 0 }, rounds: 0 }, true),
      'Étendu de fixture — Anna contre Berthold, perdu : Anna abandonne.'],
    ['égalité', cloture('oppose-de-fixture', { forme: 'oppose' }, { winner: 'egalite', dr: { joueur: 1, adversaire: 1 }, rounds: 1 }),
      'Opposé de fixture — Anna contre Berthold, égalité : DR 1 contre 1'],
  ])('clôture de taverne : %s', (_cas, jalon, texte) => {
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => livre);
    try {
      expect({ texte: texteDuJalon(jalon), entree: redigerLEntree(entreeDeJalon(jalon)), ton: tonDeLEntree(entreeDeJalon(jalon)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});
