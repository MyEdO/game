/** Les runes naines à usage compté et la dissipation par la Résistance à la Magie, jouées par les gestes du noyau sur la donnée
 *  du catalogue. DPG 34 l.219-237, l.319, l.361, l.383, l.437 ; LSS 09 l.59 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { resolveRanged } from '../engine/toucheResolue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe, desEnSuite, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { testValue } from '../engine/skills';
import { estJete } from '../engine/tests';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance, TalentInstance, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { passerDevant } from './piloteDeCascade';
import { applyAttackResult } from './combat/toucheDuCoup';
import { counterspellCandidates, pousserLeContreSort } from './combat/contreSort';
import { openAttackCascade } from './combat/attaque';
import { ouvrirLIncantation } from './combat/incantation';
import type { BattleState } from './etatDeBataille';
import { fenetreDAttaque } from './fenetreDAttaque';
import { voileDuLieu } from './meteoDuLieu';
import type { CascadeStep } from './pendings/cascade';
import { FLOWS } from './rollFlowSpecs';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { utiliserLObjetPorte } from './declenchement';
import { purgeAdventureEffects } from './entretien/horloge';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const SORT = sortDeTest('sort-dissipe-par-resistance', { label: 'Fléchette de test', cn: 2 });
poserLesSorts(SORT);
const RUPTURE = 'rune-de-rupture-des-sorts';
const DEVORATION = 'rune-de-devoration-des-sorts';
const VALAYA = 'rune-maitresse-de-valaya';
const EQUILIBRE = 'rune-maitresse-d-equilibre';
const SANCTUAIRE = 'rune-de-sanctuaire';
const FORGE = 'rune-de-forge';
const EMBROCHEMENT = 'rune-maitresse-d-embrochement';
const EPOUVANTE = 'rune-maitresse-d-epouvante';
const RESISTANCE: TalentInstance = { talentId: 'resistance-a-la-magie', times: 1 };

/** L'objet `id` du catalogue, gravé des `runes`, porté. */
const grave = (id: string, ...runes: string[]): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: true, qualities: [...o.qualities, ...runes.map((rune) => ({ id: rune }))] };
};
const enJeu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const courante = (banc: Banc): CascadeStep => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };

function auCombat(combatants: Combatant[], banc = ouvrirLeBanc(), scene = testScene()): Banc {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}

