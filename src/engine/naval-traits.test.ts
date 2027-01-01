import { describe, it, expect } from 'vitest';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import {
  shipHasNavalTrait,
  navalTraitLevel,
  navalTraitsDe,
  hullNavalTraits,
  vesselNavalTraits,
  navalPassiveOps,
  navalMoveMod,
  navalMoveMult,
  navalSkillTestDR,
  navalTestTypeDR,
  navalNavTestModLines,
  hullArmourBonus,
  contenanceDuNavire,
  difficulteDeReparation,
  facteurDeReparation,
  fragiliteDuLieu,
  belierRam,
  navalDeckCover,
  couvertDuPoste,
} from './navalTraits';
import { resolveCollision } from './collision';
import { emplacementDuJet, installCost } from './shipBuild';
import { rederivePassiveAttack } from './combat';
import { vehicleCombatant } from './vehicle';
import { combattantDeTest } from './combattantDeTest.testkit';
import { drFixe, verdictFixe } from './tests.testkit';
import { garanti } from '../lib/garanti';
import { findVehicleById, findNavalTrait, findCrewTestTypeById, NAVAL_TRAITS } from '../data';
import type { Combatant, Weapon } from './types';
import { schema as schemaDesTraitsNavals } from '../data/schemas/defs/mer/naval-traits';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { versDisque } from '../data/schemas/grammaire/prose';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { PLAT_BORD, platBordDuLivreDeTest, vehiculeDuLivreDeTest } from '../noyau/navireDuLivreDeTest.testkit';

/**
 * EFFETS des Traits & Améliorations de navire (MDG 54-58) — DATA-DRIVEN : les valeurs vivent dans le catalogue
 * `naval-traits.json` (éditable au Codex), `navalTraits.ts` ne fait que les LIRE et les exposer là où une brique
 * EXISTANTE les consomme (collision pour le Bélier, pont pour le Sabord, manœuvre/spawn pour Lissage/Blindage).
 * On ne RÉ-applique pas Renforcé/Solide (déjà bakés dans les colonnes E/B des navires nommés → pas de `passive`).
 * Les Traits/Améliorations sont des RÉFS par id (`NavalTraitRef = { id, value? }`), JAMAIS des libellés.
 */
describe('shipHasNavalTrait / navalTraitLevel — réfs par id (NavalTraitRef)', () => {
  it('reconnaît un Trait présent par son id ; l’Indice vient de `value`', () => {
    const patrouille = findVehicleById('bateau-de-patrouille')!.ship!.traits; // [{belier},{renforce,2},{solide,2}]
    expect(shipHasNavalTrait(patrouille, 'belier')).toBe(true);
    expect(shipHasNavalTrait(patrouille, 'renforce')).toBe(true);
    expect(shipHasNavalTrait(patrouille, 'solide')).toBe(true);
    expect(navalTraitLevel(patrouille, 'renforce')).toBe(2); // value:2
    expect(navalTraitLevel(patrouille, 'belier')).toBe(1); // value absent → Indice 1
  });
  it('Trait absent / liste vide / undefined → false (pas de faux positif)', () => {
    expect(shipHasNavalTrait(findVehicleById('cogue')!.ship!.traits, 'belier')).toBe(false); // cogue : peu-maniable, robuste
    expect(shipHasNavalTrait([], 'belier')).toBe(false);
    expect(shipHasNavalTrait(undefined, 'belier')).toBe(false);
  });
  it('navalTraitLevel : `value` explicite, défaut 1 si absent, 0 si le Trait n’est pas là', () => {
    expect(navalTraitLevel([{ id: 'peu-maniable' }, { id: 'robuste' }], 'peu-maniable')).toBe(1); // value absent → 1
    expect(navalTraitLevel([{ id: 'renforce', value: 2 }, { id: 'solide', value: 2 }], 'renforce')).toBe(2);
    expect(navalTraitLevel([{ id: 'renforce', value: 2 }], 'solide')).toBe(0); // absent
    expect(navalTraitLevel(undefined, 'peu-maniable')).toBe(0);
  });
});

describe('navalPassiveOps — effets en GameOp (langue unique), répétés ×Indice (Trait ranked)', () => {
  it('aplatit le `passive` du catalogue : Lissage → moveMod ; Peu maniable → 2× skillDRBonus (Ramer/Voile)', () => {
    expect(navalPassiveOps([{ id: 'lissage' }])).toEqual([{ op: 'moveMod', mod: 1 }]);
    expect(navalPassiveOps([{ id: 'peu-maniable' }])).toEqual([
      { op: 'skillDRBonus', skill: { id: 'ramer' }, bonus: -1 },
      { op: 'skillDRBonus', skill: { id: 'voile' }, bonus: -1 },
    ]);
    // ranked → le bloc `passive` est répété par `value` (« Peu maniable 3 » = 3× les deux ops).
    expect(navalPassiveOps([{ id: 'peu-maniable', value: 3 }])).toHaveLength(6);
    expect(navalPassiveOps([{ id: 'robuste' }])).toEqual([{ op: 'skillDRBonus', crewTestType: { id: 'affaler' }, bonus: 2 }]);
    expect(navalPassiveOps(undefined)).toEqual([]);
  });
});

