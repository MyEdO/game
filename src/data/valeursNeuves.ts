/**
 * VALEURS NEUVES DE L'ATELIER (#3059) qui ne lisent que les schémas et la donnée : la Condition
 * convertie à un type (`recast`), les blocs neufs d'un Flow
 * authoré (`noeudTestNeuf`, `blocNeuf`), le statbloc personnalisé neuf (`emptyStatblock`), la fiche de héros copiée
 * d'un prétiré (`ficheDeHerosDuPretire`). Le défaut d'une union fermée est son PREMIER membre, lu au
 * schéma. Les fabriques qui lisent le moteur ou le monde vivent au noyau (`noyau/valeursNeuves.ts`).
 */
import { tableTotale } from '../lib/tableTotale';
import { EMPTY_FLOW, type Condition } from '../engine/flowCore';
import type { CustomStatblock } from '../engine/statblock';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import type { Catalogue, EntreeDuDataset } from './schemas/catalogue/catalogue';
import { classeSemee, croissanceSemee, factionSemee, objetSeme, regleSemee, sorteSemee } from './schemas/catalogue/semences';
import { ficheDeHerosSchema, type FicheDeHerosEcrite } from './schemas/grammaire/ficheDeHeros';
import type { FlowDeScene } from './schemas/defs-scenes/effets';
import { actorRefSchema, partyWhoSchema, startleCauseSchema } from './schemas/grammaire/mecanique';
import { armeAdverseSchema, hitLocationSchema } from './schemas/grammaire/valeurs';
import { LIEU_NEUF } from './schemas/grammaire/lieu';
import { attitudeSchema } from './schemas/grammaire/faction';

/** La Condition « Toujours » : l'absence de condition d'un `when`. */
export const CONDITION_TOUJOURS: Condition = { kind: 'always' };

/** Acteur d'une Condition neuve : le premier de `actorRefSchema`. */
const ACTEUR = actorRefSchema.options[0];
/** Héros visé par une Condition de groupe neuve : le premier de `partyWhoSchema`. */
const HEROS = partyWhoSchema.options[0];

