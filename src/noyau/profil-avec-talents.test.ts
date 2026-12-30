/**
 * Un Talent à +5 change la Caractéristique du profil, partout où on la lit (MyEdO/game#1701) : un héros et une créature de
 * même profil, Talents compris, se lisent de même. LDB 10 l.36, l.1004 ; LDB 11 l.138, l.144, l.190 ; CRB 021 l.584
 */
import { describe, expect, it } from 'vitest';
import { combatOrder, comparerLInitiative, initiativeDue } from './combatSetup';
import { combatantSections } from './codex/registry';
import { ficheDuCombattant } from './ficheDuPorteur';
import { creatureToCombatant } from './monde/spawn';
import { valeurDuCombattant } from './valeurDuCombattant';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { prixDuTalent } from '../engine/advancement';
import { arcaneDomainCap } from '../engine/careerSlots';
import { caracDeProfil, caracInitiale, effectiveChar } from '../engine/characteristics';
import { combattantDeTest, profilDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { maxEncumbrance } from '../engine/items/charge';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { perdreLaBase } from '../engine/perteDeBase';
import { polymorphOps } from '../engine/polymorph';
import { CHAR_KEYS, type CharKey, type Combatant } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { sourceDeLaGraine } from './rollSeam';

const COEURS = ['4e', '5e'] as const;
const plusCinq = (k: CharKey): string => `plus-cinq-${k}`;
const PORTEES = ['initiative', 'agilite', 'force', 'force-mentale'] as const satisfies readonly CharKey[];
const ELFE = 'espece-de-test';
const MODELE = 'modele-de-test' as Extract<GameOp, { op: 'polymorph' }>['creatures'][number];
const TALENTS = [...PORTEES.map(plusCinq), 'pied-de-test'];

type Ajouts = Parameters<typeof catalogueAvec>[0];
const talent = (coeur: (typeof COEURS)[number], id: string, passive: object[]) => ({ id, type: 'talents', label: id, source: sourceDuCoeur(coeur), max: 1, test: null, passive });
/** Le catalogue des Talents de la suite, plus les entrées `ajouts`. */
const catalogue = (coeur: (typeof COEURS)[number], ajouts: Ajouts = {}, regles: Composition['regles'] = {}): Catalogue => catalogueAvec({
  'talents.json': [...CHAR_KEYS.map((k) => talent(coeur, plusCinq(k), [{ op: 'charMod', characteristic: k, mod: 5 }])), talent(coeur, 'pied-de-test', [{ op: 'moveMod', mod: 1 }])] as never,
  ...ajouts,
}, { regles, coeur });
/** L'elfe et la créature de métamorphose, réduits à ce que leur lecteur en lit : leur catalogue ne passe pas au Codex. */
const modeles = (coeur: (typeof COEURS)[number]): Ajouts => ({
  'species.json': [{ id: ELFE, type: 'species', label: ELFE, source: sourceDuCoeur(coeur), arcaneDomainsBonusOf: 'force-mentale' }] as never,
  'creatures.json': [{ id: MODELE, type: 'creatures', label: MODELE, source: sourceDuCoeur(coeur), char: { M: 4, B: 12, ...profilDeTest({ force: 50 }) }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [] }] as never,
});

/** Le héros aux Talents `TALENTS`, ses quatre Caractéristiques stockées à 25, et la créature qui les imprime à 30. */
const heros = (over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id: 'porteur', camp: 'groupe', movement: 4, characteristics: tableTotale(PORTEES, () => 25), talents: TALENTS.map((talentId) => ({ talentId, times: 1 })), ...over,
});
const creature = (cat: Catalogue): Combatant => creatureToCombatant({
  id: 'profil-de-test', type: 'creatures', label: 'Profil de test', source: { book: 'livre-de-base', page: 1 }, char: { M: 5, B: 12, ...profilDeTest() },
  traits: [], optionals: [], skills: [], talents: TALENTS.map((id) => ({ id })), trappings: [], spells: [],
} as never, 'porteur', sourceDeLaGraine, undefined, undefined, cat);

