/**
 * `vise` : le seul prédicat de ciblage d'un Trait psy, et la lecture que chaque lecteur en fait (#3045).
 * Ce qui DÉCLENCHE lit ce que l'observateur PERÇOIT ; ce qui S'APPLIQUE à un membre lit son APPARTENANCE.
 */
import { modificateursSociauxPsy } from './skills';
import { describe, it, expect } from 'vitest';
import {
  vise, sousPeur, indiceDePeur, isAfflictionActive, targetedTrigger, targetCausedSourcesFor, psychImmuneToFrom,
  refreshDefendedPsych, sansPeurVs, sourceCombattant, type PsychAffliction, sourceInterlocuteur,
} from './psychology';
import { ciblePsy } from './psych/ciblage';
import { buildActorView } from './actorView';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { sommeDesModificateursDR } from './types';
import { psychDRAdjust } from './psych/drDuCoup';

const mk = (id: string, o: SurchargeDeCombattant = {}) => combattantDeTest({
  id, label: id, camp: 'ennemis', psychState: [], psychTraits: [], groups: [], ...o,
});

const source = { book: 'livre-de-base', page: 190 };
const ordinaire = 'observateurs-du-test';
const groupeOrdinaire = { id: ordinaire, type: 'groups', label: 'Observateurs du test' } as const;
const membres = catalogueDeTest({ 'groups.json': [groupeOrdinaire] });
const groupeDuTrait = idDeFixtureSousCatalogue('groupe', ordinaire, undefined, membres);
const joker = 'joker-du-test';
const composite = 'assemblee-du-test';
const relatif = 'etrangers-du-test';
const traitAGroupe = 'trait-cache-du-test';
const talentBrave = 'bravoure-du-test';
const animosite = 'inimitie-du-test';
const phobie = 'aversion-du-test';
const haine = 'rancune-du-test';
const amour = 'attachement-du-test';
type Psychologie = NonNullable<LivreDeTest['psychology.json']>[number];
const psy = (id: string, effets: Partial<Psychologie>): Psychologie => ({
  id, type: 'psychology', label: id, targets: ['groupe'], rendu: null, marqueCouleur: '#808080', source, ...effets,
});
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'groups.json': [
    groupeOrdinaire,
    { id: joker, type: 'groups', label: 'Joker du test', matchesAll: true },
    { id: composite, type: 'groups', label: 'Assemblée du test', inclut: [groupeDuTrait] },
    { id: relatif, type: 'groups', label: 'Étrangers du test', relatif: 'etrangersAuPorteur' },
  ],
  'traits.json': [{
    id: traitAGroupe, type: 'traits', label: 'Insigne du test', source, capabilities: { grantGroups: [groupeDuTrait] },
  }],
  'psychology.json': [
    psy(animosite, { containedSocialMod: -20 }),
    psy(phobie, { targetCauses: { kind: 'peur', indice: 1 } }),
    psy(haine, { attackDR: { vs: 'group', amount: 1 }, immuneToFromTarget: ['peur'] }),
    psy(amour, { immuneWhileActive: ['peur'], triggerOn: 'threatened' }),
    psy('peur', { targets: undefined, resolution: 'etendu' }),
  ],
  'talents.json': [{
    id: talentBrave, type: 'talents', label: 'Bravoure du test', max: 1,
    source, specsSource: 'groupesDAppartenance', combat: { fearImmune: true },
  }],
});
const porteur = (id: string, cache: boolean) => mk(id, { traits: [{ id: traitAGroupe, ...(cache ? { hidden: true } : {}) }] });
const OBS = mk('obs');

