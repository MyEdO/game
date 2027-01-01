/**
 * L'ACTE DU SOIN EN DONNÉES (#3059, J5) : `fenetreDuSoin(s).acte` porte chaque acte avec sa raison de refus, et le
 * réglage `cascade.acte` refuse un acte exactement là où la fenêtre le dit refusé, de la même raison
 * (`refusDuModeDuSoin`). Contrat sans écart à l'arbre de départ (le refus du réglage et le filtre du sélecteur
 * jugeaient déjà par `raisonDeModeDeSoinEnCombat` puis `refusDuTestDeSoin`) ; la fenêtre ne portait pas l'acte.
 * LDB 09 l.255-261 ; LDB 74 l.41 ; LDB 62 l.248 ; LDB 18 l.220.
 */
import { lancerLeSoin, poserLIssue, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { issue } from '../engine/tests.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { fenetreDuSoin } from './soin';
import { actesDeSoinOfferts, type HealMode } from '../engine/healing';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { garanti } from '../lib/garanti';
import type { Combatant } from '../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

const bandages = () => ({ ...garanti(itemFromTrappingById('bandages', idsDeTest), 'bandages', 'Bandages'), uid: 'b1' });
function cb(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Doc', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4, engagedWith: [], items: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

function enCombat(soigneur: Combatant, patient: Combatant): void {
  // Un adversaire éloigné garde le combat ouvert après la validation du soin.
  const combatants = [soigneur, patient, cb({ id: 'gob', camp: 'ennemis', pos: { x: 9, y: 9 } })];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: [soigneur, patient],
    battle: {
      combatants, order, baseOrder: order, turn: 0, round: 1,
      action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null,
    } as never,
  });
}

/** Pour chaque acte : la raison de la fenêtre, qui tait l'acte sans rien à traiter ou fait hors du combat seul, puis celle que le réglage `cascade.acte` prononce (`refus`), l'état du soin
 *  restauré entre deux actes. */
function confronter(): { mode: HealMode; fenetre: RaisonDuRefus | null; reglage: RaisonDuRefus | null }[] {
  const ph0 = garanti(soinTenu(g()), 'soin', 'soin ouvert'), { pendingCascade } = g();
  return actesDeSoinOfferts(g().catalogue).map((mode) => {
    banc.setState({ pendingCascade, refus: null });
    const offert = garanti(fenetreDuSoin(g())?.acte, mode, 'actes de la fenêtre').options.find((o) => o.valeur === mode);
    reglerLeSoin(banc, 'acte', mode);
    const reglage = g().refus?.raison ?? null;
    if (reglage === null) expect(soinTenu(g())!.mode, `${mode} : le réglage accepté pose l’acte`).toBe(mode);
    else expect(soinTenu(g())!.mode, `${mode} : le réglage refusé laisse l’acte`).toBe(ph0.mode);
    expect(!offert, `${mode} : tu à la fenêtre`).toBe(reglage?.motif === 'rienATraiter' || reglage?.motif === 'soinHorsCombat');
    return { mode, fenetre: offert ? offert.refus ?? null : reglage, reglage };
  });
}

describe('fenêtre du soin — l’acte, refusé comme le réglage `cascade.acte` le refuse', () => {
  it('« le patient aux trois maux », soigné à la Guérison : Blessures, Hémorragie et Munition s’offrent, les actes au long cours non', () => {
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }, { id: 'munition-logee', value: 1 }], pos: { x: 2, y: 1 } });
    enCombat(doc, al);
    g().ouvrirLaGuerison('al');
    const lignes = confronter();
    for (const l of lignes) expect(l.reglage, `${l.mode} : même verdict, même raison`).toEqual(l.fenetre);
    expect(lignes.filter((l) => l.fenetre === null).map((l) => l.mode)).toEqual(['blessures', 'hemorragique', 'munition-logee']);
  });

  it('« le patient sans Hémorragie » : l’Hémorragie et la Munition sont refusées par le patient', () => {
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } });
    enCombat(doc, al);
    g().ouvrirLaGuerison('al');
    const lignes = confronter();
    for (const l of lignes) expect(l.reglage, `${l.mode} : même verdict, même raison`).toEqual(l.fenetre);
    expect(lignes.filter((l) => l.fenetre === null).map((l) => l.mode)).toEqual(['blessures']);
  });

  it('« le soigneur à la Dextérité » (sans Guérison, sous Bandages) : seule l’Hémorragie s’offre, refusée ailleurs par le Test', () => {
    const doc = cb({ id: 'doc', items: [bandages()] as never });
    const al = cb({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }, { id: 'munition-logee', value: 1 }], pos: { x: 2, y: 1 } });
    enCombat(doc, al);
    g().ouvrirLaGuerison('al');
    expect(soinTenu(g()), 'chemin : la Dextérité sous Bandages ouvre l’Hémorragie').toMatchObject({ test: 'dexterite', mode: 'hemorragique' });
    const lignes = confronter();
    for (const l of lignes) expect(l.reglage, `${l.mode} : même verdict, même raison`).toEqual(l.fenetre);
    expect(lignes.filter((l) => l.fenetre === null).map((l) => l.mode)).toEqual(['hemorragique']);
  });

  it('après le dé, plus rien ne se choisit à la fenêtre', () => {
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } });
    enCombat(doc, al);
    g().ouvrirLaGuerison('al');
    lancerLeSoin(banc);
    expect(fenetreDuSoin(g())).toMatchObject({ patientId: 'al', soigneur: null, acte: null, test: null, fourniture: null });
  });
});