describe('navalMoveMod — Lissage → M, op moveMod (MDG 56 l.97)', () => {
  it('Lissage → +1 ; sans Lissage → 0', () => {
    expect(navalMoveMod([{ id: 'lissage' }])).toBe(1);
    expect(navalMoveMod([{ id: 'belier' }, { id: 'sabord' }])).toBe(0);
    expect(navalMoveMod(undefined)).toBe(0);
  });
});

describe('navalSkillTestDR — Peu maniable → DR de Voile/Ramer, op skillDRBonus (MDG 55 l.67)', () => {
  it('−1 DR/niveau aux Tests de Voile ET de Ramer ; autre compétence ou Trait → 0', () => {
    expect(navalSkillTestDR([{ id: 'peu-maniable' }], 'voile')).toBe(-1);
    expect(navalSkillTestDR([{ id: 'peu-maniable' }], 'ramer')).toBe(-1);
    expect(navalSkillTestDR([{ id: 'peu-maniable', value: 3 }], 'voile')).toBe(-3); // × Indice (value)
    expect(navalSkillTestDR([{ id: 'peu-maniable' }], 'navigation')).toBe(0); // ne touche pas les autres compétences
    expect(navalSkillTestDR([{ id: 'robuste' }], 'voile')).toBe(0);
    expect(navalSkillTestDR(undefined, 'voile')).toBe(0);
  });
});

describe('navalSkillTestDR — non-régression sur le catalogue entier (#221, 20 entrées)', () => {
  it.each(
    NAVAL_TRAITS
      .filter((e) => e.passive?.some((op) => op.op === 'skillDRBonus' && op.skill !== undefined))
      .map((e) => e.id),
  )('%s : DR par compétence inchangé, indépendant de `testType`', (id) => {
    for (const op of NAVAL_TRAITS.find((e) => e.id === id)?.passive ?? []) {
      if (op.op !== 'skillDRBonus' || op.skill === undefined) continue;
      expect(navalSkillTestDR([{ id }], op.skill.id)).toBe(op.bonus);
    }
  });
  it('une op `testType` SANS `skill` (Proue-idole de Stromfels) ne matche JAMAIS `navalSkillTestDR`', () => {
    expect(navalSkillTestDR([{ id: 'proue-idole-de-stromfels' }], 'voile')).toBe(0);
    expect(navalSkillTestDR([{ id: 'proue-idole-de-stromfels' }], 'ramer')).toBe(0);
  });
});

describe('navalTestTypeDR — Proue-idole de Stromfels & vocabulaire `testType` (#221)', () => {
  it('matche le TYPE de Test d’équipage visé, agnostique de la compétence tenue par le représentant', () => {
    expect(navalTestTypeDR([{ id: 'proue-idole-de-stromfels' }], 'progression-poursuite')).toBe(1);
  });
  it('un autre type de Test d’équipage → 0 (pas de fuite hors cible)', () => {
    expect(navalTestTypeDR([{ id: 'proue-idole-de-stromfels' }], 'manoeuvre')).toBe(0);
    expect(navalTestTypeDR([{ id: 'proue-idole-de-stromfels' }], 'progression')).toBe(0);
  });
  it('une op `skill` SANS `testType` (Peu maniable) ne matche JAMAIS `navalTestTypeDR`', () => {
    expect(navalTestTypeDR([{ id: 'peu-maniable' }], 'manoeuvre')).toBe(0);
  });
  it('catalogue vide / trait absent → 0', () => {
    expect(navalTestTypeDR(undefined, 'progression-poursuite')).toBe(0);
    expect(navalTestTypeDR([{ id: 'belier' }], 'progression-poursuite')).toBe(0);
  });
  it('cumule à travers PLUSIEURS traits ciblant le même type (même sommation que le ranked de `navalPassiveOps`, MSRC 39 l.43)', () => {
    expect(navalTestTypeDR([{ id: 'proue-idole-de-stromfels' }, { id: 'proue-idole-de-stromfels' }], 'progression-poursuite')).toBe(2);
  });
  // #1011 — Robuste (MDG 55 folio 97) : « Un navire Robuste reçoit +2 DR sur ses Tests d'équipage
  // d'Affaler les voiles (voir page 123) ». MÊME canal `testType` que la Proue-idole : le DR entre par
  // `navalTestTypeDR` dans le `flatDR` du Test d'équipage (`buildVoyageCrewStep`, `rangeesDEquipage`).
  it('Robuste → +2 DR sur le SEUL type « Affaler les voiles », qui existe au catalogue', () => {
    expect(navalTestTypeDR([{ id: 'robuste' }], 'affaler')).toBe(2);
    expect(findCrewTestTypeById('affaler')).toBeDefined();
  });
  it('Robuste ne fuit sur AUCUN autre type de Test d’équipage', () => {
    for (const other of ['progression', 'progression-poursuite', 'manoeuvre', 'perception', 'orientation', 'batterie']) {
      expect(navalTestTypeDR([{ id: 'robuste' }], other)).toBe(0);
    }
  });
});

