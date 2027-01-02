import type { z } from 'zod';
import { tableTotale } from '../../../lib/tableTotale';
import type { customStatblockSchema } from '../defs-scenes/communs';
import { attitudeSchema } from '../grammaire/faction';
import { ficheDeHerosSchema, type FicheDeHerosEcrite } from '../grammaire/ficheDeHeros';
import { LIEU_NEUF } from '../grammaire/lieu';
import type { Id } from '../grammaire/ref';
import { actorRefSchema, partyWhoSchema, startleCauseSchema, type Condition } from '../grammaire/mecanique/conditions';
import { armeAdverseSchema, hitLocationSchema, marqueurDeGroupeSchema } from '../grammaire/valeurs/armure';
import { ouvrageSchema } from '../grammaire/valeurs/enums';
import { saisonSchema } from '../grammaire/valeurs/meteo';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from './catalogue';
import {
  actionSemee,
  classeSemee,
  contactSeme,
  croissanceSemee,
  jaugeDeCampagneSemee,
  dieuSeme,
  factionSemee,
  objetSeme,
  regleSemee,
  sorteSemee,
  traitSeme,
  activiteSemee,
  astreSeme,
  groupeSeme,
} from './semences';

/** La Condition « Toujours » : l'absence de condition d'un `when`. */
export const CONDITION_TOUJOURS: Condition = { kind: 'always' };

/** Acteur d'une Condition neuve : le premier de `actorRefSchema`. */
const ACTEUR = actorRefSchema.options[0];
/** Héros visé par une Condition de groupe neuve : le premier de `partyWhoSchema`. */
const HEROS = partyWhoSchema.options[0];

/** Les genres de Condition sans champ requis. */
type GenreNu = { [C in Condition as C['kind']]: { kind: C['kind'] } extends C ? C['kind'] : never }[Condition['kind']];

/** ET, OU et NON enveloppent la condition courante. Une variante exigeant une faction, une sorte d'établissement ou une
 *  croissance n'est offerte que si le livre en fournit. */