describe.each(COEURS)('un Talent à +5 compte au profil, au cœur %s', (coeur) => {
  const cat = catalogue(coeur);
  const avecModeles = catalogue(coeur, modeles(coeur));
  const autre = (over: SurchargeDeCombattant): Combatant => combattantDeTest({ id: 'autre', camp: 'ennemis', ...over });
  const lignes = (c: Combatant) => Object.fromEntries(combatantSections(c, undefined, cat).flatMap((s) => s.rows)
    .flatMap((r) => (r.t === 'kv' && r.kref && typeof r.kref === 'object' ? [[r.kref.id, r.v]] : [])));

  describe.each([['un héros', () => heros()], ['une créature', () => creature(cat)]] as const)('%s', (_nom, porteur) => {
    it('l’Initiative d’ouverture, sous chaque méthode (LDB 13 l.29, l.40 ; CRB 033 l.29)', () => {
      const par = (methode: 'fixed-i' | 'roll-i' | 'roll-bi') => initiativeDue(porteur(), [], catalogue(coeur, {}, { 'combat-methode-initiative': methode }));
      expect([par('fixed-i'), par('roll-i'), par('roll-bi')]).toEqual(coeur === '5e'
        ? [{ par: 'de', mod: 3 }, { par: 'de', mod: 3 }, { par: 'de', mod: 3 }]
        : [{ par: 'valeur', valeur: 30 }, { par: 'de', mod: 30 }, { par: 'de', mod: 3 + 3 }]);
    });

    it('le départage, à l’Agilité au cœur 4e, à l’Initiative au cœur 5e (LDB 13 l.31 ; CRB 033 l.29)', () => {
      const c = { ...porteur(), initiative: 30 };
      const moindre = coeur === '5e' ? { initiative: 28 } : { agilite: 28 };
      expect(combatOrder([autre({ initiative: 30, characteristics: moindre }), c], false, cat)).toEqual(['porteur', 'autre']);
    });

    it('l’ordre sans Initiative posée se lit au profil', () => {
      expect(comparerLInitiative(autre({ characteristics: { initiative: 28 } }), porteur(), [], cat)).toBeGreaterThan(0);
    });

    it('l’Encombrement maximal', () => {
      const temoin = combattantDeTest();
      expect(maxEncumbrance(porteur(), cat)).toBe(maxEncumbrance(temoin, cat));
    });

    it('le Mouvement et les Caractéristiques du Codex', () => {
      expect(lignes(porteur())).toMatchObject({ mouvement: '5', initiative: '30', agilite: '30', force: '30' });
    });

    it('la fiche : l’initiale compte le Talent, que les modificateurs ne redisent pas', () => {
      const vues = ficheDuCombattant(porteur(), () => undefined, cat)!.caracteristiques.filter((x) => (PORTEES as readonly CharKey[]).includes(x.cle));
      expect(vues.map((x) => [x.valeur, x.initiale, x.augmentations, x.modificateurs])).toEqual(PORTEES.map(() => [30, 30, 0, []]));
    });

    it('la métamorphose atteint la Force de la créature (LDB 48 l.23)', () => {
      expect(polymorphOps(porteur(), { op: 'polymorph', creatures: [MODELE], remplace: ['force', 'endurance'] }, undefined, avecModeles).filter((o) => o.op === 'charMod')).toEqual([{ op: 'charMod', characteristic: 'force', mod: 20 }]);
    });

    it('une perte permanente s’arrête à 0 au profil (MSRC 16 l.88-97)', () => {
      const c = porteur();
      applyOps(c, [{ op: 'charDamage', characteristic: 'force', amount: 28 }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat });
      expect(caracDeProfil(c, 'force', cat)).toBe(2);
      applyOps(c, [{ op: 'charDamage', characteristic: 'force', amount: 28 }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat });
      expect(caracDeProfil(c, 'force', cat)).toBe(0);
    });
  });

  it('un « – » imprimé sous un Talent s’affiche « – »', () => {
    const tir = 'capacite-de-tir';
    expect(entreeDe('creatures', 'mule', cat)?.char[tir], 'le profil imprimé').toBeNull();
    const c = autre({ creatureId: 'mule', characteristics: { [tir]: 0 }, talents: [{ talentId: plusCinq(tir), times: 1 }] });
    expect(lignes(c)[tir]).toBe('–');
  });

  it('l’initiale d’un héros ôte ses Augmentations, pas son Talent', () => {
    const c = heros({ charAdvances: { force: 5 }, characteristics: { force: 30 } });
    expect([effectiveChar(c, 'force', cat), caracInitiale(c, 'force', cat)]).toEqual([35, 30]);
  });

  it('la perte de base épuise la base, Talent compris, avant les Augmentations (CRB 038 l.210)', () => {
    const c = heros({ charAdvances: { force: 5 }, characteristics: { force: 30 } });
    expect([perdreLaBase(c, 'force', 27, [], cat), caracDeProfil(c, 'force', cat), c.charAdvances?.force]).toEqual([27, 8, 5]);
    expect([perdreLaBase(c, 'force', 3, [], cat), caracDeProfil(c, 'force', cat), c.charAdvances?.force]).toEqual([8, 0, 0]);
  });

  it('le plafond de Domaines d’un elfe (LDB 46 l.177)', () => {
    expect(arcaneDomainCap(heros({ species: ELFE as never }), avecModeles)).toBe(3);
  });

  it('la valeur compte un Talent à son prix, pas aussi par son +5', () => {
    const talents = [{ talentId: plusCinq('force'), times: 1 }];
    const avec = combattantDeTest({ camp: 'groupe', characteristics: { force: 45 }, talents });
    expect(valeurDuCombattant(avec, cat)! - valeurDuCombattant({ ...avec, talents: [] }, cat)!).toBe(prixDuTalent(avec, 0));
  });
});
