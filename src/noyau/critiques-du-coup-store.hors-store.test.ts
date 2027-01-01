import { idsDeTest } from '../engine/idsDeTest.testkit';
import { degatsSubis } from '../engine/repair';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { instantaneAvantLeCoup } from './combat/critique';
import { resolveAttack, tirAuHasard } from './combat/resolution';
import type { CritChoice } from '../engine/magic';
import {
  avanceEtapeCascade,
  draineCascade,
  naitreDOffice,
  type ChoisitCle,
  draineEtapes,
} from './cascade.testkit';
import { createHero } from '../engine/character';
import { rederivePassiveAttack, coupAuJet, coupAApplique, causeDuCoupCritique, localisationRelanceeDe, type AttackResult } from '../engine/combat';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { entreeDIncantation, evaluateMissile, type CastResult, type MissileResult } from '../engine/magic';
import { bus, EVT } from './bus';
import { type SpellData, findSpellById } from '../data';
import { hasCondition } from '../engine/conditions';
import { critTableRows, critTableKeyFor } from '../engine/critical';
import { blessuresDeLaLigne } from '../engine/critical.testkit';
import { findTableEntry } from '../engine/tables';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { armureUtilisable } from '../engine/pieceDArmure';
import { testScene } from '../scenes/test-fixture';
import { spawnEnemy } from './monde/spawn';
import { t as tr } from '../i18n';
import { locationLabel, type Combatant, type ItemInstance, type Weapon } from '../engine/types';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe } from '../engine/faits';
import { drFixe } from '../engine/tests.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Le compte des Blessures critiques d'un coup, joué par le noyau : LDB 18 l.17, l.44, l.53 ; AA 45 l.15. */

const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

interface Coup { seed?: number; roll?: number; double?: boolean; current?: number; important?: boolean; chanceux?: boolean; pa?: number; endurance?: number; pieces?: ItemInstance[]; de?: number; tenu?: boolean; choisir?: ChoisitCle; martyr?: boolean; demoniaque?: number; arme?: Weapon; retenu?: boolean; vehicule?: string; grapple?: boolean; coque?: number; frappeBlessante?: boolean }

/** Un coup (de double, sauf `double: false`) sur la cible, par la couture du jeu (`rederivePassiveAttack` → `applyAttackResult`),
 *  la cascade drainée au dé `de`, sauf la nouvelle Localisation, que tire la graine `seed`, semée une fois l'Initiative départagée, et au choix `choisir`. `tenu` = un siège MJ tient la cible. `pieces` = l'armure portée par la cible, à la place de sa PA plate.
 *  `martyr` = l'autre ennemi la garde (LDB 43 l.107) ; `demoniaque` = l'Indice de sa sauvegarde (LDB 85 l.98).
 *  `arme` = l'arme du coup ; `retenu` = Retenir ses coups (LDB 18 l.30 ; AA 45 l.37) ; `vehicule` = la cible est ce véhicule, tel que le jeu le fait naître ; `grapple` = une Empoignade (LDB 14 l.157).
 *  `coque` = les Blessures restantes du véhicule ; `frappeBlessante` = l'attaquant a Frappe blessante (LDB 10).
 *  Rend `res`, la touche appliquée qu'émet l'animation du coup, et `lieu`, sa nouvelle Localisation. */
function coup({ seed = 1199730150, roll = 44, double = true, current = 2, important = true, chanceux = false, pa = 0, endurance, pieces = [], de = 1, tenu = false, choisir, martyr = false, demoniaque, arme = epee, retenu = false, vehicule, grapple = false, coque, frappeBlessante = false }: Coup = {}) {
  banc.getState().ensemencerLeTirage(7);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
  banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: tenu ? 'hote' : 'local', mySeat: 0, gmSeat: tenu ? 1 : undefined } });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  naitreDOffice(banc.getState);
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().ensemencerLeTirage(seed);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  if (frappeBlessante) H.talents = [...(H.talents ?? []), { talentId: 'frappe-blessante', times: 1 }];
  const ennemis = b.combatants.filter((c) => c.camp === 'ennemis');
  if (vehicule) b.combatants[b.combatants.indexOf(ennemis[0])] = ennemis[0] = spawnEnemy({ vehicule }, ennemis[0].id, ennemis[0].pos!, sourceDeLaGraine);
  const [cible, pretre] = ennemis;
  if (coque != null) cible.wounds = { ...cible.wounds, current: coque };
  pretre.items = (pretre.items ?? []).filter((i) => i.kind !== 'armor');
  pretre.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
  pretre.wounds = blessuresDeBase(20, 20, pretre);
  if (martyr) cible.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: pretre.id, ajoutAuBE: { bonusOf: 'endurance' } } }] as never;
  if (demoniaque != null) cible.traits = [...(cible.traits ?? []), { id: 'demoniaque', value: demoniaque }] as never;
  if (!vehicule) {
    cible.items = [...(cible.items ?? []).filter((i) => i.kind !== 'armor'), ...structuredClone(pieces)];
    cible.armour = { tete: pa, corps: pa, brasG: pa, brasD: pa, jambeG: pa, jambeD: pa };
    if (pieces.length) recomputeLoadout(cible);
    if (endurance != null) cible.characteristics = { ...cible.characteristics, endurance };
    cible.wounds = blessuresDeBase(20, current, cible);
    cible.important = important;
    if (chanceux) cible.talents = [...(cible.talents ?? []), { talentId: 'chanceux', times: 1 }];
  }
  const res = rederivePassiveAttack(H, cible, arme, { roll, target: 90, success: true, sl: 0, isDouble: double } as never, 'melee', {}, 'corps', retenu);
  const auJet = { critical: res.critical, woundsLost: res.woundsLost ?? 0, cause: causeDuCoupCritique(res), critLocation: res.critLocation, ligne: texteRedige(coupAuJet(cible, coupAApplique(res, grapple, cible), arme, H).entree) };
  let appliquee = res;
  const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if ((p.kind === 'melee' || p.kind === 'distance') && p.from === H.id && p.to === cible.id) appliquee = p.result; });
  applyAttackResult(banc.getState, banc.setState, H, cible, arme, res, { suite: { passe: PASSE, ...(grapple ? { grapple } : {}) } });
  const kinds: string[] = [];
  const origines: (string | undefined)[] = [];
  const offres = new Map<string, boolean>();
  for (let i = 0; i < 200 && banc.getState().pendingCascade; i++) {
    const p = banc.getState().pendingCascade!;
    const etape = p.participants[p.cursor];
    if (etape?.kind === 'critique') origines.push(etape.reveal?.origine);
    if (etape?.kind === 'deviation') offres.set(etape.id, !!etape.options?.some((o) => o.key === 'devier'));
    const k = avanceEtapeCascade(banc.getState, (e) => (e.kind === 'localisationDuCoup' ? undefined : de), choisir);
    if (k !== undefined) kinds.push(k);
  }
  lache();
  const apres = banc.getState().battle!.combatants;
  return { res: appliquee, lieu: localisationRelanceeDe(appliquee), H, auJet, kinds, origines, offres: [...offres.values()], cible: apres.find((c) => c.id === cible.id)!, pretre: apres.find((c) => c.id === pretre.id)! };
}

/** Un Coup Critique (double 44) qui DÉPASSE les 2 Blessures restantes de la cible. */
function coupQuiDepasse(important: boolean, opts: Omit<Coup, 'important'> = {}) {
  const r = coup({ ...opts, important });
  expect(r.auJet.critical, 'le double fait le Coup Critique').toBe(true);
  expect(r.auJet.woundsLost, 'le coup dépasse les Blessures restantes').toBeGreaterThan(2);
  return r;
}

const LOCS = LOCALISATIONS_DE_COUP;
const piece = (qualites: string[], pa: number, locs: readonly string[] = LOCS): ItemInstance =>
  ({ uid: 'p1', label: 'Pièce', kind: 'armor', equipped: true, pa, locs: [...locs], qualities: qualites.map((id) => ({ id })) }) as unknown as ItemInstance;

