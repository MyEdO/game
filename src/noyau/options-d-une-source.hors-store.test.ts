/**
 * Les choix qu'un Sort laisse à son lanceur, lus au catalogue et sur la cible (`deployerLesOptions`) : ce que chaque Sort
 * offre, et ce que joue l'option prise. #6196
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { flowSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { effectiveChar } from '../engine/characteristics';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { ciblePsy } from '../engine/psych/ciblage';
import { sansPeurVs, sourceCombattant } from '../engine/psychology';
import { ficheDuPorteur } from './ficheDuPorteur';
import { ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { runCombatFlow } from './combat/triggeredTest';
import { castSpell } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { estCibleDeScene } from './effets/cibles';
import { messageCibleHorsScene } from './effets/equipage';
import { spellFlowSection } from './codex/describe';
import type { BattleState } from './etatDeBataille';
import { meilleureOption } from './monde/valeurDUneManoeuvre';
import { optionsAdmises } from './combat/flowEval';
import { faitsDuLieu } from './faitsDuLieu';
import { formesEnAttente, optionsDuSortEnAttente } from './reglagesDIncantation';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDuProcessus();
const sort = (id: string) => entreeDe('spells', id, CAT)!;

/** Un lanceur et sa cible en combat ; `lancer` ouvre l'incantation, `jouer` joue les effets du Sort sous l'option retenue. */
function auCombat(cibleEn: Partial<Combatant> = {}) {
  const lanceur = combattantDeTest({ id: 'l', label: 'L', camp: 'groupe', pos: { x: 1, y: 1, z: 0 }, characteristics: { 'force-mentale': 60, intelligence: 40 }, spells: CAT['spells.json'].map((s) => s.id) });
  const cible = combattantDeTest({ id: 'c', label: 'C', camp: 'groupe', pos: { x: 2, y: 1, z: 0 }, ...cibleEn });
  const order = ['l', 'c'];
  const battle: BattleState = {
    combatants: [lanceur, cible], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('source'), metresPerTile: 2 }, battle, party: [lanceur, cible].filter((c) => c.camp === 'groupe'), net: { ...banc.getState().net, gmSeat: 0 } });
  const qui = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  const etape = () => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]; };
  const jouer = (id: string, sur: string, option?: string, drDOption = 0, formeChoisie?: string) => {
    const spell = effectiveSpellOf({ spellId: id, ...(option ? { effetAuChoix: option } : {}) }, qui('l'), CAT)!;
    runCombatFlow({ get: banc.getState, set: banc.setState, target: qui(sur), caster: qui('l'), label: spell.label, opsCtx: { defaultDurationRounds: 4, drDOption, drDIncantation: drDOption, ...(formeChoisie ? { formeChoisie } : {}), source: { kind: 'sort', id }, sourceSpellId: id } }, spell.effects as Flow);
  };
  const lancer = (id: string, sur = 'l') => {
    banc.setState({ pendingCascade: null });
    castSpell(banc.getState, banc.setState, qui('l'), qui(sur), id, null);
    return optionsDuSortEnAttente(banc.getState());
  };
  const choisir = (cle: string) => { expect(etape()?.options?.map((o) => o.key)).toContain(cle); avanceEtapeCascade(banc.getState, undefined, () => cle); };
  return { banc, qui, etape, jouer, lancer, choisir };
}

const narratives = (id: string, option?: string) => JSON.stringify(effectiveSpellOf({ spellId: id, ...(option ? { effetAuChoix: option } : {}) }, undefined, CAT)?.effects);
const EPEE: ItemInstance = { uid: 'epee', label: 'Épée', kind: 'melee', matiere: 'metal', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [], enc: 1, equipped: true };
/** Une épée en main, et ses qualités. */
const armer = (...qualities: ItemInstance['qualities']): Partial<Combatant> => {
  const objet = { ...EPEE, qualities };
  return { items: [objet], loadouts: [{ id: 'set', main: objet.uid }], activeLoadoutId: 'set', weapons: [weaponFromItem(objet)] };
};

