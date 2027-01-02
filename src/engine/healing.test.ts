import { auxDes } from './maladie.testkit';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import {
  HEAL_SKILL,
  isHealable,
  healWoundsDelta,
  pionsRetiresParSoins,
  applyHealWounds,
  resolveSoinDEtat,
  retraitParSoins,
  blessuresRetenues,
  healDifficulty,
  soinMagiqueOperant,
  resolveWoundsHeal,
  type ParametresDeSoin,
  raisonDeModeDeSoin,
  raisonDeModeDeSoinEnCombat,
  refusDuTestDeSoin,
  actesDeSoin,
} from './healing';
import type { RaisonDuRefus } from './raisonsDuRefus';
import type { Flow } from './flowCore';
import { schema as etatsDef } from '../data/schemas/defs/combat/etats';
import { champsDeVariante } from '../data/schemas/grammaire/variantes.testkit';
import { applyOps } from './ops';
import { stacks } from './pionsDEtat';
import { tableTotale } from '../lib/tableTotale';
import { possesses } from './skills';
import { desDuTest } from './dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { TAILLES_DU_BANC } from './tailles.testkit';
import { nomDe } from './nom';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, livreDe, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
type VarianteDEtat = NonNullable<NonNullable<LivreDeTest['etats.json']>[number]['variants']>[number];
const etat = (id: string, champs: Partial<NonNullable<LivreDeTest['etats.json']>[number]> = {}): NonNullable<LivreDeTest['etats.json']>[number] =>
  ({ id, type: 'etats', label: id, marqueCouleur: '#6a6a90', source, ...champs });
/** La variante `when` d'un État de fixture, complète (`champsDeVariante`), aux champs `champs`. */
const variante = (when: VarianteDEtat['when'], champs: Partial<VarianteDEtat>): VarianteDEtat =>
  ({ ...tableTotale(champsDeVariante(etatsDef), () => null), when, ...champs }) as VarianteDEtat;
/** Les entrées que les soins lisent : la Guérison Avancée, les États qu'ils posent ou retirent, les règles des flux et
 *  celle du soin magique d'une Structure, au cœur `coeur`. */
const sous = (regles: NonNullable<LivreDeTest['regles']> = {}, coeur: '4e' | '5e' = '4e'): Catalogue => composer({
  ...AUX_ARMES_DE_TEST,
  'sizes.json': TAILLES_DU_BANC,
  'skills.json': [{ id: HEAL_SKILL, type: 'skills', label: 'Guérison', characteristic: 'intelligence', acces: 'avancee', source }],
  'etats.json': [
    etat('hemorragique', {
      aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }],
      retireParSoins: { label: 'Arrêter l’Hémorragie', difficulty: 'intermediaire', bandage: true, soinAuxAnimaux: true },
      variants: [
        variante({ coeur: '5e', blessures: 'coeur' }, { aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }], retireParSoins: { label: 'Arrêter l’Hémorragie', difficulty: 'intermediaire', intBonus: true, bandage: true } }),
        variante({ blessures: 'aa' }, { aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }], retireParSoins: { label: 'Arrêter l’Hémorragie', difficulty: 'accessible', bandage: true, soinAuxAnimaux: true } }),
      ],
    }),
    etat('empoisonne', {
      retireParSoins: { label: 'Traiter l’Empoisonnement', difficulty: 'intermediaire' },
      variants: [variante({ coeur: '5e' }, { retireParSoins: { label: 'Traiter l’Empoisonnement', difficulty: 'intermediaire', parDR: { every: 1, amount: 1, apresLePremier: true } } })],
    }),
    etat('inconscient', { nonCumulable: true, aLaSortie: [{ op: 'condition', id: { id: 'a-terre' } }, { op: 'condition', id: { id: 'extenue' } }] }),
    etat('a-terre', { nonCumulable: true }),
    etat('extenue'),
    etat('munition-logee', { blessureRetenueParPion: true, retireParSoins: { label: 'Retirer une munition', difficulty: 'intermediaire', parDR: { every: 1, amount: 0 } } }),
    etat('harpon-barbele', { retireParSoins: { label: 'Arracher un harpon barbelé', difficulty: 'difficile', parDR: { every: 1, amount: 0 }, blessures: 1 } }),
  ],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    type: 'reglesOptionnelles', id: 'structure-soin-magique', label: 'Soin magique d’une Structure', citation: 'AA 77 l.41',
    group: 'Combat', kind: 'flag', default: false,
  }],
}, { regles, coeur });
const cat = sous();
const auCrb = (regles: NonNullable<LivreDeTest['regles']> = {}): Catalogue => sous(regles, '5e');
const ctx = { auteurId: null, idNeuf: idsDeTest, catalogue: cat };
import { entreeDeFait, faitsDe, type Applique } from './faits';
import { campOf } from './relations';

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Soigneur', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 38, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 10 }], talents: [],
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

