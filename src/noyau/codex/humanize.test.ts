import { opRow } from './opRows';
import { FORET, LIVRE_DES_MILIEUX, PRAIRIE } from '../../engine/milieuxDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { humanizeFlowSentence } from './mots/flux';
import { humanizeCondition } from './mots/conditions';
import { humanizeOp } from './humanize';
import { humanizeFormula } from './mots/nombres';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDesFactions, GUILDE } from '../../engine/factionsDeTest.testkit';
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Condition } from '../../engine/flowCore';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Formula } from '../../engine/ops/formules';
import { libelleDeDifficulte } from '../../engine/types';
import { MALADIES_DE_TEST, idDeMaladie } from '../../engine/maladie.testkit';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const AUCUN_ETAT: readonly EtatDeclare[] = [];

const source = { book: 'livre-du-test', page: 1 };
const CAT = catalogueDeTest({
  'etats.json': [
    { id: 'sonne', type: 'etats', label: 'Sonné', source, marqueCouleur: '#446688' },
    { id: 'extenue', type: 'etats', label: 'Exténué', source, marqueCouleur: '#773355' },
    { id: 'en-flammes', type: 'etats', label: 'En flammes', source, marqueCouleur: '#aa4400' },
  ],
  'traits.json': [
    { id: 'mort-vivant', type: 'traits', label: 'Mort-vivant', source },
    { id: 'demoniaque', type: 'traits', label: 'Démoniaque', source },
    { id: 'langue-prehensile', type: 'traits', label: 'Langue préhensile', attaque: true, range: true, source },
    { id: 'morsure', type: 'traits', label: 'Morsure', attaque: true, source },
    { id: 'vol', type: 'traits', label: 'Vol', source },
    { id: 'haine', type: 'traits', label: 'Haine', source },
  ],
  'qualities.json': [{ id: 'solide', type: 'qualities', label: 'Solide', polarite: 'atout', subType: 'objet', source }],
  'talents.json': [{
    id: 'magie-des-arcanes', type: 'talents', label: 'Magie des Arcanes', max: 1,
    specs: [{ id: 'feu', label: 'Feu' }], source,
  }],
});

