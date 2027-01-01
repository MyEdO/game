import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { etapeDuSoinDe, lancerLeSoin, poserLIssue, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { elanFixe } from '../engine/elan.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc, partieDuBanc } from './banc.testkit';
import { verserEnBourse } from './bourse.testkit';
import { ouvrirLeMedecin } from './medicFlow';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { applyEffects } from './effets/effets';
import { finalizeBattle } from './combat/victoire';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe, tomberLesDes } from './cascade.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { testScene } from '../scenes/scene.testkit';
import { jouerUnReglage } from '../hote/reglages';
import { bourseOf } from '../engine/bourse';
import type { Combatant } from '../engine/types';
import { type HealMode, actesDeSoin, raisonDeModeDeSoin } from '../engine/healing';
import { dechirureFractureFicheId } from '../engine/evolutionDesTraumas';
import { avecSequelles } from '../engine/trauma';
import { traumaAuxDes, type Convalescence } from '../engine/trauma.testkit';
import type { HitLocation } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const tk = (k: 'dechirure' | 'fracture', s: 'mineur' | 'majeur', loc: HitLocation, convalescence: Convalescence = { be: 3, d10: 5 }) => traumaAuxDes(dechirureFractureFicheId(k, s, loc), convalescence, loc);
import { resetRule } from '../engine/policy';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Doc', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [], fortune: 0, resilience: 0,
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

function setBattle(combatants: Combatant[], activeId: string) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle',
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false,
      log: [], over: null,
    } as any, // le Soin se commet depuis son mode armé (`HEAL_MODE`)
  });
}

it.each(['combat', 'infirmerie'])('Guérison en %s — chaque PB rendu sous le cœur 5e retire un pion Hémorragique (CRB 042 l.57)', (contexte) => {
  banc.recomposer(catalogueDuJeu5e());
  const doc = hero({ id: 'doc', items: [itemFromTrappingById('cataplasme-de-guerison', idsDeTest)!] });
  const al = hero({ id: 'al', label: 'Blessé', skills: [], pos: { x: 2, y: 1 }, wounds: blessuresDeBase(12, 4), conditions: [{ id: 'hemorragique', value: 7 }] });
  if (contexte === 'combat') {
    setBattle([doc, al], 'doc');
    banc.getState().ouvrirLaGuerison('al');
  } else {
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
    banc.getState().ouvrirLeMedecin('al');
  }
  expect(soinTenu(banc.getState())?.mode).toBe('blessures');
  lancerLeSoin(banc);
  poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(1) });
  validerLeSoin(banc);
  const s = banc.getState();
  const patient = (s.battle?.combatants ?? s.party).find((c) => c.id === 'al')!;
  expect(patient.wounds.current).toBe(9);
  expect(patient.conditions.find((c) => c.id === 'hemorragique')?.value).toBe(2);
});

