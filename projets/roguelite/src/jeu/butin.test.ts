import { poserLesBlessures } from '../../../../src/engine/characteristics';
import { describe, expect, it, vi } from 'vitest';
import { poserInconscientSiAbsent } from '../../../../src/engine/conditions';
import { opsSurUnMembre, PA_PER_CO, toBrass, unitesDeLObjet, unitesDuTrapping } from '../noyau';
import {
  avancerEnAuto,
  bourseDe,
  DESTINATIONS,
  herosDuGroupe,
  partir,
  PX_PAR_SALLE,
  recruter,
  rentrer,
  type Coeur,
  type Heros,
  type Salle,
} from './index';
import { partieNeuve } from './salles.testkit';
import { charger, sauver } from '../sauvegarde';
import { installerLeStockageDuBanc } from '../noyau.testkit';
import { auComptoir } from './outils';
import { couronnes, gagnerEnRoute, gainEnCouronnes, poserLaBourse } from './bourse.testkit';

const BOSS_DE_L_AUTEL = DESTINATIONS.find((d) => d.id === 'autel')!.boss;
/** Une embuscade qui submerge le groupe. */
const SUBMERGE: Salle = { type: 'combat', ennemis: [...BOSS_DE_L_AUTEL, ...BOSS_DE_L_AUTEL], faite: false };
/** Les graines où une déroute cherche l'issue que son test raconte : elle tient aux dés. */
const GRAINES_DE_LA_DEROUTE = 40;
const SNOTLING: Salle = { type: 'combat', ennemis: ['snotling'], faite: false };

/** Une partie à la graine `graine`, sous le cœur `coeur` (absent : celui du jeu) : deux recrues du relais restées au
 *  hameau avec 10 CO chacune, les quatre héros de départ partis au Reikwald, leur première salle remplacée par `salle`. */
function enRoute(salle: Salle, graine = 1, coeur?: Coeur) {
  const e = partieNeuve(graine, coeur);
  const idsDuGroupe = idsDesHeros(e.roster);
  expect([recruter(e, 0), recruter(e, 0)]).toEqual([null, null]);
  const idsDesRestes = idsDesHeros(e.roster).filter((id) => !idsDuGroupe.includes(id));
  const groupe = () => e.roster.filter((h) => idsDuGroupe.includes(h.c.id));
  const restes = () => idsDesRestes.map((id) => e.heros(id)!);
  poserLaBourse(e, 20, restes());
  expect(partir(e, 'reikwald', idsDuGroupe)).toBeNull();
  e.expedition!.salles[0] = salle;
  return { e, idsDuGroupe, idsDesRestes, groupe, restes };
}
const idsDesHeros = (hs: readonly Heros[]) => hs.map((h) => h.c.id);
/** Les héros `hs`, immunisés à la Psychologie : ils tiennent jusqu'au dernier au lieu de fuir. LDB 85 l.179 */
const jusquAuDernier = (hs: readonly Heros[]) => hs.forEach((h) => { h.c.psychImmune = true; });
/** La salle qui submerge le groupe, jouée après la préparation `mise`, à la première graine dont l'issue tient `cas`. */
function derouteOu<M>(mise: (p: ReturnType<typeof enRoute>) => M, cas: (p: ReturnType<typeof enRoute>, r: NonNullable<ReturnType<typeof avancerEnAuto>>, m: M) => boolean, premiere: number) {
  for (let graine = premiere; graine <= GRAINES_DE_LA_DEROUTE; graine++) {
    const p = enRoute(SUBMERGE, graine), m = mise(p), r = avancerEnAuto(p.e)!;
    if (cas(p, r, m)) return { ...p, ...m, r };
  }
  throw new Error(`graines ${premiere} à ${GRAINES_DE_LA_DEROUTE} : aucune ne mène au cas`);
}
const bourses = (hs: readonly Heros[]) => hs.map((h) => couronnes([h]));
const sous = (hs: readonly Heros[]) => toBrass(bourseDe(hs));