describe('Proue-idole de Stromfels (#221) — résout au catalogue, entrée maison sourcée MDG 51 (culte)', () => {
  it('id trouvable, type de Test d’équipage visé existant dans crew-test-types.json', () => {
    const trait = findNavalTrait('proue-idole-de-stromfels');
    expect(trait).toBeDefined();
    expect(trait!.kind).toBe('amelioration');
    expect(trait!.maison).toBeTruthy();
    const op = trait!.passive![0];
    const testTypeId = op.op === 'skillDRBonus' && op.crewTestType !== 'tous' ? op.crewTestType?.id : undefined;
    expect(testTypeId).toBe('progression-poursuite');
    expect(findCrewTestTypeById(testTypeId!)).toBeDefined();
  });
});

describe('hullArmourBonus — Blindage → PA de coque, op `ap` (MÊME op qu’une mutation ; MDG 56 l.41/43)', () => {
  it('Fer → 2 PA, Bronze → 1 PA (sommés depuis le `passive`) ; hors catalogue → 0', () => {
    expect(hullArmourBonus([{ id: 'blindage-fer' }])).toBe(2);
    expect(hullArmourBonus([{ id: 'blindage-bronze' }])).toBe(1);
    expect(hullArmourBonus([{ id: 'blindage' }])).toBe(0); // pas d'entrée générique : le matériau (bronze/fer) est requis
    expect(hullArmourBonus([{ id: 'lissage' }, { id: 'sabord' }])).toBe(0); // pas de Blindage
    expect(hullArmourBonus(undefined)).toBe(0);
  });
});

describe('belierRam — bonus de collision lu en DONNÉE (MDG 56 l.29)', () => {
  it('Bélier → { ic: 5, ap: 5 } depuis le catalogue ; absent → { 0, 0 }', () => {
    expect(belierRam([{ id: 'belier' }])).toEqual({ ic: 5, ap: 5 });
    expect(belierRam([{ id: 'lissage' }])).toEqual({ ic: 0, ap: 0 });
    expect(belierRam(undefined)).toEqual({ ic: 0, ap: 0 });
  });
});

describe('Bélier dans la collision — valeurs data-driven (MDG 56 l.29)', () => {
  const belier = belierRam([{ id: 'belier' }]); // { ic: 5, ap: 5 } depuis naval-traits.json

  it('éperonner de sa proue → +ic à l’IC du causeur (la victime encaisse +5) + ap PA frontaux au causeur', () => {
    const victim = { ic: 3, m: 3 };
    const sansBelier = resolveCollision({ ic: 5, m: 4 }, victim, { ramProue: true });
    const avecBelier = resolveCollision({ ic: 5, m: 4, belier }, victim, { ramProue: true });
    expect(avecBelier.victim.damage).toBe(sansBelier.victim.damage + 5); // +ic à l'IC du causeur
    expect(avecBelier.victim.damage).toBe(14); // 5 (IC) + 5 (Bélier) + 4 (M du causeur)
    expect(avecBelier.causer.damage).toBe(sansBelier.causer.damage); // 3 (IC victime) + 4 (M) = 7
    expect(avecBelier.causer.armorBonus).toBe(5); // ap PA frontaux
  });

  it('sans frapper de la proue (ni ramProue ni frontal) → le Bélier ne joue pas', () => {
    const r = resolveCollision({ ic: 5, m: 4, belier }, { ic: 3, m: 3 }, {});
    expect(r.victim.damage).toBe(9); // 5 + 4, sans bonus de Bélier
    expect(r.causer.armorBonus).toBe(0);
  });

  it('collision frontale → la proue de la victime encaisse aussi : son Bélier lui donne ap PA', () => {
    const r = resolveCollision({ ic: 5, m: 4 }, { ic: 3, m: 3, belier }, { frontal: true });
    expect(r.victim.armorBonus).toBe(5); // victime à Bélier, frappée de face
    expect(r.causer.armorBonus).toBe(0); // causeur sans Bélier
    expect(r.victim.damage).toBe(5 + 7); // M frontal = M total des deux (MDG 66 l.41) → 4 + 3 = 7
  });
});

