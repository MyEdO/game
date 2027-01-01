import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { bestSkilledOption, peutTenter } from './skills';
import { candidatsDuGroupe } from './testDeGroupe';
import { incantationArcane } from './canauxDeMagie';
import { knowsCastingSkill } from './magic';
import { crewRoleValue } from './crewMorale';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { propulsionsDuNavire } from './shipBuild';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { humanizeRefus } from '../noyau/codex/refus';

/** Compétence de Navigation d'une Cogue (`propulsionsDuNavire`, MDG 60 l.8-9). */
const NAVIGATION = propulsionsDuNavire('cogue', undefined, 'maritime', catalogueDuProcessus())[0].competence;

/** Qui peut TENTER un Test actif (LDB 09 l.30, LDB 16 l.113) : la porte du Test de groupe `candidatsDuGroupe` et le
 *  Soutien `soutienDetail` la lisent, ainsi que les consommateurs qui passent un groupe d'UN seul acteur. */
function hero(id: string, soc: number, opts: { ragot?: number; evaluation?: number; voile?: number; inconscient?: boolean } = {}): Combatant {
  const skills = [
    ...(opts.ragot != null ? [{ id: 'ragot', characteristic: 'sociabilite', advances: opts.ragot }] : []),
    ...(opts.evaluation != null ? [{ id: 'evaluation', characteristic: 'intelligence', advances: opts.evaluation }] : []),
    ...(opts.voile != null ? [{ id: 'voile', characteristic: 'agilite', advances: opts.voile }] : []),
  ];
  return blessuresSurLeProfil({
    id, label: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: soc, 'force-mentale': 30, sociabilite: soc },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), movement: 4,
    conditions: opts.inconscient ? [{ id: 'inconscient', value: 1 }] : [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills, talents: [],
  }) as unknown as Combatant;
}

describe('peutTenter — l\'élection du meneur et le Soutien', () => {
  it('meneur Inconscient : le Test est mené par le suivant, et l\'Inconscient ne le soutient pas (LDB 16 l.113)', () => {
    const ko = hero('ko', 60, { ragot: 10, inconscient: true });
    const second = hero('second', 45, { ragot: 5 });
    const tiers = hero('tiers', 30, { ragot: 5 });
    const g = candidatsDuGroupe([ko, second, tiers], { skill: { id: 'ragot' } });
    expect(g?.candidats.map((c) => c.actor.id)).toEqual(['second', 'tiers']);
    expect(g?.propose.support?.ids).toEqual(['tiers']);
  });

  it('Compétence Avancée sans Augmentation : personne ne la tente (LDB 09 l.30)', () => {
    const fort = hero('fort', 70, { evaluation: 0 });
    const forme = hero('forme', 30, { evaluation: 5 });
    expect(candidatsDuGroupe([fort], { skill: { id: 'evaluation' } })).toBeNull();
    expect(candidatsDuGroupe([fort, forme], { skill: { id: 'evaluation' } })?.candidats.map((c) => c.actor.id)).toEqual(['forme']);
  });
});

describe('option `tenter` du Test de groupe : qui mène ou jette seul, sans toucher au Soutien', () => {
  it('le porteur du Trait Lanceur de Sorts et l’héritier d’une Compétence de Base tentent Langue (Magick) sans la soutenir ; l’Inconscient reste exclu (LDB 85 l.205-207 ; LDB 12 l.195 ; LDB 16 l.113)', () => {
    // https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717 ; héros porteur du Trait :
    // https://github.com/MyEdO/game/issues/6039#issuecomment-7603707970
    const LANCEUR_DE_SORTS = 'lanceur-de-sorts-de-test';
    const cat = catalogueAvec({ 'traits.json': [{
      id: LANCEUR_DE_SORTS, type: 'traits', label: 'Lanceur de Sorts de test', source: { book: 'livre-de-base', page: 340 }, capabilities: { spellcaster: true },
    }] });
    const langueMagick = incantationArcane().skill;
    const meneur = { ...hero('meneur', 50), skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] } as Combatant;
    const trait = { ...hero('trait', 40), traits: [{ id: LANCEUR_DE_SORTS }] } as Combatant;
    const effet = { ...hero('effet', 40), activeEffects: [{ label: 'effet', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'competenceDeBase', skill: { id: 'langue' } }] }] } as Combatant;
    const ko = { ...hero('ko', 70, { inconscient: true }), traits: [{ id: LANCEUR_DE_SORTS }] } as Combatant;
    const g = candidatsDuGroupe([meneur, trait, effet, ko], { skill: langueMagick, characteristic: 'intelligence' }, { tenter: (c) => knowsCastingSkill(c, langueMagick, cat) });
    expect(g?.candidats.map((c) => [c.actor.id, c.eligibles.map((a) => a.id)])).toEqual([['meneur', []], ['trait', ['meneur']], ['effet', ['meneur']]]);
  });
});