describe.each([
  { coeur: '4e', mode: 'ldb', retrait: 0 },
  { coeur: '4e', mode: 'aa', retrait: 0 },
  { coeur: '5e', mode: 'ldb', retrait: 2 },
  { coeur: '5e', mode: 'aa', retrait: 0 },
] as const)('Hémorragie et gain de PB — $coeur / $mode (CRB 042 l.57, LDB 16 l.107, AA 42 l.9)', ({ coeur, mode, retrait }) => {
  const catalogue = sous({ 'combat-aa-blessures': mode }, coeur);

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
  const crb = auCrb();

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

  describe('Structure (AA 77 l.41) : Guérison sans effet ; soin magique selon la règle maison structure-soin-magique', () => {
    const mur = () => hero({ id: 'mur', camp: 'neutre', bodyShape: 'structure', wounds: blessuresDeBase(40, 5), skills: [] } as Partial<Combatant>);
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
    expect(actesDeSoin(cat).filter((m) => raisonDeModeDeSoin(t, m, cat) === null)).toEqual(['blessures', 'hemorragique']);
    expect(actesDeSoin(cat).filter((m) => raisonDeModeDeSoin({ ...t, soinRencontreUtilise: true }, m, cat) === null)).toEqual(['hemorragique']);
  });

  it('isHealable : le blessé inconscient, jamais l’indemne', () => {
    const healer = hero({ wounds: blessuresDeBase(12) }); // plein PB → pas auto-soignable
    const blesse = hero({ id: 'a', wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }] });
    expect([healer, blesse].map((c) => isHealable(c, cat))).toEqual([false, true]);
  });

  it('isHealable : l’indemne, sous un remède à sa portée', () => {
    expect(isHealable(hero({ wounds: blessuresDeBase(12) }), cat, true)).toBe(true);
  });
});

