/**
 * Les Dégâts d'une manœuvre qui est une attaque subissent les défenses de tout coup : l'objet qui absorbe, le premier coup
 * amorti, le Martyr ; doubler un Bonus d'Endurance que le coup ignore ne retranche rien. Le Martyr vaut pour tout Dégât, d'où qu'il vienne. ACE 33 l.89 ; LDB 46 l.104 ; ADE II 21 l.479 ; LSS 42 l.65 ; LDB 43 l.107 ; CRB 067 l.288 ; LDB 13 l.159 ; LDB 85 l.98, l.170 ; CRB 025 l.25 ; LDB 43 l.115 ; LDB 85 l.138 ; LDB 15 l.80 ; CRB 037 l.45 ; LDB 16 l.72, l.84 ; #7907, #7911
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { hasActiveFlag } from '../engine/activeFlags';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { spellOps } from '../engine/flowCore';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { exposureFailureRank } from '../engine/exposure';
import { nomDe } from '../engine/nom';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { texteRedige } from '../hote/journal.testkit';
import { t } from '../i18n';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { resolveManeuver } from './combatManeuvers';
import { PASSE } from './laissezPasser.testkit';
import { priseDeLaTraversee, prisesDuRound, type BattleZone } from './monde/zones';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { applyEffects } from './effets/effets';
import { applyLeafOps } from './effets/ops';
import { MAIN_RENDUE } from './effets/marche';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { runCombatHooks } from './combatHooks';
import { jouerLaPriseDeZone } from './combat/testsSubis';
import { chargerLaSave, snapshotSave } from './persistance/save';
import type { SpellData } from '../data';
import { sortDeTest } from './sortDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const AJOUTS: Parameters<typeof catalogueAvec>[0] = {
  'trappings.json': [{
    id: 'opale-de-test', type: 'trappings', label: 'Opale', accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null,
    source: { book: 'livre-du-banc', page: 1 }, passive: [{ op: 'mitigateIncoming', mode: 'blessures', dice: { n: 1, sides: 10 } }], recharge: { heures: 24 },
  }],
};
const CAT: Catalogue = catalogueAvec(AJOUTS, { coeur: '4e', regles: SANS_DEROUTE });
const CAT_5E: Catalogue = catalogueAvec(AJOUTS, { coeur: '5e', regles: SANS_DEROUTE });

const PB = 60;
const INDICE = 12;
/** Les Dégâts du Souffle : son Indice, +1 par DR du Test opposé, de 5 contre −9. LDB 85 l.35, l.318 */
const TOUCHE = INDICE + 14;
const BE = 3;
const BE_DU_PRETRE = 4;
const corps = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = { id }): Combatant => combattantDeTest({
  camp: 'groupe', label: id, pos: { x, y: 5 }, wounds: blessuresDeBase(PB), fate: 0, items: [], important: true,
  characteristics: { endurance: BE * 10, force: 30, agilite: 1, 'capacite-de-tir': 60, initiative: 60 }, ...over, id,
});
const amorti = (c: Combatant): Combatant => {
  applyOps(c, [{ op: 'premierCoupAmorti', durationHours: 2 }], { idNeuf: idsDeTest, auteurId: c.id, catalogue: CAT, now: 0 });
  return c;
};
const opale = (c: Combatant): Combatant => {
  poserLInventaire(c, [{ ...itemFromTrappingById('opale-de-test', idsDeTest, undefined, undefined, CAT)!, uid: 'opale', equipped: true }]);
  recomputeLoadout(c, CAT);
  return c;
};
const pretre = (sociabilite = 20): Combatant => corps('pretre', 25, { id: 'pretre', characteristics: { endurance: BE_DU_PRETRE * 10, sociabilite } });
/** `c` sous le Miracle Martyr du prêtre, tel que l'écrit le cœur de `cat`. */
const garde = (c: Combatant, cat: Catalogue = CAT, par: Combatant = pretre()): Combatant => {
  applyOps(c, spellOps(entreeDe('spells', 'martyr', cat)!.effects, 'target'), { idNeuf: idsDeTest, caster: par, auteurId: par.id, source: { kind: 'sort', id: 'martyr' }, defaultDurationRounds: 4, catalogue: cat, now: 0 });
  return c;
};

