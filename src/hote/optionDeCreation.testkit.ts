/**
 * Le livre de fixture des options de création (#7492) : un peuple dont chaque option couvre une forme du catalogue — les
 * âges qui se cumulent et donnent des Augmentations, le sceau qui se prend aussi en jeu, le don qui se tire.
 * DPG 19 l.95-105 ; HEPG 19 l.13-38 ; HEPG 20 l.5-30
 */
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { composerLaComposition, texteDuRefus, type Livre } from '../data/schemas/catalogue/composition';
import { tableTotale } from '../lib/tableTotale';
import { adresseDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { FICHE_DE_HEROS_DE_TEST } from '../data/schemas/grammaire/ficheDeHeros.testkit';
import { CARRIERE_DE_LA_RECRUE, LIVRE_D_UNE_RECRUE } from './catalogue.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
export const PEUPLE = 'peuple-a-options-de-test';
export const PEUPLE_SANS_POINT = 'peuple-sans-point-de-test';
export const GROUPE = 'groupe-a-options-de-test';
const GROUPE_DE_CARRIERE = 'groupe-de-carriere-de-test';
export const AGES = 'ages-de-test';
export const SCEAU = 'sceau-de-test';
export const DON = 'don-de-test';
export const [RECENT, MOYEN, VIEUX] = ['recent-de-test', 'moyen-de-test', 'vieux-de-test'] as const;
export const [DON_DE_REMISE, AUTRE_DON] = ['don-de-remise-de-test', 'autre-don-de-test'] as const;
const PRETIRE_A_OPTIONS = 'pretire-a-options-de-test';
export const FOLIE = 'folie-de-test';
export const AUTRE_FOLIE = 'autre-folie-de-test';
export const TABLE_DE_FOLIE = 'table-de-folie-de-test';
/** La sorte d'Ambition de groupe qui vaut un Point de Destin, sous chaque cœur. */
export const AMBITION_AU_DESTIN = 'ambition-au-destin-de-test';
export const TALENT_REMISE = 'talent-remise-de-test';
export const JAUGE = 'yenlui';
/** La règle qui ouvre chaque option, et celle qui laisse le don au choix. */
export const REGLE = 'regle-des-options-de-test';
export const REGLE_DU_DON_LIBRE = 'regle-du-don-libre-de-test';

const regle = (id: string) => ({ id, type: 'reglesOptionnelles', label: id, citation: 'DPG 19 l.95', source: SOURCE, group: 'Création', kind: 'flag', default: false });
const duGroupe = (id: string) => ({ kind: 'has', who: 'target', what: 'group', ref: { id } });
const semaine = (op: '>' | '<', value: number, sign: 1 | -1, label: string) => [{
  trigger: 'onHorloge', tousLes: { semaines: 1 }, on: 'soi',
  flow: { kind: 'si', condition: { kind: 'compare', subject: { who: 'target', jauge: { id: JAUGE } }, op, value }, alors: {
    kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire', label }, reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'jauge', jauge: { id: JAUGE }, delta: { sign, dice: { n: 0, sides: 10, plus: 1 } } }] } },
  } },
}];
const [recrue] = LIVRE_D_UNE_RECRUE['species.json'];
const peuple = (id: string, extra: number, fate: number) => ({ ...recrue, id, label: id, refChar: { id: 'haut-elfe' }, fate: { fate, resilience: 0, extra }, grantGroups: ['elfe', GROUPE] });

const LIVRE: Livre = {
  ...LIVRE_D_UNE_RECRUE,
  'sortesDAmbition.json': [{
    id: AMBITION_AU_DESTIN, type: 'sortesDAmbition', label: AMBITION_AU_DESTIN, source: SOURCE, portee: 'groupe',
    coeurs: tableTotale(['4e', '5e'], () => ({ auSolde: [{ op: 'gainResource', resource: 'fate', amount: 1 }] })),
  }],
  'groups.json': [GROUPE, GROUPE_DE_CARRIERE].map((id) => ({ id, type: 'groups', label: id })),
  'careers.json': LIVRE_D_UNE_RECRUE['careers.json'].map((c) => ({ ...c, grantGroups: [GROUPE_DE_CARRIERE] })),
  'species.json': [recrue, peuple(PEUPLE, 2, 0), peuple(PEUPLE_SANS_POINT, 0, 2)],
  'reglesOptionnelles.json': [regle(REGLE), regle(REGLE_DU_DON_LIBRE)],
  'traits.json': [{ id: SCEAU, type: 'traits', label: SCEAU, desc: 'Trait de test.', source: SOURCE, 
    passive: [{ op: 'testMod', amount: 10, contexte: 'etat' }, { op: 'statusMod', amount: 1, groupes: [GROUPE], plancher: { tier: 'or', standing: 1 } }] }],
  'talents.json': [
    { id: TALENT_REMISE, type: 'talents', label: TALENT_REMISE, max: 1, test: null, source: SOURCE },
    { id: AGES, type: 'talents', label: AGES, max: 1, test: null, source: SOURCE, specs: [RECENT, MOYEN, VIEUX].map((id) => ({ id, label: id, source: SOURCE })),
      passiveParSpec: [{ specs: [VIEUX], passive: [{ op: 'plafondDActivites', n: 1 }] }], effects: semaine('<', 1, 1, 'Test des âges'), rendu: null },
    { id: DON, type: 'talents', label: DON, max: 1, test: null, source: SOURCE, specs: [DON_DE_REMISE, AUTRE_DON].map((id) => ({ id, label: id, source: SOURCE })),
      passiveParSpec: [{ specs: [DON_DE_REMISE], passive: [{ op: 'remiseEnPx', pct: 50, talents: [TALENT_REMISE] }] }], effects: semaine('>', -1, -1, 'Test du don'), rendu: null },
  ],
  'mutations.json': [FOLIE, AUTRE_FOLIE].map((id) => ({ id, type: 'mutations', label: id, desc: 'Mutation de test.', kind: 'mentale', source: SOURCE })),
  'mutationTables.json': [{ id: TABLE_DE_FOLIE, type: 'mutationTables', label: TABLE_DE_FOLIE, die: { n: 1, sides: 100 }, source: SOURCE, entries: [{ id: FOLIE, min: 1, max: 50 }, { id: AUTRE_FOLIE, min: 51, max: 100 }] }],
  'pregens.json': [{
    id: PRETIRE_A_OPTIONS, type: 'pregens', label: PRETIRE_A_OPTIONS, descRef: adresseDeTest(SOURCE.book), source: SOURCE,
    species: { id: PEUPLE }, carrieres: { [CARRIERE_DE_LA_RECRUE]: 1 }, initiales: FICHE_DE_HEROS_DE_TEST.initiales, charAdvances: {},
    skills: [], talents: [], trappings: [], spells: [], fate: 0, resilience: 0,
    xp: 0, motivation: { id: 'curieux' }, age: 29, sex: 'M', richesse: { monnaie: 'brass', count: { fixed: 1 } },
  }],
  'options-de-creation.json': [
    { id: SCEAU, type: 'options-de-creation', label: SCEAU, source: SOURCE, gatedByRule: { id: REGLE }, when: duGroupe(GROUPE), enJeu: true,
      rangees: [{ id: RECENT, label: SCEAU, age: { min: 120, max: null }, ops: [{ op: 'grantTrait', trait: { id: SCEAU } }], aLaCreation: [
        { when: { kind: 'compare', subject: { who: 'target', field: 'destin' }, op: '>=', value: 1 }, ops: [{ op: 'gainResource', resource: 'fate', amount: -1 }, { op: 'gainResource', resource: 'fortune', amount: -1 }] },
        { ops: [{ op: 'gainResource', resource: 'perteDeResilience', amount: -1 }, { op: 'gainResource', resource: 'determination', amount: -1 }] },
      ] }] },
    { id: DON, type: 'options-de-creation', label: DON, source: SOURCE, gatedByRule: { id: REGLE }, when: duGroupe(GROUPE),
      acces: { chances: [{ when: duGroupe(GROUPE_DE_CARRIERE), pct: 5 }, { pct: 1 }], libreSous: { id: REGLE_DU_DON_LIBRE } },
      rangees: [{ id: DON, label: DON, ops: [{ op: 'grantTalent', talent: { id: DON, choix: true } }], aLaCreation: [{ ops: [
        { op: 'gainResource', resource: 'fate', amount: 1 }, { op: 'gainResource', resource: 'fortune', amount: 1 }, { op: 'rollMutation', table: { id: TABLE_DE_FOLIE }, horsCompte: true },
      ] }] }] },
    { id: AGES, type: 'options-de-creation', label: AGES, source: SOURCE, gatedByRule: { id: REGLE }, when: duGroupe(GROUPE),
      augmentations: { choisie: 10, tiree: 15, parCompetence: 5 }, cumul: true,
      rangees: [
        { id: RECENT, label: RECENT, age: { min: 31, max: 60, de: { n: 2, sides: 10, plus: 25 } }, ops: [{ op: 'grantTalent', talent: { id: AGES, spec: RECENT } }],
          reserves: { supplementairesAuPlus: 1, sansSupplementaire: [{ op: 'gainResource', resource: 'fate', amount: -1 }] } },
        { id: MOYEN, label: MOYEN, age: { min: 61, max: 90, de: { n: 2, sides: 10, plus: 55 } }, ops: [{ op: 'grantTalent', talent: { id: AGES, spec: MOYEN } }], aLaCreation: [{ ops: [{ op: 'corruption', amount: 5 }] }] },
        { id: VIEUX, label: VIEUX, age: { min: 91, max: null, de: { n: 2, sides: 10, plus: 85 } }, ops: [{ op: 'grantTalent', talent: { id: AGES, spec: VIEUX } }], reserves: { plafond: 0 } },
      ] },
  ],
};

/** La bibliothèque augmentée du livre des options, leur règle posée à `ouvertes`, celle du don libre à `donLibre`. */
export function catalogueAOptions(ouvertes = true, donLibre = false): Catalogue {
  const c = composerLaComposition(BIBLIOTHEQUE, { regles: { [REGLE]: ouvertes, [REGLE_DU_DON_LIBRE]: donLibre, [JAUGE]: true }, livre: LIVRE });
  if (!c.ok) throw new Error(c.refus.map(texteDuRefus).join('\n'));
  return c.catalogue;
}
