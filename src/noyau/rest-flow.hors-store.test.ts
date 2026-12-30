import { enJours, auxDes, maladieAuxDes, tickDisease } from '../engine/maladie.testkit';
/**
 * Modale de REPOS (noyau/restFlow) : offre par lieu/zone, choix PAR HÉROS (couchage + pitance,
 * orthogonaux), coût RAW (LDB 66), Exposition d'un campement (LDB 18 l.325-332). UNE NUIT comme
 * PLUSIEURS passent par une CHAÎNE de cascades séquentielles influençables (#347, `openRestNight`/
 * `continueRestNights`) — chaque jet = une étape, verrouillée à « Valider » avant le suivant, chaque
 * nuit reconstruite APRÈS que la précédente ait été validée (jamais de jet pré-résolu). Le moteur de
 * nuit `sleepParty` (chemin EAGER — cheat `reposerLeGroupe`, clôture d'interlude) reste testé par
 * rest.hors-store.test / upkeep-cascade.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, rationsRecues, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { couchagesDeLAubergeDeScene } from './worldMap';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { reposEnVue } from './reposEnVue';
import { restPlacesHere, prixDuCouchage } from './chambresDuRepos';
import { lodgingOptions } from './restFlow';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs/enums';
import { addRestZone } from './sceneEdit/zonesDEffet';
import { restSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import { bibliothequeDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { categorieDeLEntreeDeLEnjeu, texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { contractDisease, diseaseDefs } from '../engine/disease';
import { spellOps } from '../engine/flowCore';
import { battleRng as battleRngFor } from './battleRng';
import { seedBattleRng } from './battleRng';
import { reposDeScene } from './monde/sceneDeLaPartie';
import { toBrass, type Money } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';

import { dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant, ItemInstance } from '../engine/types';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import { setCadence } from '../engine/cadence';
import {
  avanceEtapeCascade,
  cascadeDeTest,
  draineCascade,
  draineEtapes,
  type PoseDe,
  exposesAuRisque,
  TESTE_DE_TEST,
  jeteursDe,
  jeteursAuChoix,
  retenirLesParticipants,
} from './cascade.testkit';
import type { WorldMap } from './worldMap';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const ration = (uid: string): ItemInstance => ({
  ...itemFromTrappingById('ration', idsDeTest, undefined, undefined, banc.getState().catalogue)!, uid, enc: 0,
});

/** Pose la bourse de la BANDE à un montant EXACT : purge toute bourse existante, puis crédite le doyen
 *  (les tests de repos ne vérifient que le TOTAL du groupe, qu'il tienne sur une ou plusieurs bourses). */
function setGroupPurse(m: Money): void {
  banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: (h.items ?? []).filter((i) => i.trappingId !== 'bourse') })) }));
  verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, m);
}

/** Verrouille un ÉCHEC garanti (dé 100, DR négatif) sur l'étape COURANTE — BANDE (une rangée par
 *  héros, #1117 L3) ou étape mono ; le dé d'une étape de dé se lance. No-op sur une étape sans jet. */
function failCurrent(): void {
  const p = banc.getState().pendingCascade!;
  const cur = p.participants[p.cursor];
  const ko = (t: number) => ({ roll: 100, target: t, sl: drFixe(-5), success: verdictFixe(false) });
  const at = (patch: Pick<Partial<CascadeStep>, 'participants' | 'result'>) =>
    banc.setState({ pendingCascade: { ...p, participants: p.participants.map((s, i) => (i === p.cursor ? { ...s, ...patch } : s)) } });
  if (cur.participants) at({ participants: cur.participants.map((r) => (r.result ? r : { ...r, result: ko(r.target) })) });
  else if (cur.target != null && !cur.result) at({ result: ko(cur.target) });
  else if (cur.de && !cur.de.result) banc.getState().jetLancer('cascadeTirage', cur.id);
}

/** Déroule la cascade de nuit (lance + valide chaque étape) jusqu'à la fin ; renvoie les `kind` vus
 *  (les étapes INSÉRÉES en cours de route — Exposition après l'abri — y figurent). */
function walkCascade(): string[] {
  const kinds: string[] = [];
  let guard = 0;
  while (banc.getState().pendingCascade && guard++ < 60) {
    kinds.push(banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor].kind);
    avanceEtapeCascade(banc.getState);
  }
  return kinds;
}

/** Pose 100 sur le dé de chaque Test, mono ou de rangée ; tout autre dé est lancé. */
const TEST_RATE: PoseDe = (etape, rangee) => (rangee || etape.target != null ? 100 : undefined);

/** Force les Tests du camp à ÉCHOUER (pour exercer l'Exposition). Renvoie, par étape traversée, son `kind` et son nombre de RANGÉES. */
function walkCascadeAbriFails(): { kind: string; rows: number }[] {
  return draineEtapes(banc.getState, 60, TEST_RATE).map((e) => ({ kind: e.kind, rows: e.participants?.length ?? 0 }));
}

const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h1', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12, 8), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4, ...p,
  }) as Combatant);

beforeEach(() => {
  banc.setState({
    party: [hero(), hero({ id: 'h2', label: 'Bruno', items: [ration('r1')] })],
    battle: null, pendingRest: null, scene: emptyScene('scene-test', 10, 10),
  });
  setGroupPurse({ gold: 2, silver: 0, brass: 0 }); // bourse de bande = 2 CO (480 sc)
});

