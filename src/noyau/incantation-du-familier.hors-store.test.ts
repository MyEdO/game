/**
 * #7465 — le familier de sorts lance hors combat les Sorts qu'il a appris : il incante, focalise et dissipe comme un héros,
 * ce que son geste écrit reste sur lui, sauvegarde relue, et le groupe reste le groupe. VDM 02 l.381, l.509 ; VDM 13 l.284
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { composerLeJeu } from '../hote/catalogue';
import { createHero } from '../engine/character';
import { arcaneDomainsOf, prixDuSort, talentOuvre, verdictApprentissage } from '../engine/grimoire';
import { sourceDeLaGraine } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { choixProposes, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { applyEffects } from './effets/effets';
import { applyLeafOps } from './effets/ops';
import { castSpell } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { PASSE } from './laissezPasser.testkit';
import { drFixe } from '../engine/tests.testkit';
import { finalizeBattle } from './combat/finDeCombat';
import { gesteDIncantation } from './combat/gestes/magie';
import { ficheDuPorteur } from './ficheDuPorteur';
import { DESIGNATIONS } from './designations';
import { acteursEnJeu, actorIn, ecrireLePorteur, groupeEnJeu, inBattleId, porteurParId } from './monde/combatants';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { membresDeLaCompagnieDuGroupe } from './compagnies';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

type Bete = Possession & { nature: 'bete' };
const ARMURE = 'armure-aethyrique';

let banc: Banc;
beforeEach(() => { vi.restoreAllMocks(); banc = ouvrirLeBanc(); g().ensemencerLeTirage(7); });
const g = () => banc.getState();
const possession = () => g().possessions[0] as Bete;
const lu = (id: string) => porteurParId(g(), id)!;

/** Un maître du Domaine du Feu et son familier de sorts, né par l'op du Rituel (`naitreLeFamilier`). */
function naitre(fiche: 'familier-de-sorts' | 'familier-de-pouvoir' | 'familier-de-combat' = 'familier-de-sorts'): { maitre: string; bete: string } {
  const nu = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Maître', seed: 1 }, g().catalogue);
  const maitre: Combatant = { ...nu, careerLevel: 4, xp: 500, spells: [ARMURE, 'cauteriser', 'creer-un-familier'], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] };
  banc.setState({ battle: null, party: [{ ...maitre, aiControlled: true }], possessions: [] });
  applyLeafOps(g, banc.setState, g().party[0], { type: 'ops', on: 'caster', ops: [{ op: 'naitreLeFamilier', creation: { creature: { id: fiche }, domain: { id: 'feu' }, traits: [] } }] },
    { idNeuf: idsDeTest, auteurId: maitre.id });
  banc.setState({ party: [maitre] });
  return { maitre: maitre.id, bete: possession().uid };
}
/** Le familier né, Niveau 2, qui a acheté sa Magie des Arcanes, Magick, Focalisation, puis `sorts` ; Intelligence et Force
 *  Mentale à 40. */
function sorcier(...sorts: string[]) {
  const ids = naitre();
  const p = possession();
  banc.setState({ possessions: [{ ...p, charsRolled: { ...p.charsRolled!, intelligence: 40, 'force-mentale': 40 }, corps: { ...p.corps, xp: 10_000, careerLevel: 2 } }] });
  g().acheterLeTalent(ids.bete, { id: 'magie-des-arcanes', spec: 'feu' });
  for (const r of [{ id: 'langue', spec: 'magick' }, { id: 'focalisation', spec: 'feu' }]) for (let i = 0; i < 5; i++) g().acheterLaCompetence(ids.bete, r);
  for (const id of sorts) g().acheterLeSort(ids.bete, id);
  expect(g().refus).toBeNull();
  return ids;
}
/** Joue l'incantation ouverte au d100 `de`, puis tout ce qu'elle ouvre, chaque dé suivant à `suite`. */
function jouer(de: number, ...suite: number[]) {
  imposerLesD100(de, ...suite);
  jeterLIncantation(g());
  const result = incantationEnCours(g())!.result!;
  if (result.isCritical) g().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(g()));
  g().jetValider('cascade');
  draineEtapes(g);
  return result;
}
const relire = () => { chargerSurLeBanc(banc, sauverLeBanc(banc)); };

