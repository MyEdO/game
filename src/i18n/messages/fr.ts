/**
 * Catalogue de messages FR — SOURCE UNIQUE des textes traduisibles (seam i18n, plan évacué → #320).
 * Clés stables `domaine.cle` ; patrons à `{param}` interpolés par `t()`.
 */
import { codex } from './fr/codex.ts';
import { combat } from './fr/combat.ts';
import { crea } from './fr/crea.ts';
import { ecran } from './fr/ecran.ts';
import { edition } from './fr/edition.ts';
import { exploration } from './fr/exploration.ts';
import { fiche } from './fr/fiche.ts';
import { jets } from './fr/jets.ts';
import { journal } from './fr/journal.ts';
import { magie } from './fr/magie.ts';
import { mer } from './fr/mer.ts';
import { objets } from './fr/objets.ts';
import { op } from './fr/op.ts';
import { refus } from './fr/refus.ts';
import { soins } from './fr/soins.ts';
import { step } from './fr/step.ts';
import { systeme } from './fr/systeme.ts';
import { tour } from './fr/tour.ts';
import { verbe } from './fr/verbe.ts';
import { ville } from './fr/ville.ts';
import { voyage } from './fr/voyage.ts';
import type { NomDeParametre, ParametreDuVerbe } from '../nomsDeParametre.generated';

/** Le libellé d'un argument d'un verbe (`libelleDuParametre`, `noyau/libelles.ts`) : `parametre.<verbe>.<nom>`, sinon
 *  `parametre.<nom>`, typé contre les noms des verbes (`NomDeParametre`, `ParametreDuVerbe`). */
const parametres = {
  'parametre.confirm': 'Confirmer',
  'parametre.issue': 'Issue du Test',
  'parametre.entite': 'Cible',
  'parametre.opts': 'Options',
  'parametre.foeId': 'Adversaire',
  'parametre.heroId': 'Héros',
  'parametre.rang': 'Rang',
  'parametre.fenetreChoisir.pid': 'Héros',
  'parametre.id': 'Identifiant',
  'parametre.acheterLaCompetence.id': 'Compétence',
  'parametre.acheterLeTalent.id': 'Talent',
  'parametre.quitterLeTalent.id': 'Talent',
  'parametre.tenterLeTest.id': 'Compétence',
  'parametre.difficulty': 'Difficulté',
  'parametre.minutes': 'Minutes',
  'parametre.montant': 'Montant',
  'parametre.affecterAuRoleDeMarche.id': 'Compétence',
  'parametre.affecterAuRoleDeMarche.gibier': 'Gibier',
  'parametre.designerLeCreneau.id': 'Compétence ou Talent',
  'parametre.jouerALaTaverne.id': 'Adversaire',
  'parametre.marquerLesIndices.id': 'Indice',
  'parametre.key': 'Option',
  'parametre.patch': 'Réglages',
  'parametre.pt': 'Case',
  'parametre.roll': 'Résultat du dé',
  'parametre.trait': 'Trait',
  'parametre.evaluerLObjet.aEvaluer': 'Objet',
  'parametre.evaluerLObjet.mode': 'Examen',
  'parametre.ecrireLeSort.enHate': 'En hâte',
  'parametre.reparerParLeMetier.uid': 'Arme ou armure',
  'parametre.reparerParLeMetier.ajuster': 'L’ajuster à son porteur',
  'parametre.reparerLeMecanisme.uid': 'Armure',
  'parametre.forcerLeMecanisme.uid': 'Armure',
  'parametre.poserLeCombattant.aPlacerId': 'Combattant',
  'parametre.poserLeCombattant.vers': 'Case',
  'parametre.poserUnPiege.aPlacerId': 'Piégeur',
  'parametre.poserUnPiege.sorte': 'Piège',
  'parametre.poserUnPiege.vers': 'Case',
  'parametre.armerLeMode.mode': 'Action à cibler',
  'parametre.deposerALaBanque.kind': 'Opération',
  'parametre.jouerALaTaverne.nature': 'Type d’adversaire',
  'parametre.depenserLaDetermination.combattantId': 'Combattant',
  'parametre.depenserLaDetermination.option': 'Dépense',
  'parametre.cibleId': 'Cible',
  'parametre.cibleDuSortId': 'Cible',
  'parametre.patientId': 'Patient',
  'parametre.destinataireId': 'Destinataire',
  'parametre.allieId': 'Allié',
  'parametre.attaqueId': 'Attaque',
  'parametre.etat': 'État',
  'parametre.intentionId': 'Intention',
  'parametre.intimidationId': 'Intimidation',
  'parametre.modeDeVoyage': 'Mode de voyage',
  'parametre.possessionUid': 'Possession',
  'parametre.uid': 'Objet',
  'parametre.doseUid': 'Dose de poison',
  'parametre.approvisionnerLArme.uid': 'Munition',
  'parametre.entrainerLaProthese.uid': 'Prothèse',
  'parametre.x': 'Colonne',
  'parametre.y': 'Ligne',
  'parametre.z': 'Niveau',
} as const satisfies Partial<Record<`parametre.${NomDeParametre | ParametreDuVerbe}`, string>>;

export const fr = {
  ...parametres,
  ...codex,
  ...combat,
  ...crea,
  ...ecran,
  ...edition,
  ...exploration,
  ...fiche,
  ...jets,
  ...journal,
  ...magie,
  ...mer,
  ...objets,
  ...op,
  ...refus,
  ...soins,
  ...step,
  ...systeme,
  ...tour,
  ...verbe,
  ...ville,
  ...voyage,
} as const;