function monter(combatants: Combatant[], catalogue: Catalogue = CAT): Banc {
  const banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const order = combatants.map((c) => c.id);
  const turn = combatants.findIndex((c) => c.camp === 'groupe'); // le tour d’un héros : l’IA n’y souffle pas d’elle-même
  banc.setState({
    mode: 'battle', scene: emptyScene('s', 30, 12), party: combatants.filter((c) => c.camp === 'groupe'), facing: {}, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], gameTime: 720,
    battle: { combatants, order, baseOrder: order, turn, round: 1, acted: false, action: null, movementUsed: 0, movedPreAction: false, reachable: new Map(), selectedSpellId: null, log: [], zones: [], over: null } as never,
  });
  return banc;
}
const relu = (b: Banc, id: string): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const perdues = (b: Banc, id: string): number => relu(b, id).wounds.max - relu(b, id).wounds.current;
const amortiReste = (b: Banc, id: string): boolean => hasActiveFlag(relu(b, id), 'premierCoupAmorti');
const servie = (b: Banc, id: string): boolean => relu(b, id).items![0].usagesDePouvoir !== undefined;
const sonne = (b: Banc, id: string): boolean => relu(b, id).conditions.some((c) => c.id === 'sonne');

const JET = { roll: 10, target: 90, base: 90, success: true, sl: drFixe(5), isDouble: false, isCritical: false, isFumble: false } as never;
const cracheur = (arg?: string, over: Partial<Combatant> = {}): Combatant => corps('l', 5, { id: 'l', camp: 'ennemis', ...over, traits: [{ id: 'souffle', value: INDICE, ...(arg ? { arg } : {}) }] });
/** `l` souffle sur `v` ; chaque dé d'objet tombe à `objet`, chaque sauvegarde à `sauvegarde`, tout Test est raté ; rend le genre des étapes jouées. */
function souffler(b: Banc, { objet = 4, sauvegarde = 1 } = {}): string[] {
  const { catalogue } = b.getState();
  const a = attaqueDeCle(relu(b, 'l').traits!, 'souffle', catalogue)!;
  resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), a.def, a.indice, JET, 0, relu(b, 'v'));
  return drainer(b, { objet, sauvegarde });
}
function drainer(b: Banc, { objet = 4, sauvegarde = 1, face }: { objet?: number; sauvegarde?: number; face?: number } = {}): string[] {
  const poser: PoseDe = (e) => (e.kind === 'absorption' ? objet : e.kind === 'sauvegarde' ? sauvegarde : e.de ? face ?? e.de.spec.n * e.de.spec.sides : 99);
  return draineEtapes(b.getState, 60, poser).map((e) => e.kind);
}
const INCANTATION: CastResult = { cast: true, roll: 21, target: 90, sl: drFixe(4), isCritical: false, isFumble: false };
/** `l` joue la manœuvre `id` sur `v`, son d10 de Dégâts posé à 10. */
function manoeuvrer(b: Banc, id: string, jet: typeof JET | null): string[] {
  resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), entreeDe('maneuvers', id, b.getState().catalogue)!, 0, jet, 0, relu(b, 'v'));
  return drainer(b);
}

describe('le premier coup amorti (LSS 42 l.65)', () => {
  it('retranche une seconde fois le Bonus d’Endurance d’un Souffle, une seule fois', () => {
    const b = monter([cracheur(), amorti(corps('v', 8))]);
    souffler(b);
    expect([perdues(b, 'v'), amortiReste(b, 'v')]).toEqual([TOUCHE - 2 * BE, false]);
    souffler(b);
    expect(perdues(b, 'v')).toBe(TOUCHE - 2 * BE + TOUCHE - BE);
  });

  it('laisse une Blessure au moins (LDB 13 l.159)', () => {
    const b = monter([cracheur(), amorti(corps('v', 8, { id: 'v', characteristics: { endurance: 130, agilite: 1 } }))]);
    souffler(b);
    expect(perdues(b, 'v')).toBe(1);
  });

  it('dans une zone, ne vaut que pour la cible qui le porte', () => {
    const b = monter([cracheur(), amorti(corps('v', 8)), corps('w', 9)]);
    souffler(b);
    expect([perdues(b, 'v'), perdues(b, 'w')]).toEqual([TOUCHE - 2 * BE, TOUCHE - BE]);
  });

  it('ne retranche rien d’une attaque qui ignore le Bonus d’Endurance, et se consomme', () => {
    const etreindre = (v: Combatant): [number, boolean] => {
      const b = monter([corps('l', 5, { id: 'l', camp: 'ennemis' }), v]);
      b.getState().ensemencerLeTirage(7);
      manoeuvrer(b, 'etreinte-glaciale', JET);
      return [perdues(b, 'v'), amortiReste(b, 'v')];
    };
    const [nues] = etreindre(corps('v', 6));
    expect(nues).toBeGreaterThanOrEqual(10);
    expect(etreindre(amorti(corps('v', 6)))).toEqual([nues, false]);
  });
});

