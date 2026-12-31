/**
 * #3612 L2 — UN VERBE GÉNÉRAL PAR GESTE D'OBJET : `evaluerLObjet` évalue un objet porté comme une ligne d'un butin encore
 * en fenêtre (`butin`, `victoire`), et chaque refus se dit ; le dépeçage est le choix `victoire.depecer`, au siège du monde, parmi
 * les créatures que la victoire ouvre ; `approvisionnerLArme` refuse, et dit, une munition que le porteur de l'arme ne
 * porte pas, sans rien écrire. LDB 59 l.41, LDB 10 l.334, ZI 41-50.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resetRule } from '../engine/policy';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { candidatsDuTest, ouvrirLeBanc, refusAuSiegeDuMonde, type Banc, partieDuBanc } from './banc.testkit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import { appraiseRefus } from './inspectionDeLEtal';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { fenetreDuButin } from './fenetreDuButin';
import { gestesDeLObjet } from './gestesDeLObjet';
import type { LootGear } from './pendings/butin';
import { reglerUneRegleDeLaPartie } from '../hote/reglesMaison';
import { intentAllowedFor } from './netOwnership';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { fixtureText } from '../i18n/fixtureText';
import { etapeDuGenre } from './cargaison.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
const g = () => banc.getState();
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = () => g().refus?.raison;
/** L'étape d'Évaluation ou de Détection que la cascade tient ouverte. */
const etapeDEvaluation = () => etapeDuGenre(g, 'marchand-evaluation');
beforeEach(() => { banc = ouvrirLeBanc(); });

function heros(id: string, p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, label: id.toUpperCase(), camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'evaluation', characteristic: 'intelligence', advances: 10 }], talents: [], fortune: 0, resilience: 0, items: [], pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

const DETECTEUR = { talents: [{ talentId: 'detection-d-artefact', times: 1 }] } as Partial<Combatant>;
/** Une ligne de butin non identifiée, et ce que ses tentatives ont déjà posé. */
const ligne = (uid: string, effet: Record<string, unknown> = {}) => ({ uid, label: 'Épée', effect: { type: 'giveTrapping', objet: { id: 'epee' }, identified: false, ...effet } });
const victoire = (over: Record<string, unknown> = {}) => ({ xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, gear: [], defeated: [], harvested: [], ...over });

describe('evaluerLObjet : un verbe pour l’objet porté et la ligne de butin en fenêtre', () => {
  it('une ligne du butin hors combat (`butin`)', () => {
    banc.setState({ party: [heros('a')], pendingLoot: { title: fixtureText('Coffre'), gear: [ligne('L0')] } } as never);
    g().evaluerLObjet('L0');
    expect(etapeDEvaluation()?.meta?.aEvaluer).toBe('L0');
  });

  it('une ligne de l’écran de victoire (`victoire`)', () => {
    banc.setState({ party: [heros('a')], pendingVictory: victoire({ gear: [ligne('L0')] }) } as never);
    g().evaluerLObjet('L0', 'evaluation');
    expect(etapeDEvaluation()?.meta?.aEvaluer).toBe('L0');
  });

  it('un objet porté par un héros, hors de toute fenêtre', () => {
    banc.setState({ party: [heros('a', { items: [{ uid: 'anneau', label: 'Anneau', kind: 'misc', qualities: [], enc: 0, equipped: false, identified: false } as ItemInstance] })] });
    g().evaluerLObjet('anneau');
    expect(etapeDEvaluation()?.meta?.aEvaluer).toBe('anneau');
  });
});

describe('evaluerLObjet : chaque refus est dit, aucune évaluation ne s’ouvre', () => {
  it('un uid qui ne désigne ni un objet porté ni une ligne en fenêtre', () => {
    banc.setState({ party: [heros('a')], pendingLoot: { title: fixtureText('Coffre'), gear: [ligne('L0')] } } as never);
    g().evaluerLObjet('L9');
    expect([dernier(), etapeDEvaluation()]).toEqual([{ motif: 'objetSansPorteur' }, undefined]);
  });

  it('la Détection d’une ligne déjà tentée par le seul détecteur (LDB 10 l.334)', () => {
    banc.setState({ party: [heros('a', DETECTEUR)], pendingLoot: { title: fixtureText('Coffre'), gear: [ligne('L0', { detectTriedBy: ['a'] })] } } as never);
    g().evaluerLObjet('L0', 'detection');
    expect([dernier(), etapeDEvaluation()]).toEqual([{ motif: 'detectionDejaTentee', objet: 'Épée' }, undefined]);
  });

  it('l’Évaluation d’une ligne manquée ce jour, tant que court le délai maison (`marche-evaluation-delai-jours`)', () => {
    banc.setState({ party: [heros('a')], pendingLoot: { title: fixtureText('Coffre'), gear: [ligne('L0', { appraiseTriedDay: dayIndex(g().gameTime) })] } } as never);
    g().evaluerLObjet('L0');
    expect([dernier(), etapeDEvaluation()]).toEqual([{ motif: 'evaluationARetenter', objet: 'Épée', jours: 1 }, undefined]);
  });
});