describe('humanize — registre JOUEUR', () => {
  it('nœud `test` : la préposition s’élide devant une voyelle, jamais « Jet de Endurance »', () => {
    const rien: Flow = { kind: 'sequence', etapes: [] };
    expect(humanizeFlowSentence({ kind: 'test', test: { characteristic: 'endurance' }, reussite: rien, echec: rien }, AUCUN_ETAT, CAT)).toMatch(/^Jet d’Endurance : /);
    expect(humanizeFlowSentence({ kind: 'test', test: { characteristic: 'force', opposed: { attacker: 'force' } }, reussite: rien, echec: rien }, AUCUN_ETAT, CAT)).toMatch(/^Jet opposé de Force : /);
  });

  it('nœud `test` : sa Difficulté posée se dit, celle d’une autre voie et celle que décide une Condition aussi ; rien sans elle (#7491)', () => {
    const rien: Flow = { kind: 'sequence', etapes: [] };
    const jet = (test: Extract<Flow, { kind: 'test' }>['test']) => humanizeFlowSentence({ kind: 'test', test, reussite: rien, echec: rien }, AUCUN_ETAT, CAT).split(' : en cas')[0];
    const [accessible, complexe] = [libelleDeDifficulte('accessible', '4e'), libelleDeDifficulte('complexe', '4e')];
    expect(jet({ characteristic: 'force' })).toBe('Jet de Force');
    expect(jet({ characteristic: 'force', difficulty: 'accessible' })).toBe(`Jet de Force ${accessible}`);
    expect(jet({ characteristic: 'force', difficulty: 'accessible', ou: [{ characteristic: 'agilite', difficulty: 'complexe' }] })).toBe(`Jet de Force ou Agilité ${accessible} (Agilité : ${complexe})`);
    const cond: Condition = { kind: 'compare', subject: { who: 'target', etat: 'extenue' }, op: '>=', value: 1 };
    expect(jet({ characteristic: 'force', difficultyBy: [{ when: cond, difficulty: 'complexe' }, { when: cond, crans: 1 }, { when: cond, crans: -2 }] })).toMatch(/^Jet de Force \(.* si .*\) \(1 cran plus facile si .*\) \(2 crans plus difficile si .*\)$/);
  });

  it('humanizeCondition : négation NATURELLE poussée dans la feuille (pas de « NON( … ) »)', () => {
    const c: Condition = { kind: 'not', of: { kind: 'has', who: 'target', what: 'talent', ref: { id: 'magie-des-arcanes', spec: 'feu' } } };
    expect(humanizeCondition(c, AUCUN_ETAT, false, CAT)).toBe('la cible ne possède pas le Talent Magie des Arcanes (Feu)');
    const rel: Condition = { kind: 'relation', who: 'target', is: 'adversaire' };
    expect(humanizeCondition(rel, AUCUN_ETAT, false, CAT)).toBe('la cible est un adversaire');
    // De Morgan sur any sous négation.
    const morgan: Condition = { kind: 'not', of: { kind: 'any', of: [
      { kind: 'has', who: 'target', what: 'trait', ref: { id: 'mort-vivant' } },
      { kind: 'has', who: 'target', what: 'trait', ref: { id: 'demoniaque' } },
    ] } };
    // Sujet dédoublonné dans la conjonction (même « la cible » en tête des deux clauses).
    expect(humanizeCondition(morgan, AUCUN_ETAT, false, CAT)).toBe('la cible ne possède pas le Trait Mort-vivant et ne possède pas le Trait Démoniaque');
  });

  it('humanizeCondition : dédoublonne le sujet répété dans all/any (jamais deux sujets différents)', () => {
    const same: Condition = { kind: 'all', of: [
      { kind: 'relation', who: 'target', is: 'adversaire' },
      { kind: 'not', of: { kind: 'has', who: 'target', what: 'talent', ref: { id: 'magie-des-arcanes', spec: 'feu' } } },
    ] };
    expect(humanizeCondition(same, AUCUN_ETAT, false, CAT)).toBe('la cible est un adversaire et ne possède pas le Talent Magie des Arcanes (Feu)');
    // Sujets DIFFÉRENTS (cible / lanceur) : aucun dédoublonnage (sûreté grammaticale).
    const mixed: Condition = { kind: 'all', of: [
      { kind: 'relation', who: 'target', is: 'adversaire' },
      { kind: 'not', of: { kind: 'has', who: 'caster', what: 'trait', ref: { id: 'mort-vivant' } } },
    ] };
    expect(humanizeCondition(mixed, AUCUN_ETAT, false, CAT)).toBe('la cible est un adversaire et le lanceur ne possède pas le Trait Mort-vivant');
  });

  it('humanizeCondition : compare sur un État → « porte / ne porte pas »', () => {
    const has: Condition = { kind: 'compare', subject: { who: 'target', etat: 'extenue' }, op: '>=', value: 1 };
    expect(humanizeCondition(has, AUCUN_ETAT, false, CAT)).toBe('la cible porte *Exténué*');
    expect(humanizeCondition({ kind: 'not', of: has }, AUCUN_ETAT, false, CAT)).toBe('la cible ne porte pas *Exténué*');
  });

  it('humanizeFormula : Caractéristiques et dés en clair', () => {
    expect(humanizeFormula({ bonusOf: 'force-mentale' }, CAT)).toBe('le Bonus de Force Mentale');
    expect(humanizeFormula({ charOf: 'endurance' }, CAT)).toBe('la Endurance');
    expect(humanizeFormula({ dice: { n: 1, sides: 10, plus: 2 } }, CAT)).toBe('1d10+2');
    expect(humanizeFormula(5, CAT)).toBe('5');
    // AA 46 l.45, LDB 18 l.110
    expect(humanizeFormula({ minimum: 1, of: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { bonusOf: 'endurance' }, facteur: -1 } }] } }, CAT))
      .toBe('1d10 + le Bonus d’Endurance × -1 (minimum de 1)');
  });

  it('une op à durée propre DIT sa durée, borne comprise (AA 46 l.45, LDB 18 l.110)', () => {
    const DUREE: Formula = { minimum: 1, of: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { bonusOf: 'endurance' }, facteur: -1 } }] } };
    expect(humanizeOp({ op: 'maxWeaponHands', hands: 1, durationRounds: DUREE } as GameOp, CAT))
      .toBe('ne peut manier que des armes à 1 main pendant 1d10 + le Bonus d’Endurance × -1 (minimum de 1) Rounds');
    expect(humanizeOp({ op: 'moveScale', num: 1, den: 2, durationRounds: DUREE } as GameOp, CAT))
      .toBe('voit son Mouvement réduit de moitié pendant 1d10 + le Bonus d’Endurance × -1 (minimum de 1) Rounds');
    // Sans durée propre (celle du contexte) : aucune phrase inventée.
    expect(humanizeOp({ op: 'maxWeaponHands', hands: 1 } as GameOp, CAT)).toBe('ne peut manier que des armes à 1 main');
  });

  it('`condition` et `charMod` disent leur durée propre à ses trois échelles, accordée au réel', () => {
    expect(humanizeOp({ op: 'condition', id: { id: 'sonne' }, durationHours: 2 } as GameOp, CAT)).toBe("gagne l'État *Sonné* pendant 2 heures");
    expect(humanizeOp({ op: 'condition', id: { id: 'sonne' }, durationRounds: 1 } as GameOp, CAT)).toBe("gagne l'État *Sonné* pendant 1 Round");
    expect(humanizeOp({ op: 'charMod', characteristic: 'intelligence', mod: -40, durationMinutes: 30 } as GameOp, CAT)).toBe('subit −40 en Intelligence pendant 30 minutes');
  });

  it('`charMod` dit son plancher, et rien sans lui (EDO 82 l.21)', () => {
    expect(humanizeOp({ op: 'charMod', characteristic: 'intelligence', mod: -40, min: 10 } as GameOp, CAT)).toBe('subit −40 en Intelligence, min 10');
    expect(humanizeOp({ op: 'charMod', characteristic: 'intelligence', mod: -40 } as GameOp, CAT)).toBe('subit −40 en Intelligence');
  });

  it('humanizeOp : le cran de Difficulté dit son sens, sa Compétence et son nombre (ADE II 21 l.160)', () => {
    const cat = catalogueDeTest({ 'skills.json': [{ id: 'discretion', type: 'skills', label: 'Discrétion', characteristic: 'agilite', acces: 'base', source }] });
    const dire = (op: object) => humanizeOp({ op: 'testMod', unite: 'cran', ...op } as GameOp, cat);
    expect(dire({ amount: -1, skills: [{ id: 'discretion' }] })).toBe('subit 1 cran de Difficulté de plus aux Tests de Discrétion');
    expect(dire({ amount: 2 })).toBe('gagne 2 crans de Difficulté de moins aux Tests');
  });
  it('humanizeOp : le Test fait avec l’objet dit son DR et les présences qu’il lit (ADE II 21 l.168)', () => {
    const cat = catalogueDeTest({ 'groups.json': [{ id: 'animaux', type: 'groups', label: 'Animaux' }] });
    const dire = (seul: boolean) => humanizeOp({ op: 'weaponRollMod', phase: 'toutTest', drMod: -1, presence: { seul, hors: ['animaux'] } } as GameOp, cat);
    expect(dire(true)).toBe('−1 DR à ses Tests faits avec l’objet quand il est seul (hors Animaux)');
    expect(dire(false)).toBe("−1 DR à ses Tests faits avec l’objet quand d'autres personnes sont présentes (hors Animaux)");
  });
  it('humanizeOp : État en libellé italique, jamais l’id', () => {
    const op: GameOp = { op: 'condition', id: { id: 'en-flammes' } };
    expect(humanizeOp(op, CAT)).toBe("gagne l'État *En flammes*");
    expect(humanizeOp(op, CAT)).not.toContain(op.id.id);
  });
});