describe('l’objet qui absorbe (ADE II 21 l.479)', () => {
  it('ouvre son dé au porteur avant tout effet du Souffle', () => {
    const b = monter([cracheur('electrique'), opale(corps('v', 8))]);
    const a = attaqueDeCle(relu(b, 'l').traits!, 'souffle', CAT)!;
    resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), a.def, a.indice, JET, 0, relu(b, 'v'));
    const enCours = () => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
    for (let n = 0; n < 9 && enCours() && enCours()!.kind !== 'absorption'; n++) avanceEtapeCascade(b.getState, () => 99);
    expect(enCours()).toMatchObject({ kind: 'absorption', actorId: 'v' });
    expect([perdues(b, 'v'), sonne(b, 'v')]).toEqual([0, false]);
  });

  it('un héros : le dé retranché, l’État subi, l’objet servi une fois', () => {
    const b = monter([cracheur('electrique'), opale(corps('v', 8))]);
    expect(souffler(b).filter((k) => k === 'absorption')).toHaveLength(1);
    expect([perdues(b, 'v'), sonne(b, 'v'), servie(b, 'v')]).toEqual([TOUCHE - BE - 4, true, true]);
    expect(souffler(b)).not.toContain('absorption');
    expect(perdues(b, 'v')).toBe(2 * (TOUCHE - BE) - 4);
  });

  it('un ennemi : le même dé, tiré sans fenêtre, une seule fois', () => {
    const b = monter([cracheur('electrique', { camp: 'groupe' }), opale(corps('v', 8, { id: 'v', camp: 'ennemis' }))]);
    expect(souffler(b)).not.toContain('absorption');
    expect([sonne(b, 'v'), servie(b, 'v')]).toEqual([true, true]);
    souffler(b);
    const entrees = b.getState().battle!.log.map((l) => l.entree);
    const touches = entrees.flatMap((e) => (e.sorte === 'opposition' ? [INDICE + e.attaquant.dr - e.defenseur.dr - BE] : []));
    const absorbees = entrees.flatMap((e) => (e.sorte === 'de' ? [e.total] : []));
    expect([touches.length, absorbees.length]).toEqual([2, 1]);
    expect(perdues(b, 'v')).toBe(touches[0] + touches[1] - absorbees[0]);
  });

  it('s’ajoute à l’amorti', () => {
    const b = monter([cracheur(), amorti(opale(corps('v', 8)))]);
    souffler(b);
    expect(perdues(b, 'v')).toBe(TOUCHE - 2 * BE - 4);
  });

  it('attend le Destin gardé, sans le redemander (CRB 025 l.25)', () => {
    const b = monter([cracheur(), opale(corps('v', 8, { id: 'v', fate: 1 }))], CAT_5E);
    expect(souffler(b)).not.toContain('absorption');
    b.getState().fenetreChoisir('destin', 'issue', 'accepter');
    expect(drainer(b)).toEqual(['absorption']);
    expect(b.getState().pendingFateSave).toBeNull();
    expect(perdues(b, 'v')).toBe(TOUCHE - BE - 4);
  });
});

describe('le Martyr (LDB 43 l.107)', () => {
  it('le prêtre reçoit le Souffle, son Bonus d’Endurance doublé ; la cible garde l’État, son amorti et son objet', () => {
    const b = monter([cracheur('electrique'), garde(amorti(opale(corps('v', 8)))), pretre()]);
    expect(souffler(b)).not.toContain('absorption');
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([TOUCHE - 2 * BE_DU_PRETRE, 0]);
    expect([sonne(b, 'v'), sonne(b, 'pretre'), amortiReste(b, 'v'), servie(b, 'v')]).toEqual([true, false, true, false]);
    const dites = [...b.getState().battle!.log.map((l) => l.entree), ...b.getState().journal].map(texteRedige).join('\n');
    expect(dites).toContain(t('cf.martyrEncaisse', { priest: nomDe(relu(b, 'pretre')), name: nomDe(relu(b, 'v')) }));
  });

  it('la perte de Blessures d’une manœuvre reste à la cible, avec ses défenses (LDB 85 l.138)', () => {
    const b = monter([corps('l', 5, { id: 'l', camp: 'ennemis' }), garde(amorti(opale(corps('v', 6)))), pretre()]);
    expect(manoeuvrer(b, 'etreinte-glaciale', JET)).toContain('absorption');
    expect([perdues(b, 'pretre'), perdues(b, 'v') >= 6, amortiReste(b, 'v'), servie(b, 'v')]).toEqual([0, true, false, true]);
  });

  it('le prêtre reçoit aussi les Dégâts d’une manœuvre qui n’est pas une attaque ; la cible garde son amorti et son objet', () => {
    const b = monter([corps('l', 5, { id: 'l', camp: 'ennemis', characteristics: { initiative: 10 } }), garde(amorti(opale(corps('v', 7)))), pretre()]);
    expect(manoeuvrer(b, 'hurlement-fantomatique', null)).not.toContain('absorption');
    expect([perdues(b, 'pretre'), perdues(b, 'v'), amortiReste(b, 'v'), servie(b, 'v')]).toEqual([10, 0, true, false]);
  });

  it.each([['blessée par le Souffle', false, true], ['gardée : 0 Blessure', true, false]] as const)('l’effet d’une cible blessée, cible %s', (_nom, gardee, endormie) => {
    const v = corps('v', 8);
    const b = monter([cracheur('soporifique'), gardee ? garde(v) : v, pretre()]);
    souffler(b);
    expect(!!relu(b, 'v').traits?.some((x) => x.id === 'stupide')).toBe(endormie);
  });
});