describe('ouvrirLeRepos / choix par héros', () => {
  it('auberge : choix PERSONNELS et orthogonaux — un héros en chambre+repas, l’autre dort dehors avec sa ration', () => {
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { auberge: true, camp: true } });
    const p = banc.getState().pendingRest!;
    expect(p.perHero['h1'].lodging).toBe('chambre-1'); // défaut auberge
    banc.getState().fenetreChoisir('repos', 'couchage', 'dehors', 'h2');
    banc.getState().fenetreChoisir('repos', 'pitance', 'ration', 'h2'); // manger sa ration et dormir à la belle étoile
    const cfg = banc.getState().pendingRest!.perHero;
    expect(cfg['h2']).toEqual({ lodging: 'dehors', food: 'ration' });
    // Coût : 1 chambre privée (couvre 2, ici 1 occupant) 10 pa + 1 repas 1 pa = 132 sc.
    banc.getState().fenetreValider('repos');
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(480 - 120 - 12);
    // Nuit UNIQUE → CASCADE (plus de bilan) : la récupération, puis le camp de celui qui dort dehors (LDB 09 l.552).
    expect(banc.getState().pendingRest).toBeNull();
    const cas = banc.getState().pendingCascade!;
    // UNE fenêtre « Récupération » (#1117 L3), une RANGÉE par héros à soigner (8/12 PB).
    expect(cas.participants.map((s) => [s.kind, jeteursDe(s)])).toEqual([['recuperation', ['h1', 'h2']], ['campement', ['h2']]]);
    walkCascade();
    expect(banc.getState().pendingCascade).toBeNull(); // cascade terminée
  });

  it('bourse insuffisante : Dormir refusé (on peut alors choisir la belle étoile, gratuite)', () => {
    setGroupPurse({ gold: 0, silver: 0, brass: 5 });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { auberge: true, camp: true } });
    for (const id of ['h1', 'h2']) {
      banc.getState().fenetreChoisir('repos', 'couchage', 'privee', id);
      banc.getState().fenetreChoisir('repos', 'pitance', 'repas', id);
    }
    banc.getState().fenetreValider('repos'); // refus (privée + repas impayables)
    expect(banc.getState().pendingRest?.phase).toBe('setup');
    for (const id of ['h1', 'h2']) {
      banc.getState().fenetreChoisir('repos', 'couchage', 'dehors', id);
      banc.getState().fenetreChoisir('repos', 'pitance', 'rien', id);
    }
    banc.getState().fenetreValider('repos'); // gratuit → dort (cascade, plus de bilan)
    expect(banc.getState().pendingRest).toBeNull();
    expect(banc.getState().pendingCascade).toBeTruthy();
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(5);
  });

  it('campement sous la pluie sans tente : chaque campeur rate son Test du camp → l’Exposition est INSÉRÉE (2 VAGUES, 2 campeurs par vague)', () => {
    const sc = emptyScene('scene-test', 10, 10);
    sc.meteo = { temps: { id: 'pluie' } }; // difficile → 2 Tests/nuit si pas d'abri
    banc.setState({ scene: sc });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreValider('repos');
    const cas = banc.getState().pendingCascade!;
    expect(cas.participants.map((s) => s.kind), 'le camp vient après la récupération de la nuit (LDB 16 l.92)').toEqual(['recuperation', 'campement']);
    expect([cas.participants[1].actorId, cas.participants[1].difficulty], 'LDB 09 l.552').toEqual(['h1', 'intermediaire']);
    // L'Exposition n'est insérée qu'au dernier Test du camp (dépendance) — absente avant.
    expect(cas.participants.some((s) => s.kind === 'exposition-nocturne')).toBe(false);
    const seen = walkCascadeAbriFails(); // camps ratés → campement exposé
    expect(seen.filter((s) => s.kind.startsWith('campement')).map((s) => s.kind)).toEqual(['campement', 'campement-resistance', 'campement', 'campement-resistance']);
    // 2 Tests RAW (pluie, sans abri) = 2 VAGUES successives, chacune UNE fenêtre à 2 rangées (2 campeurs) :
    // les 4 jets RAW sont tous là, mais en DEUX fenêtres au lieu de quatre.
    expect(seen.filter((s) => s.kind === 'exposition-nocturne').map((s) => s.rows)).toEqual([2, 2]);
  });

  /** Une nuit au camp sous le temps `temps`, sans pitance, les Tests du camp de `h1` puis `h2` aux d100 `camp`, tout autre dé
   *  réussi : les étapes du camp et de l'Exposition jouées, chacune avec ses rangées et sa Difficulté. */
  const nuitAuCamp = (temps: 'beau' | 'pluie' | 'pluie-diluvienne', camp: Record<string, number>) => {
    banc.setState({ scene: { ...emptyScene('scene-test', 10, 10), meteo: { temps: { id: temps } } } });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    for (const id of ['h1', 'h2']) banc.getState().fenetreChoisir('repos', 'pitance', 'rien', id);
    banc.getState().fenetreValider('repos');
    return draineEtapes(banc.getState, 60, (e) => (e.kind === 'campement' ? camp[e.actorId!] : 1))
      .filter((e) => e.kind.startsWith('campement') || e.kind === 'exposition-nocturne')
      .map((e) => [e.kind, jeteursDe(e).join('+'), (e.participants?.[0] ?? e).difficulty]);
  };

  it('le camp : les campeurs désignent qui cherche, l’un d’eux étant proposé (LDB 12 l.189)', () => {
    banc.setState({ scene: { ...emptyScene('scene-test', 10, 10), meteo: { temps: { id: 'beau' } } } });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreValider('repos');
    avanceEtapeCascade(banc.getState);
    expect(jeteursAuChoix(banc.getState)).toEqual({ retenu: 'h1', candidats: ['h1', 'h2'] });
    retenirLesParticipants(banc.getState, ['h2']);
    expect(jeteursAuChoix(banc.getState).retenu).toBe('h2');
  });

  it('camp par beau temps : le Test se fait à chaque camp, un succès nourrit son testeur et un campeur de plus par DR (LDB 09 l.552)', () => {
    expect(nuitAuCamp('beau', { h1: 40 }), 'cible 50 : DR 1').toEqual([['campement', 'h1', 'accessible']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['h1', 1], ['h2', 1]]);
  });

  it('camp sous la pluie : le campeur que le Test abrite ne subit aucune Exposition, l’autre joue les deux Tests de sa nuit (LDB 09 l.552 ; LDB 18 l.326)', () => {
    expect(nuitAuCamp('pluie', { h1: 30, h2: 100 }), 'h1 réussit à DR 0, h2 échoue').toEqual([
      ['campement', 'h1', 'intermediaire'], ['campement', 'h2', 'intermediaire'], ['campement-resistance', 'h2', 'intermediaire'],
      ['exposition-nocturne', 'h2', 'intermediaire'], ['exposition-nocturne', 'h2', 'intermediaire'],
    ]);
  });

  it('camp sous la tempête : l’abrité garde la cadence difficile, l’autre l’extrême (LDB 18 l.326 ; règles maison `exposition-tests-nuit-*`)', () => {
    const etapes = nuitAuCamp('pluie-diluvienne', { h1: 10, h2: 100 });
    expect(etapes.filter(([kind]) => kind === 'campement')).toEqual([['campement', 'h1', 'difficile'], ['campement', 'h2', 'difficile']]);
    const tests = (id: string) => etapes.filter(([kind, qui]) => kind === 'exposition-nocturne' && qui === id).length;
    expect([tests('h1'), tests('h2')]).toEqual([2, 4]);
  });

  it('cascade : valider un TEST QUOTIDIEN de maladie raté applique son `onFail` (applicateur maladie-test-quotidien, #674)', () => {
    // DERNIER maillon de prod : la bande est verrouillée par `jetValider('cascade')`, l'applier `maladie-test-quotidien`
    // lit `row.meta.onFail` et le passe à `applyOps`. Aucun appel direct au moteur ici.
    const { party: [h], catalogue } = banc.getState();
    h.diseases = [maladieAuxDes('pneumonie', battleRngFor(), undefined, catalogue)!];
    banc.setState((s) => ({ party: [...s.party] }));
    const onFail = spellOps(diseaseDefs(catalogue)['pneumonie'].dailyTest!.test.echec, 'target');
    const bande = (id: string) => cascadeDeTest([
      { id, kind: 'maladie-test-quotidien', label: fixtureText('Fièvre (Pneumonie)'), aggregate: 'none',
        participants: [{ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: h.id, interactive: true, label: 'Résistance', base: 30, target: 30,
          meta: { source: { kind: 'maladie', id: 'pneumonie' }, symptom: 'fievre', opsEchec: onFail },
          result: { roll: 99, target: 30, sl: drFixe(-6), success: verdictFixe(false) } }] },
    ], { title: fixtureText('Entretien'), purpose: 'night' });

    banc.setState({ pendingCascade: bande('bande-dz1') });
    banc.getState().jetValider('cascade');
    const fievre = () => banc.getState().party[0].diseases![0].symptoms.find((s) => s.symptom === 'fievre');
    expect(fievre()!.gravite, '1er échec : la Fièvre passe Grave').toBe('grave');

    banc.setState({ pendingCascade: bande('bande-dz2') });
    banc.getState().jetValider('cascade');
    const symptomes = banc.getState().party[0].diseases![0].symptoms.map((s) => s.symptom);
    expect(symptomes, '2ᵉ échec, Fièvre DÉJÀ Grave : l’échelon suivant tombe').toContain('toxine');
  });

  /** La bande de nuit `kind` de `h`, son jet figé sur `reussi`, validée : les faits que son applicateur verse au
   *  journal. */
  const bandeValidee = (kind: 'marche-forcee' | 'cauchemar', h: Combatant, reussi: boolean) => {
    const avant = banc.getState().journal.length;
    banc.setState({ pendingCascade: cascadeDeTest([
      { id: 'bande-m1', kind, label: fixtureText('Bande de nuit'), aggregate: 'none',
        participants: [{ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: h.id, interactive: true, label: 'Résistance', base: 40, target: 40,
          result: reussi ? { roll: 10, target: 40, sl: drFixe(3), success: verdictFixe(true) } : { roll: 99, target: 40, sl: drFixe(-4), success: verdictFixe(false) } }] },
    ], { title: fixtureText('Nuit'), purpose: 'night' }) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
    return banc.getState().journal.slice(avant).filter((e) => e.sorte === 'fait');
  };

  it('cascade : une MARCHE FORCÉE ratée par un porteur Surchargé verse exactement le fait de +2 Exténué ; réussie, aucun (LDB 51 l.195)', () => {
    const h = banc.getState().party[0];
    poserLInventaire(h, [...h.items!, { uid: 'charge', label: fixtureText('Charge'), kind: 'misc', qualities: [], enc: 100, equipped: false }]);
    expect(bandeValidee('marche-forcee', h, true), 'réussie').toEqual([]);
    expect(bandeValidee('marche-forcee', h, false), 'ratée, Surchargé').toMatchObject([{ sorte: 'fait', fait: { genre: 'etat', cible: h.id, id: 'extenue', valeur: 2 } }]);
  });

  it('cascade : un CAUCHEMAR raté verse exactement le fait de +1 Exténué (LDB 21 l.95)', () => {
    const h = banc.getState().party[0];
    expect(bandeValidee('cauchemar', h, false)).toMatchObject([{ sorte: 'fait', fait: { genre: 'etat', cible: h.id, id: 'extenue', valeur: 1 } }]);
  });

  it('avec une TENTE dans le paquetage : pas d’Exposition par nuit difficile (le geste du groupe qui la monte, au journal)', () => {
    const sc = emptyScene('scene-test', 10, 10);
    sc.meteo = { temps: { id: 'pluie' } };
    banc.setState({ scene: sc });
    const { party, catalogue } = banc.getState();
    poserLInventaire(party[1], [...party[1].items!, { ...itemFromTrappingById('tente', idsDeTest, undefined, undefined, catalogue)!, uid: 't', enc: 2, equipped: false }]);
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreValider('repos');
    const cas = banc.getState().pendingCascade!;
    expect(cas.participants.some((s) => s.kind === 'exposition-nocturne')).toBe(false); // tente → 0 Test difficile
    expect(banc.getState().journal.filter((e) => e.sorte === 'geste'), 'le geste du groupe, une fois au journal').toEqual([{ sorte: 'geste', acteur: null, geste: { verbe: 'monterLaTente' } }]);
  });
});