describe('Guérison — flux combat', () => {
  it('ouvrirLaGuerison → jetLancer@soins → jetValider@soins : soigne et pose le flag, consomme l’Action', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const wounded = hero({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } });
    setBattle([doc, wounded], 'doc');
    banc.getState().ouvrirLaGuerison('al');
    expect(soinTenu(banc.getState())).not.toBeNull();
    lancerLeSoin(banc);
    expect(soinTenu(banc.getState())!.roll).not.toBeNull();
    // fige un succès reproductible avant Appliquer
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(2) });
    validerLeSoin(banc);
    const al = banc.getState().battle!.combatants.find((c) => c.id === 'al')!;
    expect(al.wounds.current).toBe(3 + 4 + 2); // +BI(4)+DR(2)
    expect(al.soinRencontreUtilise).toBe(true);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(soinTenu(banc.getState())).toBeNull();
  });

  it('réglage heal.mode : surface unique — on cible sur la carte (mode défaut), on bascule Blessures ⇄ Hémorragie avant le jet, verrouillé après', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.getState().ouvrirLaGuerison('al'); // ciblage carte → mode par défaut
    expect(soinTenu(banc.getState())!.mode).toBe('blessures');
    reglerLeSoin(banc, 'acte', 'hemorragique'); // l'allié a les DEUX soins applicables → on bascule
    expect(soinTenu(banc.getState())!.mode).toBe('hemorragique');
    lancerLeSoin(banc); // dé lancé → choix verrouillé
    reglerLeSoin(banc, 'acte', 'blessures');
    expect(soinTenu(banc.getState())!.mode).toBe('hemorragique'); // inchangé post-jet
  });

  it('réglage heal.mode : refuse un mode non applicable à la cible', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } }); // aucune Hémorragie
    setBattle([doc, t], 'doc');
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'hemorragique'); // indisponible (pas d'hémorragie) → ignoré
    expect(soinTenu(banc.getState())!.mode).toBe('blessures');
  });

  it('limite 1/rencontre : 2e « wounds » indisponible, « bleed » reste possible', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], soinRencontreUtilise: true, pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.getState().ouvrirLaGuerison('al'); // l'acte d'ouverture saute les Blessures (déjà soigné cette rencontre)
    expect(soinTenu(banc.getState())!.mode).toBe('hemorragique');
    reglerLeSoin(banc, 'acte', 'blessures'); // refusé
    expect(soinTenu(banc.getState())!.mode).toBe('hemorragique');
  });

  it('soigner un allié Inconscient le relève une fois > 0 PB (LDB 18 l.15)', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const ko = hero({ id: 'ko', wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }, { id: 'a-terre', value: 1 }], pos: { x: 2, y: 1 } });
    setBattle([doc, ko], 'doc');
    banc.getState().ouvrirLaGuerison('ko');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(1) });
    validerLeSoin(banc);
    const k = banc.getState().battle!.combatants.find((c) => c.id === 'ko')!;
    expect(k.wounds.current).toBeGreaterThan(0);
    expect(k.conditions.find((c) => c.id === 'inconscient')).toBeUndefined();
  });

  it('ouvrirLaGuerison : difficulté du retrait d’Hémorragique — Intermédiaire (+0) en LDB, Accessible (+20) en variante AA (AA 42 l.9)', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    expect(soinTenu(banc.getState())!.difficulty).toBe('intermediaire'); // mode LDB par défaut
    banc.setState({ battle: { ...banc.getState().battle!, action: 'soins' } }); // re-armé

    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    expect(soinTenu(banc.getState())!.difficulty).toBe('accessible');
    expect(soinTenu(banc.getState())!.target).toBe(soinTenu(banc.getState())!.skillValue + 20);
  });

  it('ouvrirLaGuerison : le soin de Blessures reste Intermédiaire (+0) en variante AA — seul le retrait d’Hémorragique change', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    banc.getState().ouvrirLaGuerison('al');
    expect(soinTenu(banc.getState())!.difficulty).toBe('intermediaire');
  });

  it('réglage heal.mode : recalcule la difficulté au changement de mode (variante AA)', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    banc.getState().ouvrirLaGuerison('al');
    expect(soinTenu(banc.getState())!.difficulty).toBe('intermediaire');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    expect(soinTenu(banc.getState())!.difficulty).toBe('accessible');
    reglerLeSoin(banc, 'acte', 'blessures');
    expect(soinTenu(banc.getState())!.difficulty).toBe('intermediaire');
  });

  it('réglage heal.mode : « ammo » proposé seulement si munition logée (LDB 62 l.248, #494)', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'munition-logee'); // refusé : aucune munition logée
    expect(soinTenu(banc.getState())!.mode).toBe('blessures');
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [doc, { ...t, conditions: [{ id: 'munition-logee', value: 1 }] }] } });
    reglerLeSoin(banc, 'acte', 'munition-logee');
    expect(soinTenu(banc.getState())!.mode).toBe('munition-logee');
    expect(soinTenu(banc.getState())!.difficulty).toBe('intermediaire');
  });

  it('jetValider@soins (ammo) succès : la munition est retirée et le plafond de soin est relevé', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 10), conditions: [{ id: 'munition-logee', value: 1 }], pos: { x: 2, y: 1 } });
    const ennemi = hero({ id: 'e', camp: 'ennemis', pos: { x: 9, y: 9 } }); // le combat dure au-delà de la 1re Action
    setBattle([doc, t, ennemi], 'doc');
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'munition-logee');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(0) });
    validerLeSoin(banc);
    const al = banc.getState().battle!.combatants.find((c) => c.id === 'al')!;
    expect(al.conditions.find((c) => c.id === 'munition-logee')).toBeUndefined();
    // plafond relevé : un soin de Blessures ultérieur peut atteindre le max complet
    al.soinRencontreUtilise = false;
    banc.setState({ battle: { ...banc.getState().battle!, acted: false, action: 'soins' } });
    banc.getState().ouvrirLaGuerison('al');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(5) });
    validerLeSoin(banc);
    const al2 = banc.getState().battle!.combatants.find((c) => c.id === 'al')!;
    expect(al2.wounds.current).toBe(12); // max atteignable (munition retirée)
  });

  it('jetValider@soins (ammo) échec : rien n’est retiré', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12, 10), conditions: [{ id: 'munition-logee', value: 1 }], pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'munition-logee');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(false), sl: drFixe(-2) });
    validerLeSoin(banc);
    const al = banc.getState().battle!.combatants.find((c) => c.id === 'al')!;
    expect(al.conditions.find((c) => c.id === 'munition-logee')?.value).toBe(1);
  });

  it('jetValider@soins (bleed) : arrête l’hémorragie sans consommer la limite de soin', () => {
    const doc = hero({ id: 'doc', pos: { x: 1, y: 1 } });
    const t = hero({ id: 'al', wounds: blessuresDeBase(12), conditions: [{ id: 'hemorragique', value: 3 }], pos: { x: 2, y: 1 } });
    setBattle([doc, t], 'doc');
    banc.getState().ouvrirLaGuerison('al');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(1) });
    validerLeSoin(banc);
    const al = banc.getState().battle!.combatants.find((c) => c.id === 'al')!;
    expect(al.conditions.find((c) => c.id === 'hemorragique')?.value).toBe(1); // 3 − (1+1)
    expect(al.soinRencontreUtilise).toBeUndefined(); // bleed ne consomme pas la limite
  });
});

