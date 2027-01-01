// @vitest-environment jsdom
/** Le champ Dieu (Béni, Invocation) d'un PNJ créé façon PJ : ses options celles de la carrière (`divinitesOffertes`),
 *  sa valeur portée par le Talent de carrière de Prière, sinon suivie par la fiche ; figée par son cadenas, sinon tirée
 *  par la graine de l'atelier, et gardée avec le PNJ. MyEdO/game#6622 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { describe, expect, it } from 'vitest';
import { entreeDe, especesOffertes, newDraft } from '../../../src/noyau';
import { brouillonSuiviNeuf, suiviALaDivinite, tirageDuHasard } from '../magie';
import { carrieresOuvertes, divinitesOffertes, diviniteDuSuivi, faconPJ, personnageDuProfil, profilsDuBestiaire, selonLeBrouillon } from '../atelier';
import { chargerLePnjEnCours, ecrireLeDocument, lireLeDocument, type PnjGarde } from '../mesPnj';
import { cat, choisir, page, presser } from './page.testkit';

/** Les carrières de création qui offrent un dieu, chacune avec une espèce qui y accède. */
const AUX_DIEUX = especesOffertes(newDraft(0), cat).flatMap((sp) => careersForSpecies(sp, false, cat).map((c) => ({ espece: sp.id, carriere: c.id })))
  .filter(({ espece, carriere }, i, l) => divinitesOffertes(carriere, espece).length > 1 && l.findIndex((x) => x.carriere === carriere) === i);
const GRAINES = [0, 1, 2, 3, 4, 5, 6, 7];
/** Le dieu dont la divinité `id` est un aspect, sinon elle-même. */
const dieuDe = (id: string): string => entreeDe('gods', id, cat)?.aspectDe?.id ?? id;
/** La divinité du PNJ gardé `p`, relue de son brouillon (`diviniteDuSuivi`). */
const diviniteGardee = (p: PnjGarde | undefined): string | undefined => (p?.brouillon ? diviniteDuSuivi({ ...p, brouillon: p.brouillon }) : undefined);
const IMPORTANT = { important: true } as const;
/** Le brouillon suivi neuf (`brouillonSuiviNeuf`) de chaque espèce, carrière, graine et divinité, tiré une seule fois. */
const suivisNeufs = new Map<string, ReturnType<typeof brouillonSuiviNeuf>>();
const suiviNeuf = (espece: string, carriere: string, graine: number, divinite?: string): ReturnType<typeof brouillonSuiviNeuf> => {
  const cle = JSON.stringify([espece, carriere, graine, divinite]);
  const suivi = suivisNeufs.get(cle) ?? brouillonSuiviNeuf(espece, carriere, graine, IMPORTANT, divinite);
  suivisNeufs.set(cle, suivi);
  return suivi;
};

/** Les dieux que nomment les Talents de la fiche au Niveau 3 de `carriere` du brouillon suivi neuf de graine `graine`, à
 *  la divinité `divinite`, chacun une fois. */
const dieuxDeLaFiche = (espece: string, carriere: string, graine: number, divinite?: string): string[] => {
  const ent = faconPJ(personnageDuProfil(profilsDuBestiaire()[0].id), suiviNeuf(espece, carriere, graine, divinite), { [carriere]: 3 });
  const offerts = divinitesOffertes(carriere, espece).map((d) => d.id);
  return [...new Set(ent.heros!.talents.flatMap((t) => (t.spec !== undefined && offerts.includes(t.spec) ? [t.spec] : [])))];
};