describe('la naissance (VDM 13 l.284)', () => {
  it.each(['familier-de-sorts', 'familier-de-pouvoir', 'familier-de-combat'] as const)('« %s » naît sans aucun sort, à la fiche comme en combat', (fiche) => {
    const { bete } = naitre(fiche);
    expect(possession().corps!.spells).toEqual([]);
    expect(lu(bete).spells).toEqual([]);
    expect(ficheDuPorteur(g(), bete)!.sorts).toEqual([]);
  });

  it('l’animal lié n’en a pas davantage', () => {
    const nue: Bete = { uid: 'chat', nature: 'bete', ownerId: 'x', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'chat-doue' } };
    const nee = naitreEnPersonnage(nue, choixProposes(nue, g().catalogue), sourceDeLaGraine, g().catalogue);
    expect(nee.corps!.spells).toEqual([]);
  });
});

describe('incanter hors combat (VDM 02 l.509)', () => {
  it('réussi : l’effet est sur la bête, y reste après sauvegarde relue', () => {
    const { bete } = sorcier(ARMURE);
    expect(ficheDuPorteur(g(), bete)!.sorts).toHaveLength(1);
    expect(gesteDIncantation(g(), bete, ARMURE)).toMatchObject({ refus: null });
    g().incanterLeSort(bete, ARMURE);
    expect(g().refus).toBeNull();
    expect(incantationEnCours(g())).toMatchObject({ casterId: bete, targetId: bete });
    expect(jouer(12).cast).toBe(true);
    const effets = lu(bete).activeEffects!.map((e) => e.spell?.spellId);
    expect(effets).toContain(ARMURE);
    relire();
    expect(lu(bete).activeEffects!.map((e) => e.spell?.spellId)).toEqual(effets);
  });

  it('l’hôte la désigne parmi les combattants, sous son nom ; laissée à un lieu, non', () => {
    const { bete, maitre } = sorcier(ARMURE);
    const { lire, nom } = DESIGNATIONS.IdDeCombattant;
    expect(lire(g())).toEqual([maitre, bete]);
    expect(nom(g())(bete)).toBe(lu(bete).label);
    banc.setState({ possessions: [{ ...possession(), location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } } as Bete] });
    expect(lire(g())).toEqual([maitre]);
  });

  it('ses pénalités d’incantation et sa Dissipation en cours restent sur elle, sauvegarde relue', () => {
    const { bete } = sorcier(ARMURE);
    const portes = { castPenalties: [{ label: 'Témoin', skill: 'langue', mod: -10, untilTime: 1e9 }], dispel: { spellId: ARMURE, spellCasterId: 'autre', total: 2 } } as Pick<Combatant, 'castPenalties' | 'dispel'>;
    banc.setState(ecrireLePorteur(g(), bete, (c) => ({ ...c, ...portes })));
    relire();
    expect(lu(bete)).toMatchObject(portes);
  });

  it('raté : aucun effet, rien d’écrit', () => {
    const { bete } = sorcier(ARMURE);
    const avant = structuredClone(possession());
    g().incanterLeSort(bete, ARMURE, bete);
    expect(jouer(97).cast).toBe(false);
    expect(possession()).toEqual(avant);
  });

  it('le même jet, chaque ligne de l’Imparfaite : la bête et un héros de même fiche écrivent la même chose', () => {
    const GARDES = ['mutations', 'spells', 'focus', 'fortune', 'criticalWounds', 'traumas'] as const;
    const issue = (qui: 'bete' | 'heros', des: number[]) => {
      vi.restoreAllMocks();
      const { bete, maitre } = sorcier(ARMURE);
      let id = bete;
      if (qui === 'heros') { id = maitre; banc.setState({ possessions: [], party: [{ ...structuredClone(lu(bete)), id: maitre }] }); }
      g().ensemencerLeTirage(7);
      g().incanterLeSort(id, ARMURE);
      jouer(des[0], ...des.slice(1));
      relire();
      const c = lu(id);
      return { pb: c.wounds.max - c.wounds.current, effets: (c.activeEffects ?? []).length, corruption: c.corruption, conditions: c.conditions, garde: GARDES.map((k) => structuredClone(c[k])) };
    };
    let touches = 0;
    for (const de of [99, 11]) for (let ligne = 3; ligne <= 100; ligne += 5) {
      const [bete, heros] = [issue('bete', [de, ligne, 95, 95, 95, 95]), issue('heros', [de, ligne, 95, 95, 95, 95])];
      expect(JSON.stringify(bete), `d100 ${de}, ligne ${ligne}`).toBe(JSON.stringify(heros));
      if (heros.corruption || heros.conditions.length) touches++;
    }
    expect(touches).toBeGreaterThan(0);
  });

  it('maladroit : la Corruption de l’Imparfaite est sur la bête, sauvegarde relue', () => {
    const { bete } = sorcier(ARMURE);
    let gagnee = 0;
    const { possessions } = g();
    for (let ligne = 3; ligne <= 100 && !gagnee; ligne += 5) {
      banc.setState({ possessions: structuredClone(possessions) });
      g().incanterLeSort(bete, ARMURE);
      expect(jouer(99, ligne).isFumble).toBe(true);
      gagnee = lu(bete).corruption ?? 0;
    }
    expect(gagnee).toBeGreaterThan(0);
    expect(possession().corps!.corruption).toBe(gagnee);
    relire();
    expect(lu(bete).corruption).toBe(gagnee);
  });
});

