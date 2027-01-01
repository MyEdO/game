/**
 * #1657 — le coup à l'ÉQUIPAGE d'un Critique de coque : son JET vit dans le nœud `test` du Flow
 * (B2c), et ce nœud part par la PORTE canonique au lieu d'être roulé dans le moteur (B3-2).
 *
 * Contrat POSITIF, mesuré sur la donnée RÉELLE (`critiques-de-coque.json`) :
 *  1. le nœud est LU par la grammaire partagée — `noeudTest(flowSchema, { difficulteRequise: true,
 *     echecSeulServi: 'plat' })` accepte les nœuds de la base, et REFUSE nominativement un nœud sans
 *     `difficulty`, un nœud à branche de réussite peuplée, un nœud à `echec` embranché ;
 *  2. le porteur ne garde que ce qu'il DÉCRIT — QUI encaisse (`crewTarget`) ; il ne redit ni le
 *     sujet du jet, ni sa Difficulté, ni la conséquence ;
 *  3. un coup SANS jet n'est pas une épreuve : il porte `ops` (MSRC 29 l.39), et le XOR
 *     `test` ⊕ `ops` est verrouillé par le schéma ;
 *  4. `applyCrewHit` DÉSIGNE et REND : sur chaque porteur RÉEL, il rend exactement les victimes que
 *     la rangée vise, le nœud AUTHORÉ tel quel, et ne tire AUCUN dé — aucune Blessure ne tombe hors
 *     d'une fenêtre ;
 *  5. l'ENJEU est posé par le PRODUCTEUR (`lireCritiqueDeNavire`) et renvoie à SA rangée dans la
 *     catégorie Codex des rangées de coque.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';

import { applyCrewHit, lireCritiqueDeNavire, stationOuverte } from '../engine/shipCritical';
import { hullNavalTraits } from '../engine/navalTraits';
import { spellOps } from '../engine/flowCore';
import { hydratePoste } from '../engine/items/postes';
import { categorieDeLEntreeDeLEnjeu, texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import type { Combatant, ShipPoste } from '../engine/types';
import { documentsDeCritiques } from '../data/schemas/catalogue/shipCriticals';
import { shipCrewHitSchema } from '../data/schemas/grammaire/mecanique/usages';
import { flowSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { noeudTest } from '../data/schemas/grammaire/mecanique/tests';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';

const catalogue = catalogueDeTest(livreDe(catalogueDuBanc()));

/** LE schéma du PORTEUR, celui que `shipCritEntrySchema` compose — jamais une recomposition locale :
 *  une option perdue dans `grammaire/mecanique/usages.ts` doit rougir ICI. */
const schemaDuCoup = shipCrewHitSchema;

/** Les porteurs de coup, LUS dans la donnée — jamais une liste d'ids écrite ici. */
const coups = () =>
  documentsDeCritiques(catalogue).flatMap(({ document }) =>
    document.entries.flatMap((e) => (e.crewHit ? [{ fichier: document.id, id: e.id, hit: e.crewHit }] : [])));

/** Les porteurs de coup RÉSOLUS par le producteur (dé FORCÉ sur le `min` de la rangée → c'est bien SA
 *  ligne qui sort) — la seule voie par laquelle le noyau les voit. */
const coupsResolus = () =>
  documentsDeCritiques(catalogue).flatMap((critiques) => critiques.document.entries
    .filter((e) => e.crewHit)
    .map((e) => ({ fichier: critiques.document.id, id: e.id, resolu: lireCritiqueDeNavire(critiques, e.min ?? null, catalogue) })));

/** Marin minimal — assez pour `testValue` (Ag/I) + `applyOps` wounds (BE=3, PA=0). */
const sailor = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, camp: 'neutre',
    characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 42, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
    skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
    armour: { corps: 0 }, wounds: blessuresDeBase(40), advantage: elanFixe(0), ...over,
  })) as unknown as Combatant;

/** Coque RÉELLE (`barge-fluviale`) : elle porte le Trait naval `cale`, donc TOUTES les stations que
 *  les rangées de ce train visent (pont/avirons/cale) sont OUVERTES, `machines` par sa vapeur à son bord — la désignation se
 *  mesure sans être masquée par le gate `requiresTrait` (`MSRC 29 l.51`), qui a ses propres morsures. */
const coqueAvecPostes = ([un, deux]: string[]): Combatant => combattantDeTest({
  id: 'hull', creatureId: 'barge-fluviale', upgrades: [{ id: 'propulsion-a-vapeur' }],
  postes: [un, deux].map((id, i): ShipPoste => ({ ...hydratePoste({ engin: { id: 'canon-petit' } }, `p${i}`, catalogue), side: 'tribord', crewIds: [id] })),
});

