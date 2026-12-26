/**
 * Les Dégâts d'une manœuvre qui est une attaque subissent les défenses de tout coup : l'objet qui absorbe, le premier coup
 * amorti, le Martyr ; doubler un Bonus d'Endurance que le coup ignore ne retranche rien. ACE 05 l.708 ; LDB 46 l.101 ; ADE II 04 l.481 ; LSS 42 l.65 ; LDB 43 l.107 ; CRB 067 l.288 ; LDB 13 l.159 ; LDB 85 l.98, l.170 ; CRB 025 l.25 ; #7907
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { hasActiveFlag } from '../engine/activeFlags';
import { toucheAuJetPose } from '../engine/combat';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { evaluateMissile, type CastResult } from '../engine/magic';
import { spellOps } from '../engine/flowCore';
import { applyOps } from '../engine/ops';
import { nomDe } from '../engine/nom';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { texteRedige } from '../hote/journal.testkit';
import { t } from '../i18n';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { applyAttackResult, applyCast } from './combatFlow';
import { resolveManeuver } from './combatManeuvers';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/scene';
import type { SpellData } from '../data';
import { sortDeTest } from './sortDeTest.testkit';

const AJOUTS: Parameters<typeof catalogueAvec>[0] = {
  'trappings.json': [{
    id: 'opale-de-test', type: 'trappings', label: 'Opale', accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null,
    source: { book: 'livre-du-banc', page: 1 }, passive: [{ op: 'mitigateIncoming', mode: 'blessures', dice: { n: 1, sides: 10 } }], recharge: { heures: 24 },
  }],
};
const CAT: Catalogue = catalogueAvec(AJOUTS, { coeur: '4e', regles: SANS_DEROUTE });
const CAT_5E: Catalogue = catalogueAvec(AJOUTS, { coeur: '5e', regles: SANS_DEROUTE });

const PB = 40;
const INDICE = 12;
const BE = 3;
const BE_DU_PRETRE = 4;
const corps = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = { id }): Combatant => combattantDeTest({
  kind: 'heros', label: id, pos: { x, y: 5 }, wounds: blessuresDeBase(PB), fate: 0, items: [], important: true,
  characteristics: { endurance: BE * 10, force: 30, agilite: 1, 'capacite-de-tir': 60, initiative: 60 }, ...over, id,
});
const amorti = (c: Combatant): Combatant => {
  applyOps(c, [{ op: 'premierCoupAmorti', durationHours: 2 }], { idNeuf: idsDeTest, auteurId: c.id, catalogue: CAT, now: 0 });
  return c;
};
const opale = (c: Combatant): Combatant => {
  c.items = [{ ...itemFromTrappingById('opale-de-test', idsDeTest, undefined, undefined, CAT)!, uid: 'opale', equipped: true }];
  recomputeLoadout(c, CAT);
  return c;
};
const pretre = (sociabilite = 20): Combatant => corps('pretre', 25, { id: 'pretre', characteristics: { endurance: BE_DU_PRETRE * 10, sociabilite } });
/** `c` sous le Miracle Martyr du prêtre, tel que l'écrit le cœur de `cat`. */
const garde = (c: Combatant, cat: Catalogue = CAT): Combatant => {
  applyOps(c, spellOps(entreeDe('spells', 'martyr', cat)!.effects, 'target'), { idNeuf: idsDeTest, caster: pretre(), auteurId: 'pretre', source: { kind: 'sort', id: 'martyr' }, defaultDurationRounds: 4, catalogue: cat, now: 0 });
  return c;
};

function monter(combatants: Combatant[], catalogue: Catalogue = CAT): Banc {
  const banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('s', 30, 12), party: combatants.filter((c) => c.kind === 'heros'), facing: {}, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], gameTime: 720,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, acted: false, action: null, movementUsed: 0, movedPreAction: false, reachable: new Map(), selectedSpellId: null, log: [], zones: [], over: null } as never,
  });
  return banc;
}
const relu = (b: Banc, id: string): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const perdues = (b: Banc, id: string): number => relu(b, id).wounds.max - relu(b, id).wounds.current;
const amortiReste = (b: Banc, id: string): boolean => hasActiveFlag(relu(b, id), 'premierCoupAmorti');
const servie = (b: Banc, id: string): boolean => relu(b, id).items![0].usagesDePouvoir !== undefined;
const sonne = (b: Banc, id: string): boolean => relu(b, id).conditions.some((c) => c.id === 'sonne');

