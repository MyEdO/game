import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { jouerLaFinDuRound } from './combat/passageDuTour';
import { applyCriticalToTarget, instantaneAvantLeCoup } from './combat/critique';
import { resolveAttack } from './combat/resolution';
import { jouerLaFile, subirLesCritiques, type DesDuCritiqueDeNavire } from './critiqueDeNavire.testkit';
import { seedBattleRng } from './battleRng';
import { vehicleCombatant } from '../engine/vehicle';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stacks } from '../engine/pionsDEtat';
import { faitsDe } from '../engine/faits';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { reverseRoll } from '../engine/tests';
import type { Combatant, ShipPoste, Weapon } from '../engine/types';
import { hydratePoste } from '../engine/items/postes';
import { nomDe } from '../engine/nom';
import { fixtureText } from '../i18n/fixtureText';
import { garanti } from '../lib/garanti';
import { deriveManeuverFromCrew, shipManeuverParams } from './shipManeuver';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { documentDeCritiques } from '../engine/shipCritical.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { intentAllowedFor } from './netOwnership';
import { voyageShip } from './voyageEnMer/coque';
import { makeRNG } from '../engine/dice';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { jete, drFixe, verdictFixe } from '../engine/tests.testkit';
import { blessuresDeBase, FICHE_DE_TEST, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { manoeuvreEnCours, rangeeDe, totalDEquipage } from './equipageEnCombat.testkit';
import { emptyScene } from './monde/sceneNeuve';

/**
 * Branchement combat ↔ naval : `applyCriticalToTarget` ouvre, sur une COQUE (`bodyShape:'vehicule'`), la file des
 * Critiques de NAVIRE (MDG 70) au lieu des Traumatismes de PERSONNAGE (LDB 18). Preuve du seam unique :
 * un véhicule encaisse un Coup Critique « comme un Combattant », mais sans Trauma humain — l'effet est un
 * État NAVAL data-driven (Voie d'eau / En flammes) posé par `applyOps`, ou un coup à l'Équipage.
 */
// Une coque alliée, tenue par un siège comme en jeu (`spawn.ficheDuCorps`, `combat/ouverture.ts`) : coque E45/B50, gréement « voile ».
const ship = (): Combatant => ({ ...vehicleCombatant(entreeDe('vehicles', 'cogue', catalogueDuProcessus())!)!, camp: 'groupe' });
const sailor = (id: string): Combatant => combattantDeTest({
  id, label: fixtureText(id), camp: 'neutre', pos: { x: 5, y: 5 }, porteurDeFiche: FICHE_DE_TEST, characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 31, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
  skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
 wounds: blessuresDeBase(13), advantage: elanFixe(0),
});
const hache = { label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 44, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };

/** Les deux camps qui tiennent la bataille ouverte. */
const camps = (): Combatant[] => [{ ...sailor('vigie'), camp: 'groupe' }, { ...sailor('adversaire'), camp: 'ennemis' }];
/** La bataille où `combatants` se battent entre les deux `camps`, avec un navire de campagne éventuel. */
const enBataille = (combatants: Combatant[], vessel: object | null = null, catalogue?: Catalogue): Banc => {
  const banc = ouvrirLeBanc({ desFixes: true, ...(catalogue ? { catalogue } : {}) });
  banc.setState({
    battle: { combatants: [...combatants, ...camps()], order: [combatants[0].id], turn: 0, round: 1, acted: false, log: [], over: null, reachable: new Map(), movementUsed: 0 } as never,
    party: combatants.filter((c) => c.camp === 'groupe' && c.bodyShape !== 'vehicule'), facing: {}, scene: emptyScene('mer', 12, 12), vessel: vessel as never, travelPlan: null,
  });
  return banc;
};
const enJeu = (banc: Banc, id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const critiquesDits = (banc: Banc) => critiquesDeNavireDe(banc.getState().battle!.log.map((l) => l.entree));
/** Un Critique porté sur `cible` par le corps du jeu, ses dés posés à `des`. */
const critiquer = (banc: Banc, cible: Combatant, des: DesDuCritiqueDeNavire, auteur?: Combatant): string[] => {
  const coup = auteur && { mode: 'melee' as const, weapon: hache, res: toucheAuJetPose(auteur, cible, hache, jet, 2, { deFace: false }) };
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, {
    get: banc.getState, origine: 'coup-critique', ...(auteur ? { ctx: { attackerId: auteur.id, attackerKind: auteur.camp, weapon: hache.label, coup } } : {}),
  });
  return jouerLaFile(banc.getState, des);
};

describe('applyCriticalToTarget — coque/navire (MDG 70) au lieu de Trauma humain', () => {
  beforeEach(() => seedBattleRng(1));

  it('le Critique d’une coque est REPORTÉ à la porte : rien n’est subi avant que ses dés tombent (#6389)', () => {
    const s = ship();
    const banc = enBataille([s]);
    expect(applyCriticalToTarget(s, 'corps', 0, [], banc.setState, { get: banc.getState, origine: 'coup-critique' })).toBe('reportee');
    expect(enJeu(banc, s.id).criticalWounds ?? 0).toBe(0);
    expect(jouerLaFile(banc.getState, { localisation: 50, critique: 8 })).toEqual(['localisationDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire']);
    const coque = enJeu(banc, s.id);
    expect(coque.traumas ?? [], 'aucune fracture humaine sur une coque').toEqual([]);
    expect(coque.criticalWounds).toBe(1);
    expect(stacks(coque, 'voie-d-eau'), 'l’État naval de la rangée').toBe(1);
    expect(critiquesDits(banc)).toEqual([{ localisation: 'coque', rangee: { category: 'rangeesDeCritiqueDeCoque', id: 'voie-d-eau-au-dessus-de-la-ligne-de-flottaison' }, eclats: 6, anonymes: 6 }]);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('une localisation que la table de la coque ne porte pas se lit à sa localisation par défaut (MDG 68 l.20)', () => {
    const barge: Combatant = { ...vehicleCombatant(entreeDe('vehicles', 'barge-fluviale', catalogueDuProcessus())!)!, camp: 'groupe' };
    const banc = enBataille([barge]);
    expect(ouvrirLesCritiques(banc.getState, banc.setState, { file: [{ id: 'cargaison' }], coqueId: barge.id })).toEqual(expect.arrayContaining([
      expect.objectContaining({ raison: { motif: 'critiqueEcartee', cause: 'inapplicable', localisation: 'cargaison', vers: 'coque' } }),
      expect.objectContaining({ critique: expect.objectContaining({ localisation: 'coque' }) }),
    ]));
  });

  it('un Critique de gréement en combat réduit le M de la manœuvre et suit l’UID de campagne', () => {
    const s: Combatant = { ...ship(), id: 'de-campagne' };
    const autre: Combatant = { ...ship(), id: 'autre' };
    const vessel = {
      uid: 'cogue-de-campagne', vehicleId: 'cogue', criticals: ['cordages-rompus'],
      jauges: moralDeTest(),
    };
    expect(lierLaCoqueDeCampagne(s, vessel)).toBe(true);
    expect(lierLaCoqueDeCampagne(autre, { ...vessel, uid: 'autre-cogue' })).toBe(true);
    const banc = enBataille([s, autre], vessel);
    const greement = (c: Combatant, critique: number) => critiquer(banc, c, { localisation: 15, critique });
    expect(shipManeuverParams(s, 'maritime').baseM).toBe(5);
    greement(s, 2);
    expect(shipManeuverParams(enJeu(banc, 'de-campagne'), 'maritime').baseM).toBe(4);
    expect(banc.getState().vessel!.criticals).toEqual(['cordages-rompus', ...enJeu(banc, 'de-campagne').critEntriesSuffered!]);
    greement(autre, 2);
    expect(shipManeuverParams(enJeu(banc, 'autre'), 'maritime').baseM).toBe(4);
    expect(banc.getState().vessel!.criticals).toHaveLength(2);
    greement(enJeu(banc, 'de-campagne'), 7);
    expect(deriveManeuverFromCrew(enJeu(banc, 'de-campagne'), 8, 'maritime').movement).toBe(0);
  });

  it('des Voiles détruites laissent le Knarr manœuvrer aux avirons', () => {
    const navire: Combatant = { ...vehicleCombatant(entreeDe('vehicles', 'knarr', catalogueDuProcessus())!, undefined, 'maritime')!, camp: 'groupe' };
    expect(shipManeuverParams(navire, 'maritime')).toMatchObject({
      competence: { id: 'voile' }, baseM: 4, propulsionBloquee: false,
    });
    const banc = enBataille([navire]);
    critiquer(banc, navire, { localisation: 15, critique: 7 });
    const apres = enJeu(banc, navire.id);
    expect(shipManeuverParams(apres, 'maritime')).toMatchObject({
      competence: { id: 'ramer' }, baseM: 3, propulsionBloquee: false,
    });
    expect(deriveManeuverFromCrew(apres, 8, 'maritime').movement).toBe(5);
  });

  it('le vrai Test d’équipage en combat retire 1 DR à la rangée Voile seule, avant le doublement du Timonier', () => {
    const jouer = (avarie: boolean) => {
      seedBattleRng(7);
      const { getState: get, setState: set } = ouvrirLeBanc({ desFixes: true });
      const timonier: Combatant = {
        ...sailor('timonier'), camp: 'groupe', shipRole: 'timonier',
        skills: [{ id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 20 }],
      };
      const capitaine: Combatant = {
        ...sailor('capitaine'), camp: 'groupe', shipRole: 'capitaine',
        skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 20 }],
      };
      const coque: Combatant = { ...ship(), id: 'navire', pos: { x: 5, y: 5 }, crewIds: [timonier.id, capitaine.id] };
      set({
        battle: {
          combatants: [coque, timonier, capitaine, ...camps()], order: [timonier.id], turn: 0, round: 1,
          acted: false, log: [], over: null, reachable: new Map(), movementUsed: 0,
        } as never,
        party: [timonier, capitaine],
        facing: { [coque.id]: 'N' },
        scene: emptyScene('mer', 12, 12),
      });
      if (avarie) subirLesCritiques({ getState: get, setState: set }, { coqueId: coque.id, file: [{ id: 'greement' }] }, { critique: 2 });
      get().manoeuvrerLeNavire(timonier.id);
      const roles = manoeuvreEnCours(get())!.participants!;
      expect(roles.map(({ roleId, essential }) => ({ roleId, essential: !!essential }))).toEqual([
        { roleId: 'timonier', essential: true }, { roleId: 'capitaine', essential: false },
      ]);
      for (const { id } of roles) {
        get().jetLancer('cascadeEnBande', id);
        get().jetImposerLeResultat('cascadeEnBande', 73, id);
      }
      const p = manoeuvreEnCours(get())!;
      const voile = jete(rangeeDe(p, timonier.id).result);
      const commandement = jete(rangeeDe(p, capitaine.id).result);
      const total = totalDEquipage(p);
      get().jetValider('cascade');
      expect(manoeuvreEnCours(get())).toBeUndefined();
      expect(get().battle!.acted).toBe(true);
      return { voile, commandement, total };
    };

    const intact = jouer(false);
    const avarie = jouer(true);
    expect(intact.voile).toMatchObject({ roll: 73, target: 56, sl: -2 });
    expect(avarie.voile).toEqual({ ...intact.voile, drComptes: -1, sl: -3 });
    expect(avarie.commandement).toEqual(intact.commandement);
    expect(avarie.commandement).toMatchObject({ roll: 73, target: 56, sl: -2 });
    expect(avarie.total).toBe(intact.total - 2);
  });
});

describe('un Critique de navire — l’équipage lié (crewIds) l’encaisse, et la file va à son terme (MDG 68 l.4-20, MDG 70 l.5-51)', () => {
  beforeEach(() => seedBattleRng(1));
  const auteur = () => sailor('auteur');
  const canons = (): ShipPoste[] => [{ ...hydratePoste({ engin: { id: 'canon-petit' } }, 'canon'), side: 'tribord', crewIds: [] }];
  const armee = (n: number, sur: Partial<Combatant> = {}): { s: Combatant; marins: Combatant[] } => {
    const marins = Array.from({ length: n }, (_, i) => sailor(`m${i}`));
    return { s: { ...ship(), id: 'nav', crewIds: marins.map((m) => m.id), ...sur }, marins };
  };

  it('Équipage : le marin exposé que le dé désigne encaisse le coup, la coque ne prend rien (MDG 68 l.20)', () => {
    const { s, marins } = armee(2);
    const a = auteur();
    const banc = enBataille([a, s, ...marins]);
    expect(critiquer(banc, s, { localisation: 5, rangee: 2 }, a)).toEqual(['localisationDeNavire', 'deDuCritiqueDeNavire']);
    expect(enJeu(banc, 'm0').wounds.current).toBe(13);
    expect(enJeu(banc, 'm1').wounds.current).toBeLessThan(13);
    expect(enJeu(banc, 'nav').criticalWounds ?? 0).toBe(0);
    expect(critiquesDits(banc)).toEqual([{ localisation: 'equipage', marin: 'm1' }]);
  });

  it('Équipage d’un bateau non ponté chargé : le dé peut désigner sa Cargaison, que la coque encaisse (MDG 68 l.20)', () => {
    const { s, marins } = armee(1, { creatureId: 'barque-fluviale' });
    const a = auteur();
    const banc = enBataille([a, { ...s, navireDeCampagneUid: 'navire-de-test' } as Combatant, ...marins]);
    banc.setState({ vessel: { uid: 'navire-de-test', vehicleId: 'barque-fluviale', cargo: [{ uid: 'lot-1', cargoId: 'bois', enc: 10 }] } } as never);
    expect(critiquer(banc, enJeu(banc, 'nav'), { localisation: 5, rangee: 2 }, a)).toEqual(['localisationDeNavire', 'deDuCritiqueDeNavire']);
    expect(enJeu(banc, 'm0').wounds.current).toBe(13);
    expect(critiquesDits(banc)).toMatchObject([{ localisation: 'coque' }]);
  });

  it('Équipage sans marin exposé : le coup touche la Coque, et l’entrée le dit (MDG 68 l.20)', () => {
    const { s } = armee(0);
    const a = auteur();
    const banc = enBataille([a, s]);
    expect(critiquer(banc, s, { localisation: 5, critique: 8 }, a)).toEqual(['localisationDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire']);
    expect(critiquesDits(banc)).toMatchObject([{ localisation: 'coque', repliSansExpose: true }]);
    expect(stacks(enJeu(banc, 'nav'), 'voie-d-eau')).toBe(1);
  });

  it('Explosion du dépôt de munitions : 1d10 Critiques de Coque, chacun son dé et sa rangée (MDG 70 l.51)', () => {
    const s = { ...ship(), id: 'nav', postes: canons() };
    const banc = enBataille([s]);
    expect(critiquer(banc, s, { localisation: 90, critique: 10, rangee: 2 })).toEqual([
      'localisationDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire',
    ]);
    expect(critiquesDits(banc).map((c) => c.localisation)).toEqual(['cargaison', 'coque', 'coque']);
    expect(enJeu(banc, 'nav').criticalWounds).toBe(3);
  });

  it('Canon détaché : le canon touché se tire quand il y en a plusieurs ; sans canon, personne n’est touché (MDG 70 l.109 ; #6709)', () => {
    const poste = (id: string, i: number, servant: string): ShipPoste => ({ ...hydratePoste({ engin: { id } }, `p${i}`), side: 'tribord', crewIds: [servant] });
    const bandeDe = (engins: string[]) => {
      const { s, marins } = armee(engins.length, { postes: engins.map((id, i) => poste(id, i, `m${i}`)) });
      const servants = marins.map((m): Combatant => ({ ...m, camp: 'groupe' }));
      const banc = enBataille([s, ...servants]);
      const jouees = critiquer(banc, s, { localisation: 70, critique: 3, rangee: 2 });
      return { jouees, vises: banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor]?.participants?.map((p) => p.id) };
    };
    expect(bandeDe(['pierrier', 'canon-petit', 'canon-grand'])).toEqual({ jouees: ['localisationDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire'], vises: ['m2'] });
    expect(bandeDe(['canon-petit'])).toEqual({ jouees: ['localisationDeNavire', 'critiqueDeNavire'], vises: ['m0'] });
    expect(bandeDe(['pierrier', 'baliste'])).toEqual({ jouees: ['localisationDeNavire', 'critiqueDeNavire'], vises: undefined });
  });

  it('Canon perdu : la pièce tirée passe par-dessus bord, au dé de la table (MDG 70 l.111)', () => {
    const s: Combatant = { ...ship(), id: 'nav', postes: ['canon-petit', 'canon-grand'].map((id, i) => ({ ...hydratePoste({ engin: { id } }, `p${i}`), side: 'tribord', crewIds: [] })) };
    const banc = enBataille([s]);
    expect(critiquer(banc, s, { localisation: 70, critique: 7, rangee: 2 })).toContain('deDuCritiqueDeNavire');
    expect(enJeu(banc, 'nav').postes!.map((p) => p.item.trappingId)).toEqual(['canon-petit']);
  });

  it('équipage épargné : le Critique tombé sur l’Équipage s’écarte et se dit, la file continue (MDG 78 l.48-50)', () => {
    const { s, marins } = armee(1);
    const banc = enBataille([s, ...marins]);
    subirLesCritiques(banc, { coqueId: 'nav', file: ['aTirer', { id: 'coque' }], equipageEpargne: true }, { localisation: 5, critique: 8 });
    expect(critiquesDits(banc).map((c) => c.localisation)).toEqual(['coque']);
    expect(enJeu(banc, 'nav').criticalWounds).toBe(1);
    expect(banc.getState().battle!.log.map((l) => l.entree)).toContainEqual(expect.objectContaining({ sorte: 'sansObjet', nom: nomDe(s), raison: { motif: 'critiqueEcartee', cause: 'equipageEpargne' } }));
  });

  it('Équipage sans marin exposé : les Critiques suivants de la file restent dus (MDG 68 l.20 ; MDG 79 l.63)', () => {
    const { s } = armee(0);
    const banc = enBataille([s]);
    subirLesCritiques(banc, { coqueId: 'nav', file: ['aTirer', { id: 'coque' }] }, { localisation: 5, critique: 8 });
    expect(critiquesDits(banc)).toMatchObject([{ localisation: 'coque', repliSansExpose: true }, { localisation: 'coque' }]);
    expect(critiquesDits(banc)[1]).not.toHaveProperty('repliSansExpose');
  });

  it('le gréement de la coque choisit sa colonne : à 30, un langskip est touché aux avirons, une cogue à la Coque (MDG 68 l.11-20)', () => {
    const touchee = (vehicule: string) => {
      const s: Combatant = { ...vehicleCombatant(entreeDe('vehicles', vehicule, catalogueDuProcessus())!)!, id: 'nav', camp: 'groupe' };
      const banc = enBataille([s]);
      critiquer(banc, s, { localisation: 30, critique: 1 });
      return critiquesDits(banc)[0].localisation;
    };
    expect([touchee('langskip'), touchee('cogue')]).toEqual(['avirons', 'coque']);
  });

  it('Frappe blessante joue une fois : au Critique du coup, pas à ceux que sa rangée ajoute (LDB 10 l.486 ; l.699)', () => {
    const s = { ...ship(), id: 'nav', postes: canons() };
    const a: Combatant = { ...auteur(), talents: [{ talentId: 'frappe-blessante', times: 1 }] };
    const banc = enBataille([a, s]);
    const avant = s.wounds.current;
    critiquer(banc, s, { localisation: 90, critique: 10, rangee: 2 }, a);
    expect(enJeu(banc, 'nav').criticalWounds).toBe(3);
    expect(enJeu(banc, 'nav').wounds.current).toBe(avant - 1);
  });

  it('le Critique sans touche d’un Test ou d’un Sort ouvre la même file, sans Localisation de personnage (MDG 68 l.6-22, MDG 70 l.5)', () => {
    const { s } = armee(0, { armour: { corps: 2 } as Combatant['armour'] });
    const a = auteur();
    const banc = enBataille([a, s]);
    applyCoupCritiqueSec(banc.getState, banc.setState, s, 44, 'double', { attackerId: a.id }, [], a, instantaneAvantLeCoup(s));
    expect(jouerLaFile(banc.getState, { localisation: 50, critique: 8 })).toEqual(['localisationDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire']);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(enJeu(banc, 'nav').criticalWounds).toBe(1);
  });
});

