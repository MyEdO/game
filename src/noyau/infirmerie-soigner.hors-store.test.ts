/**
 * « SOIGNER » À L'INFIRMERIE : l'acte choisi (`fenetreChoisir`) y ouvre l'étape de son soin (`etapeDuSoin.ts`), qui rend la
 * fenêtre une fois jouée ou annulée. Contrat de coop (qui choisit, ferme, soigne, valide) et d'argent (le tarif d'un PNJ se
 * débite au soin joué). LDB 75 ; LDB 12 l.170-174.
 */
import { etapeDuSoinDe, forcerLeSoin, lancerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { modalOwnerOf } from './modalArbiter';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { fenetreADessiner } from '../hote/gestes';
import { toBrass, toMoney } from '../engine/money';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { MedicNpc } from './acteDeSoin';
import { ouvrirLeMedecin } from './medicFlow';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 55, force: 35, endurance: 43, initiative: 30, agilite: 40, dexterite: 30, intelligence: 40, 'force-mentale': 35, sociabilite: 30 };
const mk = (id: string, over: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, label: id, camp: 'groupe', characteristics: { ...CHARS }, conditions: [], skills: [], talents: [], weapons: [], advantage: elanFixe(0),
  pos: { x: 0, y: 0 }, wounds: blessuresDeBase(14), fortune: 2, resilience: 1, movement: 4,
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over,
} as Combatant) as Combatant;
const GUERISON = [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] as Combatant['skills'];
const blesse = (id: string) => mk(id, { wounds: blessuresDeBase(14, 4), conditions: [{ id: 'hemorragique', value: 2 }] });
const BARBIER: MedicNpc = { id: 'medecin-de-scene', label: nomDe({ id: 'medecin-de-scene', label: 'Barbier' }), skill: { id: 'guerison', value: 45 }, intBonus: 3, acts: [{ act: 'blessures', montant: { gold: 0, silver: 2, brass: 0 } }, { act: 'hemorragique', montant: { gold: 0, silver: 3, brass: 0 } }] };

/** Le groupe `party` hors combat, en coop : chaque héros au siège que `sieges` lui donne. */
function poser(party: Combatant[], sieges: Record<string, number>): void {
  banc.setState({
    mode: 'exploration', battle: null, party, medic: null, journal: [],
    net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: sieges, slots: [0, 1, 2, 0], seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' } },
  } as never);
}
const parSiege = (verbe: string, args: unknown[]) => [0, 1, 2].map((siege) => intentAllowedFor(g(), siege, verbe, args));
/** Les gestes OFFERTS de la fenêtre courante, par leur clé (`fenetreADessiner`). */
const offerts = () => (fenetreADessiner(g())?.gestes ?? []).filter((x) => x.ouvert).map((x) => x.cle);
const argent = () => toBrass(partyMoneyTotal(g));

/** Le barbier payant, ouvert sur le blessé `p` d'un siège, dix pistoles en bourse. */
function chezLeBarbierPayant(): number {
  poser([blesse('p')], { p: 1 });
  verserEnBourse(g, banc.setState, 'p', { gold: 0, silver: 10, brass: 0 });
  ouvrirLeMedecin(g, banc.setState, 'p', BARBIER);
  return argent();
}

