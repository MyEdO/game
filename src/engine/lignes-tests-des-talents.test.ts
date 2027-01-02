/**
 * Chaque ligne « Tests » d'un Talent compte dans la circonstance que nomme le livre, et hors d'elle ne compte pas ; une
 * ligne ne reste narrative que si aucun Test du jeu ne la joue. LDB 10 l.19 ; LDB 11 ; MyEdO/game#6817
 */
import { describe, expect, it } from 'vitest';
import { ACTIONS, talents } from '../data';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/personnages/talents';
import { evalCondition, type ConditionCtx } from './conditionsDuFlux';
import { combattantDeTest } from './combattantDeTest.testkit';
import { talentTestSLBonus } from './drDuPorteur.testkit';
import { buildActorView } from './actorView';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { effectiveTalents, type SujetDeLaLigneTests } from './talentsPossedes';
import type { Status } from './money';
import type { Combatant, Weapon } from './types';

const cat = catalogueDuProcessus();
const arme = (over: Partial<Weapon> = {}): Weapon => ({ name: 'Arme', type: 'melee', group: 'base', qualities: [], damage: 0, ...over } as never);
const CAC = { skill: { id: 'corps-a-corps', spec: 'base' } };
const TIR = { skill: { id: 'projectiles', spec: 'arc' } };
const [ATHLETISME, CALME, RESISTANCE, PERCEPTION, INTUITION] = ['athletisme', 'calme', 'resistance', 'perception', 'intuition'].map((id) => ({ skill: { id } }));

