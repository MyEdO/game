import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import {
  HEAL_SKILL, isHealable, availableHealModes, healableTargets,
  healWoundsDelta, stopBleedOutcome, applyHealWounds, applyStopBleed,
  lodgedAmmoCount, resolveExtractLodgedAmmo, healDifficulty, soinMagiqueOperant,
} from './healing';
import { applyOps } from './ops';
import { possesses } from './skills';
import { desDuTest } from './dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { nomDe } from './nom';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, catalogueDeTest, livreDe, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
const etat = (id: string, champs: Partial<NonNullable<LivreDeTest['etats.json']>[number]> = {}): NonNullable<LivreDeTest['etats.json']>[number] =>
  ({ id, type: 'etats', label: id, marqueCouleur: '#6a6a90', source, ...champs });
/** Les entrées que les soins lisent : la Guérison Avancée, les États qu'ils posent ou retirent, les règles des flux et
 *  celle du soin magique d'une Structure. */
const sous = (regles: NonNullable<LivreDeTest['regles']> = {}): Catalogue => catalogueDeTest({
  'skills.json': [{ id: HEAL_SKILL, type: 'skills', label: 'Guérison', characteristic: 'intelligence', acces: 'avancee', source }],
  'etats.json': [
    etat('hemorragique', { aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }] }),
    etat('inconscient', { nonCumulable: true, aLaSortie: [{ op: 'condition', id: { id: 'a-terre' } }, { op: 'condition', id: { id: 'extenue' } }] }),
    etat('a-terre', { nonCumulable: true }),
    etat('extenue'),
    etat('munition-logee'),
  ],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    type: 'reglesOptionnelles', id: 'structure-soin-magique', label: 'Soin magique d’une Structure', ref: 'AA 10 l.134',
    group: 'Combat', kind: 'flag', default: false,
  }],
  regles,
});
const cat = sous();
const ctx = { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: cat };
import { entreeDeFait, faitsDe, type Applique } from './faits';
import { campOf } from './relations';

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Soigneur', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 38, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'guerison', advances: 10 }], talents: [],
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

const livreDeSoin = { ...bibliothequeDe(cat), ...AUX_ARMES_DE_TEST };

describe.each([
  { coeur: '4e', mode: 'ldb', retrait: 0 },
  { coeur: '4e', mode: 'aa', retrait: 0 },
  { coeur: '5e', mode: 'ldb', retrait: 2 },
  { coeur: '5e', mode: 'aa', retrait: 0 },
] as const)('Hémorragie et gain de PB — $coeur / $mode (CRB 042 l.57, LDB 16 l.107, AA 07 l.9)', ({ coeur, mode, retrait }) => {
  const catalogue = composer(livreDeSoin, { coeur, regles: { 'combat-aa-blessures': mode } });

  it('un soin ordinaire ne retire des pions qu’en régime CRB et seulement pour les PB effectivement rendus', () => {
    const patient = hero({ conditions: [{ id: 'hemorragique', value: 5 }] });
    const journal = applyOps(patient, [{ op: 'heal', amount: 5 }], { ...ctx, catalogue, source: { kind: 'trait', id: 'regeneration' } });
    expect(patient.wounds.current).toBe(12);
    expect(patient.conditions[0].value).toBe(5 - retrait);
    expect(faitsDe(journal).filter((f) => f.genre === 'etat').map((f) => f.valeur)).toEqual(retrait ? [-2] : []);
  });

  it('un soin magique ne retire qu’un pion par PB, même en régime CRB', () => {
    const patient = hero({ conditions: [{ id: 'hemorragique', value: 5 }] });
    const a: Applique = [];
    expect(applyHealWounds(patient, 5, a, { magique: true }, catalogue)).toBe(2);
    expect(patient.conditions[0].value).toBe(3);
    expect(faitsDe(a)).toMatchObject([{ genre: 'blessures', valeur: 2 }, { genre: 'etat', id: 'hemorragique', valeur: -2 }]);
  });
});

describe('Hémorragie et gain de PB par tout moyen (CRB 042 l.57)', () => {
  const crb = composer(livreDeSoin, { coeur: '5e', regles: {} });

  it('le plafond des munitions logées peut empêcher tout retrait', () => {
    const patient = hero({ conditions: [{ id: 'hemorragique', value: 3 }, { id: 'munition-logee', value: 2 }] });
    const a: Applique = [];
    expect(applyHealWounds(patient, 4, a, {}, crb)).toBe(0);
    expect(patient.conditions[0].value).toBe(3);
    expect(faitsDe(a).map((f) => f.genre)).toEqual(['blessures']);
  });

  it('le drain retire aussi le dernier pion, sans dépasser le nombre porté', () => {
    const patient = hero({ conditions: [{ id: 'hemorragique', value: 1 }] });
    const a: Applique = [];
    expect(applyHealWounds(patient, 2, a, { vol: true, wake: false }, crb)).toBe(2);
    expect(patient.conditions.some((c) => c.id === 'hemorragique')).toBe(false);
    expect(faitsDe(a)[1]).toMatchObject({ genre: 'etat', id: 'hemorragique', valeur: -1 });
  });
});

