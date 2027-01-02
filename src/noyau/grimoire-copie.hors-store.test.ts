/**
 * Copier un Sort dans un grimoire, sa durée, ses deux Tests et la place du livre ; les livres dont la fiche dit le contenu, l'usage qui
 * corrompt et le Vent qu'il faut pour les lire. Les Sorts, le Domaine et les livres sont des fixtures. VDM 76 l.21, l.30-31, l.54, l.66
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ecrireLeGrimoire, jetsDeLIdentite, refusDeLireAuGrimoire } from '../engine/grimoire';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { DOMAINE_A, SORT_A, SORT_A_BIS, SORT_B, catalogueDesVents } from '../engine/ventsDeTest.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { jeterAuRound, testEtendu } from './testEtendu.testkit';
import { intentAllowedFor } from './netOwnership';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const HEURE = 60;
const NI = SORT_A.cn!;
const RITUEL = { ...SORT_A, id: 'rituel-de-copie-de-test', label: 'Rituel', isRitual: true } as typeof SORT_A;
const PRIERE = { ...SORT_A, id: 'priere-de-copie-de-test', label: 'Prière', famille: 'beni', domain: undefined } as typeof SORT_A;
const [LIVRE, AUTRE] = ['livre-de-test', 'autre-livre'];
const fiche = (id: string, autre: object) => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], enc: 0, availability: null, price: null, source: SOURCE, capabilities: { isGrimoire: true }, ...autre,
});
const CORROMPU = fiche('livre-corrompu-de-test', {
  contenuDuGrimoire: { fonds: { domains: [{ id: DOMAINE_A.id }] }, count: 2 },
  effects: [{ trigger: 'onObjetUtilise', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'spirituelle' }] } } }],
});
const DU_VENT = fiche('livre-du-vent-de-test', { capabilities: { isGrimoire: true, lisibleSousLeVent: { id: DOMAINE_A.id } } });

let banc: Banc;
const g = () => banc.getState();
function composer(fond: Catalogue): void {
  const base = livreDe(catalogueDesVents(fond, {}, RITUEL, PRIERE));
  banc.recomposer(catalogueDeTest({ ...base, 'trappings.json': [...base['trappings.json']!, CORROMPU, DU_VENT] as never }));
}
beforeEach(() => {
  banc = ouvrirLeBanc({ desFixes: false });
  composer(g().catalogue);
});

/** `n` ids de Sorts écrits, sans fiche. */
const pages = (n: number) => Array.from({ length: n }, (_, i) => `page-${i}`);
const grimoire = (uid: string, sortsEcrits?: string[]) => objetDeTest('grimoire', { uid, ...(sortsEcrits ? { sortsEcrits } : {}) });
interface Profil { sorcier?: boolean; lettre?: boolean; spells?: string[]; items?: ItemInstance[] }
/** Un héros de Savoir (Magie) 90, `LIVRE` vierge au sac ; rend son offre de copie. */
function copiste({ sorcier = true, lettre = true, spells = [SORT_A.id, PRIERE.id], items = [grimoire(LIVRE)] }: Profil = {}) {
  banc.setState({ party: [combattantDeTest({
    id: 'w', label: 'W', camp: 'groupe', characteristics: { intelligence: 50 }, spells, items,
    talents: [...(sorcier ? [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id, times: 1 }] : []), ...(lettre ? [{ talentId: 'lire-ecrire', times: 1 }] : [])],
    skills: [{ id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 40 }],
  })] });
  return offre();
}
const offre = (uid = LIVRE) => gestesDeLObjet(g(), 'w', uid)!.ecrire;
const ecrits = (uid = LIVRE) => g().party[0].items!.find((i) => i.uid === uid)!.sortsEcrits ?? [];
/** Joue `geste` et un jet par dé ; rend les minutes passées. */
function minutes(jouer: () => void, ...des: number[]): number {
  const avant = g().gameTime;
  jouer();
  for (const de of des) { jeterAuRound(banc, de); g().jetValider('cascade'); }
  return g().gameTime - avant;
}
const copier = (sort = SORT_A.id, enHate?: boolean) => () => banc.actions.ecrireLeSort(LIVRE, sort, enHate);

