/**
 * Colère des dieux, rangées 41-45 et 76-80 (LDB 40 l.64, l.71) :
 *  - 41-45 « Votre cause est indigne » : « vos cibles gagnent l'État À Terre. Elles ne pourront plus être l'objet
 *    d'aucune Bénédiction ou Miracle de votre divinité, qui échouent automatiquement pendant les 1d10 + (Points de
 *    Péché) prochains jours. »
 *  - 76-80 « Vous avez péché contre moi » : « vous oblige à effectuer des Tests de Prière pour votre Action pendant
 *    les 1d10 + (Points de Péché) prochains Rounds ».
 *
 * Contrat : 41-45 frappe les CIBLES de la Prière (À Terre + bannissement keyé par la divinité du prêtre, échéance
 * d'horloge en jours) ; une Prière du même dieu échoue sur elles, celle d'un autre dieu passe ; à l'échéance, tout
 * redevient normal. 76-80 : toute Action autre qu'une Prière est refusée avec sa raison (offre, incantation de
 * Sort, IA), le Mouvement reste libre, et la contrainte tombe après N Rounds.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { ouvrirAuMonument, prierSousLaColere } from './colere.testkit';
import { auContact, reluDans } from './combatDeTest.testkit';
import { actionGate } from './actionRegistry';
import { castSpell } from './combat/incantation';
import { chooseEnemyAction } from './monde/ai';
import type { CastableSpell } from './monde/ai/contrat';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { findSpellById } from '../data';
import { testScene } from '../scenes/scene.testkit';
import { miscastRowSource } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { prayerForActionBy } from '../engine/canauxDeMagie';
import { hasCondition, tickDurations } from '../engine/conditions';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { MINUTES_PER_DAY } from '../engine/clock';
import { desEnSuite } from '../engine/dice.testkit';
import type { Combatant } from '../engine/types';
import type { CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

const MAINTENANT = 8 * 60;
const GUERISON = 'benediction-de-guerison';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ battle: null, pendingCascade: null, party: [], journal: [], gameTime: MAINTENANT });
  banc.getState().ensemencerLeTirage(11);
});
afterEach(() => resetDesFixes());

/** Un prêtre de Sigmar (`beni` spécialisé) et un allié blessé. */
function pretreEtAllie(peche: number) {
  const [pretre, allie] = groupeDeScenario(idsDeTest, 'pretre', 'soldat');
  pretre.sinPoints = peche;
  poserLesBlessures(allie, { ...allie.wounds, current: allie.wounds.max - 5 });
  return { pretre, allie };
}

/** Pose une Bénédiction de Guérison au résultat FIGÉ (`roll`), puis « Appliquer » ; la cascade se draine, tout dé
 *  de table non tombé posé à `deDeTable` (dé NATUREL de la Colère). */
function benir(casterId: string, targetId: string, roll: number, deDeTable = 50) {
  const result: CastResult = { cast: true, roll, target: 60, sl: drFixe(1), isCritical: false, isFumble: false };
  banc.setState({ ...incantationPosee({ casterId, targetId, spellId: GUERISON, missile: false, result }) });
  banc.getState().jetValider('cascade');
  draineEtapes(banc.getState, 50, poseSurDeNonTombe(deDeTable));
}

const heros = (id: string) => banc.getState().party.find((h) => h.id === id)!;
const bannissement = (c: Combatant) => (c.activeEffects ?? []).find((e) => e.deityBan);