describe('Améliorations MSRC 39 (Personnalisation) — MÊME canal que MDG, entrées PROPRES au MSRC', () => {
  it('Bouteur → moveMod −1 sur le canal navalMoveMod (MSRC 39 : « réduit la vitesse de Mouvement de –1 »)', () => {
    expect(navalMoveMod([{ id: 'bouteur' }])).toBe(-1);
    // combiné à Lissage (+1) : les moveMod se somment sur le canal unique.
    expect(navalMoveMod([{ id: 'bouteur' }, { id: 'lissage' }])).toBe(0);
  });
  it('Bouteur +20 et Gréement de course −10 au Test de Navigation : une ligne nommée par porteur, aucune sans lui (MSRC 39 l.65, l.135)', () => {
    const lignes = (...ids: string[]) => navalNavTestModLines(ids.map((id) => ({ id }))).map(({ value, ref }) => [ref?.id, value]);
    expect(lignes('bouteur', 'greement-de-course', 'lissage')).toEqual([['bouteur', 20], ['greement-de-course', -10]]);
    expect(navalNavTestModLines(undefined)).toEqual([]);
  });
  it('une coque hors des cinq types de MSRC 39 conserve le barème de longueur', () => {
    const bouteur = findNavalTrait('bouteur')!.install!;
    const murs = findNavalTrait('murs-blindes')!.install!;
    const coque = findVehicleById('cogue')!;
    const gabarit = { id: coque.id, voies: coque.voies, ship: coque.ship! };
    expect(installCost(bouteur, gabarit)).toEqual({ gold: 120, enc: 95 });
    expect(installCost(murs, gabarit)).toEqual({ gold: 300, enc: 160 });
  });

  it('un type de bateau est unique dans chaque barème', () => {
    const bouteur = versDisque(findNavalTrait('bouteur')!);
    const barque = { maxLengthM: 5, value: 8, vehicules: ['barque-fluviale'] };
    const esquif = { maxLengthM: 10, value: 30, vehicules: ['esquif'] };
    const barqueDejaCitee = { ...esquif, vehicules: ['barque-fluviale'] };
    const installation = (bandes: typeof barque[]) => ({
      ...bouteur,
      install: { installation: { bands: bandes }, weightEnc: { bands: [barque] } },
    });

    expect(parserSousCatalogue(schemaDesTraitsNavals, [installation([barque, esquif])], catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schemaDesTraitsNavals, [installation([barque, barqueDejaCitee])], catalogueDuProcessus())).toMatchObject({
      success: false,
      error: { issues: [{
        path: [0, 'install', 'installation', 'bands', 1, 'vehicules', 0],
        message: 'Type de véhicule « barque-fluviale » répété dans ce barème',
      }] },
    });
  });

  it('les six tarifs de MSRC 39 indexent les cinq types de bateaux', () => {
    const cases: [string, [number, number][]][] = [
      ['safran', [[5, 5], [25, 20], [50, 40], [120, 80]]], // MSRC 39 l.53/55
      ['bouteur', [[8, 5], [30, 35], [60, 55], [120, 95]]], // MSRC 39 l.61/63
      ['murs-blindes', [[15, 15], [60, 40], [120, 80], [300, 160]]], // MSRC 39 l.79/81
      ['plat-bord', [[5, 5], [15, 20], [30, 35], [45, 60]]], // MSRC 39 l.103/105
      ['allegement', [[20, -10], [50, -15], [150, -45], [250, -80]]], // MSRC 39 l.111/113
      ['greement-de-course', [[8, 5], [30, 15], [60, 25], [120, 50]]], // MSRC 39 l.129/131
    ];
    const typesParTarif = [
      ['barque-fluviale'],
      ['esquif'],
      ['barge-fluviale', 'bateau-de-patrouille'],
      ['grande-barge'],
    ];
    for (const [id, tarifs] of cases) {
      const install = findNavalTrait(id)!.install!;
      tarifs.forEach(([gold, enc], i) => {
        for (const vehicleId of typesParTarif[i]) {
          const coque = findVehicleById(vehicleId)!;
          expect(installCost(install, { id: coque.id, voies: coque.voies, ship: coque.ship! }), `${id} sur ${vehicleId}`).toEqual({ gold, enc });
        }
      });
    }
  });
});

