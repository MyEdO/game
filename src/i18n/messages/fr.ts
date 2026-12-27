/**
 * Catalogue de messages FR — SOURCE UNIQUE des textes traduisibles (seam i18n, plan évacué → #320).
 * Clés stables `domaine.cle` ; patrons à `{param}` interpolés par `t()`. Une 2ᵉ langue = un fichier frère
 * (mêmes clés) ; la logique ne change pas. Phase B : on y MIGRE les maps de labels jusqu'ici en dur.
 */
import { codex } from './fr/codex';
import { combat } from './fr/combat';
import { crea } from './fr/crea';
import { ecran } from './fr/ecran';
import { edition } from './fr/edition';
import { exploration } from './fr/exploration';
import { fiche } from './fr/fiche';
import { jets } from './fr/jets';
import { journal } from './fr/journal';
import { magie } from './fr/magie';
import { mer } from './fr/mer';
import { objets } from './fr/objets';
import { op } from './fr/op';
import { refus } from './fr/refus';
import { soins } from './fr/soins';
import { step } from './fr/step';
import { systeme } from './fr/systeme';
import { tour } from './fr/tour';
import { verbe } from './fr/verbe';
import { ville } from './fr/ville';
import { voyage } from './fr/voyage';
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
  'parametre.reparerParLeMetier.uid': 'Arme ou armure',
  'parametre.reparerParLeMetier.ajuster': 'L’ajuster à son porteur',
  'parametre.reparerLeMecanisme.uid': 'Armure',
  'parametre.forcerLeMecanisme.uid': 'Armure',
  'parametre.armerLeMode.mode': 'Action à cibler',
  'parametre.deposerALaBanque.kind': 'Opération',
  'parametre.jouerALaTaverne.kind': 'Type d’adversaire',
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