describe('« Soigner » à l’infirmerie, en coop', () => {
  it('soigneur héros : tous les sièges choisissent le patient et ferment ; l’acte suit le patient', () => {
    poser([mk('doc', { skills: GUERISON }), blesse('p'), blesse('q')], { doc: 0, p: 1, q: 2 });
    g().ouvrirLeMedecin('p');
    expect(soinTenu(g())).toMatchObject({ healerId: 'doc', targetId: 'p', roll: null });
    expect(parSiege('fenetreChoisir', ['infirmerie', 'patient', 'q'])).toEqual([true, true, true]);
    expect(parSiege('fenetreFermer', ['infirmerie'])).toEqual([true, true, true]);
    expect(appliquerLIntentionDUnSiege(g, 2, 'fenetreChoisir', ['infirmerie', 'patient', 'q'])).toBe('appliquee');
    expect(soinTenu(g())?.targetId).toBe('q');
    expect(appliquerLIntentionDUnSiege(g, 2, 'fenetreFermer', ['infirmerie'])).toBe('appliquee');
    expect(g().medic).toBeNull();
    expect(soinTenu(g())).toBeNull();
  });

  it('soin validé : l’acte suivant s’offre sans rechoisir le patient', () => {
    poser([mk('doc', { skills: GUERISON }), blesse('p')], { doc: 0, p: 1 });
    g().ouvrirLeMedecin('p');
    expect(soinTenu(g())?.mode).toBe('blessures');
    lancerLeSoin(banc);
    validerLeSoin(banc);
    expect(soinTenu(g())).toMatchObject({ targetId: 'p', mode: 'hemorragique', etape: undefined });
    expect(offerts()).toEqual(expect.arrayContaining(['fenetreValider@infirmerie', 'fenetreChoisir@infirmerie#acte']));
  });

  it('soigneur PNJ : son étape est au patient, dont le seul siège la joue, sans ressource à dépenser', () => {
    poser([mk('doc'), blesse('p'), blesse('q')], { doc: 0, p: 1, q: 2 });
    ouvrirLeMedecin(g, banc.setState, 'p', { ...BARBIER, acts: [{ act: 'blessures' }, { act: 'hemorragique' }] });
    expect(appliquerLIntentionDUnSiege(g, 1, 'fenetreValider', ['infirmerie'])).toBe('appliquee');
    const { id } = etapeDuSoinDe(banc);
    expect(modalOwnerOf(g())).toBe('p');
    expect(appliquerLIntentionDUnSiege(g, 1, 'jetLancer', ['cascade', id])).toBe('appliquee');
    expect(soinTenu(g())?.roll).not.toBeNull();
    expect(parSiege('jetValider', ['cascade'])).toEqual([false, true, false]);
    expect(parSiege('jetRelancer', ['cascade', id])).toEqual([false, false, false]);
  });

  it('Résilience avant le jet d’une rééducation : la passe réussit, l’opération s’arme, le point est dépensé', () => {
    const luxee = mk('p', { wounds: blessuresDeBase(40), traumas: [{ uid: 't1', label: 'Épaule luxée (bras perdu)', location: 'brasD', drCible: 60, ops: [{ op: 'maxWeaponHands', hands: 1 }], recoveryPenalty: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }] }] } as Partial<Combatant>);
    poser([mk('doc', { skills: GUERISON }), luxee], { doc: 0, p: 1 });
    g().ouvrirLeMedecin('p');
    expect(soinTenu(g())?.mode).toBe('reeducation');
    forcerLeSoin(banc);
    expect(soinTenu(g())?.success).toBe(true);
    validerLeSoin(banc);
    expect(g().medic?.surgery).toMatchObject({ kind: 'reeducation', drCible: 60 });
    expect(g().party.find((h) => h.id === 'doc')!.resilience).toBe(0);
  });

  it('PNJ payant : ouvrir, choisir, lancer et annuler ne coûtent rien ; le soin joué débite une fois', () => {
    const avant = chezLeBarbierPayant();
    expect(appliquerLIntentionDUnSiege(g, 1, 'fenetreChoisir', ['infirmerie', 'acte', 'hemorragique'])).toBe('appliquee');
    for (let i = 0; i < 3; i++) {
      etapeDuSoinDe(banc);
      expect(appliquerLIntentionDUnSiege(g, 1, 'jetAnnuler', ['cascade'])).toBe('appliquee');
    }
    lancerLeSoin(banc);
    expect([soinTenu(g())?.mode, argent()]).toEqual(['hemorragique', avant]);
    validerLeSoin(banc);
    expect(argent()).toBe(avant - toBrass(toMoney({ silver: 3 })));
  });
});