describe('coup à l’équipage — le JET vit dans le nœud `test` du Flow (#1657 B2c)', () => {
  it('les porteurs sont LUS par la grammaire partagée, et chacun dit ce qu’il est', () => {
    const tous = coups();
    expect(tous.length, 'la sonde mesure quelque chose').toBe(29);
    expect(tous.filter((c) => c.hit.test).map((c) => c.id)).toEqual([
      // Les CINQ rangées du gréement MDG (MDG 70 l.59/MDG 70 l.62/MDG 70 l.65/MDG 70 l.65/MDG 70 l.66) : « sous peine de tomber »
      // — leur échec fait CHUTER (op `fall`, hauteur au livre MDG 70 l.35), #1657 B3-2b-c.
      'vergue-detachee', 'greement-degrade', 'voiles-detruites', 'vergue-brisee', 'mat-brise',
      'coque-degradee', 'gouvernail-endommage', 'quille-dechiquetee', 'gouvernail-brise',
      'bancs-disperses', 'bancs-fracasses', 'canon-detache', 'fuite-de-vapeur',
      'greement-fluvial', 'superstructure-fluvial', 'fuite-de-vapeur-fluvial',
      'pont-aerien',
    ]);
    // Aucun Test appelé par le livre → pas de nœud : MSRC 29 l.39 « les échardes infligent +5 Dégâts
    // aux rameurs », MSRC 29 l.43 « … au timonier », EDOC 047 l.34, l.38, MDG 56 l.117-155, MSRC 39 l.248-258, EW 17 l.24-40.
    expect(tous.filter((c) => c.hit.ops).map((c) => c.id)).toEqual(['explosion', 'rames-fluvial', 'gouvernail-fluvial', 'explosion-fluvial', 'vehicule-renverse', 'siege-ou-chargement-troue', 'brancard-brise',
      'engin-fuite', 'engin-surchauffe', 'engin-piece-hors-service', 'engin-immobilise', 'engin-fusion']);

    for (const { fichier, id, hit } of tous) {
      expect(Boolean(hit.test) !== Boolean(hit.ops), `${fichier}/${id} : XOR test ⊕ ops rompu`).toBe(true);
      if (!hit.test) continue;
      expect(parserSousCatalogue(schemaDuCoup, hit, catalogue).success, `${fichier}/${id} : porteur refusé par la grammaire`).toBe(true);
      // Le PORTEUR ne redit rien du jet : ni sujet, ni Difficulté, ni conséquence.
      expect(Object.keys(hit).filter((k) => k !== 'test' && k !== 'crewTarget'), `${fichier}/${id}`).toEqual([]);
      // La branche de RÉUSSITE est vide : seul l'échec est servi.
      expect(spellOps(hit.test.reussite, 'target'), `${fichier}/${id} : branche reussite peuplée`).toEqual([]);
      expect(spellOps(hit.test.echec, 'target').length, `${fichier}/${id} : branche echec vide`).toBeGreaterThan(0);
    }
  });

  it('le SCHÉMA DU PORTEUR refuse ce que le moteur ne saurait pas jouer (difficulté absente, réussite peuplée, échec embranché, aucune issue)', () => {
    const porteur = coups().find((c) => c.hit.test)!.hit;
    const noeud = porteur.test!;
    const avec = (n: unknown) => ({ ...porteur, test: n });
    // La branche de RÉUSSITE peuplée et l'ÉCHEC EMBRANCHÉ sont des charges VALIDES en soi : seul le
    // resserrement `echecSeulServi` les refuse. On le PROUVE en les repassant au contrat NON resserré
    // (patron `disease-noeud-test.test.ts`) — sans quoi une charge malformée rendrait l'assertion VACUE.
    const sansEchecSeul = noeudTest(flowSchema, { difficulteRequise: true });
    const reussitePeuplee = { ...noeud, reussite: noeud.echec };
    const echecEmbranche = { ...noeud, echec: { kind: 'si', condition: { kind: 'flag', expr: 'x' }, alors: noeud.echec } };
    expect(parserSousCatalogue(sansEchecSeul, reussitePeuplee, catalogue).success, 'la charge « réussite peuplée » est INVALIDE en soi — l’assertion serait vacue').toBe(true);
    expect(parserSousCatalogue(sansEchecSeul, echecEmbranche, catalogue).success, 'la charge « échec embranché » est INVALIDE en soi — l’assertion serait vacue').toBe(true);

    expect(parserSousCatalogue(schemaDuCoup, avec({ ...noeud, test: { ...noeud.test, difficulty: undefined } }), catalogue).success, 'un nœud sans Difficulté passe').toBe(false);
    expect(parserSousCatalogue(schemaDuCoup, avec(reussitePeuplee), catalogue).success, 'une branche de réussite peuplée passe').toBe(false);
    expect(parserSousCatalogue(schemaDuCoup, avec(echecEmbranche), catalogue).success, 'un échec embranché passe').toBe(false);
    const certain = coups().find((c) => c.hit.ops)!.hit.ops;
    expect(parserSousCatalogue(schemaDuCoup, { ...porteur, ops: certain }, catalogue).success, 'des ops puis l’épreuve, SWC 05 l.95').toBe(true);
    expect(parserSousCatalogue(schemaDuCoup, { crewTarget: porteur.crewTarget, ops: [] }, catalogue).success, 'un porteur aux ops vides passe').toBe(false);
    expect(parserSousCatalogue(schemaDuCoup, { crewTarget: { stations: ['pont'] } }, catalogue).success, 'un porteur sans aucune issue passe').toBe(false);
    // La CIBLE est REQUISE et FERMÉE : elle se déclare, elle se choisit dans les catalogues, et une
    // liste de stations en porte au moins une.
    expect(parserSousCatalogue(schemaDuCoup, { test: noeud }, catalogue).success, 'un porteur SANS cible passe').toBe(false);
    expect(parserSousCatalogue(schemaDuCoup, avec(noeud) as object && { ...porteur, crewTarget: 'deck' }, catalogue).success, 'le mot-valise « deck » passe encore').toBe(false);
    expect(parserSousCatalogue(schemaDuCoup, { ...porteur, crewTarget: { stations: [] } }, catalogue).success, 'une liste de stations VIDE passe').toBe(false);
    expect(parserSousCatalogue(schemaDuCoup, { ...porteur, crewTarget: { stations: ['gaillard-d-arriere'] } }, catalogue).success, 'une station hors catalogue passe').toBe(false);
    expect(parserSousCatalogue(schemaDuCoup, { ...porteur, crewTarget: { role: 'grand-amiral' } }, catalogue).success, 'un rôle hors catalogue passe').toBe(false);
  });
});

