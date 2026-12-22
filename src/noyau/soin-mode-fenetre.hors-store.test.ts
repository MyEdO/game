/**
 * L'ACTE DU SOIN EN DONNÉES (#3059, J5) : `fenetreDuSoin(s).mode` porte chaque acte avec sa raison de refus, et le
 * réglage `soins.mode` refuse un acte exactement là où la fenêtre le dit refusé, de la même raison
 * (`refusDuModeDuSoin`). Contrat sans écart à l'arbre de départ (le refus du réglage et le filtre du sélecteur
 * jugeaient déjà par `raisonDeModeDeSoinEnCombat` puis `refusDuTestDeSoin`) ; la fenêtre ne portait pas l'acte.
 * LDB 09 l.255-261 ; LDB 74 l.41 ; LDB 62 l.250 ; LDB 18 l.222.
 */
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
import { itemFromTrappingById } from '../engine/items';
import { garanti } from '../lib/garanti';
import type { Combatant } from '../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { RaisonDuRefus } from '../engine/journal';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

const bandages = () => ({ ...garanti(itemFromTrappingById('bandages', idsDeTest), 'bandages', 'Bandages'), uid: 'b1' });
function cb(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Doc', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4, engagedWith: [], items: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

function enCombat(soigneur: Combatant, patient: Combatant): void {
  // Un adversaire éloigné garde le combat ouvert après la validation du soin.
  const combatants = [soigneur, patient, cb({ id: 'gob', kind: 'ennemi', pos: { x: 9, y: 9 } })];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: [soigneur, patient],
    battle: {
      combatants, order, baseOrder: order, turn: 0, round: 1,
      action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null,
    } as never,
    pendingHeal: null,
  });
}

/** Pour chaque acte : la raison de la fenêtre, puis celle que le réglage `soins.mode` prononce (`refus`), l'état du soin
 *  restauré entre deux actes. */
function confronter(): { mode: HealMode; fenetre: RaisonDuRefus | null; reglage: RaisonDuRefus | null }[] {
  const ph0 = garanti(g().pendingHeal, 'soin', 'soin ouvert');
  return actesDeSoinOfferts(g().catalogue).map((mode) => {
    banc.setState({ pendingHeal: ph0, refus: null });
    const fenetre = garanti(fenetreDuSoin(g())?.mode.options.find((o) => o.valeur === mode), mode, 'acte de la fenêtre').refus ?? null;
    g().jetRegler('soins', 'mode', mode);
    const reglage = g().refus?.raison ?? null;
    if (reglage === null) expect(g().pendingHeal!.mode, `${mode} : le réglage accepté pose l’acte`).toBe(mode);
    else expect(g().pendingHeal!.mode, `${mode} : le réglage refusé laisse l’acte`).toBe(ph0.mode);
    return { mode, fenetre, reglage };
  });
}

