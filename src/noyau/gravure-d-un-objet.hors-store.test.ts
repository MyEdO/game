/**
 * Une séance d'intermède qui pose une Qualité choisie sur un objet possédé (MyEdO/game#7464) : la rune apprise que l'objet
 * reçoit, à la cote de sa fiche, posée chez qui porte l'objet. DPG 33 l.7-19, l.29, l.49 ; LDB 23 l.100
 *
 * Runes, forme, objets et Activité DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { resolution, si } from '../engine/resolution.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { faitsDe } from '../engine/faits';
import type { Combatant, ItemInstance } from '../engine/types';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { outiller, pratiquer, tirerSansEffet, type Composee, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { jouerLOpDIntermede } from './opsDIntermede';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { NOUVEAU_CHANTIER } from './verdictsDInterlude/ouvrages';

const [A, B] = ['A', 'B'];
const GRAVER = 'graver-de-fixture';
const [LAME, PLASTRON, CAILLOU] = ['lame-de-fixture', 'plastron-de-fixture', 'caillou-de-fixture'];
const [SIMPLE, REINE, DE_PLATES, INCONNUE] = ['rune-simple-de-fixture', 'rune-reine-de-fixture', 'rune-de-plates-de-fixture', 'rune-inconnue-de-fixture'];
const GRAVURE = 'forgeage-de-runes';
const source = sourceDuCoeur('4e');
const possession = (id: string) => ({ id, type: 'trappings', label: id, accord: 'féminin', categorie: 'trapping', subType: null, qualities: [], price: { gold: 0, silver: 1, brass: 0 }, availability: 'commune', source });
const forme = (id: string, objet: string) => ({ id, type: 'artefacts', label: id, accord: 'feminin', source, runique: { supports: { objets: [objet] } } });
const rune = (id: string, artefact: string, champs: object, repetable = false) => ({
  id, type: 'qualities', label: id, desc: id, polarite: 'atout', subType: 'arme', source, capabilities: { objetMagique: true, ...(repetable ? { repetable: true } : {}) }, artefacts: [artefact], rune: champs,
});
/** Une rune sans défaut, qu'un défaut caché avancerait. */
const SANS_DEFAUT = si({ kind: 'ouvrageSansDefaut' }, {
  kind: 'choix', invite: 'Garder la rune sans défaut ?', options: [
    { id: 'oui', label: 'Oui' },
    { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'avancerLOuvrage', dr: 5, defaut: true }] } } },
  ],
});
const DE_LA_SUITE = catalogueAvec({
  'trappings.json': [LAME, PLASTRON, CAILLOU].map(possession),
  'artefacts.json': [forme('forme-de-lame', LAME), forme('forme-de-plates', PLASTRON)],
  'qualities.json': [rune(SIMPLE, 'forme-de-lame', { dr: 10 }, true), rune(REINE, 'forme-de-lame', { dr: 20, majeure: true }), rune(DE_PLATES, 'forme-de-plates', { dr: 12 }), rune(INCONNUE, 'forme-de-lame', { dr: 8 })],
  'activities.json': [{
    id: GRAVER, type: 'activities', label: 'Graver', icon: 'objet/divers', contexts: ['interlude'], source, desc: 'Activité de fixture.',
    ouvrage: { cote: 'rune', difficulties: { ordinaire: 'intermediaire', majeure: 'difficile' }, outilsDe: { id: 'metier', spec: 'forgeron' } },
    resolution: resolution({ skill: { id: GRAVURE }, difficulty: 'intermediaire' }, [SANS_DEFAUT], [SANS_DEFAUT]),
  }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
/** Le catalogue de la suite, son Activité avant celles de la base. */
const CAT = catalogueDeTest({ ...livreDe(DE_LA_SUITE), 'activities.json': [...livreDe(DE_LA_SUITE)['activities.json']!].reverse() });

const objet = (id: string, champs: Partial<ItemInstance> = {}) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, ...champs });
const apprise = (talentId: string, spec: string) => ({ id: talentId, spec, times: 1 });
/** `A`, à la Compétence de gravure et aux trois runes apprises, outillé en forgeron. */
const graveur = (items: ItemInstance[]): Combatant => outiller(combattantDeTest({
  id: A, label: 'Ana', camp: 'groupe', skills: [{ id: GRAVURE, characteristic: 'dexterite', advances: 30 }], items,
  talents: [apprise('magie-des-runes', SIMPLE), apprise('magie-des-runes-maitresses', REINE), apprise('magie-des-runes', DE_PLATES)],
}), 'outils', 'forgeron');

function interlude(a: Combatant): Banc {
  const banc = ouvrirLeBanc({ catalogue: CAT, graine: 7464, desFixes: false, etat: { party: [a, combattantDeTest({ id: B, label: 'Bo', camp: 'groupe' })], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc, id = A) => banc.getState().party.find((h) => h.id === id)!;
const ouvrages = (banc: Banc) => lui(banc).ouvrages ?? [];
const reste = (banc: Banc) => banc.getState().interlude!.perHero[A].left;
const runes = (banc: Banc, uid: string, id = A) => lui(banc, id).items!.find((i) => i.uid === uid)?.qualities.map((q) => q.id);
const offertes = (banc: Banc, axe: 'objet' | 'ajouterLaQualite' | 'ouvrage') => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, A).valeurs ?? []).map((v) => v.valeur);
/** Les runes que la composition montre, chacune avec le motif qui la ferme (`null` : ouverte). */
const runesOffertes = (banc: Banc) => Object.fromEntries((reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ajouterLaQualite', A).valeurs ?? []).map((v) => [v.valeur, v.refus?.motif ?? null]));
const refus = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'activite', GRAVER, A);
const composer = (banc: Banc, itemUid?: string) => {
  banc.actions.fenetreChoisir('interlude', 'activite', GRAVER, A);
  if (itemUid !== undefined) banc.actions.fenetreChoisir('interlude', 'objet', itemUid, A);
};
const engager = (banc: Banc, itemUid: string, qualite = SIMPLE, c: Composee = {}) => pratiquer(banc.getState, A, GRAVER, { itemUid, qualites: [qualite], ...c });
/** Une séance de la gravure en cours au DR `sl`, le défaut décliné (`oui`) ou pris (`non`) ; rend combien de fois il s'est proposé. */
function seance(banc: Banc, sl: number, cle: 'oui' | 'non' = 'oui'): number {
  pratiquer(banc.getState, A, GRAVER);
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 12, success: verdictFixe(true), sl: drFixe(sl) }));
  banc.actions.jetValider('cascade');
  return draineEtapes(banc.getState, 5, undefined, (e) => (e.kind === 'choixDeFlux' ? cle : undefined)).filter((e) => e.kind === 'choixDeFlux').length;
}
/** `A` porte une lame, l'une engagée à la rune `qualite`. */
function engagee(qualite = SIMPLE) {
  const lame = objet(LAME);
  const banc = interlude(graveur([lame]));
  engager(banc, lame.uid, qualite);
  return { banc, uid: lame.uid };
}

