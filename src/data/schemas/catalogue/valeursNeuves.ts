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

/** ET, OU et NON enveloppent la condition courante. Une variante exigeant une faction, une sorte d'établissement ou une
 *  croissance n'est offerte que si le livre en fournit. */
export function recastSousCatalogue(cond: Condition, kind: Condition['kind'], cat: Catalogue): Condition | undefined {
  switch (kind) {
    case 'always': return CONDITION_TOUJOURS;
    case 'flag': return { kind: 'flag', expr: cond.kind === 'flag' ? cond.expr : '' };
    case 'time': return { kind: 'time', window: cond.kind === 'time' ? cond.window : {} };
    case 'hasItem': return cond.kind === 'hasItem' ? cond : { kind: 'hasItem', objet: { id: objetSeme(cat) } };
    case 'money': return { kind: 'money', atLeast: cond.kind === 'money' ? cond.atLeast : { gold: 1 } };
    case 'activitesDuGroupe': return { kind: 'activitesDuGroupe', atLeast: cond.kind === 'activitesDuGroupe' ? cond.atLeast : 1 };
    case 'partyDead': return { kind: 'partyDead', who: cond.kind === 'partyDead' ? cond.who : HEROS };
    case 'etat': return cond.kind === 'etat' ? cond : { kind: 'etat', etat: '' };
    case 'compare': return cond.kind === 'compare' ? cond : { kind: 'compare', subject: { who: ACTEUR, field: 'woundsCurrent' }, op: '>=', value: 1 };
    case 'slThreshold': return cond.kind === 'slThreshold' ? cond : { kind: 'slThreshold', op: '>=', value: 6 };
    case 'testReussi': return { kind: 'testReussi' };
    case 'maladresse': case 'double': return { kind };
    case 'incantationCritique': return { kind: 'incantationCritique' };
    case 'touches': return cond.kind === 'touches' ? cond : { kind: 'touches', op: '>=', value: 1 };
    case 'location': return { kind: 'location', is: cond.kind === 'location' ? cond.is : hitLocationSchema.options[0] };
    case 'attackKind': return { kind: 'attackKind', is: cond.kind === 'attackKind' ? cond.is : 'morsure' };
    case 'typeDesDegats': {
      if (cond.kind === 'typeDesDegats') return cond;
      const type = cat['damage-types.json']?.[0];
      return type && { kind: 'typeDesDegats', is: { id: type.id } };
    }
    case 'armeAdverse': return { kind: 'armeAdverse', is: cond.kind === 'armeAdverse' ? cond.is : armeAdverseSchema.options[0] };
    case 'armeDuGroupe': return { kind: 'armeDuGroupe', marqueur: cond.kind === 'armeDuGroupe' ? cond.marqueur : marqueurDeGroupeSchema.options[0] };
    case 'startleCause': return { kind: 'startleCause', is: cond.kind === 'startleCause' ? cond.is : startleCauseSchema.options[0] };
    case 'woundsDealt': return cond.kind === 'woundsDealt' ? cond : { kind: 'woundsDealt', op: '>', value: 0 };
    case 'engagedAdvantageGap': return cond.kind === 'engagedAdvantageGap' ? cond : { kind: 'engagedAdvantageGap', op: '>', value: 0 };
    case 'engagedAdvantageLead': return cond.kind === 'engagedAdvantageLead' ? cond : { kind: 'engagedAdvantageLead', op: '>', value: 0 };
    case 'foeInLoS': return { kind: 'foeInLoS' };
    case 'cibleEnVue': return cond.kind === 'cibleEnVue' ? cond : { kind: 'cibleEnVue' };
    case 'domaineDeLObjet': return cond.kind === 'domaineDeLObjet' ? cond : { kind: 'domaineDeLObjet', parmi: [''] as string[] as Extract<Condition, { kind: 'domaineDeLObjet' }>['parmi'] };
    case 'objetVise': {
      if (cond.kind === kind) return cond;
      const [qualite] = collectionDuCatalogue('qualities', cat);
      return qualite && { kind, est: [qualite.id] };
    }
    case 'visiblePassive': return cond.kind === 'visiblePassive' ? cond : { kind: 'visiblePassive', who: ACTEUR };
    case 'ouvrage': return cond.kind === kind ? cond : { kind, who: ACTEUR, sortes: [ouvrageSchema.options[0]] };
    case 'navire': return cond.kind === 'navire' ? cond : { kind: 'navire', who: ACTEUR };
    case 'personnageJoueur': return cond.kind === 'personnageJoueur' ? cond : { kind: 'personnageJoueur', who: ACTEUR };
    case 'immunitePsychologique': return cond.kind === 'immunitePsychologique' ? cond : { kind: 'immunitePsychologique', who: ACTEUR };
    case 'profane': return cond.kind === 'profane' ? cond : { kind: 'profane', who: ACTEUR };
    case 'regarde': return cond.kind === kind ? cond : { kind, vers: 'caster' };
    case 'hiddenFromFoes': return { kind: 'hiddenFromFoes' };
    case 'eclairage': return cond.kind === kind ? cond : { kind, who: ACTEUR, est: ['plein'] };
    case 'terrain': {
      if (cond.kind === kind) return cond;
      const [terrain] = collectionDuCatalogue('terrains', cat);
      return terrain && { kind, who: ACTEUR, est: [terrain.id] };
    }
    case 'pleinAir': case 'dansLaBrume': case 'calculDHumeur': case 'seul': return { kind };
    case 'saison': return cond.kind === kind ? cond : { kind, parmi: [saisonSchema.options[0]] };
    case 'milieu': {
      if (cond.kind === kind) return cond;
      const [milieu] = collectionDuCatalogue('milieux', cat);
      return milieu && { kind, est: [milieu.id] };
    }
    case 'phenomene': {
      if (cond.kind === kind) return cond;
      const [phenomene] = cat['arcane-phenomena.json']?.phenomena ?? [];
      return phenomene && { kind, est: [phenomene.id as Id<'phenomeneArcanique'>] };
    }
    case 'enEspaceClos': return { kind: 'enEspaceClos' };
    case 'engaged': return { kind: 'engaged' };
    case 'aBougeOuAgi': return { kind: 'aBougeOuAgi' };
    case 'elanEnJeu': return { kind: 'elanEnJeu' };
    case 'parCeSort': return cond.kind === kind ? cond : { kind };
    case 'sortEnJeu': return { kind: 'sortEnJeu', est: 'durable' };
    case 'astreVisible': {
      if (cond.kind === kind) return cond;
      const id = astreSeme(cat);
      return id === undefined ? undefined : { kind, astre: { id } };
    }
    case 'objetIdentifie': return { kind };
    case 'respectDesExigences': {
      if (cond.kind === kind) return cond;
      const id = dieuSeme(cat);
      return id === undefined ? undefined : { kind, dieu: { id }, jours: 1 };
    }
    case 'interlocuteur': return cond.kind === kind ? cond : { kind, groupes: [] };
    case 'ecartAvecLInterlocuteur': return cond.kind === kind ? cond : { kind, ecart: 'echelon', op: '>=', value: 1 };
    case 'environnement': return cond.kind === kind ? cond : { kind, est: 'sauvage' };
    case 'horsDeSonTerrain': return { kind: 'horsDeSonTerrain' };
    case 'legitimeDefense': return { kind };
    case 'etapeEnSaisonFroide': return { kind: 'etapeEnSaisonFroide' };
    case 'issueDEtape': return cond.kind === kind ? cond : { kind, issue: 'suppressExposure' };
    case 'derniereEtape': return { kind: 'derniereEtape' };
    case 'unAdversaire': return cond.kind === 'unAdversaire' ? cond : { kind: 'unAdversaire', tel: CONDITION_TOUJOURS };
    case 'nature': return cond.kind === 'nature' ? cond : { kind: 'nature', who: ACTEUR, est: 'bestial' };
    case 'allieAuContact': return cond.kind === 'allieAuContact' ? cond : { kind: 'allieAuContact', tel: CONDITION_TOUJOURS };
    case 'testDAction': {
      if (cond.kind === kind) return cond;
      const id = actionSemee(cat);
      return id === undefined ? undefined : { kind, action: { id } };
    }
    case 'activiteDEtape':
    case 'testDActivite': {
      if (cond.kind === kind) return cond;
      const id = activiteSemee(cat);
      return id === undefined ? undefined : { kind, activite: { id } };
    }
    case 'roundDeCombat': return { kind: 'roundDeCombat' };
    case 'forceDuCamp': return cond.kind === kind ? cond : { kind, camp: 'ennemis', atOrBelowPercent: 50 };
    case 'deDuTest': return cond.kind === kind ? cond : { kind, value: 1 };
    case 'faitDeBataille': return cond.kind === kind ? cond : { kind, fait: 'combatWon' };
    case 'lieuTenu': return cond.kind === kind ? cond : { kind, camp: 'groupe', zone: { id: '' }, rounds: 1 };
    case 'surLesEaux': return cond.kind === kind ? cond : { kind };
    case 'nearestAlly': return cond.kind === 'nearestAlly' ? cond : { kind: 'nearestAlly', op: '>', value: 5 };
    case 'nearestFoe': return cond.kind === 'nearestFoe' ? cond : { kind: 'nearestFoe', op: '<=', value: 3 };
    case 'capability': return cond.kind === 'capability' ? cond : { kind: 'capability', who: ACTEUR, id: 'braveheart', op: '>=', value: 1 };
    case 'relation': return cond.kind === 'relation' ? cond : { kind: 'relation', who: ACTEUR, is: 'adversaire' };
    case 'has': return cond.kind === 'has' ? cond : { kind: 'has', who: ACTEUR, what: 'group', ref: { id: '' } };
    case 'casterChaosDomain': return cond.kind === 'casterChaosDomain' ? cond : { kind: 'casterChaosDomain', is: 'nurgle' };
    case 'skill': return cond.kind === 'skill' ? cond : { kind: 'skill', id: '', who: HEROS };
    case 'talent': return cond.kind === 'talent' ? cond : { kind: 'talent', id: '', who: HEROS };
    case 'sorts': {
      if (cond.kind === kind) return cond;
      const id = collectionDuCatalogue('spells', cat)[0]?.id;
      return id === undefined ? undefined : { kind, spells: [id], min: 1, who: HEROS };
    }
    case 'career': return cond.kind === 'career' ? cond : { kind: 'career', id: '', who: HEROS };
    case 'species': return cond.kind === 'species' ? cond : { kind: 'species', id: '', who: HEROS };
    case 'race': return cond.kind === 'race' ? cond : { kind: 'race', id: '', who: HEROS };
    case 'sexe': return cond.kind === 'sexe' ? cond : { kind: 'sexe', sex: 'F', who: HEROS };
    case 'motivation': return cond.kind === 'motivation' ? cond : { kind: 'motivation', id: '', who: HEROS };
    case 'classeDeCarriere': {
      if (cond.kind === kind) return cond;
      const id = classeSemee(cat);
      return id === undefined ? undefined : { kind, classes: [id] };
    }
    case 'expertConnu': return cond.kind === kind ? cond : { kind };
    case 'casier': return cond.kind === 'casier' ? cond : { kind: 'casier', condamne: true };
    case 'contact': {
      if (cond.kind === kind) return cond;
      const id = contactSeme(cat);
      return id === undefined ? undefined : { kind, sortes: [id] };
    }
    case 'soutien': return cond.kind === kind ? cond : { kind, avocat: true };
    case 'effetDurable': return cond.kind === 'effetDurable' ? cond : { kind: 'effetDurable', id: 'accuse-de-sorcellerie' };
    case 'status': return cond.kind === 'status' ? cond : { kind: 'status', atLeast: { tier: 'bronze', standing: 1 }, who: HEROS };
    case 'tenant': {
      if (cond.kind === kind) return cond;
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, tenant: { faction: { id } } };
    }
    case 'presente': {
      if (cond.kind === kind) return cond;
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, lieu: { lieu: { id: LIEU_NEUF } }, faction: { id } };
    }
    case 'attitude': {
      if (cond.kind === kind) return cond;
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, faction: { id }, relation: { faction: { id }, attitude: attitudeSchema.options[0] } };
    }
    case 'position': return cond.kind === 'position' ? cond : { kind: 'position', lieu: { lieu: { id: LIEU_NEUF } } };
    case 'etablissements': {
      if (cond.kind === kind) return cond;
      const id = sorteSemee(cat);
      return id === undefined ? undefined : { kind, sortes: [id], min: 1 };
    }
    case 'croissance': {
      if (cond.kind === kind) return cond;
      const id = croissanceSemee(cat);
      return id === undefined ? undefined : { kind, croissance: { id } };
    }
    case 'jaugeDeCampagne': {
      if (cond.kind === kind) return cond;
      const jauge = jaugeDeCampagneSemee(cat);
      const palier = jauge?.paliers?.[0]?.id;
      return jauge && palier !== undefined ? { kind, jauge: { id: jauge.id }, paliers: [palier] } : undefined;
    }
    case 'ravitaillement': return cond.kind === kind ? cond : { kind, min: 1 };
    case 'contenanceAFlot': return cond.kind === kind ? cond : { kind, min: 1 };
    case 'interlude': return cond.kind === kind ? cond : { kind };
    case 'dirigeant': return cond.kind === kind ? cond : { kind };
    case 'mecene': return cond.kind === kind ? cond : { kind };
    case 'mouvementDuGroupe': return cond.kind === kind ? cond : { kind, op: '<=', value: 3 };
    case 'groupeEnSelle': return { kind };
    case 'bateau': return cond.kind === kind ? cond : { kind };
    case 'beteAuTrait': {
      if (cond.kind === kind) return cond;
      const id = traitSeme(cat);
      return id === undefined ? undefined : { kind, trait: { id } };
    }
    case 'abattu': {
      if (cond.kind === kind) return cond;
      const id = groupeSeme(cat);
      return id === undefined ? undefined : { kind, target: { id } };
    }
    case 'faveurDue': return cond.kind === kind ? cond : { kind, niveaux: ['majeure'] };
    case 'gereUneEntreprise': return cond.kind === kind ? cond : { kind };
    case 'devoirDIntermede':
    case 'penitenceAFaire':
    case 'intrigue': return { kind };
    case 'ouvrageSansDefaut': case 'brassageSansAtelier': return { kind };
    case 'blocus': return cond.kind === kind ? cond : { kind };
    case 'ruineAnnoncee': return cond.kind === kind ? cond : { kind };
    case 'terreTenue': return cond.kind === kind ? cond : { kind };
    case 'jungle': return cond.kind === kind ? cond : { kind };
    case 'presenceDuGuet': return cond.kind === kind ? cond : { kind };
    case 'lotsIllicites': return cond.kind === kind ? cond : { kind };
    case 'agglomeration': return cond.kind === kind ? cond : { kind };
    case 'grief': {
      if (cond.kind === kind) return cond;
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, lese: { id } };
    }
    case 'factionDuGroupe': {
      if (cond.kind === kind) return cond;
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, faction: { id } };
    }
    case 'lieuxTenus':
    case 'membresVivants': {
      if (cond.kind === kind) return cond;
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, faction: { id }, min: 1 };
    }
    case 'coffre': {
      if (cond.kind === kind) return cond;
      return { kind, objet: { id: objetSeme(cat) as Id<'trapping'> }, min: 1 };
    }
    case 'regle': {
      if (cond.kind === kind) return cond;
      const regle = regleSemee(cat);
      return regle === undefined ? undefined : { kind, rule: { id: regle.id }, value: regle.default };
    }
    case 'all': return { kind: 'all', of: cond.kind === 'all' || cond.kind === 'any' ? cond.of : cond.kind === 'always' ? [] : [cond] };
    case 'any': return { kind: 'any', of: cond.kind === 'all' || cond.kind === 'any' ? cond.of : cond.kind === 'always' ? [] : [cond] };
    case 'not': return { kind: 'not', of: cond.kind === 'not' ? cond.of : cond };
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
