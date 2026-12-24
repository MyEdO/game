import { projeterLesEtats } from './conditions';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
  parsePsychTraits,
  peurTerreurFromSize,
  pasDePeur,
  psychBranchOps,
  isFrenzyCapable,
  targetedTrigger,
  calmeDAcquisition,
  ciblesDeTrauma,
  traitAcquis,
  TRAITS_DE_TRAUMA,
  effectivePsychTraits,
  calmeValue,
  sourceCombattant,
  vise,
} from './psychology';
import { makeRNG } from './dice';
import type { Combatant } from './types';
import { applyOps } from './ops';
import { deFixe } from './dice.testkit';
import { ciblePsy } from './psych/ciblage';
import { AUX_ARMES_DE_TEST, catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { brancherLeCatalogue, catalogueBranche } from './policy';
import { LIVRE_DE_LA_PSYCHOLOGIE as livre } from './psychologieDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from './combattantDeTest.testkit';
import { issueDeMarge } from './issueDeTest';

const cat = catalogueDeTest({
  ...livre,
  'reglesOptionnelles.json': [
    ...livre['reglesOptionnelles.json'],
    { type: 'reglesOptionnelles', id: 'test-etendu-dr-minimum', label: 'Minimum de DR du test',
      ref: 'LDB 12 l.185', group: 'Tests', kind: 'flag', default: false, coeur: '4e' },
  ],
});

describe('Psychologie (pur)', () => {
  it('parsePsychTraits : « Peur N » / « Terreur N » / Immunité', () => {
    expect(parsePsychTraits([{ id: 'peur', value: 4 }, { id: 'arme', value: 7 }], cat)).toEqual({ causesPeur: 4 });
    expect(parsePsychTraits([{ id: 'terreur', value: 3 }], cat)).toEqual({ causesTerreur: 3 });
    expect(parsePsychTraits([{ id: 'immunite-psychologique' }], cat)).toEqual({ psychImmune: true });
    expect(parsePsychTraits([{ id: 'arme', value: 7 }], cat)).toEqual({});
  });
  it('parsePsychTraits : traits ciblés → psychTraits (Cible = id de Groupe reconnu, sinon inerte)', () => {
    const r = parsePsychTraits([{ id: 'animosite', arg: 'elfe' }, { id: 'haine', arg: 'skaven' }, { id: 'prejuge', arg: 'nain' }, { id: 'amour', arg: 'Famille' }, { id: 'camaraderie', arg: 'soldat' }, { id: 'phobie', arg: 'Araignées' }], cat);
    expect(r.psychTraits).toEqual(expect.arrayContaining([
      { type: 'animosite', cible: ciblePsy.groupe('elfe') },
      { type: 'haine', cible: ciblePsy.groupe('skaven') },
      { type: 'prejuge', cible: ciblePsy.groupe('nain') },
      { type: 'amour', cible: undefined }, // « Famille » n'est pas un id de Groupe du catalogue → inerte
      { type: 'camaraderie', cible: ciblePsy.groupe('soldat') },
      { type: 'phobie', cible: undefined, indice: 1 }, // « Araignées » non plus (Phobie = Peur 1 sur la source, LDB 21 l.85-87)
    ]));
  });
  it('parsePsychTraits : « un au choix » → Cible indéfinie (inerte)', () => {
    expect(parsePsychTraits([{ id: 'animosite', arg: 'un au choix' }], cat).psychTraits).toEqual([{ type: 'animosite', cible: undefined }]);
  });
  it('peurTerreurFromSize : écart ≥1 → Peur ; ≥2 → Terreur (Indice = écart)', () => {
    expect(peurTerreurFromSize('grande', 'moyenne', cat)).toEqual({ kind: 'peur', indice: 1 });
    expect(peurTerreurFromSize('enorme', 'moyenne', cat)).toEqual({ kind: 'terreur', indice: 2 });
    expect(peurTerreurFromSize('moyenne', 'moyenne', cat)).toBeNull();
    expect(peurTerreurFromSize('petite', 'grande', cat)).toBeNull(); // plus petit ne fait pas peur
  });
  it('pasDePeur : cumule le DR jusqu’à l’Indice (surmontée), LDB 21 l.25', () => {
    expect(pasDePeur(0, { success: true, sl: 1, isDouble: false }, 2, false, cat)).toEqual({ calmeDR: 1, surmontee: false, echoue: false });
    expect(pasDePeur(1, { success: true, sl: 1, isDouble: false }, 2, false, cat)).toEqual({ calmeDR: 2, surmontee: true, echoue: false });
    expect(pasDePeur(1, { success: false, sl: -3, isDouble: false }, 2, false, cat)).toEqual({ calmeDR: 0, surmontee: false, echoue: false });
  });
  it('Terreur ratée : Brisé = Indice + |DR négatifs| ; la Peur héritée n’est pas surmontée, LDB 21 l.54-56', () => {
    const c = blessuresSurLeProfil({
      id: 'c', label: 'c', kind: 'heros', characteristics: { 'force-mentale': 30 }, skills: [], talents: [], psychTraits: [], psychState: [], traits: [], groups: [],
      wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, armour: {} as never, weapons: [],
    }) as unknown as Combatant;
    applyOps(c, psychBranchOps({ kind: 'terreur', sourceId: 'o', indice: 3 }, { success: false }, cat), { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(2), issue: issueDeMarge(-2), catalogue: cat });
    expect(c.conditions.find((k) => k.id === 'brise')?.value).toBe(5);
    expect(c.psychState).toEqual([{ type: 'peur', sourceId: 'o', indice: 3, calmeDR: 0, surmontee: false }]);
  });
  it('isFrenzyCapable : trait OU talent « Frénésie »', () => {
    expect(isFrenzyCapable({ traits: [{ id: 'frenesie' }], talents: [] } as unknown as Combatant, cat)).toBe(true);
    expect(isFrenzyCapable({ traits: [], talents: [{ talentId: 'frenesie', times: 1 }] } as unknown as Combatant, cat)).toBe(true);
    expect(isFrenzyCapable({ traits: [{ id: 'arme', value: 7 }], talents: [] } as unknown as Combatant, cat)).toBe(false);
  });
  it('targetedTrigger : Animosité (elfe) se déclenche sur un ENNEMI du groupe elfe visible', () => {
    const self = { id: 's', kind: 'ennemi', psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }], psychState: [] } as unknown as Combatant;
    const foe = { id: 'f', kind: 'heros', groups: ['elfe', 'soldat'] } as unknown as Combatant;
    const other = { id: 'o', kind: 'heros', groups: ['humain'] } as unknown as Combatant;
    expect(targetedTrigger(self, [other, foe].map(sourceCombattant), cat)).toEqual({ type: 'animosite', cible: ciblePsy.groupe('elfe'), sourceId: 'f' });
    expect(targetedTrigger(self, [sourceCombattant(other)], cat)).toBeNull(); // aucun membre du groupe visible
  });
  it('targetedTrigger : Amour se déclenche sur un membre du groupe MENACÉ (LDB 21 l.75) ; déjà en psychState → pas re-déclenché', () => {
    const self = { id: 's', kind: 'heros', psychTraits: [{ type: 'amour', cible: ciblePsy.groupe('humain') }], psychState: [] } as unknown as Combatant;
    const ally = { id: 'a', kind: 'heros', groups: ['humain'] } as unknown as Combatant;
    const brigand = { id: 'b', kind: 'ennemi' } as unknown as Combatant;
    expect(targetedTrigger(self, [sourceCombattant(ally)], cat)).toBeNull(); // aimé présent mais non menacé
    expect(targetedTrigger(self, [ally, brigand].map(sourceCombattant), cat)?.type).toBe('amour');
    self.psychState!.push({ type: 'amour', cible: ciblePsy.groupe('humain') });
    expect(targetedTrigger(self, [ally, brigand].map(sourceCombattant), cat)).toBeNull();
  });
  it('targetedTrigger : « un au choix » (Cible indéfinie) → inerte', () => {
    const self = { id: 's', kind: 'ennemi', psychTraits: [{ type: 'animosite', cible: undefined }], psychState: [] } as unknown as Combatant;
    const foe = { id: 'f', kind: 'heros', groups: ['elfe'] } as unknown as Combatant;
    expect(targetedTrigger(self, [sourceCombattant(foe)], cat)).toBeNull();
  });
  it('effectivePsychTraits : « Vous êtes mon meilleur ami ! » (ignoreAnimosity) retire Animosité/Préjugé, laisse le reste (LDB 09 l.480)', () => {
    const c = {
      psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }, { type: 'prejuge', cible: ciblePsy.groupe('nain') }, { type: 'haine', cible: ciblePsy.groupe('skaven') }],
      activeEffects: [{ label: 'Ivresse', bonus: 0, ignoreAnimosity: true }],
    } as unknown as Combatant;
    expect(effectivePsychTraits(c, cat)).toEqual([{ type: 'haine', cible: ciblePsy.groupe('skaven') }]);
  });
  it('effectivePsychTraits : sans l’effet actif, Animosité/Préjugé restent', () => {
    const c = { psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] } as unknown as Combatant;
    expect(effectivePsychTraits(c, cat)).toEqual([{ type: 'animosite', cible: ciblePsy.groupe('elfe') }]);
  });
  it('targetedTrigger : sous ignoreAnimosity, l’Animosité ne se déclenche PAS sur un ennemi visible du groupe cible', () => {
    const self = {
      id: 's', kind: 'ennemi',
      psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }],
      psychState: [],
      activeEffects: [{ label: 'Ivresse', bonus: 0, ignoreAnimosity: true }],
    } as unknown as Combatant;
    const foe = { id: 'f', kind: 'heros', groups: ['elfe'] } as unknown as Combatant;
    expect(targetedTrigger(self, [sourceCombattant(foe)], cat)).toBeNull();
  });
  it('targetedTrigger : effet EXPIRÉ (retiré des activeEffects) → l’Animosité redéclenche normalement', () => {
    const self = { id: 's', kind: 'ennemi', psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }], psychState: [], activeEffects: [] } as unknown as Combatant;
    const foe = { id: 'f', kind: 'heros', groups: ['elfe'] } as unknown as Combatant;
    expect(targetedTrigger(self, [sourceCombattant(foe)], cat)).toEqual({ type: 'animosite', cible: ciblePsy.groupe('elfe'), sourceId: 'f' });
  });
});