describe('un véhicule d’auteur tire sa table et ses Critiques, sans une ligne de code (EDOC 047 l.25 ; MDG 68 l.4-20)', () => {
  beforeEach(() => seedBattleRng(1));
  const SOURCE = { book: 'mer-des-griffes', page: 1 };
  const SOUFFLE = 'souffle-perdu-de-la-fixture';
  /** Le livre du jeu, plus la table `ballon` (une colonne, l'enveloppe et la nacelle), ses Critiques et deux véhicules qui la
   *  citent : une cogue, dont la voie maritime a sa table, et une diligence, sans propulsion ni table à sa voie. */
  const catalogue = (): Catalogue => {
    const base = catalogueDuBanc();
    const vehicule = (id: string, de: string) => {
      const { alsoIn: _, ...v } = garanti(entreeDe('vehicles', de, base), de, 'véhicule');
      return { ...v, id, label: `Ballon (${de})`, tableDeCoque: { id: 'ballon' } };
    };
    const localisation = (id: string) => ({ id, type: 'localisations-de-coque', label: `Fixture ${id}`, source: SOURCE });
    return composer({
      ...bibliothequeDe(base),
      'localisations-de-coque.json': [...base['localisations-de-coque.json'], localisation('enveloppe'), localisation('nacelle')],
      'tables-de-coque.json': [...base['tables-de-coque.json'], {
        id: 'ballon', type: 'tables-de-coque', label: 'Ballon', source: SOURCE, critiqueAZero: 'depassement', parDefaut: { id: 'nacelle' },
        tirage: { selon: 'aucun', entries: [{ min: 1, max: 60, localisation: { id: 'enveloppe' } }, { min: 61, max: 100, localisation: { id: 'nacelle' } }] },
      }],
      'critiques-de-coque.json': [
        ...base['critiques-de-coque.json'],
        documentDeCritiques('ballon' as never, 'enveloppe' as never, [
          { min: 1, max: 3, id: 'toile-eraflee', label: 'Toile éraflée', note: 'Fixture.' },
          { min: 4, max: 6, id: SOUFFLE, label: 'Souffle perdu', note: 'Fixture.', ops: [{ op: 'condition', id: { id: 'en-flammes-navire' }, value: 2 }] },
        ], 6),
        documentDeCritiques('ballon' as never, 'nacelle' as never, [{ id: 'nacelle-crevee', label: 'Nacelle crevée', note: 'Fixture.' }]),
      ],
      'vehicles.json': [...base['vehicles.json'], vehicule('ballon-de-mer', 'cogue'), vehicule('ballon-de-route', 'diligence')],
    } as never, base.composition);
  };
  const ballon = (cat: Catalogue, id: string): Combatant => ({ ...vehicleCombatant(garanti(entreeDe('vehicles', id, cat), id, 'véhicule'), 'ballon', undefined, cat)!, camp: 'groupe' });

  it.each(['ballon-de-mer', 'ballon-de-route'])('%s : le coup tire l’enveloppe, son Critique s’applique et se mémorise', (id) => {
    const cat = catalogue();
    const banc = enBataille([ballon(cat, id)], null, cat);
    expect(critiquer(banc, enJeu(banc, 'ballon'), { localisation: 60, critique: 4 }, sailor('auteur'))).toEqual(['localisationDeNavire', 'critiqueDeNavire']);
    expect(critiquesDits(banc)).toEqual([{ localisation: 'enveloppe', rangee: { category: 'rangeesDeCritiqueDeCoque', id: SOUFFLE } }]);
    expect(stacks(enJeu(banc, 'ballon'), 'en-flammes-navire', cat)).toBe(2);
    expect(enJeu(banc, 'ballon').critEntriesSuffered).toEqual([SOUFFLE]);
  });

  it('une localisation sans dé applique sa rangée sans étape de Critique', () => {
    const cat = catalogue();
    const banc = enBataille([ballon(cat, 'ballon-de-route')], null, cat);
    expect(critiquer(banc, enJeu(banc, 'ballon'), { localisation: 61 })).toEqual(['localisationDeNavire']);
    expect(enJeu(banc, 'ballon').critEntriesSuffered).toEqual(['nacelle-crevee']);
  });
});