describe('Colère des dieux — 41-45 « Votre cause est indigne » (LDB 40 l.64)', () => {
  it('les cibles tombent À Terre ; les Bénédictions du même dieu échouent sur elles, celles d\'un autre passent, jusqu\'à l\'échéance', () => {
    setDesFixes(true);
    const { pretre, allie } = pretreEtAllie(3);
    banc.setState({ party: [pretre, allie] });

    // Dé des unités 1 ≤ 3 Péchés → Colère ; dé naturel 11 + 3 × 10 = 41.
    benir(pretre.id, allie.id, 41, 11);
    const cible = heros(allie.id);
    expect(hasCondition(cible, 'a-terre')).toBe(true);
    expect(hasCondition(heros(pretre.id), 'a-terre')).toBe(false);
    const ban = bannissement(cible)!;
    expect(ban.deityBan).toBe('sigmar');
    expect(ban.duration.scale).toBe('clock');
    const echeance = ban.duration.scale === 'clock' ? ban.duration.until : NaN;
    // 1d10 + 3 Points de Péché (lus avant l'expiation) jours.
    expect(echeance - MAINTENANT).toBeGreaterThanOrEqual(4 * MINUTES_PER_DAY);
    expect(echeance - MAINTENANT).toBeLessThanOrEqual(13 * MINUTES_PER_DAY);
    expect(heros(pretre.id).sinPoints).toBe(2);

    // Même dieu : échec automatique sur la cible bannie (dé des unités 5 > 2 Péchés : aucune Colère).
    const avant = cible.wounds.current;
    banc.setState({ journal: [] });
    benir(pretre.id, allie.id, 45);
    expect(heros(allie.id).wounds.current).toBe(avant);
    expect(banc.getState().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDe(heros(allie.id)), raison: { motif: 'priereInterdite', sort: GUERISON } });

    // Autre divinité : la Bénédiction passe.
    const ulric = structuredClone(heros(pretre.id));
    ulric.talents = ulric.talents.map((t) => (t.talentId === 'beni' ? { ...t, spec: 'ulric' } : t));
    banc.setState({ party: [ulric, heros(allie.id)] });
    benir(pretre.id, allie.id, 45);
    expect(heros(allie.id).wounds.current).toBe(avant + 1);

    // Retour à l'échéance : une minute avant, le dieu refuse encore ; à l'échéance, il exauce.
    const sigmar = structuredClone(heros(pretre.id));
    sigmar.talents = sigmar.talents.map((t) => (t.talentId === 'beni' ? { ...t, spec: 'sigmar' } : t));
    banc.setState({ party: [sigmar, heros(allie.id)] });
    banc.getState().avancerLeTemps(echeance - MAINTENANT - 1);
    benir(pretre.id, allie.id, 45);
    expect(heros(allie.id).wounds.current).toBe(avant + 1);
    banc.getState().avancerLeTemps(1);
    expect(bannissement(heros(allie.id))).toBeUndefined();
    benir(pretre.id, allie.id, 45);
    expect(heros(allie.id).wounds.current).toBe(avant + 2);
  });
});

describe('Colère des dieux — 41-45 sous la divinité de la Prière (#4574, #6733)', () => {
  /** La Bénédiction de Guérison priée par `caster` sur `allie`, Colère 41 tirée (dé des unités 1 ≤ 3 Péchés ; 11 + 3 × 10). */
  const colere41 = (caster: Combatant, allie: Combatant, avantLaTable?: () => void) =>
    prierSousLaColere(banc, caster, allie, GUERISON, { peche: 3, deDeTable: 11, ...(avantLaTable ? { avantLaTable } : {}) });
  /** Le bannissement de `allie` après la Colère 41 de `caster`, prié au Monument de Shallya : son dieu et son échéance en
   *  jours, dans 1d10 + 3 Points de Péché. */
  function banniAuMonument(caster: Combatant) {
    const allie = groupeDeScenario(idsDeTest, 'soldat')[0];
    poserLesBlessures(allie, { ...allie.wounds, current: allie.wounds.max - 5 });
    ouvrirAuMonument(banc, caster, GUERISON, 'shallya');
    colere41(caster, allie);
    const ban = bannissement(heros(allie.id));
    const jours = ban?.duration.scale === 'clock' ? (ban.duration.until - MAINTENANT) / MINUTES_PER_DAY : NaN;
    return { aTerre: hasCondition(heros(allie.id), 'a-terre'), dieu: ban?.deityBan, jours };
  }

  /** MUTATION : `deityBan` ignore `ctx.divinite` (`applyOps`, `engine/ops/esprit.ts`) ; `avecLaBenediction` ne pose pas `dieu`
   *  (`engine/croissances.ts`). */
  it('S3d : la Bénédiction du Monument priée sans culte, Colère 41 : la cible tombe À Terre, bannie par la divinité du Monument (Lustria 86 l.82)', () => {
    const [soldat] = groupeDeScenario(idsDeTest, 'soldat');
    const { aTerre, dieu, jours } = banniAuMonument(soldat);
    expect([aTerre, dieu]).toEqual([true, 'shallya']);
    expect(jours).toBeGreaterThanOrEqual(1 + 3);
    expect(jours).toBeLessThanOrEqual(10 + 3);
  });

  it('un prêtre d’un autre culte priant au Monument : la divinité est celle du Monument', () => {
    const { pretre } = pretreEtAllie(3);
    expect(banniAuMonument(pretre).dieu).toBe('shallya');
  });

  /** MUTATION : inverser `absent` de la conséquence perdue (`finishMiscast`, `noyau/combat/contrecoupDuSort.ts`). */
  it('la cible sortie avant la table : la conséquence de la rangée est perdue, faute de cible', () => {
    const { pretre, allie } = pretreEtAllie(3);
    const journal = colere41(pretre, allie, () => banc.setState({ party: [heros(pretre.id)] }));
    const fiasco = journal.find((e) => e.sorte === 'fiasco');
    expect(fiasco?.sorte === 'fiasco' && fiasco.tirage.rangee.id).toBe('colere-votre-cause-est-indigne');
    const rangee = fiasco?.sorte === 'fiasco' ? fiasco.tirage.rangee.id : '';
    expect(journal.filter((e) => e.sorte === 'consequencePerdue')).toEqual([
      { sorte: 'consequencePerdue', source: { entite: miscastRowSource(rangee) }, absent: 'cible', deFixe: true },
    ]);
  });
});