describe('un sorcier qui sait lire et écrire (VDM 76 l.30)', () => {
  it('copie sans Test, en une heure et une par NI, ce que dit le journal', () => {
    expect(copiste()).toMatchObject({ refus: null, choix: [{ refus: null, geste: { args: [LIVRE, SORT_A.id] } }, { refus: null, geste: { args: [LIVRE, SORT_A.id, true] } }] });
    expect(minutes(copier())).toBe(HEURE * (1 + NI));
    expect(ecrits()).toEqual([SORT_A.id]);
    expect(JSON.stringify(g().journal)).toContain('"quoi":"copie"');
    expect(offre(), 'rien d’autre à copier').toBeNull();
  });
  it('en hâte, gagne une heure par DR', () => {
    copiste();
    expect(minutes(copier(SORT_A.id, true), 80)).toBe(HEURE * NI);
    expect(ecrits()).toEqual([SORT_A.id]);
  });
  it('en hâte sans DR, n’en gagne aucune', () => {
    copiste();
    expect(minutes(copier(SORT_A.id, true), 90)).toBe(HEURE * (1 + NI));
    expect(ecrits()).toEqual([SORT_A.id]);
  });
  it('en hâte, prend au moins une heure', () => {
    copiste();
    expect(minutes(copier(SORT_A.id, true), 12)).toBe(HEURE);
  });
  it('en hâte et raté, perd la durée entière et n’écrit rien', () => {
    copiste();
    expect(minutes(copier(SORT_A.id, true), 97)).toBe(HEURE * (1 + NI));
    expect([ecrits(), testEtendu(g())]).toEqual([[], null]);
  });
  it('le siège de son porteur seul le décide', () => {
    copiste();
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, ownership: { w: 1 }, slots: [0, 1, 2, 0], seatNames: { 0: 'Hôte', 1: 'Une', 2: 'Deux' } } }));
    expect([1, 2].map((siege) => intentAllowedFor(g(), siege, 'ecrireLeSort', [LIVRE, SORT_A.id]))).toEqual([true, false]);
  });
});

describe('un profane qui sait lire et écrire (VDM 76 l.31)', () => {
  it('copie d’un autre livre au Test étendu de 5 DR par NI, le temps passant une fois', () => {
    expect(copiste({ sorcier: false, spells: [], items: [grimoire(LIVRE), grimoire(AUTRE, [SORT_B.id])] })!.choix.map((c) => c.geste.args)).toEqual([[LIVRE, SORT_B.id]]);
    expect(minutes(copier(SORT_B.id), 2)).toBe(0);
    expect(testEtendu(g())).toMatchObject({ drCible: 5 * NI, target: 80, round: 2 });
    expect(minutes(() => {}, 2)).toBe(HEURE * (1 + NI));
    expect([ecrits(), ecrits(AUTRE)]).toEqual([[SORT_B.id], [SORT_B.id]]);
  });
  it('qui renonce n’écrit rien', () => {
    copiste({ sorcier: false });
    expect(minutes(copier(), 2)).toBe(0);
    expect(minutes(() => g().jetAnnuler('cascade'))).toBe(0);
    expect([ecrits(), testEtendu(g())]).toEqual([[], null]);
  });
});

describe('la place et les refus (VDM 76 l.21)', () => {
  it.each<[string, Profil, object | null]>([
    ['sans Lire/Écrire', { lettre: false }, { motif: 'talentManquant', talent: { id: 'lire-ecrire' } }],
    ['cinq Sorts écrits', { items: [grimoire(LIVRE, pages(5))] }, null],
    ['six Sorts écrits', { items: [grimoire(LIVRE, pages(6))] }, { motif: 'grimoirePlein' }],
    ['un Rituel écrit', { items: [grimoire(LIVRE, [RITUEL.id])] }, { motif: 'grimoirePlein' }],
  ])('%s', (_cas, profil, motif) => {
    const avant = (copiste(profil), ecrits());
    if (motif) expect(offre()!.refus).toMatchObject(motif); else expect(offre()!.refus).toBeNull();
    expect(minutes(copier()) > 0).toBe(motif === null);
    expect(ecrits()).toEqual(motif ? avant : [...avant, SORT_A.id]);
  });
  it('un Rituel n’entre que dans un livre vierge', () => {
    copiste({ spells: [RITUEL.id], items: [grimoire(LIVRE, [SORT_B.id])] });
    expect(offre()!.choix[0].refus).toMatchObject({ motif: 'grimoireEntame' });
    expect([minutes(copier(RITUEL.id)), ecrits()]).toEqual([0, [SORT_B.id]]);
    copiste({ spells: [RITUEL.id] });
    minutes(copier(RITUEL.id));
    expect(ecrits()).toEqual([RITUEL.id]);
  });
  it('au cœur 5e, rien ne se copie', () => {
    banc = ouvrirLeBanc({ desFixes: false, catalogue: catalogueDuJeu5e() });
    composer(g().catalogue);
    expect(copiste()).toBeNull();
    expect([minutes(copier()), ecrits()]).toEqual([0, []]);
  });
});

