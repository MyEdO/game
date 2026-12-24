/**
 * Ce qu'un Sort pose sur une fiche pour sa durée : un Bonus de Caractéristique, des PA contre une matière, une atténuation
 * bornée à un Type de Dégâts, l'Avantage refusé, l'Encombrement changé, la mutation mentale tue, un Talent pris de nouveau,
 * une Compétence pour Indice, un DR réservé à un contexte, l'objet retouché. LDB 48 l.134, l.241, l.262, l.329, l.411,
 * l.446, l.480-486, l.530, l.737 ; CRB 070 l.521, l.529 ; CRB 071 l.113, l.147, l.167, l.229, l.299, l.392, l.446, l.454-464,
 * l.482 ; CRB 074 l.91
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonusDe, effectiveArmourAt, effectiveChar } from './characteristics';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { peutGagnerLElan } from './elan';
import { encumbrancePenalties, maxEncumbrance } from './encumbrance';
import { idsDeTest } from './idsDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { synchroniserLaMagieDesObjets } from './magieDesObjets';
import { attenuationsSubies, typeAnnule } from './mitigation';
import { foisDuChoix, resoudreLeChoixDOp, type OpAChoix } from './opAChoix';
import { applyOps, incomingDamageNullified, skillDRBonusLines, type GameOp, type OpsCtx } from './ops';
import { resolveQualities } from './qualities/dispatch';
import { skillBaseValue } from './skills';
import { effectiveTalents } from './talentsPossedes';
import { passiveMods } from './trauma';
import type { Combatant, ItemInstance } from './types';

const COEURS = ['4e', '5e'] as const;
const catDe = (coeur: (typeof COEURS)[number]): Catalogue => composer(BIBLIOTHEQUE, { regles: {}, coeur });
const porteur = (over: SurchargeDeCombattant = {}): Combatant =>
  combattantDeTest({ id: 'p', label: 'P', kind: 'heros', ...over, characteristics: { force: 34, endurance: 34, agilite: 41, 'force-mentale': 42, ...over.characteristics } });
/** Joue `ops` sur `c` comme un Sort de trois Rounds de `c`. */
const jouer = (c: Combatant, ops: object[], cat: Catalogue, ctx: Partial<OpsCtx> = {}): Combatant => {
  applyOps(c, ops as GameOp[], { idNeuf: idsDeTest, auteurId: c.id, caster: c, catalogue: cat, defaultDurationRounds: 3, now: 0, ...ctx });
  return c;
};
const objet = (over: Partial<ItemInstance> = {}): ItemInstance => ({ uid: 'o', label: 'Objet de test', kind: 'misc', enc: 0, qualities: [], equipped: false, ...over }) as ItemInstance;