const totalPA = (c: Combatant) => Object.values(c.armour ?? {}).reduce((t, n) => t + n, 0);
const portee = (c: Combatant, uid: string) => c.items!.find((i) => i.uid === uid)!;
const casse = (c: Combatant, uid: string) => !armureUtilisable(portee(c, uid));
const journal = () => banc.getState().battle!.log.map((l) => texteRedige(l.entree));
/** Les faits de Blessures du journal de combat à la source du talent Frappe blessante. */
const faitsDeLaFrappe = () => banc.getState().battle!.log.map((l) => l.entree)
  .filter((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.source && 'entite' in e.source && e.source.entite?.kind === 'talent' && e.source.entite.id === 'frappe-blessante');
/** Les faits d'objet du journal de combat, chacun par sa Localisation et son issue, triés : la seule voix d'une
 *  conséquence d'objet (#4574). */
const objetsAuJournal = () => faitsDe(banc.getState().battle!.log.map((l) => l.entree))
  .flatMap((f) => (f.genre === 'objet' ? [`${'armure' in f.objet ? f.objet.armure : f.objet.id} ${f.issue}`] : [])).sort();

describe('le store joue le compte des Blessures critiques du coup', () => {
  it("'ldb' : Coup Critique ET dépassement — deux Blessures critiques, à la même Localisation (LDB 18 l.17, l.53)", () => {
    const { res, lieu, cible } = coupQuiDepasse(true);
    expect(cible.criticalWounds).toBe(2);
    expect(lieu).toBeDefined();
    expect(res.location).toBe(lieu);
  });

  for (const [endurance, be, seconde] of [[35, 3, 30], [10, 1, 50]] as const) {
    it(`'ldb' : BE ${be} — deux lignes de table, la seconde au d100 ${seconde} (LDB 18 l.17 ; #1595 c.6222318751)`, () => {
      const { res, lieu, cible } = coupQuiDepasse(true, { endurance, de: 50, tenu: true });
      const depassement = (res.woundsLost ?? 0) - 2;
      expect(depassement > 0 && depassement < be, `dépassement ${depassement}, BE ${be}`).toBe(seconde === 30);
      const rangee = (r: number) => findTableEntry(critTableRows('ldb', critTableKeyFor(lieu!)), r).id;
      expect(cible.critEntriesSuffered).toEqual([rangee(50), rangee(seconde)]);
    });
  }

  // LDB 18 l.53, l.17 ; LDB 13 l.161 ; #1595 c.6240485441 Q3.
  it("'ldb' : le dépassement se mesure sur les PB d'avant la perte de la ligne du Coup Critique", () => {
    const sonde = coup({ current: 20 });
    const ligne = critTableRows('ldb', critTableKeyFor(sonde.lieu!))
      .filter((e) => !e.lethal)
      .reduce((a, e) => (blessuresDeLaLigne(e.ops ?? []) > blessuresDeLaLigne(a.ops ?? []) ? e : a));
    expect(blessuresDeLaLigne(ligne.ops ?? []), 'la ligne retire des PB').toBeGreaterThan(0);
    const blessures = sonde.auJet.woundsLost;
    const { cible } = coup({ current: blessures, de: ligne.max, tenu: true });
    expect(cible.critEntriesSuffered).toEqual([ligne.id]);
    expect(cible.criticalWounds).toBe(1);
    expect(cible.wounds.current).toBe(0);
  });

  it("'ldb' : la Déviation du premier Critique laisse le second (LDB 63 l.30 ; LDB 18 l.17)", () => {
    const { cible } = coupQuiDepasse(true, { pa: 1, endurance: 10 });
    expect(totalPA(cible), 'un PA sacrifié').toBe(5);
    expect(cible.criticalWounds).toBe(1);
  });

  it("'aa' : une seule Blessure critique par coup, pour le Chanceux hors Mort subite (AA 45 l.15, l.45)", () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    expect(coupQuiDepasse(true, { chanceux: true }).cible.criticalWounds).toBe(1);
  });

  it("'ldb' : le figurant tombe par la Mort subite, sans Blessure critique (LDB 18 l.44, l.46)", () => {
    const { cible } = coupQuiDepasse(false);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(cible.wounds.current).toBe(0);
    expect(hasCondition(cible, 'inconscient')).toBe(true);
  });

  it("Mort subite : le double en mêlée sur un figurant blindé TENU n'ouvre aucune étape, la PA reste (LDB 18 l.44)", () => {
    const { cible, kinds } = coupQuiDepasse(false, { pa: 1, endurance: 10, tenu: true });
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(totalPA(cible)).toBe(6);
    expect(kinds).toEqual([]);
  });

  it("Mort subite : l'automate ne dévie rien sur le figurant que personne ne tient (LDB 18 l.44 ; LDB 63 l.30)", () => {
    const { cible, kinds } = coupQuiDepasse(false, { pa: 1, endurance: 10 });
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(totalPA(cible)).toBe(6);
    expect(kinds).toEqual([]);
    expect(objetsAuJournal(), 'aucune armure entamée').toEqual([]);
  });

  it("Mort subite : le Critique d'un Test opposé ne frappe pas le figurant (LDB 14 l.3 ; LDB 18 l.44)", () => {
    const { H, cible } = coupQuiDepasse(false, { pa: 1, endurance: 10 });
    const log: EntreeDuJournal[] = [];
    applyCoupCritiqueSec(banc.getState, banc.setState, cible, 44, 'double', { attackerId: H.id, weapon: epee.label, weaponObj: epee }, log, H, instantaneAvantLeCoup(cible));
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(totalPA(cible)).toBe(6);
    expect(banc.getState().pendingCascade ?? null).toBeNull();
  });

  /** Le plus grand nombre de fenêtres de sévérité ouvertes à la fois par le coup. */
  function fenetresDuCoup(de: number) {
    let fenetres = 0;
    const stop = banc.subscribe((s) => { fenetres = Math.max(fenetres, s.pendingCascade?.participants.filter((p) => p.kind === 'deviation').length ?? 0); });
    const { cible } = coupQuiDepasse(true, { de, tenu: true });
    stop();
    return { fenetres, cible };
  }

  it("'ldb' : un premier Critique létal arrête le compte (LDB 18 l.53)", () => {
    const { fenetres, cible } = fenetresDuCoup(100);
    expect(fenetres, 'aucune fenêtre de sévérité après la Blessure létale').toBe(1);
    expect(cible.critEntriesSuffered).toHaveLength(1);
    expect(cible.criticalWounds).toBe(1);
    expect(cible.dead).toBe(true);
    expect(fenetresDuCoup(1).fenetres, 'le premier Critique non létal laisse la seconde fenêtre').toBe(2);
  });

  it("'ldb' : Dévier le Coup Critique fait naître le dépassement (LDB 63 l.30 ; LDB 18 l.17)", () => {
    const blessures = coup({ pa: 1, current: 20 }).auJet.woundsLost;
    const subi = coup({ pa: 1, current: blessures, tenu: true, choisir: () => 'subir' });
    expect(subi.cible.criticalWounds, 'subi, le coup tombe pile à 0 : aucun dépassement').toBe(1);
    let n = 0;
    const parId = new Map<string, { origine: string; overkill: number; mod?: number }>();
    const stop = banc.subscribe((s) => {
      for (const p of s.pendingCascade?.participants ?? []) if (p.critSeverity) parId.set(p.id, { origine: p.critSeverity.origine, overkill: p.critSeverity.overkill, mod: p.table?.mod });
    });
    const devie = coup({ pa: 1, current: blessures, tenu: true, choisir: (s) => (n++ === 0 ? 'devier' : s.defaultChoice ?? s.options![0].key) });
    stop();
    const fenetres = [...parId.values()];
    expect(fenetres.map((f) => f.origine), 'le compte relu à PA−1 : le Coup Critique, puis le dépassement').toEqual(['coup-critique', 'depassement']);
    expect(fenetres[1].overkill, 'le dépassement se mesure après la Déviation').toBe(1);
    expect(fenetres[1].mod, 'LDB 18 l.17').toBe(-20);
    expect(totalPA(devie.cible), 'un PA sacrifié').toBe(5);
    expect(devie.cible.critEntriesSuffered, 'la Blessure critique du dépassement, née de la Déviation').toHaveLength(1);
    expect(devie.cible.wounds.current).toBe(0);
  });

  it("deux Blessures critiques et une sauvegarde : un seul dé de sauvegarde à travers les fenêtres (LDB 85 l.98 ; LDB 18 l.17)", () => {
    const { cible, kinds } = coupQuiDepasse(true, { pa: 1, endurance: 10, demoniaque: 8, tenu: true, choisir: () => 'subir' });
    expect(kinds.filter((k) => k === 'sauvegarde')).toHaveLength(1);
    expect(cible.criticalWounds).toBe(2);
  });

  it("Martyr, sauvegarde et fenêtre de Critique : le prêtre encaisse une seule fois (LDB 43 l.107 ; LDB 85 l.98)", () => {
    const temoin = coup({ current: 20, martyr: true, double: false, roll: 45 });
    const reentre = coup({ current: 20, martyr: true, pa: 1, demoniaque: 8, tenu: true, choisir: () => 'subir' });
    expect(temoin.kinds, 'le témoin ne ré-entre pas').toEqual([]);
    expect(reentre.kinds.filter((k) => k === 'sauvegarde')).toHaveLength(1);
    expect(reentre.kinds).toContain('deviation');
    expect(reentre.cible.criticalWounds).toBe(1);
    expect(temoin.pretre.wounds.current).toBeLessThan(20);
    expect(reentre.pretre.wounds.current).toBe(temoin.pretre.wounds.current);
  });

  it('sauvegarde réussie sur un double : aucune nouvelle Localisation ne se tire (LDB 85 l.98 ; LDB 18 l.53)', () => {
    const { auJet, kinds, cible } = coup({ current: 20, demoniaque: 1 });
    expect(auJet.critLocation).toBe('aTirer');
    expect(kinds).toEqual(['sauvegarde']);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(cible.wounds.current).toBe(20);
  });

  it("Impénétrable se lit à la Localisation RELANCÉE du Critique, pas à celle de la touche (LDB 63 l.76 ; LDB 18 l.53)", () => {
    const { res, auJet, cible } = coup({ seed: 1199730144, roll: 33, current: 20, pieces: [piece(['impenetrable'], 1, ['corps'])] });
    expect(auJet.critical, 'le double impair reste un Coup Critique au jet').toBe(true);
    expect(res.critLocation, 'la relance quitte la pièce Impénétrable').not.toBe('corps');
    expect(cible.criticalWounds).toBe(1);
  });

  it("Partielle et Impénétrable : le double impair ignore les PA de Partielle et la Blessure critique (LDB 63 l.76, l.84)", () => {
    const temoin = coup({ roll: 33, current: 20, pieces: [piece(['impenetrable'], 2)] });
    const partielle = coup({ roll: 33, current: 20, pieces: [piece(['partielle', 'impenetrable'], 2)] });
    expect(partielle.cible.criticalWounds ?? 0).toBe(0);
    expect(partielle.auJet.woundsLost).toBe(temoin.auJet.woundsLost + 2);
  });
});