describe('vise — un prédicat, deux lectures (#3045)', () => {
  it('un Groupe CACHÉ appartient au porteur sans être perçu', () => {
    const cache = sourceCombattant(porteur('p', true));
    expect(vise(ciblePsy.groupe(groupeDuTrait), cache, 'appartenance', OBS, cat)).toBe(true);
    expect(vise(ciblePsy.groupe(groupeDuTrait), cache, 'percu', OBS, cat)).toBe(false);
    const visible = sourceCombattant(porteur('p', false));
    expect(vise(ciblePsy.groupe(groupeDuTrait), visible, 'percu', OBS, cat)).toBe(true);
  });

  it('un interlocuteur n’a que les Groupes que le Test lui décrit : les deux lectures s’y confondent', () => {
    const s = { genre: 'interlocuteur', groups: [groupeDuTrait] } as const;
    expect(vise(ciblePsy.groupe(groupeDuTrait), s, 'percu', OBS, cat)).toBe(true);
    expect(vise(ciblePsy.groupe(groupeDuTrait), s, 'appartenance', OBS, cat)).toBe(true);
    expect(vise(ciblePsy.groupe(groupeDuTrait), { genre: 'interlocuteur', groups: [] }, 'percu', OBS, cat)).toBe(false);
  });

  it('un Groupe joker se résout par `groupMatch`, pour toute source', () => {
    expect(vise(ciblePsy.groupe(joker), { genre: 'interlocuteur', groups: [] }, 'percu', OBS, cat)).toBe(true);
    expect(vise(ciblePsy.groupe(joker), sourceCombattant(mk('x')), 'appartenance', OBS, cat)).toBe(true);
  });
});

describe('vise — l’étiquette d’un lieu (`Scene.groups`), source sans personne (#3045)', () => {
  const etiquette = (porte: readonly string[]) => ({ genre: 'etiquette', id: 'lieu', label: 'Lieu', groups: porte }) as const;

  it('visée par le Groupe qu’elle porte, et par un composite qui l’inclut, quelle que soit la lecture', () => {
    for (const lecture of ['appartenance', 'percu'] as const) {
      expect(vise(ciblePsy.groupe(ordinaire), etiquette([ordinaire]), lecture, OBS, cat)).toBe(true);
      expect(vise(ciblePsy.groupe(composite), etiquette([groupeDuTrait]), lecture, OBS, cat)).toBe(true);
      expect(vise(ciblePsy.groupe(ordinaire), etiquette([]), lecture, OBS, cat)).toBe(false);
    }
  });

  it('refusée par chaque joker et chaque Groupe relatif', () => {
    for (const groupe of [joker, relatif])
      for (const lecture of ['appartenance', 'percu'] as const)
        expect(vise(ciblePsy.groupe(groupe), etiquette([ordinaire]), lecture, OBS, cat), `${groupe} (${lecture})`).toBe(false);
  });

  it('jamais visée par un individu, fût-ce par son id', () => {
    expect(vise(ciblePsy.individu('lieu'), etiquette([ordinaire]), 'percu', OBS, cat)).toBe(false);
  });
});

