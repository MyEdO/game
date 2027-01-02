/**
 * `opSansObjet` ≡ « `applyOps` change-t-il la fiche ? » sur la CLASSE des ops de retrait et de pose (état psychologique,
 * forme) : sur chaque fiche de
 * la matrice, une op est sans objet exactement quand l'appliquer ne change rien, et `applyOps` ne produit
 * alors rien, ni effet ni ligne ; la raison ne se dit qu'au verdict d'un geste délibéré. Un raccourcissement
 * de maladie n'allonge jamais une maladie. LDB 16, LDB 18 l.15, LDB 18 l.306-309, LDB 20, LDB 40 l.36, LDB 72 l.20,
 * ADE II 34 l.11, MSRC 10 l.89-91
 */
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import { entreeSansObjet, opSansObjet, type RaisonSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import type { FaitDeDureeDeMaladie } from './faits';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { recomputeLoadout } from './items/armesDuPorteur';
import type { ItemInstance } from './types';
import { fixtureText } from '../i18n/fixtureText';
import { createHero } from './character';
import { poserLEtat } from './poseDesEtats';
import { LIVRE_DE_CREATION } from './creationDeTest.testkit';
import { MINUTES_PER_DAY } from './clock';
import { ciblePsy } from './psych/ciblage';
import { opPsy } from './psych/opsPsy';
import { LIVRE_DE_LA_PSYCHOLOGIE } from './psychologieDeTest.testkit';
import type { Combatant, EffectSource } from './types';
import { issueDeMarge } from './issueDeTest';
import { poserLesBlessures } from './characteristics';
import { idDeMaladie } from './maladie.testkit';

const SOURCE: EffectSource = { kind: 'activite', id: 'convalescence' };
const source = { book: 'livre-de-base', page: 167 };
const armeDeTest = idDeFixtureSousCatalogue('trapping', 'lame-de-la-matrice', undefined, catalogueDeTest({}));
const verrouATerre = {
  kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1,
} satisfies NonNullable<LivreDeTest['etats.json']>[number]['lockedUntil'];
const catalogueDeLaMatrice = catalogueDeTest({
  ...LIVRE_DE_CREATION,
  ...LIVRE_DE_LA_PSYCHOLOGIE,
  'reglesOptionnelles.json': [...LIVRE_DE_CREATION['reglesOptionnelles.json'], ...LIVRE_DE_LA_PSYCHOLOGIE['reglesOptionnelles.json']],
  'careerLevels.json': [{
    id: 'soldat-1', type: 'careerLevels', label: 'Niveau de la matrice', carriere: { id: 'soldat' }, niveau: 1,
    characteristics: [], skills: [], talents: [], statut: { tier: 'bronze', standing: 1 }, trappings: [{ id: armeDeTest }], source,
  }],
  'trappings.json': [{
    id: armeDeTest, type: 'trappings', label: 'Lame de la matrice', accord: 'feminin', categorie: 'melee', subType: null,
    damage: { flat: 1, plusBF: true }, availability: null, price: null, qualities: [], source,
  }],
  'etats.json': [
    ...LIVRE_DE_LA_PSYCHOLOGIE['etats.json'],
    { id: 'extenue', type: 'etats', label: 'Exténué de la matrice', marqueCouleur: '#808080', source },
    { id: 'a-terre', type: 'etats', label: 'À Terre de la matrice', marqueCouleur: '#808080', source, nonCumulable: true, lockedUntil: verrouATerre },
    { id: 'munition-logee', type: 'etats', label: 'Munition de la matrice', marqueCouleur: '#808080', source },
  ],
  'traits.json': [
    ...LIVRE_DE_LA_PSYCHOLOGIE['traits.json'],
    { id: 'amphibie', type: 'traits', label: 'Amphibie de la matrice', source },
  ],
});
const ctx = (): OpsCtx => ({ auteurId: null, idNeuf: idsDeTest, source: SOURCE, catalogue: catalogueDeLaMatrice });

/** Une forme de test : son `transform` et son `endTransform`. */
const PRENDRE_LA_FORME: GameOp = { op: 'transform', tag: 'forme-de-test', ops: [{ op: 'charMod', characteristic: 'force', mod: 10 }] };
const QUITTER_LA_FORME: GameOp = { op: 'endTransform', tag: 'forme-de-test' };
/** Le re-test raté d'une Haine déjà subie (`psychBranchOps`). LDB 21 l.39 */
const RETEST_DE_HAINE = opPsy.pose('haine', { cible: ciblePsy.groupe('elfe'), active: true, fromTest: true, lastTestRound: 3 });

const maladie = (minutesLeft: number) => ({ id: 'infection-de-test', symptoms: [], phase: 'active' as const, minutesLeft, durationMinutes: 10 * MINUTES_PER_DAY });

/** La Peur de `src`, telle que la pose le Test de fin de Round (`poserLesPeurs`). LDB 21 l.25 */
const PEUR_SOURCEE = opPsy.pose('peur', { sourceId: 'src' });

/** Les fiches de la matrice, chacune posée par la couture de son fait (États par `poserLEtat`, Trait
 *  accordé par l'op `grantTrait`), le reste par les champs de fiche que la partie porte. */
const FICHES: Record<string, () => Combatant> = {
  vierge: () => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'V', seed: 1 }, catalogueDeLaMatrice),
  pecheur: () => ({ ...FICHES.vierge(), sinPoints: 2 }),
  peureux: () => ({ ...FICHES.vierge(), psychTraits: [{ type: 'peur' }] }),
  deuxHaines: () => ({ ...FICHES.vierge(), psychTraits: [{ type: 'haine', cible: ciblePsy.groupe('nain') }, { type: 'haine', cible: ciblePsy.groupe('elfe') }] }),
  haineux: () => ({ ...FICHES.vierge(), psychTraits: [{ type: 'haine' }] }),
  enPeur: () => ({ ...FICHES.vierge(), psychState: [{ type: 'peur', sourceId: 'src' }] }),
  enHaine: () => ({ ...FICHES.vierge(), psychState: [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }] }),
  haineFinie: () => ({ ...FICHES.vierge(), psychState: [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: false }] }),
  enFrenesie: () => { const c = FICHES.vierge(); applyOps(c, [opPsy.pose('frenesie')], ctx()); return c; },
  enForme: () => { const c = FICHES.vierge(); applyOps(c, [PRENDRE_LA_FORME], ctx()); return c; },
  souille: () => { const c = FICHES.vierge(); applyOps(c, [{ op: 'effetDurable', effet: 'souille', sansEcheance: true } as GameOp], ctx()); return c; },
  extenue: () => { const c = FICHES.vierge(); poserLEtat(c, 'extenue', 2, catalogueDeLaMatrice); return c; },
  aTerreVerrouille: () => { const c = FICHES.vierge(); poserLesBlessures(c, { ...c.wounds, current: 0 }); poserLEtat(c, 'a-terre', 1, catalogueDeLaMatrice); return c; },
  aTerre: () => { const c = FICHES.vierge(); poserLEtat(c, 'a-terre', 1, catalogueDeLaMatrice); return c; },
  traitAccorde: () => { const c = FICHES.vierge(); applyOps(c, [{ op: 'grantTrait', trait: { id: 'amphibie' } } as GameOp], ctx()); return c; },
  enPenitence: () => ({ ...FICHES.vierge(), activeEffects: [{ label: 'Excommunié', bonus: 0, duration: { scale: 'penitences' as const, left: 1 } }] }),
  malade: () => ({ ...FICHES.vierge(), diseases: [maladie(5 * MINUTES_PER_DAY)] }),
  maladeAuDernierJour: () => ({ ...FICHES.vierge(), diseases: [maladie(MINUTES_PER_DAY)] }),
  maladeDepuisDesHeures: () => ({ ...FICHES.vierge(), diseases: [maladie(6 * 60)] }),
  fracture: () => ({ ...FICHES.vierge(), traumas: [{ uid: 't1', label: 'Fracture', traumaId: 'fracture-bras-mineure', location: 'brasG' as const, kind: 'fracture' as const }] }),
  blesse: () => { const c = FICHES.vierge(); poserLesBlessures(c, { ...c.wounds, current: c.wounds.max - 3 }); return c; },
  plaieOuverte: () => ({ ...FICHES.vierge(), traumas: [{ uid: 't1', label: 'Fracture', traumaId: 'fracture-bras-mineure', location: 'brasG' as const, kind: 'fracture' as const, awaitingMedicalAid: true }] }),
  critiqueDeRencontre: () => ({ ...FICHES.vierge(), tookCriticalThisFight: true }),
  critiquePansee: () => ({ ...FICHES.vierge(), tookCriticalThisFight: true, woundDressed: true }),
};