describe.each(COEURS)('au cœur %s', (coeur) => {
  const cat = catDe(coeur);

  it('`bonusMod` change le Bonus, jamais la Caractéristique', () => {
    const c = jouer(porteur(), [{ op: 'bonusMod', characteristic: 'endurance', amount: 2 }], cat);
    expect([bonusDe(c, 'endurance', undefined, cat), effectiveChar(c, 'endurance', cat), bonusDe(c, 'force', undefined, cat)]).toEqual([5, 34, 3]);
  });

  it('`ap.matiereDeLArme` ne vaut que contre cette matière', () => {
    const c = jouer(porteur(), [{ op: 'ap', amount: 3, matiereDeLArme: 'metal' }], cat);
    const pa = (matiere?: 'metal' | 'leather', type: 'melee' | 'ranged' = 'melee') => effectiveArmourAt(c, 'corps', cat, { type, matiere } as never);
    expect([pa('metal'), pa('metal', 'ranged'), pa('leather'), pa(), effectiveArmourAt(c, 'corps', cat)]).toEqual([3, 3, 0, 0, 0]);
  });

  it('`mitigateIncoming` borné à un Type n’annule que lui, et laisse passer la magie sous `unlessKeyword`', () => {
    const c = jouer(porteur(), [{ op: 'mitigateIncoming', mode: 'nullify', types: ['feu'], unlessKeyword: 'magic' }], cat);
    expect([typeAnnule(c, ['feu'], false, cat), typeAnnule(c, ['feu'], true, cat), typeAnnule(c, ['froid'], false, cat)]).toEqual([true, false, false]);
    expect(incomingDamageNullified(c, porteur({ id: 'a' }), false, cat)).toBe(false);
  });

  it('des Dégâts du Type annulé ne blessent pas', () => {
    const blesser = (c: Combatant) => {
      const avant = c.wounds.current;
      applyOps(c, [{ op: 'wounds', amount: 5, typeDeDegats: { id: 'feu' } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: cat });
      return avant - c.wounds.current;
    };
    const garde = jouer(porteur({ wounds: { current: 20, max: 20 } } as never), [{ op: 'mitigateIncoming', mode: 'nullify', types: ['feu'], unlessKeyword: 'magic' }], cat);
    expect([blesser(porteur({ wounds: { current: 20, max: 20 } } as never)), blesser(garde)]).toEqual([5, 0]);
  });

  it('une `sauvegarde` posée garde son Indice et ses Types', () => {
    const c = jouer(porteur(), [{ op: 'mitigateIncoming', mode: 'sauvegarde', indice: 7, types: ['feu'] }], cat, { sourceSpellId: 'egide-de-test' });
    expect(attenuationsSubies(c, 'sauvegarde', cat).map(({ op, effet }) => [op.indice, op.types, effet?.sourceSpellId])).toEqual([[7, ['feu'], 'egide-de-test']]);
  });

  it.each([
    [{ op: 'surcharge', paliers: 2 }, 0, 2],
    [{ op: 'surcharge', paliers: 2 }, 2, 3],
    [{ op: 'surcharge', paliers: 'aucun' }, 3, 0],
  ] as const)('%o sur un porteur au palier %i : palier %i', (op, propre, attendu) => {
    const c = porteur();
    const cap = maxEncumbrance(c, cat);
    c.items = [objet({ enc: propre === 0 ? 0 : cap * propre + 1 })];
    expect(encumbrancePenalties(c, cat).tier).toBe(propre);
    expect(encumbrancePenalties(jouer(c, [op], cat), cat).tier).toBe(attendu);
  });

  it('`ignoreStatePenalties.mutationsMentales` tait le malus d’une mutation mentale, jamais celui d’une physique', () => {
    const mutation = (kind: string) => BIBLIOTHEQUE['mutations.json'].find((m) => m.kind === kind && m.passive?.some((o) => o.op === 'charMod' && o.mod < 0))!;
    const cle = (m: { passive?: readonly GameOp[] }) => m.passive!.find((o) => o.op === 'charMod' && o.mod < 0) as Extract<GameOp, { op: 'charMod' }>;
    const mentale = mutation('mentale');
    const physique = mutation('physique');
    const c = porteur({ mutations: [{ ...mentale, roll: 0 }, { ...physique, roll: 0 }] } as never);
    const malus = () => passiveMods(c, cat).flatMap(({ src, op }) => (src?.category === 'mutations' && op.op === 'charMod' && op.mod < 0 ? [src.id] : []));
    expect(cle(mentale).mod).toBeLessThan(0);
    expect(new Set(malus())).toEqual(new Set([mentale.id, physique.id]));
    jouer(c, [{ op: 'ignoreStatePenalties', mutationsMentales: true }], cat);
    expect(new Set(malus())).toEqual(new Set([physique.id]));
  });

  it('`grantTalent.deNouveau` s’ajoute au Talent possédé et à chaque prise', () => {
    const fois = (c: Combatant) => effectiveTalents(c, cat).find((t) => t.talentId === 'seigneur-de-guerre')?.times ?? 0;
    const prise = { op: 'grantTalent', talent: { id: 'seigneur-de-guerre' }, deNouveau: true };
    const c = porteur({ talents: [{ talentId: 'seigneur-de-guerre', times: 1 }] });
    expect([fois(porteur()), fois(jouer(porteur(), [prise], cat)), fois(jouer(c, [prise, prise], cat))]).toEqual([0, 1, 3]);
  });

  it('`{ skillOf }` lit la valeur de la Compétence, Avances comprises', () => {
    const c = porteur({ skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 12 }] } as never);
    jouer(c, [{ op: 'grantTrait', trait: { id: 'vol', value: { skillOf: { id: 'athletisme' } } } }], cat);
    expect(c.traits?.find((t) => t.id === 'vol')?.value).toBe(skillBaseValue(c, { skill: { id: 'athletisme' } }, cat));
    expect(skillBaseValue(c, { skill: { id: 'athletisme' } }, cat)).toBe(53);
  });

  it('`skillDRBonus.contexte` ne compte que dans ce contexte', () => {
    const c = jouer(porteur(), [{ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, contexte: 'dissipation', bonus: { bonusOf: 'force-mentale' } }], cat);
    const dr = (contexte?: 'dissipation' | 'incantation') => skillDRBonusLines(c, { id: 'langue', spec: 'magick' }, { contexte }, cat).map((l) => l.dr);
    expect([dr('dissipation'), dr('incantation'), dr()]).toEqual([[4], [], []]);
  });

  it('`avantageRefuse` sous `engage` ne tient qu’Engagé avec l’émetteur', () => {
    const passive = (engage?: true) => [{ op: 'avantageRefuse', quoi: 'gain', ...(engage ? { engage } : {}) }];
    const sous = (engage: true | undefined, engagedWith: string[]) => {
      const c = porteur({ engagedWith });
      c.passifsProjetes = [{ op: passive(engage)[0], de: 'faucheur' }] as never;
      return peutGagnerLElan(c, cat);
    };
    expect([sous(undefined, []), sous(true, []), sous(true, ['autre']), sous(true, ['faucheur'])]).toEqual([false, true, true, false]);
    expect(peutGagnerLElan(jouer(porteur(), [{ op: 'avantageRefuse', quoi: 'transfert' }], cat), cat)).toBe(true);
  });

  it('les choix d’un enchantement suivent le DR, puis tombent un à un', () => {
    const op = { op: 'augmentWeapon', addQualities: ['magique'], auChoix: ['precise', 'rapide', 'lente'], fois: 0, foisPerSL: { every: 3, amount: 1 } } as unknown as OpAChoix;
    expect([2, 3, 7].map((dr) => foisDuChoix(op, { issue: issueDeMarge(dr) }))).toEqual([0, 1, 2]);
    const [suite] = resoudreLeChoixDOp({ ...op, fois: 2, foisPerSL: undefined } as OpAChoix, 'precise', cat) as unknown as OpAChoix[];
    expect(suite).toMatchObject({ addQualities: ['magique', 'precise'], auChoix: ['precise', 'rapide', 'lente'] });
    expect(resoudreLeChoixDOp(suite, 'lente', cat)).toEqual([{ op: 'augmentWeapon', addQualities: ['magique', 'precise'], removeQualities: ['lente'] }]);
  });

  it('un Défaut retouché se tait jusqu’à la fin du Sort, puis revient ; retiré sans Sort, il ne revient pas', () => {
    const retirer = (ctx: Partial<OpsCtx>) => {
      const c = porteur();
      c.items = [objet({ qualities: [{ id: 'laid' }] as never })];
      jouer(c, [{ op: 'poserDesQualites', retire: ['laid'] }], cat, { objet: 'o', defaultDurationRounds: undefined, ...ctx });
      const lu = () => resolveQualities(c.items![0], cat).map((q) => q.id);
      const pendant = lu();
      synchroniserLaMagieDesObjets(c, { gameTime: 60, pleinAir: false }, cat);
      return [pendant, lu()];
    };
    expect(retirer({ defaultUntilTime: 40 })).toEqual([[], ['laid']]);
    expect(retirer({})).toEqual([[], []]);
  });
});
