/** L'engin possédé et les pièces du navire de campagne : un exemplaire que le combat prend et rend, joué par les gestes du
 *  noyau. DPG 34 l.383, l.431, l.437 ; MDG 70 l.111 ; LDB 62 l.133 ; MyEdO/game#7464 */
import { emplacementsDuGroupe } from './monde/acteurDeScene';
import { describe, expect, it } from 'vitest';
import { resolveRanged } from '../engine/toucheResolue';
import { deDeLaPartie, deFixe, desEnSuite, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { endommagerLArmeTenue } from '../engine/items/usure';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { Possession } from '../engine/possession';
import { cleDuTravail } from '../engine/repair';
import type { Combatant, ItemInstance, ShipPoste } from '../engine/types';
import { zonesDeLaFiche } from '../hote/fiche';
import { garanti } from '../lib/garanti';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { finalizeBattle } from './combat/victoire';
import { DESIGNATIONS } from './designations';
import { buildScene } from './mapSpec';
import { livrerLUnite } from './commerceDesUnites';
import { objetsAReparer } from './inspectionDeLEtal';
import { ecrireLExemplaire, exemplairesDuHeros, resolveCarrier } from './monde/carrier';
import { inBattleId } from './monde/combatants';
import type { Scene } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { purgeAdventureEffects } from './entretien/horloge';
import { PASSE } from './laissezPasser.testkit';

const FORGE = 'rune-de-forge';
const IMMOLATION = 'rune-maitresse-d-immolation';
const PRECISION = 'rune-de-precision';
/** Un jet dans deux issues de la table des défauts. DPG 33 l.57-60 */
const [CONSUMEE, USURE] = [1, 6];

const enJeu = (banc: Banc, id: string): Combatant => garanti(inBattleId(banc.getState().battle, id), id, 'combattant');
const graver = (banc: Banc, heros: string, uid: string, rune: string): void =>
  banc.setState((s) => ecrireLExemplaire(s, heros, uid, (it) => it.qualities.push({ id: rune }), s.catalogue));
/** Grave sur l'engin `uid` de `heros` la rune de Précision au défaut caché. */
const graverAuDefaut = (banc: Banc, heros: string, uid: string): void =>
  banc.setState((s) => ecrireLExemplaire(s, heros, uid, (it) => it.qualities.push({ id: PRECISION, rune: { le: 1, defaut: 'latent' } }), s.catalogue));
/** L'état du défaut de la rune de Précision de `it`, et les Dégâts de l'objet. */
const defautEt = (it: ItemInstance) => [it.qualities.find((q) => q.id === PRECISION)?.rune?.defaut, it.damageTaken ?? 0];
const finir = (banc: Banc): void => { finalizeBattle(banc.getState, banc.setState); banc.setState({ battle: null, mode: 'exploration' }); };
const nouvelleAventure = (banc: Banc) => purgeAdventureEffects(banc.getState, banc.setState);

/** Le chef de `poste` tire sur `cible` et manque d'une Maladresse, que `annuler` tente d'annuler ; les étapes jouées. */
function maladresse(banc: Banc, poste: ShipPoste, cible: string): string[] {
  const chef = enJeu(banc, garanti(poste.crewIds?.[0], poste.item.uid, 'chef de pièce'));
  const arme = garanti(chef.weapons.find((w) => w.uid === poste.item.uid), poste.item.uid, 'arme de la pièce');
  const { catalogue } = banc.getState();
  const res = resolveRanged(() => undefined, chef, enJeu(banc, cible), arme, desDe(desEnSuite([99], { ensuite: 50 })), 4, 'corps', undefined, undefined, 2, false, undefined, { deFace: false }, catalogue);
  applyAttackResult(banc.getState, banc.setState, chef, enJeu(banc, cible), arme, res, { suite: { passe: PASSE } });
  return draineCascade(banc.getState, 30, () => 5, (e) => (e.kind === 'maladresseAAnnuler' ? 'annuler' : undefined)).filter((k) => k !== 'sauvegarde');
}

/** Le chef de `poste`, à son Tour, use de sa pièce ; le refus du geste. */
function user(banc: Banc, poste: ShipPoste) {
  draineCascade(banc.getState, 60, () => 5);
  banc.actions.fenetreValider('debutDuRound');
  const battle = garanti(banc.getState().battle, 'combat', 'bataille');
  const order = [garanti(poste.crewIds?.[0], poste.item.uid, 'chef de pièce')];
  banc.setState({ battle: { ...battle, order, baseOrder: order, turn: 0 } });
  const { refus } = ditParLeGeste(banc, () => banc.actions.utiliserLObjet(poste.item.uid));
  draineCascade(banc.getState, 60, () => 5);
  return refus;
}

describe('l’engin possédé', () => {
  /** Un groupe mené par un nain devant une porte à prendre, la baliste qu'il vient d'acheter livrée. */
  function acheteur() {
    const banc = ouvrirLeBanc({ graine: 2 });
    const party = groupeDeScenario(idsDeTest, ['tueur', 'soldat', 'chasseur']);
    banc.setState({ party });
    const scene = buildScene({
      id: 'porte', label: 'Porte', size: [14, 18], terrain: 'pave', ambientLight: 'jour', heroStart: [6, 10],
      walls: [{ x: 6, y: 5, side: 'N', structure: 'porte-de-ville' }],
      encounters: [{ id: 'assaut', siege: 'groupe', enemies: [{ creature: { id: 'gobelin' }, pos: { x: 6, y: 2 } }] }],
    });
    scene.entities.push({ id: 'armurier', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 7, y: 10 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
    banc.actions.lancerLaScene(scene);
    banc.setState({ possessions: [] });
    const [{ id }] = party;
    const { uid } = livrerLUnite(banc.getState, banc.setState, { kind: 'engin', id: 'baliste' }, id, 'test');
    const possession = () => garanti(banc.getState().possessions.find((p): p is Extract<Possession, { nature: 'engin' }> => p.uid === uid && p.nature === 'engin'), uid, 'engin');
    const assaut = (): ShipPoste => {
      banc.actions.lancerLeCombat('assaut');
      return garanti(enJeu(banc, uid).postes?.[0], uid, 'poste');
    };
    const gobelin = () => garanti(banc.getState().battle?.combatants.find((c) => c.camp === 'ennemis'), 'gobelin', 'cible').id;
    const heros = () => banc.getState().party[0];
    return { banc, id, uid, possession, assaut, gobelin, heros };
  }

  it('le combat sert l’exemplaire gravé et le rend usé ; le suivant le reprend tel quel, comme la sauvegarde', () => {
    const { banc, id, uid, possession, assaut } = acheteur();
    const piece = possession().exemplaire;
    expect(piece.trappingId).toBe('baliste');
    graver(banc, id, piece.uid, FORGE);
    const poste = assaut();
    expect(poste.item).toEqual(possession().exemplaire);
    expect(poste.crewIds?.[0]).toBe(id);
    const chef = enJeu(banc, id);
    endommagerLArmeTenue(chef, chef.weapons.find((w) => w.uid === piece.uid)!, banc.getState().catalogue);
    expect(possession().exemplaire.damageTaken, 'le registre attend la fin').toBeUndefined();
    finir(banc);
    expect(possession().exemplaire).toMatchObject({ uid: piece.uid, damageTaken: 1, qualities: expect.arrayContaining([{ id: FORGE }]) });
    const garde = possession();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(banc.getState().possessions.find((p) => p.uid === uid)).toEqual(garde);
    expect(assaut().item).toEqual(garde.exemplaire);
  });

  it('la charge par aventure dépensée au premier combat l’est au second ; l’aventure suivante la rend', () => {
    const { banc, id, possession, assaut, gobelin } = acheteur();
    graver(banc, id, possession().exemplaire.uid, FORGE);
    const combat = () => { const etapes = maladresse(banc, assaut(), gobelin()); finir(banc); return etapes; };
    expect(combat()).toEqual(['maladresseAAnnuler']);
    expect(combat()).toEqual(['jetDeMaladresse']);
    nouvelleAventure(banc);
    expect(combat()).toEqual(['maladresseAAnnuler']);
  });

  it('immolé, il est détruit au registre et ne se met plus en batterie', () => {
    const { banc, id, uid, possession, assaut } = acheteur();
    graver(banc, id, possession().exemplaire.uid, IMMOLATION);
    expect(user(banc, assaut())).toBeNull();
    finir(banc);
    expect(possession().destroyed).toBe(true);
    banc.actions.lancerLeCombat('assaut');
    expect(inBattleId(banc.getState().battle, uid)).toBeUndefined();
  });

  it('le défaut de sa rune, tiré au combat, lui reste ; chaque aventure use l’engin (DPG 33 l.51, l.60)', () => {
    const { banc, id, possession, assaut, gobelin } = acheteur();
    graverAuDefaut(banc, id, possession().exemplaire.uid);
    const poste = assaut();
    poserBattleRng(deDeLaPartie(deFixe(USURE)));
    maladresse(banc, poste, gobelin());
    const [tire, degats] = defautEt(enJeu(banc, possession().uid).postes![0].item);
    expect(tire).toBe('usure');
    finir(banc);
    expect(defautEt(possession().exemplaire)).toEqual(['usure', degats]);
    nouvelleAventure(banc);
    expect(defautEt(possession().exemplaire)).toEqual(['usure', Number(degats) + 1]);
  });

  it('la rune qui se consume après le combat détruit l’engin au registre (DPG 33 l.57)', () => {
    const { banc, id, possession, assaut, gobelin } = acheteur();
    graverAuDefaut(banc, id, possession().exemplaire.uid);
    const poste = assaut();
    poserBattleRng(deDeLaPartie(deFixe(CONSUMEE)));
    maladresse(banc, poste, gobelin());
    finir(banc);
    expect(possession().destroyed).toBeUndefined();
    banc.actions.avancerLHorloge(1);
    expect([possession().destroyed, possession().exemplaire.destroyed]).toEqual([true, true]);
  });

  it('deux engins aux mêmes runes : le plus jeune dort, celui d’un autre lieu non (DPG 33 l.37)', () => {
    const { banc, id, possession } = acheteur();
    const { uid } = livrerLUnite(banc.getState, banc.setState, { kind: 'engin', id: 'baliste' }, id, 'test');
    const second = () => garanti(banc.getState().possessions.find((p): p is Extract<Possession, { nature: 'engin' }> => p.uid === uid && p.nature === 'engin'), uid, 'second engin');
    banc.setState((s) => ecrireLExemplaire(s, id, possession().exemplaire.uid, (it) => it.qualities.push({ id: PRECISION, rune: { le: 1 } }), s.catalogue));
    banc.setState((s) => ecrireLExemplaire(s, id, second().exemplaire.uid, (it) => it.qualities.push({ id: PRECISION, rune: { le: 2 } }), s.catalogue));
    const sommeils = () => [possession(), second()].map((p) => p.exemplaire.qualities.find((q) => q.id === PRECISION)!.rune!.dort?.motif);
    expect(sommeils()).toEqual([undefined, 'orgueil']);
    banc.setState((s) => ({ possessions: s.possessions.map((p) => (p.uid === uid ? { ...p, location: { kind: 'au-lieu', ref: { lieu: 'ailleurs' as never } } } : p)) }));
    expect(sommeils()).toEqual([undefined, undefined]);
  });

  it('les exemplaires d’un héros : son sac et son engin présent, jamais celui qu’il a laissé ailleurs, celui d’un autre ni un engin détruit', () => {
    const { banc, heros, possession } = acheteur();
    const engin = possession();
    expect(DESIGNATIONS.IdDObjet.lire(banc.getState()), 'le journal et les gestes le nomment').toContain(engin.exemplaire.uid);
    const vus = (p: Possession, h = heros()) => { banc.setState({ possessions: [p] }); return exemplairesDuHeros(banc.getState(), h).map((i) => i.uid); };
    const sac = (h: Combatant) => (h.items ?? []).map((i) => i.uid);
    expect(sac(heros()).length).toBeGreaterThan(0);
    expect(vus(engin)).toEqual([...sac(heros()), engin.exemplaire.uid]);
    expect(vus({ ...engin, location: { kind: 'au-lieu', ref: { lieu: 'ailleurs' as never } } })).toEqual(sac(heros()));
    expect(vus({ ...engin, destroyed: true })).toEqual(sac(heros()));
    const autre = banc.getState().party[1];
    expect(vus(engin, autre)).toEqual(sac(autre));
    expect(resolveCarrier(banc.getState(), engin.uid), 'la pièce n’est pas un objet du sac de l’engin').toMatchObject({ possession: { items: [] } });
  });

  it('un artisan répare l’engin abîmé, à 10 % de son prix par Dégât, aux frais de son propriétaire', () => {
    const { banc, id, possession, heros } = acheteur();
    const { uid } = possession().exemplaire;
    banc.setState((s) => ({ ...ecrireLExemplaire(s, id, uid, (it) => { it.damageTaken = 2; }, s.catalogue), party: s.party.map((h) => (h.id === id ? withBourseMoney(h, fromBrass(1e5), idsDeTest) : h)) }));
    banc.actions.ouvrirLeMarchand('armurier');
    const { merchant, catalogue } = banc.getState();
    const travail = objetsAReparer(banc.getState(), merchant!, trappingDuCatalogue(catalogue), catalogue).find((o) => o.item.uid === uid);
    expect(travail).toMatchObject({ cle: cleDuTravail(uid, false), refus: null });
    banc.actions.fenetreChoisir('marchand', 'reparer', cleDuTravail(uid, false));
    expect(possession().exemplaire.damageTaken).toBeUndefined();
    expect(1e5 - toBrass(bourseOf(heros()))).toBe(2 * 0.1 * 30 * 240);
  });

  it('son dossier dit ses runes et les Dégâts qu’il a subis', () => {
    const { banc, id, uid, possession } = acheteur();
    const piece = possession().exemplaire.uid;
    graver(banc, id, piece, FORGE);
    banc.setState((s) => ecrireLExemplaire(s, id, piece, (it) => { it.damageTaken = 2; }, s.catalogue));
    const dossier = JSON.stringify(zonesDeLaFiche(banc.getState(), { porteur: id, objet: `bien/${uid}` })['fiche.objet']);
    expect(dossier).toMatch(/"id":"degatsSubis"[^}]*"2"/);
    expect(dossier).toContain('Rune de Forge');
  });
});

describe('les pièces du navire de campagne', () => {
  /** Le navire du groupe, armé de deux canons et d'un pierrier, sous l'id de scène `coque`, devant un navire et son pirate. */
  const navale = (coque: string, postes = ['canon-moyen', 'canon-moyen', 'pierrier']): Scene => ({
    ...buildScene({ id: `mer-${coque}`, label: 'Bataille navale', size: [30, 24], terrain: 'eau', ambientLight: 'jour', heroStart: [2, 2] }),
    entities: [
      { id: coque, kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 7, y: 9 }, postes: postes.map((id, i) => ({ engin: { id }, servants: emplacementsDuGroupe(i + 1), ...(id === 'pierrier' ? { munitions: { 'balles-et-poudre-pierrier': 5 } } : {}) })) },
      { id: 'ennemie', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 20, y: 9 } },
      { id: 'pirate', kind: 'personnage', creature: { id: 'gobelin' }, pos: { x: 20, y: 10 } },
    ],
    encounters: [{ id: 'enc', members: [{ entityId: { id: 'ennemie' }, camp: 'ennemis' }, { entityId: { id: 'pirate' }, camp: 'ennemis' }, { entityId: { id: coque }, camp: 'groupe', navireDeCampagne: true }] }],
  });
  function enMer() {
    const banc = ouvrirLeBanc({ graine: 2 });
    banc.setState({ party: groupeDeScenario(idsDeTest, ['tueur', 'soldat', 'chasseur']) });
    banc.actions.lancerLaScene(buildScene({ id: 'quai', label: 'Quai', size: [8, 8], terrain: 'pave', ambientLight: 'jour', heroStart: [2, 2] }));
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() } });
    const combat = (coque: string, postes?: string[]): ShipPoste[] => {
      banc.actions.entrerDansLaScene(navale(coque, postes), ['enc']);
      return garanti(enJeu(banc, coque).postes, coque, 'postes');
    };
    return { banc, combat };
  }

  it('rendues à la fin du combat, elles reviennent dans leur état à une autre scène du même navire, chacune à son rang', () => {
    const { banc, combat } = enMer();
    const [, second, pierrier] = combat('louve');
    second.item.damageTaken = 3;
    pierrier.ammo![0].qty = 2;
    finir(banc);
    const vessel = banc.getState().vessel;
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(banc.getState().vessel).toEqual(vessel);
    const apres = combat('grimm');
    expect(apres.map((p) => [p.item.trappingId, p.item.damageTaken ?? 0, p.ammo?.map((a) => a.qty)])).toEqual([['canon-moyen', 0, undefined], ['canon-moyen', 3, undefined], ['pierrier', 0, [2]]]);
  });

  it('la pièce perdue ne revient pas ; celles qu’une scène ne sert pas attendent la suivante', () => {
    const { banc, combat } = enMer();
    const [premiere] = combat('louve');
    premiere.item.qualities.push({ id: IMMOLATION });
    expect(user(banc, premiere)).toBeNull();
    finir(banc);
    expect(combat('grimm', ['pierrier']).map((p) => p.item.trappingId)).toEqual(['pierrier']);
    finir(banc);
    expect(combat('louve').map((p) => p.item.trappingId)).toEqual(['canon-moyen', 'pierrier']);
  });

  it('le défaut d’usure d’une pièce la suit d’un combat à l’aventure suivante (DPG 33 l.60)', () => {
    const { banc, combat } = enMer();
    const [premiere] = combat('louve');
    premiere.item.qualities.push({ id: PRECISION, rune: { le: 1, defaut: 'latent' } });
    poserBattleRng(deDeLaPartie(deFixe(USURE)));
    maladresse(banc, premiere, 'pirate');
    finir(banc);
    const piece = () => banc.getState().vessel!.pieces!.find((p) => p.item.uid === premiere.item.uid)!.item;
    const [tire, degats] = defautEt(piece());
    expect(tire).toBe('usure');
    nouvelleAventure(banc);
    expect(defautEt(piece())).toEqual(['usure', Number(degats) + 1]);
  });

  it('leur charge par aventure survit au combat, et l’aventure suivante la rend', () => {
    const { banc, combat } = enMer();
    const tirer = (): string[] => {
      const pierrier = combat('louve')[2];
      draineCascade(banc.getState, 60, () => 5);
      const etapes = maladresse(banc, pierrier, 'pirate');
      finir(banc);
      return etapes;
    };
    combat('louve')[2].item.qualities.push({ id: FORGE });
    finir(banc);
    expect(tirer()).toEqual(['maladresseAAnnuler']);
    expect(tirer()).toEqual(['jetDeMaladresse']);
    nouvelleAventure(banc);
    expect(tirer()).toEqual(['maladresseAAnnuler']);
  });
});
