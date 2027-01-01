/**
 * L'ACTE DE SOIN `remede` : un soigneur administre un objet à un patient, au Test de soin que l'objet écrit ou, sans lui,
 * d'une seule Action ; son traitement peut durer plusieurs Rounds. Objets de fixture, aux deux cœurs. LDB 67 l.13 ;
 * CRB 091 l.9 ; CRB 040 l.5 ; MSRC 07 l.11 ; LDB 12 l.174 ; LDB 62 l.333 ; #3549
 */
import { etapeDuSoinDe, imposerAuSoin, lancerLeSoin, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { sortieDeRencontre } from '../engine/persistence';
import type { Combatant, ItemInstance } from '../engine/types';
import { TIME_COST } from '../engine/timeCost';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { fenetreDuSoin } from './soin';
import { FLOWS } from './rollFlowSpecs';
import { gestesDeLObjet } from './gestesDeLObjet';
import { applyAttackResult } from './combat/toucheDuCoup';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { PASSE } from './laissezPasser.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-de-base', page: 1 } as const;
const objet = (id: string, reste: object): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...reste,
} as Objet);
const ops = (...o: object[]) => ({ kind: 'effet', effet: { type: 'ops', ops: o } });
const TROUSSE = 'trousse-de-test';
const FEUILLE = 'feuille-de-test';
const BAUME = 'baume-de-test';
const SERUM = 'serum-de-test';
const RIEN = { kind: 'sequence', etapes: [] };
const OBJETS = [
  objet(TROUSSE, { reutilisable: true, roundsDeTraitement: 2, consumable: { kind: 'test', test: { skill: { id: 'guerison' }, label: TROUSSE }, reussite: ops({ op: 'removeCondition', id: { id: 'empoisonne' }, all: true }), echec: RIEN } }),
  objet(FEUILLE, { consumable: { kind: 'test', test: { skill: { id: 'guerison' }, difficulty: 'complexe', label: FEUILLE }, reussite: ops({ op: 'charMod', characteristic: 'dexterite', mod: 10 }, { op: 'heal', amount: 1 }), echec: RIEN } }),
  objet(SERUM, { consumable: { kind: 'test', test: { skill: { id: 'guerison' }, difficulty: 'complexe', ou: [{ skill: { id: 'metier', spec: 'empoisonneur' }, difficulty: 'accessible' }], label: SERUM }, reussite: ops({ op: 'heal', amount: 1 }), echec: RIEN } }),
  objet(BAUME, { dose: 'jour', consumable: ops({ op: 'heal', amount: 3 }) }),
];
const avecLesObjets = (coeur: '4e' | '5e') => {
  const livre = livreDe(coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc());
  return catalogueDeTest({ ...livre, 'trappings.json': [...(livre['trappings.json'] ?? []), ...OBJETS] });
};

