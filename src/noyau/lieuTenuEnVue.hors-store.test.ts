/**
 * LE LIEU À TENIR, EN VUE (MyEdO/game#7672) : ce que `lieuTenuEnVue` annonce des hommes, des travaux, des chefs et des habitants du
 * lieu où se tient le groupe, et ses gestes joués tels quels.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { PA_PER_SC } from '../engine/money';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { GesteFermable } from './actionsDuNoyau';
import type { Jeu } from './etat';
import { heros } from './herosDeRencontre.testkit';
import { lieuTenuEnVue, type CompositionAuLieu } from './lieuTenuEnVue';
import { SOLDAT, auLieu, deJours, enSaison, fermer, garnison, guet, milice, partie, sousLesFactionsDeTest, tenue } from '../bancDeLaGarde.testkit';
import { A, B, C } from './tourDeCampagne.testkit';

sousLesFactionsDeTest();

const PORTES = 'condamner-les-portes', DOUVES = 'remplir-les-douves', FAUBOURGS = 'raser-les-faubourgs';
const HOMMES = guet(1, garnison(10)), CHEFS = { garnison: { id: SOLDAT, nom: 'Kurt' } }, ENTIER = milice(80, guet(3, garnison(10)));
const vue = (o: PartieAuGroupe, compose?: CompositionAuLieu, s: Jeu = o.partie.etat()) => lieuTenuEnVue(s, compose)!;
const jouer = (o: PartieAuGroupe, { geste, refus }: GesteFermable) => {
  expect(refus).toBeNull();
  auSiege(o, geste.verbe, geste.args);
};
/** La partie `o`, le groupe en `lieu`, ou en route. */
const auLieuDit = (o: PartieAuGroupe, lieu?: IdDeLieu): Jeu => {
  const s = o.partie.etat();
  return { ...s, compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: lieu ? { lieu } : null } : c)) };
};

