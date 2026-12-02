import { describe, it, beforeEach, expect } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { recueillirLesRumeurs, innGatherInfoMinutes } from './innFlow';
import { applierDe } from './cascade';
import { seedBattleRng } from './battleRng';
import { buildScene } from './mapSpec';
import type { CharKey, Combatant, Difficulty } from '../engine/types';
import type { WorldMap } from './worldMap';
import { stacks } from '../engine/conditions';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function hero(advances: number): Combatant {
  return combattantDeTest({
    id: 'h-artur', label: 'Artur', kind: 'heros',
    characteristics: { sociabilite: 20 },
    skills: [{ id: 'ragot', characteristic: 'sociabilite', advances }],
  });
}

function tavernMap(): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [
      { id: lieuDeTest('A'), label: 'Auberge du Cerf', pos: { x: 0, y: 0 }, scene: { id: 'auberge-a' }, services: [{ id: etablissementDeTest('cerf'), kind: { id: 'auberge' } }] },
      { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'altdorf-b' }, taille: 4, richesse: 4, market: { produits: ['commerce-terre'] } },
    ],
    routes: [],
  };
}

const scene = () => buildScene({ id: 'auberge-a', label: 'Auberge du Cerf', desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

function launch(advances: number, seed: number): void {
  seedBattleRng(seed);
  const g = get();
  g.fixerLeGroupe([hero(advances)]);
  g.chargerLeProjet({ scenes: [scene()], entryId: 'auberge-a', worldMap: tavernMap(), projet: null });
  set({ tradeRumours: [], journal: [] });
}

/** Draine la cascade influençable ouverte par `openRoll` (héros piloté-humain → modale, #274). */
function drainCascade(): void {
  let n = 0;
  while (get().pendingCascade && n++ < 20) {
    const p = get().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur && cur.target != null && !cur.result) get().jetLancer('cascade', cur.id);
    else get().jetValider('cascade');
  }
}

describe('#352 — Recueillir des informations à l’auberge (activité canonique, contexte étendu)', () => {
  it('succès (Ragot élevé) : une rumeur ajoutée au board tradeRumours, aucun Exténué, l’horloge avance', () => {
    launch(60, 7);
    const before = get().gameTime;
    recueillirLesRumeurs(get, set, 'cerf');
    drainCascade();
    expect(get().tradeRumours.length).toBe(1);
    expect(get().tradeRumours[0].placeId).toBe('B'); // AUTRE Lieu à `market`
    expect(stacks(get().party[0], 'extenue')).toBe(0);
    expect(get().gameTime).toBe(before + innGatherInfoMinutes(get().catalogue));
  });

  it('échec : aucune rumeur, Exténué octroyé et horloge avancée', () => {
    launch(0, 42);
    const before = get().gameTime;
    recueillirLesRumeurs(get, set, 'cerf');
    drainCascade();
    expect(get().tradeRumours.length).toBe(0);
    expect(stacks(get().party[0], 'extenue')).toBeGreaterThan(0);
    expect(get().gameTime).toBe(before + innGatherInfoMinutes(get().catalogue));
  });
});

const activite = 'recueillir-informations';
const competence = 'ragot';
const enjeu = { dataset: 'activite', kind: activite } as const;
const source = { book: 'livre-du-banc', page: 1 } as const;

interface OffreDAubergeDuBanc {
  label: string;
  skillLabel: string;
  characteristic: CharKey;
  difficulty: Difficulty;
  failExtenue: boolean;
  minutes: number;
}

function catalogueAuberge(offre: OffreDAubergeDuBanc, avecEnjeu = true): Catalogue {
  const refs = catalogueDeTest({});
  return catalogueDeTest({
    'skills.json': [{
      id: competence, type: 'skills', label: offre.skillLabel, desc: 'Compétence du banc',
      characteristic: offre.characteristic, acces: 'base', source,
    }],
    'etats.json': [{
      id: 'extenue', type: 'etats', label: 'Exténué', desc: 'État du banc', marqueCouleur: '#8a8aa0', source,
    }],
    'activities.json': [{
      id: activite, type: 'activities', label: offre.label, contexts: ['auberge'], icon: 'expedition/rumeurs', source,
      tests: [{ skill: { id: idDeFixtureSousCatalogue('skill', competence, undefined, refs) }, difficulty: offre.difficulty }],
      failExtenue: offre.failExtenue,
      ...(avecEnjeu ? { stake: `Enjeu de ${offre.label}`, stakeForm: 'descripteur' as const } : {}),
    }],
    'reglesOptionnelles.json': [{
      id: 'auberge-recueillir-informations-minutes', type: 'reglesOptionnelles', label: 'Durée du banc',
      ref: 'EDOC 08 l.151-153', group: 'Activités', kind: 'param', default: offre.minutes, min: 30, max: 480,
    }],
  });
}

function sousCatalogue(catalogue: Catalogue): Banc['getState'] {
  return () => ({ ...get(), catalogue });
}

/** EDOC 08 l.133, l.151-153 */
describe('Recueillir des informations sous le Catalogue du jeu', () => {
  const offreA = {
    label: 'Nouvelles du guet', skillLabel: 'Tisser des liens', characteristic: 'sociabilite',
    difficulty: 'accessible', failExtenue: true, minutes: 30,
  } as const;
  const offreB = {
    label: 'Nouvelles du marché', skillLabel: 'Recouper des récits', characteristic: 'intelligence',
    difficulty: 'complexe', failExtenue: false, minutes: 60,
  } as const;
  const a = { offre: offreA, cat: catalogueAuberge(offreA), porteurId: 'h-artur', base: 34, target: 54 };
  const b = { offre: offreB, cat: catalogueAuberge(offreB), porteurId: 'h-lise', base: 66, target: 56 };

  it('monte le Test et applique son échec avec les valeurs de A, B, puis A', () => {
    const avant = dayIndex(get().gameTime) * MINUTES_PER_DAY + 8 * 60;
    for (const { offre, cat, porteurId, base, target } of [a, b, a]) {
      const party = [
        combattantDeTest({ id: 'h-artur', label: 'Artur', kind: 'heros', characteristics: { sociabilite: 34, intelligence: 15 } }),
        combattantDeTest({ id: 'h-lise', label: 'Lise', kind: 'heros', characteristics: { sociabilite: 24, intelligence: 66 } }),
      ];
      const porteur = party.find((c) => c.id === porteurId)!;
      set({ party, pendingCascade: null, gameTime: avant, worldMap: null, ...avecLaPosition(get(), null) });
      const lire = sousCatalogue(cat);
      recueillirLesRumeurs(lire, set);
      const step = get().pendingCascade?.participants[0];
      expect(step).toMatchObject({
        kind: 'rumeurDAuberge', actorId: porteur.id, difficulty: offre.difficulty,
        label: `${porteur.label} — ${offre.label} (${offre.skillLabel})`,
        rollLabel: offre.skillLabel, base, target, stake: { key: enjeu },
      });
      if (!step || !step.stake || !('key' in step.stake)) throw new Error('Enjeu d’auberge absent de la cascade');
      expect(texteDeLEnjeu(step.stake.key, cat)?.texte).toBe(`Enjeu de ${offre.label}`);

      const echec = { ...step, result: { roll: 98, target: step.target!, sl: -3, success: false, isDouble: false } };
      set({ pendingCascade: null });
      applierDe(step.kind)!(lire, set, echec, porteur, { steps: [echec], index: 0 });
      expect(get().gameTime).toBe(avant + offre.minutes);
      expect(stacks(get().party.find((c) => c.id === porteur.id)!, 'extenue')).toBe(offre.failExtenue ? 1 : 0);
    }
  });

  it('laisse la fenêtre fermée si le Catalogue omet l’activité', () => {
    set({ party: [hero(0)], pendingCascade: null, worldMap: null, ...avecLaPosition(get(), null) });
    recueillirLesRumeurs(sousCatalogue(catalogueDeTest({})), set);
    expect(get().pendingCascade).toBeNull();
  });

  it('refuse l’ouverture si le Catalogue omet l’enjeu de l’activité déclarée', () => {
    set({ party: [hero(0)], pendingCascade: null, worldMap: null, ...avecLaPosition(get(), null) });
    expect(() => recueillirLesRumeurs(sousCatalogue(catalogueAuberge(offreA, false)), set))
      .toThrow("stakeRef('activite/recueillir-informations')");
    expect(get().pendingCascade).toBeNull();
  });
});