describe('peutTenter — consommateurs sur un groupe d\'UN seul acteur', () => {
  it('crewRoleValue (crewMorale) : un marin Inconscient à son poste ne fournit aucune valeur, il porte son refus nommé', () => {
    const mousse = entreeDe('crewRoles', 'mousse', catalogueDuProcessus())!;
    const debout = crewRoleValue(hero('m', 30, { voile: 20 }), mousse, NAVIGATION);
    expect(debout.value).toBeGreaterThan(0);
    expect(debout.refus).toBeUndefined();
    const ko = crewRoleValue(hero('m', 30, { voile: 20, inconscient: true }), mousse, NAVIGATION);
    expect(ko.value).toBeUndefined();
    expect(humanizeRefus(ko.refus!)).toBe('m ne peut pas tenter le Test de Voile (Cogue).');
  });

  it('bestSkilledOption (Tests) : un acteur Inconscient n\'obtient aucune option tentable', () => {
    const opts = [{ id: 'a', tests: [{ skill: { id: 'ragot' } }] }];
    expect(bestSkilledOption(hero('h', 40, { ragot: 5 }), opts, (o) => o.tests)?.value).toBeGreaterThan(0);
    expect(bestSkilledOption(hero('h', 40, { ragot: 5, inconscient: true }), opts, (o) => o.tests)).toBeNull();
  });
});

describe('peutTenter — Compétence groupée aux Spécialisations sœurs de Base (LDB 09 l.569)', () => {
  const avec = (h: Combatant, id: string, spec: string, advances: number): Combatant =>
    ({ ...h, skills: [...h.skills, { id, spec, characteristic: 'agilite', advances }] }) as Combatant;

  it('Voile (Caravelle) augmentée : Voile (Cogue) se tente, de Base — Caractéristique seule, sans les Augmentations de la sœur', () => {
    const marin = avec(hero('marin', 30), 'voile', 'caravelle', 15);
    expect(peutTenter(marin, { skill: { id: 'voile', spec: 'cogue' } })).toBe(true);
    expect(candidatsDuGroupe([marin], { skill: { id: 'voile', spec: 'cogue' } })?.propose.valeur).toBe(30);
    expect(candidatsDuGroupe([marin], { skill: { id: 'voile', spec: 'caravelle' } })?.propose.valeur).toBe(45);
  });

  it('sans aucune Spécialisation de Voile augmentée, aucune ne se tente', () => {
    expect(peutTenter(hero('terrien', 30), { skill: { id: 'voile', spec: 'cogue' } })).toBe(false);
    expect(peutTenter(avec(hero('novice', 30), 'voile', 'caravelle', 0), { skill: { id: 'voile', spec: 'cogue' } })).toBe(false);
  });

  it('une Groupée Avancée SANS la clause garde ses Spécialisations étanches : Langue (Bretonnien) ne rend pas Langue (Bataille) tentable', () => {
    const polyglotte = avec(hero('polyglotte', 30), 'langue', 'bretonnien', 10);
    expect(peutTenter(polyglotte, { skill: { id: 'langue', spec: 'bretonnien' } })).toBe(true);
    expect(peutTenter(polyglotte, { skill: { id: 'langue', spec: 'bataille' } })).toBe(false);
  });
});
