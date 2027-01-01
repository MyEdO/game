/**
 * LA MUTATION À L'ENTRÉE D'UN NIVEAU DE CARRIÈRE (MyEdO/game#6002) : une carrière qui la déclare
 * (`mutationALEntreeDeNiveau`) ouvre, à chaque Niveau atteint pour la première fois (`careerHistory`), un dé de monde de
 * sa chance ; sa réussite ouvre la séquence de mutation, débit de Points compris, la table physique prise à sa colonne.
 * Un héros né de la création joue ce dé pour chaque Niveau qu'il a atteint. EDOC 095 l.13 ; LDB 19 l.76 ; MSRC 60 l.29
 *
 * Carrières et niveaux DÉCLARÉS par la suite.
 */
import { tableTotale } from '../lib/tableTotale';
import { describe, expect, it } from 'vitest';
import { battleRng, poserBattleRng } from './battleRng';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { testScene } from '../scenes/scene.testkit';
import { porteurParId } from './monde/combatants';
import { MUTATION_DE_CARRIERE } from './corruptionFlow';
import { stepReady } from './jetDeLEtape';
import { modalOwnerOf } from './modalArbiter';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bonus, effectiveChar } from '../engine/characteristics';
import { skillCharacteristicById } from '../engine/character';
import { newDraft, withCareer, withSpecies } from './creation/tiragesDuBrouillon';
import { brouillonAuxJets } from './creation/remplir.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';

const CULTE = 'carriere-a-mutation-de-fixture';
const SANS = 'carriere-sans-mutation-de-fixture';
const HUMAIN = 'humains-reiklander';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const TALENTS = (['guerrier-ne', 'infatigable', 'magie-mineure', 'tireur-de-precision'] as const).map((id) => ({ id }));
const COMPETENCES = (['athletisme', 'calme', 'escalade', 'esquive', 'resistance', 'intuition', 'perception', 'charme'] as const).map((id) => ({ id }));
const CARACTERISTIQUES_DU_N1 = ['capacite-de-combat', 'endurance', 'force-mentale'] as const;

