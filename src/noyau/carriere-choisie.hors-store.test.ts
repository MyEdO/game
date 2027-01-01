/**
 * LA CARRIÈRE CHOISIE (voie A, MyEdO/game#6002) : une carrière hors de toute table d'espèce s'ouvre au choix des espèces
 * que ses `races` portent, se ferme sans `races` (`carriereOuverteA`) ; le recrutement d'une compagnie et le changement de
 * carrière lisent ce même prédicat, et la recrue naît avec le Talent de carrière que vise le niveau 1 de son plan.
 * LDB 05 l.208, l.310-312, LDB 06 l.219 ; CRB 013 l.7 ; CRB 048 l.72 ; LDB 10 l.711
 *
 * Carrières, niveaux et plans DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { contexteDeChangement } from './depenseDePx';
import { refusDuProfil, type ProfilDeCompagnie, type RecrueDuProfil } from './profilsDeCompagnie';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { choixDeSorts } from '../engine/sortsDuPnj';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { especesOffertes, newDraft } from './creation/tiragesDuBrouillon';
import type { Livre } from '../data/schemas/catalogue/composition';

const CHOISIE = 'carriere-choisie-de-fixture';
const FERMEE = 'carriere-fermee-de-fixture';
const PLAN_DU_MAGE = 'plan-du-mage-de-fixture';
const PLAN_DU_TIREUR = 'plan-du-tireur-de-fixture';
const PLAN_DU_GUERRIER = 'plan-du-guerrier-de-fixture';
/** L'espèce de fixture humaine née Guerrier né (Maxi 1), que la recrue fixe. */
const GUERRIERS = 'guerriers-nes-de-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
/** Les Talents du niveau 1 de `CHOISIE`, le premier celui que prend le défaut de la création. */
const TALENTS = (['guerrier-ne', 'infatigable', 'magie-mineure', 'tireur-de-precision'] as const).map((id) => ({ id }));
/** Les sorts de Magie mineure que vise le niveau 1 des plans, hors des premiers que prend le défaut de la création. */
const SORTS_DU_PLAN = (['eblouissant', 'choc'] as const).map((id) => ({ id }));
const COMPETENCES = (['athletisme', 'calme', 'escalade', 'esquive', 'resistance', 'intuition', 'perception', 'charme'] as const).map((id) => ({ id }));