describe('régression T-bourse (#531, buildNightCascade) — gages débités CETTE nuit ne droppent pas les mutations eager', () => {
  beforeEach(() => setCadence('auto')); // cadence Auto : la paie se résout seule (pas de Conseil de bord)

  it('la dissipation d’Exténué (mutation eager, sans jet) du héros DÉBITÉ pour les gages est PERSISTÉE', () => {
    const solo = hero({ id: 'h1', label: 'Hilda', wounds: blessuresDeBase(12), items: [ration('r1')] }); // PB plein → needsRecoveryRoll=false
    poserLEtat(solo, 'extenue', 1, catalogueDuProcessus());
    banc.setState({
      party: [solo], battle: null, pendingRest: null, scene: emptyScene('scene-test', 10, 10),
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] },
      gameTime: 7 * MINUTES_PER_DAY + 6 * 60, lastUpkeepDay: 7, // veille d'un franchissement de semaine (MDG 71-77)
    });
    verserEnBourse(banc.getState, banc.setState, 'h1', { gold: 10, silver: 0, brass: 0 }); // couvre largement le gage du Mousse (288 sc)
    expect(stacks(banc.getState().party[0], 'extenue')).toBe(1);

    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreChoisir('repos', 'couchage', 'dehors', 'h1');
    banc.getState().fenetreChoisir('repos', 'pitance', 'ration', 'h1'); // mange sa ration : jamais affamé, la récupération s'applique
    banc.getState().fenetreValider('repos');

    // Les gages ont bien été prélevés cette nuit-là (le débit CLONE l'objet héros — `withBourseMoney`).
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeLessThan(toBrass({ gold: 10, silver: 0, brass: 0 }));
    // AVANT le fix : la dissipation d'Exténué (mutation eager, l.523/534 de buildNightCascade) s'appliquait
    // sur la réf PÉRIMÉE (capturée avant le débit) et se perdait au commit final — le héros restait Exténué
    // malgré une nuit de repos complète.
    expect(stacks(banc.getState().party[0], 'extenue')).toBe(0);
  });
});

