/** Ce que font les objets des mages nommés des Vents de Magie, trouvés par la forme de leur fiche, et les Marques que porte une
 *  créature du bestiaire. VDM 10 l.239 ; VDM 32 l.73-77 ; VDM 56 l.40 ; VDM 95 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { marquesPorteesSchema } from '../data/schemas/grammaire/mecanique/rangees';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { estMenage, hasCondition } from '../engine/conditions';
import { COND } from '../engine/etatsNommes';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { poserLInventaire } from '../engine/items/pose';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { emettreLeDeplacement } from './combatPlacement';
import { attackEnv } from './combat/environnement';
import { castTargetBlock } from './combat/incantation';
import { retientSesCoups } from './combat/oppositionDuCoup';
import { draineCascade } from './cascade.testkit';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { creatureToCombatant, statblockDeLaCreature, statblockToCombatant } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { fireTriggers } from './declenchement';
import { effectivePsychTraits } from '../engine/psychology';
import { ciblePsy } from '../engine/psych/ciblage';

const CAT = catalogueDuBanc();
type Objet = ReturnType<typeof collectionDuCatalogue<'trappings'>>[number];
/** Les objets dont la fiche dit `forme`. */
const objets = (forme: (t: Objet) => boolean) => {
  const ids = collectionDuCatalogue('trappings', CAT).filter(forme).map((t) => t.id as string);
  if (!ids.length) throw new Error('aucun objet de cette forme');
  return ids;
};
const declenche = (trigger: string, op: string) => (t: Objet) => (t.effects ?? []).some((e) => e.trigger === trigger && JSON.stringify(e.flow).includes(`"op":"${op}"`));

let banc: Banc;
let H: Combatant;
let E: Combatant;
const lu = (id: string) => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true });
  const duel = heroFaceAUnEnnemi(banc, testScene());
  [H, E] = [lu(duel.H.id), lu(duel.E.id)];
});
const donner = (c: Combatant, id: string) => poserLInventaire(c, [...(c.items ?? []), { ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: 'o', equipped: true } as ItemInstance]);
const deSlaanesh = (c: Combatant) => { c.groups = [...(c.groups ?? []), 'slaanesh'] as Combatant['groups']; return c; };
const ARC = { label: 'Arc', type: 'distance', qualities: [], damage: { plusBF: false, flat: 3 } } as unknown as Weapon;
const EPEE = { label: 'Épée', type: 'melee', qualities: [], damage: { plusBF: true, flat: 4 } } as unknown as Weapon;

describe('les coups ménagés (VDM 95 l.95)', () => {
  const PROJECTILE = { ...collectionDuCatalogue('spells', CAT).find((s) => s.missile && !s.isRitual)! };
  const vu = (par: Combatant, cible: Combatant) => ({
    tir: attackEnv(banc.getState, par, cible, ARC).blocked, melee: attackEnv(banc.getState, par, cible, EPEE).blocked,
    projectile: castTargetBlock(banc.getState, par, PROJECTILE, cible)?.refus?.motif ?? null,
    retenu: retientSesCoups(banc.getState(), false, par, cible),
  });
  it.each(objets((t) => !!t.passive?.some((p) => p.op === 'coupsMenages')))('%s : seul qui est du Groupe ne tire pas, ne lance aucun Projectile et retient ses coups', (id) => {
    E.pos = { x: H.pos!.x + 1, y: H.pos!.y };
    const libre = { tir: null, melee: null, projectile: null, retenu: false };
    expect(vu(E, H)).toEqual(libre);
    donner(H, id);
    expect(estMenage(H, E, CAT)).toBe(false);
    expect(vu(E, H)).toEqual(libre);
    deSlaanesh(E);
    expect(vu(E, H)).toEqual({ tir: 'cibleInattaquable', melee: null, projectile: 'cibleInattaquable', retenu: true });
    expect(vu(H, E), 'le porteur, lui, frappe').toEqual(libre);
  });
  it.each(objets((t) => !!t.passive?.some((p) => p.op === 'aura' && p.passive.some((q) => q.op === 'grantPsychTrait'))))('%s : seul qui est du Groupe hait le porteur, tant qu’il est porté', (id) => {
    const haines = () => {
      banc.setState((s) => ({ battle: { ...s.battle! } }));
      return effectivePsychTraits(lu(E.id), CAT).filter((p) => p.type === 'haine').map((p) => p.cible);
    };
    donner(lu(H.id), id);
    expect(haines()).toEqual([]);
    deSlaanesh(lu(E.id));
    expect(haines()).toEqual([ciblePsy.individu(H.id)]);
    poserLInventaire(lu(H.id), []);
    expect(haines()).toEqual([]);
  });
});