describe('Bâclée : la casse suit le Coup Critique, dévié, subi ou ignoré (LDB 60 l.50 ; #1595 c.6225326419)', () => {

  it('Bâclée seule, le porteur dévie : la pièce casse, la Déviation est jouée, aucun Critique', () => {
    const { res, cible } = coup({ roll: 44, current: 20, tenu: true, choisir: () => 'devier', pieces: [piece(['bacle'], 1)] });
    expect(casse(cible, 'p1')).toBe(true);
    expect(objetsAuJournal(), 'la Déviation entame la pièce, puis la casse la brise').toEqual([`${res.critLocation} brisee`, `${res.critLocation} usee`]);
    expect(cible.criticalWounds ?? 0).toBe(0);
  });

  it('Bâclée seule, le porteur refuse : la pièce casse, le Critique est subi', () => {
    const { res, cible } = coup({ roll: 44, current: 20, tenu: true, choisir: () => 'subir', pieces: [piece(['bacle'], 1)] });
    expect(casse(cible, 'p1')).toBe(true);
    expect(objetsAuJournal()).toEqual([`${res.critLocation} brisee`]);
    expect(cible.criticalWounds).toBe(1);
  });

  it('une autre pièce dévie : elle perd 1 PA, la Bâclée casse', () => {
    const autre = { ...piece([], 2), uid: 'p2' } as ItemInstance;
    const { cible } = coup({ roll: 44, current: 20, pieces: [piece(['bacle'], 1), autre] });
    expect(degatsSubis(portee(cible, 'p2'))).toBe(1);
    expect(casse(cible, 'p1')).toBe(true);
    expect(cible.criticalWounds ?? 0).toBe(0);
  });

  it('le dépassement seul ne casse rien (LDB 13 l.161)', () => {
    const { auJet, cible } = coup({ roll: 45, double: false, current: 1, pieces: [piece(['bacle'], 1)] });
    expect(auJet.critical, 'aucun double : pas de Coup Critique').toBe(false);
    expect(degatsSubis(portee(cible, 'p1')), 'la Blessure critique du dépassement est déviée').toBe(1);
    expect(casse(cible, 'p1')).toBe(false);
  });

  const subi = { tenu: true, choisir: () => 'subir' } as const;
  /** Les Blessures appliquées du même coup (double 44, graine 7) sur la cible sans armure. */
  const nu = (o: Coup = {}) => coup({ roll: 44, current: 20, ...subi, ...o }).res.woundsLost!;

  it("'ldb' : les PA de la Bâclée cassée ne comptent pas dans les Blessures du coup, le dépassement en naît (LDB 18 l.53, l.55 ; LDB 60 l.50 ; #1595 c.6228496170 Q1)", () => {
    const w = nu();
    const { res, cible } = coup({ roll: 44, current: w - 1, ...subi, pieces: [piece(['bacle'], 2)] });
    expect(res.woundsLost).toBe(w);
    expect(res.critiques, 'Coup Critique et dépassement').toBe(2);
    expect(casse(cible, 'p1')).toBe(true);
  });

  it("'aa' : mêmes Blessures, une seule Blessure critique (AA 45 l.21 ; #1595 c.6228496170 Q1)", () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    const w = nu({ chanceux: true });
    const { res, cible } = coup({ roll: 44, current: w - 1, chanceux: true, ...subi, pieces: [piece(['bacle'], 2)] });
    expect(res.woundsLost).toBe(w);
    expect(res.critiques).toBe(1);
    expect(casse(cible, 'p1')).toBe(true);
  });

  it('une Bâclée hors de la Localisation relancée reste entière (LDB 60 l.50 ; LDB 18 l.53)', () => {
    const temoin = coup({ roll: 44, current: 20, ...subi });
    const lieu = temoin.lieu!;
    const { res, cible } = coup({ roll: 44, current: 20, ...subi, pieces: [piece(['bacle'], 2, LOCS.filter((l) => l !== lieu))] });
    expect(res.critLocation).toBe(lieu);
    expect(res.woundsLost).toBe(temoin.res.woundsLost);
    expect(casse(cible, 'p1')).toBe(false);
  });

  it("Bâclée seule : le second Critique n'offre aucune Déviation, la pièce est cassée (LDB 60 l.50 ; LDB 63 l.30)", () => {
    const { res, offres } = coup({ roll: 44, current: 1, ...subi, pieces: [piece(['bacle'], 1)] });
    expect(res.critiques).toBe(2);
    expect(offres[0], 'le Coup Critique est offert').toBe(true);
    expect(offres.slice(1)).not.toContain(true);
  });

  it('Bâclée et couche Flexible : le second Critique est encore offert (LDB 63 l.30)', () => {
    const { res, offres } = coup({ roll: 44, current: 1, ...subi, pieces: [piece(['bacle'], 1), { ...piece(['flexible'], 1), uid: 'p2' } as ItemInstance] });
    expect(res.critiques).toBe(2);
    expect(offres).toEqual([true, true]);
  });

  it('R1 : la Bâclée dévie son propre Coup Critique, puis casse (LDB 60 l.50 ; LDB 63 l.30 ; #1595 c.6228496170 R1)', () => {
    const { res, cible } = coup({ roll: 44, current: 1, tenu: true, choisir: () => 'devier', pieces: [piece(['bacle'], 1)] });
    expect(objetsAuJournal()).toEqual([`${res.critLocation} brisee`, `${res.critLocation} usee`]);
    expect(cible.criticalWounds, 'le dépassement reste').toBe(1);
    expect(casse(cible, 'p1')).toBe(true);
  });

  it('Bâclée et Impénétrable, double impair : la Blessure critique est ignorée, la pièce casse (LDB 63 l.76)', () => {
    const { auJet, cible } = coup({ roll: 33, current: 20, pieces: [piece(['bacle', 'impenetrable'], 1)] });
    expect(auJet.critical).toBe(true);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(casse(cible, 'p1')).toBe(true);
  });
});