export function recastSousCatalogue(cond: Condition, kind: Condition['kind'], cat: Catalogue): Condition | undefined {
  if (cond.kind === kind) return cond;
  switch (kind) {
    case 'always': return CONDITION_TOUJOURS;
    case 'flag': return { kind: 'flag', expr: '' };
    case 'time': return { kind: 'time', window: {} };
    case 'hasItem': return { kind: 'hasItem', objet: { id: objetSeme(cat) } };
    case 'money': return { kind: 'money', atLeast: { gold: 1 } };
    case 'activitesDuGroupe': return { kind: 'activitesDuGroupe', atLeast: 1 };
    case 'partyDead': return { kind: 'partyDead', who: HEROS };
    case 'etat': return { kind: 'etat', etat: '' };
    case 'compare': return { kind: 'compare', subject: { who: ACTEUR, field: 'woundsCurrent' }, op: '>=', value: 1 };
    case 'slThreshold': return { kind: 'slThreshold', op: '>=', value: 6 };
    case 'touches': return { kind: 'touches', op: '>=', value: 1 };
    case 'location': return { kind: 'location', is: hitLocationSchema.options[0] };
    case 'attackKind': return { kind: 'attackKind', is: 'morsure' };
    case 'typeDesDegats': {
      const type = cat['damage-types.json']?.[0];
      return type && { kind: 'typeDesDegats', is: { id: type.id } };
    }
    case 'armeAdverse': return { kind: 'armeAdverse', is: armeAdverseSchema.options[0] };
    case 'armeDuGroupe': return { kind: 'armeDuGroupe', marqueur: marqueurDeGroupeSchema.options[0] };
    case 'startleCause': return { kind: 'startleCause', is: startleCauseSchema.options[0] };
    case 'woundsDealt': return { kind: 'woundsDealt', op: '>', value: 0 };
    case 'engagedAdvantageGap': return { kind: 'engagedAdvantageGap', op: '>', value: 0 };
    case 'engagedAdvantageLead': return { kind: 'engagedAdvantageLead', op: '>', value: 0 };
    case 'domaineDeLObjet': return { kind: 'domaineDeLObjet', parmi: [''] as string[] as Extract<Condition, { kind: 'domaineDeLObjet' }>['parmi'] };
    case 'objetVise': {
      const [qualite] = collectionDuCatalogue('qualities', cat);
      return qualite && { kind, est: [qualite.id] };
    }
    case 'visiblePassive': return { kind: 'visiblePassive', who: ACTEUR };
    case 'ouvrage': return { kind, who: ACTEUR, sortes: [ouvrageSchema.options[0]] };
    case 'navire': return { kind: 'navire', who: ACTEUR };
    case 'personnageJoueur': return { kind: 'personnageJoueur', who: ACTEUR };
    case 'immunitePsychologique': return { kind: 'immunitePsychologique', who: ACTEUR };
    case 'profane': return { kind: 'profane', who: ACTEUR };
    case 'regarde': return { kind, vers: 'caster' };
    case 'eclairage': return { kind, who: ACTEUR, est: ['plein'] };
    case 'terrain': {
      const [terrain] = collectionDuCatalogue('terrains', cat);
      return terrain && { kind, who: ACTEUR, est: [terrain.id] };
    }
    case 'saison': return { kind, parmi: [saisonSchema.options[0]] };
    case 'milieu': {
      const [milieu] = collectionDuCatalogue('milieux', cat);
      return milieu && { kind, est: [milieu.id] };
    }
    case 'phenomene': {
      const [phenomene] = cat['arcane-phenomena.json']?.phenomena ?? [];
      return phenomene && { kind, est: [phenomene.id as Id<'phenomeneArcanique'>] };
    }
    case 'sortEnJeu': return { kind: 'sortEnJeu', est: 'durable' };
    case 'astreVisible': {
      const id = astreSeme(cat);
      return id === undefined ? undefined : { kind, astre: { id } };
    }
    case 'respectDesExigences': {
      const id = dieuSeme(cat);
      return id === undefined ? undefined : { kind, dieu: { id }, jours: 1 };
    }
    case 'interlocuteur': return { kind, groupes: [] };
    case 'ecartAvecLInterlocuteur': return { kind, ecart: 'echelon', op: '>=', value: 1 };
    case 'environnement': return { kind, est: 'sauvage' };
    case 'issueDEtape': return { kind, issue: 'suppressExposure' };
    case 'unAdversaire': return { kind, tel: CONDITION_TOUJOURS };
    case 'nature': return { kind, who: ACTEUR, est: 'bestial' };
    case 'allieAuContact': return { kind: 'allieAuContact', tel: CONDITION_TOUJOURS };
    case 'testDAction': {
      const id = actionSemee(cat);
      return id === undefined ? undefined : { kind, action: { id } };
    }
    case 'activiteDEtape':
    case 'testDActivite': {
      const id = activiteSemee(cat);
      return id === undefined ? undefined : { kind, activite: { id } };
    }
    case 'forceDuCamp': return { kind, camp: 'ennemis', atOrBelowPercent: 50 };
    case 'deDuTest': return { kind, value: 1 };
    case 'faitDeBataille': return { kind, fait: 'combatWon' };
    case 'lieuTenu': return { kind, camp: 'groupe', zone: { id: '' }, rounds: 1 };
    case 'nearestAlly': return { kind: 'nearestAlly', op: '>', value: 5 };
    case 'nearestFoe': return { kind: 'nearestFoe', op: '<=', value: 3 };
    case 'capability': return { kind: 'capability', who: ACTEUR, id: 'braveheart', op: '>=', value: 1 };
    case 'relation': return { kind: 'relation', who: ACTEUR, is: 'adversaire' };
    case 'has': return { kind: 'has', who: ACTEUR, what: 'group', ref: { id: '' } };
    case 'casterChaosDomain': return { kind: 'casterChaosDomain', is: 'nurgle' };
    case 'skill': return { kind: 'skill', id: '', who: HEROS };
    case 'talent': return { kind: 'talent', id: '', who: HEROS };
    case 'sorts': {
      const id = collectionDuCatalogue('spells', cat)[0]?.id;
      return id === undefined ? undefined : { kind, spells: [id], min: 1, who: HEROS };
    }
    case 'career': return { kind: 'career', id: '', who: HEROS };
    case 'species': return { kind: 'species', id: '', who: HEROS };
    case 'race': return { kind: 'race', id: '', who: HEROS };
    case 'sexe': return { kind: 'sexe', sex: 'F', who: HEROS };
    case 'motivation': return { kind: 'motivation', id: '', who: HEROS };
    case 'classeDeCarriere': {
      const id = classeSemee(cat);
      return id === undefined ? undefined : { kind, classes: [id] };
    }
    case 'casier': return { kind: 'casier', condamne: true };
    case 'contact': {
      const id = contactSeme(cat);
      return id === undefined ? undefined : { kind, sortes: [id] };
    }
    case 'soutien': return { kind, avocat: true };
    case 'effetDurable': return { kind: 'effetDurable', id: 'accuse-de-sorcellerie' };
    case 'status': return { kind: 'status', atLeast: { tier: 'bronze', standing: 1 }, who: HEROS };
    case 'tenant': {
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, tenant: { faction: { id } } };
    }
    case 'presente': {
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, lieu: { lieu: { id: LIEU_NEUF } }, faction: { id } };
    }
    case 'attitude': {
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, faction: { id }, relation: { faction: { id }, attitude: attitudeSchema.options[0] } };
    }
    case 'position': return { kind: 'position', lieu: { lieu: { id: LIEU_NEUF } } };
    case 'etablissements': {
      const id = sorteSemee(cat);
      return id === undefined ? undefined : { kind, sortes: [id], min: 1 };
    }
    case 'croissance': {
      const id = croissanceSemee(cat);
      return id === undefined ? undefined : { kind, croissance: { id } };
    }
    case 'jaugeDeCampagne': {
      const jauge = jaugeDeCampagneSemee(cat);
      const palier = jauge?.paliers?.[0]?.id;
      return jauge && palier !== undefined ? { kind, jauge: { id: jauge.id }, paliers: [palier] } : undefined;
    }
    case 'ravitaillement': return { kind, min: 1 };
    case 'contenanceAFlot': return { kind, min: 1 };
    case 'mouvementDuGroupe': return { kind, op: '<=', value: 3 };
    case 'beteAuTrait': {
      const id = traitSeme(cat);
      return id === undefined ? undefined : { kind, trait: { id } };
    }
    case 'abattu': {
      const id = groupeSeme(cat);
      return id === undefined ? undefined : { kind, target: { id } };
    }
    case 'faveurDue': return { kind, niveaux: ['majeure'] };
    case 'grief': {
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, lese: { id } };
    }
    case 'factionDuGroupe': {
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, faction: { id } };
    }
    case 'lieuxTenus':
    case 'membresVivants': {
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, faction: { id }, min: 1 };
    }
    case 'coffre': {
      return { kind, objet: { id: objetSeme(cat) as Id<'trapping'> }, min: 1 };
    }
    case 'regle': {
      const regle = regleSemee(cat);
      return regle === undefined ? undefined : { kind, rule: { id: regle.id }, value: regle.default };
    }
    case 'all': return { kind, of: cond.kind === 'any' ? cond.of : cond.kind === 'always' ? [] : [cond] };
    case 'any': return { kind, of: cond.kind === 'all' ? cond.of : cond.kind === 'always' ? [] : [cond] };
    case 'not': return { kind: 'not', of: cond };
    default: { kind satisfies GenreNu; return { kind } as Condition; }
  }
}

/** Statbloc personnalisé neuf, au libellé de la fiche qui le porte, sinon de la semence de profil.
 *  Sans semence ni libellé, le champ reste à saisir. Blessures dérivées de la Taille au spawn
 *  (LDB 85 ; `B` rempli = surcharge). */
export function emptyStatblock(label: string | undefined, cat: Catalogue): z.output<typeof customStatblockSchema> {
  return { type: 'statblock', label: label ?? cat['semences-de-scene.json']?.profil ?? '', char: { M: 4 } };
}

/** Fiche de héros COPIÉE du prétiré `p` : chacun des champs de `ficheDeHerosSchema`, sans son identité. #5704 */
export function ficheDeHerosDuPretire(p: EntreeDuDataset<'pregens'>): FicheDeHerosEcrite {
  return tableTotale(Object.keys(ficheDeHerosSchema.shape) as (keyof FicheDeHerosEcrite)[], (k) => p[k]) as FicheDeHerosEcrite;
}
