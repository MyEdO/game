/** LE SORT SIPHONNÉ (`onSortAdverse`, `detournerLeSort`) : l'adversaire d'un Sort acquis le perd, le prend ou le partage. VDM 96 l.97-112 */
import type { BattleState } from './etatDeBataille';
import { COND } from '../engine/etatsNommes';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes } from './cascade.testkit';
import { ouvrirLIncantation } from './combat/incantation';
import { lancerLeSortGaranti } from './combat/lancement';
import { incantationCourante, incantationEnCours } from './etapeDIncantation';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import type { CascadeStep } from './pendings/cascade';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';

const MISSILE = sortDeTest('sort-siphonne-projectile', { label: 'Trait de test', cn: 2, missile: true, damage: 4, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 } });
const surLaCible = (id: string): SpellData['effects'] => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } }) as SpellData['effects'];
const ZONE = sortDeTest('sort-siphonne-zone', { label: 'Nuée de test', cn: 2, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'area', span: 'diameter', metres: 5 }, effects: surLaCible('aveugle') });
const SOI = sortDeTest('sort-siphonne-soi', { label: 'Hâte de test', cn: 2, target: { kind: 'self' }, duration: { kind: 'rounds', value: 3 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'agilite', mod: 10 }] } } as SpellData['effects'] });
const A_TRENTE_METRES = { kind: 'distance', value: 30, unite: 'm' } as const;
const TROIS = sortDeTest('sort-siphonne-a-trois-cibles', { label: 'Éclats de test', cn: 2, range: A_TRENTE_METRES, target: { kind: 'count', n: 3 }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5 }] } } as SpellData['effects'] });
const OPPOSE = sortDeTest('sort-siphonne-oppose', { label: 'Emprise de test', cn: 2, range: A_TRENTE_METRES, target: { kind: 'count', n: 1 }, opposed: { characteristic: 'force-mentale' }, effects: surLaCible('aveugle') } as Partial<SpellData>);
const CONTACT = sortDeTest('sort-siphonne-de-contact', { label: 'Paume de test', cn: 2, range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, effects: surLaCible('aveugle') } as Partial<SpellData>);
poserLesSorts(MISSILE, ZONE, SOI, TROIS, OPPOSE, CONTACT);

const AVEUGLE_SI_DISSIPE = 'aveugle-si-dissipe-de-test';
const TRAIT_FICTIF = 'rapt-de-sort-de-test';
const catalogueDeLaSuite = () => catalogueAvec({
  'tables.json': [{ id: 'table-de-rapt-de-test', type: 'tables', kind: 'tiree', label: 'Rapt de test', die: { n: 1, sides: 6 }, source: { book: 'livre-de-base', page: 1 },
    entries: [{ id: 'rapt', min: 1, max: 6, label: 'Rapt', ops: [{ op: 'detournerLeSort', par: 'auteur' }] }] }],
  'traits.json': [
    { id: AVEUGLE_SI_DISSIPE, type: 'traits', label: 'Aveuglé si dissipé, de test', source: { book: 'livre-de-base', page: 1 },
      effects: [{ trigger: 'onSonSortDissipe', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' }, value: 1 }] } } }] },
    { id: TRAIT_FICTIF, type: 'traits', label: 'Rapt de Sort de test', source: { book: 'livre-de-base', page: 1 },
      effects: [{ trigger: 'onSortAdverse', on: 'victime', flow: { kind: 'test', test: { characteristic: 'sociabilite', difficulty: 'intermediaire', opposed: { attacker: 'sociabilite' } },
        reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'rollTable', table: { id: 'table-de-rapt-de-test' as never } }] } } } }] },
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite() }); });
const g = (): JeuDuNoyau => banc.getState();
const courante = (): CascadeStep => { const p = g().pendingCascade!; return p.participants[p.cursor]; };
const combattant = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const lanceur = (id: string, camp: 'groupe' | 'ennemis', intelligence: number, avances: number): Combatant => combattantDeTest({
  id, label: id, camp, characteristics: { intelligence, 'force-mentale': 40 }, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: avances }],
});