describe('couchage À BORD (MDG) — le navire n’est pas un bivouac', () => {
  it('en mer, `bord` est le SEUL couchage : « dehors » ne figure PAS dans l’offre', () => {
    expect(lodgingOptions({ places: { bord: true }, couchages: [] })).toEqual(['bord']);
    // Sur la rivière (mouillage possible), `bord` s’ajoute au campement, la belle étoile reste offerte.
    expect(lodgingOptions({ places: { camp: true, bord: true }, couchages: [] })).toEqual(['bord', 'dehors']);
  });

  it('nuit à bord sous le blizzard : ABRITÉ (aucune étape d’Exposition), la récupération a bien lieu', () => {
    const sc = emptyScene('scene-test', 10, 10);
    sc.meteo = { temps: { id: 'blizzard' } }; // extrême à terre — mais on est à bord (hamacs, abrité)
    banc.setState({ scene: sc });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { bord: true } });
    expect(banc.getState().pendingRest!.perHero['h1'].lodging).toBe('bord'); // défaut = à bord
    banc.getState().fenetreValider('repos');
    const cas = banc.getState().pendingCascade!;
    expect(cas.participants.some((s) => s.kind === 'exposition-nocturne' || s.kind === 'campement')).toBe(false);
    expect(cas.participants.every((s) => s.kind === 'recuperation')).toBe(true); // récupération (Résistance +20) inchangée
    walkCascade();
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('à terre SANS navire : offre inchangée (pas de couchage `bord`)', () => {
    expect(lodgingOptions({ places: { camp: true }, couchages: [] })).toEqual(['dehors']);
    expect(lodgingOptions({ places: { auberge: true }, couchages: couchagesDeLAubergeDeScene(banc.getState().catalogue) })).toEqual(['commune', 'dehors']);
  });
});

