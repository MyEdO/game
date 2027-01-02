/**
 * La retouche d'un objet possédé : un Atout de Fabrication de plus, d'un Test étendu du Métier qui fait l'objet, aux outils,
 * sans atelier ni matériaux, à la Difficulté de sa Disponibilité. LSS 42 l.93-104 ; LDB 23 l.74, l.100 ; LDB 60 l.11
 *
 * Objets, Atouts et Activité DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { faitsDe } from '../engine/faits';
import { AVAILABILITIES, type Combatant, type ItemInstance } from '../engine/types';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import { totalDesBourses } from './bourseFlow';
import { draineEtapes } from './cascade.testkit';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { outiller, pratiquer, tirerSansEffet, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { NOUVEAU_CHANTIER } from './verdictsDInterlude/ouvrages';
import { tableTotale } from '../lib/tableTotale';

const A = 'A';
const RETOUCHER = 'retoucher-de-fixture';
const [BOTTE, GANT, RELIQUE] = ['botte-de-fixture', 'gant-de-fixture', 'relique-hors-commerce-de-fixture'];
const [SOLIDE, FINE, GAUCHE] = ['solide-de-fixture', 'fine-de-fixture', 'gauche-de-fixture'];
/** De la plus commune à la plus rare Disponibilité. */
const DIFFICULTES = ['accessible', 'intermediaire', 'complexe', 'tresDifficile'];
/** Le Groupe d'objets que fait un artisan. */
const ATELIER = 'atelier-de-fixture';
const source = sourceDuCoeur('4e');
const possession = (id: string, champs: object = {}) => ({ id, type: 'trappings', label: id, accord: 'féminin', categorie: 'trapping', subType: { id: ATELIER }, qualities: [], price: { gold: 0, silver: 1, brass: 0 }, availability: 'commune', source, ...champs });
const qualite = (id: string, polarite: 'atout' | 'defaut') => ({ id, type: 'qualities', label: id, desc: id, polarite, subType: 'objet', source });
const DE_LA_SUITE = catalogueAvec({
  'weaponGroups.json': [{ id: ATELIER, type: 'weaponGroups', label: 'Objets d’atelier', icon: 'objet/divers', kind: 'inventory', faconne: true, source }],
  'trappings.json': [possession(BOTTE), possession(GANT, { availability: 'rare' }), possession(RELIQUE, { price: 'ND', availability: null })],
  'qualities.json': [qualite(SOLIDE, 'atout'), qualite(FINE, 'atout'), qualite(GAUCHE, 'defaut')],
  'activities.json': [{
    id: RETOUCHER, type: 'activities', label: 'Retoucher', icon: 'objet/divers', contexts: ['interlude'], source, desc: 'Activité de fixture.',
    resolution: { kind: 'test', test: { skill: { id: 'metier' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
    ouvrage: { cote: 'retouche', dr: 5, difficulties: tableTotale(AVAILABILITIES, (_, i) => DIFFICULTES[i]) },
  }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
/** Le catalogue de la suite : ses seules Qualités, son Activité avant celles de la base. */
const CAT = catalogueDeTest({ ...livreDe(DE_LA_SUITE), 'activities.json': [...livreDe(DE_LA_SUITE)['activities.json']!].reverse() });

const objet = (id: string, champs: Partial<ItemInstance> = {}) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, ...champs });
/** `A`, tanneur appris et outillé. */
const tanneur = (items: ItemInstance[], outils = 'tanneur'): Combatant => outiller(combattantDeTest({
  id: A, label: 'Ana', camp: 'groupe', skills: [{ id: 'metier', spec: 'tanneur', characteristic: 'dexterite', advances: 30 }], items,
}), 'outils', outils);

function interlude(a: Combatant): Banc {
  const banc = ouvrirLeBanc({ catalogue: CAT, graine: 5966, desFixes: false, etat: { party: [a], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const ouvrages = (banc: Banc) => lui(banc).ouvrages ?? [];
const reste = (banc: Banc) => banc.getState().interlude!.perHero[A].left;
const atouts = (banc: Banc, uid: string) => lui(banc).items!.find((i) => i.uid === uid)?.qualities.map((q) => q.id);
const offertes = (banc: Banc, axe: 'objet' | 'ajouterLaQualite') => reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, A);
const refus = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'activite', RETOUCHER, A);
const composer = (banc: Banc, itemUid?: string) => {
  banc.actions.fenetreChoisir('interlude', 'activite', RETOUCHER, A);
  if (itemUid !== undefined) banc.actions.fenetreChoisir('interlude', 'objet', itemUid, A);
};
const engager = (banc: Banc, itemUid: string, id = SOLIDE) => pratiquer(banc.getState, A, RETOUCHER, { itemUid, qualites: [id] });
function seance(banc: Banc, sl: number): void {
  pratiquer(banc.getState, A, RETOUCHER);
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 12, success: verdictFixe(true), sl: drFixe(sl) }));
  banc.actions.jetValider('cascade');
  draineEtapes(banc.getState, 5);
}
/** La Difficulté du Test que demande la retouche de `it`. */
function difficulteDe(it: ItemInstance): string | undefined {
  const banc = interlude(tanneur([it]));
  engager(banc, it.uid);
  pratiquer(banc.getState, A, RETOUCHER);
  return activiteOuverte(banc.getState())?.difficulty;
}

describe('ce qui se retouche (LSS 42 l.93)', () => {
  it('tout objet qu’un artisan sait faire, à tout Atout de Fabrication qu’il n’a pas ; jamais un Défaut', () => {
    const [botte, gant] = [objet(BOTTE, { qualities: [{ id: SOLIDE }] }), objet(GANT)];
    const banc = interlude(tanneur([botte, gant, objet(RELIQUE)]));
    composer(banc);
    expect((offertes(banc, 'objet').valeurs ?? []).map((v) => v.valeur).filter((uid) => [botte.uid, gant.uid].includes(String(uid)) || lui(banc).items!.find((i) => i.uid === uid)?.trappingId === RELIQUE)).toEqual([botte.uid, gant.uid]);
    composer(banc, botte.uid);
    const qualites = offertes(banc, 'ajouterLaQualite');
    const motifs = Object.fromEntries((qualites.valeurs ?? []).map((v) => [v.valeur, v.refus?.motif ?? null]));
    expect([motifs[SOLIDE], motifs[FINE], GAUCHE in motifs]).toEqual(['qualiteDejaLa', null, false]);
    expect(qualites.libelle, 'une retouche ne nomme aucune rune').toBe('Viser une qualité');
  });

  it('sans objet, sans Atout, sans outils ou sans rien à retoucher, elle ne s’engage pas', () => {
    const botte = objet(BOTTE);
    const banc = interlude(tanneur([botte]));
    composer(banc);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)).toEqual({ motif: 'choixAFaire', choix: 'objet' });
    composer(banc, botte.uid);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)).toEqual({ motif: 'choixAFaire', choix: 'atout' });
    expect(refus(interlude(tanneur([botte], 'cuisinier')))).toEqual({ motif: 'sansOutils', qui: 'Ana', metier: { id: 'metier', spec: 'tanneur' } });
    expect(refus(interlude({ ...tanneur([botte]), skills: [] }))).toEqual({ motif: 'craftNoSkill', qui: 'Ana' });
  });
});