describe('Le choix se fait au lancer, une fois', () => {
  it('Forme bestiale : une forme par Bête du Reikland, et le lanceur prend celle qu’il retient', () => {
    const { banc, lancer, jouer, qui } = auCombat();
    lancer('forme-bestiale');
    expect(formesEnAttente(banc.getState()).map((f) => f.id).sort()).toEqual(['araignee-geante', 'cheval', 'chien', 'loup', 'ours', 'pigeon', 'rat-geant', 'sanglier', 'serpent']);
    jouer('forme-bestiale', 'l', undefined, 0, 'loup');
    expect(effectiveChar(qui('l'), 'force', CAT)).toBe(entreeDe('creatures', 'loup', CAT)!.char.force);
  });

  it('Forme bestiale : le réglage de la fenêtre retient la forme et refuse celle qu’il n’offre pas', () => {
    const { banc, lancer } = auCombat();
    lancer('forme-bestiale');
    banc.getState().jetRegler('cascade', 'formeConjuree', 'cheval', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())?.formeChoisie).toBe('cheval');
    banc.getState().jetRegler('cascade', 'formeConjuree', 'griffon', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())?.formeChoisie).toBe('cheval');
  });

  it('Transformation de Kadon : l’une des bêtes citées pour le lanceur', () => {
    const { banc, lancer, jouer, qui } = auCombat();
    lancer('transformation-de-kadon');
    expect(formesEnAttente(banc.getState())).toHaveLength(5);
    jouer('transformation-de-kadon', 'l', undefined, 0, 'griffon');
    expect(effectiveChar(qui('l'), 'force', CAT)).toBe(entreeDe('creatures', 'griffon', CAT)!.char.force);
  });

  it('Méthode essai-erreur : les Compétences de base et celles de la cible ; à +2 DR, la relance de la retenue', () => {
    const avancee = collectionDuCatalogue('skills', CAT).filter((s) => s.acces === 'avancee');
    const { lancer, jouer, qui } = auCombat({ skills: [{ id: avancee[0].id, characteristic: avancee[0].characteristic, advances: 5 }] } as Partial<Combatant>);
    const ids = lancer('methode-essai-erreur', 'c').map((o) => o.id);
    expect(ids).toContain('competence/calme');
    expect(ids).toContain(`competence/${avancee[0].id}`);
    expect(ids).not.toContain(`competence/${avancee[1].id}`);
    jouer('methode-essai-erreur', 'c', 'competence/calme', 2);
    expect(qui('c').activeEffects).toEqual([
      expect.objectContaining({ passive: [{ op: 'testMod', amount: 2, unite: 'dr', skills: [{ id: 'calme' }], usage: 'prochain' }] }), expect.objectContaining({ freeReroll: true, competencesDeRelance: ['calme'] }),
    ]);
  });

  it('Traversée rapide : le terrain de Bon marcheur', () => {
    const { lancer, jouer, qui } = auCombat();
    const terrains = poolDeSpecs(entreeDe('talents', 'bon-marcheur', CAT)!, CAT);
    expect(lancer('traversee-rapide').map((o) => o.id)).toEqual(terrains.map((id) => `terrain/${id}`));
    jouer('traversee-rapide', 'l', 'terrain/marecages');
    expect(qui('l').activeEffects?.flatMap((e) => e.grantedTalent ?? [])).toEqual([{ talentId: 'grimpeur', enPlus: 1 }, { talentId: 'bon-marcheur', spec: 'marecages', enPlus: 1 }]);
  });

  it('Dévotion de la Vierge Guerrière : l’ennemi de Sans peur', () => {
    const { lancer, jouer, qui } = auCombat();
    const spec = poolDeSpecs(entreeDe('talents', 'sans-peur', CAT)!, CAT)[0];
    lancer('devotion-de-la-vierge-guerriere');
    jouer('devotion-de-la-vierge-guerriere', 'c', `ennemi/${spec}`);
    expect(qui('c').activeEffects?.flatMap((e) => e.grantedTalent ?? [])).toEqual([{ talentId: 'sans-peur', spec, enPlus: 1 }]);
  });

  it('Dévotion de la Vierge Guerrière : un individu rencontré, nommé sur la fiche', () => {
    const { banc, jouer, qui } = auCombat();
    banc.setState((s) => ({ scene: { ...s.scene!, entities: [{ id: 'chef', kind: 'personnage', label: 'Gorthag', pos: { x: 5, y: 5 }, creature: { id: 'orc' } }] } as never, personnesVues: { [s.scene!.id]: { chef: 'Gorthag' } } as never }));
    const choix = sort('devotion-de-la-vierge-guerriere').effects as Extract<NonNullable<ReturnType<typeof sort>['effects']>, { kind: 'choix' }>;
    expect(optionsAdmises(choix.options, qui('l'), qui('c'), CAT, faitsDuLieu(banc.getState)).find((o) => o.id === 'individu/chef')?.label).toContain('Gorthag');
    jouer('devotion-de-la-vierge-guerriere', 'c', 'individu/chef');
    const spec = ciblePsy.individu('chef');
    expect(qui('c').activeEffects?.flatMap((e) => e.grantedTalent ?? [])).toEqual([{ talentId: 'sans-peur', spec, enPlus: 1 }]);
    expect(sansPeurVs(qui('c'), sourceCombattant(combattantDeTest({ id: 'chef' })), CAT)).toBe(true);
    expect(ficheDuPorteur(banc.getState(), 'c')?.talents.map((x) => x.libelle)).toEqual(['Sans peur (Gorthag)']);
  });

  /** MUTATION : `estQualiteMagique` ôtée de `qualitesSansMagie` (`schemas/catalogue/objets.ts`) : rouge. */
  it('Forge de Chamon : chaque Atout de Fabrication, jamais un enchantement ni une rune, et les seuls Défauts que l’arme tenue porte (LDB 60 l.9-32)', () => {
    const { lancer, jouer, qui } = auCombat(armer());
    const atouts = ['atout/leger', 'atout/pratique', 'atout/raffine', 'atout/solide'];
    expect(lancer('forge-de-chamon', 'c').map((o) => o.id)).toEqual(atouts);
    jouer('forge-de-chamon', 'c', 'atout/pratique');
    expect(qui('c').weapons?.[0].qualities?.map((q) => q.id)).toContain('pratique');
    const laide = auCombat(armer({ id: 'laid' }));
    expect(laide.lancer('forge-de-chamon', 'c').map((o) => o.id)).toEqual(['defaut/laid', ...atouts]);
    laide.jouer('forge-de-chamon', 'c', 'defaut/laid');
    expect(laide.qui('c').weapons?.[0].removedQualities).toContain('laid');
    expect(laide.lancer('forge-de-chamon', 'c').map((o) => o.id)).toEqual(atouts);
  });

  it.each([['metal', ['pratique'], ['defaut/laid']], [undefined, [], []]] as const)('Forge de Chamon : une arme de matière %s reçoit %j et rend %j (LDB 48 l.444)', (matiere, recus, rendus) => {
    const arme = armer({ id: 'laid' });
    arme.items![0].matiere = matiere;
    const { lancer, jouer, qui } = auCombat(arme);
    expect(lancer('forge-de-chamon', 'c').map((o) => o.id).filter((id) => id.startsWith('defaut/'))).toEqual(rendus);
    jouer('forge-de-chamon', 'c', 'atout/pratique');
    expect((qui('c').weapons?.[0].qualities ?? []).map((q) => q.id).filter((id) => id === 'pratique')).toEqual(recus);
  });

  it.each([
    ['l-appel-de-vanhel', ['action', 'mouvement'], 'actionSupplementaire'],
    ['plume-de-plomb', ['surcharger', 'alleger'], 'paliersDeCharge'],
    ['vaporisation-de-musc', ['asperger', 'territoire'], 'incomingTestMod'],
  ])('%s : %j', (id, options, op) => {
    const e = sort(id).effects;
    expect(e?.kind === 'choix' && e.options.map((o) => o.id)).toEqual(options);
    expect(narratives(id, options[0])).toContain(op);
  });
});