const CATALOGUE = catalogueAvec({
  'careers.json': [
    { id: CHOISIE, type: 'careers', label: 'Carrière choisie', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: SOURCE, races: ['humain'] },
    { id: FERMEE, type: 'careers', label: 'Carrière fermée', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: SOURCE },
  ],
  'careerLevels.json': ([CHOISIE, FERMEE] as const).flatMap((career) => ([
    [1, ['capacite-de-combat', 'endurance', 'force-mentale']], [2, ['capacite-de-tir']], [3, ['initiative']], [4, ['sociabilite']],
  ] as const).map(([level, characteristics]) => ({
    id: `${career}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: SOURCE, carriere: { id: career }, niveau: level,
    skills: level === 1 ? COMPETENCES : [], talents: level === 1 ? TALENTS : [], characteristics, statut: { tier: 'argent', standing: level }, trappings: [],
  }))),
  'plans-de-carriere.json': ([[PLAN_DU_MAGE, ['magie-mineure']], [PLAN_DU_TIREUR, ['tireur-de-precision']], [PLAN_DU_GUERRIER, ['guerrier-ne', 'infatigable']]] as const).map(([id, talents]) => ({
    id, type: 'plans-de-carriere', label: id, maison: 'plan de test', carriere: { id: CHOISIE },
    talents: { 1: talents.map((t) => ({ id: t })) }, spells: { 1: SORTS_DU_PLAN }, skills: {}, characteristics: { 1: ['endurance'] }, equipement: {},
  })),
  'species.json': [{
    id: GUERRIERS, type: 'species', label: 'Guerriers nés', source: SOURCE, refChar: { id: 'humain' }, refCareer: { id: 'humain' },
    movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [{ id: 'guerrier-ne' }], grantGroups: [],
    baseChar: { 'capacite-de-combat': 20, 'capacite-de-tir': 20, force: 20, endurance: 20, initiative: 20, agilite: 20,
      dexterite: 20, intelligence: 20, 'force-mentale': 20, sociabilite: 20 },
  }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

const PERIODE = 60;
const recrue = (carriere: string, plan?: string, espece?: string): RecrueDuProfil<Livre> => ({
  carriere, ...(plan ? { plan } : {}), ...(espece ? { espece } : {}), budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } },
} as never);
const profil = (r: RecrueDuProfil<Livre>): ProfilDeCompagnie<Livre> => ({ effectif: 1, recrues: [r], periode: PERIODE, recompense: { bareme: 'seance/bonne' } });

/** Le membre que la compagnie « Bande » de profil `p` engage à sa première période, sous la graine `graine`. */
function engage(p: ProfilDeCompagnie<Livre>, graine = 1) {
  const banc = ouvrirLeBanc({ graine, catalogue: CATALOGUE, etat: { profilsDeCompagnie: { bande: p } } });
  const g = banc.getState;
  g().creerLaCompagnie('Bande', 'bande');
  const id = g().compagnies[g().compagnies.length - 1].id;
  g().avancerLeTemps(PERIODE);
  return effectifDeLaCompagnie(g(), id);
}

const race = (espece: string | undefined) => entreeDe('species', espece, CATALOGUE)?.refChar.id;

describe('la carrière choisie hors table (voie A)', () => {
  it('une carrière hors table que ses `races` ouvrent se recrute : profil admis, espèce tirée parmi celles qu’elle admet', () => {
    expect(refusDuProfil(profil(recrue(CHOISIE)), CATALOGUE, null)).toBeNull();
    const especes = [1, 2, 3, 4, 5].flatMap((graine) => engage(profil(recrue(CHOISIE)), graine).map((h) => [h.career, race(h.species)]));
    expect(especes).toEqual(Array.from({ length: 5 }, () => [CHOISIE, 'humain']));
    expect(especesOffertes(newDraft(1, CATALOGUE), CATALOGUE).some((e) => e.refChar.id !== 'humain'), 'des espèces non humaines sont offertes').toBe(true);
  });

  it('une carrière hors table sans `races` est fermée à toute espèce : le profil est refusé', () => {
    expect(refusDuProfil(profil(recrue(FERMEE)), CATALOGUE, null)).toEqual({ motif: 'aucuneEspece', carriere: { id: 'carriere-fermee-de-fixture' } });
  });

  it('le changement de carrière lit le même prédicat : fermé hors table sans `races`, ou à une race que ses `races` excluent', () => {
    const humain = combattantDeTest({ species: 'humains-reiklander', career: 'soldat' });
    const nain = combattantDeTest({ species: 'nains', career: 'soldat' });
    expect(contexteDeChangement(humain, CHOISIE, 1, true, CATALOGUE).especeFermee).toBe(false);
    expect(contexteDeChangement(nain, CHOISIE, 1, true, CATALOGUE).especeFermee).toBe(true);
    expect(contexteDeChangement(humain, FERMEE, 1, true, CATALOGUE).especeFermee).toBe(true);
  });

  it('la recrue à plan naît avec le Talent de carrière que vise le niveau 1 de son plan ; Magie mineure, avec ses sorts (LDB 06 l.219 ; LDB 10 l.711)', () => {
    const [tireur] = engage(profil(recrue(CHOISIE, PLAN_DU_TIREUR)));
    expect(tireur.talents.map((t) => t.talentId)).toContain('tireur-de-precision');
    const [mage] = engage(profil(recrue(CHOISIE, PLAN_DU_MAGE)));
    expect(mage.talents.map((t) => t.talentId)).toContain('magie-mineure');
    expect(mage.spells?.length ?? 0).toBeGreaterThan(0);
  });

  it('la recrue dont l’espèce porte déjà au Maxi le premier Talent que vise son plan naît avec le suivant (LDB 06 l.219 ; LDB 10 l.18)', () => {
    const membres = engage(profil(recrue(CHOISIE, PLAN_DU_GUERRIER, GUERRIERS)));
    expect(membres.map((h) => [h.species, h.talents.filter((t) => ['guerrier-ne', 'infatigable'].includes(t.talentId)).map((t) => [t.talentId, t.times ?? 1])]))
      .toEqual([[GUERRIERS, [['guerrier-ne', 1], ['infatigable', 1]]]]);
  });

  it('la recrue à plan naît avec les sorts de Magie mineure que vise le niveau 1 de son plan, le quota complété (LDB 10 l.711)', () => {
    const [mage] = engage(profil(recrue(CHOISIE, PLAN_DU_MAGE)));
    const sorts = mage.spells ?? [];
    expect(sorts.slice(0, SORTS_DU_PLAN.length)).toEqual(SORTS_DU_PLAN.map(({ id }) => id));
    expect(sorts).toHaveLength(choixDeSorts(mage, sorts, CATALOGUE)[0].quota);
  });
});