describe('engine/healing — gate compétence & cibles', () => {
  it('Guérison est Avancée : sans Augmentation, le soigneur ne la possède pas (LDB 09 l.30)', () => {
    expect(possesses(hero(), { id: HEAL_SKILL }, cat)).toBe(true);
    expect(possesses(hero({ skills: [{ id: HEAL_SKILL, characteristic: 'intelligence', advances: 0 }] }), { id: HEAL_SKILL }, cat)).toBe(false);
    expect(possesses(hero({ skills: [] }), { id: HEAL_SKILL }, cat)).toBe(false);
  });

  it('isHealable : blessé OU hémorragique ; pas mort/éjecté', () => {
    expect(isHealable(hero({ wounds: blessuresDeBase(12), conditions: [] }), cat)).toBe(false);
    expect(isHealable(hero({ wounds: blessuresDeBase(12, 5) }), cat)).toBe(true);
    expect(isHealable(hero({ wounds: blessuresDeBase(12), conditions: [{ id: 'hemorragique', value: 1 }] }), cat)).toBe(true);
    expect(isHealable(hero({ wounds: blessuresDeBase(12, 5), dead: true }), cat)).toBe(false);
  });

  describe('Structure (AA 10 l.134) : Guérison sans effet ; soin magique selon la règle maison structure-soin-magique', () => {
    const mur = () => hero({ id: 'mur', kind: 'pnj', bodyShape: 'structure', wounds: blessuresDeBase(40, 5), skills: [] } as Partial<Combatant>);
    it('la Guérison ne cible jamais une Structure blessée ; un Personnage blessé, si (contrôle)', () => {
      expect(isHealable(mur(), cat)).toBe(false);
      expect(isHealable(hero({ wounds: blessuresDeBase(12, 5) }), cat)).toBe(true);
    });
    it('défaut (désactivée) : un soin magique ne rend aucune Blessure à une Structure, mais à un Personnage', () => {
      const s = mur();
      expect(soinMagiqueOperant(s, cat)).toBe(false);
      applyOps(s, [{ op: 'heal', amount: 3 }], ctx);
      expect(s.wounds.current).toBe(5);
      const p = hero({ wounds: blessuresDeBase(12, 5) });
      applyOps(p, [{ op: 'heal', amount: 3 }], ctx);
      expect(p.wounds.current).toBe(8);
    });
    it('activée : le soin magique opère sur la Structure ; la Guérison reste sans effet', () => {
      const activee = sous({ 'structure-soin-magique': true });
      const s = mur();
      expect(soinMagiqueOperant(s, activee)).toBe(true);
      expect(isHealable(s, activee)).toBe(false);
    });
  });

  it('availableHealModes : « wounds » bloqué si déjà soigné cette rencontre ; « bleed » indépendant', () => {
    const t = hero({ wounds: blessuresDeBase(12, 5), conditions: [{ id: 'hemorragique', value: 2 }] });
    expect(availableHealModes(t, cat)).toEqual(['blessures', 'hemorragie']);
    expect(availableHealModes({ ...t, soinRencontreUtilise: true }, cat)).toEqual(['hemorragie']);
  });

  it('healableTargets : les soignables du pool, inconscient inclus', () => {
    const healer = hero({ wounds: blessuresDeBase(12) }); // plein PB → pas auto-soignable
    const blesse = hero({ id: 'a', wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }] });
    const ids = healableTargets([healer, blesse], cat).map((c) => c.id);
    expect(ids).toEqual(['a']);
  });

  it('healableTargets : un soigneur blessé peut se soigner lui-même (auto-soin)', () => {
    const healer = hero({ wounds: blessuresDeBase(12, 8) });
    expect(healableTargets([healer], cat).map((c) => c.id)).toContain('h');
  });
});

