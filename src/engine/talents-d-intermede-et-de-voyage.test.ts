/**
 * Les capacités de Talent de l'intermède et du voyage que le moteur lit seul, un cas positif et un cas négatif, sur des
 * Talents de fixture : encombrement et force opposée (CRB 021 l.644, l.660 ; LDB 10 l.269), jeu et lecture (l.97, l.607),
 * Statut (l.441, l.673), gains (l.170, l.236-238, l.737), ouvrages (l.150, l.482), Carrière et PX (l.50, l.172, l.374,
 * l.382, l.566), équipage (l.453, l.731). #7376
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import type { TrappingData } from '../data/schemas/trappings.types';
import { coutDeLAugmentation } from './advancement';
import { drDuPorteur } from './apportsDeLaFiche';
import { auStatut } from './auStatut.testkit';
import { parcoursDonne, skillSlots } from './careerSlots';
import {
  brasDeLEquipage, capaciteSurLaCompetence, carriereDeSaClasse, concoctionsDe, dosesEnPlusDeLOuvrage, gainAjusteParLesTalents,
  momentumDIncantationLibre, parcoursManquant, talentViseLOuvrage, voiesDeGainParTalent,
} from './combatFeatures/dispatch';
import { combattantDeTest } from './combattantDeTest.testkit';
import { evalCondition, type ConditionCtx } from './conditionsDuFlux';
import { maxEncumbrance } from './items/charge';
import type { Coeur } from './modeleDeProgression';
import { toBrass, type Status } from './money';
import { modificateursDeStatut } from './skills';
import { auditoireGagne } from './persuasion';
import { coteDesStatuts, ecartDeStatuts, statutPourLInterlocuteur } from './social';
import { breathHoldSeconds } from './suffocation';
import { competenceEnCarriere } from './talentEffects';
import { malusLeves, testSansOpposition } from './talentsPossedes';
import { getTestPolicy } from './testPolicy';
import type { Combatant } from './types';
import { degatsDEnfoncement } from './woundsCalc';
import { extendedTestSteps } from './testEtendu';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
type Combat = NonNullable<Talent['combat']>;
type OuvragesDeTest = Omit<NonNullable<Combat['dosesEnPlus']>, 'doses'>;
const [TALENT, AUTRE] = [idDeFixture('talent', 'talent-de-fixture'), idDeFixture('talent', 'autre-talent')];
const [AVEC, SANS] = [idDeFixture('career', 'carriere-au-parcours'), idDeFixture('career', 'carriere-sans-parcours')];
const COEURS = ['4e', '5e'] as const;
const CLASSE = collectionDuCatalogue('classes', catalogueAvec({}))[0].id;

const talent = (id: string, champs: Partial<Talent>, coeur: Coeur): Talent => ({ id, type: 'talents', label: id, source: sourceDuCoeur(coeur), max: 3, ...champs });
/** Le catalogue du cœur `coeur` où `TALENT` porte `combat`, `AUTRE` `autre`, et où la seule Carrière `AVEC` donne `TALENT`, à son deuxième niveau. */
const livre = (combat: Combat, { coeur = '5e', autre, plus = {} }: { coeur?: Coeur; autre?: Combat; plus?: Partial<Talent> } = {}): Catalogue => catalogueAvec({
  'talents.json': [talent(TALENT, { combat, ...plus }, coeur), talent(AUTRE, autre ? { combat: autre } : {}, coeur)],
  'careers.json': [AVEC, SANS].map((id) => ({ id, type: 'careers', label: id, desc: 'Carrière de test.', source: sourceDuCoeur(coeur), class: { id: CLASSE } })),
  'careerLevels.json': [AVEC, SANS].flatMap((career) => [1, 2].map((level) => ({
    id: `${career}-${level}`, type: 'careerLevels', label: `${career} ${level}`, carriere: { id: career }, niveau: level, statut: { tier: 'argent', standing: level }, source: sourceDuCoeur(coeur),
    skills: [{ id: 'langue', spec: 'bretonnien' }], characteristics: [], trappings: [], talents: career === AVEC && level === 2 ? [{ id: TALENT }] : [],
  }))),
} as never, { regles: {}, coeur });
const porteur = (times: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'porteur', camp: 'groupe', characteristics: { force: 40, endurance: 30 }, talents: times ? [{ talentId: TALENT, times }] : [], ...over,
});
const PRISES: Combat = { parPrise: [{ encumbranceBonus: 1, forceOpposee: 1 }, { encumbranceBonus: 3, forceOpposee: 3 }] };