describe('le butin de l’expédition va aux bourses de son groupe (#5219)', () => {
  it('rend au retour le nombre de flèches manquantes aux seuls héros vivants', () => {
    const e = partieNeuve(9);
    const ids = idsDesHeros(e.roster).slice(0, 2);
    const [revenant, mort] = ids;
    const fleches = (id: string) => unitesDuTrapping([e.heros(id)!.c], 'fleche');
    try {
      for (const id of ids) auComptoir(e, opsSurUnMembre(id, [{ op: 'giveTrapping', objet: { id: 'fleche' } }]));
      expect(partir(e, 'reikwald', ids)).toBeNull();
      const avant = ids.map(fleches);
      expect(avant.every((quantite) => quantite > 1)).toBe(true);
      for (const id of ids) {
        const lot = e.heros(id)!.c.items!.find((objet) => objet.trappingId === 'fleche')!;
        lot.qty = unitesDeLObjet(lot) - 1;
      }
      e.heros(mort)!.c.dead = true;
      expect(ids.map(fleches)).toEqual(avant.map((quantite) => quantite - 1));

      rentrer(e, false);

      expect(e.etat.scene?.label).toBe('Grisefosse');
      expect(fleches(revenant)).toBe(avant[0]);
      expect(fleches(mort)).toBe(avant[1] - 1);
    } finally { e.session.partie.fermer(); }
  });

  it('le butin d’une salle, octroyé par la victoire, se répartit par tête entre les combattants, le reste au premier ; le hameau n’en reçoit rien', () => {
    const { e, groupe, restes } = enRoute(SNOTLING);
    const avant = bourses(groupe()), auHameau = bourses(restes());
    const r = avancerEnAuto(e)!;
    expect(r.combat?.issue).toBe('victoire');
    const butin = Number(/^Butin : (\d+) CO/.exec(r.lignes[0])![1]);
    const part = Math.floor((butin * PA_PER_CO) / 4);
    const parts = [butin * PA_PER_CO - 3 * part, part, part, part].map((s) => s / PA_PER_CO);
    expect(bourses(groupe()).map((co) => Math.round(co * PA_PER_CO)))
      .toEqual(avant.map((co, i) => Math.round((co + parts[i]) * PA_PER_CO)));
    expect(gainEnCouronnes(e)).toBe(butin);
    expect(bourses(restes())).toEqual(auHameau);
  });

  it('la salle franchie crédite ses PX et son or par les ops du noyau, et la partie sauvée puis rechargée les garde (#5223)', () => {
    const { e, idsDuGroupe, groupe } = enRoute(SNOTLING);
    const pxAvant = groupe().map((h) => h.c.xp ?? 0), sousAvant = sous(groupe());
    const r = avancerEnAuto(e)!;
    expect(r.combat?.issue).toBe('victoire');
    const butin = Number(/^Butin : (\d+) CO/.exec(r.lignes[0])![1]);
    expect(butin).toBeGreaterThan(0);
    const releve = (hs: readonly Heros[]) => hs.map((h) => ({ id: h.c.id, xp: h.c.xp ?? 0, sous: sous([h]) }));
    expect({ xp: groupe().map((h) => h.c.xp ?? 0), sous: sous(groupe()) })
      .toEqual({ xp: pxAvant.map((x) => x + PX_PAR_SALLE.combat), sous: sousAvant + butin * PA_PER_CO });
    installerLeStockageDuBanc();
    expect(sauver(e)).toBe(true);
    const relue = charger()!;
    try {
      expect(releve(idsDuGroupe.map((id) => relue.heros(id)!))).toEqual(releve(groupe()));
    } finally { e.session.partie.fermer(); relue.session.partie.fermer(); vi.unstubAllGlobals(); }
  });

  it('un héros tombé en salle lègue sa bourse au reste du groupe : le gain de l’expédition ne change pas', () => {
    const { e, idsDuGroupe, groupe } = enRoute(SNOTLING);
    gagnerEnRoute(e, 40);
    const [mort, ...vivants] = idsDuGroupe;
    e.heros(mort)!.c.dead = true;
    const total = couronnes(groupe());
    const r = avancerEnAuto(e)!;
    const butin = Number(/^Butin : (\d+) CO/.exec(r.lignes[0])![1]);
    expect(idsDesHeros(e.roster)).not.toContain(mort);
    const survivants = herosDuGroupe(e);
    expect(idsDesHeros(survivants)).toEqual(vivants);
    expect(couronnes(survivants)).toBe(total + butin);
    expect(gainEnCouronnes(e)).toBe(40 + butin);
  });

  it('la déroute draine le gain de l’expédition ; le héros qui n’en revient pas lègue sa bourse aux survivants', () => {
    const { e, idsDuGroupe, groupe, restes } = enRoute(SUBMERGE);
    gagnerEnRoute(e, 40);
    const [perdu, ...autres] = idsDuGroupe;
    // Un seul se bat encore, et sans Destin : les autres gisent, un point de Destin à dépenser. LDB 17 l.31-33
    for (const { c } of groupe()) {
      if (c.id === perdu) { c.fate = 0; continue; }
      c.fate = 1;
      poserLesBlessures(c, { ...c.wounds, current: 0 });
      poserInconscientSiAbsent(c, null);
    }
    jusquAuDernier([e.heros(perdu)!]);
    const depart = sous(groupe()) - 40 * PA_PER_CO, auHameau = bourses(restes());
    expect(avancerEnAuto(e)!.fin).toBe('defaite');
    expect(e.expedition).toBeNull();
    const survivants = groupe();
    expect(idsDesHeros(survivants)).toEqual(autres);
    expect(sous(survivants)).toBe(depart);
    expect(bourses(restes())).toEqual(auHameau);
  });

  it('la déroute met chaque héros encore en vie face à la mort : un point de Destin l’en sauve, sans Destin il ne revient pas ; seul celui que le Destin a mis hors de la rencontre ne paie pas de nouveau (LDB 17 l.31-32)', () => {
    const cas = new Set<string>();
    // Qu'un héros sorte par le Destin pendant le combat tient aux dés : les graines se jouent jusqu'aux deux cas, un
    // combat gagné passé.
    for (let graine = 20; graine <= GRAINES_DE_LA_DEROUTE && cas.size < 2; graine++) {
      for (const sansDestin of [true, false]) {
        const { e, idsDuGroupe, groupe } = enRoute(SUBMERGE, graine, '4e');
        jusquAuDernier(groupe());
        const [premier] = idsDuGroupe;
        if (sansDestin) e.heros(premier)!.c.fate = 0;
        const avant = new Map(groupe().map((h) => [h.c.id, h.c.fate ?? 0]));
        const r = avancerEnAuto(e)!;
        if (r.combat!.issue === 'victoire') continue;
        expect(r.fin).toBe('defaite');
        const { destinDepense, sorties } = r.combat!;
        const survivants = groupe();
        expect(idsDesHeros(survivants).sort()).toEqual(idsDuGroupe.filter((id) => avant.get(id)! > 0).sort());
        for (const h of survivants) {
          const sorti = sorties[h.c.id] === 'destin';
          cas.add(sorti ? 'hors de la rencontre' : 'mort certaine');
          expect(h.c.dead).toBeFalsy();
          expect(h.c.fate, h.c.label).toBe(avant.get(h.c.id)! - (destinDepense[h.c.id] ?? 0) - (sorti ? 0 : 1));
        }
      }
    }
    expect([...cas].sort(), `graines 20 à ${GRAINES_DE_LA_DEROUTE}`).toEqual(['hors de la rencontre', 'mort certaine']);
  }, 180_000); // banc : jusqu'à deux déroutes par graine, cherchées jusqu'aux deux cas

  it('quand aucun héros du groupe ne revient de la déroute, le gain est perdu et le reste de leurs bourses va par tête à la compagnie', () => {
    const { e, idsDesRestes, groupe, restes } = enRoute(SUBMERGE);
    jusquAuDernier(groupe());
    gagnerEnRoute(e, 40);
    for (const h of groupe()) h.c.fate = 0;
    const depart = sous(groupe()) - 40 * PA_PER_CO;
    const auHameau = restes().map((h) => sous([h]));
    expect(avancerEnAuto(e)!.fin).toBe('defaite');
    expect(idsDesHeros(e.roster)).toEqual(idsDesRestes);
    const part = Math.floor(depart / 2);
    expect(restes().map((h) => sous([h]))).toEqual([auHameau[0] + depart - part, auHameau[1] + part]);
  });

  it('un groupe qui fuit le combat rentre sans le gain de l’expédition : qui a fui ne fait pas face à la mort et garde son Destin', () => {
    const { groupe, depart, destin, r } = derouteOu(({ e, groupe }) => {
      gagnerEnRoute(e, 40);
      return { depart: sous(groupe()) - 40 * PA_PER_CO, destin: new Map(groupe().map((h) => [h.c.id, h.c.fate ?? 0])) };
    }, ({ groupe }, { combat }) => combat?.issue === 'fuite' && groupe().some((h) => combat.sorties[h.c.id] === 'fuite'), 5);
    expect(r.fin).toBe('defaite');
    const { sorties, destinDepense } = r.combat!;
    const enfuis = groupe().filter((h) => sorties[h.c.id] === 'fuite');
    for (const { c } of enfuis) {
      expect(c.fate, c.label).toBe(destin.get(c.id)! - (destinDepense[c.id] ?? 0));
      expect(r.lignes).toContain(`${c.label} a fui le combat.`);
    }
    expect(sous(groupe())).toBe(depart);
  }, 180_000); // banc : une déroute par graine, jusqu'au cas

  it('réunit les bourses des morts du groupe et de la réserve avant de diviser leur montant', () => {
    const e = partieNeuve(1);
    const [sortant, premier, second, reserve] = idsDesHeros(e.roster);
    try {
      for (const id of [sortant, reserve]) poserLaBourse(e, 1 / PA_PER_CO, [e.heros(id)!]);
      expect(partir(e, 'reikwald', [sortant, premier, second])).toBeNull();
      const sortants = [sortant, reserve];
      for (const id of sortants) e.heros(id)!.c.dead = true;
      const bourse = (id: string) => sous([e.heros(id)!]);
      const avant = [bourse(premier), bourse(second)];
      const ids = idsDesHeros(e.roster);
      expect(e.renvoyerLesHeros([...sortants, 'absent'], 'groupe')).toHaveProperty('issue', 'refusee');
      expect(idsDesHeros(e.roster)).toEqual(ids);
      expect(sortants.map(bourse)).toEqual([1, 1]);
      expect([bourse(premier), bourse(second)]).toEqual(avant);

      expect(e.renvoyerLesHeros(sortants, 'groupe')).toHaveProperty('issue', 'appliquee');
      expect(idsDesHeros(e.roster)).toEqual(ids.filter((id) => !sortants.includes(id)));
      expect([bourse(premier), bourse(second)]).toEqual(avant.map((montant) => montant + 1));
    } finally { e.session.partie.fermer(); }
  });
});
