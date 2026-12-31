/** Le don à son culte à Ubersreik : au temple de son dieu, la donation est un acte de pénitence, à la cadence de tous ceux du
 *  culte. LDB 40 l.50, l.95 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { draineEtapes } from '../../../src/noyau/cascade.testkit';
import { COUTS_DE_L_INTERLUDE, refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { interludeAuLieu, pratiquer } from '../../../src/noyau/interlude.testkit';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { applyOps } from '../../../src/engine/ops';
import { effetsAPenitence } from '../../../src/engine/conditions';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { fromBrass, toBrass } from '../../../src/engine/money';
import { createHero } from '../../../src/engine/character';
import { idDeFixture } from '../../../src/data/idDeFixture.testkit';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import type { Combatant } from '../../../src/engine/types';
import { fauteDeLaBenediction } from '../../../src/data/schemas/defs-scenes/worldmap';
import { penitencesDe } from '../../../src/engine/magic';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { contenu, ubersreik } from '../contenu';

const DON = 'don-au-culte';
const COURONNE = 240;

/** Le banc d'un seul prêtre du dieu `dieu`, à `peche` Péchés, en interlude au lieu `ici`. */
function pretreA(ici: string, dieu: string, peche: number, brass = 10 * COURONNE): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  const pretre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'pretre', label: 'Prêtre', seed: 1 });
  pretre.talents = ['beni', 'invocation'].map((talentId) => ({ talentId, spec: dieu, times: 1 })) as Combatant['talents'];
  pretre.sinPoints = peche;
  banc.actions.fixerLeGroupe([withBourseMoney(pretre, fromBrass(brass), idsDeTest)]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(ubersreik))).toBeNull();
  banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id === s.compagnieDuGroupe) }));
  interludeAuLieu(banc, lieuDeTest(ici), 3);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const refus = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'activite', DON, lui(banc).id);
const offres = (banc: Banc) => (banc.getState().pendingCascade?.participants ?? []).slice(banc.getState().pendingCascade?.cursor ?? 0).filter((e) => e.kind === 'choixDeclenche');
/** Accepte l'offre d'absolution, son Test de Prière au dé naturel `de`. */
const accepter = (banc: Banc, de: number) => draineEtapes(banc.getState, 60, (e) => (e.kind === 'testDeclenche' ? de : undefined), (e) => (e.kind === 'choixDeclenche' ? 'oui' : undefined));

