/**
 * Les clauses que des Sorts posent sur ce que la cible porte, teste, charge ou subit, chacune jouée de l'incantation à son
 * lecteur. MyEdO/game#7528
 */
import { describe, expect, it } from 'vitest';
import { severiteDuPorteur } from '../engine/critical';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { cibleDuTest, jeterLeDe, relancer, type JetDeTest } from '../engine/tests';
import { COND, drDesEffets, stacks, testStatePenaltyParts } from '../engine/conditions';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { effectiveMovement, encumbrancePenalties } from '../engine/encumbrance';
import { rachatsPortes } from '../engine/rachat';
import { sansVoix, sonParvient } from '../engine/voix';
import type { Combatant, ItemInstance } from '../engine/types';
import { applyAttackResult, castCommitZone } from './combatFlow';
import { contexteDeQuiSOppose } from './combat/triggeredTest';
import { draineEtapes } from './cascade.testkit';
import { jouerLeRachat } from './consumableFlow';
import { actionDePlusOfferte } from './endTurnGuard';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { alliesAPorteeDeVoix } from './monde/commandTeam';
import { auCombat, CAT, dits, incanter, MORT_VIVANT, repondre, sort, valider } from './optionsDeSurincantation.testkit';
import type { Banc } from './banc.testkit';

const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...plus });
const cles = (banc: Banc) => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]?.options?.map((o) => o.key) ?? []; };
const uids = (c: Combatant) => (c.items ?? []).map((i) => i.uid);
/** Les ops de nom `op` écrites où que ce soit sous `x`. */
const opsEcrites = (x: unknown, op: string): unknown[] => {
  if (!x || typeof x !== 'object') return [];
  return [...((x as { op?: string }).op === op ? [x] : []), ...Object.values(x).flatMap((v) => opsEcrites(v, op))];
};
/** Incante `id` sur `cible`, l'`effet` de sa fenêtre retenu. */
function choisir(combat: ReturnType<typeof auCombat>, id: string, cible: string, effet?: string) {
  const { banc } = combat;
  incanter(combat, id, cible, effet);
  if (banc.getState().pendingCast?.zone) castCommitZone(banc.getState, banc.setState, { x: 3, y: 4 });
  valider(banc);
  return combat;
}
/** Incante `id` sur `cible` et répond à ses choix. */
function lancer(combat: ReturnType<typeof auCombat>, id: string, cible: string, ...reponses: string[]) {
  incanter(combat, id, cible);
  valider(combat.banc);
  repondre(combat.banc, ...reponses);
  return combat;
}
const jet = (porteur: string, teste: JetDeTest['teste'], plus: Partial<JetDeTest> = {}): JetDeTest => ({ porteur, teste, ...plus });
/** Le DR et le dé d'un Test à 50, le dé à 35. */
const tester = (j: JetDeTest) => { const r = jeterLeDe(j, 35, cibleDuTest(50, 'intermediaire')); return [r.sl, r.roll]; };
const LANGUE = { skill: { id: 'langue', spec: 'magick' } };

describe('Poids des années (VDM 09 l.448-451)', () => {
  const cible = (plus: Partial<Combatant> = {}) => auCombat({ id: 'c', x: 3, kind: 'heros', plus: { items: [
    objet('veste-de-cuir'), objet('dague', { qualities: [{ id: 'solide' }, { id: 'raffine' }] }), objet('epee', { qualities: [{ id: 'magique' }] }), objet('hallebarde', { enc: 9 })], ...plus } });

  it('effrite un objet sans magie, d’Encombrement 2 au plus', () => {
    const c = cible();
    incanter(c, 'poids-des-annees', 'c');
    valider(c.banc);
    expect(cles(c.banc)).toEqual(['objet/veste-de-cuir', 'solide/dague', 'creature', 'aucun']);
    repondre(c.banc, 'objet/veste-de-cuir');
    expect(uids(c.qui('c'))).toEqual(['dague', 'epee', 'hallebarde']);
  });

  it('un point d’Encombrement de plus tous les 2 DR', () => {
    const offre = (dr: number) => {
      const combat = auCombat({ id: 'c', x: 3, kind: 'heros', plus: { items: [objet('veste-de-cuir', { enc: 4 })] } });
      incanter(combat, 'poids-des-annees', 'c');
      combat.banc.getState().jetRegler('incantation', 'surincantationOption', dr);
      valider(combat.banc);
      return cles(combat.banc);
    };
    expect([offre(0), offre(4)]).toEqual([['creature', 'aucun'], ['objet/veste-de-cuir', 'creature', 'aucun']]);
  });

  it('un objet Solide reste, sans aucun Atout', () => {
    const { qui } = lancer(cible(), 'poids-des-annees', 'c', 'solide/dague');
    const dague = qui('c').items!.find((i) => i.uid === 'dague')!;
    expect(dague.enchants).toEqual([expect.objectContaining({ removeType: 'atout' })]);
    expect(qui('c').activeEffects?.find((e) => e.enchantRef)?.duration).toEqual({ scale: 'permanent' });
  });

  it('épargne les créatures végétales', () => {
    expect(JSON.stringify(sort('poids-des-annees').effects)).toContain('"exceptGroups":["demon","mort-vivant","farfadets-dryades-lemures-et-hommes-arbres"]');
  });
});

