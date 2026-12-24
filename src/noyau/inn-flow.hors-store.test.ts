import { describe, it, beforeEach, afterEach, expect } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { recueillirLesRumeurs } from './innFlow';
import { rumeursDePrix } from './rumeurs';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import type { Offre } from '../data/schemas/grammaire/offre';
import type { FormuleSansTirage } from '../engine/ops';
import { applierDe } from './cascade';
import { seedBattleRng } from './battleRng';
import { buildScene } from './mapSpec';
import type { CharKey, Combatant, Difficulty } from '../engine/types';
import type { WorldMap } from './worldMap';
import { stacks } from '../engine/conditions';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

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

const REGLE_DU_BANC = 'auberge-recueillir-informations-minutes';

/** L'offre de rumeurs de l'auberge du banc, au temps `minutes`, à la Difficulté `difficulty` d'un client. */
const informations = (minutes: FormuleSansTirage, difficulty?: Difficulty): Offre =>
  ({ id: 'informations', flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'rumeurs', ...(difficulty ? { difficulty } : {}) } }, temps: { minutes } });

function tavernMap(minutes: FormuleSansTirage, difficulty?: Difficulty): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [
      { id: lieuDeTest('A'), label: 'Auberge du Cerf', pos: { x: 0, y: 0 }, scene: { id: 'auberge-a' }, services: [{ id: etablissementDeTest('cerf'), kind: { id: 'auberge' }, offres: [informations(minutes, difficulty)] }] },
      { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'altdorf-b' }, taille: 4, richesse: 4, market: { produits: ['commerce-terre'] } },
    ],
    routes: [],
  };
}