describe('le lieu à tenir, en vue', () => {
  it('un lieu qui ne compte pas ses hommes, ou la route, n’en montre rien ; celui d’un autre se lit sans s’ordonner', () => {
    const o = partie({ [A]: garnison(6) }, { party: [heros('meneur', 40, [])] });
    fermer(o, () => {
      expect([C, undefined].map((lieu) => lieuTenuEnVue(auLieuDit(o, lieu)))).toEqual([null, null]);
      const { commande, commandes, tenant, travaux, mouvement, indemniser } = vue(o, {}, auLieuDit(o, A));
      expect([commande, commandes, travaux]).toEqual([false, [], null]);
      expect(tenant).toEqual(expect.any(String));
      expect([mouvement!.mobiliser.refus?.motif, indemniser.refus?.motif]).toEqual(['lieuNonCommande', 'lieuNonCommande']);
    });
  });

  it('les hommes passent au rang et reviennent au nombre réglé, borné à ceux qui sont là', () => {
    const o = tenue(ENTIER);
    fermer(o, () => {
      const id = vue(o).auLieu.find((x) => x.homme.poste === 'garnison')!.id;
      expect(vue(o, { troupe: id, hommes: 99 }).mouvement).toMatchObject({ hommes: 10, max: 10, restent: 0, sansRang: true, solde: null });
      const m = vue(o, { troupe: id, hommes: 4 }).mouvement!;
      expect([m.restent, m.laisser.refus?.motif]).toEqual([6, 'hommesManquants']);
      jouer(o, m.mobiliser);
      expect([auLieu(o, A, 'garnison'), vue(o).enRang.map((x) => x.nombre)]).toEqual([6, [4]]);
      const rangs = vue(o, { troupe: vue(o).enRang[0].id, hommes: 3 }).mouvement!;
      expect([rangs.troupe.enRang, rangs.max]).toEqual([true, 4]);
      jouer(o, rangs.laisser);
      expect([auLieu(o, A, 'garnison'), vue(o).enRang.map((x) => x.nombre)]).toEqual([9, [1]]);
      expect(vue(o, { troupe: vue(o).auLieu.find((x) => x.homme.poste === 'milice')!.id }).mouvement!.mobiliser.refus?.motif, 'la milice reste chez elle').toBe('miliceAuLieu');
    });
  });

  it('le nombre réglé au travail est celui de l’équipe : il l’accroît, la réduit, et dit quand le travail finit', () => {
    const o = tenue(ENTIER);
    fermer(o, () => {
      const troupe = vue(o).aSesOrdres.find((x) => x.homme.poste === 'milice')!.id;
      const a = (hommes: number, travail = PORTES) => vue(o, { troupe, hommes, travail }).travaux!;
      const geste = (hommes: number, travail = PORTES) => a(hommes, travail).ouvrages.find((x) => x.id === travail)!.affecter;
      expect([a(30).jours, a(500).hommes, a(0).jours]).toEqual([10, 80, null]);
      jouer(o, geste(30));
      expect([a(30).ecart, a(30).equipe, auLieu(o, A, 'milice')]).toEqual([0, 30, 50]);
      jouer(o, geste(12));
      expect([a(12).ecart, auLieu(o, A, 'milice')]).toEqual([0, 68]);
      expect(vue(o).travaux!.ouvrages.map((x) => [x.id, x.mecontente !== null])).toEqual(expect.arrayContaining([[PORTES, false], [FAUBOURGS, true], [DOUVES, false]]));
      expect(vue(o, { troupe }).travaux!.ouvrages.find((x) => x.choisi)!.id, 'sans choix, là où ils travaillent').toBe(PORTES);
    });
  });

  it('un lieu ouvert n’a pas de travaux', () => {
    const o = tenue(ENTIER);
    fermer(o, () => {
      const { clos, travaux } = vue(o, {}, auLieuDit(o, B));
      expect([clos, travaux]).toEqual([false, null]);
    });
  });

  it('le chef en poste se traite, mort ou parti il laisse sa place vacante ; un héros du groupe la prend et la quitte', () => {
    const vacante = (mort?: true) => (minute: number): Jeu['postesDesLieux'] => ({ [A]: { chefs: { garnison: { id: SOLDAT, vacantDepuis: minute - 2 * MINUTES_PER_DAY, ...(mort ? { mort } : {}) } } } });
    const tenu = tenue(HOMMES, deJours(1), 1, CHEFS);
    expect(vue(tenu).commandement).toMatchObject({ vu: { chef: { nom: 'Kurt' }, vie: { loyaute: { palier: { id: 'solide' } } } }, prendre: [], quitter: null });
    const o = enSaison(tenu, 'ete', deJours(1), vacante(true));
    fermer(o, () => {
      const s = o.partie.etat();
      expect(vue(o).commandement!.vu.chef).toMatchObject({ nom: null, mort: true, jours: 2 });
      expect(vue(o, {}, { ...s, postesDesLieux: vacante()(s.gameTime) }).commandement!.vu.chef).toMatchObject({ nom: null, mort: false, jours: 2 });
      s.ouvrirLeLieu();
      jouer(o, vue(o).commandement!.prendre.find((p) => p.id === 'meneur')!);
      const { vu, prendre, quitter } = vue(o).commandement!;
      expect([vu.chef.heros, prendre]).toEqual(['meneur', []]);
      jouer(o, quitter!);
      expect(vue(o).commandement!.vu.chef).toMatchObject({ nom: null, mort: false, jours: 0 });
    });
  });

  it('l’humeur dit ce que la semaine lui fera, du pire au meilleur, le prochain refus de servir et l’indemnité ; sans argent, elle est fermée', () => {
    const o = tenue(ENTIER, deJours(1), PA_PER_SC);
    fermer(o, () => {
      const s = o.partie.etat();
      const avec = (score: number, notes: string[]): Jeu => ({ ...s, postesDesLieux: { [A]: { jauges: { popularite: { score, notes, depuis: s.gameTime } } } } });
      const [h] = vue(o, {}, avec(44, ['corvee-des-habitants', 'faubourgs-rases'])).humeurs;
      expect(h.facteurs.map((f) => f.id)).toEqual(['faubourgs-rases', expect.any(String), expect.any(String)]);
      expect(h.seuils).toEqual([{ seuil: 26, postes: ['milice'], atteint: false }, { seuil: 11, postes: ['guet'], atteint: false }]);
      expect(h.indemnite?.id).toBe('indemnisation');
      expect(vue(o, {}, avec(20, [])).humeurs[0].seuils[0].atteint).toBe(true);
      expect(vue(o, {}, avec(44, ['indemnisation'])).humeurs[0].indemnite).toBeNull();
      expect(vue(o, {}, avec(44, [])).indemniser.refus?.motif).toBe('bourseInsuffisante');
      expect(vue(o).indemniser.refus?.motif).toBe('habitantsCalmes');
    });
  });
});