it.each(objets(declenche('onDeplacement', 'incomingAttackMod')))('%s : qui se déplace au combat est plus dur à toucher de loin, un Round ; jamais hors combat (VDM 32 l.77)', (id) => {
  donner(H, id);
  const gardes = (c: Combatant) => (c.activeEffects ?? []).filter((e) => JSON.stringify(e).includes('incomingAttackMod')).length;
  emettreLeDeplacement(banc.getState, banc.setState, E);
  expect(gardes(H), 'le déplacement d’un autre').toBe(0);
  for (const fois of [1, 2]) {
    emettreLeDeplacement(banc.getState, banc.setState, H);
    expect(gardes(H), `déplacement ${fois}`).toBe(1);
  }
  E.camp = 'groupe';
  [H.mountId, E.riderId, E.pos] = [E.id, H.id, H.pos];
  emettreLeDeplacement(banc.getState, banc.setState, E);
  expect([gardes(H), gardes(E)], 'porté par sa monture, tous deux').toEqual([1, 1]);
  const seul = combattantDeTest({ id: 'seul', camp: 'groupe', wounds: blessuresDeBase(20) });
  donner(seul, id);
  banc.setState({ battle: null, party: [seul] });
  emettreLeDeplacement(banc.getState, banc.setState, seul);
  expect(gardes(seul)).toBe(0);
});

it.each(objets(declenche('onTurnStart', 'gainResource')))('%s : à bout de Chance, un Point revient au début du tour ou dans l’heure ; il n’en vient aucun de plus (VDM 56 l.40)', (id) => {
  donner(H, id);
  for (const quand of ['onTurnStart', 'onHorloge'] as const) {
    H.fortune = 0;
    fireTriggers(banc.getState, H, quand, { set: banc.setState, heures: 1 } as never);
    expect(H.fortune, quand).toBe(1);
    fireTriggers(banc.getState, H, quand, { set: banc.setState, heures: 1 } as never);
    expect(H.fortune, `${quand}, encore`).toBe(1);
  }
});

it.each(objets((t) => !!t.passive?.some((p) => p.op === 'gesteOffert' && JSON.stringify(p.flow).includes('"focalisation"'))))('%s : son aide se demande, puis coûte un Test (VDM 95 l.77)', (id) => {
  for (const [de, subi] of [[1, [false, 0]], [99, [true, 1]]] as const) {
    const h = combattantDeTest({ id: 'h', camp: 'groupe', wounds: blessuresDeBase(20), corruption: 0 });
    donner(h, id);
    banc.setState({ battle: null, party: [h], pendingCascade: null });
    const porteur = () => banc.getState().party[0];
    const [offre] = offresDesGestesOfferts(banc.getState(), 'h');
    banc.actions.jouerLeGesteOffert('h', offre.id);
    const p = banc.getState().pendingCascade!;
    const etape = p.participants[p.cursor];
    banc.getState().jetLancer('cascade', etape.id);
    banc.getState().jetImposerLeResultat('cascade', de, etape.id);
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);
    expect([hasCondition(porteur(), COND.extenue), porteur().corruption ?? 0], `dé ${de}`).toEqual(subi);
    expect(JSON.stringify(porteur().activeEffects), 'l’aide reste due').toContain('focalisation');
  }
});

describe('les Marques d’une créature du bestiaire (VDM 10 l.239)', () => {
  const marquees = collectionDuCatalogue('creatures', CAT).filter((c) => c.marques?.length);
  it.each(marquees.map((c) => [c.id, c] as const))('%s les porte à vie, sans l’État passager de leur apparition, et son statbloc copié aussi', (_id, fiche) => {
    const copie = statblockDeLaCreature(fiche, 'm', sourceDeLaGraine, CAT);
    for (const c of [creatureToCombatant(fiche, 'm', sourceDeLaGraine, { x: 0, y: 0 }, undefined, CAT), statblockToCombatant(copie, 'm', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, CAT)]) {
      const portees = (c.activeEffects ?? []).filter((e) => e.source?.kind === 'rangee' && e.duration?.scale === 'permanent').map((e) => (e.source as { id: string }).id);
      expect(new Set(portees)).toEqual(new Set(fiche.marques));
      expect(c.conditions).toEqual([]);
    }
  });
  it('une rangée d’aucune table n’est la Marque de personne', () => {
    const fautes = (marques: string[]) => parserSousCatalogue(marquesPorteesSchema, marques, CAT).error?.issues.map((i) => i.path) ?? [];
    const [connue] = marquees[0].marques!;
    expect([fautes([connue]), fautes([connue, 'rangee-inconnue'])]).toEqual([[], [[1]]]);
  });
  it('une Marque change la fiche par ses effets', () => {
    const avec = (marques: string[] | undefined) => creatureToCombatant({ ...marquees[0], marques } as never, 'm', sourceDeLaGraine, { x: 0, y: 0 }, undefined, CAT);
    const change = rangeesNommees(CAT).filter(({ rangee }) => marquees.some((m) => m.marques!.includes(rangee.id as string)) && rangee.ops.some((o) => o.op !== 'condition'));
    expect(change.length).toBeGreaterThan(0);
    for (const { rangee } of change) expect(JSON.stringify({ ...avec([rangee.id as string]), id: '' }), rangee.id).not.toBe(JSON.stringify({ ...avec(undefined), id: '' }));
  });
});
