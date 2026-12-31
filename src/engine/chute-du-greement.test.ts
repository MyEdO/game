import { shipSizeOfLength } from './coque';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { applyCrewHit } from './shipCritical';
import { critiqueLu, critiquesDe } from './shipCritical.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { hullShipSize } from './shipBuild';
import { hasCondition } from './conditions';
import { findFallTable } from '../data/schemas/catalogue/shipCriticals';
import { shipConstruction } from '../data';
import type { Combatant } from './types';
import { schema as tablesDeCoqueSchema } from '../data/schemas/defs/mer/tables-de-coque';
import type * as tablesDeCoqueDef from '../data/schemas/defs/mer/tables-de-coque';
import tablesDeCoqueJson from '../data/tables-de-coque.json';
import { datasetDe } from '../data/schemas/datasets';
import { setDataset } from '../data/overrides';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { opsAuxDes } from './opsAuxDes.testkit';
import { makeRNG } from './dice';

// #1657 B3-2b-c — TOMBER DU GRÉEMENT (MDG 70 l.27-37).
//
// « Plusieurs Critiques peuvent faire tomber un Personnage du gréement. Consultez le tableau qui suit
// pour déterminer de quelle hauteur il tombe. Dans cette situation, les Personnages dans le nid-de-pie
// doivent aussi effectuer un Test pour savoir s'ils tombent, et vont tomber d'encore plus haut que ceux
// qui sont sur le gréement. » (MDG 70 l.31)
//
// Contrats POSITIFS, mesurés sur les rangées RÉELLES de `critiques-de-coque.json` (aucune fixture de
// `crewHit` écrite ici — une rangée qui change de cible ou de Difficulté doit rougir) :
//  1. les CINQ rangées « sous peine de tomber » (MDG 70 l.61/l.64/l.65/l.66/l.66) portent leur épreuve
//     d'Athlétisme à la Difficulté IMPRIMÉE, une seule pour les DEUX présences (MDG 70 l.31) ;
//  2. « Mât brisé » sur une coque MOYENNE : le gréement ET le nid-de-pie sont dans les victimes de la
//     MÊME épreuve ; l'échec fait tomber de 2d10 m et de 25 m (MDG 70 l.37-39), Dégâts 3/m + 1d10 réduits
//     par le seul BE et État À Terre si la perte dépasse le BE (LDB 15 l.80, l.84) ;
//  3. le nid-de-pie tombe TOUJOURS de plus haut que le gréement (MDG 70 l.31), sur les trois bandes ;
//  4. la table couvre les SEPT Tailles du tableau standard (MDG 55 l.17-24) — aucune coque n'a de
//     hauteur muette ;
//  5. hors contexte de coque, l'op NOMME son anomalie : jamais une chute de 0 m en silence ;
//  6. la formule de chute (LDB 15 l.80) n'a qu'UN foyer dans tout `src/**`.
//
// Le RNG est SEEDÉ (`makeRNG`) : ces contrats ne dépendent d'aucune horloge.

/** Marin minimal — `applyOps` (BE 3, PA 0) et `exposedCrew` (vivant, PB > 0) ont ce qu'il leur faut. */
const marin = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, label: id, camp: 'neutre',
    characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 42, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
    skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
    armour: { corps: 0 }, wounds: blessuresDeBase(200), advantage: elanFixe(0), ...over,
  })) as unknown as Combatant;

/** Coque d'un véhicule RÉEL. `upgrades` = Améliorations d'INSTANCE (le nid-de-pie s'achète, MDG 56 l.103). */
const coque = (vehicleId: string, upgrades: { id: string }[] = []): Combatant =>
  ({ id: 'hull', bodyShape: 'vehicule', creatureId: vehicleId, upgrades } as unknown as Combatant);

/** Une rangée RÉELLE du gréement, tirée par le producteur avec son dé FORCÉ — jamais un littéral. */
const rangee = (min: number) => critiqueLu('navire', 'greement', min);

/** Les ops de la branche d'ÉCHEC, telles qu'elles sont AUTHORÉES (la porte joue cette branche). */
const opsDEchec = (min: number): GameOp[] => {
  const fail = rangee(min).crewHit!.test!.echec as { kind: string; effet: { type: string; ops: GameOp[] } };
  return fail.effet.ops;
};