describe('ce qui se grave (DPG 33 l.7, l.29)', () => {
  it('l’objet qu’une rune apprise peut marquer, puis les runes apprises, celles d’une autre forme fermées par leur raison ; un autre objet oublie la rune choisie', () => {
    const [lame, plastron] = [objet(LAME), objet(PLASTRON)];
    const banc = interlude(graveur([lame, plastron, objet(CAILLOU)]));
    composer(banc);
    expect([offertes(banc, 'objet'), offertes(banc, 'ajouterLaQualite'), offertes(banc, 'ouvrage')]).toEqual([[lame.uid, plastron.uid], [], []]);
    composer(banc, lame.uid);
    expect(runesOffertes(banc)).toEqual({ [SIMPLE]: null, [REINE]: null, [DE_PLATES]: 'runeHorsForme' });
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', SIMPLE, A);
    expect(offertes(banc, 'ajouterLaQualite'), 'une rune par gravure').toEqual([]);
    banc.actions.fenetreChoisir('interlude', 'objet', plastron.uid, A);
    expect([banc.getState().interlude!.perHero[A].composition!.atouts, runesOffertes(banc)]).toEqual([[], { [SIMPLE]: 'runeHorsForme', [REINE]: 'runeHorsForme', [DE_PLATES]: null }]);
  });

  it('sans objet, sans rune ou sans rien à graver, la gravure ne s’engage pas', () => {
    const lame = objet(LAME);
    const banc = interlude(graveur([lame]));
    composer(banc);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)).toEqual({ motif: 'choixAFaire', choix: 'objet' });
    composer(banc, lame.uid);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)).toEqual({ motif: 'choixAFaire', choix: 'rune' });
    expect([refus(interlude(graveur([objet(CAILLOU)]))), refus(interlude(graveur([objet(LAME, { destroyed: true })])))]).toEqual([{ motif: 'aucunObjetAGraver', qui: 'Ana' }, { motif: 'aucunObjetAGraver', qui: 'Ana' }]);
  });

  it('les outils demandés sont ceux du Métier que nomme l’Activité, la Compétence celle de son Test', () => {
    const outille = (spec: string) => refus(interlude(outiller({ ...graveur([objet(LAME)]), items: [objet(LAME)] }, 'outils', spec)));
    expect([outille('forgeron'), outille('cuisinier')]).toEqual([null, { motif: 'sansOutils', qui: 'Ana', metier: { id: 'metier', spec: 'forgeron' } }]);
    expect(refus(interlude({ ...graveur([objet(LAME)]), skills: [] }))).toMatchObject({ motif: 'nonTentable', quoi: { skill: { id: GRAVURE } } });
  });
});