describe('hors d’un coup reçu, rien ne se consomme', () => {
  it('la manœuvre sauvée (LDB 85 l.98)', () => {
    const v = amorti(opale(corps('v', 8, { id: 'v', traits: [{ id: 'demoniaque', value: 8 }] })));
    const b = monter([cracheur(), v]);
    expect(souffler(b, { sauvegarde: 8 })).not.toContain('absorption');
    expect([perdues(b, 'v'), amortiReste(b, 'v'), servie(b, 'v')]).toEqual([0, true, false]);
  });

  it('la manœuvre qui n’est pas une attaque blesse sa cible (LDB 85 l.170)', () => {
    const b = monter([corps('l', 5, { id: 'l', camp: 'ennemis' }), amorti(opale(corps('v', 7)))]);
    expect(manoeuvrer(b, 'hurlement-fantomatique', null)).not.toContain('absorption');
    expect([perdues(b, 'v'), amortiReste(b, 'v'), servie(b, 'v')]).toEqual([10, true, false]);
  });
});

describe('un coup qui ignore le Bonus d’Endurance (ACE 33 l.89 ; LDB 46 l.104)', () => {
  const lame = (ignoreBE: boolean) => ({
    label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 8 }, qualities: [], uid: 'lame', ...(ignoreBE ? { passive: [{ op: 'armourPierce', amount: 0, ignoreBE }] } : {}),
  }) as unknown as Weapon;
  const trait = (ignoreBE: boolean) => sortDeTest('trait-de-fixture', { missile: true, damage: 12, ignoreBE }) as SpellData;
  const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 43, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
  const coups: Record<string, (b: Banc, ignoreBE: boolean) => void> = {
    arme: (b, ignoreBE) => {
      const [l, v, arme] = [relu(b, 'l'), relu(b, 'v'), lame(ignoreBE)];
      applyAttackResult(b.getState, b.setState, l, v, arme, toucheAuJetPose(l, v, arme, jet, 2, { deFace: false }, false), { suite: { passe: PASSE } });
    },
    Projectile: (b, ignoreBE) => {
      const [l, v, sort] = [relu(b, 'l'), relu(b, 'v'), trait(ignoreBE)];
      applyCast(b.getState, b.setState, PASSE, l, [v], sort, evaluateMissile(l, v, sort, INCANTATION, undefined, 0, b.getState().catalogue), true, undefined, undefined);
    },
    manœuvre: (b) => { souffler(b); },
  };
  const subir = (nom: string, ignoreBE: boolean, v: Combatant, cat: Catalogue = CAT, sociabilite: number | undefined = undefined): Banc => {
    const b = monter([nom === 'manœuvre' ? cracheur(undefined, { camp: 'groupe' }) : corps('l', 7, { id: 'l', camp: 'ennemis' }), v, pretre(sociabilite)], cat);
    coups[nom]!(b, ignoreBE);
    drainer(b);
    return b;
  };

  it.each([['arme', true, 0], ['arme', false, BE], ['Projectile', true, 0], ['Projectile', false, BE]] as const)('%s, ignoré : %s, l’amorti retranche %i et se consomme', (nom, ignoreBE, enMoins) => {
    const nu = perdues(subir(nom, ignoreBE, corps('v', 8)), 'v');
    const b = subir(nom, ignoreBE, amorti(corps('v', 8)));
    expect(nu).toBeGreaterThan(2 * BE);
    expect([perdues(b, 'v'), amortiReste(b, 'v')]).toEqual([nu - enMoins, false]);
  });

  it.each([['arme', true, 0], ['arme', false, 2 * BE_DU_PRETRE - BE], ['Projectile', true, 0], ['Projectile', false, 2 * BE_DU_PRETRE - BE]] as const)('%s, ignoré : %s, le prêtre du Martyr reçoit %i de moins que la cible', (nom, ignoreBE, enMoins) => {
    const nu = perdues(subir(nom, ignoreBE, corps('v', 8)), 'v');
    const b = subir(nom, ignoreBE, garde(corps('v', 8)));
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([nu - enMoins, 0]);
  });

  it.each([
    ['4e', 'arme', 60, BE_DU_PRETRE], ['4e', 'Projectile', 60, BE_DU_PRETRE], ['4e', 'manœuvre', 60, BE_DU_PRETRE],
    ['5e', 'arme', 20, 2], ['5e', 'Projectile', 20, 2], ['5e', 'manœuvre', 20, 2], ['5e', 'manœuvre', 0, 0],
  ] as const)('%s, %s, Sociabilité du prêtre %i : son Bonus d’Endurance gagne %i (LDB 43 l.107 ; CRB 067 l.288)', (coeur, nom, sociabilite, ajout) => {
    const cat = coeur === '4e' ? CAT : CAT_5E;
    const v = (): Combatant => corps('v', 8, { id: 'v', camp: 'ennemis' });
    const nu = perdues(subir(nom, false, v(), cat), 'v');
    const b = subir(nom, false, garde(v(), cat), cat, sociabilite);
    expect(nu + BE).toBeGreaterThan(BE_DU_PRETRE + ajout);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([nu + BE - BE_DU_PRETRE - ajout, 0]);
  });

  const PLATES = 2;
  const enPlates = (c: Combatant): Combatant => {
    poserLInventaire(c, ['plastron', 'brassards', 'jambieres-d-acier', 'heaume'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, equipped: true })));
    recomputeLoadout(c, CAT);
    return c;
  };
  const resistant = (c: Combatant): Combatant => ({ ...c, traits: [{ id: 'resistance-a-la-magie', value: 2 }] });
  const nu = (c: Combatant): Combatant => c;
  const DEGATS = 12 + 4 + 3;
  it.each([
    ['sans Domaine, prêtre en plates', undefined, nu, enPlates, DEGATS - PLATES],
    ['Cieux, prêtre en plates', 'cieux', nu, enPlates, DEGATS],
    ['Métal, prêtre en plates', 'metal', nu, enPlates, DEGATS],
    ['Métal, cible en plates', 'metal', enPlates, nu, DEGATS + PLATES],
    ['Résistance de la cible', undefined, resistant, nu, DEGATS - 2],
    ['Résistance du prêtre', undefined, nu, resistant, DEGATS],
  ] as const)('Martyr, %s : les Dégâts de la cible, réduits par le prêtre selon le Projectile (LDB 43 l.107 ; LDB 48 l.106, l.397)', (_, domaine, surLaCible, surLePretre, degats) => {
    const sort = { ...trait(false), domain: domaine && { id: domaine } } as SpellData;
    const b = monter([corps('l', 7, { id: 'l', camp: 'ennemis', characteristics: { 'force-mentale': 30 } }), garde(surLaCible(corps('v', 8))), surLePretre(pretre())]);
    applyCast(b.getState, b.setState, PASSE, relu(b, 'l'), [relu(b, 'v')], sort, evaluateMissile(relu(b, 'l'), relu(b, 'v'), sort, INCANTATION, undefined, 0, CAT), true, undefined, undefined);
    drainer(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([degats - 2 * BE_DU_PRETRE, 0]);
  });
});

