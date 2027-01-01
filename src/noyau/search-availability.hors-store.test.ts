/**
 * #57 — Recherche active de Disponibilité (LDB 59 l.50) : « passe une journée entière à effectuer des
 * achats et des Tests de Ragot ». `marchand.chercher` (marchand) consacre UNE JOURNÉE (avance l'horloge)
 * et jette un Test de Ragot du groupe ; sur un succès, un réassort FRAIS est tiré avec +10 % de
 * Disponibilité (LDB 59 l.50) — cumulable avec la Carrière cohérente jusqu'au plafond +20 %.
 */
import { programmerUnDocument } from './documentProgramme.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { availabilitySearchBonus } from '../engine/disponibilite';
import type { Combatant } from '../engine/types';
import { battleRng } from './battleRng';
import { cibleDuTest, evaluateTest } from '../engine/tests';

import { testeurPrevu } from './jetDeGroupe';
import { dataLabel } from '../data/schemas/dataLabel';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entreeDeCompte } from '../engine/journal';
import { emptyScene } from './monde/sceneNeuve';

/** Le marchand de la suite : un groupe d'objets de fixture, que seuls ses biens portent, limités ou rares pour que la Disponibilité se tire. */
const GROUPE = 'groupe-de-la-recherche';
const ARCHETYPE = 'marchand-de-la-recherche';
const source = { book: 'livre-de-base', page: 291 };
const BIENS = (['a', 'b', 'c', 'd'] as const).flatMap((x) => [[`${x}1`, 'limitee'], [`${x}2`, 'rare']] as const);
const LIVRE = {
  'weaponGroups.json': [{ id: GROUPE, type: 'weaponGroups', label: 'Groupe de la recherche', kind: 'inventory', source }],
  'trappings.json': BIENS.map(([x, availability]) => ({
    type: 'trappings', id: `bien-de-la-recherche-${x}`, label: x, accord: 'masculin', categorie: 'trapping', subType: { id: GROUPE }, qualities: [], availability,
    price: { gold: 0, silver: 1, brass: 0 }, source,
  })),
  'merchants.json': [{ id: ARCHETYPE, type: 'merchants', label: 'Marchand de la recherche', categorie: { subTypes: [GROUPE] }, resaleRate: 0.5, bargainSkill: 45 }],
};
/** Le catalogue du banc sous les règles `regles`, augmenté du marchand de la suite (`catalogueAvec`). */
const catalogueDuMarchand = (regles: Parameters<typeof catalogueDuBanc>[0] = {}) => catalogueAvec(LIVRE as never, catalogueDuBanc(regles).composition);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuMarchand() }); });

/** Héros doué en Ragot (Soc élevée) — le Test réussit tant que le d100 ≤ sa valeur. */
const gossiper = (soc: number): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', name: 'Colporteur', career: '', careerLevel: 1, items: [],
    skills: [{ id: 'ragot', advances: 20 }], talents: [],
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: soc },
    wounds: blessuresDeBase(10), conditions: [], weapons: [], armour: {},
  }) as unknown as Combatant);

const merchantScene = () => {
  const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: ARCHETYPE }, settlement: 'ville' } } as never);
  return sc;
};

beforeEach(() => banc.getState().ensemencerLeTirage(4));