describe('Acquisition de Traits psychologiques (ADE II Annexe I, règle FACULTATIVE)', () => {
  // RNG fixe (un d100 constant) — fail (roll 100) / success (roll 1), déterministe.
  const fixed = deFixe;
  const mk = (p: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
    id: 's', name: 'S', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    skills: [], talents: [], psychTraits: [], psychState: [], traits: [], groups: [],
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, armour: {} as never, weapons: [],
    ...p,
  }) as unknown as Combatant);

  const catalogueDAcquisition = (active: boolean) => catalogueDeTest({ ...livre, regles: { 'psycho-acquisition-optionnelle': active } });

  it('le Test de Calme d’acquisition est INERTE tant que la règle est éteinte (défaut)', () => {
    const c = mk();
    const cat = catalogueDAcquisition(false);
    expect(calmeDAcquisition(c, 'intermediaire', fixed(100), cat)).toBeNull();
    expect(calmeDAcquisition(c, 'accessible', fixed(100), cat)).toBeNull();
  });

  it('Animosité sur Destin : Calme Intermédiaire (+0) (ADE II 09 l.15) ; Ambition irréalisable : Calme Accessible (+20) (l.21)', () => {
    const c = mk();
    const cat = catalogueDAcquisition(true);
    expect(calmeDAcquisition(c, 'intermediaire', fixed(50), cat)!.target).toBe(calmeValue(c, cat));
    expect(calmeDAcquisition(c, 'accessible', fixed(50), cat)!.target).toBe(calmeValue(c, cat) + 20);
    expect(calmeDAcquisition(c, 'accessible', fixed(100), cat)!.success).toBe(false);
    expect(calmeDAcquisition(c, 'accessible', fixed(1), cat)!.success).toBe(true);
  });

  it('Trauma : Hostilité (Animosité) ou Haine envers un Groupe, ou une Phobie, sans défaut (LDB 21 l.93 ; arbitrage du 2026-11-18)', () => {
    expect([...TRAITS_DE_TRAUMA].sort()).toEqual(['animosite', 'haine', 'phobie']);
    const cat = catalogueDeTest({
      'groups.json': [
        { type: 'groups', id: 'groupe-z', label: 'Groupe Z' },
        { type: 'groups', id: 'etrangers', label: 'Étrangers', relatif: 'etrangersAuPorteur' },
        { type: 'groups', id: 'groupe-a', label: 'Groupe A' },
      ],
    });
    const { candidats, parDefaut } = ciblesDeTrauma(cat);
    expect(candidats).toEqual([ciblePsy.groupe('groupe-z'), ciblePsy.groupe('groupe-a')]);
    expect(parDefaut).toBeUndefined();
  });

  it('une Haine de Trauma ne remplace pas l’Animosité possédée envers la même Cible (ADE II 09 l.15 : la promotion est propre à l’Animosité)', () => {
    const elfes = ciblePsy.groupe('elfe');
    const c = mk({ psychTraits: [{ type: 'animosite', cible: elfes }] });
    expect(traitAcquis(c, 'haine', elfes)).toEqual({ type: 'haine', remplace: [] });
    expect(traitAcquis(c, 'phobie', elfes)).toEqual({ type: 'phobie', remplace: [] });
    expect(traitAcquis(c, 'animosite', elfes)).toEqual({ type: 'haine', remplace: [{ type: 'animosite', cible: elfes }] });
  });
});