describe('engine/healing — calculs DR (purs)', () => {
  it('healWoundsDelta : succès = BI+DR (plancher 0) ; échec BI+DR<0 = perte ; échec BI+DR≥0 = 0', () => {
    expect(healWoundsDelta(3, 2, true, 'guerison')).toBe(5);
    expect(healWoundsDelta(3, -5, true, 'guerison')).toBe(0);   // succès ne blesse jamais
    expect(healWoundsDelta(1, -4, false, 'guerison')).toBe(-3); // échec, BI+DR<0 → -3
    expect(healWoundsDelta(3, -1, false, 'guerison')).toBe(0);  // échec mais BI+DR≥0 → rien
  });

  /** Pions d'Hémorragie retirés par le Test `p` au DR `dr` sur `stacks` pions, sous la donnée réelle de `catalogue`. */
  const saignement = (catalogue: Catalogue, dr: number, stacks: number, success: boolean, p: ParametresDeSoin, intBonus = 0) =>
    pionsRetiresParSoins(retraitParSoins('hemorragique', catalogue)!, dr, stacks, success, p, catalogue, intBonus);

  it.each(['guerison', 'soin-aux-animaux'] as const)('CRB 038 l.23+27 et CRB 042 l.57 — %s retire BI + DR, plus un Bandage même sur échec', (test) => {
    const crb = auCrb();
    const avec = { test, bandages: true };
    expect(saignement(crb, 2, 8, true, avec, 4)).toBe(7);
    expect(saignement(crb, 2, 3, true, avec, 4)).toBe(3);
    expect(saignement(crb, -1, 8, false, avec, 4)).toBe(1);
    expect(saignement(crb, -1, 8, false, { test, bandages: false }, 4)).toBe(0);
  });

  it('5e sous Aux Armes conserve le calcul classique et la Dextérité sous Bandages (AA 42 l.9)', () => {
    const aa = auCrb({ 'combat-aa-blessures': 'aa' });
    expect(saignement(aa, 2, 8, true, { test: 'guerison', bandages: true }, 4)).toBe(4);
    expect(saignement(aa, -1, 8, false, { test: 'dexterite', bandages: true }, 4)).toBe(0);
  });

  it('Hémorragie 4e : retire 1+DR borné aux pions ; échec = rien (LDB 16 l.107)', () => {
    const G = { test: 'guerison', bandages: false } as const;
    expect(saignement(cat, 2, 5, true, G)).toBe(3);
    expect(saignement(cat, 2, 2, true, G)).toBe(2);
    expect(saignement(cat, 0, 3, true, G)).toBe(1);
    expect(saignement(cat, 5, 3, false, G)).toBe(0);
  });

  it('Hémorragie 4e sous Bandages : Guérison 1 + DR + 1 (LDB 09 l.261, LDB 74 l.41) ; Dextérité 1', () => {
    expect(saignement(cat, 1, 4, true, { test: 'guerison', bandages: true })).toBe(3);
    expect(saignement(cat, 1, 4, true, { test: 'guerison', bandages: false })).toBe(2);
    expect(saignement(cat, 3, 4, true, { test: 'dexterite', bandages: true })).toBe(1);
    expect(saignement(cat, 3, 4, false, { test: 'dexterite', bandages: true })).toBe(0);
  });

  it('Empoisonné 4e : un Test de Guérison retire 1 + 1 par DR, sans Bandages (LDB 16 l.76)', () => {
    const poison = retraitParSoins('empoisonne', cat)!;
    const G = { test: 'guerison', bandages: true } as const;
    expect([0, 1, 3].map((dr) => pionsRetiresParSoins(poison, dr, 9, true, G, cat))).toEqual([1, 2, 4]);
    expect(pionsRetiresParSoins(poison, 3, 9, false, G, cat)).toBe(0);
  });

  it('Empoisonné 4e : le Test de Guérison d’un autre que le patient en retire 1 + 1 par DR (LDB 16 l.76)', () => {
    const patient = hero({ id: 'p', conditions: [{ id: 'empoisonne', value: 4 }] });
    resolveSoinDEtat(patient, 'empoisonne', 2, true, { test: 'guerison', bandages: false }, cat, 3, auxDes(desDuTest, cat), 0);
    expect(patient.conditions.find((c) => c.id === 'empoisonne')?.value).toBe(1);
  });

  it('un État sans `retireParSoins` n’a aucun acte de soin', () => {
    expect(retraitParSoins('a-terre', cat)).toBeUndefined();
    expect(retraitParSoins('a-terre', auCrb())).toBeUndefined();
    const patient = hero({ wounds: blessuresDeBase(12), conditions: [{ id: 'a-terre', value: 1 }, { id: 'empoisonne', value: 1 }] });
    expect(actesDeSoin(cat).filter((m) => raisonDeModeDeSoin(patient, m, cat) === null)).toEqual(['empoisonne']);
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
    const lignes = applyOps(t, [{ op: 'heal', amount: 4 }], { auteurId: null, idNeuf: idsDeTest, source: { kind: 'trait', id: 'regeneration' } });
    expect(lignes.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'blessures' ? [e.source?.entite] : []))).toEqual([{ kind: 'trait', id: 'regeneration' }]);
  });

  it('resolveSoinDEtat : un pion retiré coûte les Blessures que l’État déclare, un échec aucune (TOS 19 l.60)', () => {
    const t = hero({ id: 't', wounds: blessuresDeBase(12), conditions: [{ id: 'harpon-barbele', value: 1 }] });
    const pv = t.wounds.current;
    resolveSoinDEtat(t, 'harpon-barbele', -1, false, { test: 'guerison', bandages: false }, cat, 3, auxDes(desDuTest, cat), 0);
    expect([stacks(t, 'harpon-barbele', cat), t.wounds.current]).toEqual([1, pv]);
    resolveSoinDEtat(t, 'harpon-barbele', 2, true, { test: 'guerison', bandages: false }, cat, 3, auxDes(desDuTest, cat), 0);
    expect([stacks(t, 'harpon-barbele', cat), t.wounds.current]).toEqual([0, pv - 1]);
  });

  it('resolveSoinDEtat : retire les pions ; Exténué quand le dernier part (LDB 16 l.109)', () => {
    const t = hero({ id: 't', conditions: [{ id: 'hemorragique', value: 2 }] });
    resolveSoinDEtat(t, 'hemorragique', 1, true, { test: 'guerison', bandages: false }, cat, 0, auxDes(desDuTest, cat), 0); // 1+1 = 2 pions retirés
    expect(t.conditions.find((c) => c.id === 'hemorragique')).toBeUndefined();
    expect(t.conditions.find((c) => c.id === 'extenue')).toBeTruthy();
  });
});