describe('Le Sort siphonné : l’adversaire d’un Sort acquis le détourne. VDM 96 l.97-112', () => {
  type Camp = 'groupe' | 'ennemis';
  const face = (camp: Camp): Camp => (camp === 'groupe' ? 'ennemis' : 'groupe');
  /** `mage` et `compagnon` font face à `porteur`, du camp `camp`, qui tient `trait` ; `mage` réussit `sort` contre lui. */
  const poser = (camp: Camp, sort: ReturnType<typeof sortDeTest>, { trait = 'siphonnage-de-sort', volonte = 80, traitDuMage, x = [2, 3, 6] }: { trait?: string; volonte?: number; traitDuMage?: string; x?: [number, number, number] } = {}) => {
    const la = (c: Combatant, x: number, valeurs: Partial<Combatant['characteristics']>): Combatant => ({ ...c, pos: { x, y: 2 }, characteristics: { ...c.characteristics, ...valeurs } });
    const combattants = [
      { ...la(lanceur('mage', face(camp), 40, 30), x[0], { 'force-mentale': 20, sociabilite: 10 }), traits: traitDuMage ? [{ id: traitDuMage }] : [] }, la(lanceur('compagnon', face(camp), 30, 0), x[1], {}),
      { ...la(lanceur('porteur', camp, 30, 0), x[2], { 'force-mentale': volonte, sociabilite: 90 }), traits: trait ? [{ id: trait }] : [] },
    ];
    const ids = combattants.map((c) => c.id);
    const battle = { combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
    banc.setState({ party: combattants.filter((c) => c.camp === 'groupe'), battle, mode: 'battle', scene: testScene(), pendingCascade: null });
    ouvrirLIncantation(g, banc.setState, combattants[0], { casterId: 'mage', targetId: sort.target?.kind === 'self' ? 'mage' : 'porteur', spellId: sort.id, missile: !!sort.missile, result: null });
    g().jetLancer('cascade', courante().id);
    g().jetImposerLeResultat('cascade', 21, courante().id);
  };
  /** Joue l’incantation jusqu’au bout : `d10` au dé de la table, `d100` aux Tests (`auTest` par étape), `cible` au choix du porteur, qui ajoute
   *  `autres` et pose sa zone en `pose`. */
  const jouer = ({ d10 = 3, d100 = 100, voie = 'Oui', cible = 'compagnon', autres = [], pose = { x: 3, y: 2 }, auTest = {} }: { d10?: number; d100?: number; voie?: string; cible?: string; autres?: string[]; pose?: { x: number; y: number }; auTest?: Record<string, number> } = {}): CascadeStep[] => {
    const vues = [courante()];
    const viser = (): void => {
      const pc = incantationCourante(g());
      if (pc?.zone?.placing) g().cliquerLaCase(pose, undefined, { confirm: true });
      if (autres.length && pc?.casterId === 'porteur' && !pc.extraTargetIds?.length) g().jetRegler('cascade', 'ciblesSupplementaires', autres, courante().id);
    };
    lesDesA(d10, d100, () => {
      g().jetValider('cascade');
      vues.push(...draineEtapes(g, 40, (e) => (e.meta?.operationsDe && e.kind === 'operationsDe' ? d10 : e.target != null ? auTest[e.kind] ?? d100 : undefined),
        (e) => e.options?.find((o) => (e.kind === 'cibleDuSortDetourne' ? o.key === cible : o.label === voie))?.key, viser));
    });
    return vues;
  };
  const perdues = (id: string): number => { const { current, max } = combattant(id).wounds; return max - current; };
  const motifs = () => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'sansObjet' && 'motif' in entree.raison ? [entree.raison.motif] : []));
  const atteints = (de: (c: Combatant) => boolean) => ['mage', 'compagnon', 'porteur'].filter((id) => de(combattant(id)));
  const blesses = () => atteints((c) => c.wounds.current < c.wounds.max);
  const aveugles = () => atteints((c) => c.conditions.some((e) => e.id === COND.aveugle));
  const hates = () => atteints((c) => (c.activeEffects ?? []).some((e) => e.sourceSpellId === SOI.id));
  const inconscient = () => combattant('mage').conditions.some((c) => c.id === COND.inconscient);
  const rouvrir = () => { banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite() }); };

  const ACQUIS = [['ennemis', 1], ['ennemis', 3], ['ennemis', 8], ['ennemis', 10], ['groupe', 1], ['groupe', 3], ['groupe', 8], ['groupe', 10]] as const;

  it.each(ACQUIS)('Projectile magique, porteur %s, %i au dé : perdu, pris, partagé, ou perdu dans deux Explosions (VDM 96 l.107-110)', (camp, d10) => {
    poser(camp, MISSILE);
    const vues = jouer({ d10 });
    const siennes = camp === 'ennemis' ? ['mage', 'compagnon'] : ['compagnon']; // la machine dépense la Surincantation
    expect(blesses()).toEqual({ 1: [], 3: siennes, 8: [...siennes, 'porteur'], 10: ['mage', 'compagnon', 'porteur'] }[d10]);
    if (d10 === 10) expect(perdues('mage'), '6 Dégâts moins le Bonus d’Endurance').toBe(3);
    expect(motifs()).toEqual([{ 1: 'sortPerdu', 3: 'sortDetourne', 8: 'sortPartage', 10: 'sortPerdu' }[d10]]);
    expect(inconscient(), 'le Calme raté du lanceur, de 3 à 10 (VDM 96 l.112)').toBe(d10 > 1);
    expect(combattant('mage').corruption ?? 0).toBe(d10 > 1 ? 2 : 0);
    expect(vues.filter((e) => e.kind === 'cibleDuSortDetourne').map((e) => [e.actorId, e.options!.map((o) => o.key)]))
      .toEqual(camp === 'groupe' && (d10 === 3 || d10 === 8) ? [['porteur', ['mage', 'compagnon']]] : []);
  });

  it.each(ACQUIS)('Sort de zone, porteur %s, %i au dé : le porteur le pose sur ses adversaires (VDM 96 l.108)', (camp, d10) => {
    poser(camp, ZONE);
    jouer({ d10 });
    expect(aveugles()).toEqual({ 1: [], 3: ['mage', 'compagnon'], 8: ['mage', 'compagnon', 'porteur'], 10: [] }[d10]);
  });

  it.each(ACQUIS)('Sort sur soi, porteur %s, %i au dé : le porteur en est la cible, sa durée courante (VDM 96 l.108)', (camp, d10) => {
    poser(camp, SOI);
    jouer({ d10 });
    expect(hates()).toEqual({ 1: [], 3: ['porteur'], 8: ['mage', 'porteur'], 10: [] }[d10]);
    if (d10 === 3) expect(combattant('porteur').activeEffects![0].duration).toEqual({ scale: 'rounds', left: camp === 'ennemis' ? 6 : 3 });
  });

  it.each(['ennemis', 'groupe'] as const)('opposition perdue ou refusée, porteur %s : le Sort part tel quel, DR compris (VDM 96 l.101)', (camp) => {
    const issue = (volonte: number, trait: string, voie?: string) => {
      rouvrir();
      poser(camp, MISSILE, { trait, volonte });
      const sl = incantationEnCours(g())!.result!.sl;
      jouer({ d100: 1, voie });
      const lances = g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'incantation' ? [entree.issue] : []));
      return { sl, lances, perdues: perdues('porteur'), blesses: blesses(), motifs: motifs(), inconscient: inconscient() };
    };
    const sansTrait = issue(5, '');
    expect(sansTrait.blesses).toEqual(['porteur']);
    expect(issue(5, 'siphonnage-de-sort')).toEqual(sansTrait);
    if (camp === 'groupe') expect({ ...issue(80, 'siphonnage-de-sort', 'Non'), perdues: 0 }).toEqual({ ...sansTrait, perdues: 0 });
  });

  it('le porteur lance le Sort au DR acquis par le lanceur (VDM 96 l.108)', () => {
    poser('ennemis', SOI);
    const { sl } = incantationEnCours(g())!.result!;
    expect(sl, 'prémisse : un DR autre que le NI').not.toBe(SOI.cn);
    jouer();
    expect(g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'incantation' ? [[entree.lanceur, entree.issue]] : []))).toContainEqual(['porteur', { genre: 'lance', dr: sl, garanti: true }]);
  });

  it('un Sort détourné n’est pas un Sort dissipé (VDM 96 l.107)', () => {
    poser('ennemis', MISSILE, { traitDuMage: AVEUGLE_SI_DISSIPE });
    jouer({ d10: 1 });
    expect([motifs(), aveugles()]).toEqual([['sortPerdu'], []]);
  });

  it('le Calme réussi laisse le lanceur debout, sans Corruption (VDM 96 l.112)', () => {
    poser('groupe', SOI, { volonte: 95 });
    jouer({ d100: 1 });
    expect([hates(), inconscient(), combattant('mage').corruption ?? 0]).toEqual([['porteur'], false, 0]);
  });

  it('sans cible que ce Sort permette, le Sort détourné est perdu, et le dit (VDM 96 l.108)', () => {
    poser('ennemis', { ...MISSILE });
    for (const id of ['mage', 'compagnon']) combattant(id).pos = { x: 200, y: 200 };
    jouer();
    expect([blesses(), motifs()]).toEqual([[], ['sortDetourne', 'sortDetourneSansCible']]);
  });

  it('hors combat, un héros d’un autre camp siphonne de même le Sort d’un héros (VDM 96 l.101)', () => {
    poser('groupe', SOI);
    const party = g().battle!.combatants.map((c): Combatant => ({ ...c, camp: 'groupe', ...(c.id === 'porteur' ? { activeEffects: [{ effectId: 'allegeance', label: 'charme', bonus: 0, duration: { scale: 'permanent' }, allegeance: { camp: 'ennemis' } }] } : {}) }));
    banc.setState({ battle: null, mode: 'exploration', party });
    jouer();
    const de = (id: string) => g().party.find((c) => c.id === id)!;
    expect(de('porteur').activeEffects!.map((e) => e.sourceSpellId)).toEqual([undefined, SOI.id]);
    expect([de('mage').activeEffects ?? [], de('mage').conditions.map((c) => c.id), de('mage').corruption]).toEqual([[], [COND.inconscient], 2]);
  });

  it('un Trait fictif, d’une autre Caractéristique et d’une autre table, vole le Sort par sa seule donnée', () => {
    poser('ennemis', MISSILE, { trait: TRAIT_FICTIF, volonte: 5 });
    const vues = jouer({ d10: 1 });
    expect(vues.map((e) => [e.kind, e.label])).toContainEqual(['testDeclenche', 'Sociabilité']);
    expect([blesses(), motifs(), inconscient()]).toEqual([['mage', 'compagnon'], ['sortDetourne'], false]);
  });

  it.each(['ennemis', 'groupe'] as const)('un Sort à trois cibles, un Trait fictif, porteur %s : il en vise autant que son lanceur (VDM 96 l.108)', (camp) => {
    poser(camp, TROIS, { trait: TRAIT_FICTIF, volonte: 5 });
    jouer({ d10: 1, cible: 'compagnon', autres: camp === 'groupe' ? ['mage'] : [] });
    expect([blesses(), motifs()]).toEqual([['mage', 'compagnon'], ['sortDetourne']]);
  });

  it.each([['ennemis', 100, ['mage']], ['ennemis', 1, []], ['groupe', 100, ['mage']], ['groupe', 1, []]] as const)('un Sort opposé détourné, porteur %s : sa cible s’y oppose, %i au dé (VDM 96 l.108)', (camp, de, touches) => {
    poser(camp, OPPOSE);
    combattant('compagnon').pos = { x: 200, y: 200 };
    const vues = jouer({ auTest: { oppositionAuSort: de } });
    expect(vues.filter((e) => e.kind === 'oppositionAuSort').map((e) => e.participants!.map((p) => p.id))).toEqual([['mage']]);
    if (de === 100) expect(aveugles()).toEqual(touches);
  });

  it.each(['ennemis', 'groupe'] as const)('un Sort de contact détourné, porteur %s : il doit toucher (LDB 46 l.108)', (camp) => {
    poser(camp, CONTACT, { x: [5, 1, 6] });
    combattant('mage').characteristics['capacite-de-combat'] = 50; // LDB 14 l.206
    const vues = jouer({ auTest: { contactDuSort: 100 } });
    expect(vues.filter((e) => e.kind === 'contactDuSort')).toHaveLength(1);
    expect(aveugles(), 'à 100, le porteur manque').toEqual([]);
  });

  it('le porteur centre la zone où il veut, case libre comprise (VDM 96 l.108)', () => {
    poser('groupe', ZONE);
    jouer({ pose: { x: 4, y: 2 } });
    expect(aveugles()).toEqual(['compagnon']);
  });

  it('à la carte, un clic donne au porteur la cible de plus, au tour de son adversaire (VDM 96 l.108)', () => {
    poser('groupe', TROIS);
    let pris: string[] | undefined;
    const viser = (): void => {
      const pc = incantationCourante(g());
      if (pris || pc?.casterId !== 'porteur' || !pc.result?.cast) return;
      expect(g().battle!.order[g().battle!.turn]).toBe('mage');
      g().jetRegler('cascade', 'carte', 'cibles', courante().id);
      expect(incantationCourante(g())!.pickingTargets).toBe(true);
      g().cliquerLeCombattant('mage', { confirm: true });
      pris = incantationCourante(g())!.extraTargetIds ?? [];
    };
    lesDesA(3, 100, () => {
      g().jetValider('cascade');
      draineEtapes(g, 40, (e) => (e.meta?.operationsDe && e.kind === 'operationsDe' ? 3 : e.target != null ? 100 : undefined),
        (e) => e.options?.find((o) => (e.kind === 'cibleDuSortDetourne' ? o.key === 'compagnon' : o.label === 'Oui'))?.key, viser);
    });
    expect(pris).toEqual(['mage']);
  });

  it('la machine centre la zone détournée où elle prend le plus d’adversaires en sus des siens (VDM 96 l.108)', () => {
    // Centrée sur le premier, elle prendrait aussi le porteur, à son contact.
    poser('ennemis', ZONE, { x: [3, 4, 2] });
    jouer({ d10: 3 });
    expect(aveugles()).toEqual(['mage', 'compagnon']);
  });

  it.each([8, 9])('partagé, %i au dé : le Sort du lanceur part, puis il tombe inconscient (VDM 96 l.110, VDM 96 l.112)', (d10) => {
    poser('ennemis', MISSILE);
    const vues = jouer({ d10 });
    const calme = vues.findIndex((e) => e.label === 'Calme');
    expect(calme).toBeGreaterThan(vues.map((e) => e.meta?.incantation?.casterId).lastIndexOf('mage'));
    expect([perdues('porteur') > 0, inconscient()]).toEqual([true, true]);
  });

  it('qui se tient dans les deux Explosions ne perd ses Blessures qu’une fois (VDM 96 l.110)', () => {
    poser('ennemis', MISSILE, { x: [2, 3, 4] });
    jouer({ d10: 10 });
    expect(['mage', 'compagnon', 'porteur'].map(perdues)).toEqual([3, 3, 3]);
  });

  it('hors combat, les deux Explosions touchent ceux de la scène à 5 mètres, pas au-delà (VDM 96 l.110)', () => {
    poser('groupe', SOI);
    const party = g().battle!.combatants.filter((c) => c.id !== 'porteur').map((c): Combatant => ({ ...c, camp: 'groupe' }));
    const porteur = { ...combattant('porteur'), camp: 'groupe' as const, activeEffects: [{ effectId: 'allegeance', label: 'charme', bonus: 0, duration: { scale: 'permanent' as const }, allegeance: { camp: 'ennemis' as const } }] };
    const pnj = (id: string, x: number) => ({ id, kind: 'personnage', creature: { id: 'humain' }, pos: { x, y: 2 } }) as unknown as SceneEntity;
    banc.setState({ battle: null, mode: 'exploration', partyPos: { x: 2, y: 2, z: 0 }, scene: { ...testScene(), entities: [pnj('pres', 3), pnj('loin', 12)] }, party: [...party, porteur as Combatant] });
    jouer({ d10: 10 });
    const manque = (c: Combatant) => c.wounds.max - c.wounds.current;
    expect(g().party.map(manque)).toEqual([3, 3, 3]);
    expect(['pres', 'loin'].map((id) => manque(ficheDuPnjDeScene(g(), id, null)!))).toEqual([3, 0]);
  });

  it('chaque porteur éprouve le Sort une seule fois (VDM 96 l.101)', () => {
    poser('ennemis', MISSILE, { volonte: 5 });
    const vues = jouer({ d100: 1 });
    expect(vues.filter((e) => e.kind === 'testDeclenche')).toHaveLength(1);
  });

  it.each([[() => OPPOSE, 'oppositionAuSort'], [() => CONTACT, 'contactDuSort']] as const)('un Sort garanti garde le Test que sa cible lui oppose ou son contact : cas %#', (sort, etape) => {
    poser('ennemis', SOI, { trait: '', x: [5, 1, 6] });
    banc.setState({ pendingCascade: null });
    lesDesA(3, 100, () => {
      lancerLeSortGaranti(g, banc.setState, combattant('mage'), combattant('porteur'), sort().id);
      expect(courante()).toMatchObject({ kind: etape });
      expect(aveugles()).toEqual([]);
      draineEtapes(g, 10, (e) => (e.kind === 'contactDuSort' ? 1 : 100));
    });
    expect(aveugles()).toEqual(['porteur']);
    expect(g().battle!.acted, 'aucune Action dépensée').toBe(false);
  });
});