describe('Valeur de Calme : la valeur de Test, États compris (LDB 16 l.125)', () => {
  it('Sonné ×3 retire 30 à la Force Mentale plus les avances de Calme', () => {
    const c = { id: 'c', kind: 'ennemi', characteristics: { 'force-mentale': 50 }, skills: [{ id: 'calme', advances: 10 }], talents: [], traits: [], conditions: [], items: [], weapons: [] } as unknown as Combatant;
    expect(calmeValue(c, cat)).toBe(60);
    projeterLesEtats(c, [{ id: 'sonne', value: 3 }]);
    expect(calmeValue(c, cat)).toBe(30);
  });
});

describe('Talent qui confère un Trait psy : même chemin que le Trait (LDB 10 l.548 ; LDB 21 l.39)', () => {
  const porteur = (talents: Combatant['talents']): Combatant => combattantDeTest({ label: 'Porteur', talents });
  const orque = combattantDeTest({ id: 'orque', label: 'Orque', groups: ['peau-verte'] });

  it('Haine (Groupe) : la Haine de cette Cible, celle du Trait posé arg Groupe', () => {
    const c = porteur([{ talentId: 'haine', spec: 'peau-verte', times: 1 }]);
    expect(effectivePsychTraits(c, cat)).toEqual([{ type: 'haine', cible: ciblePsy.groupe('peau-verte') }]);
    expect(effectivePsychTraits(c, cat)).toEqual(parsePsychTraits([{ id: 'haine', arg: 'peau-verte' }], cat).psychTraits);
    expect(targetedTrigger(c, [sourceCombattant(orque)], cat)).toMatchObject({ type: 'haine', sourceId: 'orque' });
  });
  it('Haine sans spécialisation : aucune Cible, aucun Test', () => {
    const c = porteur([{ talentId: 'haine', times: 1 }]);
    expect(effectivePsychTraits(c, cat).filter((p) => p.cible)).toEqual([]);
    expect(targetedTrigger(c, [sourceCombattant(orque)], cat)).toBeNull();
  });
});

