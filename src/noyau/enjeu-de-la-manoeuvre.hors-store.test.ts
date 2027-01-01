/**
 * L'enjeu d'une manœuvre de mêlée (`ManeuverData.stake`) se lit au jet qui la joue : l'étape de l'attaque, puis celle de la
 * défense qu'elle reçoit. LDB 85 l.41-43, l.237, l.387 ; AA 85 l.9, l.28. MyEdO/game#2617
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { poserLElan } from '../engine/elan';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { idDeLAttaque } from './attaque.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { openAttackCascade } from './combat/attaque';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { ouvrirLaDefense } from './defenseReactive.testkit';
import { PASSE } from './laissezPasser.testkit';
import type { AttaqueDue } from './pendings/attaque';
import { testScene } from '../scenes/scene.testkit';

const SOURCE = { book: 'LDB', page: 0 };
/** Les manœuvres de fixture, par id : leur sorte et leur enjeu. */
const MANOEUVRES = {
  'croc-de-test': ['morsure', 'Enjeu du croc.'],
  'queue-de-test': ['caudale', 'Enjeu de la queue.'],
  'corne-de-test': ['cornes', 'Enjeu de la corne.'],
  'bras-de-test': ['tentacules', 'Enjeu du bras.'],
  'masse-de-test': ['pietinement', 'Enjeu de la masse.'],
} as const;
const DECLAREE = 'botte-de-test';
const ENJEU_DECLARE = 'Enjeu de la botte.';
const fiche = { type: 'maneuvers', coutEnAvantage: 0, effects: [], rendu: null, source: SOURCE, stakeForm: 'descripteur' };
poserLeDataset('maneuvers', (livre) => [...livre,
  ...Object.entries(MANOEUVRES).map(([id, [kind, stake]]) => ({ ...fiche, id, label: id, kind, activation: 'free', stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', stake })),
  { ...fiche, id: DECLAREE, label: 'Botte', kind: 'technique', activation: 'action', ciblage: 'melee', stake: ENJEU_DECLARE, surLAttaque: { apres: 'engagement', acquisAdversesSuspendus: true } },
] as never);
poserLeDataset('traits', (livre) => [...livre,
  { id: 'fauve-de-test', type: 'traits', label: 'Fauve', grantsManeuvers: Object.keys(MANOEUVRES).map((id) => ({ id })), source: SOURCE },
  { id: 'escrime-de-test', type: 'traits', label: 'Escrime', grantsManeuvers: [{ id: DECLAREE }], source: SOURCE },
] as never);

let banc: Banc;
let H: Combatant;
let E: Combatant;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
  for (const c of [H, E]) { c.traits = [{ id: 'fauve-de-test', value: 5 }]; poserLElan(c, 5); }
  H.engagedWith = [E.id]; E.engagedWith = [H.id];
  g().ensemencerLeTirage(7);
});

/** L'enjeu de l'étape courante, dans la donnée ; `undefined` : elle n'en porte pas. */
const enjeu = (): string | undefined => {
  const { participants, cursor } = g().pendingCascade!;
  const { stake } = participants[cursor];
  return stake && 'key' in stake ? texteDeLEnjeu(stake.key, g().catalogue)?.texte : undefined;
};
const attaquer = (de: Combatant, sur: Combatant, plus: Partial<AttaqueDue> = {}): void =>
  openAttackCascade(g, banc.setState, { attackerId: de.id, targetId: sur.id, location: null, result: null, ...plus } as AttaqueDue, fixtureText('Attaque'), 'action/attaquer');
const DEFENSE = () => texteDeLEnjeu(stakeRef('flux', 'defense-opposee', undefined, g().catalogue).key, g().catalogue)!.texte!;
const TABLE = Object.entries(MANOEUVRES).map(([id, [, stake]]) => [id, stake] as const);

describe('l’enjeu de la manœuvre jouée', () => {
  it.each(TABLE)('%s : à l’attaque du héros', (freeManeuverId, attendu) => {
    attaquer(H, E, { freeManeuverId });
    expect(enjeu()).toBe(attendu);
  });

  it.each(TABLE)('%s : à la défense contre l’attaque du geste', (freeManeuverId, attendu) => {
    attaquer(E, H, { freeManeuverId });
    expect(g().pendingCascade!.participants[g().pendingCascade!.cursor].kind, 'chemin : la défense du héros').toBe('jetDeDefense');
    expect(enjeu()).toBe(attendu);
  });

  it.each(TABLE)('%s : à la défense contre le coup de la machine', (id, attendu) => {
    expect(ouvrirLaDefense(g, banc.setState, E, H, E.weapons[0], { passe: PASSE, manoeuvre: { id } }), 'chemin : la fenêtre s’ouvre').toBe(true);
    expect(enjeu()).toBe(attendu);
  });

  it('un coup sans manœuvre : aucun enjeu à l’attaque, celui de la défense en face', () => {
    attaquer(H, E);
    expect(enjeu()).toBeUndefined();
    banc.setState({ pendingCascade: null });
    attaquer(E, H);
    expect(enjeu()).toBe(DEFENSE());
  });

  it('une gratuite qu’aucune manœuvre ne porte garde l’enjeu de la défense', () => {
    ouvrirLaDefense(g, banc.setState, E, H, E.weapons[0], { passe: PASSE, manoeuvre: { id: 'un-talent' } });
    expect(enjeu()).toBe(DEFENSE());
  });

  it('la manœuvre déclarée avant le jet dit son enjeu, retirée elle l’emporte', () => {
    applyOps(H, [{ op: 'grantTrait', trait: { id: 'escrime-de-test' }, pourLaProchaineAventure: 'pendant' }], { idNeuf: idsDeTest, caster: H, auteurId: null, catalogue: g().catalogue });
    H.engagesDuRoundPasse = [E.id];
    attaquer(H, E);
    const regler = (on: boolean) => { g().jetRegler('cascade', 'manoeuvre', on, idDeLAttaque(g())); return enjeu(); };
    expect(regler(true)).toBe(ENJEU_DECLARE);
    expect(regler(false)).toBeUndefined();
  });
});