describe("'aa' : le Critique du passage à 0 est un Coup Critique (AA 45 l.5, l.15 ; #1595 c.6226467544)", () => {
  beforeEach(() => { banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' })); });

  const inoffensive = { label: 'Bâton', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [{ id: 'inoffensive' }] } as unknown as Weapon;
  const estoc = { ...epee, label: 'Estoc', qualities: [{ id: 'perforante' }] } as Weapon;
  const rapiere = { ...epee, label: 'Rapière', qualities: [{ id: 'empaleuse' }] } as Weapon;
  const subi = { tenu: true, choisir: () => 'subir' } as const;

  it("passage à 0 sur un impair : Impénétrable à la Localisation de touche n'ignore pas la Blessure, la Bâclée casse (LDB 63 l.76 ; LDB 60 l.50 ; #1595 c.6228496170 R2)", () => {
    const { auJet, res, cible } = coup({ roll: 45, double: false, current: 2, chanceux: true, de: 11, ...subi, pieces: [piece(['bacle', 'impenetrable'], 1, ['corps'])] });
    expect(auJet.critical, 'aucun double').toBe(false);
    expect(res.woundsLost, 'les Blessures appliquées font passer à 0').toBeGreaterThanOrEqual(2);
    expect(cible.wounds.current).toBe(0);
    expect(res.critLocation, 'la Localisation de touche est gardée').toBeUndefined();
    expect(cible.criticalWounds).toBe(1);
    expect(casse(cible, 'p1')).toBe(true);
  });

  it('arme Inoffensive sur une cible déjà à 0 : 0 Blessure, un Coup Critique à la Localisation relancée (LDB 62 l.325 ; AA 45 l.5 ; #1595 c.6227274650 Q1)', () => {
    const { auJet, res, origines, cible } = coup({ arme: inoffensive, roll: 45, double: false, current: 0, chanceux: true });
    expect(auJet.woundsLost).toBe(0);
    expect(origines).toEqual(['coup-critique']);
    expect(res.critLocation).toBeDefined();
    expect(cible.criticalWounds).toBe(1);
  });

  it('coup retenu sur une cible déjà à 0 : le double tombe, une seule Blessure critique, Coup Critique relancé (AA 45 l.21, l.37 ; #1595 c.6227274650 Q2)', () => {
    const { auJet, res, origines, cible } = coup({ retenu: true, current: 0, chanceux: true });
    expect(auJet.critical, 'Retenir ses coups ignore le double').toBe(false);
    expect(origines).toEqual(['coup-critique']);
    expect(res.critLocation).toBeDefined();
    expect(res.critiques).toBe(1);
    expect(cible.criticalWounds).toBe(1);
  });

  const atouts: [string, Weapon, Coup][] = [['Perforante', estoc, { pa: 2 }], ['Empaleuse', rapiere, { pieces: [piece(['points-faibles'], 2)] }]];
  for (const [atout, arme, armure] of atouts) {
    it(`coup retenu sur une cible déjà à 0 : ${atout} ne joue pas à la Localisation relancée (AA 45 l.37, l.39 ; LDB 62 l.246, l.268 ; LDB 63 l.88)`, () => {
      const blessures = (o: Coup) => coup({ roll: 45, double: false, current: 0, chanceux: true, ...subi, ...armure, ...o }).res;
      const temoin = blessures({ retenu: true });
      const retenu = blessures({ arme, retenu: true });
      expect(retenu.critLocation).toBeDefined();
      expect(retenu.woundsLost, `${atout} perdu`).toBe(temoin.woundsLost);
      expect(blessures({ arme }).woundsLost, `${atout} joue sans la retenue`).toBeGreaterThan(temoin.woundsLost!);
    });
  }
});

describe("Impénétrable et Bâclée au Projectile et au Critique opposé (LDB 63 l.76 ; LDB 60 l.50 ; LDB 14 l.3 ; #1595 c.6228496170 Q3, Q4a)", () => {
  const bacle = piece(['bacle'], 1);
  const impenetrable = (locs: readonly string[] = LOCS) => ({ ...piece(['impenetrable'], 1, locs), uid: 'p2' }) as ItemInstance;

  /** Le Carreau en Incantation critique au jet `roll`, sur la cible tenue à 1 PB sous `pieces(Localisation de touche)`, Critiques subis. */
  function carreauSur(roll: number, pieces: (touche: string) => ItemInstance[]) {
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
    const { mage, cible } = carreauEnCombat();
    const sort = findSpellById('carreau')!;
    const touche = evaluateMissile(mage, cible, sort, { ...incantationCritique, roll });
    cible.important = true;
    cible.items = [...(cible.items ?? []), ...structuredClone(pieces(touche.location!))];
    recomputeLoadout(cible);
    cible.wounds = blessuresDeBase(20, 1, cible);
    const finales: MissileResult[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'spell' && p.projectile && p.to === cible.id) finales.push(p.result as MissileResult); });
    try {
      applyCast(banc.getState, banc.setState, PASSE, mage, [cible], sort, evaluateMissile(mage, cible, sort, { ...incantationCritique, roll }), true, 'critique');
      draineCascade(banc.getState, 200, () => 1, () => 'subir');
      return { touche: touche.location!, finale: finales[0], apres: banc.getState().battle!.combatants.find((c) => c.id === cible.id)! };
    } finally { lache(); }
  }

  it('Projectile, double impair, Impénétrable à la Localisation relancée : le Coup Critique est ignoré, le dépassement reste, la Bâclée casse', () => {
    const { apres } = carreauSur(33, () => [bacle, impenetrable()]);
    expect(apres.criticalWounds).toBe(1);
    expect(casse(apres, 'p1')).toBe(true);
  });

  it('Projectile, double pair : le Coup Critique est subi', () => {
    const { apres } = carreauSur(44, () => [bacle, impenetrable()]);
    expect(apres.criticalWounds).toBe(2);
    expect(casse(apres, 'p1')).toBe(true);
  });

  it('Projectile, double impair, Impénétrable à la seule Localisation de touche : le Coup Critique est subi', () => {
    const { touche, finale, apres } = carreauSur(33, (t) => [impenetrable([t])]);
    expect(finale.location, 'la relance quitte la pièce Impénétrable').not.toBe(touche);
    expect(apres.criticalWounds).toBe(2);
  });

  /** Le Critique d'un Test opposé au double `roll` sur la cible sous Bâclée et Impénétrable, Déviation coupée. */
  function oppose(roll: number) {
    reglerLaPartie('combat-deviation-critique', false);
    const { H, cible } = coup({ roll: 45, double: false, current: 20, pieces: [bacle, impenetrable()] });
    const log: EntreeDuJournal[] = [];
    applyCoupCritiqueSec(banc.getState, banc.setState, cible, roll, 'double', { attackerId: H.id, weapon: epee.label, weaponObj: epee }, log, H, instantaneAvantLeCoup(cible));
    draineCascade(banc.getState);
    return { cible };
  }

  it('Critique opposé, double 33 et Impénétrable : aucune Blessure critique, une ligne, la Bâclée casse', () => {
    const { cible } = oppose(33);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(banc.getState().battle!.log.map((l) => l.entree).filter((l) => l.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: nomDe(cible), raison: expect.objectContaining({ motif: 'critiqueEcartee', cause: 'armure' }) }]);
    expect(casse(cible, 'p1')).toBe(true);
  });

  it('Critique opposé, double 44 : la Blessure critique est subie, la Bâclée casse', () => {
    const { cible } = oppose(44);
    expect(cible.criticalWounds).toBe(1);
    expect(casse(cible, 'p1')).toBe(true);
  });
});

