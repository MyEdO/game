import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { approachFearTrigger } from './combat/tourPilote';
import { openRoundStartPsych } from './combat/psychologie';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { parsePsychTraits } from '../engine/psych/registry';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { idDEtiquetteDObjet } from '../lib/entityId';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { testDeRegle } from '../engine/reglesChiffrees';
import { nomDe } from '../engine/nom';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { poserLInventaire } from '../engine/items/pose';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Approche sous Peur, Test `se-rapprocher` de la fiche `calme-d-approche`, étape de la cascade. LDB 21 l.27 */
describe('Approche sous Peur (store)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null });
  });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 15, y: 10 };
    H.psychState = [{ type: 'peur', sourceId: E.id, indice: 2, calmeDR: 0 }];
    const turn = b.order.indexOf(H.id);
    // Clic-sol implicite : mode NEUTRE (action: null), portée dérivée (displayedReach).
    banc.setState({
      battle: { ...b, turn, action: null, movementUsed: 0, acted: false, movedPreAction: false, reachable: new Map([['11,10', 1], ['9,10', 1]]) },
    });
    return { H, E };
  }

  function setupObjetDePeur() {
    const { H, E } = setup();
    const groupe = 'figures-symboles-religieux';
    const sceau = objetDeCampagne({
      id: 'sceau-de-cendre', label: 'Sceau de cendre', categorie: 'trapping',
      subType: { id: 'vetements-et-accessoires' }, groupes: [groupe],
    }, CAT);
    const narratif = { ...emptyNarratif(), objets: [sceau] };
    const item = { ...itemFromTrappingById(sceau.id, idsDeTest, objetDuNarratif(narratif))!, equipped: true };
    poserLInventaire(E, [item]);
    H.psychState = [];
    H.psychTraits = parsePsychTraits([{ id: 'effraye', arg: groupe }]).psychTraits;
    banc.setState({ campaignNarratif: narratif, pendingCascade: null });
    openRoundStartPsych(banc.getState, banc.setState);
    const sourceId = idDEtiquetteDObjet(E.id, item.uid);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)?.psychState)
      .toContainEqual(expect.objectContaining({ type: 'peur', sourceId }));
    return { H, E, sceau, item, sourceId };
  }

  const approche = () => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'approche');
  /** L'étape d'approche jouée comme un joueur, son d100 posé à `de`. */
  const jeter = (de: number) => avanceEtapeCascade(banc.getState, () => de);

  it('le clic vers l’objet porté ouvre le Test, et sa réussite rejoue le pas', () => {
    const { H, sourceId } = setupObjetDePeur();
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    expect(approche()).toMatchObject({ actorId: H.id, meta: { sourcePsy: sourceId } });
    jeter(5);
    banc.reprendreLesEnAttente(); // le clic retenu, rejoué une fois l'étape close
    const battle = banc.getState().battle!;
    expect(battle.combatants.find((c) => c.id === H.id)?.pos).toEqual({ x: 11, y: 10 });
    expect(battle.fearGate).toBe('passed');
  });

  it('l’Approche ratée vers l’objet porté : le pas rejoué est refusé au nom de la possession', () => {
    const { H, sceau } = setupObjetDePeur();
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    jeter(95);
    banc.reprendreLesEnAttente();
    expect(banc.getState().battle!.fearGate).toBe('failed');
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)?.pos).toEqual({ x: 10, y: 10 });
    expect(banc.getState().refus?.raison).toEqual({ motif: 'fearNoApproach', qui: nomDe(H), source: sceau.label });
  });

  it('sans la règle maison `peur-une-approche-par-tour`, l’Approche ratée se retente dans le même Tour (LDB 21 l.27)', () => {
    const livre = livreDe(CAT);
    banc = ouvrirLeBanc({ catalogue: catalogueDeTest({ ...livre, regles: { ...livre.regles, 'peur-une-approche-par-tour': false } }) });
    setupObjetDePeur();
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    jeter(95);
    banc.reprendreLesEnAttente();
    expect([approche(), banc.getState().battle!.fearGate]).toEqual([undefined, 'failed']);
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    expect(approche()).toBeDefined();
  });

  it('le déplacement du porteur ouvre une seule bande et cesse d’en ouvrir le symbole rangé', () => {
    const { H, E, item } = setupObjetDePeur();
    const pdv = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    pdv().characteristics['force-mentale'] = 1;
    pdv().skills = [];
    banc.getState().ensemencerLeTirage(2);
    approachFearTrigger(banc.getState, banc.setState, E, { x: 15, y: 10 }, { x: 12, y: 10 });
    expect(banc.getState().pendingCascade?.participants.map((s) => [s.label, s.participants?.map((p) => p.id)]))
      .toEqual([[testDeRegle('calme-d-approche', 'source-se-rapproche').label, [H.id]]]);
    draineCascade(banc.getState);
    expect(pdv().conditions.some((etat) => etat.id === 'brise')).toBe(true);

    const porteur = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    poserLInventaire(porteur, [{ ...item, equipped: false }]);
    approachFearTrigger(banc.getState, banc.setState, porteur, { x: 15, y: 10 }, { x: 12, y: 10 });
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('avancer VERS la source ouvre le Test de Calme (sans bouger) ; s’en éloigner reste libre', () => {
    const { H, E } = setup();
    // Vers la source (15,10) : 11,10 réduit la distance → modale d'approche, pas de déplacement.
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    let st = banc.getState();
    expect(approche()).toMatchObject({
      actorId: H.id, contexte: 'psych', difficulty: 'intermediaire', result: null, annulable: {},
      stake: { key: { dataset: 'flux', kind: 'approche-test' } }, meta: { sourcePsy: E.id, x: 11, y: 10 },
    });
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 10, y: 10 });
    banc.getState().jetAnnuler('cascade'); // renoncer avant le jet : aucune trace
    expect([banc.getState().pendingCascade, banc.getState().battle!.fearGate ?? null]).toEqual([null, null]);
    // S'éloigner (9,10) : aucun Test.
    banc.getState().cliquerLaCase({ x: 9, y: 10 }, undefined, { confirm: true });
    st = banc.getState();
    expect(st.pendingCascade).toBeNull();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 9, y: 10 });
  });

  it('Test réussi → l’intention est relancée (déplacé) et les approches du Tour sont libres', () => {
    const { H } = setup();
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    jeter(5);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos, 'le clic attend la clôture de l’étape').toEqual({ x: 10, y: 10 });
    banc.reprendreLesEnAttente();
    const st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 11, y: 10 }); // relancé
    expect(st.battle!.fearGate).toBe('passed');
    // Approche suivante du MÊME Tour : plus de modale.
    banc.setState({ battle: { ...st.battle!, reachable: new Map([['12,10', 1]]) } });
    banc.getState().cliquerLaCase({ x: 12, y: 10 }, undefined, { confirm: true });
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 12, y: 10 });
  });

  it('Test raté → pas de déplacement, et plus AUCUNE approche ce Tour (sans nouvelle modale)', () => {
    const { H } = setup();
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    jeter(96);
    let st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 10, y: 10 });
    expect(st.battle!.fearGate).toBe('failed');
    // Re-clic d'approche : refusé, sans nouvelle étape.
    banc.getState().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    st = banc.getState();
    expect(st.pendingCascade).toBeNull();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 10, y: 10 });
    // Mais s'éloigner reste possible.
    banc.getState().cliquerLaCase({ x: 9, y: 10 }, undefined, { confirm: true });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: 9, y: 10 });
  });

  it('CHARGER la source de sa Peur passe aussi par le Test de Calme (intention entité relancée)', () => {
    const { H, E } = setup();
    E.pos = { x: 13, y: 10 }; // distance 3 ≤ 2M+1 (M4) → charge possible
    // Charge ARMÉE (spec HUD § ARBITRAGE 2026-08-19) : le clic ne s'approche plus tout seul.
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    let st = banc.getState();
    // L'intention du clic, que ce clic a dissoute, voyage sur l'étape : le geste rejoué après la réussite la relit.
    expect(approche()).toMatchObject({ actorId: H.id, meta: { sourcePsy: E.id, adversaire: E.id, intentionId: 'charge' } });
    expect(attaqueEnCours(st)).toBeNull(); // la charge attend le Test
    banc.abandonner();
    jeter(5);
    banc.jusquA((e) => !!attaqueEnCours(e)); // le clic relancé, puis le glissé de la Charge → ouvre la frappe
    st = banc.getState();
    expect(attaqueEnCours(st)?.fromCharge).toBe(true); // charge relancée après le succès
    expect(st.battle!.fearGate).toBe('passed');
  });
});