describe('encumbranceBonus', () => {
  it.each(COEURS)('au cœur %s : un nombre par niveau, ou une formule ; rien sans le Talent', (coeur) => {
    const plus = (combat: Combat, times: number) => maxEncumbrance(porteur(times), livre(combat, { coeur })) - maxEncumbrance(porteur(0), livre({}, { coeur }));
    expect([0, 1, 3].map((n) => plus({ encumbranceBonus: 2 }, n))).toEqual([0, 2, 6]);
    expect([0, 1].map((n) => plus({ encumbranceBonus: { bonusOf: 'force' } }, n))).toEqual([0, 4]);
  });
});

describe('parPrise : les capacités de la n-ième prise remplacent celles de la précédente', () => {
  const cat = livre(PRISES);
  const drs = (times: number, jet: Parameters<typeof drDuPorteur>[1]) => drDuPorteur(porteur(times), jet, false, {}, cat).toute.map((l) => l.dr);
  it('à la prise 1 puis 2, le total et jamais un multiple', () => {
    const nu = maxEncumbrance(porteur(0), cat);
    expect([0, 1, 2].map((n) => maxEncumbrance(porteur(n), cat) - nu)).toEqual([0, 1, 3]);
    expect([0, 1, 2].map((n) => drs(n, { teste: { characteristic: 'force' }, contexte: 'oppose' }))).toEqual([[], [1], [3]]);
  });
  it('la force opposée ne vaut ni au Test simple, ni à une Compétence de Force, ni à une autre Caractéristique', () => {
    expect(drs(2, { teste: { characteristic: 'force' } })).toEqual([]);
    expect(drs(2, { teste: { skill: { id: 'ramer' } }, contexte: 'oppose' })).toEqual([]);
    expect(drs(2, { teste: { characteristic: 'endurance' }, contexte: 'oppose' })).toEqual([]);
  });
});

describe('les capacités bornées à une Compétence testée', () => {
  it('ne nomment leur source que pour elle, et pour qui les porte', () => {
    const cat = livre({ relanceAdverseSurDouble: [{ id: 'pari' }], doubleLeProgresEtendu: [{ id: 'recherche' }] });
    const lue = (times: number, champ: 'relanceAdverseSurDouble' | 'doubleLeProgresEtendu', id: 'pari' | 'recherche') => capaciteSurLaCompetence(porteur(times), champ, { id }, cat)?.id;
    expect([lue(1, 'relanceAdverseSurDouble', 'pari'), lue(1, 'relanceAdverseSurDouble', 'recherche'), lue(0, 'relanceAdverseSurDouble', 'pari')]).toEqual([TALENT, undefined, undefined]);
    expect([lue(1, 'doubleLeProgresEtendu', 'recherche'), lue(1, 'doubleLeProgresEtendu', 'pari')]).toEqual([TALENT, undefined]);
  });
  it.each(COEURS)('au cœur %s, le DR d’une réussite compte double au Test étendu, jamais celui d’un échec', (coeur) => {
    const total = (sl: number, success: boolean, drDouble: boolean) => extendedTestSteps(5, [{ sl, success, isDouble: false, drDouble }], 20, getTestPolicy(livre({}, { coeur }))).total;
    expect([total(3, true, false), total(3, true, true), total(-2, false, false), total(-2, false, true)]).toEqual([8, 11, 3, 3]);
  });
});