describe.each(['4e', '5e'] as const)('le remède administré, cœur %s', (coeur) => {
  const cat = avecLesObjets(coeur);
  let banc: Banc;
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });
  const g = () => banc.getState();
  const porte = (id: string, uid: string): ItemInstance => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet'), uid });
  const heros = (id: string, reste: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id, camp: 'groupe', wounds: blessuresDeBase(12), pos: { x: 1, y: 1 }, ...reste });
  const medecin = (...items: ItemInstance[]) => heros('doc', { items, skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 30 }] as Combatant['skills'] });
  const empoisonne = (reste: Partial<Combatant> = {}, difficulte?: 'difficile') => heros('al', { pos: { x: 2, y: 1 }, conditions: [{ id: 'empoisonne', value: 2, ...(difficulte ? { pionsLies: [{ rang: 1, difficulty: difficulte }] } : {}) }], ...reste });
  /** Un combat où `doc` a la main, un adversaire au loin tenant la rencontre ouverte. */
  const combat = (...allies: Combatant[]) => {
    const combatants = [...allies, heros('gob', { camp: 'ennemis', pos: { x: 9, y: 9 } })];
    const order = combatants.map((c) => c.id);
    banc.setState({
      mode: 'battle', party: allies,
      battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
    });
  };
  const infirmerie = (...party: Combatant[]) => { banc.setState({ mode: 'exploration', battle: null, party, medic: null }); g().ouvrirLeMedecin('al'); };
  const de = (id: string) => garanti((g().battle?.combatants ?? g().party).find((c) => c.id === id), id, 'combattant');
  const poison = () => de('al').conditions.find((c) => c.id === 'empoisonne')?.value ?? 0;
  const remede = (uid: string) => { reglerLeSoin(banc, 'acte', 'remede'); reglerLeSoin(banc, 'fourniture', uid); };
  /** Le Round `round` du combat rend la main au soigneur, son Action neuve. */
  const auRound = (round: number) => banc.setState({ battle: { ...g().battle!, round, turn: 0, acted: false, action: 'soins' } as never });
  const jeter = (roll: number) => { lancerLeSoin(banc); imposerAuSoin(banc, roll); validerLeSoin(banc); };
  const traitement = () => fenetreDuSoin(g())!.traitement;

  describe('traitement de deux Rounds', () => {
    const ouvrir = (uid = 'k') => { g().ouvrirLaGuerison('al'); remede(uid); };

    it('le premier Round coûte l’Action sans aucun dé, le second joue le Test et lève tout le poison ; la trousse reste', () => {
      combat(medecin(porte(TROUSSE, 'k')), empoisonne());
      ouvrir();
      expect(traitement()).toEqual({ n: 1, sur: 2 });
      expect(FLOWS.cascade.fermetures(g, etapeDuSoinDe(banc).id)).toMatchObject({ lancer: 'nonOffert', valider: null });
      validerLeSoin(banc);
      expect([poison(), g().battle!.acted, de('doc').traitement]).toEqual([2, true, { patientId: 'al', objet: 'k', faits: 1, round: 1 }]);
      auRound(2);
      ouvrir();
      expect(traitement()).toEqual({ n: 2, sur: 2 });
      jeter(5);
      expect([poison(), g().battle!.acted, de('doc').traitement, de('doc').items!.length]).toEqual([0, true, undefined, 1]);
    });

    it('un Test raté poursuit le traitement : le nouveau Test se joue au Round suivant', () => {
      combat(medecin(porte(TROUSSE, 'k')), empoisonne());
      ouvrir(); validerLeSoin(banc);
      auRound(2); ouvrir(); jeter(96);
      expect([poison() > 0, de('doc').traitement]).toEqual([true, { patientId: 'al', objet: 'k', faits: 2, round: 2 }]);
      auRound(3); ouvrir();
      expect(traitement()).toEqual({ n: 2, sur: 2 });
      jeter(5);
      expect(poison()).toBe(0);
    });

    it.each<[string, () => void, string]>([
      ['un Round sauté', () => auRound(3), 'k'],
      ['un autre objet', () => auRound(2), 'k2'],
      ['un autre patient', () => { auRound(2); de('doc').traitement!.patientId = 'autre'; }, 'k'],
    ])('%s le recommence', (_cas, entre, uid) => {
      combat(medecin(porte(TROUSSE, 'k')), empoisonne({ items: [porte(TROUSSE, 'k2')] }));
      ouvrir(); validerLeSoin(banc);
      entre();
      ouvrir(uid);
      expect(traitement()).toEqual({ n: 1, sur: 2 });
    });

    it.each([[0, 1], [2, undefined]] as const)('un coup qui coûte %i Blessures au soigneur laisse %s Round mené (LDB 62 l.333 ; CRB 070 l.65)', (woundsLost, faits) => {
      combat(medecin(porte(TROUSSE, 'k')), empoisonne());
      ouvrir(); validerLeSoin(banc);
      const coup: AttackResult = naitreLaTouche({ attackerRoll: 40, netSL: 1, location: 'corps', damage: woundsLost, woundsLost, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
      applyAttackResult(g, banc.setState, de('gob'), de('doc'), unarmedWeapon(), coup, { suite: { passe: PASSE } });
      expect(de('doc').traitement?.faits).toBe(faits);
    });

    it('l’estampille est de la rencontre : elle se sauve dans le combat et n’en sort pas', () => {
      combat(medecin(porte(TROUSSE, 'k')), empoisonne());
      ouvrir(); validerLeSoin(banc);
      expect(sortieDeRencontre(medecin(), de('doc'), [], cat).traitement).toBeUndefined();
    });

    it('à l’infirmerie, chaque passe avance l’horloge d’un Round', () => {
      infirmerie(medecin(porte(TROUSSE, 'k')), empoisonne());
      remede('k');
      const t0 = g().gameTime;
      validerLeSoin(banc);
      expect(g().gameTime, 'l’horloge suit les Rounds').toBe(t0);
      draineCascade(g, 5, () => 96); // la Résistance à l’Empoisonné du Round, LDB 16 l.72
      expect(g().gameTime - t0).toBeCloseTo(TIME_COST.combatRound);
      remede('k');
      expect(traitement()).toEqual({ n: 2, sur: 2 });
      jeter(5);
      expect(poison()).toBe(0);
    });
  });

  describe('Difficulté du Test (LDB 16 l.70 ; CRB 042 l.105 ; CRB 040 l.5)', () => {
    it.each<[string, 'difficile' | undefined, string, string]>([
      ['celle du poison du patient', 'difficile', TROUSSE, 'difficile'],
      ['à défaut, celle de l’État', undefined, TROUSSE, 'intermediaire'],
      ['celle que l’objet écrit l’emporte', 'difficile', FEUILLE, 'complexe'],
    ])('%s', (_cas, du, id, attendue) => {
      combat(medecin(porte(id, 'k')), empoisonne({ wounds: blessuresDeBase(12, 5) }, du));
      g().ouvrirLaGuerison('al'); remede('k');
      expect([soinTenu(g())!.test, soinTenu(g())!.difficulty]).toEqual(['guerison', attendue]);
    });
  });

  it.each([[60, 5, 'guerison', 'complexe'], [30, 30, 'metier-empoisonneur', 'accessible']] as const)('des deux voies qu’un objet ouvre, Guérison %i et Métier %i jettent %s : la plus sûre (CRB 040 l.5)', (guerison, metier, test, difficulty) => {
    const skills = [{ id: 'guerison', characteristic: 'intelligence', advances: guerison }, { id: 'metier', spec: 'empoisonneur', characteristic: 'dexterite', advances: metier }] as Combatant['skills'];
    combat({ ...medecin(porte(SERUM, 's')), skills }, empoisonne({ wounds: blessuresDeBase(12, 5) }));
    g().ouvrirLaGuerison('al'); remede('s');
    expect(soinTenu(g())).toMatchObject({ test, difficulty });
  });

  it('l’effet se joue sur le patient, l’unité part de chez son porteur', () => {
    combat(medecin(porte(FEUILLE, 'f')), empoisonne({ wounds: blessuresDeBase(12, 5) }));
    g().ouvrirLaGuerison('al'); remede('f'); jeter(5);
    const effets = (id: string) => (de(id).activeEffects ?? []).filter((e) => e.characteristic === 'dexterite').length;
    expect([effets('al'), effets('doc'), de('al').wounds.current, de('doc').items]).toEqual([1, 0, 6, []]);
  });

  it.each(['à l’infirmerie', 'en combat'] as const)('%s, deux remèdes d’issues différentes s’offrent tous deux, deux de même issue une seule fois (CRB 031 l.72-83)', (ou) => {
    const prepare = (uid: string, marge: number): ItemInstance => ({ ...porte(BAUME, uid), preparee: { le: 0, issue: issueDeMarge(marge) } });
    const groupe = [medecin(prepare('passable', 1), prepare('excellent', 7), prepare('excellent-aussi', 7)), heros('al', { pos: { x: 2, y: 1 }, wounds: blessuresDeBase(12, 5) })];
    if (ou === 'en combat') { combat(...groupe); g().ouvrirLaGuerison('al'); } else infirmerie(...groupe);
    remede('passable');
    expect(fenetreDuSoin(g())!.fourniture!.options.map(({ valeur, refus }) => [valeur, refus])).toEqual([[null, expect.anything()], ['passable', null], ['excellent', null]]);
  });

  describe('un objet sans Test de soin, donné à un autre (MSRC 07 l.11)', () => {
    it('coûte une Action, sans jet ni Compétence, sa dose au compte du patient', () => {
      combat(heros('doc', { items: [porte(BAUME, 'b'), porte(BAUME, 'b2')] }), heros('al', { pos: { x: 2, y: 1 }, wounds: blessuresDeBase(12, 5) }));
      g().ouvrirLaGuerison('al'); remede('b');
      expect(soinTenu(g())).toMatchObject({ mode: 'remede', test: 'dexterite', fourniture: 'b' });
      lancerLeSoin(banc);
      expect(soinTenu(g())!.roll).toBeNull();
      validerLeSoin(banc);
      expect([de('al').wounds.current, de('doc').wounds.current, de('doc').items!.map((i) => i.uid), g().battle!.acted]).toEqual([8, 12, ['b2'], true]);
      auRound(2);
      g().ouvrirLaGuerison('al');
      expect(soinTenu(g()), 'la dose du jour est prise').toBeNull();
    });

    it('un patient inconscient reçoit son propre remède, que l’acte attend qu’on engage', () => {
      combat(heros('doc'), heros('al', { pos: { x: 2, y: 1 }, wounds: blessuresDeBase(12, 5), items: [porte(BAUME, 'b')], conditions: [{ id: 'inconscient', value: 1 }] }));
      g().ouvrirLaGuerison('al');
      expect(soinTenu(g())).toMatchObject({ mode: 'remede', fourniture: null });
      expect(FLOWS.cascade.fermetures(g, etapeDuSoinDe(banc).id)).toMatchObject({ lancer: 'nonOffert', valider: 'choixDu' });
      validerLeSoin(banc);
      expect([soinTenu(g())?.mode, de('al').items!.length]).toEqual(['remede', 1]);
      reglerLeSoin(banc, 'fourniture', 'b');
      validerLeSoin(banc);
      expect([de('al').wounds.current, de('al').items]).toEqual([8, []]);
    });

    it('le prendre soi-même reste gratuit : l’acte le refuse à son porteur', () => {
      combat({ ...medecin(porte(BAUME, 'b')), wounds: blessuresDeBase(12, 5), conditions: [{ id: 'empoisonne', value: 1 }] }, heros('al', { pos: { x: 2, y: 1 } }));
      g().ouvrirLaGuerison('doc');
      reglerLeSoin(banc, 'acte', 'remede');
      expect(g().refus?.raison).toEqual({ motif: 'remedeASoi' });
      g().jetAnnuler('cascade');
      banc.actions.utiliserLObjet('b');
      expect([de('doc').wounds.current, g().battle!.acted]).toEqual([8, false]);
    });
  });

  it('un objet à Test de soin ne se boit pas : sa fiche ouvre l’infirmerie, son verbe refuse', () => {
    banc.setState({ party: [{ ...medecin(porte(TROUSSE, 'k')), conditions: [{ id: 'empoisonne', value: 1 }] }] });
    expect(gestesDeLObjet(g(), 'doc', 'k')!.utiliser).toEqual({ geste: { verbe: 'ouvrirLeMedecin', args: [] }, refus: null, depece: false });
    banc.actions.utiliserLObjet('k');
    expect([g().refus === null, de('doc').conditions.length]).toEqual([false, 1]);
  });

  it('un objet hors contact ne s’engage pas en combat', () => {
    combat(medecin(porte(TROUSSE, 'k')), empoisonne(), heros('tiers', { pos: { x: 7, y: 1 }, items: [porte(TROUSSE, 'loin')] }));
    g().ouvrirLaGuerison('al'); remede('k');
    reglerLeSoin(banc, 'fourniture', 'loin');
    expect([g().refus?.raison, soinTenu(g())!.fourniture]).toEqual([{ motif: 'fournitureHorsContact' }, 'k']);
  });

  it('coop : seul le siège du porteur engage son remède', () => {
    combat(medecin(), empoisonne({ items: [porte(TROUSSE, 'k')] }));
    g().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'remede');
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { doc: 1, al: 2 }, slots: [1, 2, 0, 0], seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' } } as never });
    expect([1, 2].map((siege) => intentAllowedFor(g(), siege, 'jetRegler', ['cascade', 'fourniture', 'k', etapeDuSoinDe(banc).id]))).toEqual([false, true]);
  });
});