const JET = { roll: 10, target: 90, base: 90, success: true, sl: drFixe(5), isDouble: false, isCritical: false, isFumble: false } as never;
const cracheur = (arg?: string, over: Partial<Combatant> = {}): Combatant => corps('l', 5, { id: 'l', kind: 'ennemi', ...over, traits: [{ id: 'souffle', value: INDICE, ...(arg ? { arg } : {}) }] });
/** `l` souffle sur `v` ; chaque dé d'objet tombe à `objet`, chaque sauvegarde à `sauvegarde`, tout Test est raté ; rend le genre des étapes jouées. */
function souffler(b: Banc, { objet = 4, sauvegarde = 1 } = {}): string[] {
  const { catalogue } = b.getState();
  const a = attaqueDeCle(relu(b, 'l').traits!, 'souffle', catalogue)!;
  resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), a.def, a.indice, JET, 0, relu(b, 'v'));
  return drainer(b, { objet, sauvegarde });
}
function drainer(b: Banc, { objet = 4, sauvegarde = 1 } = {}): string[] {
  const poser: PoseDe = (e) => (e.kind === 'absorption' ? objet : e.kind === 'sauvegarde' ? sauvegarde : e.de ? e.de.spec.n * e.de.spec.sides : 99);
  return draineEtapes(b.getState, 60, poser).map((e) => e.kind);
}
/** `l` joue la manœuvre `id` sur `v`, son d10 de Dégâts posé à 10. */
function manoeuvrer(b: Banc, id: string, jet: typeof JET | null): string[] {
  resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), entreeDe('maneuvers', id, b.getState().catalogue)!, 0, jet, 0, relu(b, 'v'));
  return drainer(b);
}

describe('le premier coup amorti (LSS 42 l.65)', () => {
  it('retranche une seconde fois le Bonus d’Endurance d’un Souffle, une seule fois', () => {
    const b = monter([cracheur(), amorti(corps('v', 8))]);
    souffler(b);
    expect([perdues(b, 'v'), amortiReste(b, 'v')]).toEqual([INDICE - 2 * BE, false]);
    souffler(b);
    expect(perdues(b, 'v')).toBe(INDICE - 2 * BE + INDICE - BE);
  });

  it('laisse une Blessure au moins (LDB 13 l.159)', () => {
    const b = monter([cracheur(), amorti(corps('v', 8, { id: 'v', characteristics: { endurance: 90, agilite: 1 } }))]);
    souffler(b);
    expect(perdues(b, 'v')).toBe(1);
  });

  it('dans une zone, ne vaut que pour la cible qui le porte', () => {
    const b = monter([cracheur(), amorti(corps('v', 8)), corps('w', 9)]);
    souffler(b);
    expect([perdues(b, 'v'), perdues(b, 'w')]).toEqual([INDICE - 2 * BE, INDICE - BE]);
  });

  it('ne retranche rien d’une attaque qui ignore le Bonus d’Endurance, et se consomme', () => {
    const etreindre = (v: Combatant): [number, boolean] => {
      const b = monter([corps('l', 5, { id: 'l', kind: 'ennemi' }), v]);
      b.getState().ensemencerLeTirage(7);
      manoeuvrer(b, 'etreinte-glaciale', JET);
      return [perdues(b, 'v'), amortiReste(b, 'v')];
    };
    const [nues] = etreindre(corps('v', 6));
    expect(nues).toBeGreaterThanOrEqual(10);
    expect(etreindre(amorti(corps('v', 6)))).toEqual([nues, false]);
  });
});

describe('l’objet qui absorbe (ADE II 04 l.481)', () => {
  it('ouvre son dé au porteur avant tout effet du Souffle', () => {
    const b = monter([cracheur('electrique'), opale(corps('v', 8))]);
    const a = attaqueDeCle(relu(b, 'l').traits!, 'souffle', CAT)!;
    resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), a.def, a.indice, JET, 0, relu(b, 'v'));
    const enCours = () => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
    for (let n = 0; n < 9 && enCours() && enCours()!.kind !== 'absorption'; n++) avanceEtapeCascade(b.getState, () => 99);
    expect(enCours()).toMatchObject({ kind: 'absorption', actorId: 'v' });
    expect([perdues(b, 'v'), sonne(b, 'v')]).toEqual([0, false]);
  });

  it.each([['un héros', 'heros', 'ennemi'], ['un ennemi, sans fenêtre', 'ennemi', 'heros']] as const)('%s : le dé retranché, l’État subi, l’objet servi une fois', (_nom, kind, adverse) => {
    const b = monter([cracheur('electrique', { kind: adverse }), opale(corps('v', 8, { id: 'v', kind }))]);
    expect(souffler(b).filter((k) => k === 'absorption')).toHaveLength(1);
    expect([perdues(b, 'v'), sonne(b, 'v'), servie(b, 'v')]).toEqual([INDICE - BE - 4, true, true]);
    expect(souffler(b)).not.toContain('absorption');
    expect(perdues(b, 'v')).toBe(2 * (INDICE - BE) - 4);
  });

  it('s’ajoute à l’amorti', () => {
    const b = monter([cracheur(), amorti(opale(corps('v', 8)))]);
    souffler(b);
    expect(perdues(b, 'v')).toBe(INDICE - 2 * BE - 4);
  });

  it('attend le Destin gardé, sans le redemander (CRB 025 l.25)', () => {
    const b = monter([cracheur(), opale(corps('v', 8, { id: 'v', fate: 1 }))], CAT_5E);
    expect(souffler(b)).not.toContain('absorption');
    b.getState().fenetreChoisir('destin', 'issue', 'accepter');
    expect(drainer(b)).toEqual(['absorption']);
    expect(b.getState().pendingFateSave).toBeNull();
    expect(perdues(b, 'v')).toBe(INDICE - BE - 4);
  });
});