describe('terme `{rule}` d’une Formula — la VALEUR au joueur, la règle nommée (#1612)', () => {
  const AMENDE: GameOp = {
    op: 'money',
    montant: { brass: { times: { of: { rule: 'mendier-amende-sous' }, facteur: -1 } } },
  };
  const catalogueAmende = (sous: number) => catalogueDeTest({
    'reglesOptionnelles.json': [{
      id: 'mendier-amende-sous', type: 'reglesOptionnelles', label: 'Mendier : amende des gardes locaux',
      citation: 'LDB 09 l.97', group: 'Social', kind: 'param', default: 12, min: 0, max: 240, source,
    }],
    regles: { 'mendier-amende-sous': sous },
  });

  it('l’op `money` d’un DÉBIT réglé dit « perd <valeur> … » et nomme la règle', () => {
    const cat = catalogueAmende(12);
    const dit = humanizeOp(AMENDE, cat);
    expect(dit).toContain('perd');
    expect(dit).toContain('12');
    expect(dit).toContain('sous de cuivre');
    expect(dit).toContain('règle « Mendier : amende des gardes locaux »');
    expect(dit, 'un id brut a fui à l’écran').not.toContain('mendier-amende-sous');
    expect(dit, 'le signe se DIT, il ne s’imprime pas').not.toContain('× -1');
  });

  it('la phrase SUIT la règle éditée, et un CRÉDIT se dit « gagne »', () => {
    const cat = catalogueAmende(30);
    expect(humanizeOp(AMENDE, cat)).toContain('30');
    const credit: GameOp = { op: 'money', montant: { brass: { rule: 'mendier-amende-sous' } } };
    expect(humanizeOp(credit, cat)).toBe(
      'gagne 30 sous de cuivre dans sa bourse (règle « Mendier : amende des gardes locaux »)',
    );
  });

  it('une règle NON numérique (`flag`/`mode`) se NOMME — il n’y a pas de quantité à montrer', () => {
    const cat = catalogueDeTest({
      'reglesOptionnelles.json': [{
        id: 'test-critiques-doubles', type: 'reglesOptionnelles', label: 'Doubles du catalogue de test',
        citation: 'LDB 12 l.127', group: 'Tests', kind: 'flag', default: false, source,
      }],
    });
    expect(humanizeFormula({ rule: 'test-critiques-doubles' }, cat)).toBe('la règle « Doubles du catalogue de test »');
  });
});