describe('engine/healing — healDifficulty (mode → Difficulté, variante combat-aa-blessures, AA 42 l.9)', () => {
  it('la Difficulté posée par la source de l’État prime sur celle de la donnée (LDB 16 l.70)', () => {
    const patient = hero({ conditions: [{ id: 'empoisonne', value: 2, pionsLies: [{ rang: 1, difficulty: 'difficile' }, { rang: 2, difficulty: 'difficile' }] }] });
    expect(healDifficulty('empoisonne', cat)).toBe('intermediaire');
    expect(healDifficulty('empoisonne', cat, patient)).toBe('difficile');
  });

  it('variante LDB (défaut) : wounds/bleed/ammo tous Intermédiaire (+0)', () => {
    expect(healDifficulty('blessures', cat)).toBe('intermediaire');
    expect(healDifficulty('hemorragique', cat)).toBe('intermediaire');
    expect(healDifficulty('munition-logee', cat)).toBe('intermediaire');
  });

  it('variante AA : bleed devient Accessible (+20), wounds/ammo restent Intermédiaire (+0)', () => {
    const auxArmes = sous({ 'combat-aa-blessures': 'aa' });
    expect(healDifficulty('blessures', auxArmes)).toBe('intermediaire');
    expect(healDifficulty('hemorragique', auxArmes)).toBe('accessible');
    expect(healDifficulty('munition-logee', auxArmes)).toBe('intermediaire');
  });
});

