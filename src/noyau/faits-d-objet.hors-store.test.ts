/**
 * LES FAITS D'OBJET (#4574), par le chemin produit (banc du noyau) : chacun est la seule voix de sa conséquence, une par
 * surface. La Déviation de l'automate porte l'armure entamée avec sa Localisation (LDB 63 l.30) ; l'Atout Taille entame
 * l'armure touchée (LDB 62 l.305) ; l'étape d'affichage du Piège-lame porte la lame brisée, lâchée ou retenue
 * (LDB 62 l.278) ; la Maladresse tirée prévoit ce que sa validation fait de l'arme, puis le dit (LDB 14 l.21-30).
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyBladeTrap } from './combat/piege';
import { applyOups } from './combat/oups';
import { faitsAuJet } from './combat/deroulementDesCritiques';
import { advanceCascade } from './piloteDeCascade';
import { faitsDe } from '../engine/faits';
import { finDEffet } from '../engine/conditions';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { redigerLEntree } from '../hote/journal';
import { seedBattleRng } from './battleRng';
import { pushDisplay } from './rollSeam';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { jetsEnVue } from './jetsEnVue';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { weaponIdentity } from '../engine/items/arme';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Maladresse } from '../engine/oups';
import { OUPS_DE_TEST } from '../engine/oups.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };
const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (combattantDeTest({
    id, label: id, camp, important: true, characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne',
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }));

function setBattle(combatants: Combatant[]): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [] });
}

const etapes = (): CascadeStep[] => g().pendingCascade?.participants ?? [];
const gourdin: Weapon = { label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] };
/** L'épée d'Ulrich, lame d'un catalogue, sans Atout Solide ni Incassable. */
const epee: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], uid: 'ep-ulrich', trappingId: 'epee', bladed: true };

/** Les faits d'objet du journal de combat. */
const objetsAuJournal = () => faitsDe(g().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'objet');
/** Les lignes et les puces de la fenêtre de l'étape courante. */
const fenetre = () => zonesDeLEtat(g())['fenetre.corps'].flatMap((e) => (e.type === 'ligne' ? [['ligne', e.texte]] : e.type === 'puce' ? [['puce', e.libelle, e.valeur]] : []));

describe('la Déviation de l’automate (LDB 63 l.30)', () => {
  it('sa révélation porte la Localisation, puis l’armure entamée en puce ; le journal dit l’armure une fois', () => {
    seedBattleRng(31);
    const e = mk('ennemis', 'e1', { weapons: [gourdin], pos: { x: 1, y: 0 } });
    const h = mk('groupe', 'h1', { aiControlled: true, armour: { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 } });
    setBattle([e, h]);
    applyAttackResult(g, banc.setState, e, h, gourdin,
      naitreLaTouche({ attackerRoll: 44, netSL: 2, location: 'corps', damage: 5, woundsLost: 1, critical: true, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'corps'), { suite: { passe: PASSE } });
    const armure = { genre: 'objet', cible: 'h1', camp: 'groupe', objet: { armure: 'corps' }, forme: 'humanoide', valeur: -1, issue: 'usee' };
    const revelation = etapes().find((s) => s.reveal?.kind === 'critique' && s.faits?.some((f) => f.genre === 'objet'));
    expect(revelation?.faits).toEqual([{ genre: 'localisation', cible: 'h1', camp: 'groupe', valeur: 'corps' }, armure]);
    expect(fenetre()).toEqual([['puce', 'Localisation', 'Corps'], ['puce', 'Armure (Corps)', '1 Dégât']]);
    expect(objetsAuJournal()).toEqual([armure]);
  });
});

/** L'Atout Taille entame l'armure de la Localisation touchée : le fait que la rangée prévoit, au journal du coup.
 *  LDB 62 l.305 */
describe('l’Atout Taille (LDB 62 l.305)', () => {
  it('la touche sur une Localisation armée met au journal du coup l’armure entamée, égale au fait prévu', () => {
    const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: 'taille' }] };
    const e = mk('ennemis', 'e1', { weapons: [hache], pos: { x: 1, y: 0 } });
    const h = mk('groupe', 'h1', { armour: { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 } });
    setBattle([e, h]);
    const res = naitreLaTouche({ attackerRoll: 45, netSL: 2, location: 'corps', damage: 9, woundsLost: 1, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
    const prevu = faitsAuJet(g(), res as never, hache, e, h, false, false).filter((f) => f.genre === 'objet');
    applyAttackResult(g, banc.setState, e, h, hache, res as never, { suite: { passe: PASSE } });
    const armure = { genre: 'objet', cible: 'h1', camp: 'groupe', objet: { armure: 'corps' }, forme: 'humanoide', valeur: -1, issue: 'usee' };
    expect(prevu).toEqual([armure]);
    expect(objetsAuJournal()).toEqual([armure]);
  });
});