describe('repos MULTI-JOURS (#347) — chaîne de cascades nuit-par-nuit, jamais un jet pré-résolu', () => {
  it('2 nuits d’affilée sans ration : CHAQUE nuit est SA PROPRE cascade influençable, non pré-résolue', () => {
    const starving = hero({ id: 'h1', label: 'Hilda', hunger: { days: 1, tests: 0, failures: 0 } });
    banc.setState({ party: [starving], scene: emptyScene('scene-test', 10, 10), pendingRest: null }); // camp (gratuit) → aucune bourse à semer
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true }, jours: 4 }); // days>1 → repos multi-jours authoré (op `rest`)
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'h1');
    banc.getState().fenetreValider('repos');

    // Nuit 1 (jour 1→2) : le Test de Faim tombe (LDB 18 l.340 : tous les 2 jours) — étape NON pré-résolue.
    expect(banc.getState().pendingRest).toBeNull(); // basculé en cascade, plus de bilan
    const cas1 = banc.getState().pendingCascade!;
    expect(cas1.purpose).toBe('night');
    expect(cas1.restNights).toEqual({ p: expect.objectContaining({ jours: 4 }), nightsLeft: 3 }); // 3 nuits ENCORE à enchaîner
    const faim1 = cas1.participants.find((s) => s.kind === 'faim')!;
    expect(faim1).toBeTruthy();
    expect(banc.getState().party[0].hunger!.tests).toBe(0); // DIFFÉRÉ, pas roulé en eager

    // Valider la nuit 1 (échec garanti) → conséquence appliquée UNE fois.
    failCurrent();
    banc.getState().jetValider('cascade');
    expect(banc.getState().party[0].hunger!.tests).toBe(1);
    expect(banc.getState().party[0].hunger!.failures).toBe(1); // 1er échec (LDB 18 l.340)

    // Le camp de la nuit 1, manqué : aucune ration (LDB 09 l.552).
    while (banc.getState().pendingCascade?.restNights?.nightsLeft === 3) avanceEtapeCascade(banc.getState, () => 99);

    // Nuit 2 (jour 2→3) : la chaîne a enchaîné SEULE (dispatchCascadeDone → continueRestNights) — la
    // cascade de la nuit SUIVANTE s'ouvre automatiquement (jamais un bilan silencieux entre les deux).
    const cas2 = banc.getState().pendingCascade!;
    // jour 2→3 : days%2 != 0 → pas de Test de Faim cette nuit-ci (cadence RAW, LDB 18 l.340), le camp seul.
    expect(cas2.restNights?.nightsLeft).toBe(2);
    expect(cas2.participants.map((s) => s.kind)).toEqual(['campement']);
  });

  it('trois nuits au logis, sa pitance comprise : chaque nuit nourrit, aucun jour de faim ni Test (LDB 18 l.335-341)', () => {
    expect(momentDeLaRecuperation(banc.getState().catalogue), 'la récupération du LDB').toBe('apresLeSommeil');
    banc.setState({ party: [hero({ id: 'h1', label: 'Hilda' })], scene: emptyScene('scene-test', 10, 10), pendingRest: null });
    const depart = banc.getState().gameTime;
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { maison: true }, jours: 3 });
    expect(banc.getState().pendingRest?.perHero.h1.food).toBe('maison');
    banc.getState().fenetreValider('repos');
    const etapes = draineEtapes(banc.getState);
    expect(dayIndex(banc.getState().gameTime) - dayIndex(depart)).toBe(3);
    expect(etapes.filter((e) => e.kind === 'faim')).toEqual([]);
    expect(banc.getState().party[0].hunger?.days ?? 0).toBe(0);
  });

  it.each([
    ['le repas du jour pris, une nuit', { days: 0, tests: 0, failures: 0, coveredDay: true }, 1, 'rien', false],
    ['le repas du jour pris, deux nuits', { days: 0, tests: 0, failures: 0, coveredDay: true }, 2, 'maison', true],
    ['la journée tenue d’un en-cas', { days: 0, tests: 0, failures: 0, enCas: 1, coveredDay: { repas: undefined } }, 1, 'maison', false],
    ['la journée à jeun', undefined, 1, 'maison', true],
  ] as const)('%s : la pitance proposée, et le ventre vide si on la refuse', (_titre, hunger, days, food, vide) => {
    banc.setState({ party: [hero({ id: 'h1', label: 'Hilda', hunger })], scene: emptyScene('scene-test', 10, 10), pendingRest: null });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { maison: true }, jours: days });
    expect(banc.getState().pendingRest?.perHero.h1.food).toBe(food);
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'h1');
    expect(reposEnVue(banc.getState())?.dormeurs[0].alertes.some((a) => a.genre === 'ventreVide')).toBe(vide);
  });

  it('escalade CUMULATIVE de la Faim PORTÉE d’une nuit à l’autre (compteur persisté sur le héros)', () => {
    const starving = hero({ id: 'h1', label: 'Hilda', hunger: { days: 0, tests: 0, failures: 0 } });
    banc.setState({ party: [starving], scene: emptyScene('scene-test', 10, 10), pendingRest: null }); // camp (gratuit) → aucune bourse à semer
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true }, jours: 4 });
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'h1');
    banc.getState().fenetreValider('repos');
    draineCascade(banc.getState, 200, TEST_RATE);

    expect(banc.getState().pendingCascade).toBeNull(); // toute la chaîne close, aucune reste pendante
    const h = banc.getState().party[0];
    expect(h.hunger!.tests).toBe(2); // Tests aux jours 2 et 4 (LDB 18 l.340 : tous les 2 jours)
    expect(h.hunger!.failures).toBe(2); // les 2 Tests, forcés à l'échec → escalade au 2ᵉ échec
  });
});

describe('qualité de l’hébergement — prix et Courante galopante (LDB 66 l.5)', () => {
  /** Les deux héros prennent l'offre par défaut de l'auberge : une chambre privée partagée et deux repas. */
  const nuitALAuberge = (quality: QualiteDeRepos): void => {
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { auberge: true }, quality });
    expect(Object.values(banc.getState().pendingRest!.perHero)).toEqual([{ lodging: 'chambre-1', food: 'repas' }, { lodging: 'chambre-1', food: 'repas' }]);
    banc.getState().fenetreValider('repos');
  };
  it('piètre : la moitié des prix listés ; normale : les prix listés ; grande : le double', () => {
    const { catalogue } = banc.getState();
    const prixListes = toBrass(prixDuCouchage({ id: 'chambre' }, 'normale', 1, catalogue))
      + 2 * toBrass(prixDuCouchage({ id: 'repas' }, 'normale', 1, catalogue));
    const payes = (['pietre', 'normale', 'grande'] as const).map((q) => {
      setGroupPurse({ gold: 2, silver: 0, brass: 0 });
      nuitALAuberge(q);
      walkCascade();
      return 480 - toBrass(partyMoneyTotal(banc.getState));
    });
    expect(payes).toEqual([prixListes / 2, prixListes, prixListes * 2]);
  });

  it('seul le repas de piètre qualité expose à la Courante galopante, sur le d100 ≤ 10', () => {
    const exposes = (quality: QualiteDeRepos, de: number): string[] => {
      banc.setState({ party: [hero(), hero({ id: 'h2', label: 'Bruno' })] });
      setGroupPurse({ gold: 2, silver: 0, brass: 0 });
      nuitALAuberge(quality);
      return exposesAuRisque(banc.getState, 'courante-galopante', de);
    };
    expect(exposes('pietre', 10)).toEqual(['h1', 'h2']);
    expect([exposes('pietre', 11), exposes('normale', 1), exposes('grande', 1)]).toEqual([[], [], []]);
  });
});