describe('engine/healing — calculs DR (purs)', () => {
  it('healWoundsDelta : succès = BI+DR (plancher 0) ; échec BI+DR<0 = perte ; échec BI+DR≥0 = 0', () => {
    expect(healWoundsDelta(3, 2, true, 'guerison')).toBe(5);
    expect(healWoundsDelta(3, -5, true, 'guerison')).toBe(0);   // succès ne blesse jamais
    expect(healWoundsDelta(1, -4, false, 'guerison')).toBe(-3); // échec, BI+DR<0 → -3
    expect(healWoundsDelta(3, -1, false, 'guerison')).toBe(0);  // échec mais BI+DR≥0 → rien
  });

  it.each(['guerison', 'soin-aux-animaux'] as const)('CRB 038 l.23+27 et CRB 042 l.57 — %s retire BI + DR, plus un Bandage même sur échec', (test) => {
    const crb = composer(livreDeSoin, { coeur: '5e', regles: {} });
    const avec = { test, bandages: true };
    expect(stopBleedOutcome(2, 8, true, avec, crb, 4)).toBe(7);
    expect(stopBleedOutcome(2, 3, true, avec, crb, 4)).toBe(3);
    expect(stopBleedOutcome(-1, 8, false, avec, crb, 4)).toBe(1);
    expect(stopBleedOutcome(-1, 8, false, { test, bandages: false }, crb, 4)).toBe(0);
  });

  it('5e sous Aux Armes conserve le calcul classique et la Dextérité sous Bandages (AA 07 l.9)', () => {
    const aa = composer(livreDeSoin, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
    expect(stopBleedOutcome(2, 8, true, { test: 'guerison', bandages: true }, aa, 4)).toBe(4);
    expect(stopBleedOutcome(-1, 8, false, { test: 'dexterite', bandages: true }, aa, 4)).toBe(0);
  });

  it('stopBleedOutcome : retire 1+DR borné aux pions ; échec = rien', () => {
    const G = { test: 'guerison', bandages: false } as const;
    expect(stopBleedOutcome(2, 5, true, G)).toBe(3);
    expect(stopBleedOutcome(2, 2, true, G)).toBe(2);
    expect(stopBleedOutcome(0, 3, true, G)).toBe(1);
    expect(stopBleedOutcome(5, 3, false, G)).toBe(0);
  });

  it('stopBleedOutcome sous Bandages : Guérison 1 + DR + 1 (LDB 09 l.261, LDB 74 l.41) ; Dextérité 1', () => {
    expect(stopBleedOutcome(1, 4, true, { test: 'guerison', bandages: true })).toBe(3); // 4 − 3 = 1 restant
    expect(stopBleedOutcome(1, 4, true, { test: 'guerison', bandages: false })).toBe(2); // 4 − 2 = 2 restants
    expect(stopBleedOutcome(3, 4, true, { test: 'dexterite', bandages: true })).toBe(1); // 4 − 1 = 3 restants
    expect(stopBleedOutcome(3, 4, false, { test: 'dexterite', bandages: true })).toBe(0);
  });
});

describe('engine/healing — mutateurs', () => {
  it('applyHealWounds : +PB plafonné max, lève l’Inconscient quand on repasse >0 (LDB 18 l.15)', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }, { id: 'a-terre', value: 1 }], roundsAtZero: 3 });
    applyHealWounds(t, 5, [], {}, cat);
    expect(t.wounds.current).toBe(5);
    expect(t.conditions.find((c) => c.id === 'inconscient')).toBeUndefined(); // reprend connaissance
    expect(t.conditions.find((c) => c.id === 'a-terre')).toBeTruthy();        // mais reste à terre
    expect(t.roundsAtZero).toBe(0);
  });

  it('applyHealWounds : delta négatif inflige des Blessures (loseWounds : −Avantage + À Terre à 0)', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 2), advantage: elanFixe(3) });
    applyHealWounds(t, -4, [], {}, cat);
    expect(t.wounds.current).toBe(0);
    expect(t.advantage).toBe(0);
    expect(t.conditions.find((c) => c.id === 'a-terre')).toBeTruthy();
    expect(t.soinRencontreUtilise).toBeUndefined(); // pas de bénéfice → flag non posé
  });

  it('applyHealWounds : un soin qui n’apporte rien dit son fait à 0 Blessure, sans réveil', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'inconscient', value: 1 }] });
    const a: Applique = [];
    expect(applyHealWounds(t, 0, a)).toBe(0);
    expect(faitsDe(a)).toEqual([{ genre: 'blessures', cible: 't', camp: campOf(t), valeur: 0 }]);
    expect(t.conditions.map((c) => c.id)).toEqual(['inconscient']);
  });

  it('applyHealWounds : la source du lot porte le fait du soin et celui du réveil', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }] });
    const source = { entite: { kind: 'trait', id: 'regeneration' } } as const;
    const a: Applique = [];
    applyHealWounds(t, 2, a, { source });
    const sources = a.flatMap((e) => (e.sorte === 'fait' && (e.fait.genre === 'blessures' || (e.fait.genre === 'etat' && e.fait.id === 'inconscient')) ? [e.source] : []));
    expect(sources).toEqual([source, source]);
  });

  it('op heal : la ligne du soin porte l’entité qui applique le lot (cartouche de geste)', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 5) });
    const lignes = applyOps(t, [{ op: 'heal', amount: 4 }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, source: { kind: 'trait', id: 'regeneration' } });
    expect(lignes.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'blessures' ? [e.source?.entite] : []))).toEqual([{ kind: 'trait', id: 'regeneration' }]);
  });

  it('applyStopBleed : retire les pions ; Exténué quand le dernier part (LDB 16 l.109)', () => {
    const t = hero({ id: 't', conditions: [{ id: 'hemorragique', value: 2 }] });
    applyStopBleed(t, 1, { test: 'guerison', bandages: false } as const, cat); // 1+1 = 2 pions retirés
    expect(t.conditions.find((c) => c.id === 'hemorragique')).toBeUndefined();
    expect(t.conditions.find((c) => c.id === 'extenue')).toBeTruthy();
  });
});