describe('humanizeOp — grantTrait à Portée (LDB 85 l.209 ; LDB 79 l.143)', () => {
  it('la phrase dit la Portée de l’op', () => {
    expect(humanizeOp({ op: 'grantTrait', trait: { id: 'langue-prehensile', value: 5, range: 12 } }, CAT)).toBe('gagne le Trait Langue préhensile +5 (12)');
  });

  it('une attaque dit son Indice littéral en « +Dégâts »', () => {
    expect(humanizeOp({ op: 'grantTrait', trait: { id: 'morsure', value: 4 } }, CAT)).toBe('gagne le Trait Morsure +4');
  });

  it('un Indice Formula suit le nom du Trait', () => {
    expect(humanizeOp({ op: 'grantTrait', trait: { id: 'vol', value: { charOf: 'agilite' } } }, CAT)).toBe(`gagne le Trait Vol ${humanizeFormula({ charOf: 'agilite' }, CAT)}`);
  });

  it('une Cible tirée dit sa table (EDOC 084 l.166)', () => {
    expect(humanizeOp({ op: 'grantTrait', trait: { id: 'haine' }, target: { pick: 1, table: { id: 'obsessions' } } }, CAT))
      .toBe('gagne le Trait Haine (Cible tirée sur le Tableau des Obsessions)');
    expect(humanizeOp({ op: 'poserDesQualites', qualities: [{ id: 'solide' }], target: { pick: 2, table: { id: 'creature-aleatoire' } } }, CAT))
      .toContain('(Cible tirée sur le Tableau de créature aléatoire, 2 fois)');
  });
});

describe('humanizeCondition — états de campagne (#2539) : libellés des états passés en argument, négation naturelle', () => {
  it('l’état, sa valeur et le héros désigné se disent par leur LIBELLÉ ; « n’est pas mort » sous négation', () => {
    const etatsDeCampagne: NarratifBlock['etats'] = [
      { id: 'sosie', label: 'Le sosie', source: { book: 'ennemi-dans-l-ombre', page: 26, note: 'EDO 16 l.17' }, forme: { kind: 'membre' } },
      { id: 'issue', label: 'Issue du procès', source: { book: 'ennemi-dans-l-ombre', page: 17, note: 'EDO 09 l.161' }, forme: { kind: 'enum', valeurs: [{ id: 'condamne', label: 'Condamné' }] } },
    ];
    expect(humanizeCondition({ kind: 'etat', etat: 'issue', value: 'condamne' }, etatsDeCampagne, false, CAT)).toBe('l\'état de campagne « Issue du procès » vaut « Condamné »');
    expect(humanizeCondition({ kind: 'not', of: { kind: 'partyDead', who: { etat: 'sosie' } } }, etatsDeCampagne, false, CAT)).toBe('le héros désigné par « Le sosie » n\'est pas mort');
    expect(humanizeCondition({ kind: 'not', of: { kind: 'partyDead', who: 'any' } }, etatsDeCampagne, false, CAT)).toBe('aucun héros n\'est mort');
  });
});

describe('humanizeCondition — le compte d’une faction (MyEdO/game#7430)', () => {
  it('les lieux tenus, la tête et les membres vivants, affirmés et niés', () => {
    const cat = catalogueDesFactions();
    const dites = (c: Condition) => [c, { kind: 'not', of: c } as const].map((x) => humanizeCondition(x, AUCUN_ETAT, false, cat));
    expect(dites({ kind: 'factionDuGroupe', faction: { id: GUILDE } })).toEqual(['la bande est de la faction La guilde', 'la bande n’est pas de la faction La guilde']);
    expect(dites({ kind: 'factionDuGroupe', faction: null })).toEqual(['la bande n’a pas de faction', 'la bande a une faction']);
    expect(dites({ kind: 'lieuxTenus', faction: { id: GUILDE }, min: 3 })).toEqual(['le nombre de lieux que tient La guilde est d’au moins 3', 'le nombre de lieux que tient La guilde est inférieur à 3']);
    expect(dites({ kind: 'lieuxTenus', faction: { id: GUILDE }, enTete: true })).toEqual(['La guilde est en tête des factions par les lieux tenus', 'La guilde n’est pas en tête des factions par les lieux tenus']);
    expect(dites({ kind: 'membresVivants', faction: { id: GUILDE }, min: 3 })).toEqual(['le nombre de membres vivants de la guilde est d’au moins 3', 'le nombre de membres vivants de la guilde est inférieur à 3']);
  });
});