describe('coup à l’équipage — le moteur DÉSIGNE et REND, il ne roule plus (#1657 B3-2)', () => {
  it('chaque porteur RÉEL : victimes = la désignation `crewTarget`, nœud rendu TEL QUEL, aucun dé d’issue', () => {
    for (const { fichier, id, resolu } of coupsResolus()) {
      const hit = resolu.crewHit!;
      const ids = ['m1', 'm2', 'm3'];
      // Chaque marin est ÉPINGLÉ à la station/au rôle que la rangée vise : la désignation se mesure
      // sur l'épinglage RÉEL, jamais sur une inférence (MDG 70 l.29, MSRC 29 l.35/l.39/l.43/l.51).
      const cible = hit.crewTarget;
      const epingle = 'poste' in cible ? {} : 'occupants' in cible ? {} : 'role' in cible ? { shipRole: cible.role.id } : { station: cible.stations[0] };
      const equipage = ids.map((i) => Object.assign(sailor(i), epingle));
      const designe = 'poste' in cible || ('occupants' in cible && (cible.occupants === 'un' || cible.occupants === 'unOuChargement'));
      // La barge n’a ni station « dedans » ni poste de chaudière : le coup qui les vise n’y trouve personne. EW 17 l.24, l.36
      const absente = 'occupants' in cible ? !!cible.bord : 'stations' in cible && !cible.stations.some((s) => stationOuverte('barge-fluviale', hullNavalTraits(coqueAvecPostes(ids), catalogue), s, catalogue));
      const attendues = absente ? [] : designe ? ['m2'] : ids;
      const des = new Map(designe ? ['equipage.poste', 'equipage.occupant'].map((cle) => [cle, 2] as const) : []);
      const out = applyCrewHit(coqueAvecPostes(ids), equipage, hit, des, catalogue);

      expect(out.victims, `${fichier}/${id} : victimes`).toEqual(attendues);
      if (hit.test) {
        expect(out.testFlow, `${fichier}/${id} : le nœud AUTHORÉ n’est pas rendu tel quel`).toBe(hit.test);
        expect(out.ops, `${fichier}/${id} : une conséquence certaine double l’épreuve`).toEqual([]);
      } else {
        expect(out.ops, `${fichier}/${id} : la conséquence certaine n’est pas rendue telle quelle`).toBe(hit.ops);
      }
      expect(equipage.map((c) => c.wounds.current), `${fichier}/${id} : Blessures hors de la porte`).toEqual([40, 40, 40]);
    }
  });

  it('ENJEU posé par le producteur : chaque nœud renvoie à SA rangée, dans la catégorie des rangées de coque', () => {
    const mesures = coupsResolus().filter(({ resolu }) => resolu.crewHit?.test);
    expect(mesures.length, 'la sonde du producteur n’a rien mesuré').toBe(17);
    for (const { fichier, id, resolu } of mesures) {
      const stake = resolu.crewHit!.test!.test.stake;
      if (!stake || !('key' in stake)) throw new Error(`${fichier}/${id} : nœud sans enjeu de catalogue`);
      expect(texteDeLEnjeu(stake.key, catalogue), `${fichier}/${id} : enjeu inconnu`).toBeDefined();
      expect({ category: categorieDeLEntreeDeLEnjeu(stake.key, catalogue), id: stake.key.entryId }, `${fichier}/${id} : renvoi hors de sa propre rangée`)
        .toEqual({ category: 'rangeesDeCritiqueDeCoque', id });
    }
  });
});