describe('Malédiction de douleur paralysante (LDB 49)', () => {
  const armes = () => ({ items: [objet('epee'), objet('bouclier')], loadouts: [{ id: 's', main: 'epee', secondaire: 'bouclier' }], activeLoadoutId: 's' }) as Partial<Combatant>;
  const sur = (o: string) => {
    const combat = auCombat({ id: 'c', x: 3, plus: armes() });
    recomputeLoadout(combat.qui('c'), CAT);
    return lancer(combat, 'malediction-de-douleur-paralysante', 'c', o).qui('c');
  };
  const seq = (c: Combatant) => (c.traumas ?? []).map((t) => [t.traumaId, t.location]);

  it('prive du bras ou de la jambe désignés le temps du Sort', () => {
    expect(seq(sur('bras-gauche'))).toEqual([['main-bras-ampute', 'brasG']]);
    expect(seq(sur('bras-droit'))).toEqual([['main-bras-ampute', 'brasD']]);
    expect(seq(sur('jambe-gauche'))).toEqual([['membre-inferieur-ampute', 'jambeG']]);
    const droite = sur('jambe-droite');
    expect(seq(droite)).toEqual([['membre-inferieur-ampute', 'jambeD']]);
    expect(droite.activeEffects?.find((e) => e.sequelles)?.duration).toMatchObject({ scale: 'rounds' });
  });

  it('le bras désigné lâche ce qu’il tenait, l’autre le garde', () => {
    const tenus = (c: Combatant) => (c.weapons ?? []).map((w) => w.uid);
    expect(tenus(sur('bras-gauche')).some((u) => u?.includes('epee'))).toBe(true);
    expect(tenus(sur('bras-droit')).some((u) => u?.includes('epee'))).toBe(false);
  });
});

describe('Les rangées « inutilisable » des Blessures critiques (LDB 18 l.110-140 ; AA 07 l.113-176)', () => {
  const entrees = CAT['criticals.json'].flatMap((t) => t.entries);
  const partie = (id: string) => {
    const e = entrees.find((x) => x.id === id)!;
    const op = [...(e.ops ?? []), ...(e.escalation?.medicalAidGate?.disable ?? [])].find((o) => o.op === 'maxWeaponHands');
    return op?.op === 'maxWeaponHands' ? op.membreInutilisable : undefined;
  };
  it.each([['choc-violent-au-bras', 'main'], ['clef-de-bras', 'bras'], ['clavicule-tordue', 'bras'], ['epaule-luxee', 'bras'], ['aa-bras-11', 'main'], ['aa-bras-51', 'bras'], ['aa-corps-41', 'bras'], ['aa-bras-96', 'bras']])(
    '%s prive de %s', (id, membre) => { expect(partie(id)).toBe(membre); });

  it('aa-jambe-81 perd la jambe, comme `tendon-rompu`', () => {
    for (const id of ['tendon-rompu', 'aa-jambe-81']) expect(entrees.find((e) => e.id === id)!.traumas, id).toContain('membre-inferieur-ampute');
  });
});