describe('le Piège-lame (LDB 62 l.278 ; LDB 60 l.30 ; AA 55 l.15)', () => {
  /** Hilda pare et piège l'`arme` d'Ulrich : marge nette `marge`. Rend l'étape d'affichage de l'issue. */
  function pieger(marge: number, arme: Weapon = epee, over: Partial<Combatant> = {}): CascadeStep | undefined {
    seedBattleRng(7);
    const ulrich = mk('ennemis', 'ulrich', { weapons: [{ ...arme }], pos: { x: 1, y: 0 }, ...over });
    const hilda = mk('groupe', 'hilda');
    setBattle([ulrich, hilda]);
    applyBladeTrap(g, banc.setState, hilda, { attackerId: 'ulrich', weaponUid: 'ep-ulrich', mode: { regime: 'opposeDeForce' } }, marge);
    return etapes().find((s) => s.kind === 'issueDuPiegeALame');
  }
  const sur = { cible: 'ulrich', camp: 'ennemis' } as const;
  const objet = { id: 'epee', nom: 'Épée' };
  const lachee = { genre: 'objet', ...sur, objet, valeur: 0, issue: 'lachee' };
  const retenue = { genre: 'effet', ...sur, op: { op: 'testMod', amount: -20, characteristic: 'capacite-de-combat', weaponHand: 'main' }, valeur: 1 };
  const incassable: Weapon = { ...epee, qualities: [{ id: 'incassable' }] };
  const gantelet = () => ({ items: [{ ...itemFromTrappingById('gantelet-verrouille', idsDeTest)!, uid: 'g1', equipped: true }] });

  it.each([
    ['en deçà : la lame est lâchée', 5, epee, {}, [lachee]],
    ['Succès Stupéfiant : la lame est brisée, et tombe', 6, epee, {}, [{ genre: 'objet', ...sur, objet, valeur: -1, issue: 'brisee' }, lachee]],
    ['Succès Stupéfiant, Incassable : la lame tient, et tombe', 6, incassable, {}, [{ genre: 'objet', ...sur, objet, valeur: 0, issue: 'intacte' }, lachee]],
    ['gantelet verrouillé : la lame retenue, la retenue posée', 5, epee, gantelet(), [retenue]],
    ['Succès Stupéfiant, Incassable, gantelet verrouillé : la lame tient et reste en main', 6, incassable, gantelet(), [{ genre: 'objet', ...sur, objet, valeur: 0, issue: 'intacte' }, retenue]],
  ] as const)('%s', (_titre, marge, arme, over, attendus) => {
    const etape = pieger(marge, arme, over);
    expect(etape?.faits).toEqual(attendus);
    expect(faitsDe(g().battle!.log.map((l) => l.entree)), 'le journal les dit à l’application').toEqual(attendus);
  });

  it('gantelet verrouillé, second Piège-lame dans la retenue : la retenue levée dit sa fin, la lame tombe, aucune retenue reposée', () => {
    pieger(5, epee, gantelet());
    advanceCascade(g, banc.setState);
    const ulrich = g().battle!.combatants.find((c) => c.id === 'ulrich')!;
    const [fin] = faitsDe([finDEffet(ulrich, ulrich.activeEffects!.find((e) => e.testModHand === 'main')!)]);
    applyBladeTrap(g, banc.setState, mk('groupe', 'hilda'), { attackerId: 'ulrich', weaponUid: 'ep-ulrich', mode: { regime: 'opposeDeForce' } }, 5);
    expect(etapes().find((s) => s.kind === 'issueDuPiegeALame')?.faits).toEqual([fin, lachee]);
    expect(faitsDe(g().battle!.log.map((l) => l.entree))).toEqual([retenue, fin, lachee]);
    expect(g().battle!.log[0].entree).toMatchObject({ source: { entite: { kind: 'objet', id: 'gantelet-verrouille' } } });
  });

  it('l’écran montre la phrase du fait, sans puce ; le journal la dit une fois, avant et après « Continuer »', () => {
    pieger(5);
    expect(fenetre()).toEqual([['ligne', 'ulrich lâche Épée.']]);
    const journal = () => g().battle!.log.map((l) => redigerLEntree(l.entree));
    expect(journal()).toEqual(['ulrich lâche Épée.']);
    advanceCascade(g, banc.setState);
    expect(g().pendingCascade, 'l’étape d’affichage est acquittée').toBeNull();
    expect(journal()).toEqual(['ulrich lâche Épée.']);
  });

  it('reprise du dé de Sauvegarde Solide : la conséquence au journal une fois, à la reprise', () => {
    pieger(6, { ...epee, qualities: [{ id: 'solide', value: 1 }] });
    const de = etapes().find((s) => s.kind === 'casseDArme')!;
    expect(objetsAuJournal(), 'rien n’est joué avant le dé').toEqual([]);
    g().jetImposerLeResultat('cascadeTirage', 2, de.id);
    g().jetValider('cascade');
    expect(objetsAuJournal()).toEqual([{ genre: 'objet', ...sur, objet, valeur: -1, issue: 'brisee' }, lachee]);
    advanceCascade(g, banc.setState);
    expect(objetsAuJournal()).toEqual([{ genre: 'objet', ...sur, objet, valeur: -1, issue: 'brisee' }, lachee]);
  });
});