describe('engine/healing — healDifficulty (mode → Difficulté, variante combat-aa-blessures, AA 07 l.9)', () => {
  it('variante LDB (défaut) : wounds/bleed/ammo tous Intermédiaire (+0)', () => {
    expect(healDifficulty('blessures', cat)).toBe('intermediaire');
    expect(healDifficulty('hemorragie', cat)).toBe('intermediaire');
    expect(healDifficulty('munition', cat)).toBe('intermediaire');
  });

  it('variante AA : bleed devient Accessible (+20), wounds/ammo restent Intermédiaire (+0)', () => {
    const auxArmes = catalogueDeTest({ ...livreDe(cat), ...AUX_ARMES_DE_TEST, regles: { 'combat-aa-blessures': 'aa' } });
    expect(healDifficulty('blessures', auxArmes)).toBe('intermediaire');
    expect(healDifficulty('hemorragie', auxArmes)).toBe('accessible');
    expect(healDifficulty('munition', auxArmes)).toBe('intermediaire');
  });
});

describe('engine/healing — Empaleuse : munition logée bloque la Guérison (LDB 62 l.250, #473)', () => {
  it('lodgedAmmoCount lit le marqueur `munition-logee` (empilable)', () => {
    expect(lodgedAmmoCount(hero({ conditions: [] }), cat)).toBe(0);
    expect(lodgedAmmoCount(hero({ conditions: [{ id: 'munition-logee', value: 2 }] }), cat)).toBe(2);
  });

  it('applyHealWounds : 1 munition logée bloque 1 Blessure de soin (plafond max−1)', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 8), conditions: [{ id: 'munition-logee', value: 1 }] });
    applyHealWounds(t, 5, [], {}, cat); // sans munition : 8+5 → plafonné à 12 ; avec 1 logée : plafonné à 11
    expect(t.wounds.current).toBe(11);
  });

  it('applyHealWounds : déjà au plafond (max − munitions logées) → soin bloqué net, fait à 0 Blessure', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 11), conditions: [{ id: 'munition-logee', value: 1 }] });
    const a: Applique = [];
    expect(applyHealWounds(t, 5, a, {}, cat)).toBe(0);
    expect(t.wounds.current).toBe(11); // ne dépasse pas 12 − 1
    expect(faitsDe(a)).toEqual([{ genre: 'blessures', cible: 't', camp: campOf(t), valeur: 0 }]);
  });

  it('applyHealWounds : un drain qui ne rend rien ne dit rien', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12, 12) });
    const a: Applique = [];
    expect(applyHealWounds(t, 3, a, { vol: true })).toBe(0);
    expect(faitsDe(a)).toEqual([]);
  });

  it('resolveExtractLodgedAmmo : un succès sur deux munitions logées dit EXACTEMENT le pion retiré (LDB 62 l.250)', () => {
    const t = hero({ id: 't', conditions: [{ id: 'munition-logee', value: 2 }] });
    expect(resolveExtractLodgedAmmo(t, true, cat)).toEqual([entreeDeFait(t, { genre: 'etat', cible: 't', camp: campOf(t), id: 'munition-logee', valeur: -1 })]);
    expect(lodgedAmmoCount(t, cat)).toBe(1);
  });

  /** MUTATION : rendre `[]` sans munition logée (`resolveExtractLodgedAmmo`) — l'extraction sans objet ne se dit plus. */
  it('resolveExtractLodgedAmmo : un échec ne retire ni ne dit rien ; sans munition logée, l’extraction est sans objet', () => {
    const t = hero({ id: 't', conditions: [{ id: 'munition-logee', value: 2 }] });
    expect(resolveExtractLodgedAmmo(t, false, cat)).toEqual([]);
    expect(lodgedAmmoCount(t, cat)).toBe(2);
    const t2 = hero({ id: 't2', conditions: [] });
    expect(resolveExtractLodgedAmmo(t2, true, cat)).toEqual([{ sorte: 'sansObjet', nom: nomDe(t2), raison: { op: 'removeCondition', etat: 'munition-logee' } }]);
  });
});