const OPS: GameOp[] = [
  { op: 'sinMod', amount: -2 }, { op: 'sinMod', amount: 0 }, { op: 'sinMod', amount: 1 }, { op: 'penitenceAchevee' },
  { op: 'removePsychTrait' }, { op: 'removePsychTrait', psychType: { id: 'peur' } }, { op: 'removePsychTrait', psychType: { id: 'haine' } },
  { op: 'removePsychTrait', psychType: { id: 'haine' }, target: { id: 'elfe' } }, { op: 'removePsychTrait', psychType: { id: 'haine' }, target: { id: 'gobelin' } },
  { op: 'endPsych', psychType: { id: 'peur' } }, { op: 'endPsych', psychType: { id: 'haine' } },
  { op: 'removeCondition', id: { id: 'extenue' } }, { op: 'removeCondition', id: { id: 'a-terre' } }, { op: 'removeCondition' },
  { op: 'removeTrait', trait: { id: 'amphibie' } },
  { op: 'cureDisease' }, { op: 'reduceDiseaseDays', jours: 1 }, { op: 'reduceDiseaseDays', jours: 1, oncePerDisease: true }, { op: 'reduceDiseaseDays', jours: 0 },
  { op: 'cureCriticalWound' },
  { op: 'heal', amount: 2 }, { op: 'aideMedicale' }, { op: 'toilette' }, { op: 'preventInfection' },
  opPsy.pose('haine', { cible: ciblePsy.groupe('elfe') }), opPsy.pose('haine', { cible: ciblePsy.groupe('nain') }), opPsy.pose('frenesie'), PEUR_SOURCEE,
  RETEST_DE_HAINE, opPsy.pose('haine', { cible: ciblePsy.groupe('elfe'), active: false, fromTest: true }),
  PRENDRE_LA_FORME, QUITTER_LA_FORME,
];