describe('le Statut compté devant un autre', () => {
  const S = (tier: Status['tier'], standing: number): Status => ({ tier, standing });
  const dote = (combat: Combat, sien: Status, times = 1) => {
    const cat = livre(combat);
    return { cat, c: { ...auStatut(sien, cat), talents: times ? [{ talentId: TALENT, times }] : [] } };
  };
  const cote = (sien: Status, face: Status, devant: readonly string[] = [], times = 1) => {
    const { cat, c } = dote({ auDessusDesAutres: { mesure: 'echelon', sauf: ['noble'] } }, sien, times);
    return coteDesStatuts(statutPourLInterlocuteur(c, 'charme', face, cat, devant), face);
  };
  it('auDessusDesAutres, par l’Échelon : au-dessus même de l’Or, sauf devant les siens ou sans le Talent', () => {
    expect([cote(S('bronze', 1), S('argent', 3)), cote(S('bronze', 1), S('or', 5))].map((l) => l.includes('>'))).toEqual([true, true]);
    expect([cote(S('bronze', 1), S('or', 5), ['noble']), cote(S('bronze', 1), S('or', 5), [], 0)].map((l) => l.includes('<'))).toEqual([true, true]);
  });
  it('auDessusDesAutres, par le Statut : au-dessus sans un Échelon de plus, sauf devant les siens ou sans le Talent (LDB 10 l.824)', () => {
    const ecarts = (sien: Status, face: Status, devant: readonly string[] = [], times = 1) => {
      const { cat, c } = dote({ auDessusDesAutres: { mesure: 'statut', sauf: ['noble'] } }, sien, times);
      const compte = statutPourLInterlocuteur(c, 'charme', face, cat, devant);
      return [ecartDeStatuts('echelon', compte, face), ecartDeStatuts('statut', compte, face)];
    };
    expect([ecarts(S('bronze', 1), S('argent', 3)), ecarts(S('bronze', 1), S('or', 5)), ecarts(S('argent', 3), S('argent', 3)), ecarts(S('or', 1), S('bronze', 5))]).toEqual([[0, 1], [0, 1], [0, 1], [2, 1]]);
    expect([ecarts(S('bronze', 1), S('or', 5), ['noble']), ecarts(S('bronze', 1), S('or', 5), [], 0)]).toEqual([[-2, -1], [-2, -1]]);
  });
  const test = (skill: 'charme' | 'intimidation', vsStatus: Status) => ({ skill: { id: skill }, vsStatus, roundDeCombat: false, reaction: undefined });
  it('aupresDUnEchelonSuperieur : l’Avantage remplace la pénalité d’un supérieur, et rien d’un égal', () => {
    const { cat, c } = dote({ aupresDUnEchelonSuperieur: ['charme'] }, S('bronze', 1));
    const lu = (qui: Combatant, skill: 'charme' | 'intimidation', face: Status) => {
      const { mods, modsDR, sources } = modificateursDeStatut(qui, test(skill, face), cat);
      return { malus: [...mods.map((m) => m.value), ...modsDR.map((m) => m.dr)].filter((n) => n < 0).length, avantages: sources.filter((s) => s.cause === `talents/${TALENT}`).length };
    };
    expect(lu(c, 'charme', S('argent', 1))).toEqual({ malus: 0, avantages: 1 });
    expect(lu({ ...c, talents: [] }, 'charme', S('argent', 1))).toEqual({ malus: 1, avantages: 0 });
    expect([lu(c, 'charme', S('bronze', 1)).avantages, lu(c, 'intimidation', S('argent', 1)).avantages]).toEqual([0, 0]);
  });
});