describe('le Martyr (LDB 43 l.107)', () => {
  it('le prêtre reçoit le Souffle, son Bonus d’Endurance doublé ; la cible garde l’État, son amorti et son objet', () => {
    const b = monter([cracheur('electrique'), garde(amorti(opale(corps('v', 8)))), pretre()]);
    expect(souffler(b)).not.toContain('absorption');
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([INDICE - 2 * BE_DU_PRETRE, 0]);
    expect([sonne(b, 'v'), sonne(b, 'pretre'), amortiReste(b, 'v'), servie(b, 'v')]).toEqual([true, false, true, false]);
    const dites = [...b.getState().battle!.log.map((l) => l.entree), ...b.getState().journal].map(texteRedige).join('\n');
    expect(dites).toContain(t('cf.martyrEncaisse', { priest: nomDe(relu(b, 'pretre')), name: nomDe(relu(b, 'v')) }));
  });

  it('le prêtre reçoit aussi les Dégâts dont le dé tombe à la porte', () => {
    const b = monter([corps('l', 5, { id: 'l', kind: 'ennemi' }), garde(corps('v', 6)), pretre()]);
    manoeuvrer(b, 'etreinte-glaciale', JET);
    expect([perdues(b, 'pretre') >= 10, perdues(b, 'v')]).toEqual([true, 0]);
  });

  it('le prêtre reçoit aussi les Dégâts d’une manœuvre qui n’est pas une attaque ; la cible garde son amorti et son objet', () => {
    const b = monter([corps('l', 5, { id: 'l', kind: 'ennemi', characteristics: { initiative: 10 } }), garde(amorti(opale(corps('v', 7)))), pretre()]);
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
    const b = monter([corps('l', 5, { id: 'l', kind: 'ennemi' }), amorti(opale(corps('v', 7)))]);
    expect(manoeuvrer(b, 'hurlement-fantomatique', null)).not.toContain('absorption');
    expect([perdues(b, 'v'), amortiReste(b, 'v'), servie(b, 'v')]).toEqual([10, true, false]);
  });
});

describe('un coup qui ignore le Bonus d’Endurance (ACE 05 l.708 ; LDB 46 l.101)', () => {
  const lame = (ignoreBE: boolean) => ({
    label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 8 }, qualities: [], uid: 'lame', ...(ignoreBE ? { passive: [{ op: 'armourPierce', amount: 0, ignoreBE }] } : {}),
  }) as unknown as Weapon;
  const trait = (ignoreBE: boolean) => sortDeTest('trait-de-fixture', { missile: true, damage: 12, ignoreBE }) as SpellData;
  const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 43, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
  const INCANTATION: CastResult = { cast: true, roll: 21, target: 90, sl: drFixe(4), isCritical: false, isFumble: false };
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
    const b = monter([nom === 'manœuvre' ? cracheur(undefined, { kind: 'heros' }) : corps('l', 7, { id: 'l', kind: 'ennemi' }), v, pretre(sociabilite)], cat);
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
    const v = (): Combatant => corps('v', 8, { id: 'v', kind: 'ennemi' });
    const nu = perdues(subir(nom, false, v(), cat), 'v');
    const b = subir(nom, false, garde(v(), cat), cat, sociabilite);
    expect(nu + BE).toBeGreaterThan(BE_DU_PRETRE + ajout);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([nu + BE - BE_DU_PRETRE - ajout, 0]);
  });

  const PLATES = 2;
  const enPlates = (c: Combatant): Combatant => {
    c.items = ['plastron', 'brassards', 'jambieres-d-acier', 'heaume'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, equipped: true }));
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
  ] as const)('Martyr, %s : les Dégâts de la cible, réduits par le prêtre selon le Projectile (LDB 43 l.107 ; LDB 48 l.106, l.399)', (_, domaine, surLaCible, surLePretre, degats) => {
    const sort = { ...trait(false), domainId: domaine && { id: domaine } } as SpellData;
    const b = monter([corps('l', 7, { id: 'l', kind: 'ennemi', characteristics: { 'force-mentale': 30 } }), garde(surLaCible(corps('v', 8))), surLePretre(pretre())]);
    applyCast(b.getState, b.setState, PASSE, relu(b, 'l'), [relu(b, 'v')], sort, evaluateMissile(relu(b, 'l'), relu(b, 'v'), sort, INCANTATION, undefined, 0, CAT), true, undefined, undefined);
    drainer(b);
    expect([perdues(b, 'pretre'), perdues(b, 'v')]).toEqual([degats - 2 * BE_DU_PRETRE, 0]);
  });
});