describe('humanizeOp — la rédaction d’une op posée, que le journal et la puce reprennent (#4574)', () => {
  const CAT_DES_OPS = catalogueDeTest({
    ...LIVRE_DES_MILIEUX,
    'skills.json': [
      { id: 'calme', type: 'skills', label: 'Calme', characteristic: 'force-mentale', acces: 'base', source },
      { id: 'athletisme', type: 'skills', label: 'Athlétisme', characteristic: 'agilite', acces: 'base', source },
      { id: 'commandement', type: 'skills', label: 'Commandement', characteristic: 'sociabilite', acces: 'base', source },
      { id: 'langue', type: 'skills', label: 'Langue', characteristic: 'intelligence', acces: 'avancee', source },
    ],
    'etats.json': [['en-flammes', 'En flammes']].map(([id, label]) => ({ id, type: 'etats', label, source, marqueCouleur: '#aa4400' })) as never,
    'traits.json': [{ id: 'protection', type: 'traits', label: 'Protection', source }],
    'damage-types.json': [{ id: 'feu', type: 'damage-types', label: 'Feu', source }] as never,
    'talents.json': [
      { id: 'beni', type: 'talents', label: 'Béni', max: 1, source },
      { id: 'invocation', type: 'talents', label: 'Invocation', max: 1, source },
    ],
    'groups.json': [['nain', 'Nain'], ['peau-verte', 'Peau-Verte'], ['demon', 'Démon'], ['mort-vivant', 'Mort-vivant']].map(([id, label]) => ({ id, type: 'groups', label })) as never,
    'qualities.json': [['perforante', 'Perforante'], ['percutante', 'Percutante']].map(([id, label]) => ({ id, type: 'qualities', label, polarite: 'atout', source })) as never,
    'crew-test-types.json': { id: 'crew-test-types', type: 'crew-test-types', label: 'Tests d’équipage', manqueDeBras: { dr: -2, tranchePct: 10 }, types: [{ id: 'affaler', label: 'Affaler les voiles', roles: ['mousse'], essential: { id: 'mousse' }, source }] },
  });
  const dit = (o: GameOp) => humanizeOp(o, CAT_DES_OPS);

  it('un symptôme gagné ou aggravé nomme son échelon de sévérité (EDOC 052 l.55)', () => {
    const CAT_DES_SYMPTOMES = catalogueDeTest({ 'symptoms.json': [{ id: 'fievre', type: 'symptoms', label: 'Fièvre', source }] });
    const symptome = { disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'fievre' } } as const;
    expect([
      humanizeOp({ op: 'aggravateSymptom', ...symptome, gravite: 'grave' }, CAT_DES_SYMPTOMES),
      humanizeOp({ op: 'aggravateSymptom', ...symptome, gravite: 'moderee' }, CAT_DES_SYMPTOMES),
      humanizeOp({ op: 'aggravateSymptom', symptom: symptome.symptom, gravite: 'grave' }, CAT_DES_SYMPTOMES),
      humanizeOp({ op: 'grantSymptom', ...symptome, gravite: 'grave' }, CAT_DES_SYMPTOMES),
      humanizeOp({ op: 'grantSymptom', ...symptome }, CAT_DES_SYMPTOMES),
    ]).toEqual([
      'voit le symptôme Fièvre devenir Grave',
      'voit le symptôme Fièvre devenir Modérée',
      'voit le symptôme Fièvre de la maladie qui le porte devenir Grave',
      'développe le symptôme Fièvre (Grave)',
      'développe le symptôme Fièvre',
    ]);
  });

  it('un montant négatif se perd, jamais « +-1 » ni « perd -1 »', () => {
    expect(dit({ op: 'ap', amount: -1 })).toBe('perd 1 PA à toutes les Localisations');
    expect(dit({ op: 'ap', amount: 2, localisation: 'tete' })).toBe('gagne +2 PA (Tête)');
    expect(dit({ op: 'skillDRBonus', skill: { id: 'calme' }, bonus: -1 })).toBe('perd 1 DR aux Tests de Calme');
    expect(dit({ op: 'charDRBonus', characteristic: 'agilite', bonus: 2 })).toBe('gagne +2 DR aux Tests d’Agilité');
    expect(dit({ op: 'statusMod', amount: -1, pourLaProchaineAventure: 'pendant' })).toBe('perd 1 Standing pour la prochaine aventure');
    expect(dit({ op: 'statusMod', amount: -1, durationDays: 30 })).toBe('perd 1 Standing pendant 30 jours');
    expect(dit({ op: 'attrMod', attr: 'wounds', mod: -1 })).toBe('perd 1 Blessure (maximum)');
    expect(dit({ op: 'attrMod', attr: 'wounds', mod: 2 })).toBe('gagne +2 Blessures (maximum)');
    expect(dit({ op: 'attrMod', attr: 'fortune', mod: -1, pourLaProchaineAventure: 'pendant' })).toMatch(/^perd 1 Chance \(maximum\)/);
    expect(dit({ op: 'attrMod', attr: 'wounds', mod: { times: { of: { bonusOf: 'endurance' }, facteur: -1 } } })).toBe('perd le Bonus d’Endurance Blessures (maximum)');
    expect(dit({ op: 'bonusMod', characteristic: 'force', amount: -1 })).toBe('perd 1 au Bonus de Force');
    expect(dit({ op: 'corruption', amount: -1 })).toBe('perd 1 point de Corruption');
  });

  it('un compte s’accorde au singulier, au pluriel et à la formule', () => {
    expect([1, 2, -1, -2].map((amount) => dit({ op: 'gainResource', resource: 'fate', amount }))).toEqual([
      'gagne 1 point de Destin', 'gagne 2 points de Destin', 'perd 1 point de Destin', 'perd 2 points de Destin',
    ]);
    expect(dit({ op: 'wounds', amount: 1, ignoreAP: false })).toBe('subit 1 Blessure');
    expect(dit({ op: 'wounds', amount: { bonusOf: 'endurance' }, ignoreAP: false })).toBe('subit le Bonus d’Endurance Blessures');
    expect(dit({ op: 'money', montant: { brass: 1 } })).toBe('gagne 1 sc dans sa bourse');
    expect(dit({ op: 'mandat', vivant: { brass: 1 } } as GameOp)).toBe('est recherché, vivant, contre une prime de 1 sc');
    expect(dit({ op: 'etapes', n: -1 })).toBe('−1 Étape au trajet, au minimum 1');
  });

  // AA 55 l.15
  it('le modificateur de Test restreint à l’arme d’une main nomme cette main', () => {
    expect(dit({ op: 'testMod', amount: -20, characteristic: 'capacite-de-combat', weaponHand: 'secondaire' })).toBe('subit −20 aux Tests de Capacité de Combat avec l’arme de sa main secondaire');
    expect(dit({ op: 'testMod', amount: 10, weaponHand: 'main' })).toBe('gagne +10 aux Tests avec l’arme de sa main principale');
  });

  it('le modificateur de Test nomme les Tests qu’il vise, et ceux qu’il excepte', () => {
    const dr = { op: 'testMod', amount: 2, unite: 'dr' } as const;
    expect(dit({ ...dr, skills: [{ id: 'commandement' }, { id: 'athletisme' }] })).toBe('gagne +2 DR aux Tests de Commandement ou d’Athlétisme');
    expect(dit({ op: 'testMod', amount: -10, exceptSkills: [{ id: 'athletisme' }] })).toBe('subit −10 aux Tests, sauf d’Athlétisme');
    expect(dit({ op: 'testMod', amount: -10, sense: 'ouie' })).toBe("subit −10 aux Tests qui font appel à l'ouïe");
    expect(dit({ op: 'testMod', amount: -20, movementOnly: true })).toBe('subit −20 aux Tests de déplacement');
    expect(dit({ op: 'testMod', amount: -10, attaque: 'melee' })).toBe('subit −10 aux Tests d’attaque au corps à corps');
    expect(dit({ op: 'testMod', amount: 20, skills: [{ id: 'langue' }], contexte: 'dechiffrage' })).toBe('gagne +20 aux Tests de Langue pour déchiffrer une écriture');
  });

  it('la Caractéristique s’élide devant une voyelle, jamais « Tests de Agilité »', () => {
    expect(dit({ op: 'testMod', amount: -10, characteristic: 'agilite' })).toBe('subit −10 aux Tests d’Agilité');
    expect(dit({ op: 'chanceInterdite', characteristic: 'intelligence' })).toBe('ne peut dépenser aucun Point de Chance aux Tests d’Intelligence');
    expect(dit({ op: 'testDAgir', test: { characteristic: 'endurance', difficulty: 'intermediaire', ou: [{ skill: { id: 'calme' }, difficulty: 'difficile' }] }, echec: [{ op: 'loseTurn', what: 'action' }] })).toBe('doit réussir à chaque Tour un Test (Endurance Intermédiaire (+0) ou Calme Difficile (−20)), sinon perd son Action');
    expect(humanizeFormula({ bonusOf: 'initiative' }, CAT_DES_OPS)).toBe('le Bonus d’Initiative');
  });

  // DSLF 125 l.16
  it('un bonus de DR borné à un terrain nomme ses milieux, dans sa phrase comme sur sa rangée', () => {
    const op: GameOp = { op: 'skillDRBonus', skill: { id: 'calme' }, milieux: [FORET, PRAIRIE], bonus: 2 };
    expect(dit(op)).toBe('gagne +2 DR aux Tests de Calme (terrains : Forêt ou Prairie)');
    expect(opRow(op, undefined, CAT_DES_OPS)).toMatchObject({ t: 'ref', category: 'skills', id: 'calme', badge: '+2 DR (terrains : Forêt ou Prairie)' });
  });

  it('testMod : le contexte du Test, ses Domaines, et le contexte excepté', () => {
    const cat = catalogueDeTest({ 'domains.json': [{ id: 'feu', type: 'domains', label: 'Feu', desc: '', source }, { id: 'ombres', type: 'domains', label: 'Ombres', desc: '', source }] });
    const portee = (champs: object) => humanizeOp({ op: 'testMod', amount: -1, unite: 'dr', ...champs } as GameOp, cat).replace(/^.*?aux Tests/, 'aux Tests');
    expect(portee({ contexte: 'incantation', domains: ['feu', 'ombres'] })).toBe('aux Tests pour incanter un Sort (Feu ou Ombres)');
    expect(portee({ contexte: 'incantation' })).toBe('aux Tests pour incanter un Sort');
    expect(portee({ saufContexte: 'incantation' })).toBe('aux Tests, sauf pour incanter un Sort');
  });

  it('un compte s’accorde, jamais le pluriel-code « (s) »', () => {
    expect(dit({ op: 'ignoreStatePenalties', count: 1 })).toBe('ignore les pénalités de son pire État');
    expect(dit({ op: 'ignoreStatePenalties', count: 2 })).toBe('ignore les pénalités de ses pires États, 2 au plus');
    expect(dit({ op: 'maxWeaponHands', hands: 2 })).toBe('ne peut manier que des armes à 2 mains');
    expect(dit({ op: 'corruptionExposure', easeSteps: 1 })).toBe('est abrité : toute Influence corruptrice est réduite de 1 cran');
  });

  it('chaque op nomme ce qu’elle vise et dit son verbe', () => {
    expect(dit({ op: 'corruptionExposure', easeSteps: 2 })).toBe('est abrité : toute Influence corruptrice est réduite de 2 crans');
    expect(dit({ op: 'suppressTalents', talents: [{ id: 'beni' }, { id: 'invocation' }], durationDays: 3 })).toBe('voit suspendre ses Talents Béni, Invocation pendant 3 jours');
    expect(dit({ op: 'aura', rangeChar: 'force-mentale', affects: 'allies', passive: [{ op: 'testMod', amount: 10 }] }))
      .toBe('projette une aura de rayon égal à son Bonus de Force Mentale en mètres sur les alliés : gagne +10 aux Tests');
    expect(dit({ op: 'aura', rangeM: 4, affects: 'maitre', passive: [{ op: 'testMod', amount: 10 }] }))
      .toBe('projette une aura à 4 mètres à la ronde sur son maître : gagne +10 aux Tests');
    expect(dit({ op: 'aura', rangeM: 8, affects: 'tous', porteurCompris: true, sourceUnique: true, passive: [{ op: 'testMod', amount: 10 }] }))
      .toBe('projette une aura à 8 mètres à la ronde sur les autres et lui-même, une seule fois quel que soit le nombre de sources : gagne +10 aux Tests');
    expect(dit({ op: 'aura', rangeM: 1, passive: [{ op: 'testMod', amount: 10 }] }))
      .toBe('projette une aura à 1 mètre à la ronde sur les autres : gagne +10 aux Tests');
    expect(dit({ op: 'aura', rangeM: 2, affects: 'allies', horsDesEtats: true, passive: [{ op: 'testMod', amount: 10 }] }))
      .toBe('projette une aura à 2 mètres à la ronde sur les alliés : gagne +10 aux Tests ; aucun effet tant que son porteur subit un État');
    expect(dit({ op: 'aura', rangeM: 8, groupes: ['mort-vivant'], passive: [{ op: 'testMod', amount: 10 }] }))
      .toBe('projette une aura à 8 mètres à la ronde sur les autres (Groupes : Mort-vivant) : gagne +10 aux Tests');
    expect(dit({ op: 'aura', rayonRunique: 2, affects: 'allies', groupes: ['nain'], porteurCompris: true, passive: [{ op: 'testMod', amount: 10 }] }))
      .toBe('projette une aura de rayon égal à 2 fois celui de sa rune sur les alliés (Groupes : Nain) et lui-même : gagne +10 aux Tests');
    expect(dit({ op: 'aura', rangeChar: 'force-mentale', siEngage: true, passive: [{ op: 'confereDesQualites', qualities: [{ id: 'perforante' }], genre: 'melee' }] }))
      .toBe('projette, quand il est Engagé, une aura de rayon égal à son Bonus de Force Mentale en mètres sur les autres : donne Perforante à l’arme de corps à corps');
    expect(dit({ op: 'confereDesQualites', qualities: [{ id: 'percutante' }], envers: { id: 'peau-verte' } })).toBe('donne Percutante à l’arme contre une cible du Groupe Peau-Verte');
    expect(dit({ op: 'multiplieLesBlessures', facteur: 2, plus: 4 })).toBe('inflige 2 fois les Blessures, plus 4');
    expect(dit({ op: 'avantageCompte', amount: 2, envers: { id: 'demon' } })).toBe('compte 2 Avantage de plus face à une créature Instable, contre une cible du Groupe Démon');
    expect(dit({ op: 'avantageCompte', amount: 2, attaque: 'melee' })).toBe('compte 2 Avantage de plus à ses Tests de Corps à corps');
    expect(dit({ op: 'avantageCompte', amount: 1, attaque: 'all', auProchainTour: true })).toBe('compte 1 Avantage de plus à ses Tests de Corps à corps et de Projectiles, jusqu’à la fin de son prochain Tour');
    expect(dit({ op: 'competenceDeBase', skill: { id: 'langue' }, contreLePorteur: true })).toBe('laisse l’auteur user de Langue comme d’une Compétence de base face à lui');
    expect(dit({ op: 'objetPerdu', tirage: 'auChoix', aLaTire: true })).toBe('se fait voler un objet de ses poches, au choix du lanceur, qui le reçoit');
    expect(dit({ op: 'teleport', metres: 6, depuisLeLanceur: true })).toBe("se téléporte jusqu'à 6 m du lanceur");
    expect(dit({ op: 'mitigateIncoming', mode: 'degats', amount: 4, coupNulSansBlessure: true })).toBe('réduit de 4 les Dégâts subis de toute attaque ; un coup à 0 Dégât ne blesse pas');
    expect(dit({ op: 'mitigateIncoming', mode: 'degats', amount: 2, coupNulSansBlessure: true, contre: { provenance: 'distanceOuSort' } })).toBe('réduit de 2 les Dégâts subis (des attaques à distance et des Sorts) ; un coup à 0 Dégât ne blesse pas');
    expect(dit({ op: 'mitigateIncoming', mode: 'degats', amount: 4, contre: { types: ['feu'] } })).toBe('réduit de 4 les Dégâts subis (Feu)');
    expect(dit({ op: 'mitigateIncoming', mode: 'sauvegarde', trait: { id: 'protection', value: 9 }, contre: { types: ['feu'], magique: true } })).toBe('gagne Protection (9+) (Feu ; magiques)');
    expect(dit({ op: 'mitigateIncoming', mode: 'degats', amount: { bonusOf: 'force-mentale' }, contre: { magique: false, provenance: 'coup' }, test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, renvoi: { radiusM: 2 } })).toBe('réduit du Bonus de Force Mentale les Dégâts subis (non magiques ; d’un coup ou d’un tir), au prix d’un Test (Calme Intermédiaire (+0)) ; un coup réduit à 0 Dégât est renvoyé');
    expect(dit({ op: 'mitigateIncoming', mode: 'plafond', blessures: 10 })).toBe('ne perd jamais plus de 10 Blessures à la fois');
    expect(dit({ op: 'premierEvite', quoi: 'etat', etat: { id: 'en-flammes' }, periode: 'toujours' })).toBe('ne gagne jamais : En flammes');
    expect(dit({ op: 'weatherWard', volet: 'chaleur' })).toBe('est immunisé à la chaleur');
    expect(dit({ op: 'weaponRollMod', phase: 'testRate', reussiteANul: true })).toBe('un Test de Corps à corps raté avec l’arme compte comme réussi à 0 DR');
    expect(dit({ op: 'weaponRollMod', phase: 'paradeAdverse', flatMod: -30 })).toBe('−30 aux parades contre l’arme');
    expect(dit({ op: 'weaponDamageMod', plusPA: 'melee', chargeGated: true })).toBe('en Charge, ajoute à ses Dégâts (Corps à corps) les PA de sa Localisation la mieux protégée');
    expect(dit({ op: 'aura', affects: 'servants', groupes: ['nain'], passive: [{ op: 'testMod', amount: 10 }] })).toBe('donne à qui sert la pièce (Groupes : Nain) : gagne +10 aux Tests');
    expect(dit({ op: 'aura', rayonRunique: 1, affects: 'ennemis', groupes: ['$arg'], passive: [{ op: 'sentinelle', tailleMin: 'minuscule' }] }))
      .toBe('projette une aura de rayon égal à celui de sa rune sur les ennemis (Groupes : le type gravé) : est signalé dès la Taille Minuscule, sans surprise possible');
    expect(dit({ op: 'effetDurable', effet: 'accuse-de-sorcellerie' })).toBe('est sous l’effet durable « Accusé de sorcellerie »');
    expect(dit({ op: 'freeReroll', skills: ['calme', 'athletisme'], pourLaProchaineAventure: 'pendant' })).toBe('peut relancer un Test (Calme, Athlétisme) pour la prochaine aventure');
    expect(dit({ op: 'freeReroll', surEchecSeulement: true })).toBe('peut relancer son prochain Test raté');
    expect(dit({ op: 'skillDRBonus', crewTestType: { id: 'affaler' }, bonus: 1 })).toBe('gagne +1 DR au Test d’équipage « Affaler les voiles »');
    expect(dit({ op: 'castPenalty', skill: { id: 'athletisme' }, mod: -10 })).toBe('subit −10 aux Tests d’Athlétisme');
    expect(dit({ op: 'castPenalty', mod: -10 })).toBe('subit −10 aux Tests de magie');
    expect(dit({ op: 'castPenalty', skill: { id: 'athletisme' }, blocked: true })).toBe('ne peut plus effectuer de Tests d’Athlétisme');
    expect(dit({ op: 'castWard', radiusM: 4, mod: -20 })).toBe('protège un rayon de 4 m : les Sorts qui y ciblent quelque chose ou quelqu’un subissent −20 aux Tests de Langue (Magick)');
    expect(dit({ op: 'attackWardFM', difficulty: 'accessible' })).toBe(`ne peut être attaqué qu'après un Test de Force Mentale ${libelleDeDifficulte('accessible', '4e')} réussi`);
    expect(dit({ op: 'senseLoss', sense: 'vue' })).toBe('perd un œil');
    expect(dit({ op: 'senseLoss', sense: 'ouie' })).toBe('perd une oreille');
  });
});
