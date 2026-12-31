/** Voyageur aguerri : un Savoir de région au choix par Carrière, deux et à prix réduit quand elle en offre déjà un. LDB 11 l.204 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { CareerSlot } from './careerSlots';
import { combattantDeTest } from './combattantDeTest.testkit';
import { competenceEnCarriere, retenirLAjout } from './talentEffects';
import type { Combatant } from './types';

const VOYAGEUR = idDeFixture('talent', 'voyageur-de-fixture');
const CARRIERE = 'carriere-de-fixture';
const cat = catalogueAvec({
  'talents.json': [{ id: VOYAGEUR, type: 'talents', label: 'Voyageur', source: sourceDuCoeur('4e'), max: 1, test: null, passive: [{ op: 'grantCareerSkill', remise: 5, skill: { id: 'savoir', spec: 'region' } }] }],
} as never);
const voyageur = (): Combatant => combattantDeTest({ id: 'h', camp: 'groupe', talents: [{ talentId: VOYAGEUR, times: 1 }] });
const emplacement = (spec: string): CareerSlot => ({ key: `1:skill:0:${spec}`, niveau: 1, kind: 'skill', entry: spec, needsChoice: false, options: [{ label: 'Savoir', optionId: 'savoir', spec, wildcard: false }] });
/** Le statut et la remise de chaque Savoir de `specs` pour `h`, sa Carrière offrant ceux d'`offerts`. */
const lire = (h: Combatant, offerts: string[], ...specs: string[]) =>
  specs.map((spec) => { const { statut, remise } = competenceEnCarriere(h, offerts.map(emplacement), h.careerSlotChoices?.[CARRIERE] ?? {}, 'savoir', spec, cat); return [statut, remise]; });

describe('ajout d’une spécialisation générique à la Carrière', () => {
  it('la Carrière n’offre aucun Savoir de région : toute région s’ouvre, sans remise ; ni la générique, ni un Savoir qui n’en est pas une', () => {
    expect(lire(voyageur(), ['theologie'], 'altdorf', 'reikland', 'region', 'politique', 'theologie')).toEqual([['ajout', 0], ['ajout', 0], [null, 0], [null, 0], ['explicit', 0]]);
  });
  it('une fois la région choisie, la Carrière ne tient plus qu’elle ; une autre Carrière rouvre le choix', () => {
    const h = voyageur();
    retenirLAjout(h, CARRIERE, { id: 'savoir', spec: 'altdorf' }, cat);
    expect(lire(h, [], 'altdorf', 'ubersreik')).toEqual([['ajout', 0], [null, 0]]);
    expect(competenceEnCarriere(h, [], h.careerSlotChoices?.autre ?? {}, 'savoir', 'ubersreik', cat).statut).toBe('ajout');
  });
  it.each(['reikland', 'region'])('la Carrière offre Savoir (%s) : lui et une seule autre région, à 5 PX de moins', (offert) => {
    const h = voyageur();
    expect(lire(h, [offert], offert, 'altdorf', 'ubersreik')).toEqual([['explicit', 5], ['ajout', 5], ['ajout', 5]]);
    retenirLAjout(h, CARRIERE, { id: 'savoir', spec: 'altdorf' }, cat);
    expect(lire(h, [offert], offert, 'altdorf', 'ubersreik')).toEqual([['explicit', 5], ['ajout', 5], [null, 0]]);
  });
  it('la région retenue, la Carrière l’offre à son tour : une autre redevient libre', () => {
    const h = voyageur();
    retenirLAjout(h, CARRIERE, { id: 'savoir', spec: 'altdorf' }, cat);
    expect(lire(h, ['altdorf'], 'altdorf', 'ubersreik')).toEqual([['explicit', 5], ['ajout', 5]]);
  });
});