describe('Les ajouts au prochain Test (VDM 05 l.435, l.486 ; VDM 07)', () => {
  it('Méthode essai-erreur : +2 DR au prochain Test de la Compétence, une fois, ses relances comprises', () => {
    choisir(auCombat({ id: 'c', x: 3, kind: 'heros' }), 'methode-essai-erreur', 'c', 'competence/perception');
    const perception = jet('c', { skill: { id: 'perception' } });
    expect(tester(jet('c', { skill: { id: 'esquive' } }))).toEqual([2, 35]);
    expect(tester(perception)).toEqual([4, 35]);
    expect(relancer(() => tester(perception))).toEqual([4, 35]);
    expect(tester(perception)).toEqual([2, 35]);
  });

  it('Réfraction prismatique : +1 DR à une seule Incantation du Domaine, sous 2 Rounds', () => {
    expect(opsEcrites(sort('refraction-prismatique-de-habermas').effects, 'grantReverseToken')).toEqual([{ op: 'grantReverseToken', skill: { id: 'langue', spec: 'magick' }, contexte: 'incantation', domaines: ['$arg'], dr: 1, durationRounds: 2 }]);
  });

  it('le jeton d’un Domaine ne vaut qu’à une Incantation de ce Domaine', () => {
    const { qui } = auCombat({ id: 'c', x: 3 });
    qui('l').activeEffects = [{ label: 'R', bonus: 0, duration: { scale: 'rounds', left: 2 }, reverseToken: { skill: { id: 'langue', spec: 'magick' }, contexte: 'incantation', domaines: ['feu'], dr: 1 } } as never];
    expect(tester(jet('l', LANGUE, { contexte: 'incantation', domaine: 'mort' }))).toEqual([2, 35]);
    expect(tester(jet('l', LANGUE))).toEqual([2, 35]);
    expect(tester(jet('l', LANGUE, { contexte: 'incantation', domaine: 'feu' }))).toEqual([3, 35]);
    expect(tester(jet('l', LANGUE, { contexte: 'incantation', domaine: 'feu' }))).toEqual([2, 35]);
  });

  it('Prémonition : ± 10 au dé du prochain Test choisi, un seul effet à la fois', () => {
    const combat = lancer(auCombat({ id: 'c', x: 3 }), 'premonition', 'l', 'lancer-moins/esquive');
    expect(tester(jet('l', { skill: { id: 'esquive' } }))).toEqual([3, 25]);
    expect(tester(jet('l', { skill: { id: 'esquive' } }))).toEqual([2, 35]);
    const plus = lancer(auCombat({ id: 'c', x: 3 }), 'premonition', 'l', 'lancer-plus/calme');
    expect(tester(jet('l', { skill: { id: 'calme' } }))).toEqual([1, 45]);
    expect([combat, plus].map(({ qui }) => (qui('l').activeEffects ?? []).filter((e) => e.reverseToken).length)).toEqual([expect.any(Number), 1]);
  });
});

describe('Les contextes de Test nommés', () => {
  it('Intention inspirée : +2 DR pour résister au Charme et à l’Intimidation (VDM 04)', () => {
    const c = choisir(auCombat({ id: 'c', x: 3, kind: 'heros' }), 'intention-inspiree', 'c').qui('c');
    const dr = (competence: string) => drDesEffets(c, contexteDeQuiSOppose({ skill: { id: competence } } as never), CAT).map((l) => l.dr);
    expect([dr('charme'), dr('intimidation'), dr('commandement')]).toEqual([[2], [2], []]);
  });

  it('Traversée rapide : +10 pour éviter Empêtré, porté par les Tests dont l’échec le pose (VDM 11 l.475)', () => {
    const { qui } = choisir(auCombat({ id: 'c', x: 3 }), 'traversee-rapide', 'l');
    const lignes = (contexte?: 'empetre') => testStatePenaltyParts(qui('l'), 'esquive', contexte ? { contexte } : {}, CAT).reduce((n, l) => n + l.value, 0);
    expect([lignes(), lignes('empetre')]).toEqual([0, 10]);
  });
});