describe('Guérison — infirmerie (hors combat)', () => {
  /** Une passe réussie de l'opération, au DR `dr`, ses dés tombés. */
  const passer = (dr = 1) => {
    lancerLeSoin(banc);
    poserLIssue(banc, { roll: 21, success: verdictFixe(true), sl: drFixe(dr) });
    validerLeSoin(banc);
    tomberLesDes(banc.getState);
  };

  afterEach(() => resetRule('chirurgie-dr-cible'));
  it('ouvrirLeMedecin : le brouillon (Blessures) au meilleur soigneur du groupe, applique, la modale RESTE ouverte', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = hero({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 4), skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
    banc.getState().ouvrirLeMedecin('al');
    const ph = soinTenu(banc.getState())!;
    expect(ph.mode).toBe('blessures');
    expect(banc.getState().battle).toBeNull(); // contexte hors combat (résolution via party)
    expect(ph.healerId).toBe('doc');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(1) });
    validerLeSoin(banc);
    expect(banc.getState().party.find((c) => c.id === 'al')!.wounds.current).toBeGreaterThan(4);
    expect(banc.getState().medic).not.toBeNull(); // PERSISTANTE : on enchaîne actes et patients
    banc.getState().fenetreFermer('infirmerie');
    expect(banc.getState().medic).toBeNull();
    expect(soinTenu(banc.getState())).toBeNull(); // le soin part avec l'infirmerie
  });

  it('acte bleed hors combat : panse l’Hémorragie via l’infirmerie — Test de Guérison réussi retire l’État (LDB 09 l.261 / LDB 16 l.107-109), sans consommer le soin de Blessures de la rencontre', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = hero({ id: 'al', label: 'Saigné', conditions: [{ id: 'hemorragique', value: 2 }], skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
    banc.getState().ouvrirLeMedecin('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    const ph = soinTenu(banc.getState())!;
    expect(banc.getState().battle).toBeNull(); // résolu hors combat, via la party
    expect(ph.mode).toBe('hemorragique');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(1) });
    validerLeSoin(banc);
    const patient = banc.getState().party.find((c) => c.id === 'al')!;
    expect(patient.conditions.find((c) => c.id === 'hemorragique')).toBeUndefined(); // 2 pions − (1+1 DR)
    expect(patient.soinRencontreUtilise).toBeUndefined(); // l'arrêt d'Hémorragie ne consomme pas la limite
  });

  it('acte bleed hors combat : difficulté recalculée sur la variante AA (AA 42 l.9, hors combat inclus), Intermédiaire en LDB', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = hero({ id: 'al', label: 'Saigné', conditions: [{ id: 'hemorragique', value: 2 }], skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    banc.getState().ouvrirLeMedecin('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    expect(soinTenu(banc.getState())!.difficulty).toBe('accessible');
    banc.recomposer(catalogueDuBanc());
    reglerLeSoin(banc, 'acte', 'hemorragique'); // l'acte recalcule son soin
    expect(soinTenu(banc.getState())!.difficulty).toBe('intermediaire');
  });

  it('patients/sortie verrouillés pendant un jet posé', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = hero({ id: 'al', wounds: blessuresDeBase(12, 4), skills: [] });
    const bob = hero({ id: 'bob', wounds: blessuresDeBase(12, 2), skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al, bob], medic: null });
    banc.getState().ouvrirLeMedecin('al');
    lancerLeSoin(banc);
    banc.getState().fenetreChoisir('infirmerie', 'patient', 'bob'); // refusé : jet en cours
    expect(banc.getState().medic!.patientId).toBe('al');
    banc.getState().fenetreFermer('infirmerie'); // refusé aussi
    expect(banc.getState().medic).not.toBeNull();
  });

  it('mode trauma : la Guérison accélère la convalescence d’une déchirure (LDB 18 l.220)', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const patient = hero({ id: 'p', label: 'Patient', skills: [], traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD', { be: 4, d10: 5 })]) }); // 26 j
    banc.setState({ mode: 'exploration', battle: null, party: [doc, patient], medic: null });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'traumatisme');
    expect(soinTenu(banc.getState())!.mode).toBe('traumatisme');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(2) });
    validerLeSoin(banc);
    const p = banc.getState().party.find((c) => c.id === 'p')!;
    expect(p.traumas![0].recoveryDays).toBe(26 - (1 + 2)); // −1 jour −1/DR
    expect(p.traumas![0].healAccelerated).toBe(true);
  });

  it('mode trauma : un ÉCHEC consomme aussi le jet — la même déchirure ne se re-traite pas (LDB 18 l.220)', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const patient = hero({ id: 'p', label: 'Patient', skills: [], traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD', { be: 4, d10: 5 })]) }); // 26 j
    banc.setState({ mode: 'exploration', battle: null, party: [doc, patient], medic: null });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'traumatisme');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(false), sl: drFixe(-2) });
    validerLeSoin(banc);
    const p = banc.getState().party.find((c) => c.id === 'p')!;
    expect(p.traumas![0].recoveryDays).toBe(26); // aucun bénéfice…
    expect(p.traumas![0].healAccelerated).toBe(true); // …mais le jet est consommé
    expect(actesDeSoin(catalogueDuProcessus()).filter((m) => raisonDeModeDeSoin(p, m, catalogueDuProcessus()) === null)).not.toContain('traumatisme'); // l'acte n'est plus proposé
  });

  it('soin de Blessures : un jet RATÉ consomme le soin de la rencontre (LDB 09 l.260 : « un jet »)', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = hero({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 4), skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
    banc.getState().ouvrirLeMedecin('al');
    reglerLeSoin(banc, 'acte', 'blessures');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(false), sl: drFixe(-1) }); // BI+DR ≥ 0 : pas de dégâts
    validerLeSoin(banc);
    const p = banc.getState().party.find((c) => c.id === 'al')!;
    expect(p.wounds.current).toBe(4); // rien gagné…
    expect(p.soinRencontreUtilise).toBe(true); // …mais le patient a eu SON jet de Guérison
    expect(soinTenu(banc.getState())).toBeNull(); // plus re-tentable cette rencontre : aucun acte
  });

  it('Guérison Échec Stupéfiant (DR ≤ −6) : le patient contracte une Infection Mineure (LDB 09-Compétences)', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const patient = hero({ id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(12, 6) });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, patient], medic: null });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'blessures');
    lancerLeSoin(banc);
    // fige un Échec Stupéfiant reproductible (DR −6) avant Appliquer.
    poserLIssue(banc, { success: verdictFixe(false), sl: drFixe(-6) });
    validerLeSoin(banc);
    const p = banc.getState().party.find((c) => c.id === 'p')!;
    expect(p.diseases?.some((d) => d.id === 'infection-mineure')).toBe(true);
  });

  it('Chirurgie ARMÉE : Test ÉTENDU INFLUENÇABLE (LDB 10 l.182 / LDB 12 l.174) — passes (modale) jusqu’à la cible, retire le trauma (1d10 + Hémorragie/passe)', () => {
    const surgeon = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }] });
    const patient = hero({ id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(40), traumas: avecSequelles([], [tk('fracture', 'majeur', 'jambeG', { be: 4, d10: 5 })]) });
    banc.setState({ mode: 'exploration', battle: null, party: [surgeon, patient], medic: null });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'chirurgie');
    const premiere = soinTenu(banc.getState());
    expect([premiere?.difficulty, premiere?.roll, banc.getState().medic!.surgery]).toEqual(['intermediaire', null, undefined]);
    passer(); // la 1re passe validée arme l'opération, chirurgien figé
    const sg0 = banc.getState().medic!.surgery!;
    expect(sg0.healerId).toBe('doc');
    expect(sg0.drCible).toBe(7);
    expect(sg0.difficulty).toBe('intermediaire');
    expect(sg0.cumDR).toBe(1);
    // cible basse + compétence très haute → quelques passes suffisent (patient à 40 PB survit aux 1d10).
    banc.setState({ medic: { ...banc.getState().medic!, surgery: { ...sg0, drCible: 1, skillValue: 99 } } });
    for (let i = 0; i < 12 && banc.getState().medic?.surgery; i++) {
      lancerLeSoin(banc);     // jet de Médecine du chirurgien (influençable)
      validerLeSoin(banc);      // applique + cumule ; réouvre ou termine
      tomberLesDes(banc.getState);
    }
    const p = banc.getState().party.find((c) => c.id === 'p')!;
    expect(p.traumas!.length).toBe(0); // blessure chirurgicale réparée par le Test étendu
    expect(p.wounds.current).toBeLessThan(40); // 1d10 par passe
    expect(p.conditions.some((c) => c.id === 'hemorragique')).toBe(true);
    expect(banc.getState().medic).not.toBeNull(); // l'infirmerie reste ouverte après l'opération
  });

  it('Chirurgie : le réglage fixe le DR cumulé à atteindre à l’armement, y compris après reprise', () => {
    const surgeon = hero({ id: 'doc', talents: [{ talentId: 'chirurgie', times: 1 }] });
    const patient = hero({ id: 'p', wounds: blessuresDeBase(40), traumas: avecSequelles([], [tk('fracture', 'majeur', 'jambeG', { be: 4, d10: 5 })]) });
    banc.setState({ mode: 'exploration', battle: null, party: [surgeon, patient], medic: null });
    banc.getState().ouvrirLeMedecin(patient.id);
    reglerLeSoin(banc, 'acte', 'chirurgie');

    const regler = (valeur: unknown) => jouerUnReglage(null, null, { type: 'regle', args: ['chirurgie-dr-cible', valeur] }, partieDuBanc(banc));
    regler(9);
    expect(() => regler(4)).toThrow();
    expect(() => regler(11)).toThrow();
    expect(() => regler('8')).toThrow();
    expect(etapeDuSoinDe(banc)).toMatchObject({ extendedDrTarget: 9, extendedDrDone: 0, stake: { values: { drCible: 9 } } });
    passer(1);
    expect(banc.getState().medic?.surgery?.drCible).toBe(9);

    regler(5);
    expect(etapeDuSoinDe(banc)).toMatchObject({ extendedDrTarget: 9, extendedDrDone: 1 });
    banc.getState().jetAnnuler('cascade');
    expect(etapeDuSoinDe(banc).extendedDrTarget).toBe(9);
    banc.getState().jetAnnuler('cascade');

    banc.getState().fenetreChoisir('infirmerie', 'abandon', true);
    reglerLeSoin(banc, 'acte', 'chirurgie');
    expect(etapeDuSoinDe(banc).extendedDrTarget).toBe(5);
  });

  it('#2961 — Chirurgie : annuler la passe avant son jet garde l’opération ; après le jet, c’est sans effet ; « Arrêter l’opération » la ferme', () => {
    const surgeon = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }] });
    const patient = hero({ id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(40), traumas: avecSequelles([], [tk('fracture', 'majeur', 'jambeG', { be: 4, d10: 5 })]) });
    banc.setState({ mode: 'exploration', battle: null, party: [surgeon, patient], medic: null });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'chirurgie');
    passer();
    const { surgery } = banc.getState().medic!;
    etapeDuSoinDe(banc);
    banc.getState().jetAnnuler('cascade');
    expect(soinTenu(banc.getState())?.etape).toBeUndefined();
    expect(banc.getState().medic?.surgery).toBe(surgery);
    expect(soinTenu(banc.getState())?.mode, 'l’infirmerie tient l’opération en cours').toBe('chirurgie');

    lancerLeSoin(banc);
    const jouee = etapeDuSoinDe(banc);
    expect(jouee.result?.roll).toEqual(expect.any(Number));
    banc.getState().jetAnnuler('cascade');
    expect(etapeDuSoinDe(banc)).toBe(jouee);
    validerLeSoin(banc);
    tomberLesDes(banc.getState);

    banc.getState().fenetreChoisir('infirmerie', 'abandon', true);
    expect(banc.getState().medic?.surgery).toBeUndefined();
    expect(banc.getState().medic).not.toBeNull();
  });

  it('Chirurgie : à la cible atteinte, le Test d’infection du PATIENT est DIFFÉRÉ en étape cascade INFLUENÇABLE (Résistance +20, Menace : Maladie) — plus de jet silencieux, Infection non contractée avant l’influence', () => {
    const surgeon = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }] });
    const patient = hero({ id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(40), traumas: avecSequelles([], [tk('fracture', 'majeur', 'jambeG', { be: 4, d10: 5 })]) });
    banc.setState({ mode: 'exploration', battle: null, party: [surgeon, patient], medic: null, pendingCascade: null });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'chirurgie');
    passer();
    const sg0 = banc.getState().medic!.surgery!;
    banc.setState({ medic: { ...banc.getState().medic!, surgery: { ...sg0, drCible: 1, skillValue: 99 } } });
    for (let i = 0; i < 12 && banc.getState().medic?.surgery; i++) {
      lancerLeSoin(banc);
      validerLeSoin(banc); // à la cible : ouvre la cascade d'infection (aucun jet inline)
      tomberLesDes(banc.getState);
    }
    const pc = banc.getState().pendingCascade;
    expect(pc).not.toBeNull(); // le Test d'infection est une modale différée, pas un jet subi
    // #1117 L4 : la Contraction est une BANDE (ici d'un seul porteur) — sa possession EST son porteur.
    const bande = pc!.participants.find((s) => s.kind === 'maladieDeFinDeCombat' && s.actorId === 'p')!;
    expect(bande).toBeTruthy();
    const row = bande.participants!.find((r) => r.id === 'p')!;
    expect(row.result).toBeFalsy(); // Infection DIFFÉRÉE : pas encore roulée (influençable d'abord)
    expect(row.menace).toBe('maladie'); // Résistance (Menace : Maladie) offerte (LDB 10/17)
    expect((bande.meta as { disease?: string } | undefined)?.disease).toBe('infection-mineure');
    const p = banc.getState().party.find((c) => c.id === 'p')!;
    expect(p.diseases ?? []).toHaveLength(0); // rien contracté en silence AVANT la validation de l'étape
  });

  it('Chirurgie : le joueur choisit QUELLE Blessure Critique opérer (choix `infirmerie.plaie`), puis l’opération la garde', () => {
    const surgeon = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }] });
    const patient = hero({
      id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(40),
      traumas: avecSequelles([], [tk('fracture', 'majeur', 'jambeG', { be: 4, d10: 5 }), tk('fracture', 'majeur', 'brasD', { be: 4, d10: 5 })]),
    });
    banc.setState({ mode: 'exploration', battle: null, party: [surgeon, patient], medic: null });
    banc.getState().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'chirurgie');
    const choix = () => reglageDuChoixDeFenetre(banc.getState(), 'infirmerie', 'plaie');
    const traumas = banc.getState().party.find((h) => h.id === patient.id)!.traumas!;
    const brasD = traumas.find((t) => t.location === 'brasD')!;
    const jambeG = traumas.find((t) => t.location === 'jambeG')!;
    const seconde = choix().valeurs![1].valeur;
    expect(seconde).toBe(brasD.uid);
    banc.getState().fenetreChoisir('infirmerie', 'plaie', String(seconde));
    expect(soinTenu(banc.getState())!.plaie).toBe(brasD.uid);
    const premiere = choix().valeurs![0].valeur;
    expect(premiere).toBe(jambeG.uid);
    banc.getState().fenetreChoisir('infirmerie', 'plaie', String(premiere));
    passer();
    expect(banc.getState().medic!.surgery!.traumaUid).toBe(jambeG.uid);
  });

  it('Infirmerie : une plaie acquise pendant le combat entre dans les choix au retour du groupe', () => {
    const doc = hero({ id: 'doc', talents: [{ talentId: 'chirurgie', times: 1 }] });
    const patient = hero({
      id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(40),
      traumas: avecSequelles([], [tk('fracture', 'majeur', 'brasD', { be: 4, d10: 5 })]),
    });
    banc.setState({ party: [doc, patient] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().ouvrirLeMedecin(patient.id);
    reglerLeSoin(banc, 'acte', 'chirurgie');
    const choix = () => reglageDuChoixDeFenetre(banc.getState(), 'infirmerie', 'plaie').valeurs!.map(({ valeur }) => valeur);
    const bras = soinTenu(banc.getState())!.plaie;
    expect(choix()).toEqual([bras]);

    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    expect(banc.getState().battle).not.toBeNull();
    const compteur = banc.getState().prochainId;
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictTrauma', trauma: { id: 'fracture-tete-majeure' }, localisation: 'tete', heroId: patient.id }]);
    draineCascade(banc.getState);
    expect(choix()).toEqual([]);
    expect(banc.getState().prochainId).toBe(compteur);

    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null, pendingRoundStart: null, mode: 'exploration' });
    const tete = banc.getState().party.find((h) => h.id === patient.id)?.traumas?.find((p) => p.location === 'tete');
    expect(tete?.uid).toMatch(/^plaie-\d+$/);
    expect(banc.getState().prochainId).toBe(compteur + 1);
    expect(choix()).toEqual([bras, tete!.uid]);
    banc.getState().fenetreChoisir('infirmerie', 'plaie', tete!.uid);
    expect(soinTenu(banc.getState())!.plaie).toBe(tete!.uid);
  });

  it('Récupération d’usage (« Épaule luxée », #166) : acte Guérison ARMÉ = Test ÉTENDU DR 6 (Accessible), retire le membre désactivé + pose −10 / 1d10 j, SANS dégât', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const patient = hero({
      id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(40),
      // Aide Médicale DÉJÀ reçue (awaitingMedicalAid absent) → la récupération est ouvrable (LDB 18 l.120).
      traumas: [{ uid: 't1', label: 'Épaule luxée (bras perdu)', location: 'brasD', drCible: 6, ops: [{ op: 'maxWeaponHands', hands: 1 }], recoveryPenalty: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }] }],
    });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, patient], medic: null });
    banc.getState().ouvrirLeMedecin('p');
    expect(soinTenu(banc.getState())!.mode).toBe('reeducation');
    jouerUnReglage(null, null, { type: 'regle', args: ['chirurgie-dr-cible', 9] }, partieDuBanc(banc));
    passer();
    const sg0 = banc.getState().medic!.surgery!;
    expect(sg0.kind).toBe('reeducation');
    expect(sg0.difficulty).toBe('accessible'); // Test étendu de Guérison Accessible (+20), LDB 18 l.120/179
    expect(sg0.drCible).toBe(6);
    // compétence très haute → converge en quelques passes ; on garde la vraie cible DR 6.
    banc.setState({ medic: { ...banc.getState().medic!, surgery: { ...sg0, skillValue: 99 } } });
    for (let i = 0; i < 20 && banc.getState().medic?.surgery; i++) {
      lancerLeSoin(banc);
      validerLeSoin(banc);
    }
    const p = banc.getState().party.find((c) => c.id === 'p')!;
    expect(p.traumas!.some((t) => t.drCible != null)).toBe(false); // membre désactivé retiré (usage récupéré)
    expect(p.activeEffects ?? [], 'la peine attend le d10 de sa durée').toEqual([]);
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(4))).toBe('valeurLieeDe');
    expect(p.wounds.current).toBe(40); // récupération = Guérison pure : AUCUN dégât (≠ Chirurgie)
    expect(p.conditions.some((c) => c.id === 'hemorragique')).toBe(false);
    expect(p.activeEffects).toContainEqual(expect.objectContaining({
      characteristic: 'capacite-de-combat', bonus: -10, source: { kind: 'regle', id: 'blessures-critiques' },
      duration: { scale: 'clock', until: banc.getState().gameTime + 4 * MINUTES_PER_DAY },
    }));
    expect(banc.getState().medic).not.toBeNull();
  });

  it('acte ammo hors combat : proposé seulement si munition logée, retire au succès (LDB 62 l.248, #494)', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = hero({ id: 'al', label: 'Percé', conditions: [{ id: 'munition-logee', value: 1 }], skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
    banc.getState().ouvrirLeMedecin('al');
    reglerLeSoin(banc, 'acte', 'munition-logee');
    const ph = soinTenu(banc.getState())!;
    expect(ph.mode).toBe('munition-logee');
    expect(ph.difficulty).toBe('intermediaire');
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(0) });
    validerLeSoin(banc);
    const patient = banc.getState().party.find((c) => c.id === 'al')!;
    expect(patient.conditions.find((c) => c.id === 'munition-logee')).toBeUndefined();
  });

  it('acte ammo : indisponible sans munition logée', () => {
    const doc = hero({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = hero({ id: 'al', skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
    banc.getState().ouvrirLeMedecin('al');
    reglerLeSoin(banc, 'acte', 'munition-logee');
    expect(soinTenu(banc.getState())!.mode).toBe('blessures');
  });

  it('PNJ payant : débité au soin joué (DÉPENSE DE GROUPE), jamais à l’étape ouverte, qui s’annule', () => {
    const al = hero({ id: 'al', wounds: blessuresDeBase(12, 4), skills: [] });
    banc.setState({ mode: 'exploration', battle: null, party: [al], medic: null });
    verserEnBourse(banc.getState, banc.setState, 'al', { gold: 0, silver: 10, brass: 0 }); // bourse du groupe (seul membre) = 10 pistoles
    const purse = () => bourseOf(banc.getState().party.find((h) => h.id === 'al')!);
    ouvrirLeMedecin(banc.getState, banc.setState, 'al', { id: 'med', label: nomDe({ id: 'med', label: 'Médecin' }), skill: { id: 'guerison', value: 55 }, intBonus: 4, acts: [{ act: 'blessures', montant: { gold: 0, silver: 5, brass: 0 } }] });
    expect(soinTenu(banc.getState())!.healerName).toBe('Médecin');
    etapeDuSoinDe(banc);
    expect(purse().silver).toBe(10);
    banc.getState().jetAnnuler('cascade');
    expect(purse().silver).toBe(10);
    expect(soinTenu(banc.getState())?.roll).toBeNull();
    lancerLeSoin(banc);
    poserLIssue(banc, { success: verdictFixe(true), sl: drFixe(1) });
    validerLeSoin(banc);
    expect(purse().silver).toBe(5);
  });

  it('arbitrage user 2026-07-20 : un patient FAUCHÉ est soigné si le GROUPE peut se cotiser', () => {
    const al = hero({ id: 'al', wounds: blessuresDeBase(12, 4), skills: [] }); // patient sans le sou
    const bob = hero({ id: 'bob', skills: [] }); // porte la bourse du groupe
    banc.setState({ mode: 'exploration', battle: null, party: [al, bob], medic: null });
    verserEnBourse(banc.getState, banc.setState, 'bob', { gold: 0, silver: 10, brass: 0 });
    ouvrirLeMedecin(banc.getState, banc.setState, 'al', { id: 'med', label: nomDe({ id: 'med', label: 'Médecin' }), skill: { id: 'guerison', value: 55 }, intBonus: 4, acts: [{ act: 'blessures', montant: { gold: 0, silver: 5, brass: 0 } }] });
    expect(soinTenu(banc.getState())!.healerName).toBe('Médecin');
    lancerLeSoin(banc);
    validerLeSoin(banc);
    expect(bourseOf(banc.getState().party.find((h) => h.id === 'al')!).silver ?? 0).toBe(0);
    expect(bourseOf(banc.getState().party.find((h) => h.id === 'bob')!).silver).toBe(5);
  });
});

/** Une Épaule luxée qui attend l'Aide Médicale (LDB 18 l.120), le porteur à toutes ses Blessures. */
const LUXATION = { uid: 'luxation', label: 'Épaule luxée', location: 'brasD', drCible: 6, awaitingMedicalAid: true, ops: [{ op: 'maxWeaponHands', hands: 1 }] } as const;
const luxe = (p: Partial<Combatant> = {}) => hero({ id: 'p', label: 'Patient', skills: [], wounds: blessuresDeBase(40), traumas: [structuredClone(LUXATION) as never], ...p });
const lePatient = () => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === 'p')!;
function aLInfirmerie(...party: Combatant[]) {
  banc.setState({ mode: 'exploration', battle: null, party, medic: null });
  banc.getState().ouvrirLeMedecin('p');
}
/** Lance l'acte de l'infirmerie, son issue imposée, et l'applique. */
function jouerLActe(reussi: boolean, dr: number) {
  lancerLeSoin(banc);
  poserLIssue(banc, { roll: reussi ? 21 : 98, success: verdictFixe(reussi), sl: drFixe(dr) });
  validerLeSoin(banc);
}

describe('Aide Médicale par la Compétence Guérison (LDB 18 l.304-309 ; #4841)', () => {
  it('Épaule luxée, 40/40, sans Bandage : l’acte s’offre au groupe ; réussi, il ouvre la rééducation sans rendre de Blessure ni user le soin de la rencontre', () => {
    aLInfirmerie(hero({ id: 'doc' }), luxe());
    expect(soinTenu(banc.getState())).toMatchObject({ mode: 'aideMedicale', test: 'guerison', difficulty: 'intermediaire', fourniture: null });
    jouerLActe(true, 3);
    expect(lePatient()).toMatchObject({ wounds: { current: 40 }, traumas: [{ awaitingMedicalAid: false }] });
    expect(lePatient().soinRencontreUtilise).toBeFalsy();
    expect(soinTenu(banc.getState())?.mode).toBe('reeducation');
  });

  it('un groupe sans Guérison ni Bandage ne donne aucune Aide Médicale', () => {
    aLInfirmerie(luxe());
    expect(banc.getState().medic).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'aideMedicaleRequise' });
  });

  it('un patient que rien n’attend : l’acte ne s’offre pas', () => {
    aLInfirmerie(hero({ id: 'doc' }), luxe({ traumas: [], wounds: blessuresDeBase(40, 30) }));
    reglerLeSoin(banc, 'acte', 'aideMedicale');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'rienATraiter', acte: 'aideMedicale' });
    expect(soinTenu(banc.getState())?.mode).toBe('blessures');
  });

  it('l’État que l’Aide Médicale seule retire part avec elle (LDB 18 l.120)', () => {
    aLInfirmerie(hero({ id: 'doc' }), luxe({ traumas: [], conditions: [{ id: 'sonne', value: 1, unlockBy: 'medicalAid' }] }));
    expect(soinTenu(banc.getState())?.mode).toBe('aideMedicale');
    jouerLActe(true, 0);
    expect(lePatient().conditions.some((c) => c.id === 'sonne')).toBe(false);
  });

  it('en combat, l’acte est immédiat et dépense l’Action', () => {
    setBattle([hero({ id: 'doc' }), luxe({ pos: { x: 2, y: 1 } })], 'doc');
    banc.getState().ouvrirLaGuerison('p');
    expect(soinTenu(banc.getState())?.mode).toBe('aideMedicale');
    jouerLActe(true, 0);
    expect(lePatient().traumas![0].awaitingMedicalAid).toBe(false);
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('PNJ payant : l’acte vendu est débité une fois joué, et l’Aide Médicale reçue (LDB 75 l.19)', () => {
    banc.setState({ mode: 'exploration', battle: null, party: [luxe()], medic: null });
    verserEnBourse(banc.getState, banc.setState, 'p', { gold: 0, silver: 10, brass: 0 });
    ouvrirLeMedecin(banc.getState, banc.setState, 'p', { id: 'med', label: nomDe({ id: 'med', label: 'Médecin' }), skill: { id: 'guerison', value: 55 }, intBonus: 4, acts: [{ act: 'aideMedicale', montant: { gold: 0, silver: 5, brass: 0 } }] });
    expect(soinTenu(banc.getState())).toMatchObject({ mode: 'aideMedicale', healerName: 'Médecin' });
    jouerLActe(true, 0);
    expect(bourseOf(lePatient()).silver).toBe(5);
    expect(lePatient().traumas![0].awaitingMedicalAid).toBe(false);
  });
});

