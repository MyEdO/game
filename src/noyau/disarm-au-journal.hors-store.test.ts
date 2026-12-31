import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { describe, it, expect, beforeEach } from 'vitest';
import { applyCriticalToTarget } from './combat/critique';
import { openAttackCascade } from './combat/attaque';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { resolveCritique } from '../engine/critical';
import { lancerDuTableau } from '../engine/critical.testkit';
import { ELAN_NUL } from '../engine/elan';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Combatant } from '../engine/types';
import type { RNG } from '../engine/dice';
import { desEnSuite } from '../engine/dice.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { donneeDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { codexLookupById } from './codex/registry';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Les lignes de la fenêtre de l'étape courante, et la prose de la rangée du Critique `crit` au Codex. */
const lignesDeLaFenetre = (b: Banc): string[] => zonesDeLEtat(b.getState())['fenetre.corps'].flatMap((e) => (e.type === 'ligne' ? [e.texte] : []));
const pucesDeLaFenetre = (b: Banc): [string, string | null][] => zonesDeLEtat(b.getState())['fenetre.corps'].flatMap((e) => (e.type === 'puce' ? [[e.libelle, e.valeur] as [string, string | null]] : []));
const proseDe = (crit: ReturnType<typeof resolveCritique>) => codexLookupById(crit.critique.rangee.category, crit.critique.rangee.id)?.desc;

const seq = (...vals: number[]): RNG => desEnSuite(vals, { boucle: true, borne: true });
const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mk = (over: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({ id: 't', label: 'Cible', camp: 'ennemis', characteristics: CHARS, wounds: blessuresDeBase(10), conditions: [], skills: [], talents: [], traits: [], activeEffects: [], bodyShape: 'humanoide', size: 'moyenne', weapons: [], items: [], advantage: ELAN_NUL, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over }) as unknown as Combatant);