describe('un Critique d’aéronef (EER 014 l.49-103)', () => {
  beforeEach(() => seedBattleRng(1));
  const dirigeable = (equipage: string[] = []): Combatant => ({ ...vehicleCombatant(garanti(entreeDe('vehicles', 'dirigeable-moyen', catalogueDuProcessus()), 'dirigeable-moyen', 'véhicule'), 'dirigeable')!, camp: 'groupe', crewIds: equipage });

  it.each([[undefined, 'ballon'], ['cote', 'ballon'], ['avant', 'coque'], ['arriere', 'moteur']] as const)('au d100 de 50, le côté %s lit %s', (cote, lieu) => {
    const banc = enBataille([dirigeable()]);
    subirLesCritiques(banc, { coqueId: 'dirigeable', file: ['aTirer'], ...(cote ? { cote } : {}) }, { localisation: 50 });
    expect(critiquesDits(banc).map((c) => c.localisation)).toEqual([lieu]);
  });

  it('sans côté connu, une touche se lit à la colonne Côté, au dé inversé', () => {
    expect(toucheAuJetPose(sailor('tireur'), dirigeable(), hache, { ...jet, roll: 17 }, 2, { deFace: false }).emplacement).toEqual({ id: 'coque' });
    expect(toucheAuJetPose(sailor('tireur'), ship(), hache, { ...jet, roll: 17 }, 2, { deFace: false }).emplacement, 'MDG 68 l.7 : un bateau garde son d100').toBeUndefined();
  });

  it.each(['melee', 'distance'] as const)('une attaque (%s) venue de l’arrière naît au lieu de son dé inversé', (type) => {
    const banc = enBataille([{ ...dirigeable(), pos: { x: 5, y: 2 } }, { ...sailor('auteur'), pos: { x: 5, y: 5 } }]);
    banc.setState({ facing: { dirigeable: 'N' } });
    const arme = { ...hache, type, range: 50 } as Weapon;
    const touches = Array.from({ length: 60 }, () => garanti(resolveAttack(banc.getState, enJeu(banc, 'auteur'), enJeu(banc, 'dirigeable'), arme, jeterLeD100), type, 'attaque').res).filter((r) => r.hit);
    const lieu = (de: number) => (de <= 50 ? 'moteur' : de <= 60 ? 'pont' : de <= 70 ? 'coque' : 'ballon');
    expect(touches.length).toBeGreaterThan(5);
    expect(touches.map((r) => r.emplacement)).toEqual(touches.map((r) => ({ id: lieu(reverseRoll(r.attackerRoll)) })));
  });

  it('un Critique sans dé d’attaque tire son d100 du côté de son auteur', () => {
    const cible = { ...dirigeable(), pos: { x: 5, y: 2 } };
    const banc = enBataille([cible, { ...sailor('auteur'), pos: { x: 5, y: 8 } }]);
    banc.setState({ facing: { dirigeable: 'N' } });
    applyCriticalToTarget(enJeu(banc, 'dirigeable'), 'corps', 0, [], banc.setState, { get: banc.getState, origine: 'coup-critique', ctx: { attackerId: 'auteur', attackerKind: 'neutre' } });
    expect(jouerLaFile(banc.getState, { localisation: 50 })[0]).toBe('localisationDeNavire');
    expect(critiquesDits(banc).map((c) => c.localisation)).toEqual(['moteur']);
  });

  it('la file garde son côté d’un Critique au suivant', () => {
    const banc = enBataille([dirigeable()]);
    subirLesCritiques(banc, { coqueId: 'dirigeable', file: ['aTirer', 'aTirer'], cote: 'arriere' }, { localisation: 50 });
    expect(critiquesDits(banc).map((c) => c.localisation)).toEqual(['moteur', 'moteur']);
  });

  it('le pont éprouve tous ceux qui s’y tiennent, et eux seuls : échec, 6 Dégâts moins le BE et les PA (l.83)', () => {
    const aBord = (id: string, station: string | undefined, corps = 0): Combatant => ({ ...sailor(id), camp: 'groupe', station, armour: { corps } as Combatant['armour'] });
    const marins = [aBord('nu', 'pont'), aBord('cuirasse', 'pont', 2), aBord('ailleurs', undefined)];
    const avant = marins.map((m) => m.wounds.current);
    const banc = enBataille([dirigeable(marins.map((m) => m.id)), ...marins]);
    subirLesCritiques(banc, { coqueId: 'dirigeable', file: [{ id: 'pont' }] });
    draineCascade(banc.getState, 50, () => 99);
    expect(marins.map((m, i) => avant[i] - enJeu(banc, m.id).wounds.current)).toEqual([3, 1, 0]);
  });

  it('deux brèches vident deux Enc de la cale à chaque fin de Round, au fil des lots, jusqu’à la cale vide (l.66)', () => {
    const vessel = { uid: 'aero', vehicleId: 'dirigeable-moyen', jauges: moralDeTest(), cargo: [
      { uid: 'soute', cargoId: 'charbon', enc: 3, basePriceGold: 1 }, { uid: 'fret', cargoId: 'sel', enc: 2, basePriceGold: 1 },
    ] };
    const coque = dirigeable();
    lierLaCoqueDeCampagne(coque, vessel);
    const banc = enBataille([coque], vessel);
    const cale = () => banc.getState().vessel!.cargo!.map((l) => [l.cargoId, l.enc]);
    const finDuRound = () => jouerLaFinDuRound(banc.getState, banc.setState, { round: 2, lignes: [] });
    finDuRound();
    expect(cale(), 'sans brèche').toEqual([['charbon', 3], ['sel', 2]]);
    subirLesCritiques(banc, { coqueId: 'dirigeable', file: [{ id: 'coque' }, { id: 'coque' }] });
    finDuRound();
    expect(cale()).toEqual([['charbon', 1], ['sel', 2]]);
    finDuRound();
    expect(cale()).toEqual([['sel', 1]]);
    finDuRound();
    finDuRound();
    expect(cale()).toEqual([]);
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree)).flatMap((f) => (f.genre === 'chargement' ? [[f.valeur, f.total]] : [])))
      .toEqual([[-2, 3], [-1, 2], [-1, 1], [-1, 0]]);
  });

  it('la brèche d’une coque ennemie ne touche pas la cale du groupe', () => {
    const vessel = { uid: 'aero', vehicleId: 'dirigeable-moyen', jauges: moralDeTest(), cargo: [{ uid: 'soute', cargoId: 'charbon', enc: 3, basePriceGold: 1 }] };
    const banc = enBataille([{ ...dirigeable(), camp: 'ennemis' }], vessel);
    subirLesCritiques(banc, { coqueId: 'dirigeable', file: [{ id: 'coque' }] });
    jouerLaFinDuRound(banc.getState, banc.setState, { round: 2, lignes: [] });
    expect(enJeu(banc, 'dirigeable').critEntriesSuffered).toEqual(['coque-aerien']);
    expect(banc.getState().vessel!.cargo!.map((l) => l.enc)).toEqual([3]);
  });
});