describe('opSansObjet rend la raison typée, op par op', () => {
  const RAISONS: [fiche: string, o: GameOp, raison: RaisonSansObjet | ((c: Combatant) => FaitDeDureeDeMaladie)][] = [
    ['vierge', { op: 'removeCondition' }, { op: 'removeCondition' }],
    ['vierge', { op: 'removeCondition', id: { id: 'extenue' } }, { op: 'removeCondition', etat: 'extenue' }],
    ['aTerreVerrouille', { op: 'removeCondition', id: { id: 'a-terre' } }, { op: 'removeCondition', etat: 'a-terre' }],
    ['vierge', { op: 'removeTrait', trait: { id: 'amphibie' } }, { op: 'removeTrait', trait: { id: 'amphibie' } }],
    ['vierge', { op: 'endPsych', psychType: { id: 'peur' } }, { op: 'endPsych', psych: 'peur' }],
    ['vierge', { op: 'endPsych', instance: 'courante' }, { op: 'endPsych' }],
    ['enFrenesie', PEUR_SOURCEE, { op: 'beginPsych', psych: 'peur', immunisePar: 'frenesie' }],
    ['enHaine', opPsy.pose('haine', { cible: ciblePsy.groupe('elfe') }), { op: 'beginPsych', psych: 'haine' }],
    ['enForme', PRENDRE_LA_FORME, { op: 'transform' }],
    ['vierge', QUITTER_LA_FORME, { op: 'endTransform' }],
    ['vierge', { op: 'removePsychTrait' }, { op: 'removePsychTrait' }],
    ['vierge', { op: 'sinMod', amount: -2 }, { op: 'sinMod' }],
    ['vierge', { op: 'oublierLesCauchemars' }, { op: 'oublierLesCauchemars' }],
    ['vierge', { op: 'penitenceAchevee' }, { op: 'penitenceAchevee' }],
    ['vierge', { op: 'cureDisease' }, { op: 'cureDisease' }],
    ['vierge', { op: 'cureCriticalWound' }, { op: 'cureCriticalWound' }],
    ['vierge', { op: 'convalescenceAbregee', lesions: ['fracture'], jours: 1 }, { op: 'convalescenceAbregee' }],
    ['vierge', { op: 'reduceDiseaseDays', jours: 1 }, { op: 'reduceDiseaseDays' }],
    ['vierge', { op: 'reduceDiseaseDays', jours: 1, disease: { id: idDeMaladie('infection-de-test') }, oncePerDisease: true }, { op: 'reduceDiseaseDays', ciblee: true, benie: true }],
    ['maladeAuDernierJour', { op: 'reduceDiseaseDays', jours: 1 }, (c) => ({ genre: 'dureeDeMaladie', cible: c.id, camp: 'groupe', id: 'infection-de-test', valeur: 0 })],
    ['vierge', { op: 'aideMedicale' }, { op: 'aideMedicale' }],
    ['vierge', { op: 'toilette' }, { op: 'toilette' }],
    ['vierge', { op: 'heal', amount: 2 }, { op: 'heal' }],
    ['vierge', { op: 'preventInfection' }, { op: 'preventInfection' }],
  ];
  it.each(RAISONS.map(([fiche, o, r]) => [JSON.stringify(o), fiche, o, r] as const))('%s sur %s', (_o, fiche, o, r) => {
    const c = FICHES[fiche]();
    expect(opSansObjet(c, o, ctx())).toEqual(typeof r === 'function' ? r(c) : r);
  });

  it('une Durée de maladie qui ne peut pas raccourcir se dit par le même fait de valeur 0, que l’op soit jugée sans objet ou appliquée une fois par maladie', () => {
    const o: GameOp = { op: 'reduceDiseaseDays', jours: 1 };
    const jugee = FICHES.maladeAuDernierJour();
    const appliquee = structuredClone(jugee);
    expect([entreeSansObjet(jugee, opSansObjet(jugee, o, ctx())!)]).toEqual(applyOps(appliquee, [{ ...o, oncePerDisease: true }], ctx()));
  });
});