describe('Le choix se fait par cible', () => {
  // ISS 08 l.19
  const BESTIAL = { traits: [{ id: 'bestial' }] } as Partial<Combatant>;

  it('Destruction de Démon Mineur : la Caractéristique retenue, au lanceur', () => {
    const { jouer, choisir, qui } = auCombat({ traits: [{ id: 'demoniaque' }], characteristics: { 'force-mentale': 20 } } as Partial<Combatant>);
    const avant = effectiveChar(qui('l'), 'agilite', CAT);
    jouer('destruction-de-demon-mineur', 'c');
    choisir('agilite');
    expect(effectiveChar(qui('l'), 'agilite', CAT)).toBe(avant + 10);
  });

  it.each([['rapide', 'rapide'], ['peur', 'peur']])('Allié de Wyssan : le Trait %s', (cle, trait) => {
    const { jouer, choisir, etape, qui } = auCombat(BESTIAL);
    jouer('allie-de-wyssan', 'c');
    expect(etape()?.options).toHaveLength(11);
    choisir(cle);
    expect(qui('c').activeEffects?.flatMap((e) => e.grantedTrait?.id ?? [])).toEqual([trait]);
  });

  it('Allié de Wyssan : Morsure au Bonus de Force de la cible, +1', () => {
    const { jouer, choisir, qui } = auCombat(BESTIAL);
    jouer('allie-de-wyssan', 'c');
    choisir('morsure');
    expect(qui('c').activeEffects?.flatMap((e) => e.naturalWeapon?.damage ?? [])).toEqual([expect.objectContaining({ plusBF: true, flat: 1 })]);
  });

  it('Riche, pauvre, mendiant, voleur : cinq effets', () => {
    const { jouer, etape } = auCombat();
    jouer('riche-pauvre-mendiant-voleur', 'c');
    expect(etape()?.options?.map((o) => o.key)).toEqual(['bourse-vide', 'bourse-pleine', 'tenue-pauvre', 'tenue-riche', 'objet-cache']);
  });
});