describe('la divinité d’un PNJ créé façon PJ', () => {
  it('prémisse : une carrière de création offre plusieurs dieux', () => {
    expect(AUX_DIEUX.length).toBeGreaterThan(0);
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : figée, chaque divinité offerte est celle de la fiche, Talent de carrière ou suivie par le plan', (_c, { espece, carriere }) => {
    const ecarts: string[] = [];
    for (const { id } of divinitesOffertes(carriere, espece)) {
      const suivi = suiviNeuf(espece, carriere, GRAINES[0], id);
      if (diviniteDuSuivi(suivi) !== id) ecarts.push(`${id} : suivi ${diviniteDuSuivi(suivi)}`);
    }
    expect(ecarts).toEqual([]);
    for (const { id: dieu } of divinitesOffertes(carriere, espece).slice(0, 2)) expect(dieuxDeLaFiche(espece, carriere, GRAINES[0], dieu), dieu).toEqual([dieu]);
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : libre, deux graines tirent deux divinités, au brouillon comme au PNJ au hasard', (_c, { espece, carriere }) => {
    expect(new Set(GRAINES.map((g) => diviniteDuSuivi(suiviNeuf(espece, carriere, g)))).size).toBeGreaterThan(1);
    expect(new Set(GRAINES.map((g) => tirageDuHasard(g, { espece, carriere }).divinite)).size).toBeGreaterThan(1);
    const [dieu] = divinitesOffertes(carriere, espece);
    expect(GRAINES.map((g) => tirageDuHasard(g, { espece, carriere, divinite: dieu.id }).divinite)).toEqual(GRAINES.map(() => dieu.id));
  });

  it('la fiche suit d’une divinité à l’autre, chacun des deux brouillons sous la sienne (#7427)', () => {
    const vide = personnageDuProfil(profilsDuBestiaire()[0].id);
    const changees = AUX_DIEUX.map(({ espece, carriere }) => {
      const [de, vers] = divinitesOffertes(carriere, espece).map((d) => suiviNeuf(espece, carriere, GRAINES[0], d.id));
      const [avant, apres] = [de, vers].map((s) => faconPJ(vide, s, { [carriere]: 3 }));
      const talents = (ent: typeof avant) => ent.heros!.talents.map((x) => JSON.stringify(x)).sort();
      expect(talents(selonLeBrouillon(avant, de, vers)), carriere).toEqual(talents(apres));
      return JSON.stringify(talents(avant)) !== JSON.stringify(talents(apres));
    });
    expect(changees).toContain(true);
  });

  it('« PNJ au hasard » tire une carrière ouverte à son espèce, tirée ou figée (#7160)', () => {
    const [{ espece }] = AUX_DIEUX;
    const tires = GRAINES.flatMap((g) => [tirageDuHasard(g, {}), tirageDuHasard(g, { espece })]);
    expect(tires.filter((x) => !carrieresOuvertes(x.espece, false).some((c) => c.id === x.carriere))).toEqual([]);
    expect(new Set(tires.map((x) => x.carriere)).size).toBeGreaterThan(1);
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : sur l’id d’aperçu constant, la fiche au Niveau 3 suit sa divinité, un aspect avec son dieu, Invocation comprise, et plus d’un dieu sort (sonde B)', (_c, { espece, carriere }) => {
    const dieux = GRAINES.map((g) => {
      const dieu = diviniteDuSuivi(suiviNeuf(espece, carriere, g))!;
      expect(dieuxDeLaFiche(espece, carriere, g).sort(), `graine ${g}`).toEqual([...new Set([dieuDe(dieu), dieu])].sort());
      return dieu;
    });
    expect(new Set(dieux).size).toBeGreaterThan(1);
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : chaque divinité se garde avec le brouillon, à son Talent de carrière ou à part, et se relit', (_c, { espece, carriere }) => {
    for (const { id } of divinitesOffertes(carriere, espece).slice(0, 2)) {
      const suivi = suiviNeuf(espece, carriere, GRAINES[0], id);
      const lu = lireLeDocument(ecrireLeDocument([{ entite: faconPJ(personnageDuProfil(profilsDuBestiaire()[0].id), suivi, { [carriere]: 1 }), ...suivi }], []));
      expect(lu).toMatchObject({ refus: [], pnj: [JSON.parse(JSON.stringify(suivi))] });
      expect('pnj' in lu && diviniteGardee(lu.pnj[0])).toBe(id);
    }
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : chaque divinité offerte fait une fiche, au Niveau 1 et au Niveau 2, et se relit telle que choisie, au brouillon comme au document (#7519)', (_c, { espece, carriere }) => {
    const vide = personnageDuProfil(profilsDuBestiaire()[0].id);
    const ecarts: string[] = [];
    for (const { id } of divinitesOffertes(carriere, espece)) for (const niveau of [1, 2]) {
      const suivi = suiviNeuf(espece, carriere, GRAINES[0], id);
      const lu = lireLeDocument(ecrireLeDocument([{ entite: faconPJ(vide, suivi, { [carriere]: niveau }), ...suivi }], []));
      const relue = 'pnj' in lu ? diviniteGardee(lu.pnj[0]) : undefined;
      if (diviniteDuSuivi(suivi) !== id || relue !== id) ecarts.push(`${id}, Niveau ${niveau} : suivi ${diviniteDuSuivi(suivi)}, document ${relue}`);
    }
    expect(ecarts).toEqual([]);
  });

  it('d’un aspect à son dieu et retour, la fiche d’un personnage déjà créé suit, Invocation seule changée ; une divinité que son Talent de carrière dément ne se relit pas (#7519)', () => {
    const vide = personnageDuProfil(profilsDuBestiaire()[0].id);
    const paires = AUX_DIEUX.flatMap((x) => divinitesOffertes(x.carriere, x.espece).flatMap(({ id }) => (dieuDe(id) === id ? [] : [{ ...x, aspect: id, dieu: dieuDe(id) }])));
    expect(paires.length).toBeGreaterThan(0);
    const invoquees = new Set<string | undefined>();
    for (const { espece, carriere, aspect, dieu } of paires) {
      const [a, d] = [aspect, dieu].map((x) => suiviNeuf(espece, carriere, GRAINES[0], x));
      expect(suiviALaDivinite(a.brouillon, dieu), `${aspect} vers ${dieu}`).toEqual(d);
      expect(suiviALaDivinite(d.brouillon, aspect), `${dieu} vers ${aspect}`).toEqual(a);
      for (const [de, vers, divinite] of [[a, d, dieu], [d, a, aspect]] as const) {
        const [avant, apres] = [de, vers].map((s) => faconPJ(vide, s, { [carriere]: 3 }));
        const tries = (l: readonly unknown[]) => l.map((x) => JSON.stringify(x)).sort();
        const suivie = selonLeBrouillon(avant, de, vers).heros!;
        expect(tries(suivie.talents), `${carriere}, vers ${divinite}`).toEqual(tries(apres.heros!.talents));
        expect(tries(suivie.spells), `${carriere}, vers ${divinite}`).toEqual(tries(apres.heros!.spells));
        const specs = (id: string) => suivie.talents.flatMap((t) => (t.id === id ? [t.spec] : []));
        expect(specs('beni').filter((s) => s !== dieu), `${carriere}, vers ${divinite}`).toEqual([]);
        expect(specs('invocation').filter((s) => s !== divinite), `${carriere}, vers ${divinite}`).toEqual([]);
        specs('invocation').forEach((s) => invoquees.add(s));
      }
      const autre = divinitesOffertes(carriere, espece).find((x) => x.id !== dieu && dieuDe(x.id) === x.id)!.id;
      expect(diviniteDuSuivi({ brouillon: { ...a.brouillon, careerTalent: { id: 'beni', spec: autre } }, divinite: aspect })).toBe(autre);
    }
    for (const { aspect, dieu } of paires) expect([...invoquees]).toEqual(expect.arrayContaining([aspect, dieu]));
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : un dieu qu’elle n’offre pas est ignoré sans lever, un des siens est tenu', (_c, { espece, carriere }) => {
    const { brouillon } = suiviNeuf(espece, carriere, GRAINES[0]);
    const offerts = divinitesOffertes(carriere, espece).map((d) => d.id);
    expect(offerts).toContain(diviniteDuSuivi(suiviALaDivinite(brouillon, 'dieu-hors-de-la-carriere')));
  });

  it('la page offre le champ Dieu à cadenas : choisi, il fait la fiche ; figé, « Un autre » le garde, et le cadenas reste au personnage neuf', () => {
    const { espece, carriere } = AUX_DIEUX[0];
    const [, dieu] = divinitesOffertes(carriere, espece);
    let graine = 1;
    const racine = page(undefined, () => graine++);
    presser(racine, 'auHasard');
    presser(racine, 'mode', 'heros');
    choisir(racine, 'espece', espece);
    choisir(racine, 'carriere', carriere);
    presser(racine, 'cadenas', 'carriere');
    presser(racine, 'onglet', 'magie');
    choisir(racine, 'dieu', dieu.id);
    const { entite, brouillon } = chargerLePnjEnCours().pnj!;
    expect(entite.heros).toEqual(faconPJ(entite, brouillonSuiviNeuf(espece, carriere, brouillon!.seed, IMPORTANT, dieu.id), { [carriere]: 1 }).heros);
    presser(racine, 'cadenas', 'dieu');
    for (let k = 0; k < 3; k++) {
      presser(racine, 'unAutre');
      expect(diviniteGardee(chargerLePnjEnCours().pnj), `tirage ${k}`).toBe(dieu.id);
    }
    expect(chargerLePnjEnCours().pnj?.cadenas).toEqual(['carriere', 'dieu']);
  });
});