describe('un navire sans visée, à graine égale (MDG 68 l.7-20, MDG 70 l.5-13)', () => {
  it('le d100 puis le d10 tombent dans l’ordre de la graine, et désignent les rangées que la table lit', () => {
    const banc = enBataille([ship()]);
    const rng = makeRNG(4);
    const attendus = [rng.int(1, 100), rng.int(1, 10)];
    seedBattleRng(4);
    const des: (number | undefined)[] = [];
    applyCriticalToTarget(enJeu(banc, ship().id), 'corps', 0, [], banc.setState, { get: banc.getState, origine: 'coup-critique' });
    for (let n = 0; n < 2; n++) avanceEtapeCascade(banc.getState, undefined, undefined, () => {
      const p = banc.getState().pendingCascade!;
      des.push(p.participants[p.cursor].table?.result?.die);
    });
    expect(des).toEqual(attendus);
    expect(critiquesDits(banc)).toHaveLength(1);
  });
});

describe('les Critiques qui réduisent la Manœuvrabilité (MDG 70 l.79-85)', () => {
  it.each([[4, -1], [5, -1], [7, -3]] as const)('coque, %i : %i', (critique, dr) => {
    const banc = enBataille([ship()]);
    const man = () => shipManeuverParams(enJeu(banc, ship().id), 'maritime').manoeuvre;
    const avant = man();
    subirLesCritiques(banc, { coqueId: ship().id, file: [{ id: 'coque' }] }, { critique });
    expect(man() - avant).toBe(dr);
  });
});