describe('Colère des dieux — 76-80 « Vous avez péché contre moi » (LDB 40 l.71)', () => {
  /** Le prêtre en combat, au contact d'un ennemi, son tour ; la rangée 76-80 subie (1d10 = `de`). */
  function penitent(de: number) {
    const [pretre] = groupeDeScenario(idsDeTest, 'pretre');
    pretre.sinPoints = 2;
    banc.setState({ party: [pretre] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const { H, E, patch } = auContact(banc.getState());
    banc.setState(patch);
    const m = tirerAuDe('colere', 56, undefined, { peche: 2 }); // 56 + 2 × 10 = 76
    expect(m.tirage.rangee.id).toBe('colere-vous-avez-peche-contre-moi');
    opsAuxDes(H, m.ops, { auteurId: null, idNeuf: idsDeTest, now: MAINTENANT, source: miscastRowSource(m.tirage.rangee.id) }, desEnSuite([de]));
    return { H, E };
  }
  const gate = (H: Combatant, id: string, spellId?: string) =>
    actionGate(id, { scene: banc.getState().scene, active: H, battle: banc.getState().battle!, gameTime: MAINTENANT, ...(spellId ? { args: { spellId } } : {}) });

  it('toute Action autre qu\'une Prière est refusée avec sa raison ; la Prière passe ; le Mouvement reste libre', () => {
    const { H, E } = penitent(5); // 1d10 = 5 → 5 + 2 Rounds
    const effet = (H.activeEffects ?? []).find((e) => e.prayerForAction)!;
    expect(effet.duration).toMatchObject({ scale: 'rounds', left: 7 });

    for (const id of ['attaque', 'defensive', 'soins', 'dissipation']) {
      expect(gate(H, id), id).toMatchObject({ ok: false, reason: { motif: 'priereImposee', qui: nomDe(H) } });
    }
    expect(gate(H, 'incantation', 'arme-aethyrique').ok).toBe(false);
    expect(gate(H, 'incantation', GUERISON).ok).toBe(true);
    expect(gate(H, 'mouvement').ok).toBe(true);
    expect(gate(H, 'usage-objet').ok, 'Action gratuite, LDB 13 l.106').toBe(true);

    castSpell(banc.getState, banc.setState, reluDans(banc.getState, H), reluDans(banc.getState, E), 'arme-aethyrique', null);
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'priereImposee', qui: 'Prêtre', source: 'Effet' });
    castSpell(banc.getState, banc.setState, reluDans(banc.getState, H), reluDans(banc.getState, H), GUERISON, null);
    expect(incantationEnCours(banc.getState())?.spellId).toBe(GUERISON);
  });

  it('la contrainte tombe après N Rounds', () => {
    const { H } = penitent(1); // 1d10 = 1 → 1 + 2 = 3 Rounds
    for (let r = 0; r < 2; r++) tickDurations(H);
    expect(prayerForActionBy(H)).not.toBeNull();
    expect(gate(H, 'defensive').ok).toBe(false);
    tickDurations(H);
    expect(prayerForActionBy(H)).toBeNull();
    expect(gate(H, 'defensive').ok).toBe(true);
  });

  it('l\'IA sous pénitence ne choisit qu\'une Prière (ou son Mouvement), jamais une attaque', () => {
    const { H, E } = penitent(5);
    const pretreIA = { ...structuredClone(H), camp: 'ennemis' as const, pos: { x: 1, y: 1 } };
    const proie = { ...structuredClone(E), camp: 'groupe' as const, pos: { x: 2, y: 1 } };
    const sortDe = (id: string): CastableSpell => {
      const data = findSpellById(id)!;
      return { id, data, range: null, shape: 'single', landProb: () => 1, focusState: 'none' };
    };
    const base = { enemy: pretreIA, heroes: [proie], scene: emptyScene('scene-test', 8, 8), env: { blocked: new Set<string>() }, movement: 4 };
    const libre = chooseEnemyAction({ ...base, enemy: { ...pretreIA, activeEffects: [] }, manoeuvresSurSoiOffertes: [], spells: [] });
    expect(libre.kind).toBe('melee');
    const contraint = chooseEnemyAction({ ...base, manoeuvresSurSoiOffertes: [], spells: [sortDe('arme-aethyrique')] });
    expect(['melee', 'tir', 'incantation', 'incantationDeZone', 'focalisation']).not.toContain(contraint.kind);
  });
});

describe('les rangées portent leurs ops (LDB 40 l.64, l.71)', () => {
  it('41-45 n\'agit que sur les cibles, 76-80 que sur le prêtre', () => {
    const indigne = tirerAuDe('colere', 41);
    expect(indigne.ops).toEqual([]);
    expect(indigne.targetOps.map((o) => o.op)).toEqual(['condition', 'deityBan']);
    const peche = tirerAuDe('colere', 76);
    expect(peche.ops.map((o) => o.op)).toEqual(['prayerForAction']);
    expect(peche.targetOps).toEqual([]);
  });
});