/** Le patrouilleur : 25 m → Taille MOYENNE (MDG 55 l.21 : 21-35) ; sa Taille est LUE, pas supposée. */
const MOYENNE = coque('bateau-de-patrouille', [{ id: 'nid-de-pie' }]);

describe('les CINQ rangées du gréement jouent leur Test (MDG 70, règle 7 : plus rien en prose seule)', () => {
  const ATTENDU: [number, string, string][] = [
    [3, 'vergue-detachee', 'accessible'], //   MDG 70 l.59
    [6, 'greement-degrade', 'intermediaire'], // MDG 70 l.62
    [7, 'voiles-detruites', 'accessible'], //  MDG 70 l.63
    [9, 'vergue-brisee', 'intermediaire'], //  MDG 70 l.65
    [10, 'mat-brise', 'complexe'], //          MDG 70 l.66
  ];

  it.each(ATTENDU)('d10 %i — « %s » : Athlétisme %s, UNE épreuve pour le gréement ET le nid-de-pie', (min, id, difficulty) => {
    const crit = rangee(min as number);
    expect(crit.critique.rangee.id).toBe(id);
    const hit = crit.crewHit!;
    expect(hit.crewTarget, 'MDG 70 l.29 : « les Personnages dans le nid-de-pie doivent AUSSI effectuer un Test »')
      .toEqual({ stations: ['greement', 'nid-de-pie'] });
    expect(hit.test!.test.skill).toEqual({ id: 'athletisme' });
    expect(hit.test!.test.difficulty).toBe(difficulty);
    expect(opsDEchec(min as number).map((o) => o.op), 'l’échec fait TOMBER — pas « À Terre »').toEqual(['fall']);
  });

  it('les 5 sont exactement celles dont la prose dit « Si un Personnage se TROUVE dans le gréement »', () => {
    const table = critiquesDe('navire', 'greement').tirage!.rows;
    const avecCoup = table.filter((e) => e.crewHit).map((e) => e.id);
    const presenceImmediate = table.filter((e) => /se trouve dans le gréement/.test(e.note ?? '')).map((e) => e.id);
    expect(avecCoup).toEqual(ATTENDU.map(([, id]) => id));
    expect(avecCoup, 'la prose et la mécanique disent la MÊME chose').toEqual(presenceImmediate);
    // `cordages-rompus` (MDG 70 l.57) dit AUSSI « sous peine de tomber du gréement », mais sa condition est
    // un GESTE À VENIR (« Si un membre d'équipage GRIMPE au gréement », 25 %) : ce n'est pas un coup à
    // l'équipage du Critique, et le moteur n'a pas de Trigger de changement de station (inventaire #1657).
    const grimpe = table.filter((e) => /grimpe au gréement/.test(e.note ?? '')).map((e) => e.id);
    expect(grimpe).toEqual(['cordages-rompus']);
    expect(avecCoup).not.toContain('cordages-rompus');
  });
});