describe('véhicule routier : la coque refuse le Critique (EDOC 047 l.25)', () => {

  it('double sur une diligence : la coque refuse le Critique', () => {
    const { auJet, cible } = coup({ vehicule: 'diligence' });
    expect(auJet.critical, 'le double fait le Coup Critique au jet').toBe(true);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(journal()).toContain(tr('cf.coqueSansCritique', { name: nomDe(cible) }));
  });

  // EDOC 047 l.25 ; #4202.
  /** Le coup sur la diligence, avec les `critiques` de ses `ANIM_ATTACK` de mêlée. */
  function surLaDiligence(o: Coup) {
    const emis: (number | undefined)[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'melee') emis.push(p.result.critiques); });
    try { return { ...coup({ vehicule: 'diligence', ...o }), emis }; } finally { lache(); }
  }
  const sabre = { ...epee, label: 'Sabre', qualities: [{ id: 'taillade', value: 1 }] } as Weapon;
  const arbalete = { ...epee, label: 'Arbalète', type: 'distance', qualities: [{ id: 'empaleuse' }] } as unknown as Weapon;
  const arbaleteTaillade = { ...arbalete, qualities: [{ id: 'empaleuse' }, { id: 'taillade', value: 1 }] } as unknown as Weapon;

  it('Frappe blessante et double sur une diligence : aucune Blessure en plus, `critiques` nul', () => {
    const temoin = surLaDiligence({});
    const { cible, emis } = surLaDiligence({ frappeBlessante: true });
    expect(cible.wounds.current).toBe(temoin.cible.wounds.current);
    expect(faitsDeLaFrappe(), 'aucune Blessure de Frappe blessante').toEqual([]);
    expect(emis.every((n) => !n), '`critiques` 0 ou absent').toBe(true);
  });

  it('Frappe blessante, niveau 1, sur un Critique subi : le fait d’une Blessure sans atténuation, à la source du talent (LDB 10 l.486)', () => {
    const { cible } = coup({ frappeBlessante: true, current: 20 });
    expect(faitsDeLaFrappe()).toMatchObject([{ sorte: 'fait', fait: { genre: 'blessures', cible: cible.id, valeur: -1, mitigation: 'sans' } }]);
  });

  it('Taillade et double sur une diligence : aucun État Hémorragique', () => {
    const { auJet, cible } = surLaDiligence({ arme: sabre });
    expect(auJet.critical).toBe(true);
    expect(hasCondition(cible, 'hemorragique')).toBe(false);
  });

  it('Empaleuse et double sur une diligence : la munition se loge (effet du Coup Critique)', () => {
    const { auJet, cible } = surLaDiligence({ arme: arbalete });
    expect(auJet.critical).toBe(true);
    expect(hasCondition(cible, 'munition-logee')).toBe(true);
  });

  it("Critique par dépassement seul sur une diligence : aucun effet sur Critique, même du Coup Critique", () => {
    const { auJet, res, cible } = surLaDiligence({ arme: arbaleteTaillade, double: false, coque: 1 });
    expect(auJet.critical, 'aucun double').toBe(false);
    expect(res.woundsLost, 'le coup dépasse les Blessures restantes').toBeGreaterThan(1);
    expect(journal()).toContain(tr('cf.coqueSansCritique', { name: nomDe(cible) }));
    expect(hasCondition(cible, 'munition-logee')).toBe(false);
    expect(hasCondition(cible, 'hemorragique')).toBe(false);
  });
});

/** Un sorcier à Carreau face à un ennemi de la rencontre, le combat ouvert par le banc. */
function carreauEnCombat(): { mage: Combatant; cible: Combatant } {
  const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 3 });
  w.spells = ['carreau'];
  banc.setState({ party: [w], battle: null, pendingCascade: null, suspendedCascades: [] });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  naitreDOffice(banc.getState);
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  banc.getState().ensemencerLeTirage(7);
  const b = banc.getState().battle!;
  const mage = b.combatants.find((c) => c.label === 'W')!;
  const cible = b.combatants.find((c) => c.camp === 'ennemis')!;
  mage.pos = { x: 10, y: 10 };
  cible.pos = { x: 12, y: 10 };
  cible.items = (cible.items ?? []).filter((i) => i.kind !== 'armor');
  return { mage, cible };
}
const incantationCritique: CastResult = { cast: true, roll: 20, target: 90, sl: drFixe(4), isCritical: true, isFumble: false };

describe("Mort subite : l'Incantation critique d'un Projectile magique (LDB 18 l.44)", () => {

  it("le figurant blindé tombe sans Blessure critique, sans étape, la PA reste", () => {
    const { mage, cible } = carreauEnCombat();
    cible.armour = { tete: 1, corps: 1, brasG: 1, brasD: 1, jambeG: 1, jambeD: 1 };
    cible.important = false;
    cible.wounds = blessuresDeBase(20, 1, cible);
    const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
    expect(res.woundsLost ?? 0, 'le Projectile dépasse la Blessure restante').toBeGreaterThan(1);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, 'critique');
    const kinds = draineCascade(banc.getState, 200, () => 1);
    const apres = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(totalPA(apres)).toBe(6);
    expect(kinds.filter((k) => k === 'deviation' || k === 'critique')).toEqual([]);
    expect(hasCondition(apres, 'inconscient')).toBe(true);
  });

  it('la Localisation de la touche ne se relance pas (LDB 18 l.44, l.53 ; #1595 c.6219992594)', () => {
    const { mage, cible } = carreauEnCombat();
    cible.important = false;
    cible.wounds = blessuresDeBase(20, 1, cible);
    const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
    const lieux: (string | undefined)[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'spell' && p.projectile) lieux.push(p.result.location); });
    banc.getState().ensemencerLeTirage(1);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, 'critique');
    draineCascade(banc.getState, 200, () => 1);
    lache();
    expect(lieux, 'la graine 1 relancerait la Localisation au Corps').toEqual([res.location]);
  });
});