/** La conversion historique attend une semence lorsque la condition exige une faction, une sorte d'établissement ou une croissance. */
export function recast(cond: Condition, kind: Condition['kind']): Condition {
  const neuve = recastSousCatalogue(cond, kind, catalogueDuProcessus());
  if (!neuve) throw new Error(`Condition « ${kind} » : le catalogue ne fournit aucune semence (faction, sorte d’établissement ou croissance).`);
  return neuve;
}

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
    case 'maladresse': return { kind: 'maladresse' };
    case 'location': return { kind: 'location', is: cond.kind === 'location' ? cond.is : hitLocationSchema.options[0] };
    case 'attackKind': return { kind: 'attackKind', is: cond.kind === 'attackKind' ? cond.is : 'morsure' };
    case 'armeAdverse': return { kind: 'armeAdverse', is: cond.kind === 'armeAdverse' ? cond.is : armeAdverseSchema.options[0] };
    case 'startleCause': return { kind: 'startleCause', is: cond.kind === 'startleCause' ? cond.is : startleCauseSchema.options[0] };
    case 'woundsDealt': return cond.kind === 'woundsDealt' ? cond : { kind: 'woundsDealt', op: '>', value: 0 };
    case 'engagedAdvantageGap': return cond.kind === 'engagedAdvantageGap' ? cond : { kind: 'engagedAdvantageGap', op: '>', value: 0 };
    case 'engagedAdvantageLead': return cond.kind === 'engagedAdvantageLead' ? cond : { kind: 'engagedAdvantageLead', op: '>', value: 0 };
    case 'foeInLoS': return { kind: 'foeInLoS' };
    case 'cibleEnVue': return cond.kind === 'cibleEnVue' ? cond : { kind: 'cibleEnVue' };
    case 'visiblePassive': return cond.kind === 'visiblePassive' ? cond : { kind: 'visiblePassive', who: ACTEUR };
    case 'navire': return cond.kind === 'navire' ? cond : { kind: 'navire', who: ACTEUR };
    case 'hiddenFromFoes': return { kind: 'hiddenFromFoes' };
    case 'engaged': return { kind: 'engaged' };
    case 'aBougeOuAgi': return { kind: 'aBougeOuAgi' };
    case 'elanEnJeu': return { kind: 'elanEnJeu' };
    case 'horsDeSonTerrain': return { kind: 'horsDeSonTerrain' };
    case 'etapeEnSaisonFroide': return { kind: 'etapeEnSaisonFroide' };
    case 'allieAuContact': return cond.kind === 'allieAuContact' ? cond : { kind: 'allieAuContact', tel: CONDITION_TOUJOURS };
    case 'crewTest': return { kind: 'crewTest' };
    case 'roundDeCombat': return { kind: 'roundDeCombat' };
    case 'nearestFoe': return cond.kind === 'nearestFoe' ? cond : { kind: 'nearestFoe', op: '<=', value: 3 };
    case 'capability': return cond.kind === 'capability' ? cond : { kind: 'capability', who: ACTEUR, id: 'braveheart', op: '>=', value: 1 };
    case 'relation': return cond.kind === 'relation' ? cond : { kind: 'relation', who: ACTEUR, is: 'adversaire' };
    case 'has': return cond.kind === 'has' ? cond : { kind: 'has', who: ACTEUR, what: 'group', ref: { id: '' } };
    case 'casterChaosDomain': return cond.kind === 'casterChaosDomain' ? cond : { kind: 'casterChaosDomain', is: 'nurgle' };
    case 'skill': return cond.kind === 'skill' ? cond : { kind: 'skill', id: '', who: HEROS };
    case 'talent': return cond.kind === 'talent' ? cond : { kind: 'talent', id: '', who: HEROS };
    case 'career': return cond.kind === 'career' ? cond : { kind: 'career', id: '', who: HEROS };
    case 'species': return cond.kind === 'species' ? cond : { kind: 'species', id: '', who: HEROS };
    case 'classeDeCarriere': {
      if (cond.kind === kind) return cond;
      const id = classeSemee(cat);
      return id === undefined ? undefined : { kind, classes: [id] };
    }
    case 'expertConnu': return { kind: 'expertConnu' };
    case 'effetDurable': return cond.kind === 'effetDurable' ? cond : { kind: 'effetDurable', id: 'accuse-de-sorcellerie' };
    case 'status': return cond.kind === 'status' ? cond : { kind: 'status', atLeast: { tier: 'bronze', standing: 1 }, who: HEROS };
    case 'tenant': {
      if (cond.kind === kind) return cond;
      const id = factionSemee(cat);
      return id === undefined ? undefined : { kind, lieu: { lieu: { id: LIEU_NEUF } }, tenant: { faction: { id } } };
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
    case 'ravitaillement': return cond.kind === kind ? cond : { kind, min: 1 };
    case 'contenanceAFlot': return cond.kind === kind ? cond : { kind, min: 1 };
    case 'interlude': return { kind };
    case 'dirigeant': return cond.kind === kind ? cond : { kind };
    case 'mecene': return cond.kind === kind ? cond : { kind };
    case 'mouvementDuGroupe': return cond.kind === kind ? cond : { kind, op: '<=', value: 3 };
    case 'groupeEnSelle': return { kind };
    case 'faveurDue': return cond.kind === kind ? cond : { kind, niveaux: ['majeure'] };
    case 'gereUneEntreprise': return cond.kind === kind ? cond : { kind };
    case 'devoirDIntermede': return { kind };
    case 'blocus': return cond.kind === kind ? cond : { kind };
    case 'jungle': return cond.kind === kind ? cond : { kind };
    case 'regle': {
      if (cond.kind === kind) return cond;
      const regle = regleSemee(cat);
      return regle === undefined ? undefined : { kind, regle: { id: regle.id }, valeur: regle.default };
    }
    case 'all': return { kind: 'all', of: cond.kind === 'all' || cond.kind === 'any' ? cond.of : cond.kind === 'always' ? [] : [cond] };
    case 'any': return { kind: 'any', of: cond.kind === 'all' || cond.kind === 'any' ? cond.of : cond.kind === 'always' ? [] : [cond] };
    case 'not': return { kind: 'not', of: cond.kind === 'not' ? cond.of : cond };
  }
}

/** Statbloc personnalisé neuf, au libellé de la fiche qui le porte, sinon de la semence de profil.
 *  Sans semence ni libellé, le champ reste à saisir. Blessures dérivées de la Taille au spawn
 *  (LDB 85 ; `B` rempli = surcharge). */
export function emptyStatblock(label: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): CustomStatblock {
  return { type: 'statblock', label: label ?? cat['semences-de-scene.json']?.profil ?? '', char: { M: 4 } };
}

/** Fiche de héros COPIÉE du prétiré `p` : chacun des champs de `ficheDeHerosSchema`, sans son identité. #5704 */
export function ficheDeHerosDuPretire(p: EntreeDuDataset<'pregens'>): FicheDeHerosEcrite {
  return tableTotale(Object.keys(ficheDeHerosSchema.shape) as (keyof FicheDeHerosEcrite)[], (k) => p[k]) as FicheDeHerosEcrite;
}

/** Nœud `test` NEUF : la compétence est la seule saisie laissée à l'auteur (sentinelle vide). Un nœud de
 *  document de scène, donc une instance de tout Flow de feuille `Effect`. */
export const noeudTestNeuf = (): Extract<FlowDeScene, { kind: 'test' }> => ({ kind: 'test', test: { skill: { id: '' }, difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });

/** Bloc NEUF du menu « + Bloc » d'un Flow : condition, test de compétence ou choix du joueur. */
export function blocNeuf(kind: Exclude<FlowDeScene['kind'], 'sequence' | 'effet'>): FlowDeScene {
  switch (kind) {
    case 'si': return { kind: 'si', condition: { kind: 'flag', expr: '' }, alors: EMPTY_FLOW };
    case 'test': return noeudTestNeuf();
    case 'choix': return { kind: 'choix', invite: '', oui: EMPTY_FLOW };
  }
}
