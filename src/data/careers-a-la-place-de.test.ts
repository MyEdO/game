/**
 * #3908 L2 — les carrières qu'un tirage au Tableau des Classes et Carrières aléatoires permet de prendre à la place
 * de la carrière tirée (`careers[].aLaPlaceDe`), bornées à leurs espèces (`especesALaPlaceDe`), à la race de la
 * carrière (`races`) et à sa règle optionnelle (`gatedByRule`) : Middenheim 54 l.11 ; AA 24 l.23-28 ; VDM 14 l.11,
 * VDM 14 l.27 ; ADE I 40 l.9-11 ; LDB 08 l.1710, l.2328, l.2391.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { offreDuJet, substitutionsDe, varianteDe } from './schemas/catalogue/carrieresAleatoires';
import { entreeDe } from './schemas/catalogue/catalogue';
import { resetRule, setRule } from '../engine/policy';
import { schema } from './schemas/defs/personnages/careers';
import careersJson from './careers.json';
import { versDisque } from './schemas/grammaire/prose';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const CHEVAUCHEUR = 'creation-chevaucheur-de-blaireau';
const espece = (id: string) => entreeDe('species', id, catalogueDuProcessus())!;
const BENI_TILEEN = { id: 'beni', choix: ['myrmidia', 'morr', 'verena', 'shallya', 'ranald'] };
const COLLEGES = ['hierophante', 'alchimiste', 'druide', 'astromancien', 'spirite', 'pyromancien', 'chamane', 'umbramancien'];

afterEach(() => resetRule(CHEVAUCHEUR));

describe('substitutions du tirage de carrière, par espèce', () => {
  it('un Tiléen qui tire Flagellant peut prendre Nonne ou Prêtre (AA 24 l.25) ; un Reiklander, rien', () => {
    expect(substitutionsDe('flagellant', espece('humains-tileens'), catalogueDuProcessus())).toEqual(['nonne', 'pretre']);
    expect(substitutionsDe('flagellant', espece('humains-reiklander'), catalogueDuProcessus())).toEqual([]);
  });

  it('un Middenheimer qui tire Frère Loup peut prendre Flagellant (Middenheim 54 l.11)', () => {
    expect(substitutionsDe('frere-loup', espece('humains-middenheim'), catalogueDuProcessus())).toEqual(['flagellant']);
  });

  it('Chevaucheur de blaireau à la place de Soldat : l’espèce `halflings` seule, sa règle active (ADE I 40 l.9-11)', () => {
    expect(substitutionsDe('soldat', espece('halflings'), catalogueDuProcessus()), 'règle inactive par défaut').toEqual([]);
    setRule(CHEVAUCHEUR, true);
    expect(substitutionsDe('soldat', espece('halflings'), catalogueDuProcessus())).toEqual(['chevaucheur-de-blaireau']);
    expect(substitutionsDe('soldat', espece('halflings-cendreplaine'), catalogueDuProcessus()), 'un clan du Reikland (ADE I 14 l.11)').toEqual([]);
  });

  it('un Tiléen qui tire Soldat peut prendre Piquier (AA 24 l.27), et les variantes d’AA de sa colonne au second lancer ; un Reiklander, aucune substitution', () => {
    expect(substitutionsDe('soldat', espece('humains-tileens'), catalogueDuProcessus())).toEqual(['piquier']);
    expect(offreDuJet(espece('humains-tileens'), { id: 'soldat' }, catalogueDuProcessus())).toEqual(['soldat', 'piquier']);
    expect(varianteDe('soldat', espece('humains-tileens'), catalogueDuProcessus())?.id).toBe('variantes-soldat');
    expect(substitutionsDe('soldat', espece('humains-reiklander'), catalogueDuProcessus())).toEqual([]);
  });

  it('Nonne et Prêtre pris à la place de Flagellant bornent le Talent de carrière Béni aux cinq dieux d’AA 24 l.25', () => {
    expect(entreeDe('careers', 'nonne', catalogueDuProcessus())?.talentALaPlaceDe).toEqual(BENI_TILEEN);
    expect(entreeDe('careers', 'pretre', catalogueDuProcessus())?.talentALaPlaceDe).toEqual(BENI_TILEEN);
  });

  it('Cavalier léger et Prêtre de Myrmidia pour le Tiléen (AA 24 l.26, l.28)', () => {
    expect(substitutionsDe('cavalier', espece('humains-tileens'), catalogueDuProcessus())).toEqual(['cavalier-leger']);
    expect(substitutionsDe('pretre-guerrier', espece('humains-tileens'), catalogueDuProcessus())).toEqual(['pretre-de-myrmidia']);
  });

  it('qui tire Sorcier peut prendre l’une des 8 carrières de Collège admises à sa race (VDM 14 l.11, l.27)', () => {
    expect(substitutionsDe('sorcier', espece('humains-reiklander'), catalogueDuProcessus())).toEqual(COLLEGES);
    expect(substitutionsDe('sorcier', espece('hauts-elfes'), catalogueDuProcessus())).toEqual([]);
  });
});

describe('schéma de `aLaPlaceDe` et `especesALaPlaceDe`', () => {
  // La forme DISQUE : la lecture servie matérialise la prose adressée (`descRef`) en `desc`.
  const disque = versDisque(careersJson);
  const RANG = disque.findIndex((c) => c.id === 'piquier');
  const avec = (champs: Record<string, unknown>) => disque.map((c, i) => (i === RANG ? { ...c, ...champs } : c));
  const sans = (cle: string) => disque.map((c, i) => (i === RANG ? Object.fromEntries(Object.entries(c).filter(([k]) => k !== cle)) : c));

  it('le document réel parse', () => {
    expect(parserSousCatalogue(schema, disque, catalogueDuProcessus()).success).toBe(true);
  });

  it('refuse une carrière écrite en id nu, et une espèce inconnue', () => {
    expect(parserSousCatalogue(schema, avec({ aLaPlaceDe: 'soldat' }), catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(schema, avec({ especesALaPlaceDe: ['tileens'] }), catalogueDuProcessus()).success).toBe(false);
  });

  it('refuse `especesALaPlaceDe` et `talentALaPlaceDe` sans `aLaPlaceDe`, et nomme le champ', () => {
    const r = parserSousCatalogue(schema, sans('aLaPlaceDe'), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContainEqual(expect.stringContaining('« piquier » porte `especesALaPlaceDe` sans `aLaPlaceDe`'));
    const sansSubstitution = disque.map((c) => (c.id === 'soldat' ? { ...c, talentALaPlaceDe: BENI_TILEEN } : c));
    const t = parserSousCatalogue(schema, sansSubstitution, catalogueDuProcessus());
    expect(t.success).toBe(false);
    expect(t.error?.issues.map((i) => i.message)).toContainEqual(expect.stringContaining('« soldat » porte `talentALaPlaceDe` sans `aLaPlaceDe`'));
  });

  it('refuse un dieu hors du catalogue de Béni dans `talentALaPlaceDe`', () => {
    expect(parserSousCatalogue(schema, avec({ talentALaPlaceDe: { id: 'beni', choix: ['myrmidia', 'dieu-inconnu'] } }), catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(schema, avec({ talentALaPlaceDe: BENI_TILEEN }), catalogueDuProcessus()).success).toBe(true);
  });
});