describe.each(['inventaire', 'butin', 'victoire'] as const)('relance d’une Évaluation dans %s', (porteur) => {
  const uid = 'objet';
  const label = 'Bague';
  const regle = 'marche-evaluation-delai-jours';

  function ouvrirEvaluation(refus: { motif: 'evaluationARetenter'; objet: string; jours: number } | null) {
    if (porteur === 'inventaire') {
      expect(gestesDeLObjet(g(), 'a', uid)?.evaluer).toEqual({
        geste: { verbe: 'evaluerLObjet', args: [uid] }, refus,
      });
    } else {
      expect(fenetreDuButin(g())?.evaluer).toMatchObject({
        geste: { verbe: 'evaluerLObjet' },
        options: [{ valeur: uid, libelle: label, refus }],
      });
    }

    g().evaluerLObjet(uid);
    if (refus !== null) {
      expect([dernier(), etapeDEvaluation()]).toEqual([refus, undefined]);
    } else {
      expect(etapeDEvaluation()?.meta?.aEvaluer).toBe(uid);
    }
  }

  function manquer(graine: number, roll: number, dr: number, delai?: number) {
    const objet: ItemInstance = { uid, label, kind: 'misc', qualities: [], enc: 0, equipped: false, identified: false };
    const butin: LootGear = { uid, label, effect: { type: 'giveTrapping', custom: label, identified: false } };
    banc.setState({
      gameTime: 3 * MINUTES_PER_DAY - 1,
      party: [heros('a', { items: porteur === 'inventaire' ? [objet] : [] })],
      pendingLoot: porteur === 'butin' ? { title: fixtureText('Coffre'), gear: [butin] } : null,
      pendingVictory: porteur === 'victoire' ? { xp: {}, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [], gear: [butin], destinataires: {} } : null,
    });
    if (delai !== undefined) expect(reglerUneRegleDeLaPartie(partieDuBanc(banc), regle, delai)).toBeNull();
    g().ensemencerLeTirage(graine);
    ouvrirEvaluation(null);
    g().jetLancer('cascade', etapeDEvaluation()!.id);
    expect(etapeDEvaluation()?.result).toMatchObject({ target: 40, roll, success: false, sl: dr });
    g().jetValider('cascade');
    expect(g().pendingCascade).toBeNull();
  }

  const attendre = (jours: number) => ouvrirEvaluation({ motif: 'evaluationARetenter', objet: label, jours });
  afterEach(() => resetRule(regle));

  it('rouvre immédiatement après un échec à DR 0 (LDB 12 l.94)', () => {
    manquer(14, 45, 0, 3);
    ouvrirEvaluation(null);
  });

  it('rouvre immédiatement après un DR négatif si le délai est à 0', () => {
    manquer(1, 63, -2, 0);
    ouvrirEvaluation(null);
  });

  it('rouvre au passage du lendemain avec le délai par défaut', () => {
    manquer(1, 63, -2);
    attendre(1);
    g().avancerLeTemps(1);
    ouvrirEvaluation(null);
  });

  it('décompte le délai configuré et rouvre au troisième changement de jour', () => {
    manquer(1, 63, -2, 3);
    attendre(3);
    g().avancerLeTemps(1);
    attendre(2);
    g().avancerLeTemps(2 * MINUTES_PER_DAY - 1);
    attendre(1);
    g().avancerLeTemps(1);
    ouvrirEvaluation(null);
  });
});

describe('victory.depecer : le dépeçage est un choix de la victoire, au siège du monde (ZI 41-50)', () => {
  const ecran = () => victoire({ defeated: [{ nom: fixtureText('Griffon'), count: 1, creatureId: 'griffon', enVue: true }, { nom: fixtureText('Humain'), count: 1, creatureId: 'humain', enVue: true }] });

  it('le siège du monde dépèce une créature que la victoire ouvre', () => {
    banc.setState({ party: [heros('a')], pendingVictory: ecran() } as never);
    g().fenetreChoisir('victoire', 'depecer', 'griffon');
    expect(g().pendingVictory?.harvested).toEqual(['griffon']);
  });

  it('dans l’état d’un invité qui ne tient pas le monde, le choix est refusé, et le refus se dit', () => {
    banc.setState({ party: [heros('a')], pendingVictory: ecran() } as never);
    banc.setState({ net: { ...initialNet(), mode: 'invite', mySeat: 1 } });
    g().fenetreChoisir('victoire', 'depecer', 'griffon');
    expect([dernier(), g().pendingVictory?.harvested]).toEqual([refusAuSiegeDuMonde(g()), []]);
  });

  it('une créature sans profil de récolte est hors de l’offre : refusée, et le refus se dit', () => {
    banc.setState({ party: [heros('a')], pendingVictory: ecran() } as never);
    g().fenetreChoisir('victoire', 'depecer', 'humain');
    expect([dernier(), g().pendingVictory?.harvested]).toEqual([{ motif: 'choixFerme' }, []]);
  });

  it('une créature déjà dépecée reste offerte, refusée avec sa raison, et le refus se dit', () => {
    banc.setState({ party: [heros('a')], pendingVictory: { ...ecran(), harvested: ['griffon'] } } as never);
    expect(reglageDuChoixDeFenetre(g(), 'victoire', 'depecer').valeurs).toEqual([{ valeur: 'griffon', libelle: 'Griffon', refus: { motif: 'piecesDejaRecoltees' } }]);
    g().fenetreChoisir('victoire', 'depecer', 'griffon');
    expect([dernier(), g().pendingVictory?.harvested]).toEqual([{ motif: 'piecesDejaRecoltees' }, ['griffon']]);
  });
});