describe('couvert de pont : la Pénalité de Couvert de la Structure que l’Amélioration installe (MDG 56 l.170, MSRC 39 l.83, MSRC 39 l.107, AA 76 l.15)', () => {
  const LIVRE = { book: 'livre-du-navire-de-test', page: 1 };
  const structure = (id: string, couvertPenalty: 'difficile' | 'tresDifficile') =>
    ({ id, type: 'structures' as const, label: id, kind: 'mur' as const, char: { BE: 1, B: 1 }, traits: [], metier: { id: 'metier', spec: 'charpentier' }, couvertPenalty, size: 'moyenne' as const, source: LIVRE, maison: 'Taille de test.' });
  const amelioration = (id: string, structureId?: string) =>
    ({ id, type: 'naval-traits' as const, label: id, kind: 'amelioration' as const, ...(structureId ? { structure: { id: idDeFixture('structure', structureId) } } : {}), source: LIVRE, desc: 'Amélioration de test.' });
  const CAT = catalogueAvec({
    'structures.json': [structure('bordage-de-test', 'difficile'), structure('blindage-de-test', 'tresDifficile')],
    'naval-traits.json': [amelioration('bordage-de-test', 'bordage-de-test'), amelioration('blindage-de-test', 'blindage-de-test'), amelioration('gouvernail-de-test')],
  });
  /** Coque portant les Améliorations `upgrades` (par instance, `hullNavalTraits`). */
  const coque = (upgrades: { id: string }[]): Combatant => ({ id: 'h', upgrades }) as unknown as Combatant;

  it('Difficile (−20) → couverture moyenne (MSRC 39 l.107) ; Très Difficile (−30) → couverture totale (MSRC 39 l.83, MDG 56 l.170)', () => {
    expect(navalDeckCover([{ id: 'bordage-de-test' }], CAT)).toBe('moyenne');
    expect(navalDeckCover([{ id: 'blindage-de-test' }], CAT)).toBe('totale');
  });

  it('le plus protecteur l’emporte ; sans Structure installée, le pont ne couvre pas (MDG 56 l.170)', () => {
    expect(navalDeckCover([{ id: 'bordage-de-test' }, { id: 'blindage-de-test' }], CAT)).toBe('totale');
    expect(navalDeckCover([{ id: 'gouvernail-de-test' }], CAT)).toBe('none');
    expect(navalDeckCover(undefined, CAT)).toBe('none');
  });

  it('qui se tient sur le pont reçoit le couvert de la coque ; un poste authoré plus couvert garde le sien', () => {
    expect(couvertDuPoste(coque([]), {}, CAT)).toBe('none');
    expect(couvertDuPoste(coque([{ id: 'bordage-de-test' }]), undefined, CAT)).toBe('moyenne');
    expect(couvertDuPoste(coque([{ id: 'bordage-de-test' }]), { cover: 'totale' }, CAT)).toBe('totale');
  });
});

describe('couvert de pont : la Pénalité de Couvert propre au type de coque (AA 76 l.15 ; AA 76 l.28-30 ; MDG 56 l.170 ; MSRC 39 l.107)', () => {
  const { 'structures.json': structuresDuPlatBord, 'naval-traits.json': platBord } = platBordDuLivreDeTest();
  const penalites = { complexe: 'complexe', difficile: 'difficile', intermediaire: 'intermediaire' } as const;
  const CAT = catalogueAvec({
    'structures.json': structuresDuPlatBord,
    'naval-traits.json': platBord,
    'vehicles.json': [
      ...Object.values(penalites).map((p) => { const v = vehiculeDuLivreDeTest(`coque-${p}`); return { ...v, hull: { ...v.hull!, couvertPenalty: p } }; }),
      vehiculeDuLivreDeTest('coque-sans-penalite'),
    ],
  });
  /** La coque du type `type`, portant les Améliorations `upgrades`. */
  const coque = (type: string, upgrades: { id: string }[] = []): Combatant => ({ id: 'h', creatureId: type, upgrades }) as unknown as Combatant;

  it.each([
    ['coque-complexe', 'imparfaite'],
    ['coque-difficile', 'moyenne'],
    ['coque-intermediaire', 'none'],
    ['coque-sans-penalite', 'none'],
  ] as const)('%s, sans Amélioration ni poste → %s', (type, attendu) => {
    expect(couvertDuPoste(coque(type), {}, CAT)).toBe(attendu);
  });

  it('avec le Plat-bord, le plus protecteur sans cumul : Complexe → moyenne, Difficile → moyenne', () => {
    expect(couvertDuPoste(coque('coque-complexe', [{ id: PLAT_BORD }]), {}, CAT)).toBe('moyenne');
    expect(couvertDuPoste(coque('coque-difficile', [{ id: PLAT_BORD }]), {}, CAT)).toBe('moyenne');
  });

  it('un poste authoré plus couvert garde le sien', () => {
    expect(couvertDuPoste(coque('coque-complexe'), { cover: 'totale' }, CAT)).toBe('totale');
  });
});