describe('une garde d’`applyOps` que seule l’application révèle dit l’op sans objet, une fois, et laisse la fiche intacte', () => {
  const TALENT = 'talent-au-maxi-du-livre-de-test';
  const cat = catalogueDeTest({ 'talents.json': [{ id: TALENT, type: 'talents', label: 'Talent au Maxi', source: { book: 'livre-de-base', page: 1 }, max: 1 }] });
  /** Un porteur dont la main principale tient un gantelet fixé à sa main (`disarmImmune`). ADE II 12 l.93 */
  const gantele = (): Combatant => {
    const gantelet = { uid: 'gantelet', label: 'Gantelet fixé', kind: 'melee', equipped: true, qualities: [], enc: 1, capabilities: { disarmImmune: true } } as unknown as ItemInstance;
    const c = combattantDeTest({ id: 'ogre', label: 'Ogre', items: [gantelet], loadouts: [{ id: 'l1', main: 'gantelet' }], activeLoadoutId: 'l1' });
    recomputeLoadout(c, cat);
    return c;
  };
  const GARDES: [titre: string, c: () => Combatant, o: GameOp, raison: RaisonSansObjet][] = [
    ['Talent au Maxi, octroi permanent', () => combattantDeTest({ talents: [{ talentId: TALENT, times: 1 }] }), { op: 'grantTalent', talent: { id: TALENT } }, { op: 'grantTalent', talent: { id: TALENT } }],
    ['main vide à désarmer', () => combattantDeTest(), { op: 'disarm' }, { op: 'disarm' }],
    ['arme fixée à la main', gantele, { op: 'disarm' }, { op: 'disarm', fixee: { id: 'gantelet', nom: fixtureText('Gantelet fixé') } }],
  ];
  it.each(GARDES)('%s', (_titre, fiche, o, raison) => {
    const c = fiche();
    const avant = JSON.stringify(c);
    expect(applyOps(c, [o], { auteurId: null, idNeuf: idsDeTest, catalogue: cat, location: 'brasD' })).toEqual([{ sorte: 'sansObjet', nom: c.label, raison }]);
    expect(JSON.stringify(c), 'la fiche est intacte').toBe(avant);
  });
});

