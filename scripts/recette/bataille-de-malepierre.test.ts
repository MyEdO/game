import { expect, it } from 'vitest';
import { bilanDeBataille, catalogueDesBandes, simulerBataille } from './bataille-de-malepierre';

const groupe = 'clan-eshin:rat-geant,rat-geant';
const ennemis = 'morts-vivants:loup-funeste';

it('rejoue les mêmes coups avec deux rats distincts et un loup dans les ruines', () => {
  const jouer = () => simulerBataille(groupe, ennemis, 7);
  const bataille = jouer();
  expect(bataille.combat.combattants.map((c) => c.creatureId).sort()).toEqual(['loup-funeste', 'rat-geant', 'rat-geant']);
  expect(new Set(bataille.combat.combattants.map((c) => c.id)).size).toBe(3);
  const { pas } = bataille.combat;
  expect(pas[0].plateau.map((c) => c.camp).sort()).toEqual(['ennemis', 'groupe', 'groupe']);
  expect(pas.every((p) => p.plateau.length === 3)).toBe(true);
  expect(pas[0].terrain.cases.every((c) => !c || c.vue === 2)).toBe(true);
  expect(pas.flatMap((p) => p.effets).filter((e) => e.quoi === 'coup').map((e) => e.de)).not.toContain(null);
  const bilan = bilanDeBataille(bataille);
  expect(bilan.issue).not.toBe('impasse');
  expect(bilan.coups).toBeGreaterThan(0);
  const reprise = jouer();
  expect(bilanDeBataille(reprise)).toEqual(bilan);
  expect(reprise.combat.pas.flatMap((p) => p.coups)).toEqual(bataille.combat.pas.flatMap((p) => p.coups));
}, 120_000);

it('conserve les occurrences du catalogue et refuse une demande qui les épuise', () => {
  const rats = catalogueDesBandes()['clan-eshin'].filter((ref) => ref === 'rat-geant');
  expect(rats.length).toBeGreaterThanOrEqual(2);
  expect(() => simulerBataille(`clan-eshin:${[...rats, 'rat-geant'].join(',')}`, ennemis, 7)).toThrow(/surnombre.*rat-geant/);
});

it.each([
  ['inconnue:rat-geant', ennemis, 1, /Bande inconnue/],
  ['clan-eshin:', ennemis, 1, /Composition/],
  [groupe, 'morts-vivants:loup-funeste,', 1, /vide/],
  [groupe, 'morts-vivants:rat-geant', 1, /inconnue.*rat-geant/],
  [groupe, ennemis, 1.5, /Graine/],
  [groupe, ennemis, NaN, /Graine/],
] as const)('refuse %s contre %s avec la graine %s', (allies, adversaires, graine, motif) => {
  expect(() => simulerBataille(allies, adversaires, graine)).toThrow(motif);
});

it('porte le sorcier au rang demandé, garde le rang individuel du nécromancien et laisse les bêtes sans rang', () => {
  const jouer = (rang: number) => bilanDeBataille(simulerBataille('clan-eshin:sorcier-eshin,rat-geant', 'morts-vivants:necromancien@3,loup-funeste', 7, rang));
  const debut = jouer(1), avance = jouer(4);
  expect(debut.effectifs.groupe.map((h) => h.rang)).toEqual([1, null]);
  expect(avance.effectifs.groupe.map((h) => h.rang)).toEqual([4, null]);
  for (const bilan of [debut, avance]) expect(bilan.effectifs.ennemis.map((h) => h.rang)).toEqual([3, null]);
  const sorcier = avance.effectifs.groupe[0];
  expect(sorcier.sorts.length).toBeGreaterThan(debut.effectifs.groupe[0].sorts.length);
  expect(sorcier.equipement.some((id) => !debut.effectifs.groupe[0].equipement.includes(id))).toBe(true);
  expect(avance.sorts.length).toBeLessThan(sorcier.sorts.length);
}, 120_000);

it('refuse les rangs absents de la carrière et les rangs individuels sur une bête', () => {
  expect(() => simulerBataille('clan-eshin:sorcier-eshin@99', ennemis, 7)).toThrow(/Rang 99 impossible/);
  expect(() => simulerBataille('clan-eshin:rat-geant@2', ennemis, 7)).toThrow(/fiche rat-geant/);
  expect(() => simulerBataille(groupe, ennemis, 7, 0)).toThrow(/Rang invalide/);
});