type Cas = [talent: string, dedans: SujetDeLaLigneTests, dehors: SujetDeLaLigneTests, porteur?: Partial<Combatant>, spec?: string];
const CAS: Cas[] = [
  ['acrobaties-equestres', { skill: { id: 'esquive' } }, ATHLETISME, { mountId: 'cheval' }],
  ['assaut-feroce', { ...CAC, arme: arme({ horsDeLAction: 'attaqueSupplementaire' }) }, { ...CAC, arme: arme() }],
  ['tir-rapide', { ...TIR, arme: arme({ horsDeLAction: 'tirRapide' }) }, { ...TIR, arme: arme() }],
  ['bonnes-jambes', { ...ATHLETISME, contexte: 'saut' }, ATHLETISME],
  ['sprinter', { ...ATHLETISME, contexte: 'course' }, ATHLETISME],
  ['souplesse-feline', { ...ATHLETISME, contexte: 'chute' }, ATHLETISME],
  ['fuite', { ...ATHLETISME, contexte: 'fuite' }, { ...ATHLETISME, contexte: 'poursuite' }],
  ['claquer-le-fouet', { skill: { id: 'chevaucher' }, contexte: 'fuite' }, { skill: { id: 'chevaucher' } }],
  ['brouet', { ...RESISTANCE, contexte: 'faim' }, { ...RESISTANCE, contexte: 'soif' }],
  ['perseverant', { ...RESISTANCE, contexte: 'marcheForcee' }, RESISTANCE],
  ['machoires-d-acier', { ...RESISTANCE, etat: 'sonne' }, { ...RESISTANCE, etat: 'empoisonne' }],
  ['coeur-vaillant', { ...CALME, etat: 'brise' }, CALME],
  ['corruption-controlee', { ...RESISTANCE, menace: 'mutation' }, RESISTANCE],
  ['volonte-de-fer', { ...CALME, competenceAdverse: 'intimidation' }, { ...CALME, competenceAdverse: 'charme' }],
  ['riposte', { ...CAC, enDefense: true }, CAC],
  ['renversement', { ...CAC, enDefense: true }, CAC],
  ['pas-de-cote', { skill: { id: 'esquive' }, enDefense: true }, { skill: { id: 'esquive' } }],
  ['frappe-assommante', { ...CAC, visee: 'tete', arme: arme({ qualities: [{ id: 'assommante' }] }) }, { ...CAC, visee: 'corps', arme: arme({ qualities: [{ id: 'assommante' }] }) }],
  ['demolisseur', { ...CAC, contexte: 'briserUnObjet', arme: arme({ qualities: [{ id: 'taille' }] }) }, { ...CAC, contexte: 'briserUnObjet', arme: arme() }],
  ['effraction', { ...CAC, contexte: 'briserUnObjet' }, CAC],
  ['commandant-d-equipe', { ...TIR, arme: arme({ qualities: [{ id: 'arme-d-equipe', value: 2 }] as never }) }, { ...TIR, arme: arme() }],
  ['commandant-d-equipe', { ...TIR, arme: arme({ servieEnEquipe: true }) }, { ...TIR, arme: arme() }],
  ['combat-caudal', { ...CAC, arme: arme({ trappingId: 'arme-caudale' }) }, { ...CAC, arme: arme() }],
  ['cogneur', { characteristic: 'force', contexte: 'assommer' }, { characteristic: 'force' }],
  ['detection-d-artefact', { ...INTUITION, contexte: 'artefactMagique' }, INTUITION],
  ['perception-de-la-magie', { ...INTUITION, contexte: 'sorcier' }, INTUITION],
  ['frappe-reactive', { characteristic: 'initiative', contexte: 'frappeReactive' }, { characteristic: 'initiative' }],
  ['tricheur', { skill: { id: 'pari' }, contexte: 'jeuDeCartes' }, { skill: { id: 'pari' }, contexte: 'jeuDEsprit' }],
  ['travailleur-qualifie', { skill: { id: 'metier', spec: 'forgeron' }, etendu: true }, { skill: { id: 'metier', spec: 'forgeron' } }, {}, 'forgeron'],
  ['pilote', { skill: { id: 'ramer' }, contexte: 'perilDesEaux' }, { skill: { id: 'ramer' } }],
  ['nomade', { skill: { id: 'discretion', spec: 'rurale' } }, { skill: { id: 'discretion', spec: 'urbaine' } }],
  ['rat-d-egout', { skill: { id: 'discretion', spec: 'souterrains' } }, { skill: { id: 'discretion', spec: 'urbaine' } }],
  ['oreille-absolue', { skill: { id: 'langue', spec: 'eltharin' } }, { skill: { id: 'langue', spec: 'bretonnien' } }],
  ['savoir-vivre', { skill: { id: 'charme' }, vsGroups: ['criminel'] }, { skill: { id: 'charme' }, vsGroups: ['soldat'] }, {}, 'criminel'],
  ['sans-peur', { ...CALME, contexte: 'psych', psychGroups: ['mort-vivant'] }, { ...CALME, contexte: 'psych', psychGroups: ['bete'] }, {}, 'mort-vivant'],
  ['sens-aiguise', { ...PERCEPTION, sense: 'vue' }, { ...PERCEPTION, sense: 'ouie' }, {}, 'vue'],
  ['combattant-au-contact', { ...CAC, autrePartie: 'e' }, { ...CAC, autrePartie: 'f' }, { contactWith: ['e'] }],
  ['chat-de-gouttiere', { skill: { id: 'discretion', spec: 'urbaine' } }, { skill: { id: 'discretion', spec: 'rurale' } }],
  ['studieux', { skill: { id: 'recherche' } }, INTUITION],
  ['pharmacologie', { skill: { id: 'metier', spec: 'apothicaire' } }, { skill: { id: 'metier', spec: 'forgeron' } }],
  ['noctambule', { skill: { id: 'resistance-a-l-alcool' } }, RESISTANCE],
  ['pied-marin', { ...RESISTANCE, contexte: 'tempeteEnMer' }, RESISTANCE],
  ['resistance', { ...RESISTANCE, menace: 'poison' }, { ...RESISTANCE, menace: 'maladie' }, {}, 'poison'],
  ['flagellant', { ...CALME, menace: 'corruption' }, { ...CALME, menace: 'magie' }],
  ['seconde-vue', { ...PERCEPTION, contexte: 'secondeVue' }, PERCEPTION],
  ['sixieme-sens', { ...INTUITION, contexte: 'embuscade' }, INTUITION],
  ['flairer-les-ennuis', { ...INTUITION, contexte: 'embuscade' }, INTUITION],
  ['porte-bouclier', { ...CAC, enDefense: true, arme: arme({ shield: true }) }, { ...CAC, enDefense: true, arme: arme() }],
  ['porte-bouclier', { ...CAC, enDefense: true, arme: arme({ shield: true }) }, { ...CAC, arme: arme({ shield: true }) }],
  ['tireur-embusque', { ...TIR, auLoin: true }, TIR],
  ['trappeur', { ...PERCEPTION, contexte: 'piege' }, PERCEPTION],
  ['trappeur', { ...PERCEPTION, contexte: 'piegeDExpedition' }, { ...PERCEPTION, contexte: 'rencontreDExpedition' }],
  ['inebranlable', { ...CALME, contexte: 'poudreNoire' }, { ...CALME, contexte: 'etatBrise' }],
  ['sociable', { skill: { id: 'ragot' }, contexte: 'voyageurs' }, { skill: { id: 'ragot' } }],
  ['guide-fluvial', { skill: { id: 'savoir', spec: 'reikland' }, contexte: 'questionFluviale' }, { skill: { id: 'savoir', spec: 'voies-fluviales' } }],
  ['voyageur-aguerri', { skill: { id: 'savoir', spec: 'region' }, contexte: 'particularitesLocales' }, { skill: { id: 'savoir', spec: 'region' } }],
  ['ergoteur', { skill: { id: 'charme' }, contexte: 'plaidoirie' }, { skill: { id: 'charme' }, contexte: 'foule' }],
  ['ferveur-ardente', { skill: { id: 'charme' }, contexte: 'plaidoirieEnPublic' }, { skill: { id: 'charme' }, contexte: 'foule' }],
  ['grand-orateur', { skill: { id: 'charme' }, contexte: 'plaidoirieEnPublic' }, { skill: { id: 'charme' }, contexte: 'plaidoirie' }],
  ['maitre-en-deguisement', { skill: { id: 'divertissement', spec: 'interpretation' }, contexte: 'deguisement' }, { skill: { id: 'divertissement', spec: 'interpretation' } }],
  ['haine', { ...CALME, contexte: 'psych', psychGroups: ['mort-vivant'] }, { ...CALME, contexte: 'psych', psychGroups: ['bete'] }, {}, 'mort-vivant'],
  ['vice', { ...CALME, contexte: 'psych', psychGroups: ['mort-vivant'] }, { ...CALME, psychGroups: ['mort-vivant'] }, {}, 'mort-vivant'],
  ['charge-berserk', { ...CAC, arme: arme({ enCharge: true }) }, { ...CAC, arme: arme() }],
];