describe('victory.depecer : la récolte suit le DR du jet, et chaque candidat jette sa meilleure Compétence admise (ZI 46 l.64)', () => {
  /** Dépèce `creatureId`, puis valide le jet ouvert à `roll` contre `target` : les pièces que reçoit la fenêtre du butin. */
  function recolter(creatureId: string, roll: number, target: number, h: Combatant = heros('a', { skills: [{ id: 'savoir', spec: 'betes-sauvages', characteristic: 'intelligence', advances: 10 }] as never })) {
    banc.setState({ party: [h], pendingVictory: victoire({ defeated: [{ nom: fixtureText('X'), count: 1, creatureId, enVue: true }] }) } as never);
    g().fenetreChoisir('victoire', 'depecer', creatureId);
    const sl = Math.floor(target / 10) - Math.floor(roll / 10);
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll, target, success: verdictFixe(roll <= target), sl: drFixe(sl) }) });
    g().jetValider('cascade');
    return (g().pendingLoot?.gear ?? []).map((l) => l.label);
  }
  const pieces = (creatureId: string, enc: number) => `Pièces de créature (${entreeDe('creatures', creatureId, catalogueDuProcessus())!.label}) ×${enc}`;

  it('Énorme à −2 DR : 2 Enc', () => {
    expect(recolter('dragon-de-la-foret', 52, 30)).toEqual([pieces('dragon-de-la-foret', 2)]);
  });

  it('un échec à DR 0 : la pleine quantité', () => {
    expect(recolter('dragon-de-la-foret', 35, 30)).toEqual([pieces('dragon-de-la-foret', 8)]);
  });

  it('assez de Degrés d’échec : rien à prélever', () => {
    expect(recolter('griffon', 99, 30)).toEqual([]);
  });

  it('une créature venimeuse : le Test se jette sur la seule Compétence admise que les joueurs retiennent, celle du meilleur présélectionnée ; LDB 12 l.195', () => {
    const empoisonneur = heros('a', { skills: [{ id: 'savoir', spec: 'betes-sauvages', characteristic: 'intelligence', advances: 5 }, { id: 'metier', spec: 'empoisonneur', characteristic: 'dexterite', advances: 30 }] as never });
    const naturaliste = heros('b', { skills: [{ id: 'savoir', spec: 'betes-sauvages', characteristic: 'intelligence', advances: 20 }] as never });
    banc.setState({ party: [empoisonneur, naturaliste], pendingVictory: victoire({ defeated: [{ nom: fixtureText('Vouivre'), count: 1, creatureId: 'vouivre', enVue: true }] }) } as never);
    g().fenetreChoisir('victoire', 'depecer', 'vouivre');
    const METIER = { skill: { id: 'metier', spec: 'empoisonneur' } };
    const SAVOIR = { skill: { id: 'savoir', spec: 'betes-sauvages' } };
    expect(candidatsDuTest(g()).map((c) => [c.id, c.teste]), 'le naturaliste, sans Métier (Empoisonneur), ne le tente pas').toEqual([['a', METIER]]);
    expect([testOuvert(g())?.actorId, testOuvert(g())?.sujet]).toEqual(['a', METIER]);
    g().jetRegler('cascade', 'voie', 'savoir|betes-sauvages', idDuTest(g()));
    expect(candidatsDuTest(g()).map((c) => [c.id, c.teste])).toEqual([['a', SAVOIR], ['b', SAVOIR]]);
    expect([testOuvert(g())?.actorId, testOuvert(g())?.sujet, testOuvert(g())?.support?.ids]).toEqual(['b', SAVOIR, ['a']]);
  });
});