describe('revenus : le gain de Carrière', () => {
  const gain = (combat: Combat, times: number, brass: number, { carriere = AVEC, reussi = true, parTalent, autre }: { carriere?: string; reussi?: boolean; parTalent?: string; autre?: Combat } = {}) => {
    const cat = livre(combat, { autre });
    const c = porteur(times, autre ? { talents: [{ talentId: TALENT, times }, { talentId: AUTRE, times: 1 }] } : {});
    return gainAjusteParLesTalents(c, brass, { carriere, reussi, ...(parTalent ? { parTalent } : {}) }, cat);
  };
  it('parcoursAvec : doublé dans une Carrière qui donne le Talent, pas dans une autre, ni à l’échec', () => {
    const combat: Combat = { revenus: { parcoursAvec: { id: TALENT }, reussite: { facteur: 2 } } };
    expect([gain(combat, 1, 100), gain(combat, 0, 100), gain(combat, 1, 100, { carriere: SANS }), gain(combat, 1, 50, { reussi: false })]).toEqual([200, 100, 100, 50]);
  });
  const VOIE: Combat = { revenus: { par: ['evaluation'], reussite: { facteur: 2 }, echec: { facteur: 0 } } };
  it('par : l’ajustement ne vaut qu’à la voie du Talent, doublé ou rien', () => {
    expect([gain(VOIE, 1, 100), gain(VOIE, 1, 100, { parTalent: TALENT }), gain(VOIE, 1, 50, { reussi: false, parTalent: TALENT }), gain(VOIE, 1, 50, { reussi: false })]).toEqual([100, 200, 0, 50]);
    expect([1, 0].map((n) => voiesDeGainParTalent(porteur(n), livre(VOIE)))).toEqual([[{ talent: TALENT, competences: ['evaluation'] }], []]);
  });
  const couronnes = (n: number): Combat => ({ revenus: { reussite: { couronnes: n }, echec: { couronnes: n } } });
  it('couronnes par prise : 1 puis 3 au total, après le facteur, jamais sur un gain nul', () => {
    const nanti: Combat = { parPrise: [couronnes(1), couronnes(3)] };
    const co = (n: number) => toBrass({ gold: n, silver: 0, brass: 0 });
    expect([1, 2].map((n) => gain(nanti, n, 100) - 100)).toEqual([co(1), co(3)]);
    expect(gain(VOIE, 1, 100, { parTalent: TALENT, autre: couronnes(1) })).toBe(200 + co(1));
    expect(gain(VOIE, 1, 50, { reussi: false, parTalent: TALENT, autre: couronnes(1) })).toBe(0);
  });
});

describe('l’entrée en Carrière', () => {
  it('parcoursDonne : un niveau de la Carrière donne le Talent, ou aucun', () => {
    expect([AVEC, SANS].map((id) => parcoursDonne(id, TALENT, livre({})))).toEqual([true, false]);
  });
  it('parcoursAvec ferme une Carrière sans le Talent ; `leve` d’un autre Talent la rouvre', () => {
    const exige: Combat = { entreeEnCarriere: { parcoursAvec: { id: TALENT } } };
    expect([parcoursManquant(porteur(1), SANS, livre(exige)), parcoursManquant(porteur(1), AVEC, livre(exige)), parcoursManquant(porteur(0), SANS, livre(exige))]).toEqual([{ id: TALENT }, undefined, undefined]);
    const deux = porteur(1, { talents: [{ talentId: TALENT, times: 1 }, { talentId: AUTRE, times: 1 }] });
    expect([livre(exige, { autre: { entreeEnCarriere: { leve: [TALENT] } } }), livre(exige)].map((cat) => parcoursManquant(deux, SANS, cat))).toEqual([undefined, { id: TALENT }]);
  });
  it('memeClasse : la seule Carrière nommée, pour le seul porteur', () => {
    const cat = livre({ entreeEnCarriere: { memeClasse: [AVEC] } });
    expect([carriereDeSaClasse(porteur(1), AVEC, cat), carriereDeSaClasse(porteur(1), SANS, cat), carriereDeSaClasse(porteur(0), AVEC, cat)]).toEqual([true, false, false]);
  });
});

describe('les PX', () => {
  it('augmentationsA : le même prix en carrière, hors carrière et à tout niveau, sauf la spécialisation exclue', () => {
    const cat = livre({ augmentationsA: { skill: { id: 'langue', spec: 'magick' }, sauf: true, px: 50 } });
    const cout = (times: number, spec: string, advances: number, enCarriere: boolean) => {
      const c = coutDeLAugmentation(porteur(times, { skills: [{ id: 'langue', spec, characteristic: 'intelligence', advances }] }), { kind: 'competence', competence: { id: 'langue', spec } }, enCarriere, 0, cat);
      return c.ok ? c.cout : c.raison;
    };
    expect([cout(1, 'bretonnien', 0, true), cout(1, 'bretonnien', 0, false), cout(1, 'bretonnien', 3, false)]).toEqual([50, 50, 50]);
    expect(cout(1, 'magick', 0, false)).toEqual(cout(0, 'magick', 0, false));
    expect(cout(0, 'bretonnien', 0, true)).not.toBe(50);
  });
  const enCarriere = (plus: Partial<Talent>, id: 'langue' | 'savoir', spec: string, ici: readonly string[], times = 1) => {
    const cat = livre({}, { plus });
    return competenceEnCarriere(porteur(times), skillSlots(levelsForCareer(AVEC, cat), 1, cat), {}, id, spec, cat, ici);
  };
  it('remise : ôtée quand la Carrière donnait déjà la Compétence, nulle quand l’op n’en pose pas', () => {
    const donne = (remise?: number): Partial<Talent> => ({ passive: [{ op: 'grantCareerSkill', skill: { id: 'langue', spec: 'bretonnien' }, ...(remise ? { remise } : {}) }] });
    expect([donne(5), donne()].map((p) => enCarriere(p, 'langue', 'bretonnien', []).remise)).toEqual([5, 0]);
    expect(enCarriere(donne(5), 'langue', 'bretonnien', [], 0).remise).toBe(0);
  });
  it('duLieu : le Savoir des seules régions où se tient le porteur', () => {
    const duLieu: Partial<Talent> = { passive: [{ op: 'grantCareerSkill', skill: { id: 'savoir', choix: true }, duLieu: true }] };
    expect([enCarriere(duLieu, 'savoir', 'reikland', ['reikland']), enCarriere(duLieu, 'savoir', 'reikland', ['averland']), enCarriere(duLieu, 'savoir', 'reikland', []), enCarriere(duLieu, 'savoir', 'reikland', ['reikland'], 0)].map((r) => r.statut)).toEqual(['ajout', null, null, null]);
  });
});