describe('le composant d’un Sort lancé hors combat (LDB 46 l.111-113 ; maison)', () => {
  it.each<[string, string[], string[], string[], string[]]>([
    ['le sien d’abord', ['sien'], ['du-maitre'], [], ['du-maitre']],
    ['à défaut, celui de son maître', [], ['du-maitre'], [], []],
    ['aucun', [], [], [], []],
  ])('%s, sauvegarde relue', (_cas, sac, maitre, resteAuSac, resteAuMaitre) => {
    const ids = sorcier(ARMURE);
    const lies = (uids: string[]) => uids.map((uid) => ({ ...itemFromTrappingById('composant-d-incantation', () => uid)!, sortLie: ARMURE }));
    banc.setState({ party: g().party.map((h) => ({ ...h, items: lies(maitre) })), possessions: [{ ...possession(), items: [...possession().items, ...lies(sac)] }] });
    g().incanterLeSort(ids.bete, ARMURE, ids.bete);
    expect(jouer(12).cast).toBe(true);
    relire();
    const restes = (c: Pick<Combatant, 'items'>) => (c.items ?? []).filter((i) => i.sortLie === ARMURE).map((i) => i.uid);
    expect([restes(possession()), restes(lu(ids.maitre))]).toEqual([resteAuSac, resteAuMaitre]);
  });
});

/** Joue l'étape de Focalisation ou de Dissipation ouverte au d100 `de`. */
const etape = (de: number) => { avanceEtapeCascade(g, () => de); draineEtapes(g); };

describe('la Focalisation en cours', () => {
  it('se garde entre deux gestes et à la sauvegarde comme celle d’un héros, puis sert l’incantation', () => {
    const { bete, maitre } = sorcier(ARMURE);
    g().focaliserLeSort(bete, ARMURE);
    expect(g().pendingCascade).not.toBeNull();
    etape(12);
    const focus = lu(bete).focus!;
    expect(focus).toMatchObject({ spell: ARMURE });
    expect(focus.dr).toBeGreaterThan(0);
    expect(possession().corps!.focus).toEqual(focus);
    banc.setState({ party: g().party.map((h) => ({ ...h, focus: { spell: ARMURE, dr: 1 } })) });
    relire();
    expect([lu(bete).focus, lu(maitre).focus]).toEqual([focus, { spell: ARMURE, dr: 1 }]);
    g().incanterLeSort(bete, ARMURE);
    expect(jouer(12).cast).toBe(true);
    expect([lu(bete).focus, possession().corps!.focus]).toEqual([undefined, undefined]);
  });

  it('évacuée, elle s’en va', () => {
    const { bete } = sorcier(ARMURE);
    banc.setState({ catalogue: composerLeJeu({ regles: { 'magie-vdm-incantation': true } }) });
    g().focaliserLeSort(bete, ARMURE);
    etape(12);
    expect(possession().corps!.focus).toBeDefined();
    g().quitterLaFocalisation(bete);
    expect(g().refus).toBeNull();
    expect(possession().corps!.focus).toBeUndefined();
  });

  it('elle sort d’une rencontre telle qu’elle est, comme pour un héros (LDB 46 l.130)', () => {
    const { bete, maitre } = sorcier(ARMURE);
    const [avant, pendant] = [{ spell: ARMURE, dr: 1 }, { spell: ARMURE, dr: 5 }];
    const p = possession();
    const possessions = [{ ...p, corps: { ...p.corps, focus: avant } }];
    banc.setState({ party: g().party.map((h) => ({ ...h, focus: avant })) });
    g().lancerLaScene(testScene());
    banc.setState({ possessions });
    g().lancerLeCombat('enc-mutants');
    banc.abandonner();
    for (const id of [bete, maitre]) inBattleId(g().battle, id)!.focus = pendant;
    finalizeBattle(g, banc.setState);
    expect([possession().corps!.focus, g().party[0].focus]).toEqual([pendant, pendant]);
  });
});