describe('la gravure (DPG 33 l.7-9, l.19)', () => {
  it.each([[SIMPLE, 10, 'intermediaire'], [REINE, 20, 'difficile']] as const)('« %s » : %i DR de sa fiche, Difficulté %s, engagée sans Activité', (qualite, cible, difficulte) => {
    const { banc, uid } = engagee(qualite);
    expect([ouvrages(banc), reste(banc)]).toEqual([[{ uid: expect.any(String), activite: GRAVER, rune: { id: qualite, objet: { type: 'trapping', id: LAME, uid } }, fait: 0, cible }], 3]);
    pratiquer(banc.getState, A, GRAVER);
    expect(activiteOuverte(banc.getState())).toMatchObject({ extendedDrTarget: cible, difficulty: difficulte, teste: { skill: { id: GRAVURE } } });
  });

  it('elle avance de séance en séance, puis la rune se pose sur l’objet même, dite par le journal', () => {
    const { banc, uid } = engagee();
    seance(banc, 4);
    expect([ouvrages(banc)[0].fait, runes(banc, uid), reste(banc)]).toEqual([4, [], 2]);
    const journal = capterLesEntrees(banc);
    seance(banc, 6);
    expect([ouvrages(banc), runes(banc, uid), lui(banc).items!.filter((i) => i.trappingId === LAME).length]).toEqual([[], [SIMPLE], 1]);
    expect(faitsDe(journal).some((f) => f.genre === 'effet' && 'op' in f && f.op.op === 'poserDesQualites')).toBe(true);
  });

  it('une rune se répète, une rune maîtresse non, même en chantier', () => {
    const { banc, uid } = engagee(REINE);
    composer(banc, uid);
    banc.actions.fenetreChoisir('interlude', 'chantier', NOUVEAU_CHANTIER, A);
    banc.actions.fenetreChoisir('interlude', 'objet', uid, A);
    expect(runesOffertes(banc)).toEqual({ [SIMPLE]: null, [REINE]: 'runesMajeuresAuMaximum', [DE_PLATES]: 'runeHorsForme' });
    const seconde = engagee();
    seance(seconde.banc, 10);
    engager(seconde.banc, seconde.uid);
    seance(seconde.banc, 10);
    expect(runes(seconde.banc, seconde.uid)).toEqual([SIMPLE, SIMPLE]);
  });

  it('d’un lot, un exemplaire se sépare et se grave', () => {
    const lot = objet(LAME, { qty: 12 });
    const banc = interlude(graveur([lot]));
    engager(banc, lot.uid);
    seance(banc, 10);
    expect(lui(banc).items!.filter((i) => i.trappingId === LAME).map((i) => [i.uid === lot.uid, i.qty, i.qualities.map((q) => q.id)])).toEqual([[true, 11, []], [false, 1, [SIMPLE]]]);
  });
});