// LDB 18 l.107
describe('op disarm d’un Critique : ses lignes vont au journal (applyCriticalToTarget)', () => {
  it('statbloc touché en brasD par « Choc au bras » : le journal nomme l’arme lâchée, qui a quitté ses mains', () => {
    seedBattleRng(1);
    const gobelin = mk({ id: 'g', label: 'Gobelin', weapons: [{ uid: 's1', label: 'Hachoir', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never });
    const crit = resolveCritique('ldb', gobelin, 'brasD', { forcedRoll: lancerDuTableau('ldb', 'brasD', seq(5)), overkill: 0 });
    expect(crit.critique.rangee.id).toBe('choc-au-bras');
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(gobelin, 'brasD', 0, log, banc.setState, { prerolled: crit, get: banc.getState });
    expect(log.filter((l) => l.rattache).map(donneeDe), 'le fait nomme l’arme à sa naissance, que le statbloc n’a plus').toContainEqual(
      { genre: 'objet', cible: 'g', camp: 'ennemis', objet: { id: 's1', nom: 'Hachoir' }, valeur: 0, issue: 'lachee' });
    expect(log.filter((l) => l.rattache).map(texteRedige)).toContain('  ↳ Gobelin lâche Hachoir.');
    expect(gobelin.weapons.some((w) => w.uid === 's1')).toBe(false);
  });

  it('héros : la fenêtre porte l’arme lâchée en puce, nommée, et le journal la dit une fois', () => {
    seedBattleRng(1);
    const heros = mk({ id: 'h', label: 'Héros', camp: 'groupe', items: [{ ...itemFromTrappingById('arme-simple', idsDeTest)!, uid: 'w1', equipped: true }], loadouts: [{ id: 'l1', main: 'w1' }] as never, activeLoadoutId: 'l1', pos: { x: 0, y: 0 } });
    banc.setState({ scene: emptyScene('scene-test'), party: [heros] });
    recomputeLoadout(heros);
    const crit = resolveCritique('ldb', heros, 'brasD', { forcedRoll: lancerDuTableau('ldb', 'brasD', seq(5)), overkill: 0 });
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(heros, 'brasD', 0, log, banc.setState, { prerolled: crit, get: banc.getState });
    const c = banc.getState().pendingCascade!;
    const etape = c.participants[c.participants.length - 1];
    const lachee = { genre: 'objet', cible: 'h', camp: 'groupe', objet: { id: 'arme-simple', nom: 'Arme simple' }, valeur: 0, issue: 'lachee' };
    expect(etape.faits, 'la localisation par son id, les Blessures de la ligne, puis l’arme lâchée').toEqual([
      { genre: 'localisation', cible: 'h', camp: 'groupe', valeur: 'brasD' },
      { genre: 'blessures', cible: 'h', camp: 'groupe', valeur: -1, mitigation: 'sans' },
      lachee,
    ]);
    expect(pucesDeLaFenetre(banc), 'l’arme lâchée en puce, à son nom').toContainEqual(['Arme simple', 'hors des mains']);
    expect(lignesDeLaFenetre(banc), 'la prose de la rangée, aucune ligne qui répète une puce').toEqual([proseDe(crit)]);
    expect(log.filter((l) => l.rattache).map(donneeDe)).toEqual([{ genre: 'blessures', cible: 'h', camp: 'groupe', valeur: -1, mitigation: 'sans' }, lachee]);
  });

  // LDB 18 l.74
  it('État à valeur TIRÉE (Commotion cérébrale, Sonné 1d10) : chaque fenêtre porte ses faits, le Sonné à la valeur de son dé', () => {
    const heros = mk({ id: 'h', label: 'Héros', camp: 'groupe', wounds: blessuresDeBase(12) });
    banc.setState({ party: [heros] });
    const crit = resolveCritique('ldb', heros, 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', seq(78)), overkill: 0 });
    expect(crit.critique.rangee.id).toBe('commotion-cerebrale');
    applyCriticalToTarget(heros, 'tete', 0, [], banc.setState, { prerolled: crit, get: banc.getState });
    const etatsDe = (e: CascadeStep) => e.faits?.flatMap((f) => (f.genre === 'etat' ? [[f.id, f.valeur]] : []));
    const [critique] = banc.getState().pendingCascade!.participants;
    expect(critique.faits?.[0]).toEqual({ genre: 'localisation', cible: 'h', camp: 'groupe', valeur: 'tete' });
    expect(etatsDe(critique)).toEqual([['assourdi', 1], ['hemorragique', 2]]);
    expect(lignesDeLaFenetre(banc), 'la ligne d’un fait reste au journal, le fait la porte').toEqual([proseDe(crit)]);
    draineEtapes(banc.getState, 200, poseSurDeNonTombe(7));
    expect(heros.conditions.map((x) => [x.id, x.value])).toEqual([['assourdi', 1], ['hemorragique', 2], ['sonne', 7], ['extenue', 1]]);
  });
});

// AA 46 l.49
describe('Main ensanglantée : l’arme qui glisse est nommée au journal', () => {
  it('Échec du Test de Dextérité : la ligne de disarm suit la ligne du Test, en conséquence', () => {
    const orque = mk({ id: 'o', label: 'Orque', pos: { x: 2, y: 1 }, characteristics: { ...CHARS, dexterite: 0 }, handGates: [{ main: 'main', tantQue: 'hemorragique' }], weapons: [{ uid: 's1', label: 'Hachoir', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never });
    // Le groupe voit l'Orque, comme dans tout combat du jeu (`lancerLeCombat`) : le journal le nomme (#4017).
    const temoin = mk({ id: 'h', label: 'Témoin', camp: 'groupe', pos: { x: 1, y: 1 } });
    banc.setState({ scene: emptyScene('scene-test'), battle: { combatants: [orque, temoin], log: [] } as never });
    deDeCombat(99);
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'o', targetId: 'h', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    const log = banc.getState().battle!.log;
    expect(log.map((e) => e.entree.sorte), 'le Test, puis sa conséquence').toEqual(['jet', 'fait']);
    expect(log[log.length - 1], 'le fait de l’arme lâchée est une conséquence du Test (#4911)').toMatchObject({ kind: 'detail', entree: { sorte: 'fait', fait: { genre: 'objet', objet: { id: 's1', nom: 'Hachoir' }, issue: 'lachee' } } });
    expect(texteRedige(log[log.length - 1].entree)).toBe('Orque lâche Hachoir.');
    expect(orque.weapons.some((w) => w.uid === 's1')).toBe(false);
  });
});
