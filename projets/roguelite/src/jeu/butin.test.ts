import { beforeAll, describe, expect, it } from 'vitest';
import { poserLesReglesDuRoguelite, PA_PER_CO } from '../noyau';
import { avancer, DESTINATIONS, herosDuGroupe, nouvellePartie, partir, recruter, type Etat, type Heros, type Salle } from './index';
import { couronnes, gagnerEnRoute, gainEnCouronnes, poserLaBourse } from './bourse.testkit';

beforeAll(() => poserLesReglesDuRoguelite());

const BOSS_DE_L_AUTEL = DESTINATIONS.find((d) => d.id === 'autel')!.boss;
/** Une embuscade qui submerge le groupe. */
const SUBMERGE: Salle = { type: 'combat', ennemis: [...BOSS_DE_L_AUTEL, ...BOSS_DE_L_AUTEL], faite: false };
const SNOTLING: Salle = { type: 'combat', ennemis: ['snotling'], faite: false };

/** Une partie à la graine 1 : deux recrues du relais restées au hameau avec 10 CO chacune, les quatre héros de départ
 *  partis au Reikwald, leur première salle remplacée par `salle`. */
function enRoute(salle: Salle): { e: Etat; groupe: Heros[]; restes: Heros[] } {
  const e = nouvellePartie(1);
  const groupe = [...e.roster];
  expect([recruter(e, 0), recruter(e, 0)]).toEqual([null, null]);
  const restes = e.roster.filter((h) => !groupe.includes(h));
  poserLaBourse(e, 20, restes);
  expect(partir(e, 'reikwald', groupe.map((h) => h.c.id))).toBeNull();
  e.expedition!.salles[0] = salle;
  return { e, groupe, restes };
}
const bourses = (hs: readonly Heros[]) => hs.map((h) => couronnes([h]));

describe('le butin de l’expédition va aux bourses de son groupe (#5219)', () => {
  it('le butin d’une salle, octroyé par la victoire, se répartit par tête entre les combattants, le reste au premier ; le hameau n’en reçoit rien', () => {
    const { e, groupe, restes } = enRoute(SNOTLING);
    const avant = bourses(groupe), auHameau = bourses(restes);
    const r = avancer(e)!;
    expect(r.combat?.issue).toBe('victoire');
    const butin = Number(/^Butin : (\d+) CO/.exec(r.lignes[0])![1]);
    const part = Math.floor((butin * PA_PER_CO) / 4);
    const parts = [butin * PA_PER_CO - 3 * part, part, part, part].map((s) => s / PA_PER_CO);
    expect(bourses(groupe)).toEqual(avant.map((co, i) => co + parts[i]));
    expect(gainEnCouronnes(e)).toBe(butin);
    expect(bourses(restes)).toEqual(auHameau);
  });

  it('un héros tombé en salle lègue sa bourse au reste du groupe : le gain de l’expédition ne change pas', () => {
    const { e, groupe } = enRoute(SNOTLING);
    gagnerEnRoute(e, 40);
    const [mort, ...vivants] = groupe;
    mort.c.dead = true;
    const total = couronnes(groupe);
    const r = avancer(e)!;
    const butin = Number(/^Butin : (\d+) CO/.exec(r.lignes[0])![1]);
    expect(e.roster).not.toContain(mort);
    expect(herosDuGroupe(e)).toEqual(vivants);
    expect(couronnes(vivants)).toBe(total + butin);
    expect(gainEnCouronnes(e)).toBe(40 + butin);
  });

  it('la déroute draine le gain de l’expédition ; le héros qui n’en revient pas lègue sa bourse aux survivants', () => {
    const { e, groupe, restes } = enRoute(SUBMERGE);
    gagnerEnRoute(e, 40);
    const [perdu, ...autres] = groupe;
    perdu.c.fate = 0;
    const depart = couronnes(groupe) - 40, auHameau = bourses(restes);
    expect(avancer(e)!.fin).toBe('defaite');
    expect(e.expedition).toBeNull();
    expect(e.roster).not.toContain(perdu);
    expect(couronnes(autres)).toBe(depart);
    expect(bourses(restes)).toEqual(auHameau);
  });

  it('la déroute met chaque héros encore en vie face à la mort : un point de Destin l’en sauve, sans Destin il ne revient pas ; seul celui que le Destin a mis hors de la rencontre ne paie pas de nouveau (LDB 17 l.31-33)', () => {
    const cas = new Set<string>();
    for (const sansDestin of [true, false]) {
      const { e, groupe } = enRoute(SUBMERGE);
      const [premier] = groupe;
      if (sansDestin) premier.c.fate = 0;
      const avant = new Map(groupe.map((h) => [h.c.id, h.c.fate ?? 0]));
      const r = avancer(e)!;
      expect(r.fin).toBe('defaite');
      const { destinDepense, sorties } = r.combat!;
      if (sansDestin) expect(e.roster).not.toContain(premier);
      for (const h of groupe.filter((x) => !x.c.dead)) {
        const sorti = sorties[h.c.id] === 'destin';
        cas.add(sorti ? 'hors de la rencontre' : 'mort certaine');
        expect(e.roster).toContain(h);
        expect(h.c.fate, h.c.label).toBe(avant.get(h.c.id)! - (destinDepense[h.c.id] ?? 0) - (sorti ? 0 : 1));
      }
    }
    expect([...cas].sort()).toEqual(['hors de la rencontre', 'mort certaine']);
  });

  it('quand aucun héros du groupe ne revient de la déroute, le gain est perdu et le reste de leurs bourses va par tête à la compagnie', () => {
    const { e, groupe, restes } = enRoute(SUBMERGE);
    gagnerEnRoute(e, 40);
    for (const h of groupe) h.c.fate = 0;
    const depart = couronnes(groupe) - 40, auHameau = bourses(restes);
    expect(avancer(e)!.fin).toBe('defaite');
    expect(e.roster).toEqual(restes);
    expect(bourses(restes)).toEqual(auHameau.map((co) => co + depart / 2));
  });
});