describe('les ouvrages d’un Talent', () => {
  const METIER = { id: 'metier', spec: 'apothicaire' } as const;
  const cat = livre({});
  const armes = collectionDuCatalogue('trappings', cat).filter((t) => groupeDeLArme(t, cat));
  const vise: TrappingData = armes[0];
  const groupe = groupeDeLArme(vise, cat)!;
  const horsGroupe = armes.find((t) => groupeDeLArme(t, cat) !== groupe)!;
  const ouvrages: OuvragesDeTest = { metiers: [METIER], groupes: [groupe as OuvragesDeTest['groupes'][number]] };
  it('visent un groupe d’objets et un Métier ensemble', () => {
    expect([talentViseLOuvrage(ouvrages, METIER, vise, cat), talentViseLOuvrage(ouvrages, METIER, undefined, cat), talentViseLOuvrage(ouvrages, METIER, horsGroupe, cat), talentViseLOuvrage(ouvrages, { id: 'metier', spec: 'forgeron' }, vise, cat)]).toEqual([true, true, false, false]);
  });
  it('dosesEnPlus et concoction, pour leur seul porteur', () => {
    const dote = livre({ dosesEnPlus: { ...ouvrages, doses: 1 }, concoction: ouvrages });
    expect([1, 0].map((n) => dosesEnPlusDeLOuvrage(porteur(n), METIER, vise, dote))).toEqual([1, 0]);
    expect(dosesEnPlusDeLOuvrage(porteur(1), METIER, horsGroupe, dote)).toBe(0);
    expect([1, 0].map((n) => concoctionsDe(porteur(n), dote))).toEqual([[{ talent: TALENT, ouvrages }], []]);
  });
});

describe('les eaux', () => {
  it('compteDoubleDansLEquipage : deux marins sur ses eaux, un ailleurs', () => {
    const cat = livre({ compteDoubleDansLEquipage: { id: 'fluvial' } });
    expect([brasDeLEquipage([porteur(1), porteur(0)], 'fluvial', cat), brasDeLEquipage([porteur(1), porteur(0)], 'maritime', cat)]).toEqual([3, 2]);
  });
  it('surLesEaux : la voie et le Savoir demandés, jamais à terre', () => {
    const tenue = (cond: object, eaux?: ReturnType<NonNullable<ConditionCtx['eaux']>>) => evalCondition({ kind: 'surLesEaux', ...cond }, { flags: {}, gameTime: 0, party: [], eaux: () => eaux } as unknown as ConditionCtx, livre({}));
    const [connues, inconnues] = [{ voie: 'fluvial', connues: true }, { voie: 'fluvial', connues: false }] as const;
    expect([tenue({}, inconnues), tenue({ voie: { id: 'fluvial' } }, inconnues), tenue({ connues: true }, connues)]).toEqual([true, true, true]);
    expect([tenue({}), tenue({ voie: { id: 'maritime' } }, connues), tenue({ connues: true }, inconnues)]).toEqual([false, false, false]);
  });
});