describe("'aa' : l'Incantation critique d'un Projectile sur une cible debout (LDB 46 l.30 ; AA 45 l.15, l.45 ; #1595 c.6219992594)", () => {
  beforeEach(() => { banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' })); });

  /** Le Projectile en Incantation critique sur la cible debout à 20 PB, PA 0, `choix` = l'effet choisi : la cible après
   *  la touche, le lanceur et le jet. La graine 2 tire une ligne du tableau au-delà des triviales (AA 46 l.13). */
  function lancerSurLaCibleDebout(chanceux: boolean, choix: CritChoice) {
    const { mage, cible } = carreauEnCombat();
    cible.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
    cible.wounds = blessuresDeBase(20, 20, cible);
    if (chanceux) cible.talents = [...(cible.talents ?? []), { talentId: 'chanceux', times: 1 }] as never;
    const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
    banc.getState().ensemencerLeTirage(2);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, choix);
    draineCascade(banc.getState, 200, () => 50);
    return { apres: banc.getState().battle!.combatants.find((c) => c.id === cible.id)!, mage, res };
  }
  /** Les voix du critique au journal : les entrées d'incantation, et la marque Critique de chaque coup. */
  const voixDuCritique = () => banc.getState().battle!.log.flatMap((l): (EntreeDuJournal | { coupCritique: boolean })[] =>
    l.entree.sorte === 'incantation' ? [l.entree] : l.entree.sorte === 'coup' && 'chiffres' in l.entree ? [{ coupCritique: l.entree.chiffres.critique }] : []);

  it('cible Chanceux, Blessure Critique choisie : une Blessure critique, sur la table AA', () => {
    const { apres } = lancerSurLaCibleDebout(true, 'critique');
    expect(apres.wounds.current, 'la cible reste debout').toBeGreaterThan(0);
    expect(apres.criticalWounds).toBe(1);
    expect(apres.critEntriesSuffered).toHaveLength(1);
    expect(apres.critEntriesSuffered![0]).toMatch(/^aa-/);
  });

  it('cible sans Chanceux : la Mort subite refuse la Blessure critique, au Projectile comme au double de mêlée', () => {
    expect(lancerSurLaCibleDebout(false, 'critique').apres.criticalWounds ?? 0).toBe(0);
    const { auJet, cible } = coup({ current: 20, important: false });
    expect(auJet.critical, 'le double fait le Coup Critique au jet').toBe(true);
    expect(cible.criticalWounds ?? 0).toBe(0);
  });

  it("cible sans Chanceux : la touche sans Blessure critique, l'issue dit l'Incantation Critique, une seule fois (LDB 46 l.30 ; AA 45 l.15, l.45)", () => {
    const { mage, res } = lancerSurLaCibleDebout(false, 'critique');
    expect(voixDuCritique()).toEqual([entreeDIncantation(mage, findSpellById('carreau')!, { genre: 'lance', dr: res.sl, critique: 'critique' }), { coupCritique: false }]);
    expect(journal().filter((l) => /blessure critique/i.test(l)), 'la seule voix de la Blessure critique la dit écartée (LDB 18 l.44)').toEqual([expect.stringMatching(/Mort subite.*écartée/)]);
  });

  it('cible Chanceux : la touche dit la Blessure critique, seule voix du critique (LDB 46 l.30)', () => {
    lancerSurLaCibleDebout(true, 'critique');
    expect(voixDuCritique()).toEqual([{ coupCritique: true }]);
  });

  it('Force inéluctable : l’issue la dit avant la touche (LDB 46 l.32)', () => {
    const { mage, res } = lancerSurLaCibleDebout(false, 'ineluctable');
    expect(voixDuCritique()).toEqual([entreeDIncantation(mage, findSpellById('carreau')!, { genre: 'lance', dr: res.sl, critique: 'ineluctable' }), { coupCritique: false }]);
  });

  it('Puissance totale sur le Sort déjà lancé : l’issue la dit avant la touche, au DR du jet (LDB 46 l.31)', () => {
    const { mage, res } = lancerSurLaCibleDebout(false, 'puissance');
    expect(voixDuCritique()).toEqual([entreeDIncantation(mage, findSpellById('carreau')!, { genre: 'lance', dr: res.sl, critique: 'puissance' }), { coupCritique: false }]);
  });
});

describe("Projectile magique : l'animation de la touche porte son compte de Blessures critiques (LDB 46 l.30 ; LDB 18 l.17)", () => {
  interface Emission { phase: 'applyCast' | 'drain'; to: string; critiques?: number; woundsLost?: number; cwAuMoment: number }
  /** Les `ANIM_ATTACK` de sort, chacune avec la phase où elle tombe et les Blessures critiques de sa cible à cet instant. */
  function ecoute() {
    const phase: { v: Emission['phase'] } = { v: 'applyCast' };
    const emis: Emission[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => {
      if (p.kind !== 'spell' || !p.projectile) return;
      const cw = banc.getState().battle?.combatants.find((c) => c.id === p.to)?.criticalWounds ?? 0;
      emis.push({ phase: phase.v, to: p.to, critiques: p.result.critiques, woundsLost: p.result.woundsLost, cwAuMoment: cw });
    });
    return { phase, emis, lache };
  }

  /** Une cible de la rencontre debout à 20 PB, PA 0, que personne ne tient. */
  function debout(c: Combatant) {
    c.items = (c.items ?? []).filter((i) => i.kind !== 'armor');
    c.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
    c.important = true;
    c.wounds = blessuresDeBase(20, 20, c);
  }

  /** Le Projectile en Incantation critique (`'critique'`) par `applyCast`, la cascade drainée au dé 50. */
  function lance(prepare: (cible: Combatant, autre: Combatant) => void = () => {}, opts: { surincante?: boolean; sort?: SpellData } = {}) {
    banc.setState({ net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
    const { mage, cible } = carreauEnCombat();
    const autre = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis')[1];
    autre.pos = { x: 12, y: 11 };
    debout(cible); debout(autre);
    prepare(cible, autre);
    const sort = opts.sort ?? findSpellById('carreau')!;
    const res = evaluateMissile(mage, cible, sort, incantationCritique);
    const { phase, emis, lache } = ecoute();
    try {
      applyCast(banc.getState, banc.setState, PASSE, mage, opts.surincante ? [cible, autre] : [cible], sort, res, true, 'critique');
      phase.v = 'drain';
      draineCascade(banc.getState, 200, () => 50);
    } finally { lache(); }
    return { emis, res, cible, autre };
  }

  it("'ldb', cible debout : la touche s'annonce une fois, à sa clôture, Critique compris", () => {
    const { emis, res, cible } = lance();
    expect(res.woundsLost, 'la touche blesse').toBeGreaterThan(0);
    expect(emis).toEqual([{ phase: 'drain', to: cible.id, critiques: 1, woundsLost: res.woundsLost, cwAuMoment: 1 }]);
  });

  it("sauvegarde (Démoniaque, LDB 85 l.98) : rien avant le dé, une émission après, avec la Blessure réellement retirée", () => {
    const { emis, res, cible } = lance((c) => { c.traits = [...(c.traits ?? []), { id: 'demoniaque', value: 1 }] as never; });
    expect(res.woundsLost, 'la touche blessait avant la sauvegarde').toBeGreaterThan(0);
    expect(emis).toEqual([{ phase: 'drain', to: cible.id, critiques: 0, woundsLost: 0, cwAuMoment: 0 }]);
  });

  it("Surincantation « Cible » (LDB 47 l.28) : une émission par cible, après sa fenêtre, initiale d'abord", () => {
    const { emis, cible, autre } = lance(() => {}, { surincante: true });
    expect(emis.map((e) => [e.phase, e.to, e.critiques, e.cwAuMoment])).toEqual([['drain', cible.id, 1, 1], ['drain', autre.id, 1, 1]]);
  });

  it("immunité de Domaine (Manifestation de Ghur) : une émission, sans Blessure ni Critique", () => {
    const bete = { ...findSpellById('carreau')!, domain: { id: 'bete' } as const };
    const { emis, cible } = lance((c) => { c.traits = [...(c.traits ?? []), { id: 'manifestation-de-ghur' }] as never; }, { sort: bete });
    expect(emis).toEqual([{ phase: 'applyCast', to: cible.id, critiques: 0, woundsLost: 0, cwAuMoment: 0 }]);
  });

  it("parité mêlée, 'ldb', double sur une cible debout : une émission, après le Critique", () => {
    const melee: { to: string; critiques?: number; cw: number }[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => {
      if (p.kind === 'melee') melee.push({ to: p.to, critiques: p.result.critiques, cw: banc.getState().battle?.combatants.find((c) => c.id === p.to)?.criticalWounds ?? 0 });
    });
    let cible: Combatant;
    try { ({ cible } = coup({ current: 20 })); } finally { lache(); }
    expect(cible.criticalWounds).toBe(1);
    expect(melee).toEqual([{ to: cible.id, critiques: 1, cw: 1 }]);
  });

  it("'aa', Incantation critique qui fait passer à 0, sa Localisation tirée : `ANIM_ATTACK` émet `critiques: 1` (AA 45 l.15, l.21)", () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    const { mage, cible } = carreauEnCombat();
    cible.important = true;
    cible.talents = [{ talentId: 'chanceux', times: 1 }] as never; // AA 45 l.45
    cible.wounds = blessuresDeBase(20, 2, cible);
    cible.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
    const emis: (number | undefined)[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => {
      if (p.kind === 'spell' && p.projectile && p.to === cible.id) emis.push(p.result.critiques);
    });
    try {
      const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
      applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, 'critique');
      draineCascade(banc.getState, 200, () => 1);
    } finally {
      lache();
    }
    const apres = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
    expect(apres.wounds.current).toBe(0);
    expect(apres.criticalWounds).toBe(1);
    expect(emis).toEqual([1]);
  });
});

describe('`critiques` compte les Blessures critiques INFLIGÉES, jamais les déviées (LDB 63 l.30, l.32)', () => {
  /** Le coup joué par le noyau, avec les `critiques` de ses `ANIM_ATTACK` de mêlée. */
  function emisDuCoup(o: Coup) {
    const emis: (number | undefined)[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'melee') emis.push(p.result.critiques); });
    try { return { ...coup(o), emis }; } finally { lache(); }
  }
  const aaChanceux = (choix: 'devier' | 'subir'): Coup => ({ roll: 21, double: false, current: 1, chanceux: true, de: 11, tenu: true, choisir: () => choix, pieces: [piece(['bacle'], 2)] });

  it("'aa', Chanceux, passage à 0 dévié : `critiques: 0`, la Bâclée casse", () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    const { auJet, emis, cible, res } = emisDuCoup(aaChanceux('devier'));
    expect(auJet.woundsLost, 'le coup fait passer à 0').toBeGreaterThanOrEqual(1);
    expect(objetsAuJournal()).toEqual([`${res.location} brisee`, `${res.location} usee`]);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(casse(cible, 'p1')).toBe(true);
    expect(emis).toEqual([0]);
  });

  it("'aa', Chanceux, passage à 0 subi : `critiques: 1`", () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    const { emis, cible } = emisDuCoup(aaChanceux('subir'));
    expect(cible.criticalWounds).toBe(1);
    expect(emis).toEqual([1]);
  });

  it("'ldb', cible importante, double 33 dévié : `critiques: 0`", () => {
    const { auJet, emis, cible, res } = emisDuCoup({ roll: 33, current: 18, pa: 2, tenu: true, choisir: () => 'devier' });
    expect(auJet.critical).toBe(true);
    expect(objetsAuJournal()).toEqual([`${res.critLocation} usee`]);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(emis).toEqual([0]);
  });

  it("Projectile en Incantation critique, Critique dévié : `ANIM_ATTACK` émet `critiques: 0`", () => {
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
    const { mage, cible } = carreauEnCombat();
    cible.important = true;
    cible.items = [...(cible.items ?? []), piece([], 2)];
    recomputeLoadout(cible);
    cible.wounds = blessuresDeBase(20, 20, cible);
    const emis: (number | undefined)[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'spell' && p.projectile && p.to === cible.id) emis.push(p.result.critiques); });
    let kinds: string[];
    try {
      const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
      applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, 'critique');
      kinds = draineCascade(banc.getState, 200, () => 50, () => 'devier');
    } finally { lache(); }
    const apres = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
    expect(kinds).toContain('deviation');
    expect(objetsAuJournal()).toHaveLength(1);
    expect(objetsAuJournal()[0]).toMatch(/ usee$/);
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(emis).toEqual([0]);
  });
});