describe('la retouche (LSS 42 l.93-104)', () => {
  it('5 DR, engagée sans Activité ni matériaux, puis l’Atout se pose sur l’objet même', () => {
    const botte = objet(BOTTE);
    const banc = interlude(tanneur([botte]));
    const bourse = totalDesBourses([lui(banc)]);
    engager(banc, botte.uid);
    expect([ouvrages(banc), reste(banc), totalDesBourses([lui(banc)])]).toEqual([[{ uid: expect.any(String), activite: RETOUCHER, pose: { id: SOLIDE, objet: { type: 'trapping', id: BOTTE, uid: botte.uid } }, fait: 0, cible: 5 }], 3, bourse]);
    seance(banc, 2);
    expect([ouvrages(banc)[0].fait, atouts(banc, botte.uid), reste(banc)]).toEqual([2, [], 2]);
    const journal = capterLesEntrees(banc);
    seance(banc, 3);
    expect([ouvrages(banc), atouts(banc, botte.uid), reste(banc)]).toEqual([[], [SOLIDE], 1]);
    expect(faitsDe(journal).some((f) => f.genre === 'effet' && 'op' in f && f.op.op === 'poserDesQualites')).toBe(true);
  });

  it('la Difficulté suit la Disponibilité de l’objet, ses Atouts comptés (LDB 60 l.11)', () => {
    expect([objet(BOTTE), objet(BOTTE, { qualities: [{ id: FINE }] }), objet(GANT), objet(GANT, { qualities: [{ id: FINE }] })].map(difficulteDe)).toEqual(['accessible', 'intermediaire', 'complexe', 'tresDifficile']);
  });

  it('un Atout déjà en chantier sur l’objet ne s’y engage pas deux fois', () => {
    const botte = objet(BOTTE);
    const banc = interlude(tanneur([botte]));
    engager(banc, botte.uid);
    composer(banc);
    banc.actions.fenetreChoisir('interlude', 'chantier', NOUVEAU_CHANTIER, A);
    banc.actions.fenetreChoisir('interlude', 'objet', botte.uid, A);
    expect((offertes(banc, 'ajouterLaQualite').valeurs ?? []).find((v) => v.valeur === SOLIDE)?.refus?.motif).toBe('qualiteDejaLa');
  });

  it('loin de tout atelier, ses outils suffisent à la retoucher (LSS 42 l.93)', () => {
    const botte = objet(BOTTE), ici = lieuDeTest('ici');
    const banc = interlude(tanneur([botte]));
    banc.setState((s) => ({
      worldMap: { id: 'w', label: 'W', routes: [], regions: [], places: [{ id: ici, label: 'Ici', pos: { x: 0, y: 0 }, scene: { id: ici }, taille: 1, richesse: 1 }] } as never,
      ...avecLaPosition(s, { lieu: ici }),
    }));
    engager(banc, botte.uid);
    seance(banc, 2);
    expect([ouvrages(banc)[0]?.fait, reste(banc)]).toEqual([2, 2]);
  });

  it('les outils perdus en route, la séance se refuse sans dépenser d’Activité', () => {
    const botte = objet(BOTTE);
    const banc = interlude(tanneur([botte]));
    engager(banc, botte.uid);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: h.items!.filter((i) => i.uid === botte.uid) })) }));
    expect([refus(banc)?.motif, reste(banc)]).toEqual(['sansOutils', 3]);
  });
});
