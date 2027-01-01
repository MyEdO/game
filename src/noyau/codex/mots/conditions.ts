/** Les conditions du Codex en mots. */
import { type Echelle, estContinue, sceneMetresPerTile } from '../../../geometry/grid';
import type { PlayerText } from '../../../i18n/playerText';
import { pluriel, t } from '../../../i18n';
import { type Catalogue, collectionDuCatalogue, entreeDe, libelleDe } from '../../../data/schemas/catalogue/catalogue';
import { garanti } from '../../../lib/garanti';
import { dataLabel } from '../../../data/schemas/dataLabel';
import { findSaturationLevelById } from '../../../data/schemas/catalogue/arcanePhenomena';
import { groupesLabel, refLabel } from '../../../data/schemas/catalogue/libelles';
import {
  type ActorRef,
  type CompareOp,
  type CompareSubject,
  type Condition,
  type NoeudDeRepartition,
  type PartySelector,
  designeLArgument,
} from '../../../engine/flowCore';
import { type EcartDeStatut, abimeDuBateauSchema, capaciteDeCombatSchema, domaineDuChaosSchema } from '../../../data/schemas/grammaire/mecanique/conditions';
import {
  effetDesigne,
  factionEcrite,
  libelleDuPalier,
  lieuEcrit,
  marqueNommee,
  ouLesLibelles,
  relationEcrite,
  sourceNommee,
  stateItal,
  tenantEcrit,
  whoLabel,
} from './noms';
import { CHAR_LABELS, HIT_LOCATION_LABELS } from '../../../engine/types';
import type { RefDeLieuEcrite } from '../../../data/schemas/grammaire/lieu';
import type { EtatDeclare } from '../../../data/schemas/defs-scenes/formes-d-etat';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { libelleDEtat } from '../libellesNarratifs';
import { formatMoney, fromBrass, libelleDEchelon, libelleDuStatut } from '../../../engine/money';
import type { CreneauHoraire } from '../../../engine/clock';
import { LIBELLES_DE_TAILLE } from '../../../data/schemas/defs-scenes/worldmap';
import { seuilDuPalier } from '../../../engine/tests';
import { getTestPolicy } from '../../../engine/testPolicy';
import { assertNever, humanizeFormula, nombreEtParDR, plural } from './nombres';
import { libelleDeValeur, valeursSous } from '../../../data/schemas/grammaire/meta';
import { saisonSchema } from '../../../data/schemas/grammaire/valeurs/meteo';
import {
  attackKindSchema,
  campSchema,
  environnementDeSceneSchema,
  natureSchema,
  ouvrageSchema,
  factureSchema,
  faitDeBatailleSchema,
} from '../../../data/schemas/grammaire/valeurs/enums';
import { armeAdverseSchema, marqueurDeGroupeSchema } from '../../../data/schemas/grammaire/valeurs/armure';
import { libelleDElan } from '../../../engine/elan';
import { natureDObjetSchema, stageOutcomeSchema } from '../../../data/schemas/grammaire/mecanique/valeursDOp';
import { graviteSchema } from '../../../data/schemas/grammaire/justice';
import { relationDuContactSchema, serviceDuContactSchema } from '../../../data/schemas/grammaire/contacts';
import { cibleDeRef, libelleDeCible } from '../../../engine/psych/ciblage';
import { favorLevelSchema } from '../../../data/schemas/grammaire/valeurs/recolte';
import { marqueDeLaSorte } from '../../../engine/croissances';

/** `distance`, chiffrée dans l'unité du plan, à l'échelle `echelle` de la scène : en mètres, au décimètre, sur un plan sans
 *  cases, en cases sinon. LDB 15 l.12 */
export const distanceEnMots = (distance: number, echelle?: Echelle): PlayerText => (estContinue(echelle)
  ? t('distance.metres', { m: (Math.round(distance * echelle.metresParUnite * 10) / 10).toLocaleString('fr-FR') })
  : t('distance.cases', { n: distance, s: pluriel(distance) }));

/** Libellés JOUEUR d'un camp / d'une relation (enum FERMÉ, pas un id de registre) — pendant naturel des
 *  libellés d'atelier (« adversaire (camp ≠) »). */
const REL_PLAYER: Record<Extract<Condition, { kind: 'relation' }>['is'], string> = {
  soi: 'lui-même', allie: 'un allié', adversaire: 'un adversaire',
  groupe: 'un membre du groupe', neutre: 'un neutre', ennemis: 'un ennemi',
};

/** L'objet `id` et l'article indéfini de son `accord`. */
const nomAvecArticle = (id: string, cat: Catalogue): string =>
  t(`codex.un.${garanti(entreeDe('trappings', id, cat), id, 'objet nommé').accord}` as const, { nom: refLabel('trappings', { id }, undefined, cat) });

// ---------------------------------------------------------------------------
// Condition
// ---------------------------------------------------------------------------

/** Comparateur en toutes lettres (`neg` inverse l'opérateur, De Morgan pour une négation naturelle). */
function opWord(op: CompareOp, neg: boolean): string {
  const table: Record<CompareOp, string> = {
    '>=': 'est au moins', '<=': 'est au plus', '==': 'égale', '<': 'est inférieur à', '>': 'est supérieur à',
  };
  const negTable: Record<CompareOp, string> = {
    '>=': 'est inférieur à', '<=': 'est supérieur à', '==': 'ne vaut pas', '<': 'est au moins', '>': 'est au plus',
  };
  return neg ? negTable[op] : table[op];
}

/** Ce que mesure un écart de Statut, en tête de phrase. */
const libelleDeLEcart = (ecart: EcartDeStatut): PlayerText => t(ecart === 'echelon' ? 'codex.ecart.echelon' : 'codex.ecart.statut');