describe('restPlacesHere — offre paramétrable sur la ZONE', () => {
  it('zone de repos prioritaire sur la scène ; scène sans rien = camp ; tout à false = interdit', () => {
    const sc = emptyScene('scene-test', 10, 10);
    sc.rest = { camp: true };
    sc.restZones = [{ rect: { x: 0, y: 0, w: 3, h: 3 }, places: { auberge: true }, qualiteDuRepos: 'pietre' }];
    // Dans la zone (0-2) : l'auberge piètre du quartier.
    let here = restPlacesHere({ scene: sc, partyPos: { x: 1, y: 1 } } as never);
    expect(here).toEqual({ places: { auberge: true }, quality: 'pietre' });
    // Hors zone : l'offre de la scène (camp).
    here = restPlacesHere({ scene: sc, partyPos: { x: 5, y: 5 } } as never);
    expect(here?.places).toEqual({ camp: true });
    // Repos interdit (tout à false).
    sc.rest = { camp: false };
    expect(restPlacesHere({ scene: sc, partyPos: { x: 5, y: 5 } } as never)).toBeNull();
  });

  it('les lieux de repos sont ceux de l’offre, sans sa qualité ni ses couchages d’auberge (#5149)', () => {
    const sc = emptyScene('scene-test', 10, 10);
    sc.rest = { auberge: true, qualiteDuRepos: 'pietre', couchages: [{ id: 'repas', price: { brass: 0 }, source: { book: 'livre-de-base', page: 302 } }] };
    expect(restPlacesHere({ scene: sc, partyPos: { x: 5, y: 5 } } as never)?.places).toStrictEqual({ auberge: true });
  });

  it('#803 — zone de repos au rez (z absent/0) inactive quand le groupe campe à l’étage 1', () => {
    const sc = emptyScene('scene-test', 10, 10);
    sc.rest = { camp: true };
    sc.restZones = [{ rect: { x: 0, y: 0, w: 3, h: 3 }, places: { auberge: true }, qualiteDuRepos: 'pietre' }];
    const rez = restPlacesHere({ scene: sc, partyPos: { x: 1, y: 1, z: 0 } } as never);
    expect(rez).toEqual({ places: { auberge: true }, quality: 'pietre' });
    // Même case (x,y) mais à l'étage 1 : la zone du rez ne s'applique plus → repli sur l'offre de scène.
    const etage = restPlacesHere({ scene: sc, partyPos: { x: 1, y: 1, z: 1 } } as never);
    expect(etage?.places).toEqual({ camp: true });
    // La zone posée avec z:1 s'applique à l'étage 1.
    sc.restZones = [{ rect: { x: 0, y: 0, w: 3, h: 3, z: 1 }, places: { auberge: true } }];
    expect(restPlacesHere({ scene: sc, partyPos: { x: 1, y: 1, z: 1 } } as never)?.places).toEqual({ auberge: true });
    expect(restPlacesHere({ scene: sc, partyPos: { x: 1, y: 1, z: 0 } } as never)?.places).toEqual({ camp: true });
  });
});

describe('offre de repos implicite — l’éditeur lit ce que le repos applique', () => {
  it('scène sans offre, ou à offre posée : `reposDeScene` égale l’offre de `restPlacesHere` ; une zone neuve naît sur l’offre implicite', () => {
    for (const rest of [undefined, { auberge: true }, { maison: true, camp: false }]) {
      const sc = { ...emptyScene('scene-test', 10, 10), ...(rest ? { rest } : {}) };
      expect(restPlacesHere({ scene: sc, partyPos: { x: 5, y: 5 } } as never)?.places ?? null, JSON.stringify(rest)).toEqual(reposDeScene(sc));
    }
    const zone = addRestZone(emptyScene('scene-test', 10, 10), { x: 0, y: 0, w: 2, h: 2 }).scene.restZones![0];
    expect(zone.places).toEqual(reposDeScene(emptyScene('scene-test', 10, 10)));
  });
});

describe('effet `rest` (éditeur)', () => {
  it('LEGACY sans lodging : ouvre la modale en contexte maison (gratuit) — et la nuit dort vraiment', () => {
    const t0 = banc.getState().gameTime ?? 0;
    applyEffects(banc.getState, banc.setState, [{ type: 'rest' }]);
    const p = banc.getState().pendingRest!;
    expect(p.places.maison).toBe(true);
    banc.getState().fenetreValider('repos');
    expect((banc.getState().gameTime ?? 0)).toBeGreaterThan(t0);
  });

  it('trois qualités : la nuit à l’auberge porte la qualité de l’effet, et le schéma refuse une autre', () => {
    applyEffects(banc.getState, banc.setState, [{ type: 'rest', lodging: 'auberge', qualiteDuRepos: 'grande' }]);
    expect(banc.getState().pendingRest!.quality).toBe('grande');
    expect(restSchema.safeParse({ type: 'rest', qualiteDuRepos: 'grande' }).success).toBe(true);
    expect(restSchema.safeParse({ type: 'rest', qualiteDuRepos: 'luxe' }).success).toBe(false);
  });
});