describe('le Martyr, pour tout Dégât (LDB 43 l.107 ; CRB 067 l.288)', () => {
  const DEGATS = 20;
  const degats = (over: object = {}): GameOp => ({ op: 'wounds', amount: DEGATS, ignoreTB: false, ignoreAP: true, ...over }) as GameOp;
  const CHUTE: GameOp = { op: 'fall', hauteur: { metres: 4 } } as GameOp;
  const ennemi = (): Combatant => corps('l', 5, { id: 'l', camp: 'ennemis' });
  const appliquer = (b: Banc, ops: GameOp[]) => applyLeafOps(b.getState, b.setState, relu(b, 'v'), { type: 'ops', on: 'target', ops }, { idNeuf: idsDeTest, auteurId: null });
  const incanter = (b: Banc, id: string): string[] => {
    applyCast(b.getState, b.setState, PASSE, relu(b, 'l'), [relu(b, 'v')], entreeDe('spells', id, b.getState().catalogue)!, INCANTATION, false);
    return drainer(b);
  };
  const dites = (b: Banc): string => [...b.getState().battle!.log.map((e) => e.entree), ...b.getState().journal].map(texteRedige).join('\n');
  const encaisse = (b: Banc): string => t('cf.martyrEncaisse', { priest: nomDe(relu(b, 'pretre')), name: nomDe(relu(b, 'v')) });
  const finDuRound = (b: Banc, face?: number): void => {
    runCombatHooks('onRoundEnd', { get: b.getState, set: b.setState, battle: b.getState().battle!, sink: () => {} } as never);
    drainer(b, { face });
  };
  const affliger = (c: Combatant, id: string): Combatant => {
    applyOps(c, [{ op: 'condition', id: { id } } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, now: 0 });
    return c;
  };
  const couche = (b: Banc, id: string): boolean => relu(b, id).conditions.some((c) => c.id === 'a-terre');
  const recu = (n: number, ajout: number = BE_DU_PRETRE): number => n - BE_DU_PRETRE - ajout;

  it.each([
    ['poing-de-la-vengeance', '4e', CAT, recu(10 + 3)],
    ['poing-de-la-vengeance', '5e', CAT_5E, recu(10 + 3, 2)],
    ['comete-a-deux-queues', '4e', CAT, 10 + 4],
  ] as const)('le Miracle %s, %s', (id, _coeur, cat, attendu) => {
    const l = corps('l', 5, { id: 'l', camp: 'ennemis', characteristics: { 'force-mentale': 30 } });
    const b = monter([l, garde(corps('v', 8), cat), pretre()], cat);
    incanter(b, id);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([attendu, 0]);
    expect(dites(b)).toContain(encaisse(b));
  });

  it('un Sort qui fait perdre des Blessures les prend à la cible (LDB 42 l.78)', () => {
    const b = monter([ennemi(), garde(corps('v', 8, { id: 'v', traits: [{ id: 'mort-vivant' }] })), pretre()]);
    incanter(b, 'aneantir-les-morts-vivants');
    expect([perdues(b, 'pretre'), perdues(b, 'v') > 0]).toEqual([0, true]);
  });

  it.each([['4e', CAT, 12 + 10 - 2 * BE_DU_PRETRE], ['5e', CAT_5E, 12 - BE_DU_PRETRE - 2]] as const)('la chute de 4 m, %s : ni la cible ni le prêtre n’en subit la suite', (_coeur, cat, attendu) => {
    const tomber = (v: Combatant): [Banc, string[], string] => {
      const b = monter([v, pretre()], cat);
      const lignes = appliquer(b, [CHUTE]);
      const etapes = drainer(b);
      return [b, etapes, [lignes === MAIN_RENDUE ? '' : lignes.map(texteRedige).join('\n'), dites(b)].join('\n')];
    };
    const [nue, suite] = tomber(corps('v', 8));
    expect([perdues(nue, 'v') > BE, couche(nue, 'v') || suite.includes('testDeclenche')]).toEqual([true, true]);
    const [b, etapes, journal] = tomber(garde(corps('v', 8), cat));
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([attendu, 0]);
    expect([couche(b, 'v'), couche(b, 'pretre'), etapes.includes('testDeclenche')]).toEqual([false, false, false]);
    expect(journal).toContain(encaisse(b));
  });

  it.each([['en-flammes', 10 - 2 * BE_DU_PRETRE, 0], ['empoisonne', 0, 1]] as const)('en fin de Round, l’État %s : %i au prêtre, %i à la cible (LDB 16 l.72, l.84)', (etat, auPretre, aLaCible) => {
    const b = monter([garde(affliger(corps('v', 8), etat)), pretre()]);
    finDuRound(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([auPretre, aLaCible]);
  });

  const enFeu = (c: Combatant): Combatant => affliger(c, 'en-flammes');
  const FEU_AU_PRETRE = 10 - BE_DU_PRETRE - 2;
  it.each([
    ['un gardé puis le prêtre en feu', () => [garde(enFeu(corps('v', 8)), CAT_5E), enFeu(pretre())], [FEU_AU_PRETRE + 10 - BE_DU_PRETRE, 0]],
    ['le prêtre puis un gardé en feu', () => [enFeu(pretre()), garde(enFeu(corps('v', 8)), CAT_5E)], [FEU_AU_PRETRE + 10 - BE_DU_PRETRE, 0]],
    ['deux gardés en feu', () => [garde(enFeu(corps('v', 8)), CAT_5E), garde(enFeu(corps('w', 9)), CAT_5E), pretre()], [2 * FEU_AU_PRETRE, 0]],
    ['un gardé en feu puis empoisonné', () => [garde(affliger(enFeu(corps('v', 8)), 'empoisonne'), CAT_5E), pretre()], [FEU_AU_PRETRE - 1, 1]],
    ['un gardé empoisonné puis en feu', () => [garde(enFeu(affliger(corps('v', 8), 'empoisonne')), CAT_5E), pretre()], [FEU_AU_PRETRE - 1, 1]],
  ] as const)('5e, %s : les États de chacun comptent à part, ceux d’un même porteur ne s’ajoutent pas (CRB 042 l.13)', (_nom, combattants, attendu) => {
    const b = monter(combattants(), CAT_5E);
    finDuRound(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual(attendu);
  });

  it.each([[5, 0], [6, 0], [7, 1]] as const)('5e, En flammes, dé à %i : %i Blessure, sans plancher (LDB 43 l.107 ; CRB 036 l.48)', (face, attendu) => {
    const b = monter([garde(enFeu(corps('v', 8)), CAT_5E), pretre()], CAT_5E);
    finDuRound(b, face);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([attendu, 0]);
  });

  it.each([['4e', CAT, 1, 3], ['5e', CAT_5E, 2, undefined]] as const)('%s, une chute que son Bonus d’Endurance absorbe ne blesse pas le prêtre (LDB 15 l.80 ; CRB 037 l.45)', (_coeur, cat, metres, face) => {
    const b = monter([garde(corps('v', 8), cat), pretre()], cat);
    appliquer(b, [{ op: 'fall', hauteur: { metres } } as GameOp]);
    drainer(b, { face });
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([0, 0]);
  });

  it.each([['4e', CAT, recu(10)], ['5e', CAT_5E, recu(10, 2)]] as const)('%s, le troisième échec d’Exposition que l’aura d’une créature impose en combat (LDB 18 l.332 ; CRB 037 l.57)', (_coeur, cat, attendu) => {
    const b = monter([garde(corps('v', 8), cat), pretre()], cat);
    for (const rang of [1, 2, 3]) {
      expect(exposureFailureRank(relu(b, 'v'), 'froid', CAT)).toBe(rang);
      appliquer(b, [{ op: 'echecDExposition', volet: 'froid' }]);
      drainer(b);
    }
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([attendu, 0]);
    appliquer(b, [{ op: 'wounds', amount: 5 } as GameOp, { op: 'heal', amount: 9, perdues: 'froid' } as GameOp]);
    expect(perdues(b, 'v'), 'le froid ne lui a rien coûté (MSRC 10 l.115)').toBe(5);
  });

  it.each([
    ['4e', 'la Faim', CAT, 'inflictHunger', recu(10)], ['4e', 'la Soif', CAT, 'inflictThirst', recu(10)],
    ['5e', 'la Faim', CAT_5E, 'inflictHunger', recu(10, 2)], ['5e', 'la Soif', CAT_5E, 'inflictThirst', recu(10, 2)],
  ] as const)('%s, %s que l’aventure impose (LDB 18 l.338, l.340 ; CRB 037 l.65-67)', (_coeur, _nom, cat, type, attendu) => {
    const b = monter([garde(corps('v', 8), cat), pretre()], cat);
    applyEffects(b.getState, b.setState, [{ type, target: 'heros', heroId: 'v', jours: 2 }]);
    drainer(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([attendu, 0]);
  });

  it('le troisième échec du Test d’Exposition que l’aventure impose (LDB 18 l.328)', () => {
    const b = monter([garde(corps('v', 8)), pretre()]);
    applyEffects(b.getState, b.setState, [{ type: 'exposureNight', kind: 'chaleur', count: 3, target: 'heros', heroId: 'v' }]);
    drainer(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([recu(10), 0]);
  });

  it('5e, la Soif d’une cible déjà à 0 Blessure : la perte du prêtre ne compte pas ses jours (CRB 037 l.65)', () => {
    const v = garde(corps('v', 8, { id: 'v', wounds: { ...blessuresDeBase(PB), current: 0 } }), CAT_5E);
    const b = monter([v, pretre()], CAT_5E);
    applyEffects(b.getState, b.setState, [{ type: 'inflictThirst', target: 'heros', heroId: 'v', jours: 2 }]);
    drainer(b);
    expect([perdues(b, 'pretre'), relu(b, 'v').thirst?.joursAvantMort]).toEqual([recu(10, 2), undefined]);
  });

  it.each([['l', false], [null, false], ['l', true], [null, true]] as const)('la touche d’une op, d’auteur %s, cible gardée : %s, dit les Blessures de la cible', (auteurId, gardee) => {
    const b = monter([ennemi(), gardee ? garde(corps('v', 8)) : corps('v', 8), pretre()]);
    const arme = { label: 'Chaudière', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [], uid: 'chaudiere' } as unknown as Weapon;
    const ctx: OpsCtx = { idNeuf: idsDeTest, auteurId, catalogue: CAT, weapon: arme, location: 'corps', ...crochetsDeBlessure(b.getState, b.setState) };
    applyOps(relu(b, 'v'), [degats({ weaponHit: true })], ctx);
    const n = gardee ? 0 : DEGATS - BE;
    expect([ctx.blessuresRecues, ctx.woundsDealt, perdues(b, 'v'), perdues(b, 'pretre')]).toEqual([n, n, n, gardee ? recu(DEGATS) : 0]);
  });

  it('l’effet récurrent que porte la cible', () => {
    const v = garde(corps('v', 8));
    applyOps(v, [{ op: 'perRound', ops: [degats()] } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, now: 0, defaultDurationRounds: 3 });
    const b = monter([v, pretre()]);
    finDuRound(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([recu(DEGATS), 0]);
  });

  it('la zone, où le prêtre reçoit aussi son dû, et sa traversée', () => {
    const zone = { label: 'Fosse', tiles: [{ x: 8, y: 5 }, { x: 25, y: 5 }], duration: { scale: 'permanent' }, onCross: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [degats()] } }, perRound: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [degats()] } } } as BattleZone;
    const b = monter([garde(corps('v', 8)), pretre()]);
    for (const prise of prisesDuRound(zone, b.getState().battle!.combatants, null, CAT)) jouerLaPriseDeZone(b.getState, b.setState, prise);
    drainer(b);
    const duRound = recu(DEGATS) + DEGATS - BE_DU_PRETRE;
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([duRound, 0]);
    jouerLaPriseDeZone(b.getState, b.setState, priseDeLaTraversee(zone, relu(b, 'v'), [{ x: 8, y: 5 }], () => undefined, null, CAT)!);
    drainer(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([duRound + recu(DEGATS), 0]);
  });

  it('les défenses de la cible ne valent que pour la perte qui lui reste', () => {
    const b = monter([garde(corps('v', 8)), pretre()]);
    applyLeafOps(b.getState, b.setState, relu(b, 'v'), { type: 'ops', on: 'target', ops: [degats(), { op: 'wounds', amount: 7 } as GameOp] }, { idNeuf: idsDeTest, auteurId: null, victime: relu(b, 'v'), defenses: { absorption: 4 } });
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([recu(DEGATS), 7 - 4]);
  });

  it('un prêtre lui-même gardé ne renvoie rien', () => {
    const second = corps('second', 27, { id: 'second', characteristics: { endurance: 40 } });
    const b = monter([garde(corps('v', 8)), garde(pretre(), CAT, second), second]);
    appliquer(b, [degats(), CHUTE]);
    drainer(b);
    expect([perdues(b, 'pretre'), perdues(b, 'second'), perdues(b, 'v')]).toEqual([recu(DEGATS) + recu(12 + 10), 0, 0]);
  });

  it.each([
    ['absent', []], ['mort', [{ ...pretre(), dead: true }]], ['hors d’action', [affliger(pretre(), 'inconscient')]],
  ] as const)('un prêtre %s ne reçoit rien', (_nom, pretres) => {
    const b = monter([garde(corps('v', 8)), ...pretres]);
    appliquer(b, [degats()]);
    expect([perdues(b, 'v'), ...pretres.map((p) => perdues(b, p.id))]).toEqual([DEGATS - BE, ...pretres.map(() => 0)]);
  });

  it('l’effet qui suit lit les Blessures de la cible : aucune', () => {
    const boire = (v: Combatant): number => {
      const b = monter([corps('l', 5, { id: 'l', camp: 'ennemis', wounds: { ...blessuresDeBase(PB), current: 5 } }), v, pretre()]);
      applyLeafOps(b.getState, b.setState, relu(b, 'v'), { type: 'ops', on: 'target', ops: [degats(), { op: 'lifeSteal', num: 1, den: 1 } as GameOp] }, { idNeuf: idsDeTest, auteurId: 'l', caster: relu(b, 'l') });
      return relu(b, 'l').wounds.current - 5;
    };
    expect([boire(corps('v', 8)), boire(garde(corps('v', 8)))]).toEqual([DEGATS - BE, 0]);
  });

  it.each([['à la reprise', false], ['après une sauvegarde', true]] as const)('les Dégâts dont le dé attend à la porte, %s', (_nom, sauvee) => {
    const b = monter([garde(corps('v', 8)), pretre()]);
    appliquer(b, [degats({ amount: { dice: { n: 2, sides: 10 } } }), CHUTE]);
    expect([b.getState().pendingCascade !== null, perdues(b, 'pretre')]).toEqual([true, 0]);
    if (sauvee) b.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(b.getState(), 'x'))), CAT).etat);
    drainer(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([recu(20) + recu(12 + 10), 0]);
  });

  it('`degats` ne se dit que d’une op qui ignore le Bonus d’Endurance', () => {
    expect([true, false].map((ignoreTB) => gameOpSchema.safeParse(degats({ ignoreTB, enDegats: true })).success)).toEqual([true, false]);
  });
});