describe('Échec d’un Test de Guérison, quel que soit l’acte (LDB 09 l.263)', () => {
  const dechirure = () => avecSequelles([], [tk('dechirure', 'mineur', 'jambeD')]);
  const ACTES: [HealMode, () => Partial<Combatant>][] = [
    ['blessures', () => ({ traumas: [], wounds: blessuresDeBase(40, 30) })],
    ['aideMedicale', () => ({})],
    ['hemorragique', () => ({ traumas: [], conditions: [{ id: 'hemorragique', value: 1 }] })],
    ['empoisonne', () => ({ traumas: [], conditions: [{ id: 'empoisonne', value: 1 }] })],
    ['munition-logee', () => ({ traumas: [], conditions: [{ id: 'munition-logee', value: 1 }] })],
    ['traumatisme', () => ({ traumas: dechirure() })],
  ];
  const infecte = () => !!lePatient().diseases?.some((d) => d.id === 'infection-mineure');
  const rate = (acte: HealMode, mal: Partial<Combatant>, dr: number) => {
    aLInfirmerie(hero({ id: 'doc', items: [itemFromTrappingById('cataplasme-de-guerison', idsDeTest)!] }), luxe(mal));
    reglerLeSoin(banc, 'acte', acte);
    expect(soinTenu(banc.getState())?.mode).toBe(acte);
    const avant = lePatient().wounds.current;
    jouerLActe(false, dr);
    return avant - lePatient().wounds.current;
  };

  it('une passe de rééducation : BI 4 et DR −6 coûtent 2 Blessures et l’Infection mineure ; DR −4, rien', () => {
    const passe = (dr: number) => {
      aLInfirmerie(hero({ id: 'doc' }), luxe({ traumas: [{ ...structuredClone(LUXATION), awaitingMedicalAid: false } as never] }));
      lancerLeSoin(banc);
      poserLIssue(banc, { roll: 98, success: verdictFixe(false), sl: drFixe(dr) });
      validerLeSoin(banc);
      return [40 - lePatient().wounds.current, infecte()];
    };
    expect([passe(-4), passe(-6)]).toEqual([[0, false], [2, true]]);
  });

  it.each(ACTES)('%s : BI 4 et DR −6 coûtent 2 Blessures et l’Infection mineure ; DR −4, rien', (acte, mal) => {
    expect([rate(acte, mal(), -4), infecte()]).toEqual([0, false]);
    expect([rate(acte, mal(), -6), infecte()]).toEqual([2, true]);
  });

  it('l’Aide Médicale ratée reste attendue', () => {
    rate('aideMedicale', {}, -6);
    expect(lePatient().traumas![0].awaitingMedicalAid).toBe(true);
  });

  it('au cœur 5e, un échec sans double ne coûte rien, à aucun acte (CRB 038 l.19)', () => {
    banc.recomposer(catalogueDuJeu5e());
    for (const [acte, mal] of ACTES.slice(0, 4)) expect([acte, rate(acte, mal(), -6), infecte()]).toEqual([acte, 0, false]);
  });
});