describe('« Mât brisé » (MDG 70 l.66) : les deux présences tombent, chacune de SA hauteur (MDG 70 l.33-37)', () => {
  it('gréement ET nid-de-pie sont visés par la MÊME épreuve', () => {
    const gabier = marin('gabier', { station: 'greement' } as Partial<Combatant>);
    const vigie = marin('vigie', { camp: 'groupe', station: 'nid-de-pie' } as Partial<Combatant>);
    const pontier = marin('pontier', { station: 'pont' } as Partial<Combatant>);

    const out = applyCrewHit(MOYENNE, [gabier, vigie, pontier], rangee(10).crewHit!, undefined);
    expect(out.victims, 'une épreuve, deux présences — le pont est épargné').toEqual(['gabier', 'vigie']);
    expect(out.stationsFermees, 'le nid-de-pie est OUVERT : la coque porte l’Amélioration (MDG 56 l.103)').toEqual([]);
    expect(out.testFlow, 'le nœud part par la porte, il n’est pas roulé ici').toBeTruthy();
  });

  it('sans l’Amélioration « nid-de-pie », la station est FERMÉE et nommée (MDG 56 l.103)', () => {
    const vigie = marin('vigie', { station: 'nid-de-pie' } as Partial<Combatant>);
    const gabier = marin('gabier', { station: 'greement' } as Partial<Combatant>);
    const out = applyCrewHit(coque('bateau-de-patrouille'), [gabier, vigie], rangee(10).crewHit!, undefined);
    expect(out.victims).toEqual(['gabier']);
    expect(out.stationsFermees).toEqual(['nid-de-pie']);
  });

  it('l’ÉCHEC applique la chute : 2d10 m au gréement, 25 m au nid-de-pie (Moyenne), Dégâts LDB 15 l.80', () => {
    const ops = opsDEchec(10);
    for (let seed = 1; seed <= 40; seed++) {
      const gabier = marin('gabier', { station: 'greement' } as Partial<Combatant>);
      const vigie = marin('vigie', { station: 'nid-de-pie' } as Partial<Combatant>);
      const be = 3; // Endurance 31 → BE 3
      // Le fait de la chute ouvre le journal de chaque op ; les faits de ses États le suivent.
      const chutes = [
        opsAuxDes(gabier, ops, { auteurId: null, idNeuf: idsDeTest, hull: MOYENNE }, makeRNG(seed))[0],
        opsAuxDes(vigie, ops, { auteurId: null, idNeuf: idsDeTest, hull: MOYENNE }, makeRNG(seed))[0],
      ].map((e) => (e.sorte === 'fait' && e.fait.genre === 'chute' ? e.fait : undefined));
      expect(chutes.map((f) => f?.table), 'MDG 70 l.33').toEqual([{ id: 'tomberDuGreement' }, { id: 'tomberDuGreement' }]);
      const metres = chutes.map((f) => f!.valeur);
      expect(metres[0], `seed ${seed} : gréement = 2d10 m`).toBeGreaterThanOrEqual(2);
      expect(metres[0], `seed ${seed} : gréement = 2d10 m`).toBeLessThanOrEqual(20);
      expect(metres[1], 'nid-de-pie : 25 m, hauteur FIXE du livre').toBe(25);
      expect(metres[1], 'MDG 70 l.31 : « vont tomber d’encore plus haut »').toBeGreaterThan(metres[0]);
      // 3 Dégâts/m + 1d10, réduits par le BE et par lui seul (LDB 15 l.80).
      const perdu = (c: Combatant, m: number) => {
        const lost = 200 - c.wounds.current;
        expect(lost, `seed ${seed} : ${c.id} 3×${m} + 1d10 − BE`).toBeGreaterThanOrEqual(3 * m + 1 - be);
        expect(lost).toBeLessThanOrEqual(3 * m + 10 - be);
        // « Si vous subissez plus de Points de Blessure … que votre Bonus d'Endurance » (l.84).
        expect(hasCondition(c, 'a-terre'), `seed ${seed} : ${c.id} À Terre ⇔ perte > BE`).toBe(lost > be);
      };
      perdu(gabier, metres[0]);
      perdu(vigie, metres[1]);
    }
  });
});

describe('la TABLE de hauteur (MDG 70 l.33-37) est en donnée, et elle est TOTALE', () => {
  const table = findFallTable('tomberDuGreement', catalogueDuProcessus())!;

  it('les SEPT Tailles du tableau standard sont couvertes (MDG 55 l.17-24) — aucune coque muette', () => {
    const couvertes = table.bandes.flatMap((b) => b.sizes).sort();
    const toutes = shipConstruction.standard.map((r) => r.size).sort();
    expect(couvertes).toEqual(toutes);
    expect(new Set(couvertes).size, 'aucune Taille dans DEUX bandes').toBe(couvertes.length);
  });

  it('chaque bande fait tomber le nid-de-pie de plus haut que le gréement (MDG 70 l.29)', () => {
    for (const b of table.bandes) {
      const des = b.hauteurs.greement as { dice: { n: number; sides: number } };
      const nid = b.hauteurs['nid-de-pie'] as number;
      expect(nid, `bande ${b.sizes.join('/')}`).toBeGreaterThan(des.dice.n * des.dice.sides);
    }
  });

  it('la Taille se DÉDUIT de la longueur, elle ne s’authore pas sur la coque', () => {
    expect(hullShipSize(MOYENNE)).toBe('moyenne');
    expect(shipSizeOfLength(entreeDe('vehicles', 'bateau-de-patrouille', catalogueDuProcessus())!.ship!.longueurM)).toBe('moyenne');
    expect(hullShipSize(coque('chariot-leger')), 'un véhicule sans profil naval n’a pas de Taille de bateau').toBeUndefined();
  });
});