// CRB 038 l.19+27+31
describe('Infection de plaie', () => {
  it.each(['guerison', 'soin-aux-animaux'] as const)('le Test complexe de %s traite une seule infection malgré l’incident et sans matériel', (test) => {
    banc.recomposer(catalogueDuJeu5e());
    const doc = cb({ id: 'doc', skills: [{ id: test, advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', soinRencontreUtilise: true, infectionsDePlaie: 2,
      ...(test === 'soin-aux-animaux' ? { groups: ['bete'], traits: [{ id: 'bestial' }] } : {}) });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al] });
    g().ouvrirLeMedecin(al.id);
    expect(soinTenu(g())).toMatchObject({ mode: 'infection', test, difficulty: 'complexe' });
    poserLIssue(banc, { roll: 23, ...issue(1, true) });
    validerLeSoin(banc);
    expect(g().party[1]).toMatchObject({ infectionsDePlaie: 1, soinRencontreUtilise: true, wounds: { current: 10 } });
  });

  it('en combat sous Aux Armes, la Maladresse laisse l’infection et au moins un PB', () => {
    banc.recomposer(composer(livreDe(catalogueDuJeu5e()), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }));
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, wounds: blessuresDeBase(12, 2), soinRencontreUtilise: true, infectionsDePlaie: 1 });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    expect(soinTenu(g())).toMatchObject({ mode: 'infection', difficulty: 'complexe' });
    poserLIssue(banc, { roll: 99, ...issue(-5, false) });
    validerLeSoin(banc);
    expect(draineEtapes(g).filter((e) => e.kind === 'maladresseDeSoin')).toHaveLength(1);
    expect(g().battle?.combatants[1]).toMatchObject({ infectionsDePlaie: 1, soinRencontreUtilise: true, wounds: { current: 1 } });
  });

  it('en 4e, le geste absent des options est aussi refusé directement', () => {
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, infectionsDePlaie: 1 });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    const options = fenetreDuSoin(g())!.acte!.options.map((o) => o.valeur);
    expect(options).not.toContain('infection');
    reglerLeSoin(banc, 'acte', 'infection');
    expect(g().refus).toBeTruthy();
    expect(soinTenu(g())!.mode).toBe('blessures');
  });
});

// CRB 038 l.31, CRB 042 l.57
describe('Plaie ouverte', () => {
  it.each(['combat', 'infirmerie'])('pose seule en %s, sans Test, sans PB et sans double emploi', (contexte) => {
    const cat = catalogueDuJeu5e();
    banc.recomposer(contexte === 'combat' ? composer(livreDe(cat), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }) : cat);
    const doc = cb({ id: 'doc', items: [bandages(), { ...bandages(), uid: 'b2' }] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, plaieOuverte: true, soinRencontreUtilise: true });
    if (contexte === 'combat') {
      enCombat(doc, al);
      g().ouvrirLaGuerison(al.id);
    } else {
      banc.setState({ mode: 'exploration', battle: null, party: [doc, al] });
      g().ouvrirLeMedecin(al.id);
    }
    expect(soinTenu(g())).toMatchObject({ mode: 'bandage', fourniture: contexte === 'combat' ? 'b1' : null });
    if (contexte !== 'combat') {
      validerLeSoin(banc);
      expect(soinTenu(g())?.fourniture).toBeNull();
      expect(g().party[0].items).toHaveLength(2);
      reglerLeSoin(banc, 'fourniture', 'b1');
    }
    lancerLeSoin(banc);
    expect(soinTenu(g())?.roll).toBeNull();
    validerLeSoin(banc);
    const groupe = g().battle?.combatants ?? g().party;
    expect(groupe[0].items).toHaveLength(1);
    expect(groupe[1].plaieOuverte).toBeFalsy();
    expect(groupe[1]).toMatchObject({ soinRencontreUtilise: true, wounds: { current: 10 } });
    expect(soinTenu(g())).toBeNull();
  });

  it('le Bandage prévient l’infection sans lever la Chirurgie du seul pion verrouillé', () => {
    banc.recomposer(catalogueDuJeu5e());
    const doc = cb({ id: 'doc', items: [bandages()] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, plaieOuverte: true,
      conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'surgery' }] });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    expect(soinTenu(g())).toMatchObject({ mode: 'bandage', fourniture: 'b1' });
    validerLeSoin(banc);
    const [soigneur, patient] = g().battle!.combatants;
    expect(soigneur.items).toHaveLength(0);
    expect(patient.plaieOuverte).toBeFalsy();
    expect(patient.conditions).toContainEqual(expect.objectContaining({ id: 'hemorragique', value: 1, unlockBy: 'surgery' }));
    expect(patient.wounds.current).toBe(10);
  });

  it('une Hémorragie retirable donne accès uniquement à sa propre pose', () => {
    banc.recomposer(catalogueDuJeu5e());
    const doc = cb({ id: 'doc', items: [bandages()] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, plaieOuverte: true, conditions: [{ id: 'hemorragique', value: 1 }] });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    expect(soinTenu(g())?.mode).toBe('hemorragique');
    reglerLeSoin(banc, 'acte', 'bandage');
    expect(g().refus).toBeTruthy();
    expect(soinTenu(g())?.mode).toBe('hemorragique');
  });

  it('le soigneur passe de la Guérison au pansement sans Test et revient à son Test', () => {
    banc.recomposer(catalogueDuJeu5e());
    const doc = cb({ id: 'doc', items: [bandages()], skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, plaieOuverte: true });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    expect(soinTenu(g())).toMatchObject({ mode: 'blessures', test: 'guerison' });
    reglerLeSoin(banc, 'acte', 'bandage');
    expect(soinTenu(g())).toMatchObject({ mode: 'bandage', test: 'dexterite', fourniture: 'b1' });
    reglerLeSoin(banc, 'acte', 'blessures');
    expect(soinTenu(g())).toMatchObject({ mode: 'blessures', test: 'guerison' });
  });
});
