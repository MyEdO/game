/**
 * Les options de Surincantation propres à un Sort ou ouvertes par un Talent : leur schéma, leur offre, le reste commun en DR
 * et la base d'un pas d'axe quand une option change la valeur du Sort. LDB 47 l.15-17 ; VDM 10 l.203
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { entree as sortSchema } from '../data/schemas/defs/magie/spells';
import { schema as talentsSchema } from '../data/schemas/defs/personnages/talents';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { effectiveSpellRangeTiles, formeDeLaZdE, spellTargetCount } from './magic';
import { optionsDuLancement } from './optionsDuLancement';
import { drRestantsDeSurincantation, overcastAxesFor, valeurSurincantee } from './overcast';
import { spellSupportOf } from './spellspec';

const source = { book: 'livre-de-base', page: 1 };
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const SOIN = { op: 'heal', amount: 1 };
const ECHELLE = { ...SOIN, parDR: { every: 2, amount: 1, de: 'option' } };
const ZONE = { op: 'zone', shape: 'disc', radiusM: 2 };
const EPUISE = { op: 'condition', id: { id: 'extenue' }, value: 1 };
const AVEUGLE_AU_LANCEUR = { kind: 'compare', subject: { who: 'caster', etat: 'aveugle' }, op: '>=', value: 1 };
const option = (id: string, champs: object = { effects: ops('target', SOIN) }) => ({ id, label: `Option ${id}`, dr: 3, ...champs });

const LIVRE = {
  ...LIVRE_D_INCANTATION,
  'books.json': [{ ...AUX_ARMES_DE_TEST['books.json'][0], id: 'livre-de-base', abbr: 'LDB' }],
  'etats.json': ['aveugle', 'extenue'].map((id) => ({ id, type: 'etats', label: id, source, marqueCouleur: '#808080' })),
  'domains.json': ['feu', 'ombres'].map((id) => ({ id, type: 'domains', label: id, source })),
};
const livre = (plus: object = {}) => catalogueDeTest({ ...LIVRE, ...plus } as never);
const CAT = livre();
const VDM = livre({
  regles: { 'magie-vdm-incantation': true },
  'surincantation.json': { id: 'surincantation', type: 'surincantation', label: 'Paliers', source,
    entries: [{ id: 'p1', label: '1', seuil: 1, targets: 1, damage: 1, range: 3, zone: 3, duration: 3 }] },
});
const sort = (champs: object = {}) => ({
  id: 's', type: 'spells', label: 'S', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: { kind: 'distance', value: 10, unite: 'm' },
  target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, desc: 'Prose de test.', source, effects: ops('target', SOIN), ...champs,
});
const donnee = (champs: object = {}) => sort(champs) as unknown as SpellData;

describe('schéma des options d’un Sort', () => {
  const lire = (surincantation: unknown, champs: object = {}) =>
    parserSousCatalogue(sortSchema, sort({ surincantation, ...champs }), CAT).error?.issues.map((i) => i.message) ?? [];
  const refuse = (surincantation: unknown, message: string, champs: object = {}) =>
    expect(lire(surincantation, champs)).toEqual([expect.stringContaining(message)]);

  it('admet un groupe à prix, un groupe à condition et un groupe qui gouverne l’échelle', () => {
    expect(lire([
      { price: [EPUISE], options: [option('a'), option('b', { valeursDuSort: { range: { kind: 'touch' }, damage: 4 } })] },
      { when: AVEUGLE_AU_LANCEUR, echelle: true },
      { options: [option('c', { remplace: true, effects: ops('caster', SOIN) })] },
    ], { effects: ops('target', ECHELLE), missile: true, damage: 0 })).toEqual([]);
  });

  it('admet une option gratuite, sous la relation de la cible au lanceur', () => {
    expect(lire([{ when: { kind: 'relation', who: 'target', is: 'allie' }, options: [{ ...option('a'), dr: 0 }] }])).toEqual([]);
  });

  it('refuse un groupe vide, une option sans objet, un coût négatif ou fractionnaire, une gratuite sous « chaque »', () => {
    refuse([{}], 'au moins une option');
    refuse([{ price: [EPUISE], options: [] }], 'au moins une option');
    refuse([{ options: [option('a', {})] }], 'une option change le sort');
    refuse([{ options: [option('a', { valeursDuSort: {} })] }], 'retirer « valeursDuSort »');
    for (const dr of [-1, 1.5]) expect(lire([{ options: [{ ...option('a'), dr }] }])).toHaveLength(1);
    refuse([{ when: { kind: 'relation', who: 'target', is: 'allie' }, options: [{ ...option('a', { effects: ops('target', SOIN) }), dr: 0, chaque: true }] }], 'gratuite');
  });

  it('admet l’option gratuite d’un groupe à marge, l’épargne et les effets d’attribut joués à la touche ou au lancer (TOS 28 l.5-15)', () => {
    const attribut = (trigger: string) => ({ attribut: [{ trigger, on: 'soi', flow: ops('target', SOIN) }] });
    const gratuite = (champs: object) => [{ marge: 3, siDegats: true, options: [{ ...option('a', champs), dr: 0 }] }];
    expect(lire(gratuite({ epargne: 'tout' }))).toEqual([]);
    for (const trigger of ['onHit', 'onCastResolved']) expect(lire(gratuite(attribut(trigger)))).toEqual([]);
    refuse(gratuite(attribut('onTurnStart')), 'joue à la touche');
    refuse([{ options: [{ ...option('a'), dr: 0 }] }], 'une option à 0 DR');
  });

  it('refuse une condition qui se lit ailleurs que sur le lanceur, à toute profondeur', () => {
    const groupe = (condition: object) => [{ when: condition, options: [option('a')] }];
    const surLaCible = { ...AVEUGLE_AU_LANCEUR, subject: { who: 'target', etat: 'aveugle' } };
    refuse(groupe(surLaCible), 'se juge sur le lanceur');
    refuse(groupe({ kind: 'all', of: [AVEUGLE_AU_LANCEUR, { kind: 'not', of: surLaCible }] }), 'se juge sur le lanceur');
    refuse(groupe({ ...AVEUGLE_AU_LANCEUR, value: { who: 'target', field: 'advantage' } }), 'se juge sur le lanceur');
    refuse(groupe({ kind: 'engaged' }), 'se juge sur le lanceur');
    refuse(groupe({ kind: 'relation', who: 'caster', is: 'ennemis' }), 'se juge sur le lanceur');
  });

  it('refuse deux échelles, une échelle sans clause, une clause « de: option » et un cap au choix dans une option', () => {
    refuse([{ echelle: true }, { echelle: true, price: [EPUISE] }], 'qu’une échelle', { effects: ops('target', ECHELLE) });
    refuse([{ echelle: true }], 'écrire sa clause');
    refuse([{ options: [option('a', { effects: ops('target', ECHELLE) })] }], 'prix fixe');
    refuse([{ options: [option('a', { effects: ops('target', { op: 'push', metres: 2, direction: 'auChoix' }) })] }], 'aucun cap');
  });

  it('une option « chaque » porte un maximum et des quantités ajoutées ; « max » seul, « ajoute » vide et la prise répétée sans gain se refusent', () => {
    const effets = { effects: ops('target', SOIN) };
    expect(lire([{ options: [option('a', { chaque: true, max: { bonusOf: 'force-mentale' }, ...effets }), option('b', { chaque: true, ajoute: { targets: 1, duration: { bonusOf: 'sociabilite' } } }), option('c', { ajoute: { targets: 2 } })] }])).toEqual([]);
    refuse([{ options: [option('a', { max: 2, ...effets })] }], '« max »');
    refuse([{ options: [option('a', { ajoute: {} })] }], 'retirer « ajoute »');
    refuse([{ options: [option('a', { chaque: true, valeursDuSort: { range: { kind: 'touch' } } })] }], 'rien à la deuxième prise');
    expect(lire([{ options: [option('a', { chaque: true, ajoute: { targets: { dice: { n: 1, sides: 10 } } } })] }])).not.toEqual([]);
  });

  it('« ajoute » s’adresse à une zone chiffrée, à un nombre de cibles ou à une Durée chiffrée, après « valeursDuSort »', () => {
    const plus = (ajoute: object, valeurs?: object) => [{ options: [option('a', { ajoute, ...(valeurs ? { valeursDuSort: valeurs } : {}) })] }];
    const zone = { target: { kind: 'area', span: 'radius', metres: 4 } };
    refuse(plus({ zone: 1 }), 'zone chiffrée');
    expect(lire(plus({ zone: 1 }), zone)).toEqual([]);
    refuse(plus({ targets: 1 }), 'nombre de cibles', zone);
    refuse(plus({ duration: 1 }), 'Durée chiffrée', { duration: { kind: 'instant' } });
    expect(lire(plus({ duration: 1 }, { duration: { kind: 'rounds', value: 1 } }), { duration: { kind: 'instant' } })).toEqual([]);
  });

  it('refuse un id répété, dans un groupe ou d’un groupe à l’autre', () => {
    expect(lire([{ options: [option('a'), option('a')] }])).not.toEqual([]);
    refuse([{ options: [option('a')] }, { options: [option('a')] }], 'déjà dans un autre groupe');
  });

  it('refuse la zone d’une option qui s’ajoute à celle du sort, ou prise plusieurs fois', () => {
    const pose = (remplace?: true) => option('a', { effects: ops('caster', ZONE), ...(remplace ? { remplace } : {}) });
    expect(lire([{ options: [pose()] }])).toEqual([]);
    refuse([{ options: [pose()] }], 'au plus une zone', { effects: ops('caster', ZONE) });
    expect(lire([{ options: [pose(true)] }], { effects: ops('caster', ZONE) })).toEqual([]);
    expect(lire([{ options: [pose(true), { ...pose(true), id: 'b' }] }], { effects: ops('caster', ZONE) })).toEqual([]); // HEPG 46 l.133
    refuse([{ options: [pose(true), { ...pose(), id: 'b' }] }], 'au plus une zone', { effects: ops('caster', ZONE) });
    expect(lire([{ options: [pose(), { ...pose(), id: 'b' }] }])).toEqual([]); // HEPG 42 l.51-53
    refuse([{ options: [{ ...pose(true), chaque: true }] }], 'au plus une zone');
  });

  it('juge les effets d’une option à la durée qu’elle pose, et son rebond au Projectile', () => {
    const fin = ops('target', { op: 'atExpiry', flow: ops('target', SOIN) });
    const instant = { duration: { kind: 'instant' } };
    expect(lire([{ options: [option('a', { effects: fin })] }])).toEqual([]);
    refuse([{ options: [option('a', { effects: fin })] }], 'atExpiry', instant);
    refuse([{ options: [option('a', { valeursDuSort: instant })] }], 'atExpiry', { effects: fin });
    expect(lire([{ options: [option('a', { valeursDuSort: instant, remplace: true })] }], { effects: fin })).toEqual([]);
  });

  describe('une option garde au lancement ce qu’il a déjà tranché', () => {
    const change = (valeurs: object) => [{ options: [option('a', { valeursDuSort: valeurs })] }];
    const zone = (metres: number, plus: object = {}) => ({ kind: 'area', span: 'radius', metres, ...plus });
    const VOUS = { kind: 'self' };

    it('l’ancrage de la Cible : sans zone, au lanceur, à un point', () => {
      const ANCRAGE = 'garde l’ancrage';
      refuse(change({ target: zone(8) }), ANCRAGE);
      refuse(change({ target: { kind: 'count', n: 2 } }), ANCRAGE, { target: zone(4) });
      refuse(change({ target: zone(8, { anchor: 'target' }) }), ANCRAGE, { target: zone(4) });
      expect(lire(change({ range: VOUS }), { target: zone(4) })).toEqual([]); // HEPG 42 l.199
      expect(lire(change({ range: { kind: 'touch' } }), { range: VOUS, target: zone(4) })).toEqual([]);
      for (const champs of [{ target: zone(4) }, { range: VOUS, target: zone(4) }]) expect(lire(change({ target: zone(8) }), champs)).toEqual([]);
    });

    it('les Dégâts, à un Projectile magique hors Souffle', () => {
      const PROJECTILE = 'ceux d’un Projectile magique';
      refuse(change({ damage: 4 }), PROJECTILE);
      refuse(change({ damage: 4 }), PROJECTILE, { missile: true, breathAttack: { indice: 0 } });
      expect(lire(change({ damage: 4 }), { missile: true, damage: 0 })).toEqual([]);
    });

    it('le camp visé, choisi au lancement', () => {
      refuse(change({ target: zone(8, { choixDeCibles: 'camp' }) }), 'retirer « choixDeCibles »', { target: zone(4, { choixDeCibles: 'camp' }) });
      expect(lire(change({ target: zone(8) }), { target: zone(4, { choixDeCibles: 'camp' }) })).toEqual([]);
    });

    it('le « + » de la Durée, dans les deux sens, variantes comprises', () => {
      const duree = (value: number, plus: object = {}) => ({ duration: { kind: 'rounds', value, ...plus } });
      const PLUS = { plus: true };
      refuse(change(duree(9, PLUS)), 'garde le « + »', duree(3));
      refuse(change(duree(9)), 'garde le « + »', duree(3, PLUS));
      expect(lire(change(duree(9, PLUS)), duree(3, PLUS))).toEqual([]);
      expect(lire(change(duree(9)), duree(3))).toEqual([]);
      refuse(change(duree(9)), 'garde le « + »', { ...duree(3), variants: [{ when: { rule: 'magie-vdm-incantation' }, ...duree(4, PLUS), source }] });
    });
  });
});

describe('schéma des options d’un Talent', () => {
  const lire = (surincantation: unknown) => parserSousCatalogue(talentsSchema, [{
    id: 't', type: 'talents', label: 'T', max: null, test: null, source, surincantation,
  }], CAT).error?.issues.map((i) => i.message) ?? [];
  const pose = option('a', { effects: ops('caster', ZONE) });
  it('nomme un Domaine et ses groupes, sans échelle ; une zone y remplace les effets du sort', () => {
    expect(lire({ domain: { id: 'feu' }, groupes: [{ options: [option('a')] }] })).toEqual([]);
    expect(lire({ domain: { id: 'feu' }, groupes: [{ echelle: true }] })).toEqual([expect.stringContaining('jamais à qui ignore le sort lancé')]);
    expect(lire({ domain: { id: 'feu' }, groupes: [{ options: [pose] }] })).toEqual([expect.stringContaining('au plus une zone')]);
    expect(lire({ domain: { id: 'feu' }, groupes: [{ options: [{ ...pose, remplace: true }] }] })).toEqual([]);
  });

  it('l’option d’un Talent joue des effets, sans valeur du Sort', () => {
    const offre = (champs: object) => ({ domain: { id: 'feu' }, groupes: [{ options: [option('a', champs)] }] });
    expect(lire(offre({ effects: ops('target', SOIN), valeursDuSort: { range: { kind: 'touch' } } }))).toEqual([expect.stringContaining('sort')]);
    expect(lire(offre({ ajoute: { targets: 1 } }))).toEqual([expect.stringContaining('« ajoute »')]);
    expect(lire(offre({}))).toHaveLength(1);
  });
});

describe('optionsDuLancement', () => {
  const PACTE = { id: 'pacte', type: 'talents', label: 'Pacte', max: null, test: null, source,
    surincantation: { domain: { id: 'feu' }, groupes: [{ options: [option('a')] }] } };
  const avecPacte = livre({ 'talents.json': [PACTE] });
  const DEUX_GROUPES = donnee({ domain: { id: 'feu' }, surincantation: [
    { price: [EPUISE], options: [option('a'), option('b')] },
    { when: AVEUGLE_AU_LANCEUR, echelle: true, options: [option('c')] },
  ] });
  const lanceur = (champs: object = {}) => combattantDeTest({ id: 'l', ...champs });

  it('rend chaque groupe du Sort : ses options sous leur clé stable, son prix, son échelle', () => {
    expect(optionsDuLancement(lanceur(), DEUX_GROUPES, CAT)).toEqual([
      { source: { kind: 'sort', id: 's' }, ouvert: true, price: [EPUISE], options: [{ ...option('a'), cle: 'spells:s:a' }, { ...option('b'), cle: 'spells:s:b' }] },
      { source: { kind: 'sort', id: 's' }, ouvert: false, when: AVEUGLE_AU_LANCEUR, echelle: true, options: [{ ...option('c'), cle: 'spells:s:c' }] },
    ]);
  });

  it('juge la condition sur le lanceur', () => {
    const ouverts = (c: ReturnType<typeof lanceur>) => optionsDuLancement(c, DEUX_GROUPES, CAT).map((g) => g.ouvert);
    expect(ouverts(lanceur())).toEqual([true, false]);
    expect(ouverts(lanceur({ conditions: [{ id: 'aveugle', value: 1 }] }))).toEqual([true, true]);
  });

  it('joint les options d’un Talent porté aux sorts de son Domaine, une fois, et pas ailleurs', () => {
    const cles = (c: ReturnType<typeof lanceur>, domaine: string) =>
      optionsDuLancement(c, donnee({ domain: { id: domaine } }), avecPacte).flatMap((g) => g.options.map((o) => o.cle));
    const porteur = lanceur({ talents: [{ talentId: 'pacte', spec: 'x', times: 1 }, { talentId: 'pacte', spec: 'y', times: 1 }] });
    expect(cles(porteur, 'feu')).toEqual(['talents:pacte:a']);
    expect(cles(porteur, 'ombres')).toEqual([]);
    expect(cles(lanceur(), 'feu')).toEqual([]);
  });

  it('un Sort sans option n’offre rien', () => {
    expect(optionsDuLancement(lanceur(), donnee(), CAT)).toEqual([]);
  });
});

describe('drRestantsDeSurincantation — un seul surplus', () => {
  const alloues = { range: 1, zone: 0, duration: 1, targets: 0, damage: 0, option: 3 };
  it.each([['pas à deux DR', 2, 13 - 4 - 3 - 5], ['pas à un DR', 1, 13 - 2 - 3 - 5]] as const)('%s : axes, échelle et options se retranchent du même surplus', (_nom, coutDuPas, reste) => {
    expect(drRestantsDeSurincantation(coutDuPas, 13, alloues, [{ dr: 3 }, { dr: 2 }])).toBe(reste);
    expect(drRestantsDeSurincantation(coutDuPas, 13, alloues)).toBe(reste + 5);
    expect(drRestantsDeSurincantation(coutDuPas, 13, {})).toBe(13);
  });
});

describe('base d’un pas d’axe sous une option', () => {
  const lanceur = combattantDeTest({ id: 'l' });
  const metres = (value: number) => ({ kind: 'distance', value, unite: 'm' }) as const;
  const initiales = { range: metres(10), target: { kind: 'area', span: 'radius', metres: 4 }, duration: { kind: 'rounds', value: 3 } } as const;

  it('Portée : LDB ajoute la valeur imprimée par pas, VDM multiplie celle de l’option', () => {
    const cases = (cat: typeof CAT, pas: number, avant?: typeof initiales) => effectiveSpellRangeTiles({ range: metres(50), initiales: avant }, lanceur, pas, 1, cat);
    expect([cases(CAT, 0, initiales), cases(CAT, 2, initiales), cases(CAT, 2)]).toEqual([50, 70, 150]);
    expect(cases(VDM, 1, initiales)).toBe(150);
    expect(effectiveSpellRangeTiles({ range: metres(50), famille: 'beni', initiales }, lanceur, 1, 1, CAT)).toBe(56);
  });

  it('Zone et Cible : même porte', () => {
    const rayon = (cat: typeof CAT, s: object) => formeDeLaZdE({ target: { kind: 'area', span: 'radius', metres: 10 }, ...s }, lanceur, { zone: 1, range: 0 }, 1, cat);
    expect(rayon(CAT, { initiales })).toEqual(rayon(CAT, { target: { kind: 'area', span: 'radius', metres: 7 } }));
    expect(rayon(VDM, { initiales })).toEqual(rayon(VDM, {}));
    const cible = (n: number) => ({ kind: 'count', n }) as const;
    expect(spellTargetCount({ target: cible(5), initiales: { ...initiales, target: cible(2) } }, lanceur, CAT)).toBe(2);
    expect(spellTargetCount({ target: cible(5) }, lanceur, CAT)).toBe(5);
    expect([valeurSurincantee('arcane', 7, 3, CAT, 2), valeurSurincantee('arcane', 7, 3, CAT)]).toEqual([11, 21]);
  });

  it('un axe que la valeur imprimée ferme reste fermé sous LDB, s’ouvre sous le Tableau VDM ; celui que l’option ferme l’est partout', () => {
    const contact = { famille: 'arcane', range: metres(50), target: null, duration: null, initiales: { range: { kind: 'touch' }, target: null, duration: null } } as const;
    expect(overcastAxesFor(contact, false, CAT)).toEqual([]);
    expect(overcastAxesFor(contact, false, VDM)).toEqual(['range']);
    const surSoi = { ...contact, range: { kind: 'self' }, initiales: { ...contact.initiales, range: metres(50) } } as const;
    for (const cat of [CAT, VDM]) expect(overcastAxesFor(surSoi, false, cat)).toEqual([]);
  });
});

describe('la variante 5e d’un Sort retire les options de Surincantation que son livre n’écrit pas', () => {
  const quatrieme = catalogueDuProcessus();
  const cinquieme = catalogueDeTest({ ...livreDe(quatrieme), coeur: '5e' });
  const ouvertes = (id: string, cat: typeof quatrieme) => optionsDuLancement(combattantDeTest({}), entreeDe('spells', id, cat)!, cat).flatMap((g) => g.options.map((o) => o.cle));
  // CRB 067 l.77, l.340, l.394 ; CRB 073 l.53
  it.each(['aneantir-les-morts-vivants', 'feu-de-l-ame', 'enchevetrement-2', 'relever-les-morts'])('« %s »', (id) => {
    expect(ouvertes(id, quatrieme)).not.toEqual([]);
    expect(ouvertes(id, cinquieme)).toEqual([]);
  });
});

describe('prise en charge d’un Sort', () => {
  it('compte les ops de ses options', () => {
    const nu = { effects: ops('target', { op: 'narrative', texte: 'Prose.' }) };
    expect(spellSupportOf(donnee(nu))).toBe('narratif');
    expect(spellSupportOf(donnee({ ...nu, surincantation: [{ options: [option('a')] }] }))).toBe('partiel');
  });
});

describe('la Cible imprimée se vise : son genre et son nombre (LDB 41 l.11 ; LDB 47 l.28)', () => {
  const lanceur = combattantDeTest({ characteristics: { intelligence: 43, sociabilite: 52 } });
  it.each<[string, string, number]>([
    ['la-lance-d-ambre', 'count', 1], ['arme-enchantee', 'count', 1], ['caresse-de-laniph', 'count', 1],
    ['appel-a-la-fureur', 'count', 4], ['bouclier-de-myrmidia', 'count', 4], ['inspirant', 'count', 4], ['vaincre-les-impies', 'count', 5],
    ['n-ecoutez-point-la-sorciere', 'self', 1],
  ])('%s', (id, genre, nombre) => {
    const cat = catalogueDuProcessus();
    const sort = entreeDe('spells', id, cat)!;
    expect([sort.target?.kind, spellTargetCount(sort, lanceur, cat)]).toEqual([genre, nombre]);
  });
});