it('l’Effet critique d’un Sort sans Projectile : la bête inflige la Blessure critique (LDB 46 l.30)', () => {
  const { bete, maitre } = sorcier();
  const p = possession();
  banc.setState({
    party: g().party.map((h) => ({ ...h, corruption: 2 })),
    possessions: [{ ...p, corps: { ...p.corps, spells: ['restauration'], talents: [...p.corps!.talents!, { talentId: 'magie-des-arcanes', spec: 'lumiere', times: 1 }] } }],
  });
  castSpell(g, banc.setState, lu(bete), lu(maitre), 'restauration', null);
  expect(g().refus).toBeNull();
  imposerLesD100(11, 40, 40, 40);
  jeterLIncantation(g());
  expect(incantationEnCours(g())!.result!).toMatchObject({ isCritical: true, cast: true });
  g().jetRegler('cascade', 'effetCritique', 'critique', idDeLIncantation(g()));
  g().jetValider('cascade');
  draineEtapes(g);
  expect([lu(maitre).criticalWounds, lu(maitre).critEntriesSuffered?.length]).toEqual([1, 1]);
});

it('Dégradation : la bête suivie, loin du groupe engagé, meurt à son terme (LDB 49 l.20)', () => {
  const { bete, maitre } = sorcier(ARMURE);
  const cat = g().catalogue;
  banc.setState({ possessions: [{ ...possession(), corps: { ...possession().corps!, groups: ['bete'], fate: 0 } as never }] });
  applyCast(g, banc.setState, PASSE, lu(maitre), [lu(bete)], effectiveSpellOf({ spellId: 'degradation', effetAuChoix: 'animal' } as never, lu(maitre), cat)!,
    { cast: true, roll: 42, target: 80, sl: drFixe(8), isCritical: false, isFumble: false, niRequired: 0 }, false);
  draineCascade(g, 60, undefined, (e) => (e.options?.some((o) => o.key === 'animal') ? 'animal' : undefined));
  g().avancerLHorloge(3 * 24 * 60);
  expect([possession().destroyed, !!lu(maitre).dead]).toEqual([true, false]);
});

describe('dissiper hors combat (LDB 46 l.158-162)', () => {
  it('le Sort que la bête porte, par elle ou par son maître', () => {
    const { bete, maitre } = sorcier(ARMURE);
    for (const qui of [bete, maitre]) {
      banc.setState({ party: g().party.map((h) => ({ ...h, characteristics: { ...h.characteristics, intelligence: 60 }, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }] as Combatant['skills'] })) });
      g().incanterLeSort(bete, ARMURE);
      expect(jouer(12).cast).toBe(true);
      expect(lu(bete).activeEffects!.some((e) => e.spell?.spellId === ARMURE)).toBe(true);
      g().dissiperLeSort(qui, ARMURE, bete);
      expect(g().refus).toBeNull();
      etape(2);
      expect((lu(bete).activeEffects ?? []).some((e) => e.spell?.spellId === ARMURE), qui).toBe(false);
      expect((possession().corps!.activeEffects ?? []).length).toBe(0);
    }
  });
});