describe('dissiper par la Résistance à la Magie (DPG 21 l.139 ; DPG 34 l.219-225, l.361)', () => {
  const nain = (runes: string[], talents = [RESISTANCE], reste: Partial<Combatant> = {}): Combatant =>
    combattantDeTest({ id: 'nain', camp: 'groupe', pos: { x: 0, y: 0 }, groups: ['nain'], characteristics: { 'force-mentale': 40, endurance: 30 }, talents, items: [grave('amulette', ...runes)], ...reste });
  const chamane = (): Combatant => combattantDeTest({ id: 'chamane', camp: 'ennemis', pos: { x: 3, y: 0 }, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }] });

  /** Le chamane a incanté sur le nain, son Test figé au DR `sl`, ou jeté au dé `de` ; qui peut contrer déclare. */
  function contrer(h: Combatant, sl: number, banc = ouvrirLeBanc(), allies: Combatant[] = [], de?: number): Banc {
    const lanceur = chamane();
    auCombat([lanceur, h, ...allies], banc);
    ouvrirLIncantation(banc.getState, banc.setState, lanceur, { casterId: lanceur.id, targetId: h.id, spellId: SORT.id, missile: false, result: null });
    if (de === undefined) reglerLIncantation(banc.setState, { result: { cast: true, roll: 50, target: 50, sl: drFixe(sl), isCritical: false, isFumble: false } });
    else {
      poserBattleRng(deDeLaPartie(deFixe(de)));
      FLOWS.cascade.lancer(banc.getState, banc.setState, idDeLIncantation(banc.getState()));
    }
    const { battle, scene, catalogue } = banc.getState();
    const candidats = counterspellCandidates(battle, scene, (c) => voileDuLieu(banc.getState(), c), enJeu(banc, 'chamane'), enJeu(banc, 'nain'), catalogue);
    if (candidats.length) passerDevant(banc.getState, banc.setState, () => pousserLeContreSort(banc.getState, banc.setState, candidats));
    return banc;
  }
  const options = (banc: Banc): string[] => courante(banc).options?.map((o) => o.key) ?? [];
  /** Déclare `choix`, jette la bande au dé `de`, l'inverse quand `inverse` le demande et le jeu l'offre, et la valide ; la rangée du nain. */
  function declarer(banc: Banc, choix: string, de: number, inverse = false) {
    banc.getState().jetRegler('cascade', 'choix', choix, courante(banc).id);
    banc.getState().jetValider('cascade');
    poserBattleRng(deDeLaPartie(deFixe(de)));
    banc.getState().jetLancer('cascadeEnBande', 'nain');
    if (inverse && FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'nain')) banc.getState().jetInverser('cascadeEnBande', 'nain');
    const rangee = courante(banc).participants![0];
    banc.getState().jetValider('cascade');
    return rangee;
  }

  it('le Talent donne la Force Mentale, Défi à la magie son DR ; sans lui ni la règle maison, pas de Contre-sort', () => {
    const banc = contrer(nain([], [RESISTANCE, { talentId: 'defi-a-la-magie', times: 2 }]), 1);
    expect(options(banc)).toEqual(['solo', 'soutenu', 'passer']);
    const rangee = declarer(banc, 'solo', 21);
    expect(rangee).toMatchObject({ teste: { characteristic: 'force-mentale' }, base: 40 });
    expect(estJete(rangee.result) && rangee.result.sl).toBe(2 + 2);
    expect(incantationEnCours(banc.getState())?.result?.dispelled).toBe(true);
    expect(contrer(nain([], []), 1).getState().pendingCascade!.participants.map((e) => e.kind)).toEqual(['incantation']);
    const sansRegle = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'resistance-a-la-magie-dissipe': false }) });
    expect(contrer(nain([]), 1, sansRegle).getState().pendingCascade!.participants.map((e) => e.kind)).toEqual(['incantation']);
  });

  it('Rupture : le dé compte comme 01, une fois par aventure et par exemplaire', () => {
    const banc = contrer(nain([RUPTURE, RUPTURE]), 3);
    expect(options(banc)).toEqual(['solo', 'imposer', 'soutenu', 'passer']);
    const rangee = declarer(banc, 'imposer', 97);
    expect(rangee.result).toMatchObject({ roll: 1, success: true });
    expect(incantationEnCours(banc.getState())?.result?.dispelled).toBe(true);
    const h = enJeu(banc, 'nain');
    /** Les options du nain à un nouveau Contre-sort, son objet gardé. */
    const encore = () => { const b = contrer(nain([], [RESISTANCE], { items: h.items }), 3); return { b, options: options(b) }; };
    const second = encore();
    expect(second.options).toContain('imposer');
    declarer(second.b, 'imposer', 97);
    expect(encore().options).not.toContain('imposer');
    const auRepos = ouvrirLeBanc();
    auRepos.setState({ party: [h] });
    purgeAdventureEffects(auRepos.getState, auRepos.setState);
    expect(encore().options).toContain('imposer');
  });

  it('Dévoration : le lanceur ne peut plus tenter ce seul Sort, un nombre de Rounds égal au Bonus de Force Mentale', () => {
    const contrecoups = (runes: string[], de: number) => { const banc = contrer(nain(runes), 0); declarer(banc, 'solo', de); return enJeu(banc, 'chamane'); };
    const devore = contrecoups([DEVORATION], 5);
    const { catalogue } = ouvrirLeBanc().getState();
    expect(devore.castPenalties).toMatchObject([{ sort: { id: SORT.id }, blocked: true, roundsLeft: 4 }]);
    expect([castBlockedBy(devore, 'langue', catalogue, SORT.id) !== null, castBlockedBy(devore, 'langue', catalogue, 'autre-sort'), castBlockedBy(devore, 'langue', catalogue)]).toEqual([true, null, null]);
    expect([contrecoups([], 5), contrecoups([DEVORATION], 95)].map((c) => c.castPenalties ?? [])).toEqual([[], []]);
  });

  it.each([[1, { roundsLeft: 4 }], [2, { untilTime: 4 * 60 }], [3, { untilTime: 4 * 8 * 24 * 60 }]])('Dévoration à %i exemplaire(s) : une seule durée, celle de ce nombre (DPG 34 l.225)', (n, duree) => {
    const banc = contrer(nain(Array.from({ length: n }, () => DEVORATION)), 0);
    banc.setState({ gameTime: 0 });
    declarer(banc, 'solo', 5);
    expect(enJeu(banc, 'chamane').castPenalties).toEqual([expect.objectContaining({ sort: { id: SORT.id }, blocked: true, ...duree })]);
  });

  /** Le nain allié `n` d'un porteur d'une relique gravée des `runes`, hors de toute rune propre. */
  const porteur = (...runes: string[]): Combatant => combattantDeTest({ id: 'porteur', camp: 'groupe', pos: { x: 1, y: 0 }, groups: ['nain'], items: [grave('relique', ...runes)] });

  it('Sanctuaire : +10 par rune au Test de dissipation de l’allié nain de l’aura (DPG 34 l.319)', () => {
    const cible = (...runes: string[]) => declarer(contrer(nain([]), 1, undefined, [porteur(...runes)]), 'solo', 50).target;
    expect([cible(), cible(SANCTUAIRE), cible(SANCTUAIRE, SANCTUAIRE)]).toEqual([40, 50, 60]);
  });

  describe.each(['4e', '5e'] as const)('inverser sa dissipation, cœur %s', (coeur) => {
    const ouvrirAuCoeur = () => ouvrirLeBanc({ catalogue: catalogueAvec({}, { regles: {}, coeur }) });
    const jet = (h: Combatant, ...allies: Combatant[]) => { const r = declarer(contrer(h, 1, ouvrirAuCoeur(), allies), 'solo', 73, true).result; return estJete(r) && r.roll; };
    it('Défi à la magie, et Valaya à l’allié nain de l’aura (DPG 21 l.145 ; DPG 34 l.361)', () => {
      expect([jet(nain([])), jet(nain([], [RESISTANCE, { talentId: 'defi-a-la-magie', times: 1 }])), jet(nain([]), porteur()), jet(nain([]), porteur(VALAYA))]).toEqual([73, 37, 73, 37]);
    });
    it('Équilibre : au lieu du Sort ennemi, sa propre Résistance à la Magie (DPG 34 l.237)', () => {
      const [naturel, inverse] = [14, 41];
      const incante = (runes: string[], ...allies: Combatant[]) => contrer(nain(runes), 0, ouvrirAuCoeur(), allies, naturel);
      const fige = (banc: Banc) => { const r = incantationEnCours(banc.getState())!.result!; return { roll: r.roll, sl: r.slPropre ?? r.sl }; };
      const jouer = (banc: Banc, choix: string) => { const r = declarer(banc, choix, 73).result; return { sien: estJete(r) && r.roll, adverse: fige(banc).roll, dr: fige(banc).sl }; };
      const nu = incante([]);
      const attendu = fige(nu);
      expect([attendu.roll, options(nu)]).toEqual([naturel, ['solo', 'soutenu', 'passer']]);
      expect(options(incante([EQUILIBRE]))).toEqual(['solo', 'inverser', 'soutenu', 'passer']);
      expect(jouer(incante([EQUILIBRE]), 'solo')).toMatchObject({ sien: 73, adverse: inverse });
      expect(jouer(incante([EQUILIBRE]), 'inverser')).toEqual({ sien: 37, adverse: naturel, dr: attendu.sl });
      const tiers = combattantDeTest({ id: 'tiers', camp: 'groupe', pos: { x: 1, y: 0 }, items: [grave('amulette', EQUILIBRE)] });
      expect(jouer(incante([EQUILIBRE], tiers), 'inverser'), 'un tiers l’impose encore').toMatchObject({ sien: 37, adverse: inverse });
    });
  });

  /** L'effet du Sort persistant que `casterId` a lancé, à son NI 0. */
  const effetDuSort = (casterId: string) => [{ label: SORT.label, bonus: 0, duration: { scale: 'rounds', left: 5 }, spell: { spellId: SORT.id, ni: 0, casterId, label: SORT.label } }] as Combatant['activeEffects'];
  /** Un Sort persistant du chamane sur un allié lointain, que le nain `h` entreprend de dissiper. */
  function persistant(h: Combatant, ...allies: Combatant[]): Banc {
    const allie = combattantDeTest({ id: 'allie', camp: 'groupe', pos: { x: 30, y: 0 }, activeEffects: effetDuSort('chamane') });
    const banc = auCombat([h, { ...chamane(), pos: { x: 31, y: 0 } }, allie, ...allies], undefined, emptyScene('plaine', 40, 4));
    banc.actions.dissiperLeSort('nain', SORT.id, 'chamane');
    return banc;
  }
  /** Jette le Test de dissipation en cours au dé `de`, l'inverse s'il s'offre, et le valide ; son dé. */
  function dissiper(banc: Banc, de: number) {
    poserBattleRng(deDeLaPartie(deFixe(de)));
    const { id } = courante(banc);
    banc.getState().jetLancer('cascade', id);
    if (FLOWS.cascade.reverseAvailable(banc.getState, id)) banc.getState().jetInverser('cascade', id);
    const { result } = courante(banc);
    banc.getState().jetValider('cascade');
    return estJete(result) && result.roll;
  }
  const trancher = (banc: Banc, choix: string) => { banc.getState().jetRegler('cascade', 'choix', choix, courante(banc).id); banc.getState().jetValider('cascade'); };
  const persiste = (banc: Banc) => !!enJeu(banc, 'allie').activeEffects?.length;

  it('Valaya et Dévoration : l’allié nain de l’aura dissipe un Sort persistant par un jet inversé, dont le lanceur est privé (DPG 34 l.225, l.361)', () => {
    const banc = persistant(nain([DEVORATION]), porteur(VALAYA));
    expect(courante(banc)).toMatchObject({ kind: 'dissipation', teste: { characteristic: 'force-mentale' } });
    expect([dissiper(banc, 73), persiste(banc)]).toEqual([37, false]);
    expect(enJeu(banc, 'chamane').castPenalties).toMatchObject([{ sort: { id: SORT.id }, roundsLeft: 4 }]);
    const { battle, scene, catalogue } = banc.getState();
    expect(counterspellCandidates(battle, scene, (c) => voileDuLieu(banc.getState(), c), enJeu(banc, 'chamane'), enJeu(banc, 'allie'), catalogue).map((c) => c.id)).toEqual(['nain']);
  });

  it('hors combat aussi, le lanceur du groupe est privé du Sort persistant dissipé (DPG 34 l.225, l.361)', () => {
    const mage = combattantDeTest({ id: 'mage', camp: 'groupe', activeEffects: effetDuSort('mage') });
    const banc = ouvrirLeBanc();
    banc.setState({ battle: null, scene: emptyScene('plaine', 10, 4), partyPos: { x: 1, y: 1 }, party: [nain([DEVORATION]), mage, porteur(VALAYA)], pendingCascade: null });
    banc.actions.dissiperLeSort('nain', SORT.id, 'mage');
    dissiper(banc, 5);
    const lu = banc.getState().party.find((c) => c.id === 'mage')!;
    expect([lu.activeEffects ?? [], lu.castPenalties]).toMatchObject([[], [{ sort: { id: SORT.id }, blocked: true, roundsLeft: 4 }]]);
  });

  it('Rupture et Valaya : le dé imposé vaut à la dissipation d’un Sort persistant, sa charge payée au seul jet imposé (DPG 34 l.219, l.361)', () => {
    const h = nain([RUPTURE]);
    const ouvrir = () => persistant(nain([], undefined, { items: h.items }), porteur(VALAYA));
    const jete = ouvrir();
    expect(courante(jete)).toMatchObject({ kind: 'dissipationAImposer', options: [{ key: 'jeter' }, { key: 'imposer' }] });
    trancher(jete, 'jeter');
    expect(dissiper(jete, 97), 'jeté, puis inversé').toBe(79);
    const annule = ouvrir();
    trancher(annule, 'imposer');
    annule.getState().jetAnnuler('cascade');
    const impose = ouvrir();
    trancher(impose, 'imposer');
    poserBattleRng(deDeLaPartie(deFixe(97)));
    impose.getState().jetLancer('cascade', courante(impose).id);
    expect(courante(impose).result).toMatchObject({ roll: 1, success: true });
    impose.getState().jetValider('cascade');
    expect(persiste(impose)).toBe(false);
    expect(courante(ouvrir()).kind, 'la charge est payée').toBe('dissipation');
  });

  it('Valaya : le porteur contre au-delà de sa portée, et dissipe un Sort persistant', () => {
    const jouer = (runes: string[]) => {
      const allie = combattantDeTest({ id: 'allie', camp: 'groupe', pos: { x: 30, y: 0 }, activeEffects: effetDuSort('chamane') });
      const h = nain(runes);
      const banc = auCombat([h, { ...chamane(), pos: { x: 31, y: 0 } }, allie], undefined, emptyScene('plaine', 40, 4));
      const { battle, scene, catalogue } = banc.getState();
      const candidats = counterspellCandidates(battle, scene, (c) => voileDuLieu(banc.getState(), c), enJeu(banc, 'chamane'), enJeu(banc, 'allie'), catalogue).map((c) => c.id);
      const { refus } = ditParLeGeste(banc, () => banc.actions.dissiperLeSort('nain', SORT.id, 'chamane'));
      return { candidats, refus, teste: refus ? null : courante(banc).teste };
    };
    expect(jouer([])).toMatchObject({ candidats: [], refus: { motif: expect.any(String) }, teste: null });
    expect(jouer([VALAYA])).toEqual({ candidats: ['nain'], refus: null, teste: { characteristic: 'force-mentale' } });
  });
});

