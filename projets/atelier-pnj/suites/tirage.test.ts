/** La rencontre tirée au hasard : la bande tient sous la valeur visée et l'effectif, d'un seul peuple, la même à la même
 *  graine ; les profils d'un milieu, ceux de ses parents compris ; la valeur d'un camp. MyEdO/game#6553 */
import { isNamed } from '../../../src/data/schemas/catalogue/porteurs';
import { describe, expect, it } from 'vitest';
import { effectifMax, entreeDe, sourceDeLaGraine, tirerUneBande, type Candidat } from '../../../src/noyau';
import { catalogue, entreesDuCodex, especesDuProfil, personnageDuProfil, valeurDuPersonnage } from '../atelier';
import { rencontreNeuve } from '../mesPnj';
import { fixtureText } from '../../../src/i18n/fixtureText';
import { candidatsDuMilieu, milieuxATirer, valeurDUnGroupeNeuf, valeurDuCamp } from '../tirage';

const cat = catalogue();
const milieux = milieuxATirer();
const GRAINES = [1, 2, 3, 4, 5];
const flux = (graine: number) => sourceDeLaGraine(`bande:${graine}`);
const valeurDe = (candidats: readonly Candidat[], bande: ReturnType<typeof tirerUneBande>) =>
  bande.reduce((s, b) => s + b.effectif * candidats.find((c) => c.profil === b.profil)!.valeur, 0);

describe('la bande tirée', () => {
  it.each(milieux.map((m) => [m.id, m] as const))('%s : sous la valeur et l’effectif, d’un seul peuple, complète, la même à la même graine', (_, m) => {
    const candidats = candidatsDuMilieu(m.id);
    for (const valeur of [1000, 2000, 4000, 8000]) for (const graine of GRAINES) {
      const tirer = () => tirerUneBande(flux(graine), candidats, { valeur, effectifMax: effectifMax() });
      const bande = tirer();
      const effectif = bande.reduce((s, b) => s + b.effectif, 0);
      const reste = valeur - valeurDe(candidats, bande);
      const peuples = new Set(bande.map((b) => candidats.find((c) => c.profil === b.profil)!.peuple));
      expect(tirer()).toEqual(bande);
      expect(reste).toBeGreaterThanOrEqual(0);
      expect(effectif).toBeLessThanOrEqual(effectifMax());
      expect(new Set(bande.map((b) => b.profil)).size).toBe(bande.length);
      expect(peuples.size).toBe(candidats.some((c) => c.valeur <= valeur) ? 1 : 0);
      expect(effectif < effectifMax() && candidats.some((c) => peuples.has(c.peuple) && c.valeur <= reste)).toBe(false);
    }
  });

  it('une bande loin de la valeur se retire', () => {
    const candidats = [{ profil: 'faible', valeur: 10, peuple: 'a' }, { profil: 'juste', valeur: 100, peuple: 'b' }];
    for (let graine = 1; graine <= 50; graine++) expect(tirerUneBande(flux(graine), candidats, { valeur: 100, effectifMax: 1 })).toEqual([{ profil: 'juste', effectif: 1 }]);
  });

  it('si aucune n’en approche, la plus proche reste', () => {
    const candidats = [{ profil: 'loin', valeur: 30, peuple: 'a' }, { profil: 'moinsLoin', valeur: 50, peuple: 'b' }];
    for (let graine = 1; graine <= 50; graine++) expect(tirerUneBande(flux(graine), candidats, { valeur: 100, effectifMax: 1 })).toEqual([{ profil: 'moinsLoin', effectif: 1 }]);
  });

  it('le premier tiré vient en tête, à chance égale', () => {
    const candidats = ['un', 'deux', 'trois'].map((profil) => ({ profil, valeur: 10, peuple: 'a' }));
    const tetes = Array.from({ length: 50 }, (_, graine) => [tirerUneBande(flux(graine), candidats, { valeur: 100, effectifMax: 12 })[0].profil, flux(graine).parmi(candidats, fixtureText('tête'))!.profil]);
    expect(tetes.map(([tete]) => tete)).toEqual(tetes.map(([, premier]) => premier));
  });

  it('sans candidat sous la valeur, elle est vide', () => {
    expect(tirerUneBande(flux(1), [{ profil: 'fort', valeur: 200, peuple: 'a' }], { valeur: 100, effectifMax: 12 })).toEqual([]);
  });
});

describe('les profils à tirer', () => {
  const tous = [...new Map(milieux.flatMap((m) => candidatsDuMilieu(m.id)).map((c) => [c.profil, c])).values()];
  const entree = (c: Candidat) => entreeDe('creatures', c.profil, cat)!;

  it('chacun est sans nom propre et vaut quelque chose', () => {
    expect(tous.filter((c) => isNamed(entree(c)) || !(c.valeur > 0) || c.valeur !== valeurDuPersonnage(personnageDuProfil(c.profil, c.profil)))).toEqual([]);
  });

  it('un milieu porte aussi les profils de son parent ; seul un milieu sans profil n’est pas offert', () => {
    for (const { id } of entreesDuCodex('milieux')) {
      const parent = entreeDe('milieux', id, cat)!.parent?.id;
      expect(candidatsDuMilieu(id)).toEqual(expect.arrayContaining(parent ? candidatsDuMilieu(parent) : []));
      expect(milieux.some((m) => m.id === id)).toBe(candidatsDuMilieu(id).length > 0);
    }
  });

  it('une Race réunit des corps différents ; un métier ou un corps sans Race n’a qu’une catégorie', () => {
    const peuples = [...new Set(tous.map((c) => c.peuple))].map((peuple) => [peuple, tous.filter((c) => c.peuple === peuple)] as const);
    const parRace = peuples.filter(([peuple]) => entreeDe('groups', peuple, cat)?.race);
    expect(parRace.some(([, l]) => new Set(l.map((c) => entree(c).appearance?.species)).size > 1)).toBe(true);
    expect(parRace.flatMap(([, l]) => l).filter((c) => especesDuProfil(personnageDuProfil(c.profil)).length)).toEqual([]);
    for (const [peuple, l] of peuples) if (!entreeDe('groups', peuple, cat)?.race) expect([peuple, new Set(l.map((c) => entree(c).folder)).size]).toEqual([peuple, 1]);
  });
});

describe('la valeur visée', () => {
  it('celle d’un camp est la somme de ses membres, sans l’autre camp', () => {
    const { scene, combat } = rencontreNeuve('Duel');
    const [a, b, c] = candidatsDuMilieu(milieux[0].id);
    const entities = [a, b, c].map((x, i) => personnageDuProfil(x.profil, `pnj-${i}`));
    const posee = { ...scene, entities, encounters: [{ id: combat!, members: [{ entityId: { id: 'pnj-0' }, camp: 'groupe' as const }, { entityId: { id: 'pnj-1' }, camp: 'groupe' as const }, { entityId: { id: 'pnj-2' } }] }] };
    expect([valeurDuCamp(posee, combat, 'groupe'), valeurDuCamp(posee, combat, 'ennemis'), valeurDuCamp(posee, null, 'groupe')]).toEqual([a.valeur + b.valeur, c.valeur, 0]);
  });

  it('un groupe neuf vaut quelque chose, et autant à la même graine', () => {
    const valeur = valeurDUnGroupeNeuf(1);
    expect(valeur).toBeGreaterThan(0);
    expect(valeurDUnGroupeNeuf(1)).toBe(valeur);
  });
});