describe('Ce que la cible subit ou charge', () => {
  it('Amarante : 10 de moins au jet des Tableaux des Critiques (VDM 09 l.254)', () => {
    const c = choisir(auCombat({ id: 'c', x: 3 }), 'amarante', 'l').qui('l');
    for (const jeu of ['ldb', 'aa'] as const) expect(severiteDuPorteur(jeu, c, 0, CAT)).toBe(-10);
  });

  it('Plume de plomb : deux paliers de Surcharge de plus, ou aucun (LDB 48)', () => {
    const lourd = { characteristics: { force: 20, endurance: 20 }, items: [objet('hallebarde', { enc: 9 })] } as Partial<Combatant>;
    const sous = (o: string, plus: Partial<Combatant>) => encumbrancePenalties(choisir(auCombat({ id: 'c', x: 3, plus }), 'plume-de-plomb', 'c', o).qui('c'), CAT).tier;
    expect(sous('surcharger', { items: [] })).toBe(2);
    expect(sous('alleger', lourd)).toBe(0);
  });

  it('L’appel de Vanhel : une Action ou un Mouvement de plus aux seuls Morts-vivants, à leur prochain Tour (LDB 50 l.81)', () => {
    const offre = (o: string, plus?: Partial<Combatant>) => {
      const { banc, qui } = choisir(auCombat({ id: 'c', x: 3, plus }), 'l-appel-de-vanhel', 'c', o);
      const c = qui('c');
      return [actionDePlusOfferte({ ...c } as Combatant, { ...banc.getState().battle!, acted: true } as never, CAT), (c.activeEffects ?? []).flatMap((e) => e.passive ?? []).map((p) => p.op)];
    };
    expect(offre('action', MORT_VIVANT)).toEqual([true, ['actionSupplementaire']]);
    expect(offre('mouvement', MORT_VIVANT)[1]).toEqual(['moveScale']);
    expect(offre('action')[1]).toEqual([]);
  });
});

describe('Les clauses sous un choix', () => {
  /** Le Round suivant s'ouvre, les Tours de tous passés. */
  const roundSuivant = ({ banc }: ReturnType<typeof auCombat>) => {
    const depart = banc.getState().battle!.round;
    for (let i = 0; i < 12 && banc.getState().battle!.round === depart; i++) { banc.getState().terminerLeTour(); draineEtapes(banc.getState); }
    lancerLeRoundDu(banc);
    draineEtapes(banc.getState);
    expect(banc.getState().battle!.round).toBe(depart + 1);
  };
  const etats = (c: Combatant) => (c.conditions ?? []).map((e) => e.id);

  it('Charme changeant, l’air mort : ni pas, ni Action, ni parole, les sens intacts (VDM 08 l.286)', () => {
    const combat = lancer(auCombat({ id: 'c', x: 3, kind: 'heros' }), 'charme-changeant', 'c', 'mort');
    const c = combat.qui('c');
    expect([effectiveMovement(c, CAT), !!sansVoix(c, CAT), !!c.loseNextAction, !!c.loseNextMovement, etats(c)]).toEqual([0, true, true, true, []]);
    combat.banc.getState().terminerLeTour();
    expect(combat.qui('c').activeEffects?.flatMap((e) => e.effects ?? []).map((e) => e.trigger)).toEqual(['onRoundStart']);
  });

  /** Chut ! sur `c`, un allié contigu et un tiers à l'écart. */
  const chut = (forme: string) => {
    const combat = auCombat({ id: 'c', x: 3, kind: 'heros' }, { id: 'loin', x: 8, kind: 'heros' });
    combat.qui('l').characteristics['force-mentale'] = 40;
    return choisir(combat, 'chut', 'c', forme);
  };
  const deplacer = ({ banc, qui }: ReturnType<typeof auCombat>, id: string, x: number) => { qui(id).pos = { x, y: 4 }; banc.setState({ battle: { ...banc.getState().battle! } }); };

  it('Chut !, aucun son à l’intérieur : muet qui est dans l’aura, tant qu’il y est ; elle suit la cible (VDM 08 l.299-303)', () => {
    const combat = chut('interieur');
    const muets = () => ['l', 'c', 'loin'].filter((id) => sansVoix(combat.qui(id), CAT) !== null);
    expect(muets()).toEqual(['l', 'c']);
    deplacer(combat, 'c', 7);
    expect(muets()).toEqual(['c', 'loin']);
  });

  it('Chut ! : ce qu’un son traverse selon la forme retenue (VDM 08 l.301-303)', () => {
    const sons = (forme: string) => { const { qui } = chut(forme); return (['c>loin', 'loin>c', 'c>l'] as const).filter((p) => { const [de, vers] = p.split('>'); return sonParvient(qui(de), qui(vers)); }); };
    expect([sons('sortie'), sons('entree'), sons('interieur')]).toEqual([['loin>c', 'c>l'], ['c>loin', 'c>l'], ['loin>c']]);
  });

  it('Chut ! : un ordre ne s’entend pas au travers', () => {
    const ordres = (forme: string) => { const { banc, qui } = chut(forme); return alliesAPorteeDeVoix(banc.getState().scene, qui('c'), banc.getState().battle!.combatants).map((x) => x.id); };
    expect([ordres('sortie'), ordres('entree'), ordres('interieur')]).toEqual([['l'], ['l', 'loin'], []]);
  });

  it('Chut ! : un coup de feu n’effraie pas au travers la bête Nerveuse (LDB 85 l.249)', () => {
    const brises = (forme: string) => {
      const { banc, qui } = chut(forme);
      qui('loin').traits = [{ id: 'nerveux' }];
      applyAttackResult(banc.getState, banc.setState, qui('c'), qui('l'), armeDeTest('pistolet'), { hit: false, attackerRoll: 72, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST });
      draineEtapes(banc.getState);
      return stacks(qui('loin'), COND.brise);
    };
    expect([brises('sortie'), brises('entree'), brises('interieur')]).toEqual([0, 3, 0]);
  });

  it('Chut ! ne prend pas sur qui ne le souhaite pas (VDM 08 l.299)', () => {
    const { qui } = choisir(auCombat({ id: 'c', x: 3 }), 'chut', 'c', 'interieur');
    expect(sansVoix(qui('c'), CAT)).toBeNull();
  });

  const cuirasse = () => auCombat({ id: 'c', x: 3, plus: { armour: { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 } } });
  const armure = (c: Combatant) => Object.values(c.armour).reduce((n, v) => n + v, 0);

  it('Inscription, le jet d’acide : le Point d’Armure tombe au bout de 10 Rounds (VDM 05 l.397)', () => {
    const combat = choisir(cuirasse(), 'inscription', 'c');
    expect(combat.qui('c').wounds.current).toBeLessThan(60);
    for (let n = 0; n < 9; n++) roundSuivant(combat);
    expect(armure(combat.qui('c'))).toBe(12);
    roundSuivant(combat);
    expect(armure(combat.qui('c'))).toBe(11);
    expect(rachatsPortes(combat.qui('c'))).toEqual([]);
  });

  it.each<[string, string, Combatant['kind']]>([['lui-même', 'l', 'ennemi'], ['un allié', 'c', 'heros']])('Inscription gravée sur ce que porte %s n’inflige rien (VDM 05 l.395)', (_, cible, kind) => {
    const combat = choisir(auCombat({ id: 'c', x: 3, kind }), 'inscription', cible);
    expect(dits(combat.banc)).toContain('Vous gravez une surface en métal');
    const c = combat.qui(cible);
    expect([c.wounds.current, c.activeEffects ?? []]).toEqual([c.wounds.max, []]);
  });

  it('Inscription : l’acide enlevé à temps ne ronge rien', () => {
    const combat = choisir(cuirasse(), 'inscription', 'c');
    const [acide] = rachatsPortes(combat.qui('c'));
    expect(acide.id).toBe('spells/inscription');
    jouerLeRachat(combat.banc.getState, combat.banc.setState, combat.qui('c'), acide);
    draineEtapes(combat.banc.getState, 1);
    expect(rachatsPortes(combat.qui('c'))).toEqual([]);
    for (let n = 0; n < 11; n++) roundSuivant(combat);
    expect(armure(combat.qui('c'))).toBe(12);
  });
});