describe('engine/healing — Empaleuse : munition logée bloque la Guérison (LDB 62 l.248, #473)', () => {
  it('blessuresRetenues compte un pion par munition logée (empilable)', () => {
    expect(blessuresRetenues(hero({ conditions: [] }), cat)).toBe(0);
    expect(blessuresRetenues(hero({ conditions: [{ id: 'munition-logee', value: 2 }] }), cat)).toBe(2);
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

  /** MUTATION : rendre `[]` sans pion de l'État (`resolveSoinDEtat`) — le soin sans objet ne se dit plus. */
  it('l’acte `munition-logee` : un Test de Guérison réussi retire 1 munition quel que soit le DR et dit EXACTEMENT le pion retiré, un échec ne retire ni ne dit rien, sans munition logée le soin est sans objet (LDB 62 l.248)', () => {
    const munition = retraitParSoins('munition-logee', cat)!;
    const G = { test: 'guerison', bandages: false } as const;
    expect([0, 1, 3].map((dr) => pionsRetiresParSoins(munition, dr, 9, true, G, cat))).toEqual([1, 1, 1]);
    expect(pionsRetiresParSoins(munition, 3, 9, false, G, cat)).toBe(0);
    const t = hero({ id: 't', conditions: [{ id: 'munition-logee', value: 2 }] });
    expect(resolveSoinDEtat(t, 'munition-logee', 3, true, G, cat, 3, auxDes(desDuTest, cat), 0)).toEqual([entreeDeFait(t, { genre: 'etat', cible: 't', camp: campOf(t), id: 'munition-logee', valeur: -1 })]);
    expect(stacks(t, 'munition-logee', cat)).toBe(1);
    expect(resolveSoinDEtat(t, 'munition-logee', 0, false, G, cat, 3, auxDes(desDuTest, cat), 0)).toEqual([]);
    expect(stacks(t, 'munition-logee', cat)).toBe(1);
    const t2 = hero({ id: 't2', conditions: [] });
    expect(resolveSoinDEtat(t2, 'munition-logee', 3, true, G, cat, 3, auxDes(desDuTest, cat), 0)).toEqual([{ sorte: 'sansObjet', nom: nomDe(t2), raison: { op: 'removeCondition', etat: 'munition-logee' } }]);
  });
});

/** Infection mineure sur Échec Stupéfiant de Guérison, sous Aux Armes pour que le régime ne masque pas l'offre : la maladie
 *  sourcée à `livre`, les livres des deux cœurs déclarés. LDB 09 l.263 ; CRB 116 l.3-35 */
describe('Infection mineure d’un Échec Stupéfiant de Guérison, lue sur l’offre de la maladie (LDB 09 l.263)', () => {
  const livreDuCoeur = (id: string, coeur: '4e' | '5e') => ({ id, type: 'books' as const, label: id, abbr: id, langue: 'VF', folder: null, coeur });
  const sousInfection = (coeur: '4e' | '5e', livre: string): Catalogue => {
    const { regles, ...documents } = livreDe(sous({ 'combat-aa-blessures': 'aa' }, coeur));
    return composer({
      ...documents,
      'books.json': [...(documents['books.json'] ?? []), livreDuCoeur('livre-de-base', '4e'), livreDuCoeur('core-rulebook-5e', '5e')],
      'maladies.json': [{
        id: 'infection-mineure', type: 'maladies', label: 'Infection mineure', desc: 'Maladie de fixture.', source: { book: livre, page: 1 },
        contractDifficulty: 'accessible', incubation: { dice: { n: 1, sides: 10 }, unite: 'days' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [],
      }],
    }, { regles: regles ?? {}, coeur });
  };
  const infecte = (catalogue: Catalogue): boolean => {
    const patient = hero({ id: 'patient' });
    resolveWoundsHeal(patient, 0, -6, false, auxDes(desDuTest, catalogue), 0, { test: 'guerison', bandages: false }, catalogue);
    return (patient.diseases ?? []).some((d) => d.id === 'infection-mineure');
  };

  it('au cœur 4e, la maladie du livre de base est contractée', () => {
    expect(infecte(sousInfection('4e', 'livre-de-base'))).toBe(true);
  });

  it('au cœur 5e, la maladie du livre de base n’est pas offerte : aucune infection', () => {
    expect(infecte(sousInfection('5e', 'livre-de-base'))).toBe(false);
  });

  /** L'offre décide, pas le cœur : au 5e, la maladie d'un livre sans cœur est offerte et contractée. */
  it('au cœur 5e, la maladie d’un livre sans cœur est offerte et contractée', () => {
    expect(infecte(sousInfection('5e', 'aux-armes'))).toBe(true);
  });
});

/** Chaque refus d'un soin naît en raison typée sur son producteur, sous une Hémorragie de fixture que le Bandage retire. */
describe('le refus d’un soin rend sa raison', () => {
  const HEMORRAGIE = {
    id: 'hemorragique', type: 'etats', label: 'Hémorragie de fixture', desc: 'x', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#ffffff',
    retireParSoins: { label: 'Panser la plaie', difficulty: 'intermediaire', bandage: true },
  };
  const sous = (coeur: '4e' | '5e') => composer({ 'etats.json': [HEMORRAGIE] }, { coeur, regles: {} });
  const sansFiche = hero({ skills: [] });
  const patient = (p: Partial<Combatant> = {}) => hero({ id: 'p', label: 'Patient', wounds: blessuresDeBase(12, 3), skills: [], ...p });
  const dexterite = { test: 'dexterite', bandages: false } as const;
  const guerison = { test: 'guerison', bandages: false } as const;
  const rien: Flow = { kind: 'sequence', etapes: [] };
  const sansTest: Flow = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: 1 }] } };
  const parMetier: Flow = { kind: 'test', test: { skill: { id: 'metier', spec: 'empoisonneur' }, label: 'Remède' }, reussite: rien, echec: rien };
  it.each<[RaisonDuRefus, () => RaisonDuRefus | null]>([
    [{ motif: 'sansFournitures' }, () => refusDuTestDeSoin(sansFiche, 'blessures', guerison, patient(), sous('5e'))],
    [{ motif: 'sansGuerison' }, () => refusDuTestDeSoin(sansFiche, 'blessures', guerison, patient(), sous('4e'))],
    [{ motif: 'poseSansTest' }, () => refusDuTestDeSoin(null, 'bandage', guerison, patient(), sous('5e'))],
    [{ motif: 'pasUnAnimal' }, () => refusDuTestDeSoin(sansFiche, 'blessures', { test: 'soin-aux-animaux', bandages: false }, patient(), sous('4e'))],
    [{ motif: 'dexteriteSansFiche' }, () => refusDuTestDeSoin(null, 'blessures', dexterite, patient(), sous('4e'))],
    [{ motif: 'bandageHorsEtatPanse' }, () => refusDuTestDeSoin(sansFiche, 'blessures', dexterite, patient(), sous('5e'))],
    [{ motif: 'bandageAEngager' }, () => refusDuTestDeSoin(sansFiche, 'hemorragique', dexterite, patient(), sous('5e'))],
    [{ motif: 'dexteriteHorsEtatPanse' }, () => refusDuTestDeSoin(sansFiche, 'blessures', dexterite, patient(), sous('4e'))],
    [{ motif: 'dexteriteSansBandages' }, () => refusDuTestDeSoin(sansFiche, 'hemorragique', dexterite, patient(), sous('4e'))],
    [{ motif: 'remedeAEngager' }, () => refusDuTestDeSoin(sansFiche, 'remede', dexterite, patient(), sous('4e'))],
    [{ motif: 'remedeSansTest' }, () => refusDuTestDeSoin(sansFiche, 'remede', { ...guerison, remede: sansTest }, patient(), sous('4e'))],
    [{ motif: 'remedeASoi' }, () => refusDuTestDeSoin(sansFiche, 'remede', { ...dexterite, remede: sansTest }, sansFiche, sous('4e'))],
    [{ motif: 'testHorsDuRemede' }, () => refusDuTestDeSoin(sansFiche, 'remede', { ...guerison, remede: parMetier }, patient(), sous('5e'))],
    [{ motif: 'sansMetierDEmpoisonneur' }, () => refusDuTestDeSoin(sansFiche, 'remede', { test: 'metier-empoisonneur', bandages: false, remede: parMetier }, patient(), sous('5e'))],
    [{ motif: 'soinDejaRecu' }, () => raisonDeModeDeSoin(patient({ soinRencontreUtilise: true }), 'blessures', sous('4e'))],
    [{ motif: 'soinHorsCombat' }, () => raisonDeModeDeSoinEnCombat(patient(), 'chirurgie', sous('4e'))],
  ])('%o', (raison, verdict) => {
    expect(verdict()).toEqual(raison);
  });
});