describe('le siège d’une étape de Critique de coque (#7491)', () => {
  /** La table à deux sièges, le MJ au 1. */
  const aDeux = (banc: Banc) => banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 1, seatNames: { 0: 'Hôte', 1: 'MJ' }, ownership: { alliee: 0 } } as never });
  const quiJette = (banc: Banc) => [0, 1].map((siege) => intentAllowedFor(banc.getState(), siege, 'jetLancer', ['cascade']));

  it('en bataille, le siège qui tient la coque jette ; celle d’un ennemi revient au MJ', () => {
    const alliee: Combatant = { ...ship(), id: 'alliee' };
    const ennemie: Combatant = { ...ship(), id: 'ennemie', camp: 'ennemis' };
    const siegeDe = (id: string) => {
      const banc = enBataille([alliee, ennemie]);
      aDeux(banc);
      ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: id, file: ['aTirer'] });
      return quiJette(banc);
    };
    expect(siegeDe('alliee')).toEqual([true, false]);
    expect(siegeDe('ennemie')).toEqual([false, true]);
  });

  it('hors de la scène, le navire de campagne revient au siège du monde', () => {
    const banc = enBataille([sailor('marin')], { uid: 'c', vehicleId: 'cogue', jauges: moralDeTest() });
    aDeux(banc);
    ouvrirLesCritiques(banc.getState, banc.setState, { file: ['aTirer'] });
    expect(quiJette(banc)).toEqual([false, true]);
  });
});

describe('l’incendie n’est pas une avarie (MDG 68 l.22-37, MDG 70 l.48)', () => {
  it('le navire ne le mémorise pas et ne repart pas en flammes', () => {
    const s: Combatant = { ...ship(), id: 'de-campagne' };
    const vessel = { uid: 'cogue-de-campagne', vehicleId: 'cogue', jauges: moralDeTest() };
    lierLaCoqueDeCampagne(s, vessel);
    const banc = enBataille([s], vessel);
    subirLesCritiques(banc, { coqueId: s.id, file: [{ id: 'cargaison' }] }, { critique: 3 });
    expect(stacks(enJeu(banc, s.id), 'en-flammes-navire')).toBe(1);
    expect(banc.getState().vessel!.criticals ?? []).toEqual([]);
    expect(voyageShip(banc.getState, 'maritime')!.hull.conditions).toEqual([]);
  });
});