describe('Le choix se fait à la fin du Sort', () => {
  const finir = (banc: ReturnType<typeof auCombat>['banc'], c: Combatant) => { jouerLesFinsDEffet(banc.getState, banc.setState, c, c.activeEffects ?? []); };

  it('Goinfre costaud : un repas mangé, sans argent, ou un État Exténué', () => {
    const vivres = { ...itemFromTrappingById('ration', idsDeTest)!, qty: 1 };
    const { banc, jouer, choisir, etape, qui } = auCombat({ items: [vivres] } as Partial<Combatant>);
    jouer('goinfre-costaud', 'c');
    finir(banc, qui('c'));
    expect(etape()?.options?.map((o) => [o.key, o.label])).toEqual([['vivres', 'Manger ses vivres (1 × Vivres, 1 jour)'], ['jeuner', 'Rester sur sa faim']]);
    choisir('vivres');
    expect(qui('c').conditions.map((e) => e.id)).toEqual([]);
    expect(qui('c').items ?? []).toEqual([]);
  });

  it('Goinfre costaud : sans repas, l’État Exténué se prend sans question', () => {
    const { banc, jouer, etape, qui } = auCombat();
    jouer('goinfre-costaud', 'c');
    finir(banc, qui('c'));
    expect(etape()).toBeUndefined();
    expect(qui('c').conditions.map((e) => e.id)).toEqual(['extenue']);
  });

  it('Réfraction prismatique de Habermas : l’une des huit couleurs, ou aucune', () => {
    const { banc, jouer, etape, qui } = auCombat();
    jouer('refraction-prismatique-de-habermas', 'l');
    finir(banc, qui('l'));
    expect(etape()?.options?.map((o) => o.key).sort()).toEqual(['aucune', ...['bete', 'cieux', 'feu', 'lumiere', 'metal', 'mort', 'ombres', 'vie'].map((d) => `couleur/${d}`)]);
  });
});