describe('les capacités du LDB par niveau', () => {
  const cat = livre({ souffleEnPlus: 1, degatsAuxObjets: 1 }, { coeur: '4e' });
  it('souffleEnPlus : dix secondes par niveau. LDB 10 l.800', () => {
    expect([0, 1, 3].map((n) => breathHoldSeconds(porteur(n), cat))).toEqual([30, 40, 60]);
  });
  it('degatsAuxObjets : un Dégât par niveau, à mains nues. LDB 10 l.390', () => {
    const coup = (n: number) => degatsDEnfoncement(porteur(n), undefined, 2, 0, 99, cat);
    expect([1, 3].map((n) => coup(n) - coup(0))).toEqual([1, 3]);
  });
  it('sociabiliteDeSaCause : au discours où il défend sa cause, et seulement à celui de l’auditoire de son Talent. LDB 10 l.457', () => {
    const c = porteur(1, { characteristics: { sociabilite: 40 } });
    const auditoire = (par: string): Combat => ({ sociabiliteDeSaCause: 2, auditoire: { par: { id: par }, fois: [2] } } as Combat);
    const gagne = (combat: Combat, saCause?: boolean) => auditoireGagne(c, 1, livre(combat, { coeur: '4e' }), saCause);
    expect([gagne(auditoire('charme'), true), gagne(auditoire('charme')), gagne(auditoire('intimidation'), true)]).toEqual([(8 + 1) * 2, (4 + 1) * 2, 4 + 1]);
  });
  it('couronnesParNiveau : réussi ou raté, jamais sur un gain nul. LDB 10 l.782', () => {
    const nanti = livre({ revenus: { reussite: { couronnesParNiveau: 1 }, echec: { couronnesParNiveau: 1 } } }, { coeur: '4e' });
    const gain = (n: number, sous: number, reussi: boolean) => gainAjusteParLesTalents(porteur(n), sous, { carriere: AVEC, reussi }, nanti);
    expect([gain(1, 100, true), gain(3, 50, false), gain(0, 100, true), gain(2, 0, false)]).toEqual([340, 770, 100, 0]);
  });
  it('incantationLibre : gratuite sans Momentum au LDB, à son prix au CRB. LDB 10 l.677 ; CRB 021 l.728', () => {
    const prix = (combat: Combat, n = 1) => momentumDIncantationLibre(porteur(n), livre(combat, { coeur: '4e' }));
    expect([prix({ incantationLibre: { niMax: 5 } }), prix({ incantationLibre: { niMax: 5, momentum: 1 } }), prix({ incantationLibre: { niMax: 5, momentum: 1 } }, 0)]).toEqual([0, 1, 0]);
  });
});

describe('les lignes « Tests » qui lèvent les malus ou l’opposition', () => {
  const cat = livre({}, { coeur: '4e', plus: { test: { raw: 'X', matches: [
    { skill: { id: 'escalade' }, donne: 'sansMalus' }, { contexte: 'tempeteEnMer', donne: 'sansMalusDuTemps' },
    { skill: { id: 'commandement' }, when: { kind: 'roundDeCombat' }, donne: 'sansOpposition' },
  ] } } });
  const [ESCALADE, ATHLETISME, COMMANDEMENT] = ['escalade', 'athletisme', 'commandement'].map((id) => ({ skill: { id } }));
  it('chacune au Test qu’elle nomme, pour son porteur. LDB 10 l.526, l.663', () => {
    const leves = (q: Parameters<typeof malusLeves>[1], n = 1) => malusLeves(porteur(n), q, () => false, cat).map(({ leve }) => leve);
    expect([leves(ESCALADE), leves(ATHLETISME), leves({ ...ATHLETISME, contexte: 'tempeteEnMer' }), leves(ESCALADE, 0)]).toEqual([['sansMalus'], [], ['sansMalusDuTemps'], []]);
  });
  it('l’opposition, tant que sa Condition tient. LDB 10 l.792', () => {
    expect([true, false].map((tenue) => testSansOpposition(porteur(1), COMMANDEMENT, () => tenue, cat))).toEqual([true, false]);
    expect(testSansOpposition(porteur(1), ESCALADE, () => true, cat)).toBe(false);
  });
});