describe('qui n’agit pas', () => {
  it('laissée à un lieu ou morte : ni geste ni étape', () => {
    const { bete } = sorcier(ARMURE);
    const p = possession();
    for (const patch of [{ location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } }, { destroyed: true }, { corps: undefined }]) {
      banc.setState({ possessions: [{ ...p, ...patch } as Bete] });
      expect(actorIn(g(), bete)).toBeUndefined();
      g().incanterLeSort(bete, ARMURE);
      g().focaliserLeSort(bete, ARMURE);
      g().dissiperLeSort(bete, ARMURE, bete);
      expect([incantationEnCours(g()), g().pendingCascade]).toEqual([null, null]);
      expect(gesteDIncantation(g(), bete, ARMURE)).toBeNull();
    }
  });

  it('en coop, le seul siège du maître', () => {
    const { bete, maitre } = sorcier(ARMURE);
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Maître' }, roomCode: 'ABCDEF', ownership: { [maitre]: 1 }, slots: [1, 0, 0, 0] } });
    for (const verbe of ['incanterLeSort', 'focaliserLeSort', 'dissiperLeSort'])
      expect([0, 1].filter((siege) => intentAllowedFor(g(), siege, verbe, [bete, ARMURE, bete])), verbe).toEqual([1]);
  });
});

it('le groupe reste le groupe ; des PX du groupe, la bête n’a que la moitié de la part de son maître (LDB 75 l.11)', () => {
  const { bete, maitre } = sorcier(ARMURE);
  expect(acteursEnJeu(g()).map((c) => c.id)).toEqual([maitre, bete]);
  expect(groupeEnJeu(g()).map((c) => c.id)).toEqual([maitre]);
  expect(membresDeLaCompagnieDuGroupe(g()).map((c) => c.id)).toEqual([maitre]);
  const xp = possession().corps!.xp;
  const avant = g().party[0].xp!;
  applyEffects(g, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] }]);
  expect(g().party[0].xp).toBe(avant + 10);
  expect(possession().corps!.xp).toBe(xp! + 5);
});

it('la potion qu’un familier créé tient en son sac ne le soigne pas : son usage est refusé, elle y reste (VDM 13 l.548)', () => {
  const { bete } = sorcier(ARMURE);
  const potion = collectionDuCatalogue('trappings', g().catalogue).find((t) => t.id === 'potion-de-guerison')!;
  banc.setState({ possessions: [{ ...possession(), items: [{ uid: 'fiole', trappingId: potion.id, label: potion.label, qty: 1, enc: 0, qualities: [] } as never] }] });
  g().utiliserLObjet('fiole');
  expect(g().refus?.raison).toMatchObject({ motif: 'consommableSansObjet' });
  expect([bete, possession().items]).toHaveLength(2);
});

describe('les Rituels d’un lanceur du Chaos (VDM 02 l.381, l.499)', () => {
  const chaos = { kind: 'chaos', spec: 'tzeentch' } as const;
  it('« N’importe quel Domaine » et les Sorts d’Arcane communs, rien d’autre des Arcanes', () => {
    const cat = g().catalogue;
    const arcanes = collectionDuCatalogue('spells', cat).filter((s) => s.famille === 'arcane');
    const ouverts = arcanes.filter((s) => talentOuvre(chaos, s, cat));
    expect(ouverts.filter((s) => !s.commun).map((s) => s.id).sort()).toEqual(['art-de-la-malediction', 'creer-un-fabrique', 'creer-un-familier', 'creer-une-propriete-de-pierre-gardienne', 'graver-une-pierre-d-ogham', 'lever-une-malediction', 'lien-spirituel']);
    expect(ouverts.filter((s) => !s.commun).every((s) => s.isRitual && s.ritual?.domains?.length === 0)).toBe(true);
    expect(ouverts.filter((s) => s.commun)).toHaveLength(arcanes.filter((s) => s.commun).length);
    expect(arcanes.filter((s) => s.isRitual && arcaneDomainsOf(s, cat) !== null).some((s) => talentOuvre(chaos, s, cat))).toBe(false);
  });

  it('s’apprend à ses PX imprimés, réduits pour qui la rubrique Type nomme', () => {
    const cat = g().catalogue;
    const c = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Chaos', seed: 1 }, cat), spells: [], talents: [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }] };
    const sort = (id: string) => entreeDe('spells', id, cat)!;
    expect(verdictApprentissage(c, sort('creer-un-familier'), cat)).toBe('eligible');
    expect([prixDuSort(c, sort('creer-un-familier'), [], cat), prixDuSort(c, sort('art-de-la-malediction'), [], cat)]).toEqual([250, 100]);
  });
});