describe('coop à 3 sièges : évaluer une ligne en fenêtre à tout siège, dépecer au siège du monde (`intentAllowedFor`)', () => {
  /** L'hôte au siège 0, un héros par siège. */
  const enCoop = (over: Record<string, unknown>) => {
    banc.setState({ party: [heros('a'), heros('b'), heros('c')], ...over } as never);
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { a: 0, b: 1, c: 2 }, slots: [0, 1, 2, 0], seatNames: { 0: 'Hôte', 1: 'B', 2: 'C' } } });
  };
  const PAR_SIEGE = [0, 1, 2] as const;

  it.each([
    ['une ligne du butin', () => enCoop({ pendingLoot: { title: fixtureText('Coffre'), gear: [ligne('L0')] } }), ['L0']],
    ['sa Détection', () => enCoop({ party: [heros('a', DETECTEUR), heros('b'), heros('c')], pendingLoot: { title: fixtureText('Coffre'), gear: [ligne('L0')] } }), ['L0', 'detection']],
    ['une ligne de la victoire', () => enCoop({ pendingVictory: victoire({ gear: [ligne('V0')] }) }), ['V0']],
  ] as const)('evaluerLObjet sur %s : la fenêtre est à tous, chaque siège ouvre l’Évaluation (#5287)', (_cas, poser, args) => {
    const issues = PAR_SIEGE.map((siege) => {
      poser();
      return [intentAllowedFor(g(), siege, 'evaluerLObjet', [...args]), appliquerLIntentionDUnSiege(g, siege, 'evaluerLObjet', args), !!etapeDEvaluation()];
    });
    expect(issues).toEqual(PAR_SIEGE.map(() => [true, 'appliquee', true]));
  });

  it('victory.depecer : l’hôte dépèce, chaque invité est refusé par la route', () => {
    const issues = PAR_SIEGE.map((siege) => {
      enCoop({ pendingVictory: victoire({ defeated: [{ nom: fixtureText('Griffon'), count: 1, creatureId: 'griffon', enVue: true }] }) });
      const args = ['victoire', 'depecer', 'griffon'] as const;
      return [intentAllowedFor(g(), siege, 'fenetreChoisir', [...args]), appliquerLIntentionDUnSiege(g, siege, 'fenetreChoisir', args), g().pendingVictory?.harvested];
    });
    expect(issues).toEqual([[true, 'appliquee', ['griffon']], [false, 'refusee', []], [false, 'refusee', []]]);
  });
});

describe('la fenêtre du butin : chaque ligne porte le refus du geste qu’elle offre, `evaluerLObjet(uid)` au mode par défaut', () => {
  it('une ligne que seule la Détection ouvrirait est refusée par l’Évaluation, avec sa raison', () => {
    banc.setState({ party: [heros('a', { ...DETECTEUR, skills: [] })], pendingLoot: { title: fixtureText('Coffre'), gear: [ligne('L0')] } } as never);
    expect(fenetreDuButin(g())?.evaluer?.options).toEqual([{ valeur: 'L0', libelle: 'Épée', refus: appraiseRefus(g().party) }]);
    expect(appraiseRefus(g().party), 'témoin : personne ne peut tenter l’Évaluation').not.toBeNull();
  });
});

describe('approvisionnerLArme : une munition que le porteur de l’arme ne porte pas est refusée, et dite, sans écriture', () => {
  const ranged = (c: Combatant): Weapon => c.weapons.find((w) => w.type === 'distance')!;
  function archer() {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    H.weapons = [{ uid: 'w-arb', label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'recharge', value: 1 }], subType: 'Arbalète', reload: 1 }];
    poserLInventaire(H, [{ uid: 'am1', label: 'Carreau', kind: 'ammo', qualities: [], enc: 0, equipped: false, subType: 'Arbalète', qty: 2 } as ItemInstance]);
    ranged(H).ammoUid = 'am1';
    H.pos = { x: 0, y: 0 };
    const E: Combatant = JSON.parse(JSON.stringify(H));
    Object.assign(E, { id: 'enemy-0', label: 'Cible', camp: 'ennemis', pos: { x: 4, y: 0 } });
    poserLInventaire(E, [{ uid: 'am-e', label: 'Carreau perçant', kind: 'ammo', qualities: [], enc: 0, equipped: false, subType: 'Arbalète', qty: 3 } as ItemInstance]);
    const battle: BattleState = {
      combatants: [H, E], order: [H.id, E.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 99, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8) });
    return H;
  }

  it.each([['la munition d’un autre combattant', 'am-e'], ['un id que rien ne porte', 'id-etranger']])('%s', (_cas, uid) => {
    const H = archer();
    g().approvisionnerLArme(uid);
    const h = g().battle!.combatants.find((c) => c.id === H.id)!;
    expect([g().refus?.raison, ranged(h).ammoUid]).toEqual([{ motif: 'sansCandidatDuContexte' }, 'am1']);
  });
});