describe('La grammaire et l’IA', () => {
  const effet = (op: object): object => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } });
  const choix = (...options: object[]): object => ({ kind: 'choix', invite: 'Choisir', options });
  const refus = (schema: Parameters<typeof parserSousCatalogue>[0], v: object): string[] => parserSousCatalogue(schema, v, CAT).error?.issues.map((i) => i.message) ?? [];
  const ATOUTS = { de: 'atouts', subType: 'objet' };
  const ENCHANTE = effet({ op: 'augmentWeapon', addQualities: ['$arg'] });

  it('une seule option suffit si elle a une source ; un Défaut ne peut pas être la dernière', () => {
    expect(refus(flowSchema, choix({ id: 'a', label: 'A', parmi: ATOUTS, flow: ENCHANTE }))).toEqual([]);
    expect(refus(flowSchema, choix({ id: 'a', label: 'A' }))).toHaveLength(1);
    expect(refus(flowSchema, choix({ id: 'a', label: 'A' }, { id: 'b', label: 'B', parmi: { de: 'defauts', subType: 'arme' } }))).toHaveLength(1);
  });

  it('un Sort n’écrit une valeur au choix que sous une source', () => {
    expect(refus(effetsDeSortSchema, choix({ id: 'a', label: 'A', parmi: ATOUTS, flow: ENCHANTE }))).toEqual([]);
    expect(refus(effetsDeSortSchema, ENCHANTE)).toHaveLength(1);
    expect(refus(effetsDeSortSchema, effet({ op: 'grantTalent', talent: { id: 'sans-peur', choix: true } }))).toHaveLength(1);
    const siTalent = { kind: 'si', condition: { kind: 'has', who: 'caster', what: 'talent', ref: { id: 'bon-marcheur', choix: true } }, alors: effet({ op: 'moveMod', mod: 1 }) };
    expect(refus(effetsDeSortSchema, siTalent)).toHaveLength(1);
    expect(refus(effetsDeSortSchema, choix({ id: 'a', label: 'A', parmi: { de: 'specialisations', talent: { id: 'bon-marcheur' } }, flow: siTalent }))).toEqual([]);
  });

  it('un prix a un montant, des objets, ou les deux', () => {
    const paye = (price: object) => refus(flowSchema, choix({ id: 'a', label: 'A', price }, { id: 'b', label: 'B' }));
    expect(paye({ objets: [{ objet: { id: 'ration' }, count: 1 }], payeur: 'heros' })).toEqual([]);
    expect(paye({ payeur: 'heros' })).toHaveLength(1);
  });

  it('l’IA prend la meilleure entrée de la source', () => {
    const { qui } = auCombat(armer());
    const e = sort('forge-de-chamon').effects;
    const options = optionsAdmises(e?.kind === 'choix' ? e.options : [], qui('l'), qui('l'), CAT, undefined);
    expect(options.map((o) => o.id)).toContain(meilleureOption(qui('l'), options, (o) => o.flow, [qui('l')], { refEnemy: null, horizon: 3, catalogue: CAT }).id);
  });

  it('le Codex dit la source « au choix », jamais son gabarit', () => {
    for (const s of collectionDuCatalogue('spells', CAT)) expect(JSON.stringify(spellFlowSection(s.effects as Flow, [])) ?? '', s.id).not.toContain('$arg');
    expect(JSON.stringify(spellFlowSection(sort('traversee-rapide').effects as Flow, []))).toContain('Terrain : au choix');
    expect(JSON.stringify(spellFlowSection(sort('lier-un-esprit-a-une-pierre-de-pouvoir').effects as Flow, []))).toContain('par un esprit au choix');
  });

  it('une feuille de scène sans `on` vise le groupe, et le refus nomme les cibles du vocabulaire', () => {
    expect(estCibleDeScene(undefined)).toBe(true);
    expect(messageCibleHorsScene({}, 'target')).toContain('`groupe`, `heros`');
  });
});