/** Nom du membre d'une comparaison (donnée fixe / valeur d'État / Caractéristique / Compétence) rattaché à son acteur. */
function subjectNoun(s: CompareSubject, cat: Catalogue, auteur?: PlayerText): string {
  if (typeof s === 'number') return String(s);
  if ('tire' in s) return humanizeFormula(s, cat);
  const who = whoLabel(s.who, auteur);
  if ('etat' in s) {
    const etats = [s.etat].flat();
    return etats.length ? t('codex.sujet.etats', { etat: etats.map((id) => stateItal(id, cat)).join(' et '), qui: who }) : t('codex.sujet.tousLesEtats', { qui: who });
  }
  if ('characteristic' in s) return t(s.bonus ? 'codex.sujet.bonus' : 'codex.sujet.car', { car: CHAR_LABELS[s.characteristic], qui: who });
  if ('skill' in s) return t('codex.sujet.competence', { competence: refLabel('skills', s.skill, undefined, cat), qui: who });
  if ('dosesDuJour' in s) return t('codex.sujet.dosesDuJour', { objet: refLabel('trappings', s.dosesDuJour, undefined, cat), qui: who });
  if ('jauge' in s) return t('codex.sujet.jauge', { jauge: refLabel('jauges', s.jauge, undefined, cat), qui: who });
  if ('ecartAvecLeLieu' in s) return t('codex.sujet.ecart.lieu', { ecart: libelleDeLEcart(s.ecartAvecLeLieu), qui: who });
  if ('ecart' in s) return t('codex.sujet.ecart', { ecart: libelleDeLEcart(s.ecart), qui: who, autre: whoLabel(s.who === 'caster' ? 'target' : 'caster') });
  const FIELD: Record<typeof s.field, string> = {
    woundsCurrent: 'les PB', woundsMax: 'les PB maximum', altitude: 'la hauteur au-dessus du sol', size: 'la Taille', cranDeTaille: 'le cran de Taille', advantage: "l'Avantage", blessuresRecues: 'les Blessures reçues de la touche',
    armureDuCorps: "l'Armure portée au corps", armureDeLaTete: "l'Armure portée à la tête", armureTouchee: "l'Armure portée à la Localisation touchée", armureDeLObjet: "l'Armure de cet objet à la Localisation touchée", armureDeMetal: "l'Armure de métal portée", enCourse: 'la course en cours', meilleureArme: 'les Dégâts de la meilleure arme', armesAPoudre: 'les armes à poudre portées', armesADistance: 'les armes à distance portées', sortsConnus: 'les Sorts connus', piecesEnEtat: 'les pièces en état de tirer', allonge: 'le rang d’Allonge de l’arme de mêlée', initiativeDeCombat: "l'Initiative de combat", joursSansManger: 'les jours sans manger', age: "l'âge", blessuresCritiques: 'les Blessures critiques portées', destin: 'les Points de Destin', mouvement: 'le Mouvement', altitudeEnPieds: "l'altitude", excesDeProfondeur: 'la profondeur au-delà de la profondeur sûre', mats: 'le nombre de mâts',
    chance: 'les Points de Chance', focalisation: 'le DR de Focalisation en cours', minutesDepuisCorruption: 'les minutes depuis le dernier gain de Corruption',
    heuresDepuisLaMort: 'les heures depuis la mort', corruption: 'les Points de Corruption', peche: 'les Points de Péché', echelonDeStatut: "l'Échelon de Statut (0 Bronze, 1 Argent, 2 Or)",
  };
  return t('codex.sujet.champ', { champ: FIELD[s.field], qui: who });
}

/** Comparaison NATURELLE — cas privilégié « porte / ne porte pas l'État X » quand le sujet est un État. */
function comparePhrase(c: Extract<Condition, { kind: 'compare' }>, neg: boolean, cat: Catalogue, auteur?: PlayerText): string {
  if (typeof c.subject === 'object' && 'etat' in c.subject && typeof c.subject.etat === 'string' && typeof c.value === 'number') {
    const holds = (c.op === '>=' || c.op === '>') && c.value >= 1;
    const absent = (c.op === '==' && c.value === 0) || (c.op === '<' && c.value <= 1);
    if (holds || absent) {
      const carries = holds !== neg; // « porte » vrai si (seuil de présence) XOR négation
      return t(carries ? 'codex.cmp.porte' : 'codex.cmp.nePortePas', { qui: whoLabel(c.subject.who, auteur), etat: stateItal(c.subject.etat, cat) });
    }
  }
  const rhs = `${typeof c.value === 'object' && 'tire' in c.value && c.value.facteur !== undefined ? `${c.value.facteur} × ` : ''}${subjectNoun(c.value, cat, auteur)}`;
  return `${subjectNoun(c.subject, cat, auteur)} ${opWord(c.op, neg)} ${rhs}`;
}

/** Fenêtre horaire lisible (« entre 06:00 et 18:00 »). */
export function timePhrase(w: { afterHour?: number; afterMinute?: number; beforeHour?: number; beforeMinute?: number; mois?: CreneauHoraire['mois'] }, cat: Catalogue): string {
  const pad = (n?: number) => String(n ?? 0).padStart(2, '0');
  const a = w.afterHour != null ? `${pad(w.afterHour)}:${pad(w.afterMinute)}` : null;
  const b = w.beforeHour != null ? `${pad(w.beforeHour)}:${pad(w.beforeMinute)}` : null;
  const heure = a && b ? t('codex.heure.entre', { a, b }) : a ? t('codex.heure.apres', { a }) : b ? t('codex.heure.avant', { b }) : null;
  const mois = w.mois ? t('codex.heure.enMois', { mois: w.mois.map((id) => dataLabel(garanti(entreeDe('calendarMonths', id, cat), id, 'mois').label)).join(t('codex.ou')) }) : null;
  return heure && mois ? `${heure}, ${mois}` : heure ?? mois ?? t('codex.heure.toute');
}

/** Sujets d'acteur (`whoLabel`) susceptibles de se répéter en tête de clauses conjointes. */
const clauseSubjects = (auteur?: PlayerText): string[] => [whoLabel('caster', auteur), whoLabel('target')];

/** Dédoublonne le sujet répété en tête de clauses jointes : « la cible est un adversaire ET la cible ne
 *  possède pas … » → « … ET ne possède pas … ». Ne retire le sujet que si la clause ET sa précédente
 *  partagent EXACTEMENT le même sujet en tête (sûreté grammaticale : sinon on conserve le sujet). */
function dedupSubjects(parts: string[], auteur?: PlayerText): string[] {
  return parts.map((p, i) => {
    if (i === 0) return p;
    const subj = clauseSubjects(auteur).find((s) => p.startsWith(`${s} `) && parts[i - 1].startsWith(`${s} `));
    return subj ? p.slice(subj.length + 1) : p;
  });
}

/** Le lieu d'une Condition de lieu, par son id ; absent, le lieu évalué (`MondeEnLecture.lieuEvalue`). MyEdO/game#5480 */
const lieuDeLaConditionEcrit = (lieu: RefDeLieuEcrite | undefined): string => (lieu ? lieuEcrit(lieu) : t('codex.lieuEvalue'));

/** La nature de contrebande `id` par son libellé au catalogue `cat`. */
const natureEcrite = (id: string, cat: Catalogue): string => garanti(cat['contrebande.json'].natures.find((n) => n.id === id), id, 'nature de contrebande').label;

/** La rangée `id` de la collection `collection` d'une méthode d'intrigue, par son libellé. */
const nomDansLesMethodes = (collection: 'actes' | 'adhesions' | 'complexites', id: string, cat: Catalogue): string =>
  garanti(collectionDuCatalogue('methodesDIntrigue', cat).flatMap((m): readonly { id: string; label: string }[] => m[collection]).find((x) => x.id === id), id, 'rangée de méthode d’intrigue').label;