describe('les lecteurs : déclencher lit le perçu, s’appliquer lit l’appartenance', () => {
  it('déclenchement d’un Trait ciblé (LDB 21 l.9) : un membre caché ne déclenche pas', () => {
    const obs = mk('o', { psychTraits: [{ type: animosite, cible: ciblePsy.groupe(groupeDuTrait) }] });
    expect(targetedTrigger(obs, [sourceCombattant(porteur('p', true))], cat)).toBeNull();
    expect(targetedTrigger(obs, [sourceCombattant(porteur('p', false))], cat)?.sourceId).toBe('p');
  });

  it('objet d’une Phobie en combat (LDB 21 l.87) : seul ce que l’on voit est une source de Peur', () => {
    const obs = mk('o', { psychTraits: [{ type: phobie, cible: ciblePsy.groupe(groupeDuTrait), indice: 1 }] });
    expect(targetCausedSourcesFor(obs, sourceCombattant(porteur('p', true)), cat)).toEqual([]);
    expect(targetCausedSourcesFor(obs, sourceCombattant(porteur('p', false)), cat)).not.toEqual([]);
  });

  it('+DR contre le groupe (LDB 21 l.41) : par appartenance, même caché', () => {
    const att = mk('a', { psychState: [{ type: haine, cible: ciblePsy.groupe(groupeDuTrait), active: true }] });
    expect(sommeDesModificateursDR(psychDRAdjust(att, porteur('p', true), cat))).toBe(1);
    expect(sommeDesModificateursDR(psychDRAdjust(att, mk('q'), cat))).toBe(0);
  });

  it('immunité « causée par ceux de ce groupe » (LDB 21 l.41) : par appartenance, même caché', () => {
    const self = mk('s', { psychState: [{ type: haine, cible: ciblePsy.groupe(groupeDuTrait), active: true }] });
    expect(psychImmuneToFrom(self, sourceCombattant(porteur('p', true)), 'peur', cat)).toBe(true);
    expect(psychImmuneToFrom(self, sourceCombattant(mk('q')), 'peur', cat)).toBe(false);
  });

  it('défendre les êtres aimés (LDB 21 l.75) : un aimé caché reste à défendre', () => {
    const self = mk('s', { psychState: [{ type: amour, cible: ciblePsy.groupe(groupeDuTrait), active: true }] });
    expect(refreshDefendedPsych(self, [self, porteur('p', true)], cat)).toBe(false);
    expect(self.psychState![0].active).toBe(true);
    expect(refreshDefendedPsych(self, [self], cat)).toBe(true);
  });

  it('Sans Peur (Ennemi) face à l’ennemi RENCONTRÉ (LDB 10 l.1047) : un membre caché n’ouvre pas le Test allégé', () => {
    const brave = mk('b', { talents: [{ talentId: talentBrave, spec: groupeDuTrait, times: 1 }] });
    expect(sansPeurVs(brave, sourceCombattant(porteur('p', false)), cat)).toBe(true);
    expect(sansPeurVs(brave, sourceCombattant(porteur('p', true)), cat)).toBe(false);
    expect(sansPeurVs(brave, sourceCombattant(mk('q')), cat)).toBe(false);
  });

  it('malus social « contenu » (LDB 21 l.19, l.48) : contre les Groupes que le Test décrit', () => {
    const tester = mk('t', { psychTraits: [{ type: animosite, cible: ciblePsy.groupe(groupeDuTrait) }] });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur([groupeDuTrait]), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(-20);
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur([]), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(0);
  });
});

describe('sousPeur : une seule définition, aucun défaut d’Indice (LDB 21 l.25)', () => {
  const peur = (o: Partial<PsychAffliction>): PsychAffliction => ({ type: 'peur', sourceId: 'x', ...o });

  it('sujet à la Peur tant qu’elle n’est pas surmontée, quel que soit l’Indice', () => {
    expect(sousPeur(peur({ indice: 0 }))).toBe(true);
    expect(sousPeur(peur({}))).toBe(true);
    expect(sousPeur(peur({ indice: 2, calmeDR: 1 }))).toBe(true);
    expect(sousPeur(peur({ indice: 2, calmeDR: 0, surmontee: true }))).toBe(false);
  });

  it('l’activité d’une Peur est `sousPeur` ; une autre affliction n’est pas « sous Peur »', () => {
    for (const p of [peur({ indice: 0 }), peur({ indice: 3, surmontee: true })]) expect(isAfflictionActive(p, cat)).toBe(sousPeur(p));
    expect(sousPeur({ type: 'haine', cible: ciblePsy.groupe(groupeDuTrait), active: true })).toBe(false);
  });

  it('la vue d’acteur des Conditions ne compte une Peur que sous `sousPeur`', () => {
    const vue = (psychState: PsychAffliction[]) => buildActorView(mk('v', { psychState }), cat)!.psych;
    expect(vue([peur({ indice: 1 })])).toEqual(['peur']);
    expect(vue([peur({ indice: 1, surmontee: true })])).toEqual([]);
  });

  it('`indiceDePeur` est le seul lecteur de l’Indice : une Peur sans Indice n’en a aucun (LDB 09 l.204 ; M1 de #6901)', () => {
    expect(indiceDePeur(peur({ indice: 3 }))).toBe(3);
    expect(indiceDePeur(peur({}))).toBeUndefined();
  });
});