/**
 * LE SCHÉMA REFUSE ce que le moteur ne saurait lire (sonde du juge de diff promue en test, #1657) :
 * la colonne d'une bande est keyée par un ID DE STATION (`stations.json`) et sa bande par une
 * TAILLE de bateau (MDG 55 l.17-24). Une coquille d'authoring (« nid-de-pi ») rendrait la station
 * MUETTE au runtime — l'op nommerait bien son anomalie, mais au moment de la chute : le parse la
 * refuse AVANT, nominativement.
 */
describe('la table de chute est FERMÉE au parse (stations et Tailles du catalogue, jamais du texte libre)', () => {
  const doc = () => structuredClone(datasetDe<typeof tablesDeCoqueDef>(tablesDeCoqueJson));
  const bande0 = (d: ReturnType<typeof doc>) => d[0].tablesDeChute![0].bandes[0];

  it('le JSON RÉEL passe (sinon les refus ci-dessous ne prouveraient rien)', () => {
    expect(parserSousCatalogue(tablesDeCoqueSchema, doc(), catalogueDuProcessus()).success).toBe(true);
  });

  it('clé de station INCONNUE (« nid-de-pi ») → refus NOMINATIF, jamais une colonne muette', () => {
    const d = doc();
    Object.assign(bande0(d), { hauteurs: { greement: { dice: { n: 1, sides: 10 } }, 'nid-de-pi': 12 } });
    const r = parserSousCatalogue(tablesDeCoqueSchema, d, catalogueDuProcessus());
    expect(r.success).toBe(false);
    const dit = JSON.stringify(r.success ? [] : r.error.issues);
    expect(dit).toContain('nid-de-pi');
    expect(dit, 'le refus doit dire QUE LA CLÉ est invalide').toContain('invalid_key');
  });

  it('Taille de bateau INCONNUE (« gigantesque ») → refus, le tableau standard est fermé (MDG 55 l.17-24)', () => {
    const d = doc();
    Object.assign(bande0(d), { tailles: ['gigantesque'] });
    expect(parserSousCatalogue(tablesDeCoqueSchema, d, catalogueDuProcessus()).success).toBe(false);
  });
});

describe('l’op `fall` NOMME ses anomalies (règle 7 : jamais un repli muet)', () => {
  const cible = () => marin('gabier', { station: 'greement' } as Partial<Combatant>);

  it('hors contexte de coque : anomalie nommée, jamais une chute de 0 m', () => {
    const c = cible();
    expect(() => applyOps(c, opsDEchec(10), { auteurId: null, idNeuf: idsDeTest })).toThrow(/aucune Taille de coque/);
    expect(c.wounds.current, 'rien n’a été appliqué en douce').toBe(200);
  });

  it('une table de hauteur référencée absente du catalogue vivant est nommée à l’exécution', () => {
    const ops = opsDEchec(10);
    const tables = [...collectionDuCatalogue('tablesDeCoque', catalogueDuProcessus())];
    expect(findFallTable('tomberDuGreement', catalogueDuProcessus())).toBeDefined();
    setDataset('tablesDeCoque', tables.map(({ tablesDeChute: _chutes, ...table }) => table));
    try {
      expect(() => applyOps(cible(), ops, { auteurId: null, idNeuf: idsDeTest, hull: MOYENNE }))
        .toThrow(/table de hauteur inconnue.*tomberDuGreement/);
    } finally {
      setDataset('tablesDeCoque', tables);
    }
  });

  it('station sans colonne de hauteur : anomalie nommée', () => {
    const pontier = marin('pontier', { station: 'pont' } as Partial<Combatant>);
    expect(() => applyOps(pontier, opsDEchec(10), { auteurId: null, idNeuf: idsDeTest, hull: MOYENNE })).toThrow(/colonne de hauteur/);
    const sansStation = marin('sans-station');
    expect(() => applyOps(sansStation, opsDEchec(10), { auteurId: null, idNeuf: idsDeTest, hull: MOYENNE })).toThrow(/colonne de hauteur/);
  });
});