describe('Les lectures de Psychologie suivent le catalogue de leur partie', () => {
  const groupe = {
    type: 'groups', id: 'engagement-du-test', label: 'Groupe relatif du test', relatif: 'engagesAvecPorteur',
  } as const;
  const livrePrive = { ...livreDe(cat), 'groups.json': [...livre['groups.json'], groupe] };
  const a = catalogueDeTest({
    ...livrePrive,
    ...AUX_ARMES_DE_TEST,
    regles: {
      'combat-aa-blessures': 'aa', 'combat-mort-subite': 'tous', 'test-etendu-dr-minimum': true,
      'psycho-acquisition-optionnelle': true, 'test-bandes-auto': 'inverted',
    },
  });
  const b = catalogueDeTest({
    ...livrePrive,
    regles: {
      'combat-aa-blessures': 'ldb', 'combat-mort-subite': 'tous', 'test-etendu-dr-minimum': false,
      'psycho-acquisition-optionnelle': true, 'test-bandes-auto': 'normal',
    },
  });
  const c = catalogueDeTest({ ...livrePrive, regles: { 'combat-mort-subite': 'off', 'test-bandes-auto': 'off' } });
  const lireC = vi.fn(() => c);
  let precedent: Catalogue | null;
  const catalogues = [a, b, a];

  beforeEach(() => {
    precedent = catalogueBranche();
    lireC.mockClear();
    brancherLeCatalogue(lireC);
  });

  afterEach(() => {
    const catalogueAvant = precedent;
    brancherLeCatalogue(catalogueAvant === null ? null : () => catalogueAvant);
  });

  const figurant = combattantDeTest({
    id: 'figurant', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, wounds: blessuresDeBase(10, 0),
  });
  const porteur = combattantDeTest({ kind: 'heros', engagedWith: [figurant.id], characteristics: { 'force-mentale': 35 } });

  it('la visée relative lit la Mort Subite du figurant engagé dans cette partie (AA 07 l.65)', () => {
    const lectures = catalogues.map((cat) => vise(ciblePsy.groupe(groupe.id), sourceCombattant(figurant), 'percu', porteur, cat));
    expect(lectures).toEqual([false, true, false]);
    expect(lireC).not.toHaveBeenCalled();
  });

  it('un succès à zéro DR atteint l’Indice selon la règle de Test étendu de cette partie (LDB 12 l.185)', () => {
    const pas = { success: true, sl: 0, isDouble: false };
    expect(catalogues.map((cat) => pasDePeur(0, pas, 1, false, cat))).toEqual([
      { calmeDR: 1, surmontee: true, echoue: false },
      { calmeDR: 0, surmontee: false, echoue: false },
      { calmeDR: 1, surmontee: true, echoue: false },
    ]);
    expect(lireC).not.toHaveBeenCalled();
  });

  it('le pas de Peur retient le cœur de la partie du Test étendu ; au 5e, la tentative sous 0 DR repart de 0 (lecture A31 de #6165)', () => {
    const coeur5e = composer(bibliothequeDe(b), { coeur: '5e', regles: {} });
    expect([b, coeur5e, b].map((cat) => pasDePeur(1, { success: false, sl: -2, isDouble: false }, 3, false, cat))).toEqual([
      { calmeDR: 0, surmontee: false, echoue: false },
      { calmeDR: 0, surmontee: false, echoue: true },
      { calmeDR: 0, surmontee: false, echoue: false },
    ]);
    expect(lireC).not.toHaveBeenCalled();
  });

  it('le Calme d’acquisition jette 96 avec les bandes automatiques de cette partie', () => {
    const jets = catalogues.map((cat) => calmeDAcquisition(porteur, 'intermediaire', deFixe(96), cat));
    expect(jets).toMatchObject([
      { roll: 96, success: true },
      { roll: 96, success: false },
      { roll: 96, success: true },
    ]);
    expect(lireC).not.toHaveBeenCalled();
  });
});

describe('ignoreAnimosity nomme ses psychologies (palliatif viridescent, HEPG 09 l.154-160)', () => {
  it('tait la Haine et la Frénésie qu’il nomme, l’Animosité qu’il ne nomme pas reste', () => {
    const c = {
      psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }, { type: 'haine', cible: ciblePsy.groupe('skaven') }, { type: 'frenesie' }],
      activeEffects: [],
    } as unknown as Combatant;
    expect(isFrenzyCapable(c, cat)).toBe(true);
    c.activeEffects = [{ label: 'Palliatif', bonus: 0, ignoreAnimosity: ['haine', 'frenesie'] }] as never;
    expect(effectivePsychTraits(c, cat).map((p) => p.type)).toEqual(['animosite']);
    expect(isFrenzyCapable(c, cat)).toBe(false);
  });
});