describe('la ligne de touche du journal dit le coup APPLIQUÉ (LDB 18 l.53, l.55 ; LDB 63 l.30, l.32)', () => {
  /** Le coup joué, la touche FINALE émise à l'application, et la ligne de touche du journal. */
  function joue(opts: Coup) {
    const emis: AttackResult[] = [];
    const h = (p: { result: AttackResult }) => { emis.push(p.result); };
    bus.on(EVT.ANIM_ATTACK, h as never);
    try {
      const r = coup(opts);
      const ligne = journal().find((l) => l.startsWith('H touche'));
      return { ...r, finale: emis[0], ligne: ligne ?? '' };
    } finally { bus.off(EVT.ANIM_ATTACK, h as never); }
  }
  const lieu = (c: Combatant, res: AttackResult) => tr('touche.nouvelleLocalisation', { lieu: locationLabel(res.location!, c.bodyShape) });

  it("'ldb' : Dévier le Coup Critique — Localisation relancée, Blessures recomptées à PA−1, sans marque Critique", () => {
    const r = joue({ pa: 2, current: 20, tenu: true, choisir: () => 'devier' });
    expect(totalPA(r.cible), 'un PA sacrifié').toBe(11);
    expect(r.finale.critiques).toBe(0);
    expect(r.ligne).toContain(`(${lieu(r.cible, r.finale)})`);
    expect(r.ligne).toContain(`= ${20 - r.cible.wounds.current} Blessures`);
    expect(r.ligne).not.toContain('CRITIQUE');
  });

  it("'ldb' : Subir le Coup Critique — la ligne porte la marque Critique", () => {
    const r = joue({ pa: 2, current: 20, tenu: true, choisir: () => 'subir' });
    expect(r.finale.critiques).toBe(1);
    expect(r.ligne).toContain(`(${lieu(r.cible, r.finale)})`);
    expect(r.ligne).toMatch(new RegExp(`= ${r.finale.woundsLost} Blessures? — CRITIQUE !`));
  });

  it("'aa' : le Chanceux dévie le Critique de la chute à 0 — les Blessures recomptées à PA−1 (AA 45 l.15 ; LDB 63 l.32)", () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    const temoin = joue({ pa: 2, endurance: 10, current: 3, double: false, roll: 21, chanceux: true, tenu: true, choisir: () => 'subir' });
    const r = joue({ pa: 2, endurance: 10, current: 3, double: false, roll: 21, chanceux: true, tenu: true, choisir: () => 'devier' });
    expect(temoin.finale.critiques, "le témoin subit le Critique de la chute à 0").toBe(1);
    expect(r.finale.woundsLost).toBe((temoin.finale.woundsLost ?? 0) + 1);
    expect(r.ligne).toContain(`= ${r.finale.woundsLost} Blessures.`);
    expect(r.ligne).not.toContain('CRITIQUE');
  });

  it("'ldb' : le figurant tombe par la Mort subite — aucune marque Critique (LDB 18 l.44)", () => {
    const r = joue({ important: false });
    expect(r.auJet.critical).toBe(true);
    expect(r.cible.criticalWounds ?? 0).toBe(0);
    expect(r.ligne).not.toContain('CRITIQUE');
  });

  it('Empoignade réussie : la ligne ne chiffre ni Dégâts ni Blessures (LDB 14 l.157)', () => {
    const r = joue({ current: 20, double: false, roll: 45, grapple: true });
    expect(r.cible.wounds.current).toBe(20);
    expect(r.ligne).toMatch(/^H touche /);
    expect(r.ligne).not.toMatch(/Blessures|dégâts/);
  });
});

describe('Projectile magique : une seule ligne de touche, celle du coup APPLIQUÉ (LDB 18 l.53 ; LDB 63 l.30, l.32)', () => {

  /** Le Carreau en Incantation critique, effet `effet`, sur la cible tenue par le siège MJ, debout à 20 PB sous 2 PA ;
   *  ses lignes de touche après `applyCast`, puis après la cascade drainée au dé 50 et au choix `choix`. */
  function carreau(effet: CritChoice, o: { choix?: 'devier' | 'subir'; demoniaque?: number } = {}) {
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
    const { mage, cible } = carreauEnCombat();
    cible.important = true;
    cible.items = [...(cible.items ?? []), piece([], 2)];
    recomputeLoadout(cible);
    cible.wounds = blessuresDeBase(20, 20, cible);
    if (o.demoniaque != null) cible.traits = [...(cible.traits ?? []), { id: 'demoniaque', value: o.demoniaque }] as never;
    const sort = findSpellById('carreau')!;
    const touches = () => journal().filter((l) => l.startsWith(`${mage.label} lance ${sort.label} sur ${cible.label}`));
    const finales: MissileResult[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'spell' && p.projectile && p.to === cible.id) finales.push(p.result as MissileResult); });
    try {
      applyCast(banc.getState, banc.setState, PASSE, mage, [cible], sort, evaluateMissile(mage, cible, sort, incantationCritique), true, effet);
      const auLancement = touches();
      draineCascade(banc.getState, 200, () => 50, o.choix ? () => o.choix! : undefined);
      return { auLancement, lignes: touches(), finale: finales[0], apres: banc.getState().battle!.combatants.find((c) => c.id === cible.id)! };
    } finally { lache(); }
  }

  it('Critique dévié : une ligne, à la Localisation et aux Blessures appliquées, sans marque Critique', () => {
    const r = carreau('critique', { choix: 'devier' });
    expect(objetsAuJournal()).toEqual([`${r.finale.location} usee`]);
    expect(r.finale.critiques).toBe(0);
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toContain(`(${tr('touche.nouvelleLocalisation', { lieu: locationLabel(r.finale.location!, r.apres.bodyShape) })})`);
    expect(r.lignes[0]).toContain(`= ${20 - r.apres.wounds.current} Blessures.`);
    expect(r.lignes[0]).not.toContain('CRITIQUE');
  });

  it('Critique subi : une ligne, marquée Critique une fois', () => {
    const r = carreau('critique', { choix: 'subir' });
    expect(r.finale.critiques).toBe(1);
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toMatch(new RegExp(`= ${r.finale.woundsLost} Blessures? — CRITIQUE !`));
    expect(r.lignes[0], 'aucun point après « ! »').not.toContain('!.');
    expect(r.lignes[0].split('CRITIQUE').length - 1).toBe(1);
  });

  it('sauvegarde suspendue (Démoniaque, LDB 85 l.98) : rien au lancement, une ligne après la reprise', () => {
    const r = carreau('critique', { demoniaque: 1 });
    expect(r.auLancement).toEqual([]);
    expect(r.lignes).toHaveLength(1);
  });

  it('Puissance totale (LDB 46 l.31) : une ligne, sans marque Critique', () => {
    const r = carreau('puissance');
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).not.toContain('CRITIQUE');
  });
});