describe('une garde jugée sur la cible seule est `opSansObjet` : `applyOps` la tait et laisse la fiche intacte (#6720)', () => {
  /** MUTATION : retirer le `case 'augmentWeapon'` d'`opSansObjet` (`engine/ops/sansObjet.ts`) — la raison manque. */
  it.each<[titre: string, o: GameOp, raison: RaisonSansObjet]>([
    ['arme tenue à enchanter', { op: 'augmentWeapon', damageBonus: 1 }, { op: 'augmentWeapon' }],
    ['cuir à user', { op: 'damageArmour', matiere: 'cuir' }, { op: 'damageArmour' }],
    ['Trait psychologique à suspendre', { op: 'suppressPsych' }, { op: 'suppressPsych' }],
    ['Compétence de la divinité', { op: 'deitySkillMod', mod: -10, pick: 'all', durationHours: 1 }, { op: 'deitySkillMod' }],
  ])('%s', (_titre, o, raison) => {
    const c = combattantDeTest();
    const avant = JSON.stringify(c);
    expect(opSansObjet(c, o, { catalogue: catalogueDeLaMatrice })).toEqual(raison);
    expect(applyOps(c, [o], ctx())).toEqual([]);
    expect(JSON.stringify(c), 'la fiche est intacte').toBe(avant);
  });
});