describe('navalMoveMult — Coque de course → 2×M, op moveScale (MSRC 39 l.27)', () => {
  it('Coque de course → facteur 2/1 ; sans multiplicateur → neutre 1/1', () => {
    expect(navalMoveMult([{ id: 'coque-de-course' }])).toEqual({ num: 2, den: 1 });
    expect(navalMoveMult([{ id: 'lissage' }, { id: 'sabord' }])).toEqual({ num: 1, den: 1 });
    expect(navalMoveMult(undefined)).toEqual({ num: 1, den: 1 });
  });
  it('le passif de Coque de course est un moveScale (langue unique, PAS un champ ad hoc)', () => {
    expect(navalPassiveOps([{ id: 'coque-de-course' }])).toEqual([{ op: 'moveScale', num: 2, den: 1 }]);
  });
});

describe('Nouvelles Améliorations MSRC 39 — résolvent au catalogue + coût d’installation (canal EXISTANT)', () => {
  it.each(['coque-de-course', 'safran', 'plat-bord', 'allegement', 'greement-de-course', 'fourquines'])(
    '%s : entrée présente, kind amelioration, source MSRC, install chiffré', (id) => {
      const e = findNavalTrait(id)!;
      expect(e).toBeDefined();
      expect(e.kind).toBe('amelioration');
      expect(e.source?.book).toBe('mort-sur-le-reik-compagnon');
      expect(e.install).toBeDefined();
    });
  it('Coque de course : coût per:10m (MSRC « 220 CO pour 10 mètres ») — 20 m de coque → 440 CO, −100 Enc', () => {
    // per:'10m' → ×ceil(20/10)=2 (MSRC 39 l.23/25) ; bande unique (uniforme, aucun palier de longueur).
    expect(installCost(findNavalTrait('coque-de-course')!.install!, 20)).toEqual({ gold: 440, enc: -100 });
  });
  it('Coque de course : l’Esquif est tarifé sur ses 10 m fluviaux (MSRC 39 l.23-25 ; MSRC 32 l.24)', () => {
    const esquif = findVehicleById('esquif')!;
    const install = findNavalTrait('coque-de-course')!.install!;
    expect(esquif.ship?.longueurM).toBe(15);
    expect(installCost(install, { id: esquif.id, voies: esquif.voies, ship: esquif.ship! })).toEqual({ gold: 220, enc: -50 });
  });

  it('Fourquines : coût à l’unité (MSRC « 1 CO la pièce, +1 Enc ») — 3 pièces → 3 CO / 3 Enc', () => {
    expect(installCost(findNavalTrait('fourquines')!.install!, 15, 3)).toEqual({ gold: 3, enc: 3 });
  });
  it('Plat-bord : palier de LONGUEUR (grande barge ~30 m, bande ouverte au-delà de 20 m) → 45 CO / 60 Enc (MSRC 39 l.103/105)', () => {
    expect(installCost(findNavalTrait('plat-bord')!.install!, 30)).toEqual({ gold: 45, enc: 60 });
  });
  it('Allégement : ALLÈGE la coque — weightEnc NÉGATIF (grande barge → −80 Enc, MSRC 39 l.113)', () => {
    expect(installCost(findNavalTrait('allegement')!.install!, 30)).toEqual({ gold: 250, enc: -80 });
  });
});

/**
 * FOYER UNIQUE de la concaténation « Traits du TYPE + Améliorations d'INSTANCE » (MDG 54 l.82, MDG 55 l.63).
 *
 * Le JSDoc de `navalTraitsDe` AFFIRME que personne ne réécrit ce spread ; cette garde le MESURE, sinon
 * l'affirmation ne serait qu'un commentaire. Les deux porteurs du repo (`Combatant.creatureId` +
 * `upgrades` ; `CampaignVessel.vehicleId` + `upgrades`) se réduisent au MÊME couple, et n'ont qu'un
 * ADAPTATEUR chacun — un 3ᵉ site qui recomposerait la liste à la main perdrait l'ORDRE (le Trait du
 * type prime) sans qu'aucun test métier ne rougisse.
 */