describe('l’objet quitte le graveur (LDB 23 l.100)', () => {
  it('donné à un allié, la gravure continue et la rune se pose chez lui, défaut volontaire compris', () => {
    const { banc, uid } = engagee();
    banc.actions.transmettreLObjet(uid, B);
    expect([runes(banc, uid), runes(banc, uid, B)]).toEqual([undefined, []]);
    seance(banc, 10);
    expect([ouvrages(banc), runes(banc, uid, B)]).toEqual([[], [SIMPLE]]);
    engager(banc, (() => { banc.actions.transmettreLObjet(uid, A); return uid; })());
    banc.actions.transmettreLObjet(uid, B);
    seance(banc, 5, 'non');
    expect([ouvrages(banc), runes(banc, uid, B)]).toEqual([[], [SIMPLE, SIMPLE]]);
  });

  it('perdu ou brisé, la séance se refuse sans dépenser d’Activité, son total gardé ; revenu, elle reprend', () => {
    const { banc, uid } = engagee();
    seance(banc, 4);
    const lame = lui(banc).items!.find((i) => i.uid === uid)!;
    const poser = (items: ItemInstance[]) => banc.setState((s) => ({ party: s.party.map((h) => (h.id === A ? { ...h, items: [...h.items!.filter((i) => i.uid !== uid), ...items] } : h)) }));
    for (const [items, motif] of [[[], 'objetSansPorteur'], [[{ ...lame, destroyed: true }], 'objetBrise']] as const) {
      poser([...items]);
      expect(refus(banc)).toEqual({ motif });
      pratiquer(banc.getState, A, GRAVER);
      expect([activiteOuverte(banc.getState()), reste(banc), ouvrages(banc)[0].fait]).toEqual([null, 2, 4]);
    }
    poser([lame]);
    seance(banc, 6);
    expect(runes(banc, uid)).toEqual([SIMPLE]);
  });
});

describe('ce que la gravure laisse aux autres ouvrages', () => {
  it('un héros qu’aucun siège ne tient garde sa rune sans défaut', () => {
    const { banc } = engagee();
    pratiquer(banc.getState, A, GRAVER);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, aiControlled: true })) }));
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 12, success: verdictFixe(true), sl: drFixe(1) }));
    banc.actions.jetValider('cascade');
    draineEtapes(banc.getState, 5);
    expect([ouvrages(banc)[0].fait, ouvrages(banc)[0].rune!.defaut]).toEqual([1, undefined]);
  });

  it('la sauvegarde rend la gravure à l’identique', () => {
    const { banc, uid } = engagee();
    const avant = structuredClone(ouvrages(banc));
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect([ouvrages(banc), avant[0].rune!.objet.uid]).toEqual([avant, uid]);
  });

  it('abandonnée, elle quitte le graveur, l’objet reste nu, et le journal nomme l’objet et la rune', () => {
    const { banc, uid } = engagee();
    seance(banc, 4);
    const ecrites = capterLesEntrees(banc);
    composer(banc);
    banc.actions.fenetreChoisir('interlude', 'abandonner', ouvrages(banc)[0].uid, A);
    expect([ouvrages(banc), runes(banc, uid)]).toEqual([[], []]);
    expect(faitsDe(ecrites).filter((f) => f.genre === 'ouvrage')).toMatchObject([{ etape: 'abandonne', ouvrage: { type: 'trapping', id: LAME, rune: { id: SIMPLE } } }]);
  });
});

describe('le défaut volontaire (DPG 33 l.49)', () => {
  it('refusé, il se repropose à la séance suivante ; pris, il donne ses 5 DR et ne se propose plus', () => {
    const { banc } = engagee(REINE);
    const etapes = (['oui', 'non', 'non'] as const).map((cle) => [seance(banc, 1, cle), ouvrages(banc)[0].fait, ouvrages(banc)[0].rune!.defaut]);
    expect(etapes).toEqual([[1, 1, undefined], [1, 7, true], [0, 8, true]]);
  });

  it('l’op ne donne pas ses DR à la gravure qui porte déjà un défaut', () => {
    const { banc } = engagee(REINE);
    seance(banc, 1, 'non');
    const [avant] = structuredClone(ouvrages(banc));
    expect([avant.fait, avant.rune!.defaut]).toEqual([6, true]);
    const jouerLOp = (defaut: object) => jouerLOpDIntermede(banc.getState, banc.setState, { op: 'avancerLOuvrage', dr: 1, ...defaut }, [A], { ouvrage: avant.uid });
    expect([jouerLOp({ defaut: true }), ouvrages(banc)]).toEqual([[], [avant]]);
    jouerLOp({});
    expect(ouvrages(banc)).toEqual([{ ...avant, fait: 7 }]);
  });

  it('la séance qui achève ne pose pas la question', () => {
    const { banc, uid } = engagee();
    expect(seance(banc, 10, 'non')).toBe(0);
    expect([ouvrages(banc), lui(banc).items!.find((i) => i.uid === uid)!.qualities[0].rune]).toEqual([[], { le: banc.getState().gameTime, par: A }]);
  });
});