describe('Plus de clause de règle en texte', () => {
  it.each(['poids-des-annees', 'methode-essai-erreur', 'refraction-prismatique-de-habermas', 'intention-inspiree', 'traversee-rapide', 'amarante', 'plume-de-plomb', 'l-appel-de-vanhel', 'chut'])(
    '%s n’a plus de `narrative`', (id) => { expect(JSON.stringify(sort(id).effects)).not.toContain('"narrative"'); });

  it('Cautériser ne redit pas l’Inconscient que le Sort pose (LDB 48)', () => {
    expect(JSON.stringify(opsEcrites(sort('cauteriser').effects, 'narrative'))).not.toContain('Inconscient');
  });
});

describe('Le métal des objets', () => {
  it.each(['couteau-de-lancer', 'hache-de-lancer', 'pistolet', 'arquebuse', 'clef', 'clou', 'ciseau', 'menottes', 'marteau', 'pelle', 'piege-a-homme', 'outils-de-crochetage', 'trident-de-triton'])(
    '%s est en métal', (id) => { expect(itemFromTrappingById(id, idsDeTest)!.matiere).toBe('metal'); });
  it.each(['veste-de-cuir', 'baton-de-combat', 'corde', 'fiole-d-ichor-demoniaque'])('%s ne l’est pas', (id) => { expect(itemFromTrappingById(id, idsDeTest)!.matiere).not.toBe('metal'); });
});