describe('navalTraitsDe — foyer UNIQUE de la concaténation type + instance', () => {
  /** Le spread mesuré : un `...(<x>.traits ?? [])` suivi d'un `...(<y>.upgrades ?? [])`. */
  const RECOMPOSE = /\.\.\.\([^)]*traits\s*\?\?\s*\[\]\)\s*,\s*\.\.\.\([^)]*upgrades\s*\?\?\s*\[\]\)/;

  it('AUCUN site de `src/**` ne recompose la liste hors du foyer', () => {
    const fautifs: string[] = [];
    for (const { rel, text } of readCorpus(['src'], { tests: true })) {
      // Le FOYER (`navalTraits.ts`) et CE fichier sont hors mesure : leur corps EST le motif.
      if (rel.endsWith('/navalTraits.ts') || rel.endsWith('naval-traits.test.ts')) continue;
      text.split('\n').forEach((l, i) => {
        if (RECOMPOSE.test(l)) fautifs.push(`${rel.slice('src/'.length)}:${i + 1}`);
      });
    }
    expect(
      fautifs,
      'site(s) recomposant « Traits du type + Améliorations d’instance » à la main : passer par `hullNavalTraits` ' +
        '(Combatant) ou `vesselNavalTraits` (CampaignVessel) — l’ORDRE des deux listes est porteur (MDG 54 l.82, MDG 55 l.63).',
    ).toEqual([]);
  });

  it('le détecteur MORD : une recomposition INJECTÉE est vue (sans quoi le vert serait vide)', () => {
    expect(RECOMPOSE.test('  const t = [...(vd?.traits ?? []), ...(hull.upgrades ?? [])];')).toBe(true);
    expect(RECOMPOSE.test('  const t = hullNavalTraits(hull);')).toBe(false);
  });

  it('les deux ADAPTATEURS rendent la MÊME liste pour le même couple, dans l’ordre type → instance', () => {
    const upgrades = [{ id: 'blindage-fer' }];
    const hull = { creatureId: 'barge-fluviale', upgrades } as unknown as Parameters<typeof hullNavalTraits>[0];
    const attendu = [...findVehicleById('barge-fluviale')!.ship!.traits, ...upgrades];
    expect(hullNavalTraits(hull)).toEqual(attendu);
    expect(vesselNavalTraits({ vehicleId: 'barge-fluviale', upgrades })).toEqual(attendu);
    expect(navalTraitsDe('barge-fluviale', upgrades, undefined)).toEqual(attendu);
    // Porteur inconnu / absent : liste vide, jamais une exception.
    expect(navalTraitsDe(undefined, undefined, undefined)).toEqual([]);
    expect(vesselNavalTraits(null)).toEqual([]);
  });
});

describe('une quantité de coque écrite en formule se compte, ou lève : aucun 0 muet (#5460)', () => {
  const LIVRE = { book: 'livre-de-coque', page: 1 };
  const amelioration = (id: string, passive: object[]) => ({ id, type: 'naval-traits' as const, label: id, kind: 'amelioration' as const, passive, source: LIVRE, desc: 'Amélioration de test.' });
  const CAT = catalogueAvec({ 'naval-traits.json': [
    amelioration('composee', [{ op: 'ap', localisation: 'corps', amount: { sum: [1, 2] } }, { op: 'skillDRBonus', skill: { id: 'voile' }, bonus: { sum: [1, 1] } }]),
    amelioration('d-un-acteur', [{ op: 'skillDRBonus', skill: { id: 'voile' }, bonus: { bonusOf: 'agilite' } }]),
  ] } as never);
  it('la somme donne ses PA et son DR ; un Bonus de Caractéristique, qu’aucune coque n’a, lève', () => {
    expect([hullArmourBonus([{ id: 'composee' }], false, CAT), navalSkillTestDR([{ id: 'composee' }], 'voile', CAT)]).toEqual([3, 2]);
    expect(() => navalSkillTestDR([{ id: 'd-un-acteur' }], 'voile', CAT)).toThrow('sans acteur');
  });
});