describe('opSansObjet ≡ applyOps ne change rien', () => {
  const cas = OPS.flatMap((o) => Object.keys(FICHES).map((f) => [JSON.stringify(o), f, o] as const));
  it.each(cas)('%s sur %s', (_o, fiche, o) => {
    const c = FICHES[fiche]();
    const avant = JSON.stringify(c);
    const raison = opSansObjet(c, o, ctx());
    const lignes = applyOps(c, [o], ctx());
    const change = JSON.stringify(c) !== avant;
    expect(raison == null, `sans objet = ${raison != null}, la fiche change = ${change}`).toBe(change);
    if (raison) expect(lignes, 'une op sans objet ne produit aucune ligne').toEqual([]);
  });

  it('chaque op de retrait ou de pose nue de la matrice est sans objet sur une fiche ET agit sur une autre', () => {
    const SANS_EFFET_POSSIBLE = new Set(['{"op":"sinMod","amount":0}', '{"op":"sinMod","amount":1}', '{"op":"reduceDiseaseDays","jours":0}', '{"op":"removePsychTrait","psychType":{"id":"haine"},"target":{"id":"gobelin"}}',
      JSON.stringify(opPsy.pose('haine', { cible: ciblePsy.groupe('nain') })), JSON.stringify(RETEST_DE_HAINE), JSON.stringify(opPsy.pose('haine', { cible: ciblePsy.groupe('elfe'), active: false, fromTest: true }))]);
    for (const o of OPS.filter((x) => !SANS_EFFET_POSSIBLE.has(JSON.stringify(x)))) {
      const etats = Object.values(FICHES).map((f) => opSansObjet(f(), o, ctx()) == null);
      expect(etats, JSON.stringify(o)).toContain(true);
      expect(etats, JSON.stringify(o)).toContain(false);
    }
  });

  it.each([[0, true], [2, false]] as const)('Gesundheit (« days: 0 », +1 jour par DR) à DR %s : sans objet = %s', (sl, sansObjet) => {
    const c = { ...FICHES.vierge(), diseases: [{ ...maladie(5 * MINUTES_PER_DAY), id: 'purulence-de-test' }] };
    const o: GameOp = { op: 'reduceDiseaseDays', jours: 0, joursParDR: { every: 1, amount: 1 }, disease: { id: idDeMaladie('purulence-de-test') } };
    const avant = JSON.stringify(c);
    expect(opSansObjet(c, o, { catalogue: catalogueDeLaMatrice, issue: issueDeMarge(sl) }) != null).toBe(sansObjet);
    applyOps(c, [o], { catalogue: catalogueDeLaMatrice, auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(sl) });
    expect(JSON.stringify(c) !== avant).toBe(!sansObjet);
    expect(opSansObjet(FICHES.vierge(), o, { catalogue: catalogueDeLaMatrice, avantLeJet: true }), 'sans la maladie, rien à juger : sans objet').not.toBeNull();
    expect(opSansObjet({ ...FICHES.vierge(), diseases: [{ ...maladie(5 * MINUTES_PER_DAY), id: 'purulence-de-test' }] }, o, { catalogue: catalogueDeLaMatrice, avantLeJet: true }), 'avant le Test, le DR peut raccourcir').toBeNull();
  });

  it('`endPsych` d’une affliction CIBLÉE la désactive et garde son marqueur de rencontre (LDB 21 l.9)', () => {
    const c = FICHES.enHaine();
    applyOps(c, [{ op: 'endPsych', psychType: { id: 'haine' } }], ctx());
    expect(c.psychState).toEqual([{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: false }]);
  });

  it('`endPsych` de l’instance courante ne finit QUE l’instance du contexte ; sans elle, sans objet', () => {
    const elfes = { type: 'haine' as const, cible: ciblePsy.groupe('elfe'), active: true };
    const nains = { type: 'haine' as const, cible: ciblePsy.groupe('nain'), active: true };
    const c = { ...FICHES.vierge(), psychState: [{ ...elfes }, { ...nains }] };
    const o: GameOp = { op: 'endPsych', instance: 'courante' };
    expect(opSansObjet(c, o, ctx())).not.toBeNull();
    applyOps(c, [o], { ...ctx(), affliction: { ...nains } });
    expect(c.psychState).toEqual([elfes, { ...nains, active: false }]);
    expect(opSansObjet(c, o, { ...ctx(), affliction: nains })).not.toBeNull();
  });

  it('une pose qui porte une résolution n’est jamais sans objet ; une pose nue l’est sur l’état déjà subi (LDB 21 l.39)', () => {
    expect(opSansObjet(FICHES.enHaine(), RETEST_DE_HAINE, ctx()), 'le re-test raté met à jour son Round').toBeNull();
    expect(opSansObjet(FICHES.enHaine(), opPsy.pose('haine', { cible: ciblePsy.groupe('elfe') }), ctx())).not.toBeNull();
    expect(opSansObjet(FICHES.haineFinie(), opPsy.pose('haine', { cible: ciblePsy.groupe('elfe') }), ctx()), 'le marqueur inerte reprend vie').toBeNull();
    expect(opSansObjet(FICHES.enFrenesie(), opPsy.pose('frenesie'), ctx())).not.toBeNull();
  });

  it('une affliction ciblée qui entre en vigueur prend le Round de l’application, hors combat aucun (LDB 21 l.39)', () => {
    const pose = opPsy.pose('haine', { cible: ciblePsy.groupe('elfe') });
    for (const fiche of ['vierge', 'haineFinie'] as const) {
      const c = FICHES[fiche]();
      applyOps(c, [pose], { ...ctx(), round: 4 });
      expect(c.psychState, fiche).toEqual([{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true, lastTestRound: 4 }]);
    }
    const horsCombat = FICHES.vierge();
    applyOps(horsCombat, [pose], ctx());
    expect(horsCombat.psychState).toEqual([{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }]);
  });

  it('une maladie de quelques heures ne s’allonge jamais à un jour', () => {
    const c = FICHES.maladeDepuisDesHeures();
    applyOps(c, [{ op: 'reduceDiseaseDays', jours: 1, oncePerDisease: true }], ctx());
    expect(c.diseases![0].minutesLeft).toBe(6 * 60);
  });
});