describe('la Maladresse tirée (LDB 14 l.21-30)', () => {
  /** Hilda a tiré `die` sur `tableau` avec `arme` : l'étape attend sa validation, une garde derrière elle. */
  function tirer(arme: Weapon, die: number, over: Partial<Combatant> = {}, autres: Combatant[] = [], maladresse: Maladresse = { tableau: 'oups', jetDuTest: 33 }): void {
    setBattle([mk('groupe', 'hilda', { weapons: [arme], ...over }), ...autres]);
    const [hilda] = g().battle!.combatants;
    applyOups(g, banc.setState, hilda, hilda.weapons[0], maladresse);
    g().jetImposerLeResultat('cascadeTirage', die, etapes()[0].id);
    pushDisplay(banc.setState, { id: 'garde', kind: 'issueDuPiegeALame', worldOwner: true, icon: 'melee/fuir', label: fixtureText('Garde') });
  }
  const prevus = () => jetsEnVue(g()).find((j) => j.flux === 'cascadeTirage')?.lignes[0].consequences?.map(({ genre, valeur, detail }) => ({ genre, valeur, detail }));
  const armeDeHilda = () => g().battle!.combatants[0].weapons.find((w) => w.trappingId === 'gourdin');
  const ARME_ABIMEE = 25;
  /** L'Incident de Tir s'y tire sur sa table. CRB 036 l.102-113 */
  const auCoeur5e = (): void => banc.setState({ catalogue: composer({ ...bibliothequeDe(catalogueDuJeu5e()), 'oups.json': OUPS_DE_TEST }, { coeur: '5e', regles: {} }) });
  const EXPLOSION = 9;
  const INCIDENT_A_TIRER = { tableau: 'incidentDeTir', jetDuTest: 99 } as const;

  it('« arme abîmée » : la fenêtre prévoit l’usure de l’arme, que la validation applique', () => {
    tirer({ ...gourdin, trappingId: 'gourdin' }, ARME_ABIMEE);
    expect(prevus()).toEqual([{ genre: 'objet', valeur: -1, detail: { objet: { id: 'gourdin', nom: 'Gourdin' }, issue: 'usee' } }]);
    g().jetValider('cascade');
    expect(armeDeHilda()?.damageTaken).toBe(1);
    expect(objetsAuJournal(), 'le journal dit l’usure appliquée, une fois').toEqual([{ genre: 'objet', cible: 'hilda', camp: 'groupe', objet: { id: 'gourdin', nom: 'Gourdin' }, valeur: -1, issue: 'usee' }]);
  });

  it('Bâclé (LDB 60 l.50) : la fenêtre prévoit l’arme brisée, puis son usure, que la validation applique', () => {
    tirer({ ...gourdin, trappingId: 'gourdin', qualities: [{ id: 'bacle' }] }, ARME_ABIMEE);
    expect(prevus()).toEqual([
      { genre: 'objet', valeur: -1, detail: { objet: { id: 'gourdin', nom: 'Gourdin' }, issue: 'brisee' } },
      { genre: 'objet', valeur: -1, detail: { objet: { id: 'gourdin', nom: 'Gourdin' }, issue: 'usee' } },
    ]);
    g().jetValider('cascade');
    expect(armeDeHilda()).toBeUndefined();
    expect(objetsAuJournal().map((f) => f.issue), 'le journal dit la casse, puis l’usure').toEqual(['brisee', 'usee']);
  });

  it('Bâclé, objet source (LDB 60 l.50 ; LDB 62 l.133) : la casse brise l’objet, le Dégât d’arme l’use sans le briser une seconde fois', () => {
    const item = { ...itemFromTrappingById('arme-simple', idsDeTest)!, equipped: true };
    const arme = { ...weaponFromItem(item), qualities: [{ id: 'bacle' }] } as Weapon;
    tirer(arme, ARME_ABIMEE, { items: [item] });
    const objet = { id: weaponIdentity(arme), nom: arme.label };
    expect(prevus()).toEqual([
      { genre: 'objet', valeur: -1, detail: { objet, issue: 'brisee' } },
      { genre: 'objet', valeur: -1, detail: { objet, issue: 'usee' } },
    ]);
    g().jetValider('cascade');
    expect(g().battle!.combatants[0].items!.find((i) => i.uid === item.uid)).toMatchObject({ destroyed: true, damageTaken: 1 });
  });

  it('Bâclé, arme de Trait (LDB 60 l.50) : la casse la lâche, le Dégât d’arme la laisse intacte', () => {
    const arme = { ...gourdin, uid: 'tr-arme', qualities: [{ id: 'bacle' }] } as Weapon;
    tirer(arme, ARME_ABIMEE, { traits: [{ id: 'arme', value: 4, uid: 'tr-arme' }] as Combatant['traits'] });
    expect(prevus()).toEqual([
      { genre: 'objet', valeur: -1, detail: { objet: { id: 'tr-arme', nom: 'Gourdin' }, issue: 'brisee' } },
      { genre: 'objet', valeur: 0, detail: { objet: { id: 'tr-arme', nom: 'Gourdin' }, issue: 'intacte' } },
    ]);
    g().jetValider('cascade');
    expect(g().battle!.combatants[0].traits!.find((t) => t.uid === 'tr-arme')?.etatDArme).toEqual({ lachee: true });
  });

  it('« se blesse » (LDB 14 l.24) : la fenêtre prévoit la Blessure et l’Avantage perdus, que la validation applique', () => {
    tirer({ ...gourdin, trappingId: 'gourdin' }, 11, { advantage: elanFixe(2)});
    const attendus = [['blessures', -1], ['avantage', -2]];
    expect(prevus()?.map(({ genre, valeur }) => [genre, valeur])).toEqual(attendus);
    g().jetValider('cascade');
    expect(faitsDe(g().battle!.log.map((l) => l.entree)).map((f) => [f.genre, f.valeur]), 'le prévu est l’appliqué').toEqual(attendus);
  });

  it('« touche un allié », personne à portée (LDB 14 l.30) : la fenêtre prévoit Sonné, que la validation applique', () => {
    tirer({ ...gourdin, trappingId: 'gourdin' }, 99);
    const attendus = [['etat', 1]];
    expect(prevus()?.map(({ genre, valeur }) => [genre, valeur])).toEqual(attendus);
    g().jetValider('cascade');
    expect(faitsDe(g().battle!.log.map((l) => l.entree)).map((f) => [f.genre, f.valeur]), 'le prévu est l’appliqué').toEqual(attendus);
  });

  it('Incident de tir (CRB 036 l.113 ; LDB 13 l.159) : la fenêtre prévoit l’arme brisée et les Blessures du porteur, que la validation applique', () => {
    auCoeur5e();
    tirer({ ...gourdin, trappingId: 'gourdin' }, EXPLOSION, { advantage: elanFixe(1) }, [], INCIDENT_A_TIRER);
    const attendus = [['objet', -1], ['blessures', -1], ['avantage', -1]];
    expect(prevus()?.map(({ genre, valeur }) => [genre, valeur])).toEqual(attendus);
    g().jetValider('cascade');
    expect(faitsDe(g().battle!.log.map((l) => l.entree)).map((f) => [f.genre, f.valeur]), 'le prévu est l’appliqué').toEqual(attendus);
  });

  it('Incident de tir d’une arme d’équipe (MDG 58 l.29) : la fenêtre prévoit les Blessures du porteur, puis du servant exposé, que la validation applique', () => {
    const arme = { ...gourdin, trappingId: 'gourdin', qualities: [{ id: 'arme-d-equipe' }] } as Weapon;
    auCoeur5e();
    tirer(arme, EXPLOSION, { mannedPoste: { crewIds: ['hilda', 'aide'], item: { uid: 'piece', kind: 'ranged', qualities: [] } } as never }, [mk('groupe', 'aide', { advantage: elanFixe(1) })], INCIDENT_A_TIRER);
    const attendus = [['objet', -1], ['blessures', -1], ['blessures', -1], ['avantage', -1]];
    expect(prevus()?.map(({ genre, valeur }) => [genre, valeur])).toEqual(attendus);
    g().jetValider('cascade');
    expect(faitsDe(g().battle!.log.map((l) => l.entree)).map((f) => [f.genre, f.valeur]), 'le prévu est l’appliqué').toEqual(attendus);
  });

  it('Bâclé et Solide (LDB 60 l.30-32) : le dé de Sauvegarde reste à tirer, la fenêtre ne prévoit rien', () => {
    tirer({ ...gourdin, trappingId: 'gourdin', qualities: [{ id: 'bacle' }, { id: 'solide', value: 3 }] }, ARME_ABIMEE);
    expect(prevus()).toBeUndefined();
  });
});