describe('ce qu’une Amélioration coûte à la coque (MDG 56 l.43, l.99 ; MSRC 39 l.37, l.115, l.137)', () => {
  const LIVRE = { book: 'livre-de-coque', page: 1 };
  const amelioration = (id: string, champs: object) => ({ id, type: 'naval-traits' as const, label: id, kind: 'amelioration' as const, source: LIVRE, desc: 'Amélioration de test.', ...champs });
  const CAT = catalogueAvec({ 'naval-traits.json': [
    amelioration('surcout', { reparation: { surcoutPct: 50 } }),
    amelioration('surcout-et-cran', { reparation: { surcoutPct: 100, crans: 1 } }),
    amelioration('rouillable', { rouille: true, passive: [{ op: 'ap', localisation: 'corps', amount: 2 }] }),
    amelioration('inoxydable', { passive: [{ op: 'ap', localisation: 'corps', amount: 1 }] }),
    amelioration('spacieuse', { capacityPct: 75 }),
    amelioration('voilure-fragile', { fragile: { localisation: { id: 'greement' }, facteur: 2 } }),
  ] } as never);
  it('les surcoûts de réparation s’ajoutent, et chaque cran durcit le Test', () => {
    expect([facteurDeReparation([], CAT), facteurDeReparation([{ id: 'surcout' }], CAT), facteurDeReparation([{ id: 'surcout' }, { id: 'surcout-et-cran' }], CAT)]).toEqual([1, 1.5, 2.5]);
    expect([difficulteDeReparation('intermediaire', [{ id: 'surcout' }], CAT), difficulteDeReparation('intermediaire', [{ id: 'surcout-et-cran' }], CAT)]).toEqual(['intermediaire', 'complexe']);
  });
  it('une coque Salie perd le Blindage qui rouille, et lui seul', () => {
    const traits = [{ id: 'rouillable' }, { id: 'inoxydable' }];
    expect([hullArmourBonus(traits, false, CAT), hullArmourBonus(traits, true, CAT)]).toEqual([3, 1]);
  });
  it('la part de Contenance s’ajoute à celle du type', () => {
    const nue = contenanceDuNavire('cogue', undefined, CAT);
    expect(contenanceDuNavire('cogue', [{ id: 'spacieuse' }], CAT)).toBe(Math.round(nue * 1.75));
  });
  it('l’emplacement fragile, et lui seul, multiplie les Dégâts', () => {
    const hull = { creatureId: 'cogue', upgrades: [{ id: 'voilure-fragile' }] } as unknown as Combatant;
    expect(fragiliteDuLieu(hull, 'greement', CAT)).toEqual({ amelioration: 'voilure-fragile', facteur: 2 });
    for (const lieu of ['coque', undefined]) expect(fragiliteDuLieu(hull, lieu, CAT)).toBeUndefined();
  });
  it('un coup de canon au gréement fragile compte double, ailleurs non, et sa touche nomme l’Amélioration', () => {
    const coque = { ...vehicleCombatant(findVehicleById('cogue')!)!, id: 'coque', upgrades: [{ id: 'voilure-fragile' }] };
    const canon = { label: 'Canon', type: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [] } as unknown as Weapon;
    const servant = combattantDeTest({ id: 'servant', label: 'Servant', camp: 'groupe' });
    const coup = (lieu: string) => {
      const jet = garanti(Array.from({ length: 60 }, (_, i) => i + 1).find((d) => emplacementDuJet(coque, d, undefined, CAT) === lieu), lieu, 'jet');
      return rederivePassiveAttack(servant, coque, canon, { roll: jet, target: 60, success: verdictFixe(true), sl: drFixe(4), isDouble: false }, 'distance', { catalogue: CAT, deFace: false });
    };
    const [voiles, flanc] = [coup('greement'), coup('coque')];
    expect(voiles.damage).toBe(flanc.damage);
    expect(voiles.woundsLost).toBe(flanc.woundsLost! + voiles.damage!);
    expect(voiles.issue).toMatchObject({ fragile: { amelioration: 'voilure-fragile', facteur: 2 } });
    expect(flanc.issue).not.toHaveProperty('fragile');
  });
  it('une munition qui promet un Critique de coque le fait dès son DR, à sa Localisation, sur une coque qui la porte (MSRC 39 l.177)', () => {
    const MUNITION = 'boulet-enchaine-de-test';
    const cat = catalogueAvec({ 'trappings.json': [{
      id: MUNITION, type: 'trappings', label: 'Boulet de test', accord: 'masculin', categorie: 'ammunition', subType: { id: 'munition-de-siege' }, enc: 1, availability: 'rare', reach: null,
      localisation: null, pa: null, damage: null, qualities: [], price: { gold: 1, silver: 0, brass: 0 }, desc: 'Munition de test.', source: LIVRE, critiqueDeCoque: { localisation: { id: 'greement' }, dr: 4 },
    }] } as never);
    const servant = combattantDeTest({ id: 'servant', label: 'Servant', camp: 'groupe' });
    const coup = (vehicule: string, sl: number, munition?: string) => {
      const coque = { ...vehicleCombatant(findVehicleById(vehicule)!)!, id: 'coque' };
      const canon = { label: 'Canon', type: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [], ...(munition ? { munition } : {}) } as unknown as Weapon;
      const roll = garanti(Array.from({ length: 60 }, (_, i) => i + 1).find((d) => d % 11 && emplacementDuJet(coque, d, undefined, cat) !== 'greement'), vehicule, 'jet hors du gréement');
      const { critical, emplacement } = rederivePassiveAttack(servant, coque, canon, { roll, target: 60, success: verdictFixe(true), sl: drFixe(sl), isDouble: false }, 'distance', { catalogue: cat, deFace: false });
      return { critical, lieu: emplacement?.id };
    };
    expect(coup('cogue', 4, MUNITION)).toEqual({ critical: true, lieu: 'greement' });
    expect([coup('cogue', 3, MUNITION).critical, coup('cogue', 4).critical]).toEqual([false, false]);
    expect(coup('barque-fluviale', 4, MUNITION).critical, 'une coque sans voiles').toBe(false);
  });
});