describe('runes d’ingénierie à usage compté (DPG 34 l.383, l.437)', () => {
  /** Le chef de pièce d'une baliste gravée des `runes`, sa cible à quatre cases. */
  const piece = (...runes: string[]): { chef: Combatant; cible: Combatant; arme: Weapon; objet: ItemInstance } => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'poste', catalogueDuBanc()), crewIds: ['h'] };
    const objet = { ...poste.item, qualities: [...poste.item.qualities, ...runes.map((id) => ({ id }))] };
    const chef = combattantDeTest({ id: 'h', camp: 'groupe', pos: { x: 0, y: 0 }, characteristics: { 'capacite-de-tir': 30 }, wounds: blessuresDeBase(20), mannedPoste: { ...poste, item: objet } });
    recomputeLoadout(chef);
    const cible = combattantDeTest({ id: 'e', camp: 'ennemis', pos: { x: 4, y: 0 }, wounds: blessuresDeBase(200) });
    return { chef, cible, arme: chef.weapons.find((w) => w.uid === 'poste')!, objet };
  };

  it('Embrochement : le tir compte comme 01, Critique à la Localisation choisie, une fois par aventure', () => {
    const { chef, cible } = piece(EMBROCHEMENT);
    const ouvrir = (): Banc => {
      const banc = auCombat([chef, cible]);
      openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', weaponUid: 'poste', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer' as never);
      return banc;
    };
    const banc = ouvrir();
    banc.getState().jetRegler('cascade', 'imposerLeDe', true, idDeLAttaque(banc.getState()));
    banc.getState().jetRegler('cascade', 'localisation', 'tete', idDeLAttaque(banc.getState()));
    const fenetre = fenetreDAttaque(banc.getState())!;
    expect(fenetre.imposerLeDe).toMatchObject({ active: true });
    expect(fenetre.localisation!.options.find((o) => o.valeur === 'tete')!.libelle).toBe('Tête');
    poserBattleRng(deDeLaPartie(deFixe(97)));
    lancerLAttaque(banc.getState());
    expect(attaqueEnCours(banc.getState())!.result).toMatchObject({ hit: true, attackerRoll: 1, critical: true, location: 'tete', critLocation: 'tete' });
    const apres = ouvrir();
    expect(ditParLeGeste(apres, () => apres.actions.jetRegler('cascade', 'imposerLeDe', true, idDeLAttaque(apres.getState()))).refus).toMatchObject({ motif: 'jetFerme', fermeture: 'nonOffert' });
    expect(fenetreDAttaque(apres.getState())!.imposerLeDe).toBeNull();
  });

  it('Forge : la Maladresse s’annule contre la charge, ou se subit sans la dépenser', () => {
    const tirer = (p: ReturnType<typeof piece>, choix: string): string[] => {
      const banc = auCombat([p.chef, p.cible]);
      const res = resolveRanged(() => undefined, p.chef, p.cible, p.arme, desDe(desEnSuite([99], { ensuite: 50 })), 4, 'corps', undefined, undefined, 2, false, undefined, { deFace: false }, banc.getState().catalogue);
      applyAttackResult(banc.getState, banc.setState, p.chef, p.cible, p.arme, res, { suite: { passe: PASSE } });
      return draineCascade(banc.getState, 30, () => 5, (e) => (e.kind === 'maladresseAAnnuler' ? choix : undefined)).filter((k) => k !== 'sauvegarde');
    };
    const p = piece(FORGE);
    expect(tirer(p, 'subir')).toEqual(['maladresseAAnnuler', 'jetDeMaladresse']);
    expect(tirer(p, 'annuler')).toEqual(['maladresseAAnnuler']);
    expect(tirer(p, 'annuler')).toEqual(['jetDeMaladresse']);
    expect(tirer(piece(), 'annuler')).toEqual(['jetDeMaladresse']);
  });
});