describe('le don à son culte, à Ubersreik (LDB 40 l.50)', () => {
  it('La Marktplatz : un prêtre de Sigmar à 2 Péchés paie 1 CO et une Activité, puis l’offre d’absolution s’ouvre', () => {
    const banc = pretreA('marktplatz', 'sigmar', 2);
    expect(refus(banc)).toBeNull();
    const cout = { prix: fromBrass(COURONNE) };
    expect(COUTS_DE_L_INTERLUDE.activite!(banc.getState(), lui(banc).id).get(DON), 'le prix se lit avant de choisir').toEqual(cout);
    banc.getState().fenetreChoisir('interlude', 'activite', DON, lui(banc).id);
    expect(COUTS_DE_L_INTERLUDE.pratiquer!(banc.getState(), lui(banc).id).get('true'), 'et au geste qui l’engage').toEqual(cout);
    const [bourse, reste] = [toBrass(bourseOf(lui(banc))), banc.getState().interlude!.perHero[lui(banc).id].left];
    pratiquer(banc.getState, lui(banc).id, DON);
    expect([bourse - toBrass(bourseOf(lui(banc))), reste - banc.getState().interlude!.perHero[lui(banc).id].left]).toEqual([COURONNE, 1]);
    expect(offres(banc)).toMatchObject([{ actorId: lui(banc).id }]);
    accepter(banc, 1);
    expect(lui(banc).sinPoints).toBeLessThan(2);
    expect(Object.keys(lui(banc).actesReconnus ?? {})).toEqual(['gods/sigmar/penitence']);
    // La semaine est dépensée : le don ne vaudrait rien.
    lui(banc).sinPoints = 1;
    expect(refus(banc)).toMatchObject({ motif: 'accesReserve' });
  }, 60_000);

  it('au même lieu, une prêtresse de Taal lit ce qui manque ; le Temple du Loup Gris sert Ulric, la chapelle sans dieu dit de Dawihafen ne sert personne', () => {
    expect(refus(pretreA('marktplatz', 'taal', 2))).toMatchObject({ motif: 'accesReserve', texte: expect.stringContaining('un temple de votre dieu') });
    expect(refus(pretreA('temple-du-loup-gris', 'ulric', 2))).toBeNull();
    expect(refus(pretreA('dawihafen', 'sigmar', 2))).not.toBeNull();
  }, 60_000);

  it('à court d’argent, le refus est celui de tout prix ; sans faute à racheter, rien à donner', () => {
    const [pauvre, juste] = [refus(pretreA('marktplatz', 'sigmar', 2, COURONNE - 1)), refus(pretreA('marktplatz', 'sigmar', 0))];
    expect(pauvre?.motif).not.toBe('accesReserve');
    expect(pauvre).not.toBeNull();
    expect(juste).toMatchObject({ motif: 'accesReserve' });
  }, 60_000);

  it('une Pénitence due, sans aucun Péché, s’achève par le don, sans Test', () => {
    const banc = pretreA('marktplatz', 'sigmar', 0);
    applyOps(lui(banc), [{ op: 'effetDurable', effet: 'accuse-de-sorcellerie', penitences: 1 }], { auteurId: null, idNeuf: idsDeTest, now: banc.getState().gameTime, catalogue: banc.getState().catalogue });
    expect(effetsAPenitence(lui(banc))).toHaveLength(1);
    expect(refus(banc)).toBeNull();
    pratiquer(banc.getState, lui(banc).id, DON);
    expect([effetsAPenitence(lui(banc)).length, offres(banc).length]).toEqual([0, 0]);
  }, 60_000);

  it('le temple d’un aspect sert son dieu, et celui du dieu sert son aspect (DSLF 005 l.3)', () => {
    const consacrer = (banc: Banc, dieu: string) => {
      banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === 'marktplatz'
        ? { ...p, services: p.services!.map((sv) => (sv.id === 'temple-de-verena' ? { ...sv, dieu: { id: idDeFixture('god', dieu) } } : sv)) } : p)) } }));
      return refus(banc);
    };
    expect(consacrer(pretreA('marktplatz', 'ranald', 1), 'ranald-le-joueur')).toBeNull();
    expect(consacrer(pretreA('marktplatz', 'ranald-le-joueur', 1), 'ranald')).toBeNull();
    expect(consacrer(pretreA('marktplatz', 'ranald', 1), 'shallya')).not.toBeNull();
  }, 60_000);

  it('tout dieu qui a des Bénis reconnaît le don, un dieu qui n’en a pas n’a aucune pénitence ; seule une sorte consacrée dit son dieu', () => {
    const cat = catalogueDuBanc();
    const reconnu = (dieu: string) => penitencesDe(dieu, cat).some((p) => p.id === DON);
    const dieux = collectionDuCatalogue('gods', cat).filter((d) => !d.aspectDe);
    expect(dieux.filter((d) => reconnu(d.id)).map((d) => d.id)).toEqual(dieux.filter((d) => d.blessings.length).map((d) => d.id));
    expect(penitencesDe('ranald-le-joueur', cat)).toEqual(penitencesDe('ranald', cat));
    const sigmar = { id: 'sigmar' };
    expect([fauteDeLaBenediction({ kind: { id: 'temple' }, dieu: sigmar }, cat), fauteDeLaBenediction({ kind: { id: 'temple' } }, cat)]).toEqual([null, null]);
    expect(fauteDeLaBenediction({ kind: { id: 'auberge' }, dieu: sigmar }, cat)).toMatchObject({ champ: 'dieu' });
  });
});