describe('les livres connus', () => {
  it('les Écrits de Sedelmann : douze Sorts de la Vie ; les Livres de Chamon : quatre du Métal (VDM 76 l.21, l.54, l.66)', () => {
    const cat = catalogueDuProcessus();
    const domaines = (id: string) => {
      const ids = ecrireLeGrimoire(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, jetsDeLIdentite('x'), cat).sortsEcrits!;
      expect(new Set(ids).size).toBe(ids.length);
      return ids.map((s) => entreeDe('spells', s, cat)!).map((s) => s.domain?.id ?? s.ventsDeMagie?.join());
    };
    expect(domaines('les-ecrits-de-sedelmann')).toHaveLength(12);
    expect(domaines('les-ecrits-de-sedelmann').every((d) => d?.includes('vie'))).toBe(true);
    expect(domaines('les-livres-caches-de-chamon')).toHaveLength(4);
    expect(domaines('les-livres-caches-de-chamon').every((d) => d?.includes('metal'))).toBe(true);
  });

  const livreDeLaFiche = (id: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, g().catalogue)!, uid: LIVRE, sortsEcrits: [SORT_A.id, SORT_A_BIS.id] });
  /** Un sorcier de Langue 85 lance `SORT_A` au d100 `de`, `livre` au sac ; rend les Expositions subies. */
  function lancer(livre: ItemInstance, de: number, spells: string[] = []): number {
    const c = combattantDeTest({
      id: 'w', label: 'W', camp: 'groupe', pos: { x: 2, y: 4 }, wounds: blessuresDeBase(40), characteristics: { intelligence: 50, 'force-mentale': 40 }, spells, items: [livre],
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], talents: [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id, times: 1 }],
    });
    const combatants: Combatant[] = [c, combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(60) })];
    const order = combatants.map((x) => x.id);
    banc.setState({
      pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], mode: 'battle', scene: { ...emptyScene('bibliotheque'), metresPerTile: 2 }, party: [c],
      battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
    });
    g().incanterLeSort('w', SORT_A.id);
    cliquerSurLeCombattant(g, 'cible', { confirm: true });
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', de, idDeLIncantation(g()));
    const vues = new Set<string>();
    draineEtapes(g, 200, (e) => { if (/corruption|exposition/i.test(e.kind)) vues.add(e.id); return undefined; });
    return vues.size;
  }
  it.each([['réussi', 12], ['raté', 97]])('un Sort %s lu au livre expose une fois son lanceur (VDM 76 l.54)', (_cas, de) => {
    expect(lancer(livreDeLaFiche(CORROMPU.id), de)).toBe(1);
  });
  it('lancé de mémoire, ou lu dans un autre livre, il ne l’expose pas', () => {
    expect([lancer(livreDeLaFiche(CORROMPU.id), 12, [SORT_A.id]), lancer(grimoire(LIVRE, [SORT_A.id]), 12)]).toEqual([0, 0]);
  });

  it('le livre d’un Vent ne se lit, ni ne se copie, que là où ce Vent domine (VDM 76 l.66)', () => {
    const lieu = (...vents: string[]) => banc.setState({ enSceneDepuis: 0, scene: { ...emptyScene('bibliotheque'), magie: { dominantWinds: vents } } as never });
    const sort = () => entreeDe('spells', SORT_A.id, g().catalogue)!;
    const copies = () => offre(AUTRE)?.choix.map((c) => c.cible.id) ?? [];
    const incanter = () => { g().incanterLeSort('w', SORT_A.id); return g().refus?.raison?.motif; };
    copiste({ spells: [], items: [livreDeLaFiche(DU_VENT.id), grimoire(AUTRE)] });
    lieu();
    expect([incanter(), copies()]).toEqual(['grimoireIllisible', []]);
    lieu(DOMAINE_A.id);
    expect(copies()).toContain(SORT_A.id);
    expect(refusDeLireAuGrimoire(g().party[0], sort(), false, () => ({ dominantWinds: [DOMAINE_A.id] }), g().catalogue)).toBeNull();
    banc.setState({ refus: null } as never);
    expect(incanter()).not.toBe('grimoireIllisible');
  });
});