const scene = () => buildScene({ id: 'auberge-a', label: 'Auberge du Cerf', desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

/** Le groupe à l'auberge du Cerf, dont l'offre de rumeurs prend `minutes`, l'écran du lieu ouvert. */
function launch(advances: number, seed: number, minutes: FormuleSansTirage = { rule: REGLE_DU_BANC }, difficulty?: Difficulty): void {
  seedBattleRng(seed);
  const g = get();
  g.fixerLeGroupe([hero(advances)]);
  g.chargerLeProjet({ scenes: [scene()], entryId: 'auberge-a', worldMap: tavernMap(minutes, difficulty), projet: null });
  set({ rumeurs: [], journal: [] });
  g.ouvrirLeLieu();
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

/** EDOC 08 l.133, l.151-153 ; #5477 */
describe('#352 — Recueillir des informations à l’auberge, par l’offre `informations` de l’établissement', () => {
  beforeEach(() => reglerLaPartie(REGLE_DU_BANC, 90));
  afterEach(() => retablirLaPartie(REGLE_DU_BANC));

  it('le Ragot se jette à la Difficulté du client, sinon à celle de l’Activité', () => {
    const jet = () => { get().prendreLOffre('cerf', 'informations'); return get().pendingCascade!.participants[0].difficulty; };
    launch(60, 7);
    const deLActivite = jet();
    expect(deLActivite).not.toBe('tresDifficile');
    launch(60, 7, 0, 'tresDifficile');
    expect(jet()).toBe('tresDifficile');
  });

  it('succès (Ragot élevé) : une rumeur ajoutée au board rumeurs, aucun Exténué, l’horloge avance du temps de la règle', () => {
    launch(60, 7);
    const before = get().gameTime;
    get().prendreLOffre('cerf', 'informations');
    drainCascade();
    expect(get().rumeurs.length).toBe(1);
    expect(rumeursDePrix(get())[0].placeId).toBe('B'); // AUTRE Lieu à `market`
    expect(stacks(get().party[0], 'extenue')).toBe(0);
    expect(get().gameTime).toBe(before + 90);
  });

  it('échec : aucune rumeur, Exténué octroyé, l’horloge avance du temps de la règle', () => {
    launch(0, 42);
    const before = get().gameTime;
    get().prendreLOffre('cerf', 'informations');
    drainCascade();
    expect(get().rumeurs.length).toBe(0);
    expect(stacks(get().party[0], 'extenue')).toBeGreaterThan(0);
    expect(get().gameTime).toBe(before + 90);
  });

  it('le temps est celui de l’offre seule : à `temps: { minutes: 0 }`, le Test joué, l’horloge ne bouge pas', () => {
    launch(60, 7, 0);
    const before = get().gameTime;
    get().prendreLOffre('cerf', 'informations');
    drainCascade();
    expect(get().rumeurs.length).toBe(1);
    expect(get().gameTime).toBe(before);
  });

  it('une offre à `temps: { minutes: <formule> }` avance de sa valeur évaluée', () => {
    launch(60, 7, { sum: [15, { times: { of: 2, factor: { rule: REGLE_DU_BANC } } }] });
    const before = get().gameTime;
    get().prendreLOffre('cerf', 'informations');
    drainCascade();
    expect(get().gameTime).toBe(before + 15 + 2 * 90);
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
}

function catalogueAuberge(offre: OffreDAubergeDuBanc, avecEnjeu = true): Catalogue {
  const refs = catalogueDeTest({});
  return catalogueDeTest({
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    'regles.json': LIVRE_DES_COMPETENCES['regles.json'],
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
  });
}

function sousCatalogue(catalogue: Catalogue): Banc['getState'] {
  return () => ({ ...get(), catalogue });
}

/** EDOC 08 l.133, l.151-153 */
describe('Recueillir des informations sous le Catalogue du jeu', () => {
  const offreA = {
    label: 'Nouvelles du guet', skillLabel: 'Tisser des liens', characteristic: 'sociabilite',
    difficulty: 'accessible', failExtenue: true,
  } as const;
  const offreB = {
    label: 'Nouvelles du marché', skillLabel: 'Recouper des récits', characteristic: 'intelligence',
    difficulty: 'complexe', failExtenue: false,
  } as const;
  const a = { offre: offreA, cat: catalogueAuberge(offreA), porteurId: 'h-artur', base: 34, target: 54 };
  const b = { offre: offreB, cat: catalogueAuberge(offreB), porteurId: 'h-lise', base: 66, target: 56 };

  it('monte le Test et applique son échec avec les valeurs de A, B, puis A, sans toucher l’horloge (l’offre la porte)', () => {
    const avant = dayIndex(get().gameTime) * MINUTES_PER_DAY + 8 * 60;
    for (const { offre, cat, porteurId, base, target } of [a, b, a]) {
      const party = [
        combattantDeTest({ id: 'h-artur', label: 'Artur', kind: 'heros', characteristics: { sociabilite: 34, intelligence: 15 } }),
        combattantDeTest({ id: 'h-lise', label: 'Lise', kind: 'heros', characteristics: { sociabilite: 24, intelligence: 66 } }),
      ];
      const porteur = party.find((c) => c.id === porteurId)!;
      set({ party, pendingCascade: null, gameTime: avant, worldMap: null, ...avecLaPosition(get(), null) });
      const lire = sousCatalogue(cat);
      recueillirLesRumeurs(lire, set, 'cerf');
      const step = get().pendingCascade?.participants[0];
      expect(step).toMatchObject({
        kind: 'rumeurDAuberge', actorId: porteur.id, difficulty: offre.difficulty,
        label: `${offre.label} (${offre.skillLabel})`, // le testeur se désigne : le libellé ne le nomme pas (#6561)
        rollLabel: offre.skillLabel, base, target, stake: { key: enjeu },
      });
      if (!step || !step.stake || !('key' in step.stake)) throw new Error('Enjeu d’auberge absent de la cascade');
      expect(texteDeLEnjeu(step.stake.key, cat)?.texte).toBe(`Enjeu de ${offre.label}`);

      const echec = { ...step, result: { roll: 98, target: step.target!, sl: drFixe(-3), success: verdictFixe(false), isDouble: false } };
      set({ pendingCascade: null });
      applierDe(step.kind)!(lire, set, echec, porteur, { steps: [echec], index: 0 });
      expect(get().gameTime).toBe(avant);
      expect(stacks(get().party.find((c) => c.id === porteur.id)!, 'extenue')).toBe(offre.failExtenue ? 1 : 0);
    }
  });

  it('laisse la fenêtre fermée si le Catalogue omet l’activité', () => {
    set({ party: [hero(0)], pendingCascade: null, worldMap: null, ...avecLaPosition(get(), null) });
    recueillirLesRumeurs(sousCatalogue(catalogueDeTest({})), set, 'cerf');
    expect(get().pendingCascade).toBeNull();
  });

  it('refuse l’ouverture si le Catalogue omet l’enjeu de l’activité déclarée', () => {
    set({ party: [hero(0)], pendingCascade: null, worldMap: null, ...avecLaPosition(get(), null) });
    expect(() => recueillirLesRumeurs(sousCatalogue(catalogueAuberge(offreA, false)), set, 'cerf'))
      .toThrow("stakeRef('activite/recueillir-informations')");
    expect(get().pendingCascade).toBeNull();
  });
});