describe('#57 — recherche active de Disponibilité (LDB 59 l.50)', () => {
  it('availabilitySearchBonus compte la journée de Ragot (+10, cumulable, plafond +20)', () => {
    expect(availabilitySearchBonus({ gossipDay: true })).toBe(10);
    expect(availabilitySearchBonus({ gossipDay: true, coherentCareer: true })).toBe(20);
  });

  it('avance l’horloge d’exactement une journée', () => {
    banc.setState({ party: [gossiper(90)], scene: merchantScene(), merchantStocks: {}, gameTime: 8 * 60 });
    banc.getState().ouvrirLeMarchand('pnj');
    const t0 = banc.getState().gameTime;
    banc.getState().fenetreChoisir('marchand', 'chercher', true);
    expect(banc.getState().gameTime).toBe(t0 + MINUTES_PER_DAY);
    expect(banc.getState().merchant).not.toBeNull(); // le marchand reste ouvert, stock rafraîchi
  });

  it('le document que cette journée ouvre retient le réassort jusqu’à sa fermeture (#4987)', () => {
    banc.setState({ party: [gossiper(90)], scene: merchantScene(), merchantStocks: {}, gameTime: 8 * 60 });
    banc.getState().ouvrirLeMarchand('pnj');
    const avant = banc.getState().merchant!.stock;
    programmerUnDocument(banc, 60);
    banc.getState().fenetreChoisir('marchand', 'chercher', true);
    expect([!!banc.getState().document, banc.getState().merchant!.stock]).toEqual([true, avant]);
    banc.getState().fenetreFermer('document');
    expect(banc.getState().merchant!.stock).not.toEqual(avant);
  });

  // Journal : l'entrée du jet (posée par le socle de cascade), puis la conséquence, qui ne redit pas le dé — jamais
  // « (Ragot dé) », où le dé se lit comme un niveau.
  it('le journal porte l’entrée de dé du Ragot, puis la journée aux marchés', () => {
    const h = { ...gossiper(90), label: 'Colporteur' } as Combatant;
    banc.setState({ party: [h], scene: merchantScene(), merchantStocks: {}, gameTime: 8 * 60, journal: [] });
    banc.getState().ouvrirLeMarchand('pnj');
    // Les entrées écrites, et non la fenêtre bornée du journal : le réassort y dit chaque bien tiré.
    const ecrites = capterLesEntrees(banc);
    const des = vi.spyOn(battleRng(), 'int');
    banc.getState().fenetreChoisir('marchand', 'chercher', true);
    const d100 = des.mock.calls.flatMap((args, i) => (args[0] === 1 && args[1] === 100 ? [des.mock.results[i].value as number] : []));
    des.mockRestore();
    expect(d100, 'un seul d100 : le Ragot').toHaveLength(1);
    const jet = evaluateTest(d100[0], cibleDuTest(testeurPrevu({ membres: [h] }, { skill: { id: 'ragot' }, characteristic: 'sociabilite' })!.value));
    expect(jet.success, 'témoin : le Ragot réussit').toBe(true);
    const journee = entreeDeCompte({ flux: 'marche', quoi: 'disponibilite', par: { id: h.id, nom: dataLabel(h.label) }, pct: 10 });
    const ordre = ecrites.flatMap((e) => (e.sorte === 'jet' && e.camp.nom === h.label && 'teste' in e.camp.sujet && e.camp.sujet.teste.skill?.id === 'ragot'
      && e.camp.roll === jet.roll && e.camp.cible === jet.target && e.camp.dr === jet.sl && e.reussi === jet.success
      ? ['ragot']
      : JSON.stringify(e) === JSON.stringify(journee) ? ['journee'] : []));
    expect(ordre, JSON.stringify(ecrites)).toEqual(['ragot', 'journee']);
  });

  it('Ragot réussi → réassort AVEC le bonus ; échoué → réassort SANS (stocks distincts)', () => {
    // Le stock est tiré par un seed dérivé de l'entité + période + bonus de recherche : réussite et échec
    // produisent des tirages DIFFÉRENTS (l'effort change le résultat). On isole les deux issues via la Soc :
    //  - Soc 99 → le Ragot réussit quasi toujours (bonus appliqué) ;
    //  - Soc 1  → le Ragot échoue quasi toujours (pas de bonus).
    const run = (soc: number) => {
      banc.getState().ensemencerLeTirage(4);
      banc.setState({ party: [gossiper(soc)], scene: merchantScene(), merchantStocks: {}, gameTime: 8 * 60 });
      banc.getState().ouvrirLeMarchand('pnj');
      banc.getState().fenetreChoisir('marchand', 'chercher', true);
      return banc.getState().merchant!.stock.map((l) => `${l.id}:${l.qty}`).sort().join('|');
    };
    const success = run(99);
    const failure = run(1);
    expect(success).not.toEqual(failure); // le bonus de recherche a bel et bien influé sur le réassort
  });

  it('Carrière cohérente par ID (marchand/receleur, LDB 59 l.50) décale le réassort — id STABLE, pas libellé', () => {
    const stockFor = (career: string) => {
      banc.getState().ensemencerLeTirage(4);
      const h = gossiper(30); (h as unknown as { career: string }).career = career;
      banc.setState({ party: [h], scene: merchantScene(), merchantStocks: {}, gameTime: 8 * 60 });
      banc.getState().ouvrirLeMarchand('pnj');
      return banc.getState().merchant!.stock.map((l) => `${l.id}:${l.qty}`).sort().join('|');
    };
    const marchand = stockFor('marchand'); // carrière cohérente (id) → +10 % de Disponibilité
    const roublard = stockFor('roublard'); // carrière NON cohérente → 0
    const libellePiege = stockFor('Marchand'); // un LIBELLÉ n'est pas un id → ne déclenche PLUS le bonus
    expect(marchand).not.toEqual(roublard); // l'id cohérent a bel et bien décalé le tirage
    expect(libellePiege).toEqual(roublard); // id-only : le libellé se comporte comme une carrière quelconque
  });

  it('système simplifié (pas de Test de Disponibilité) : recherche = no-op (rien à améliorer, pas de journée perdue)', () => {
    banc.recomposer(catalogueDuMarchand({ 'marche-mode': 'simplifie' }));
    banc.setState({ party: [gossiper(90)], scene: merchantScene(), merchantStocks: {}, gameTime: 8 * 60 });
    banc.getState().ouvrirLeMarchand('pnj');
    const t0 = banc.getState().gameTime;
    banc.getState().fenetreChoisir('marchand', 'chercher', true);
    expect(banc.getState().gameTime).toBe(t0); // pas de journée consommée : le marché simplifié ignore la Disponibilité
  });
});