/**
 * FOYER UNIQUE de la chute (LDB 15 l.80) — `applyFall` (`engine/movement.ts`). La formule « 3 Dégâts
 * par mètre + 1d10 » ne doit exister qu'à CET endroit : un second site (un flux qui recalcule ses
 * dégâts de chute à la main) divergerait le jour où la règle bouge, sans qu'aucun test métier ne rougisse.
 */
describe('« 3 × mètres + 1d10 » n’a qu’UN foyer dans `src/**`', () => {
  /** La formule mesurée : un facteur 3 sur une variable (dans les DEUX ordres — « 3 * m » comme
   *  « m * 3 ») ET un d10, sur la MÊME ligne. Angle mort DÉCLARÉ : une formule éclatée sur deux
   *  lignes (« const base = 3 * m; » puis « base + d10(rng) ») échappe au détecteur — il mesure une
   *  LIGNE, pas une expression. */
  const TROIS_PAR_METRE = /(3\s*\*\s*[A-Za-z_$][\w$]*|[A-Za-z_$][\w$]*\s*\*\s*3)/;
  // Le dé de la formule s'écrit en APPEL (`d10(rng)`) comme en VALEUR REÇUE (`d10Chute`, #1508 : le
  // 1d10 tombe à la porte, `applyFall` le lit) — le détecteur voit le NOM du dé dans les deux cas,
  // sans quoi une copie de la formule sur un dé posé lui échapperait.
  const D10 = /\bd10/i;
  const FORMULE = { test: (l: string) => TROIS_PAR_METRE.test(l) && D10.test(l) };

  it('AUCUN site hors `engine/movement.ts` ne réécrit la formule', () => {
    const fautifs: string[] = [];
    // Le recensement s'EXCLUT lui-même : ses fixtures de morsure ÉCRIVENT la formule qu'il traque.
    for (const { rel, text } of readCorpus(['src'], { tests: true })) {
      if (rel.endsWith('chute-du-greement.test.ts')) continue;
      const nom = rel.slice('src/'.length);
      text.split('\n').forEach((l, i) => {
        if (FORMULE.test(l) && nom !== 'engine/movement.ts') fautifs.push(`${nom}:${i + 1}`);
      });
    }
    expect(fautifs, 'site(s) recalculant les Dégâts de chute : passer par `applyFall` (engine/movement.ts, LDB 15 l.80)').toEqual([]);
  });

  it('le détecteur MORD : la formule INJECTÉE est vue, DANS LES DEUX ORDRES', () => {
    expect(FORMULE.test('  const lost = Math.max(0, 3 * m + d10(rng) - be);')).toBe(true);
    expect(FORMULE.test('  applyFall(c, metres, d10Chute, a);')).toBe(false);
    expect(FORMULE.test('  const lost = Math.max(0, d10(rng) + metres * 3 - be);'), 'ordre inverse').toBe(true);
    expect(FORMULE.test('  const lost = Math.max(0, 3 * m + d10Chute - be);'), 'sur un dé POSÉ aussi').toBe(true);
    expect(FORMULE.test('  const trois = 3 * facteur;'), 'un ×3 SANS dé n’est pas la chute').toBe(false);
  });

  it('une chute du gréement et une chute de la même hauteur connue : mêmes Blessures, même État', () => {
    const duGreement = marin('greement', { station: 'nid-de-pie' } as Partial<Combatant>);
    const connue = marin('connue');
    // 25 m = la colonne nid-de-pie d'une coque Moyenne, sans dé de hauteur : les deux chutes tirent le même 1d10.
    opsAuxDes(duGreement, opsDEchec(10), { auteurId: null, idNeuf: idsDeTest, hull: MOYENNE }, makeRNG(7));
    opsAuxDes(connue, [{ op: 'fall', hauteur: { metres: 25 } }], { auteurId: null, idNeuf: idsDeTest }, makeRNG(7));
    expect(duGreement.wounds.current).toBe(connue.wounds.current);
    expect(hasCondition(duGreement, 'a-terre')).toBe(hasCondition(connue, 'a-terre'));
  });
});