const CATALOGUE = catalogueAvec({
  'careers.json': [
    { id: CULTE, type: 'careers', label: 'Carrière à mutation', desc: 'Carrière de fixture.', class: { id: 'lettres' }, source: SOURCE, races: ['humain'],
      mutationALEntreeDeNiveau: { chance: 50, colonnes: { physique: 'tzeentch' } } },
    { id: SANS, type: 'careers', label: 'Carrière sans mutation', desc: 'Carrière de fixture.', class: { id: 'lettres' }, source: SOURCE, races: ['humain'] },
  ],
  'careerLevels.json': ([CULTE, SANS] as const).flatMap((career) => ([
    [1, CARACTERISTIQUES_DU_N1], [2, ['capacite-de-tir']], [3, ['initiative']],
  ] as const).map(([level, characteristics]) => ({
    id: `${career}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: SOURCE, carriere: { id: career }, niveau: level,
    skills: level === 1 ? COMPETENCES : [], talents: level === 1 ? TALENTS : [], characteristics, statut: { tier: 'argent', standing: level }, trappings: [],
  }))),
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** Le banc d'un héros seul, de la carrière `career` au Niveau 1 complété (LDB 07 l.124), 6 Points de Corruption, l'historique
 *  `careerHistory`. */
function bancDuHeros(career: string, careerHistory?: Record<string, number>): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const h = combattantDeTest({
    id: 'h', camp: 'groupe', species: HUMAIN, career, careerLevel: 1, xp: 1000, ...(careerHistory ? { careerHistory } : {}),
    charAdvances: tableTotale(CARACTERISTIQUES_DU_N1, () => 5),
    skills: COMPETENCES.map(({ id }) => ({ id, characteristic: skillCharacteristicById(id, CATALOGUE), advances: 5 })), talents: [{ talentId: 'infatigable', times: 1 }],
  });
  h.corruption = 6;
  banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [] });
  return banc;
}

/** Le dé de mutation de carrière posé à `de`, la nature à la première rangée physique de l'espèce ; les autres dés lancés. */
const pose = (de: number): PoseDe => (etape) => {
  if (etape.kind === MUTATION_DE_CARRIERE) return de;
  if (etape.kind === 'mutationNature' && !etape.table?.result) return natureDeMutationDe(HUMAIN, CATALOGUE).entries.find((e) => e.id === 'physique')!.min;
  return undefined;
};

const genres = (etapes: readonly CascadeStep[]) => etapes.map((e) => e.kind);
const heros = (banc: Banc): Combatant => banc.getState().party[0];

describe('la mutation à l’entrée d’un Niveau de carrière (EDOC 095 l.13)', () => {
  it('le dé réussi ouvre la séquence de mutation : Points débités, table physique à la colonne de la carrière', () => {
    const banc = bancDuHeros(CULTE);
    const fm = bonus(effectiveChar(heros(banc), 'force-mentale', CATALOGUE));
    banc.getState().changerDeCarriere('h', CULTE, 2);
    expect(heros(banc).careerHistory).toEqual({ [CULTE]: 2 });
    const etapes = draineEtapes(banc.getState, 50, pose(50));
    expect(genres(etapes).slice(0, 2)).toEqual([MUTATION_DE_CARRIERE, 'mutationNature']);
    expect(etapes.find((e) => e.kind === 'mutationTable')?.table?.tableId).toBe('edoc-phys-tzeentch');
    expect(heros(banc).corruption).toBe(Math.max(0, 6 - fm));
  });

  it.each([['au monde', { position: { lieu: 'lieu-de-fixture' } }], ['sans position', { position: null }]])('le réserviste d’une compagnie pilotée hors du groupe, %s : sa mutation et son débit de Points s’écrivent dans sa réserve', (_, place) => {
    const banc = bancDuHeros(CULTE);
    const r = heros(banc);
    const fm = bonus(effectiveChar(r, 'force-mentale', CATALOGUE));
    banc.setState({
      party: [combattantDeTest({ id: 'g', camp: 'groupe', species: HUMAIN })],
      compagnies: [...banc.getState().compagnies, {
        id: 'compagnie-pilotee', label: 'Compagnie pilotée', ...place, reserve: [{ heros: r, lieu: null }],
        pilotage: { profil: 'profil-de-fixture', dernierTour: 0 },
      }],
    } as never); // ids de fixture hors de l'index des ids
    const rngAvant = battleRng();
    poserBattleRng(deDeLaPartie(deFixe(50)));
    try {
      banc.getState().changerDeCarriere('h', CULTE, 2);
      draineEtapes(banc.getState, 50);
    } finally { poserBattleRng(rngAvant); }
    expect(porteurParId(banc.getState(), 'h')?.id).toBe('h');
    const reserviste = banc.getState().compagnies.find((c) => c.id === 'compagnie-pilotee')!.reserve[0].heros;
    expect({ mutations: reserviste.mutations?.length, corruption: reserviste.corruption }).toEqual({ mutations: 1, corruption: Math.max(0, 6 - fm) });
  });

  it('le dé raté ne fait rien muter', () => {
    const banc = bancDuHeros(CULTE);
    banc.getState().changerDeCarriere('h', CULTE, 2);
    expect(genres(draineEtapes(banc.getState, 50, pose(51)))).toEqual([MUTATION_DE_CARRIERE]);
    expect(heros(banc).corruption).toBe(6);
  });

  it('un Niveau déjà atteint ne rouvre aucun dé', () => {
    const banc = bancDuHeros(CULTE, { [CULTE]: 2 });
    banc.getState().changerDeCarriere('h', CULTE, 2);
    expect([heros(banc).careerLevel, banc.getState().pendingCascade]).toEqual([2, null]);
  });

  it('une carrière qui ne la déclare pas n’ouvre aucun dé', () => {
    const banc = bancDuHeros(SANS);
    banc.getState().changerDeCarriere('h', SANS, 2);
    expect([heros(banc).careerLevel, banc.getState().pendingCascade]).toEqual([2, null]);
  });

  it('un héros né de la création au Niveau 2 joue un dé par Niveau atteint ; d’une carrière sans elle, aucun (MSRC 60 l.29)', () => {
    const naissance = (career: string) => {
      const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
      const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, CATALOGUE), HUMAIN), career), 'presentation', CATALOGUE);
      banc.getState().recruterLeHeros({ brouillon: { ...brouillon, facesDeLaBourse: Array.from({ length: 10 }, () => 5) }, niveau: 2 });
      return [heros(banc).careerHistory, genres(draineEtapes(banc.getState, 50, pose(100)))];
    };
    expect(naissance(CULTE)).toEqual([{ [CULTE]: 2 }, [MUTATION_DE_CARRIERE, MUTATION_DE_CARRIERE]]);
    expect(naissance(SANS)).toEqual([{ [SANS]: 2 }, []]);
  });

  it('les dés qui attendent au lancement tombent avant l’état neuf : le héros part muté comme à sa fenêtre (#7589)', () => {
    const muter = (solder: (banc: Banc) => void) => {
      const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
      const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, CATALOGUE), HUMAIN), CULTE), 'presentation', CATALOGUE);
      banc.getState().recruterLeHeros({ brouillon: { ...brouillon, facesDeLaBourse: Array.from({ length: 10 }, () => 5) }, niveau: 2 });
      expect(genres(banc.getState().pendingCascade!.participants)).toEqual([MUTATION_DE_CARRIERE, MUTATION_DE_CARRIERE]);
      const rngAvant = battleRng();
      poserBattleRng(deDeLaPartie(deFixe(1)));
      try { solder(banc); } finally { poserBattleRng(rngAvant); }
      expect([banc.getState().pendingCascade, banc.getState().suspendedCascades]).toEqual([null, []]);
      const { mutations, corruption } = heros(banc);
      return { mutations: mutations?.map((m) => m.id), corruption };
    };
    const aLaFenetre = muter((banc) => draineEtapes(banc.getState));
    expect(aLaFenetre.mutations?.length, 'témoin : le héros mute').toBeGreaterThan(0);
    expect(muter((banc) => banc.getState().lancerLaScene(testScene()))).toEqual(aLaFenetre);
  });

  it('le dé appartient au héros : tranché d’office s’il n’est tenu par aucun humain, sa fenêtre sinon', () => {
    const deAuNiveau = (aiControlled: boolean) => {
      const banc = bancDuHeros(CULTE);
      heros(banc).aiControlled = aiControlled;
      banc.getState().changerDeCarriere('h', CULTE, 2);
      const p = banc.getState().pendingCascade!;
      const de = p.participants[p.cursor];
      return { genre: de.kind, possesseur: de.actorId, tranche: de.result != null, pret: stepReady(de, banc.getState()), fenetreDe: modalOwnerOf(banc.getState()) };
    };
    expect(deAuNiveau(true)).toEqual({ genre: MUTATION_DE_CARRIERE, possesseur: 'h', tranche: true, pret: true, fenetreDe: 'h' });
    expect(deAuNiveau(false)).toEqual({ genre: MUTATION_DE_CARRIERE, possesseur: 'h', tranche: false, pret: false, fenetreDe: 'h' });
  });
});