/** Condition en clause NATURELLE. `neg` porte la négation (poussée dans la feuille — « ne possède pas … »,
 *  De Morgan sur `all`/`any` — au lieu d'un « NON( … ) » d'atelier). SOURCE UNIQUE joueur des Conditions.
 *  `auteur` : le nom de l'acteur `caster`, le lanceur à défaut (le porteur d'une manœuvre, #7491) ; sous lui, « Engagé »
 *  se dit du début de son tour (`SUJETS_DE_L_OUVERTURE`, `defs/creatures/maneuvers.ts`).
 *  `etats` : les états de campagne qui libellent `etat` et `who: { etat }` (#2539), fournis par l'appelant. */
export function humanizeCondition(c: Condition, etats: readonly EtatDeclare[], neg = false, cat: Catalogue = catalogueDuProcessus(), auteur?: PlayerText): string {
  const who = (r: ActorRef) => whoLabel(r, auteur);
  const sujetDuGroupe = (w: PartySelector | undefined): string =>
    typeof w === 'object' ? t('codex.groupe.designe', { etat: libelleDEtat(etats, w.etat) }) : t(`codex.groupe.${w ?? 'any'}`);
  switch (c.kind) {
    case 'always': return t(neg ? 'codex.c.jamais' : 'codex.c.toujours');
    case 'flag': return t(neg ? 'codex.c.flag.non' : 'codex.c.flag', { expr: c.expr });
    case 'time': return neg ? t('codex.c.time.non', { creneau: timePhrase(c.window, cat) }) : timePhrase(c.window, cat);
    case 'hasItem': {
      const label = c.objet ? refLabel('trappings', c.objet, undefined, cat) : '';
      if (!c.objet) return t(neg ? 'codex.c.hasItem.deLaCible.non' : 'codex.c.hasItem.deLaCible');
      if (c.provenance) return t(neg ? 'codex.c.hasItem.provenance.non' : 'codex.c.hasItem.provenance', { objet: label });
      const cle = c.duTrajet ? (neg ? 'codex.c.hasItem.duTrajet.non' : 'codex.c.hasItem.duTrajet') : neg ? 'codex.c.hasItem.non' : 'codex.c.hasItem';
      const nature = c.natureDObjet ? t('codex.c.hasItem.nature', { objet: label, nature: libelleDeValeur(natureDObjetSchema, c.natureDObjet) }) : label;
      const objet = c.facture ? t('codex.c.hasItem.facture', { objet: nature, facture: libelleDeValeur(factureSchema, c.facture) }) : nature;
      return `${t(cle, { objet })}${c.count && c.count > 1 ? ` (×${c.count})` : ''}`;
    }
    case 'money': {
      const montant = formatMoney({ gold: c.atLeast.gold ?? 0, silver: c.atLeast.silver ?? 0, brass: c.atLeast.brass ?? 0 });
      return t(neg ? 'codex.c.money.non' : 'codex.c.money', { montant });
    }
    case 'partyDead': {
      if (!neg) return t('codex.c.partyDead', { sujet: sujetDuGroupe(c.who) });
      return c.who === 'all' ? t('codex.c.partyDead.nonTous') : c.who === 'any' ? t('codex.c.partyDead.nonAucun') : t('codex.c.partyDead.non', { sujet: sujetDuGroupe(c.who) });
    }
    case 'etat': {
      const nom = libelleDEtat(etats, c.etat);
      return c.value === undefined
        ? t(neg ? 'codex.c.etat.defini.non' : 'codex.c.etat.defini', { nom })
        : t(neg ? 'codex.c.etat.vaut.non' : 'codex.c.etat.vaut', { nom, valeur: libelleDEtat(etats, c.etat, c.value) });
    }
    case 'compare': return comparePhrase(c, neg, cat, auteur);
    case 'slThreshold': {
      const v = c.value;
      const valeur = typeof v === 'number' ? v : typeof v === 'string' ? `${c.op.startsWith('<') ? '−' : ''}${seuilDuPalier(v, getTestPolicy(cat).paliers)}` : `${v.facteur !== undefined && v.facteur !== 1 ? `${v.facteur} × ` : ''}${subjectNoun(v, cat, auteur)}`;
      return t(c.de ? `codex.c.slThreshold.${c.de}` : 'codex.c.slThreshold', { op: opWord(c.op, neg), valeur });
    }
    case 'testReussi': return t(c.critique ? (neg ? 'codex.c.testCritique.non' : 'codex.c.testCritique') : neg ? 'codex.c.testReussi.non' : 'codex.c.testReussi');
    case 'double': return t(neg ? 'codex.c.double.non' : 'codex.c.double');
    case 'maladresse': return t(neg ? 'codex.c.maladresse.non' : 'codex.c.maladresse');
    case 'touches': return t('codex.c.touches', { op: opWord(c.op, neg), valeur: c.value });
    case 'incantationCritique': return t(neg ? 'codex.c.incantationCritique.non' : 'codex.c.incantationCritique');
    case 'activitesDuGroupe':
      if (c.who) return t(neg ? 'codex.c.activitesDuHeros.non' : 'codex.c.activitesDuHeros', { sujet: sujetDuGroupe(c.who), n: c.atLeast, s: plural(c.atLeast, '', 's') });
      return t(neg ? 'codex.c.activitesDuGroupe.non' : 'codex.c.activitesDuGroupe', { n: c.atLeast });
    case 'location': return t(neg ? 'codex.c.location.non' : 'codex.c.location', { loc: HIT_LOCATION_LABELS[c.is] });
    case 'attackKind': return t(neg ? 'codex.c.attackKind.non' : 'codex.c.attackKind', { type: libelleDeValeur(attackKindSchema, c.is) });
    case 'typeDesDegats': return t(neg ? 'codex.c.typeDesDegats.non' : 'codex.c.typeDesDegats', { type: refLabel('damageTypes', c.is, undefined, cat) });
    case 'armeAdverse': return t(neg ? 'codex.c.armeAdverse.non' : 'codex.c.armeAdverse', { arme: libelleDeValeur(armeAdverseSchema, c.is) });
    case 'armeDuGroupe': return t(neg ? 'codex.c.armeDuGroupe.non' : 'codex.c.armeDuGroupe', { arme: c.groupe ? t('codex.c.armeDuGroupe.groupe', { groupe: refLabel('weaponGroups', c.groupe, undefined, cat) }) : c.marqueur ? libelleDeValeur(marqueurDeGroupeSchema, c.marqueur) : '' });
    case 'startleCause': return t(neg ? 'codex.c.startleCause.non' : 'codex.c.startleCause', { cause: t(c.is === 'noise' ? 'codex.c.startleCause.bruit' : 'codex.c.startleCause.magie') });
    case 'woundsDealt': return t('codex.c.woundsDealt', { op: opWord(c.op, neg), valeur: c.value });
    case 'engagedAdvantageGap': return libelleDElan('ecartEngage', { op: opWord(c.op, neg), valeur: c.value }, cat);
    case 'engagedAdvantageLead': return libelleDElan('avanceEngagee', { op: opWord(c.op, neg), valeur: c.value }, cat);
    case 'foeInLoS': return t(neg ? 'codex.c.foeInLoS.non' : 'codex.c.foeInLoS');
    case 'cibleEnVue': return t(neg
      ? (c.hostiles ? 'codex.c.cibleEnVue.hostile.non' : 'codex.c.cibleEnVue.non')
      : (c.hostiles ? 'codex.c.cibleEnVue.hostile' : 'codex.c.cibleEnVue'));
    case 'regarde': return c.vers === 'decor' ? t(neg ? 'codex.c.regarde.decor.non' : 'codex.c.regarde.decor', { decors: garanti(c.decors, c.kind, 'décors').map((id) => libelleDe('props', id, cat)).join(t('codex.ou')) }) : c.auContact && c.vers === 'caster' ? t(neg ? 'codex.c.regarde.caster.auContact.non' : 'codex.c.regarde.caster.auContact') : t(c.who ? (neg ? `codex.c.regarde.${c.who}.${c.vers}.non` : `codex.c.regarde.${c.who}.${c.vers}`) : neg ? `codex.c.regarde.${c.vers}.non` : `codex.c.regarde.${c.vers}`) + (c.feuMaxM ? t('codex.c.regarde.feuMaxM', { n: c.feuMaxM }) : '') + (c.auContact ? t('codex.c.regarde.auContact') : '');
    case 'hiddenFromFoes': return t(neg ? 'codex.c.hiddenFromFoes.non' : 'codex.c.hiddenFromFoes');
    case 'eclairage': return t(neg ? 'codex.c.eclairage.non' : 'codex.c.eclairage', { qui: c.objet === undefined ? who(c.who) : t('codex.c.eclairage.objet'), est: c.est.map((e) => t(`codex.c.eclairage.${e}`)).join(t('codex.ou')) });
    case 'terrain': return t(neg ? 'codex.c.terrain.non' : 'codex.c.terrain', { qui: who(c.who), est: c.est.map((id) => refLabel('terrains', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'saison': return t(neg ? 'codex.c.saison.non' : 'codex.c.saison', { saisons: c.parmi.map((id) => valeursSous(saisonSchema, cat)?.[id] ?? id).join(t('codex.ou')) });
    case 'dansLaBrume': return t(neg ? 'codex.c.dansLaBrume.non' : 'codex.c.dansLaBrume');
    case 'pleinAir': return t(neg ? 'codex.c.pleinAir.non' : 'codex.c.pleinAir');
    case 'seul': return t(neg ? 'codex.c.seul.non' : 'codex.c.seul');
    case 'calculDHumeur': return t(neg ? 'codex.c.calculDHumeur.non' : 'codex.c.calculDHumeur');
    case 'milieu': return t(neg ? 'codex.c.milieu.non' : 'codex.c.milieu', { est: c.est.map((id) => refLabel('milieux', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'phenomene': return [
      ...(c.saturation ? [t(neg ? 'codex.c.saturation.non' : 'codex.c.saturation', { paliers: c.saturation.map((id) => dataLabel(garanti(findSaturationLevelById(id, cat), id, 'palier de Saturation').label)).join(t('codex.ou')) })] : []),
      ...(c.est ? [t(neg ? 'codex.c.phenomene.non' : 'codex.c.phenomene', { est: c.est.map((id) => refLabel('arcanePhenomena', { id }, undefined, cat)).join(t('codex.ou')) })] : []),
    ].join(t(neg ? 'codex.et' : 'codex.ou')) + (c.enJeu ? t('codex.c.phenomene.enJeu') : '') + (c.kmALaRonde === undefined ? '' : t('codex.c.phenomene.aLaRonde', { km: humanizeFormula(c.kmALaRonde, cat) }));
    case 'enEspaceClos': return t(neg ? 'codex.c.enEspaceClos.non' : 'codex.c.enEspaceClos');
    case 'engaged':
      if (c.auDebutDuTour) return t(neg ? 'codex.c.engaged.auDebutDuTour.non' : 'codex.c.engaged.auDebutDuTour', { qui: auteur ?? t('codex.c.engaged.auDebutDuTour.sujet') });
      return auteur
      ? t(neg ? 'codex.c.engaged.auteur.non' : 'codex.c.engaged.auteur', { qui: auteur })
      : t(neg ? 'codex.c.engaged.non' : 'codex.c.engaged');
    case 'aBougeOuAgi': return t(neg ? 'codex.c.aBougeOuAgi.non' : 'codex.c.aBougeOuAgi');
    case 'elanEnJeu': return t(neg ? 'codex.c.elanEnJeu.non' : 'codex.c.elanEnJeu');
    case 'parCeSort': return c.etat
      ? t(neg ? 'codex.c.parCeSort.etat.non' : 'codex.c.parCeSort.etat', { etat: stateItal(c.etat.id, cat) })
      : t(neg ? 'codex.c.parCeSort.non' : 'codex.c.parCeSort');
    case 'sortEnJeu': return t(neg ? `codex.c.sortEnJeu.${c.est}.non` : `codex.c.sortEnJeu.${c.est}`);
    case 'astreVisible': return designeLArgument(c.astre)
      ? t(neg ? 'codex.c.astreVisible.argument.non' : 'codex.c.astreVisible.argument')
      : t(neg ? 'codex.c.astreVisible.non' : 'codex.c.astreVisible', { astre: refLabel('astres', c.astre, undefined, cat) });
    case 'objetIdentifie': return t(neg ? 'codex.c.objetIdentifie.non' : 'codex.c.objetIdentifie');
    case 'respectDesExigences': return designeLArgument(c.dieu)
      ? t(neg ? 'codex.c.respectDesExigences.argument.non' : 'codex.c.respectDesExigences.argument', { n: c.jours })
      : t(neg ? 'codex.c.respectDesExigences.non' : 'codex.c.respectDesExigences', { dieu: refLabel('gods', c.dieu, undefined, cat), n: c.jours });
    case 'interlocuteur': return c.echelon !== undefined ? t(neg ? 'codex.c.interlocuteur.echelon.non' : 'codex.c.interlocuteur.echelon', { echelon: libelleDEchelon(c.echelon) }) : c.cibleDuSort !== undefined ? t(neg ? 'codex.c.interlocuteur.cibleDuSort.non' : 'codex.c.interlocuteur.cibleDuSort') : t(`codex.c.interlocuteur${c.groupes?.length === 1 ? '.un' : ''}${neg ? '.non' : ''}`, { groupes: groupesLabel(c.groupes ?? [], cat) });
    case 'ecartAvecLInterlocuteur': return t('codex.c.ecartAvecLInterlocuteur', { ecart: libelleDeLEcart(c.ecart), op: opWord(c.op, neg), valeur: c.value });
    case 'environnement': return t(neg ? 'codex.c.environnement.non' : 'codex.c.environnement', { est: libelleDeValeur(environnementDeSceneSchema, c.est) });
    case 'horsDeSonTerrain': return t(neg ? 'codex.c.horsDeSonTerrain.non' : 'codex.c.horsDeSonTerrain');
    case 'legitimeDefense': return t(neg ? 'codex.c.legitimeDefense.non' : 'codex.c.legitimeDefense');
    case 'etapeEnSaisonFroide': return t(neg ? 'codex.c.etapeEnSaisonFroide.non' : 'codex.c.etapeEnSaisonFroide');
    case 'derniereEtape': return t(neg ? 'codex.c.derniereEtape.non' : 'codex.c.derniereEtape');
    case 'activiteDEtape': return t(neg ? 'codex.c.activiteDEtape.non' : 'codex.c.activiteDEtape', { activite: refLabel('activities', c.activite, undefined, cat) });
    case 'issueDEtape': return t(neg ? 'codex.c.issueDEtape.non' : 'codex.c.issueDEtape', { issue: libelleDeValeur(stageOutcomeSchema, c.issue) });
    case 'unAdversaire': return t(neg ? 'codex.c.unAdversaire.non' : 'codex.c.unAdversaire', { tel: humanizeCondition(c.tel, etats, false, cat, auteur) });
    case 'allieAuContact': return t(neg ? 'codex.c.allieAuContact.non' : 'codex.c.allieAuContact', { tel: humanizeCondition(c.tel, etats, false, cat, auteur) });
    case 'testDAction': return t(neg ? 'codex.c.testDAction.non' : 'codex.c.testDAction', { action: refLabel('actions', c.action, undefined, cat) });
    case 'testDActivite': {
      if (!c.activite) return t(neg ? 'codex.c.testDActivite.jumelee.non' : 'codex.c.testDActivite.jumelee');
      const activite = refLabel('activities', c.activite, undefined, cat);
      const terrain = c.milieux ? t('codex.c.testDActivite.terrain', { milieux: ouLesLibelles('milieux', c.milieux, cat) }) : '';
      if (c.gibier === undefined) return t(neg ? 'codex.c.testDActivite.non' : 'codex.c.testDActivite', { activite, terrain });
      const gibier = c.gibier ? nomAvecArticle(c.gibier.id, cat) : t('codex.c.petitGibier');
      return t(neg ? 'codex.c.testDActivite.gibier.non' : 'codex.c.testDActivite.gibier', { activite, gibier, terrain });
    }
    case 'roundDeCombat': return t(neg ? 'codex.c.roundDeCombat.non' : 'codex.c.roundDeCombat');
    case 'forceDuCamp': return t(neg ? 'codex.c.forceDuCamp.non' : 'codex.c.forceDuCamp', { camp: libelleDeValeur(campSchema, c.camp), n: c.atOrBelowPercent });
    case 'deDuTest': return t(neg ? 'codex.c.deDuTest.non' : 'codex.c.deDuTest', { n: c.value });
    case 'faitDeBataille': return t(neg ? 'codex.c.faitDeBataille.non' : 'codex.c.faitDeBataille', { fait: libelleDeValeur(faitDeBatailleSchema, c.fait) });
    case 'lieuTenu': return t(neg ? 'codex.c.lieuTenu.non' : 'codex.c.lieuTenu', { camp: libelleDeValeur(campSchema, c.camp), zone: c.zone.id, n: c.rounds });
    case 'surLesEaux': return t(neg ? 'codex.c.surLesEaux.non' : 'codex.c.surLesEaux', { eaux: c.voie ? t('codex.c.surLesEaux.voie', { voie: refLabel('voiesDeDeplacement', c.voie, undefined, cat).toLowerCase() }) : t('codex.c.surLesEaux.toutes'), connues: c.connues ? t('codex.c.surLesEaux.connues') : '' });
    case 'nearestFoe': return t('codex.c.nearestFoe', { op: opWord(c.op, neg), distance: distanceEnMots(c.value, { metresParUnite: sceneMetresPerTile(null) }) });
    case 'nature': return t(neg ? 'codex.c.nature.non' : 'codex.c.nature', { qui: who(c.who), nature: libelleDeValeur(natureSchema, c.est) });
    case 'capability': return `${t(neg ? 'codex.c.capability.non' : 'codex.c.capability', { qui: who(c.who), id: libelleDeValeur(capaciteDeCombatSchema, c.id) })}${c.value != null ? ` (${c.op ?? '>='} ${c.value})` : ''}`;
    case 'relation': return t(neg ? 'codex.c.relation.non' : 'codex.c.relation', { qui: who(c.who), rel: REL_PLAYER[c.is] });
    case 'has': {
      const qui = who(c.who);
      if (c.what === 'talent') return t(neg ? 'codex.c.has.talent.non' : 'codex.c.has.talent', { qui, nom: refLabel('talents', c.ref, undefined, cat) });
      if (c.what === 'trait') return t(neg ? 'codex.c.has.trait.non' : 'codex.c.has.trait', { qui, nom: refLabel('traits', { id: c.ref.id }, undefined, cat) });
      if (c.what === 'psych') return t(neg ? 'codex.c.has.psych.non' : 'codex.c.has.psych', { qui, nom: refLabel('psychologies', { id: c.ref.id }, undefined, cat) });
      if (c.what === 'immunity') return t(neg ? 'codex.c.has.immunity.non' : 'codex.c.has.immunity', { qui, nom: refLabel('damageTypes', c.ref, undefined, cat) });
      if (c.what === 'possession') return t(c.porte ? (neg ? 'codex.c.has.possession.porte.non' : 'codex.c.has.possession.porte') : neg ? 'codex.c.has.possession.non' : 'codex.c.has.possession', { qui, nom: refLabel('trappings', c.ref, undefined, cat) });
      if (c.what === 'arme') return t(neg ? 'codex.c.has.arme.non' : 'codex.c.has.arme', { qui, nom: refLabel('trappings', c.ref, undefined, cat) });
      if (c.what === 'skill') return t(neg ? 'codex.c.has.skill.non' : 'codex.c.has.skill', { qui, nom: refLabel('skills', c.ref, undefined, cat) });
      if (c.what === 'sort') return t(neg ? 'codex.c.has.sort.non' : 'codex.c.has.sort', { qui, nom: refLabel('spells', c.ref, undefined, cat) });
      if (c.what === 'objet') return t(neg ? 'codex.c.has.objet.non' : 'codex.c.has.objet', { qui, nom: refLabel('trappings', c.ref, undefined, cat) });
      if (c.what === 'sequelle') return t(neg ? 'codex.c.has.sequelle.non' : 'codex.c.has.sequelle', { qui, nom: refLabel('traumas', c.ref, undefined, cat) });
      if (c.what === 'maladie') return t(neg ? 'codex.c.has.maladie.non' : 'codex.c.has.maladie', { qui, nom: refLabel('maladies', c.ref, undefined, cat) });
      if (c.what === 'effet') return t(neg ? 'codex.c.has.effet.non' : 'codex.c.has.effet', { qui, effet: effetDesigne(c, cat) });
      return t(neg ? 'codex.c.has.group.non' : 'codex.c.has.group', { qui, nom: refLabel('groups', { id: c.ref.id }, undefined, cat) });
    }
    case 'casterChaosDomain': return t(neg ? 'codex.c.casterChaosDomain.non' : 'codex.c.casterChaosDomain', { dieu: libelleDeValeur(domaineDuChaosSchema, c.is) });
    case 'objetVise': return t(neg ? 'codex.c.objetVise.non' : 'codex.c.objetVise', { est: c.est.map((id) => refLabel('qualities', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'domaineDeLObjet': return t(neg ? 'codex.c.domaineDeLObjet.non' : 'codex.c.domaineDeLObjet', { domaines: c.parmi.map((d) => refLabel('domains', { id: d }, undefined, cat)).join(', ') });
    case 'visiblePassive': return t(neg ? 'codex.c.visiblePassive.non' : 'codex.c.visiblePassive', { qui: who(c.who) });
    case 'navire': return t(c.voiles ? (neg ? 'codex.c.navire.voiles.non' : 'codex.c.navire.voiles') : neg ? 'codex.c.navire.non' : 'codex.c.navire', { qui: who(c.who) });
    case 'ouvrage': return t(neg ? 'codex.c.ouvrage.non' : 'codex.c.ouvrage', { qui: who(c.who), sortes: c.sortes.map((s) => libelleDeValeur(ouvrageSchema, s)).join(t('codex.ou')) });
    case 'personnageJoueur': return t(neg ? 'codex.c.personnageJoueur.non' : 'codex.c.personnageJoueur', { qui: who(c.who) });
    case 'profane': return t(neg ? 'codex.c.profane.non' : 'codex.c.profane', { qui: who(c.who) });
    case 'immunitePsychologique': return t(neg ? 'codex.c.immunitePsychologique.non' : 'codex.c.immunitePsychologique', { qui: who(c.who) });
    case 'skill': {
      const sujet = sujetDuGroupe(c.who);
      return `${t(neg ? 'codex.c.skill.non' : 'codex.c.skill', { sujet, nom: refLabel('skills', { id: c.id, spec: c.spec }, undefined, cat) })}${c.duTrajet ? t('codex.c.skill.duTrajet') : ''}${c.advances ? ` (≥${c.advances})` : ''}`;
    }
    case 'talent': return c.count !== undefined ? t(neg ? 'codex.c.talent.nombre.non' : 'codex.c.talent.nombre', { nombre: c.count, nom: refLabel('talents', { id: c.id, spec: c.spec }, undefined, cat) }) : t(neg ? 'codex.c.talent.non' : 'codex.c.talent', { sujet: sujetDuGroupe(c.who), nom: c.rang === undefined ? refLabel('talents', { id: c.id, spec: c.spec }, undefined, cat) : t('codex.c.talent.rang', { nom: refLabel('talents', { id: c.id, spec: c.spec }, undefined, cat), rang: c.rang }) });
    case 'sorts':
      if (c.domain) return t(neg ? 'codex.c.sorts.domaine.non' : 'codex.c.sorts.domaine', { sujet: sujetDuGroupe(c.who), min: c.min, domaine: refLabel('domains', c.domain, undefined, cat) })
        + (c.hors ? t('codex.c.sorts.hors', { sorts: c.hors.map((id) => refLabel('spells', { id }, undefined, cat)).join(', ') }) : '');
      return t(neg ? 'codex.c.sorts.non' : 'codex.c.sorts', { sujet: sujetDuGroupe(c.who), min: c.min, sorts: (c.spells ?? []).map((id) => refLabel('spells', { id }, undefined, cat)).join(', ') });
    case 'career':
      if (c.acheve !== undefined) return t(neg ? 'codex.c.career.acheve.non' : 'codex.c.career.acheve', { sujet: sujetDuGroupe(c.who), niveau: c.acheve, nom: refLabel('careers', { id: c.id }, undefined, cat) });
      return t(neg ? 'codex.c.career.non' : 'codex.c.career', { sujet: sujetDuGroupe(c.who), nom: refLabel('careers', { id: c.id }, undefined, cat) });
    case 'species': return t(neg ? 'codex.c.species.non' : 'codex.c.species', { sujet: sujetDuGroupe(c.who), nom: refLabel('especes', { id: c.id }, undefined, cat) });
    case 'race': return t(neg ? 'codex.c.race.non' : 'codex.c.race', { sujet: sujetDuGroupe(c.who), nom: refLabel('races', { id: c.id }, undefined, cat) });
    case 'motivation': return t(neg ? 'codex.c.motivation.non' : 'codex.c.motivation', { sujet: sujetDuGroupe(c.who), nom: refLabel('motivations', { id: c.id }, undefined, cat) });
    case 'classeDeCarriere': {
      const cle = c.depuis === 'toujours'
        ? (neg ? 'codex.c.classeDeCarriere.toujours.non' : 'codex.c.classeDeCarriere.toujours')
        : (neg ? 'codex.c.classeDeCarriere.non' : 'codex.c.classeDeCarriere');
      return t(cle, { sujet: sujetDuGroupe(undefined), classes: c.classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(t('codex.ou')) });
    }
    case 'expertConnu': return t(c.trompeur ? (neg ? 'codex.c.expertConnu.trompeur.non' : 'codex.c.expertConnu.trompeur') : neg ? 'codex.c.expertConnu.non' : 'codex.c.expertConnu', { sujet: sujetDuGroupe(undefined) });
    case 'casier': return t(neg ? 'codex.c.casier.non' : 'codex.c.casier', { sujet: sujetDuGroupe(undefined), lus: [
      ...(c.gravite ? [t('codex.c.casier.gravite', { gravite: libelleDeValeur(graviteSchema, c.gravite).toLowerCase() })] : []),
      ...(c.flagrant ? [t('codex.c.casier.flagrant')] : []), ...(c.contrebande ? [t('codex.c.casier.contrebande')] : []), ...(c.condamne ? [t('codex.c.casier.condamne')] : []),
    ].join(', ') });
    case 'contact': return t(neg ? 'codex.c.contact.non' : 'codex.c.contact', { sujet: sujetDuGroupe(undefined), lus: [
      c.sortes ? c.sortes.map((id) => refLabel('contacts', { id }, undefined, cat)).join(t('codex.ou')) : t('codex.c.contact.enJeu'),
      ...(c.service ? [t('codex.c.contact.service', { service: libelleDeValeur(serviceDuContactSchema, c.service).toLowerCase() })] : []),
      ...(c.relation ? [t('codex.c.contact.relation', { relation: libelleDeValeur(relationDuContactSchema, c.relation).toLowerCase() })] : []),
      ...(c.partout ? [t('codex.c.contact.partout')] : []),
    ].join(', ') });
    case 'soutien': return c.contacts
      ? t(neg ? 'codex.c.soutien.contacts.non' : 'codex.c.soutien.contacts', { sujet: sujetDuGroupe(undefined), sortes: c.contacts.map((id) => refLabel('contacts', { id }, undefined, cat)).join(t('codex.ou')) })
      : t(neg ? 'codex.c.soutien.avocat.non' : 'codex.c.soutien.avocat', { sujet: sujetDuGroupe(undefined) });
    case 'effetDurable': return t(neg ? 'codex.c.effetDurable.non' : 'codex.c.effetDurable', { sujet: c.who ? t('codex.c.effetDurable.interlocuteur') : sujetDuGroupe(undefined), effet: c.spell ? refLabel('spells', c.spell, undefined, cat) : effetDesigne({ effet: garanti(c.id, c.kind, 'effet durable'), surLeSort: c.surLeSort }, cat) });
    case 'status': {
      const cle = c.carriere === 'entree' ? (neg ? 'codex.c.status.entree.non' : 'codex.c.status.entree') : (neg ? 'codex.c.status.non' : 'codex.c.status');
      return t(cle, { sujet: sujetDuGroupe(c.who), statut: libelleDuStatut(c.atLeast) });
    }
    case 'tenant': return c.tenant === null
      ? t(neg ? 'codex.c.tenant.personne.non' : 'codex.c.tenant.personne', { lieu: lieuDeLaConditionEcrit(c.lieu) })
      : t(neg ? 'codex.c.tenant.non' : 'codex.c.tenant', { lieu: lieuDeLaConditionEcrit(c.lieu), tenant: tenantEcrit(c.tenant, (id) => libelleDEtat(etats, id), cat) });
    case 'dirigeant': return t(neg ? 'codex.c.dirigeant.non' : 'codex.c.dirigeant', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'presente': return t(neg ? 'codex.c.presente.non' : 'codex.c.presente', { faction: factionEcrite(c.faction, cat), lieu: lieuEcrit(c.lieu) });
    case 'attitude': return t(neg ? 'codex.c.attitude.non' : 'codex.c.attitude', { faction: factionEcrite(c.faction, cat), ...relationEcrite(c.relation, cat) });
    case 'position': return t(neg ? 'codex.c.position.non' : 'codex.c.position', { lieu: lieuEcrit(c.lieu) });
    case 'etablissements': {
      const sortes = c.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou'));
      const { marque } = c;
      const precisions = (c.duGroupe ? t('codex.c.etablissements.duGroupe') : '') + (c.deSonDieu ? t('codex.c.etablissements.deSonDieu') : '')
        + (c.niveau === undefined ? '' : t('codex.c.etablissements.niveau', { niveau: c.niveau }))
        + (c.pour ? t('codex.c.etablissements.pour', { activite: refLabel('activities', c.pour, undefined, cat) }) : '')
        + (marque ? t(marque.min === undefined ? 'codex.c.etablissements.marque' : 'codex.c.etablissements.marque.compte', { marque: marqueNommee(c.sortes, marque.id, cat), min: marque.min ?? '' }) : '');
      if (c.partout) return t(neg ? 'codex.c.etablissements.partout.non' : 'codex.c.etablissements.partout', { sortes }) + precisions;
      if (c.duHeros) return t(neg ? 'codex.c.etablissements.duHeros.non' : 'codex.c.etablissements.duHeros', { sortes }) + precisions;
      if (c.adhesion) return t(neg ? `codex.c.etablissements.${c.adhesion}.non` : `codex.c.etablissements.${c.adhesion}`, { sortes }) + precisions;
      return t(c.enFonction ? (neg ? 'codex.c.etablissements.enFonction.non' : 'codex.c.etablissements.enFonction') : (neg ? 'codex.c.etablissements.non' : 'codex.c.etablissements'), { lieu: lieuDeLaConditionEcrit(c.lieu), min: c.min, sortes }) + precisions;
    }
    case 'croissance': {
      const valeurs = { lieu: lieuDeLaConditionEcrit(c.lieu), croissance: refLabel('croissances', c.croissance, undefined, cat), palier: c.palier ?? '' };
      return c.palier === undefined
        ? t(neg ? 'codex.c.croissance.non' : 'codex.c.croissance', valeurs)
        : t(neg ? 'codex.c.croissance.palier.non' : 'codex.c.croissance.palier', valeurs);
    }
    case 'jaugeDeCampagne': return t(neg ? 'codex.c.jaugeDeCampagne.non' : 'codex.c.jaugeDeCampagne', {
      jauge: refLabel('jauges', c.jauge, undefined, cat), paliers: c.paliers.map((p) => libelleDuPalier(c.jauge.id, p, cat)).join(t('codex.ou')),
    });
    case 'ravitaillement': return t(neg ? 'codex.c.ravitaillement.non' : 'codex.c.ravitaillement', { lieu: lieuDeLaConditionEcrit(c.lieu), min: c.min });
    case 'contenanceAFlot': return t(neg ? 'codex.c.contenanceAFlot.non' : 'codex.c.contenanceAFlot', { min: c.min });
    case 'interlude': return c.rangee === undefined ? t(neg ? 'codex.c.interlude.non' : 'codex.c.interlude')
      : t(neg ? 'codex.c.interlude.rangee.non' : 'codex.c.interlude.rangee', { evenement: refLabel('effectTableRows', { id: c.rangee }, undefined, cat) });
    case 'mecene': return t(neg ? 'codex.c.mecene.non' : 'codex.c.mecene', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'mouvementDuGroupe': return t('codex.c.mouvementDuGroupe', { op: opWord(c.op, neg), valeur: c.value });
    case 'groupeEnSelle': return t(neg ? 'codex.c.groupeEnSelle.non' : 'codex.c.groupeEnSelle');
    case 'bateau': return t(neg ? 'codex.c.bateau.non' : 'codex.c.bateau', {
      a: t(c.possede ? 'codex.c.bateau.sien' : 'codex.c.bateau.quelconque'), voile: c.voile ? t('codex.c.bateau.voile') : '', abime: c.abime ? ` ${libelleDeValeur(abimeDuBateauSchema, c.abime)}` : '',
    });
    case 'beteAuTrait': return t(neg ? 'codex.c.beteAuTrait.non' : 'codex.c.beteAuTrait', { trait: refLabel('traits', c.trait, undefined, cat) });
    case 'abattu': return t(neg ? 'codex.c.abattu.non' : 'codex.c.abattu', { cible: `${c.min === undefined ? '' : `${c.min} × `}${libelleDeCible(cibleDeRef(c.target), undefined, cat)}` });
    case 'faveurDue': {
      const niveaux = c.niveaux.map((n) => libelleDeValeur(favorLevelSchema, n)).join(t('codex.ou'));
      if (c.auHeros) return t(neg ? 'codex.c.faveurDue.auHeros.non' : 'codex.c.faveurDue.auHeros', { niveaux });
      return c.continent
        ? t(neg ? 'codex.c.faveurDue.continent.non' : 'codex.c.faveurDue.continent', { niveaux })
        : t(neg ? 'codex.c.faveurDue.non' : 'codex.c.faveurDue', { niveaux });
    }
    case 'gereUneEntreprise': return (c.niveau
      ? t(neg ? 'codex.c.gereUneEntreprise.niveau.non' : 'codex.c.gereUneEntreprise.niveau', { n: c.niveau })
      : t(neg ? 'codex.c.gereUneEntreprise.non' : 'codex.c.gereUneEntreprise'))
      + (c.developpee ? t('codex.c.gereUneEntreprise.developpee') : '')
      + (c.sorte ? t('codex.c.gereUneEntreprise.sorte', { sorte: refLabel('lieuxServices', c.sorte, undefined, cat) }) : '')
      + (c.investi ? t('codex.c.gereUneEntreprise.investi', { montant: formatMoney(fromBrass(c.investi)) }) : '')
      + (c.marque ? t('codex.c.gereUneEntreprise.marque', { marque: (c.sorte && marqueDeLaSorte(c.sorte.id, c.marque.id, cat)?.label) ?? c.marque.id }) : '')
      + (c.gagnant ? t('codex.c.gereUneEntreprise.gagnant', { source: sourceNommee(c.gagnant, cat) }) : '')
      + (c.employes ? t('codex.c.gereUneEntreprise.employes') : '')
      + (c.rival ? t(`codex.c.gereUneEntreprise.rival.${c.rival}`) : '');
    case 'penitenceAFaire': return t(neg ? 'codex.c.penitenceAFaire.non' : 'codex.c.penitenceAFaire');
    case 'intrigue': {
      const precisions = ([['acte', 'actes'], ['adhesion', 'adhesions'], ['complexite', 'complexites']] as const).flatMap(([champ, collection]) => {
        const id = c[champ]?.id;
        return id === undefined ? [] : [t(`codex.c.intrigue.${champ}`, { nom: nomDansLesMethodes(collection, id, cat) })];
      });
      return t(neg ? 'codex.c.intrigue.non' : 'codex.c.intrigue') + precisions.join('');
    }
    case 'devoirDIntermede': return t(neg ? 'codex.c.devoirDIntermede.non' : 'codex.c.devoirDIntermede');
    case 'ouvrageSansDefaut': return t(neg ? 'codex.c.ouvrageSansDefaut.non' : 'codex.c.ouvrageSansDefaut');
    case 'brassageSansAtelier': return t(neg ? 'codex.c.brassageSansAtelier.non' : 'codex.c.brassageSansAtelier');
    case 'terreTenue': return t(neg ? 'codex.c.terreTenue.non' : 'codex.c.terreTenue', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'blocus': return t(neg ? 'codex.c.blocus.non' : 'codex.c.blocus', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'ruineAnnoncee': return t(neg ? 'codex.c.ruineAnnoncee.non' : 'codex.c.ruineAnnoncee', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'jungle': return t(neg ? 'codex.c.jungle.non' : 'codex.c.jungle', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'presenceDuGuet': return t(neg ? 'codex.c.presenceDuGuet.non' : 'codex.c.presenceDuGuet', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'lotsIllicites': return (c.nature === undefined
      ? t(neg ? 'codex.c.lotsIllicites.non' : 'codex.c.lotsIllicites')
      : t(neg ? 'codex.c.lotsIllicites.nature.non' : 'codex.c.lotsIllicites.nature', { nature: natureEcrite(c.nature.id, cat) }))
      + (c.couverts ? t('codex.c.lotsIllicites.couverts') : '');
    case 'agglomeration': return t(neg ? 'codex.c.agglomeration.non' : 'codex.c.agglomeration', { lieu: lieuDeLaConditionEcrit(c.lieu) })
      + (c.tailleMin ? t('codex.c.agglomeration.taille', { taille: LIBELLES_DE_TAILLE[c.tailleMin] }) : '') + (c.saufLieux ? t('codex.c.agglomeration.sauf', { lieux: c.saufLieux.join(', ') }) : '');
    case 'grief': return c.detenu
      ? t(neg ? 'codex.c.grief.detenu.non' : 'codex.c.grief.detenu', { faction: factionEcrite(c.lese, cat) })
      : t(neg ? 'codex.c.grief.non' : 'codex.c.grief', { faction: factionEcrite(c.lese, cat) });
    case 'factionDuGroupe': return t(neg ? 'codex.c.factionDuGroupe.non' : 'codex.c.factionDuGroupe', { faction: factionEcrite(c.faction, cat) });
    case 'lieuxTenus': return c.min === undefined
      ? t(neg ? 'codex.c.lieuxTenus.enTete.non' : 'codex.c.lieuxTenus.enTete', { faction: factionEcrite(c.faction, cat) })
      : t(neg ? 'codex.c.lieuxTenus.non' : 'codex.c.lieuxTenus', { faction: factionEcrite(c.faction, cat), min: c.min });
    case 'membresVivants': return t(neg ? 'codex.c.membresVivants.non' : 'codex.c.membresVivants', { faction: c.rivales ? t('codex.factionsRivales') : factionEcrite(c.faction, cat), min: c.min });
    case 'regle': return t(neg ? 'codex.c.regle.non' : 'codex.c.regle', { regle: refLabel('reglesOptionnelles', c.rule, undefined, cat), valeur: String(c.value) });
    // De Morgan : NON(A ET B) = (NON A) OU (NON B) ; NON(A OU B) = (NON A) ET (NON B).
    case 'all': return c.of.length ? dedupSubjects(c.of.map((x) => humanizeCondition(x, etats, neg, cat, auteur)), auteur).join(t(neg ? 'codex.ou' : 'codex.et')) : t(neg ? 'codex.c.jamais' : 'codex.c.toujours');
    case 'any': return c.of.length ? dedupSubjects(c.of.map((x) => humanizeCondition(x, etats, neg, cat, auteur)), auteur).join(t(neg ? 'codex.et' : 'codex.ou')) : t(neg ? 'codex.c.toujours' : 'codex.c.jamais');
    case 'not': return humanizeCondition(c.of, etats, !neg, cat, auteur);
  }
  return assertNever(c);
}

/** Les champs dits d'une `repartition` : le nombre de ses désignations, qui se désigne, et si la même cible se reprend. */
export const repartitionDite = (f: NoeudDeRepartition<unknown>, etats: readonly EtatDeclare[], cat: Catalogue): { n: string; reprise: string; parmi: string } => ({
  n: nombreEtParDR(f.count, f.parDR, cat),
  reprise: t(f.distinctes ? 'codex.flow.repartition.distinctes' : 'codex.flow.repartition.reprise') + (f.dispersion === undefined ? '' : t('codex.flow.repartition.dispersion', { n: humanizeFormula(f.dispersion, cat) })),
  parmi: (f.parmi ? t('codex.flow.repartition.parmi', { cond: humanizeCondition(f.parmi, etats, false, cat) }) : '')
    + (f.autour ? t(`codex.flow.repartition.autour.${f.autour.de}`, { n: humanizeFormula(f.autour.metres, cat) }) : ''),
});