describe('Tirs déviés (LDB 14 l.104, l.114) : la ligne chiffrée de la victime porte la phrase de la déviation', () => {

  const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [] } as unknown as Weapon;

  it('une touche au hasard : la phrase du tas et la ligne de la victime, une fois chacune', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
    banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
    banc.getState().lancerLaScene(structuredClone(testScene()));
    naitreDOffice(banc.getState);
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const [cible, voisin, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
    H.pos = { x: 10, y: 10 };
    cible.pos = { x: 13, y: 10 };
    voisin.pos = { x: 13, y: 11 };
    autres.forEach((c, i) => { c.pos = { x: 1, y: 1 + i }; });
    let hasard: ReturnType<typeof tirAuHasard> = null;
    for (let graine = 1; graine < 200 && !hasard; graine++) {
      banc.getState().ensemencerLeTirage(graine);
      hasard = tirAuHasard(banc.getState(), H, cible, arc, resolveAttack(banc.getState, H, cible, arc, jeterLeD100, undefined, false, true, false)!.res, { dansLeTas: true });
    }
    const victim = hasard!.eligibles[0];
    applyAttackResult(banc.getState, banc.setState, H, victim, arc, hasard!.touche(victim), { suite: { passe: PASSE } });
    draineCascade(banc.getState, 200, () => 50);
    const texte = journal().join('\n');
    expect(texte.split('Tir dans le tas').length - 1).toBe(1);
    expect(texte.split(`H touche ${victim.label}`).length - 1).toBe(1);
    expect(journal().find((l) => l.startsWith(`H touche ${victim.label}`))).toMatch(/ Blessures.* Tir dans le tas/);
  });

  it('tir dévié dans la mêlée (LDB 14 l.114) : la phrase de la déviation et la ligne de l’allié touché, une fois chacune', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
    banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
    banc.getState().lancerLaScene(structuredClone(testScene()));
    naitreDOffice(banc.getState);
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const [tireur, voisin, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
    H.pos = { x: 10, y: 10 };
    voisin.pos = { x: 11, y: 10 };
    tireur.pos = { x: 14, y: 10 };
    H.engagedWith = [voisin.id];
    voisin.engagedWith = [H.id];
    autres.forEach((c, i) => { c.pos = { x: 1, y: 1 + i }; });
    let hasard: ReturnType<typeof tirAuHasard> = null;
    for (let graine = 1; graine < 200 && !hasard; graine++) {
      banc.getState().ensemencerLeTirage(graine);
      hasard = tirAuHasard(banc.getState(), tireur, H, arc, resolveAttack(banc.getState, tireur, H, arc, jeterLeD100, undefined, false, false, false)!.res, {});
    }
    const victim = hasard!.eligibles[0];
    expect(victim.id, 'une graine dévie sur l’allié').toBe(voisin.id);
    applyAttackResult(banc.getState, banc.setState, tireur, victim, arc, hasard!.touche(victim), { suite: { passe: PASSE } });
    draineCascade(banc.getState, 200, () => 50);
    const texte = journal().join('\n');
    expect(texte.split(tr('cf.touchePerdueEnMelee', { name: nomDe(voisin) })).length - 1).toBe(1);
    expect(texte.split(`${tireur.label} touche ${voisin.label}`).length - 1).toBe(1);
  });
});

describe('la ligne de touche qualifie la Localisation relancée, au jet comme au journal (LDB 18 l.53, l.55 ; AA 45 l.5, l.11)', () => {
  const rapiere = { ...epee, label: 'Rapière', qualities: [{ id: 'empaleuse' }] } as Weapon;
  const relancee = (c: Combatant, lieu: Parameters<typeof locationLabel>[0]) => `(${tr('touche.nouvelleLocalisation', { lieu: locationLabel(lieu, c.bodyShape) })})`;
  const ligneDuJournal = () => journal().find((l) => l.startsWith('H touche')) ?? '';

  const armes = [
    { cause: 'double', jeu: 'ldb', o: { roll: 44, current: 20 } },
    { cause: 'empaleuse', jeu: 'ldb', o: { roll: 30, double: false, current: 20, arme: rapiere } },
    { cause: null, jeu: 'aa', o: { roll: 21, double: false, current: 0, chanceux: true } },
  ] as const;
  for (const { cause, jeu, o } of armes) it(`arme, ${cause ?? 'passage à 0'} en '${jeu}' : l'aperçu la dit à tirer, le journal la dit tirée`, () => {
    if (jeu === 'aa') banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    const r = coup(o);
    expect(r.auJet.cause).toBe(cause);
    expect(r.auJet.critLocation, 'la nouvelle Localisation reste à tirer au jet').toBe('aTirer');
    expect(r.auJet.ligne, 'aperçu').toContain(`(${tr('touche.nouvelleLocalisationATirer')})`);
    expect(r.kinds.filter((k) => k === 'localisationDuCoup'), 'un tirage, à la porte').toHaveLength(1);
    expect(ligneDuJournal(), 'journal').toContain(relancee(r.cible, r.lieu!));
  });

  it("Projectile, Incantation critique : le journal dit la nouvelle Localisation (LDB 46 l.30)", () => {
    const { mage, cible } = carreauEnCombat();
    banc.setState({ net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
    cible.important = true;
    cible.wounds = blessuresDeBase(20, 20, cible);
    const sort = findSpellById('carreau')!;
    const finales: MissileResult[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'spell' && p.projectile && p.to === cible.id) finales.push(p.result as MissileResult); });
    try {
      applyCast(banc.getState, banc.setState, PASSE, mage, [cible], sort, evaluateMissile(mage, cible, sort, incantationCritique), true, 'critique');
      draineCascade(banc.getState, 200, () => 50);
    } finally { lache(); }
    const ligne = journal().find((l) => l.startsWith(`${mage.label} lance ${sort.label} sur ${cible.label}`)) ?? '';
    expect(ligne).toContain(relancee(cible, finales[0].location!));
  });

  it('contre-témoin, Empoignade sur un double : la nouvelle Localisation due ne qualifie aucune ligne (LDB 14 l.157)', () => {
    const r = coup({ roll: 44, current: 20, grapple: true });
    expect(r.auJet.critLocation, 'le coup doit sa nouvelle Localisation').toBe('aTirer');
    const touche = `(${locationLabel('corps', r.cible.bodyShape)})`;
    expect(r.auJet.ligne, 'aperçu').toContain(touche);
    expect(ligneDuJournal(), 'journal').toContain(touche);
  });
});