// Le RENVOI de règle d'une étape de MALADIE descend au SYMPTÔME joué (#1117, escalade user
// 2026-08-06 : « Blessé (Blessure Purulente) » ouvrait l'INTRO du chapitre des maladies, du propos
// d'auteur MJ, au lieu de la fiche du symptôme). Le symptôme voyage dans le `meta` du Test différé,
// de son émission (`engine/disease`) jusqu'à la clé d'enjeu de l'étape (`{dataset, kind, entryId}`).

/**
 * CHEMIN RÉEL du joueur (recette 2026-08-06) : héros MALADE → auberge → « Dormir » → la cascade de
 * nuit s'ouvre → l'étape « Blessé » porte SON symptôme, donc son renvoi de règle pointe la fiche du
 * SYMPTÔME (Codex « Symptômes »), pas l'intro du chapitre des maladies.
 *
 * Ce test passe par `ouvrirLeRepos` + `fenetreValider('repos')` — les DEUX bâtisseurs de la nuit s'exécutent, dans le
 * MÊME ordre qu'en jeu : le second bâtisseur réécrit la clé, ce qu'un test qui n'appellerait que
 * `deferredUpkeepSteps` ne verrait pas. Le test suit le chemin du joueur.
 */
describe('CHEMIN RÉEL — la règle d’une étape de maladie est celle du SYMPTÔME (#1117)', () => {
  function malade(): Combatant {
    const { party: [h], catalogue } = banc.getState();
    seedBattleRng(7);
    const dz = maladieAuxDes('blessure-purulente', battleRngFor(), undefined, catalogue)!;
    h.diseases = [...(h.diseases ?? []), dz];
    // Comme le helper de recette `__wfrp.disease(..., { phase:'active' })` : on AVANCE le vrai cycle.
    if (dz.phase === 'incubation') tickDisease(h, dz.minutesLeft, auxDes(battleRngFor(), catalogue), () => {}, undefined, catalogue);
    banc.setState((s) => ({ party: [...s.party] }));
    return h;
  }

  it('« Dormir » à l’auberge → l’étape du symptôme porte son `entryId` et renvoie à SA fiche', () => {
    malade();
    setGroupPurse({ gold: 5, silver: 0, brass: 0 });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { auberge: true } });
    banc.getState().fenetreValider('repos');
    const { pendingCascade: p, catalogue } = banc.getState();
    expect(p, 'la cascade de nuit s’ouvre').toBeTruthy();
    const step = p!.participants.find((s) => s.kind === 'maladie-test-quotidien');
    expect(step, 'la nuit d’un malade porte le Test de cycle du symptôme').toBeTruthy();
    expect(step!.meta?.symptom, 'le symptôme voyage jusqu’à l’étape').toBe('blesse');
    const stake = step?.stake;
    if (!stake || !('key' in stake)) throw new Error('Clé d’enjeu du symptôme absente');
    expect({
      category: categorieDeLEntreeDeLEnjeu(stake.key, catalogue), id: stake.key.entryId,
    }, 'le renvoi pointe la fiche du symptôme').toEqual({ category: 'symptoms', id: 'blesse' });
    expect(entreeDe('symptoms', stake.key.entryId, catalogue)?.id).toBe('blesse');
    // REPLI prouvé AU BÂTISSEUR, sur le MÊME chemin réel : une étape SANS entrée jouée (Récupération)
    // ne fabrique aucun `entryId` et garde la fiche de son `kind`.
    const recovery = p!.participants.find((s) => s.kind === 'recuperation');
    expect(recovery, 'la nuit porte aussi le Test de Récupération').toBeTruthy();
    const enjeu = recovery?.stake;
    if (!enjeu || !('key' in enjeu)) throw new Error('Clé d’enjeu de la Récupération absente');
    expect(enjeu.key).not.toHaveProperty('entryId');
    expect(texteDeLEnjeu(enjeu.key, catalogue)?.foyer).toEqual({ type: 'regle', id: 'guerison-des-blessures' });
  });
});