describe('Épouvante : une fois par jour (LSS 09 l.59)', () => {
  it('-10 aux Tests des ennemis à deux fois l’Endurance, ni aux alliés, ni à qui est immunisé à la Psychologie', () => {
    const a = (id: string, camp: Combatant['camp'], x: number, reste: Partial<Combatant> = {}) => combattantDeTest({ id, camp, pos: { x, y: 0 }, characteristics: { endurance: 5 }, ...reste });
    const h = a('h', 'groupe', 0, { items: [grave('amulette', EPOUVANTE)] });
    const banc = auCombat([h, a('allie', 'groupe', 1), a('pres', 'ennemis', 5), a('loin', 'ennemis', 6), a('immunise', 'ennemis', 3, { psychImmune: true })], undefined, emptyScene('plaine', 12, 4));
    const malus = () => ['allie', 'pres', 'loin', 'immunise'].map((id) => testValue(enJeu(banc, id), { characteristic: 'endurance' }, undefined, banc.getState().catalogue) - 5);
    utiliserLObjetPorte(banc.getState, banc.setState, enJeu(banc, 'h'), enJeu(banc, 'h').items![0]);
    expect(malus(), 'le combat n’use pas la rune').toEqual([0, 0, 0, 0]);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('amulette')).refus).toBeNull();
    expect(malus()).toEqual([0, -10, 0, 0]);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('amulette')).refus).toMatchObject({ motif: 'objetEnRecharge', heures: 24 });
    banc.setState({ gameTime: banc.getState().gameTime + 24 * 60 });
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('amulette')).refus).toBeNull();
  });
});