describe('la circonstance d’une ligne « Tests » (LDB 10 l.19)', () => {
  const porteur = (talentId: string, over: Partial<Combatant> = {}, spec?: string, times = 2): Combatant =>
    combattantDeTest({ id: 'h', label: 'H', talents: [{ id: talentId, times, ...(spec ? { spec } : {}) }], ...over } as never);

  it.each(CAS)('%s', (talent, dedans, dehors, over, spec) => {
    const h = porteur(talent, over, spec);
    expect(talentTestSLBonus(h, dedans), 'dans sa circonstance').toBe(effectiveTalents(h, cat)[0].times);
    expect(talentTestSLBonus(h, dehors), 'hors de sa circonstance').toBe(0);
  });

  /** Un testeur au Statut Bronze 2 face à un interlocuteur au Statut (`tier`, `standing`). LDB 08 l.57-83 */
  const face = (tier: Status['tier'], standing: number): Partial<ConditionCtx> => ({
    target: { ...buildActorView(porteur('riposte'), cat)!, statut: () => ({ tier: 'bronze', standing: 2 }) as Status }, interlocuteur: { groups: [], statut: { tier, standing } as Status },
  });

  /** Les Conditions `when`, jugées par `evalCondition` sur ce que la partie en relève. */
  const DE_LA_PARTIE: [talent: string, sujet: SujetDeLaLigneTests, oui: Partial<ConditionCtx>, non: Partial<ConditionCtx>][] = [
    ['battement', CAC, { actionDuTest: 'battement' }, { actionDuTest: 'desarmer' }],
    ['distraire', ATHLETISME, { actionDuTest: 'distraire' }, {}],
    ['exaltant', { skill: { id: 'commandement' } }, { roundDeCombat: true }, {}],
    ['loup-de-mer', { skill: { id: 'voile', spec: 'cogue' } }, { eaux: () => ({ voie: 'maritime', connues: false }) }, { eaux: () => ({ voie: 'fluvial', connues: false }) }],
    ['marinier', { skill: { id: 'voile', spec: 'chaland' } }, { eaux: () => ({ voie: 'fluvial', connues: false }) }, { eaux: () => ({ voie: 'maritime', connues: false }) }],
    ['maitre-en-deguisement', { skill: { id: 'divertissement', spec: 'interpretation' } }, { activiteDuTest: { id: 'sabotage', milieux: [] } }, { activiteDuTest: { id: 'reperage', milieux: [] } }],
    ['identite-secrete', { skill: { id: 'divertissement', spec: 'interpretation' } }, { activiteDuTest: { id: 'identite-d-emprunt', milieux: [] } }, { activiteDuTest: { id: 'reperage', milieux: [] } }],
    ['cooperatif', { skill: { id: 'charme' } }, face('argent', 1), face('bronze', 1)],
    ['cooperatif', { skill: { id: 'subornation' } }, face('bronze', 3), face('bronze', 2)],
    ['noblesse', { skill: { id: 'charme' } }, face('or', 1), face('bronze', 3)],
    ['noblesse', { skill: { id: 'intimidation' } }, face('bronze', 1), face('argent', 1)],
    ['coude-a-coude', CAC, { alliesAuContact: [buildActorView(porteur('coude-a-coude'), cat)!] }, { alliesAuContact: [buildActorView(porteur('riposte'), cat)!] }],
  ];
  it.each(DE_LA_PARTIE)('%s, jugé sur la partie', (talent, sujet, oui, non) => {
    const h = porteur(talent);
    const juge = (faits: Partial<ConditionCtx>) => talentTestSLBonus(h, sujet, (cond) => evalCondition(cond, { flags: {}, gameTime: 0, ...faits } as ConditionCtx, cat));
    expect([juge(oui), juge(non)]).toEqual([effectiveTalents(h, cat)[0].times, 0]);
  });
});

describe('une ligne `manual` n’est jouée par aucun Test du jeu (#6817)', () => {
  it('aucun Talent dont une action joue le Test', () => {
    const desActions = new Set(ACTIONS.flatMap((a) => ('rule' in a && a.rule?.type === 'talent' ? [a.rule.id] : [])));
    expect(talents.filter((t) => t.test?.matches.some((m) => m.manual) && desActions.has(t.id)).map((t) => t.id)).toEqual([]);
  });

  const refus = (over: object): string[] => {
    const r = parserSousCatalogue(schema, [{ ...talents.find((t) => t.id === 'baratiner'), desc: undefined, ...over }], cat);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  it('le schéma refuse la ligne d’un Test que jette un effet du Talent, et la circonstance qu’elle ne lirait pas', () => {
    const jete = [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'test', test: { skill: { id: 'charme' }, difficulty: 'intermediaire', label: 'X' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } } }];
    expect(refus({})).toEqual([]);
    expect(refus({ effects: jete, rendu: null }).join()).toContain('un effet du Talent jette ce Test');
    expect(refus({ test: { raw: 'X', matches: [{ skill: { id: 'charme' }, manual: true, contexte: 'mendicite' }] } }).join()).toContain('n’y jouerait jamais');
  });
});