describe('Contagion de proximité (LDB 20 l.200 ; MDG 75 l.7)', () => {
  const verole = () => contractDisease('verole-urticante', { incubation: 'instant', duration: enJours(5) }, banc.getState().catalogue)!;

  const aube = () => {
    const { gameTime, catalogue } = banc.getState();
    return (dayIndex(gameTime) + 1) * MINUTES_PER_DAY + dawnMinute(catalogue);
  };

  function draineContagion(de = 1): string[] {
    const etapes = draineEtapes(banc.getState, 80, (etape) => (etape.kind === 'contagion' ? de : undefined));
    expect(banc.getState().pendingCascade).toBeNull();
    return etapes.filter((etape) => etape.kind === 'contagion').flatMap((etape) => etape.participants!.map((r) => r.id));
  }

  function ouvrirLeCouchage(places: { auberge?: boolean; bord?: boolean; camp?: boolean }, minutes: number): void {
    banc.setState({ gameTime: aube() - minutes });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places });
    for (const h of banc.getState().party) banc.getState().fenetreChoisir('repos', 'pitance', 'rien', h.id);
  }

  it.each([[1, 1], [60, 1], [61, 2]])('%i min de campement donnent %i Tests au héros exposé', (minutes, tests) => {
    banc.setState({ party: [hero({ id: 'm1', diseases: [verole()] }), hero({ id: 's1' })] });
    ouvrirLeCouchage({ camp: true }, minutes);
    const depart = banc.getState().gameTime;
    banc.getState().fenetreValider('repos');
    expect(draineContagion()).toEqual(Array(tests).fill('s1'));
    expect(banc.getState().gameTime - depart).toBe(minutes);
    expect(banc.getState().party.find((h) => h.id === 's1')!.diseases ?? []).toEqual([]);
  });

  it('deux porteurs de la même maladie exposent pendant les mêmes 61 min', () => {
    banc.setState({
      party: [hero({ id: 'm1', diseases: [verole()] }), hero({ id: 'm2', diseases: [verole()] }), hero({ id: 's1' })],
    });
    ouvrirLeCouchage({ camp: true }, 61);
    banc.getState().fenetreValider('repos');
    expect(draineContagion()).toEqual(['s1', 's1']);
  });

  it('un échec de Contraction met fin aux Tests de ce porteur pendant la nuit', () => {
    banc.setState({ party: [hero({ id: 'm1', diseases: [verole()] }), hero({ id: 's1' })] });
    ouvrirLeCouchage({ camp: true }, 181);
    banc.getState().fenetreValider('repos');
    expect(draineContagion(100)).toEqual(['s1']);
    expect(banc.getState().party.find((h) => h.id === 's1')!.diseases?.map((d) => d.id)).toEqual(['verole-urticante']);
  });

  it('les occupants de deux chambres privatives passent la nuit séparés (LDB 66 l.12-13, l.28)', () => {
    banc.setState({ party: [hero({ id: 'm1', diseases: [verole()] }), hero({ id: 's1' })] });
    setGroupPurse({ gold: 2, silver: 0, brass: 0 });
    ouvrirLeCouchage({ auberge: true }, 61);
    banc.getState().fenetreChoisir('repos', 'couchage', 'chambre-2', 's1');
    expect(banc.getState().pendingRest!.perHero.m1.lodging).toBe('chambre-1');
    expect(banc.getState().pendingRest!.perHero.s1.lodging).toBe('chambre-2');
    banc.getState().fenetreValider('repos');
    expect(banc.getState().pendingRest).toBeNull();
    expect(draineContagion()).toEqual([]);
    expect(banc.getState().party.find((h) => h.id === 's1')!.diseases ?? []).toEqual([]);
  });

  it('90 min de marche, 330 min de halte et 30 min de reprise exposent huit heures entamées', () => {
    const get = banc.getState;
    banc.recomposer(catalogueDeTest({ ...bibliothequeDe(get().catalogue), regles: { 'voyage-heure-de-depart': false } }));
    const carte: WorldMap = {
      id: 'contagion', label: 'Contagion', places: [
        { id: lieuDeTest('a'), label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'a' } },
        { id: lieuDeTest('b'), label: 'B', pos: { x: 100, y: 0 }, scene: { id: 'b' } },
      ],
      routes: [{ id: 'r', a: { id: lieuDeTest('a') }, b: { id: lieuDeTest('b') }, km: 8, modes: ['pied'], speed: { pied: 4 }, perilDie: 0 }],
    };
    banc.setState({ party: [hero({ id: 'm1', diseases: [verole()], items: [ration('r-m1')] }), hero({ id: 's1', items: [ration('r-s1')] })] });
    get().chargerLeProjet({ scenes: [emptyScene('a', 10, 10), emptyScene('b', 10, 10)], entryId: 'a', worldMap: carte, projet: null });
    const depart = aube() - 420;
    banc.setState({ gameTime: depart });
    get().partirEnVoyage('r', 'pied', { hoursPerDay: 1.5, cadence: 'jourParJour' });
    const jour = draineContagion();
    expect(get().pendingRest?.travelHalt).toBe(true);
    expect(get().gameTime - depart).toBe(90);
    get().fenetreValider('repos');
    const halteEtReprise = draineContagion();
    expect(get().travelPlan).toBeNull();
    expect(positionDuGroupe(get())?.lieu).toBe('b');
    expect(get().gameTime - depart).toBe(450);
    expect({ jour, halteEtReprise }).toEqual({ jour: ['s1', 's1'], halteEtReprise: Array(6).fill('s1') });
    expect(get().party.find((h) => h.id === 's1')!.diseases ?? []).toEqual([]);
  });

  function dormirABord(party: Combatant[], places: { bord?: boolean; camp?: boolean }, equipage?: { diseases: ReturnType<typeof verole>[] }): void {
    banc.setState({
      party, scene: emptyScene('scene-test', 6, 6),
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }], porteurDeLEquipage: equipage },
    } as never);
    ouvrirLeCouchage(places, 61);
    banc.getState().fenetreValider('repos');
  }

  it('un PJ contagieux à bord expose le PJ sain et l’équipage, qui contractent sur échec', () => {
    dormirABord([hero({ id: 'm1', diseases: [verole()] }), hero({ id: 's1', label: 'Sain' })], { bord: true });
    expect(draineContagion(100)).toEqual(['s1', WORLD_STEP_OWNER]);
    expect(banc.getState().vessel!.porteurDeLEquipage?.diseases?.map((d) => d.id)).toEqual(['verole-urticante']);
    expect(banc.getState().party.find((h) => h.id === 's1')!.diseases?.map((d) => d.id)).toEqual(['verole-urticante']);
  });

  it('hors du bord, seul le groupe de campement est exposé', () => {
    dormirABord([hero({ id: 'm1', diseases: [verole()] }), hero({ id: 's1', label: 'Sain' })], { camp: true });
    expect(draineContagion()).toEqual(['s1', 's1']);
  });

  it('l’équipage contagieux expose chacun des PJ sains pour les deux heures entamées à bord', () => {
    dormirABord([hero({ id: 's1' }), hero({ id: 's2', label: 'Bruno' })], { bord: true }, { diseases: [verole()] });
    expect(draineContagion()).toEqual(['s1', 's2', 's1', 's2']);
    expect(banc.getState().party.flatMap((h) => h.diseases ?? [])).toEqual([]);
  });
});