describe('fenêtre du soin — l’acte, refusé comme le réglage `soins.mode` le refuse', () => {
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
    expect(g().pendingHeal, 'chemin : la Dextérité sous Bandages ouvre l’Hémorragie').toMatchObject({ test: 'dexterite', mode: 'hemorragique' });
    const lignes = confronter();
    for (const l of lignes) expect(l.reglage, `${l.mode} : même verdict, même raison`).toEqual(l.fenetre);
    expect(lignes.filter((l) => l.fenetre === null).map((l) => l.mode)).toEqual(['hemorragique']);
  });

  it('après le dé, tout acte est refusé à la fenêtre', () => {
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } });
    enCombat(doc, al);
    g().ouvrirLaGuerison('al');
    g().jetLancer('soins');
    expect(fenetreDuSoin(g())!.mode.options.every((o) => o.refus), 'aucun acte ne se règle une fois le dé tombé').toBe(true);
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
    expect(g().pendingHeal).toMatchObject({ mode: 'infection', test, difficulty: 'complexe' });
    banc.setState({ pendingHeal: { ...g().pendingHeal!, roll: 23, ...issue(1, true) } });
    g().jetValider('soins');
    expect(g().party[1]).toMatchObject({ infectionsDePlaie: 1, soinRencontreUtilise: true, wounds: { current: 10 } });
  });

  it('en combat sous Aux Armes, la Maladresse laisse l’infection et au moins un PB', () => {
    banc.recomposer(composer(livreDe(catalogueDuJeu5e()), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }));
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, wounds: blessuresDeBase(12, 2), soinRencontreUtilise: true, infectionsDePlaie: 1 });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    expect(g().pendingHeal).toMatchObject({ mode: 'infection', difficulty: 'complexe' });
    banc.setState({ pendingHeal: { ...g().pendingHeal!, roll: 99, ...issue(-5, false) } });
    g().jetValider('soins');
    expect(draineEtapes(g).filter((e) => e.kind === 'maladresseDeSoin')).toHaveLength(1);
    expect(g().battle?.combatants[1]).toMatchObject({ infectionsDePlaie: 1, soinRencontreUtilise: true, wounds: { current: 1 } });
  });

  it('en 4e, le geste absent des options est aussi refusé directement', () => {
    const doc = cb({ id: 'doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, infectionsDePlaie: 1 });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    const options = fenetreDuSoin(g())!.mode.options.map((o) => o.valeur);
    expect(options).not.toContain('infection');
    expect(options).not.toContain('bandage');
    g().jetRegler('soins', 'mode', 'infection');
    expect(g().refus).toBeTruthy();
    expect(g().pendingHeal!.mode).toBe('blessures');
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
    expect(g().pendingHeal).toMatchObject({ mode: 'bandage', bandagesDe: null });
    g().jetValider('soins');
    expect(g().pendingHeal?.bandagesDe).toBeNull();
    expect(g().party[0].items).toHaveLength(2);
    g().jetRegler('soins', 'bandages', doc.id);
    g().jetLancer('soins');
    expect(g().pendingHeal?.roll).toBeNull();
    g().jetValider('soins');
    const groupe = g().battle?.combatants ?? g().party;
    expect(groupe[0].items).toHaveLength(1);
    expect(groupe[1].plaieOuverte).toBeFalsy();
    expect(groupe[1]).toMatchObject({ soinRencontreUtilise: true, wounds: { current: 10 } });
    expect(g().pendingHeal).toBeNull();
  });

  it('le Bandage prévient l’infection sans lever la Chirurgie du seul pion verrouillé', () => {
    banc.recomposer(catalogueDuJeu5e());
    const doc = cb({ id: 'doc', items: [bandages()] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, plaieOuverte: true,
      conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'surgery' }] });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    expect(g().pendingHeal).toMatchObject({ mode: 'bandage', bandagesDe: null });
    g().jetRegler('soins', 'bandages', doc.id);
    g().jetValider('soins');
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
    expect(g().pendingHeal?.mode).toBe('hemorragique');
    g().jetRegler('soins', 'mode', 'bandage');
    expect(g().refus).toBeTruthy();
    expect(g().pendingHeal?.mode).toBe('hemorragique');
  });

  it('le soigneur passe de la Guérison au pansement sans Test et revient à son Test', () => {
    banc.recomposer(catalogueDuJeu5e());
    const doc = cb({ id: 'doc', items: [bandages()], skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });
    const al = cb({ id: 'al', pos: { x: 2, y: 1 }, plaieOuverte: true });
    enCombat(doc, al);
    g().ouvrirLaGuerison(al.id);
    expect(g().pendingHeal).toMatchObject({ mode: 'blessures', test: 'guerison' });
    g().jetRegler('soins', 'mode', 'bandage');
    expect(g().pendingHeal).toMatchObject({ mode: 'bandage', test: 'dexterite', bandagesDe: null });
    g().jetRegler('soins', 'mode', 'blessures');
    expect(g().pendingHeal).toMatchObject({ mode: 'blessures', test: 'guerison' });
  });
});
