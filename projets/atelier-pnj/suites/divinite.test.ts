// @vitest-environment jsdom
/** Le champ Dieu (Béni, Invocation) d'un PNJ créé façon PJ : ses options celles de la carrière (`divinitesOffertes`),
 *  sa valeur portée par le Talent de carrière de Prière, sinon suivie par la fiche ; figée par son cadenas, sinon tirée
 *  par la graine de l'atelier, et gardée avec le PNJ. MyEdO/game#6622 */
import { describe, expect, it } from 'vitest';
import { careersForSpecies, especesOffertes, newDraft } from '../../../src/noyau';
import {
  brouillonSuiviNeuf,
  carrieresOuvertes,
  divinitesOffertes,
  diviniteDuSuivi,
  faconPJ,
  personnageDuProfil,
  profilsDuBestiaire,
  selonLeBrouillon,
  suiviALaDivinite,
  tirageDuHasard,
} from '../atelier';
import { chargerLePnjEnCours, ecrireLeDocument, lireLeDocument, type PnjGarde } from '../mesPnj';
import { cat, choisir, page, presser } from './page.testkit';

/** Les carrières de création qui offrent un dieu, chacune avec une espèce qui y accède. */
const AUX_DIEUX = especesOffertes(newDraft(0), cat).flatMap((sp) => careersForSpecies(sp, false, cat).map((c) => ({ espece: sp.id, carriere: c.id })))
  .filter(({ carriere }, i, l) => divinitesOffertes(carriere).length > 1 && l.findIndex((x) => x.carriere === carriere) === i);
const GRAINES = [0, 1, 2, 3, 4, 5, 6, 7];
/** La divinité du PNJ gardé `p`, relue de son brouillon (`diviniteDuSuivi`). */
const diviniteGardee = (p: PnjGarde | undefined): string | undefined => (p?.brouillon ? diviniteDuSuivi({ ...p, brouillon: p.brouillon }) : undefined);
const IMPORTANT = { important: true } as const;

/** Les dieux que nomment les Talents de la fiche au Niveau 3 de `carriere` du brouillon suivi neuf de graine `graine`, à
 *  la divinité `divinite`, chacun une fois. */
const dieuxDeLaFiche = (espece: string, carriere: string, graine: number, divinite?: string): string[] => {
  const ent = faconPJ(personnageDuProfil(profilsDuBestiaire()[0].id), brouillonSuiviNeuf(espece, carriere, graine, IMPORTANT, divinite), { [carriere]: 3 });
  const offerts = divinitesOffertes(carriere).map((d) => d.id);
  return [...new Set(ent.heros!.talents.flatMap((t) => (t.spec !== undefined && offerts.includes(t.spec) ? [t.spec] : [])))];
};

describe('la divinité d’un PNJ créé façon PJ', () => {
  it('prémisse : une carrière de création offre plusieurs dieux', () => {
    expect(AUX_DIEUX.length).toBeGreaterThan(0);
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : figée, chaque divinité offerte est celle de la fiche, Talent de carrière ou suivie par le plan', (_c, { espece, carriere }) => {
    const ecarts: string[] = [];
    for (const { id } of divinitesOffertes(carriere)) {
      const suivi = brouillonSuiviNeuf(espece, carriere, GRAINES[0], IMPORTANT, id);
      if (diviniteDuSuivi(suivi) !== id) ecarts.push(`${id} : suivi ${diviniteDuSuivi(suivi)}`);
    }
    expect(ecarts).toEqual([]);
    for (const { id: dieu } of divinitesOffertes(carriere).slice(0, 2)) expect(dieuxDeLaFiche(espece, carriere, GRAINES[0], dieu), dieu).toEqual([dieu]);
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : libre, deux graines tirent deux divinités, au brouillon comme au PNJ au hasard', (_c, { espece, carriere }) => {
    expect(new Set(GRAINES.map((g) => diviniteDuSuivi(brouillonSuiviNeuf(espece, carriere, g, IMPORTANT)))).size).toBeGreaterThan(1);
    expect(new Set(GRAINES.map((g) => tirageDuHasard(g, { espece, carriere }).divinite)).size).toBeGreaterThan(1);
    const [dieu] = divinitesOffertes(carriere);
    expect(GRAINES.map((g) => tirageDuHasard(g, { espece, carriere, divinite: dieu.id }).divinite)).toEqual(GRAINES.map(() => dieu.id));
  });

  it('la fiche suit d’une divinité à l’autre, chacun des deux brouillons sous la sienne (#7427)', () => {
    const vide = personnageDuProfil(profilsDuBestiaire()[0].id);
    const changees = AUX_DIEUX.map(({ espece, carriere }) => {
      const [de, vers] = divinitesOffertes(carriere).map((d) => brouillonSuiviNeuf(espece, carriere, GRAINES[0], IMPORTANT, d.id));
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

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : sur l’id d’aperçu constant, la fiche au Niveau 3 suit sa divinité, Invocation comprise, et plus d’un dieu sort (sonde B)', (_c, { espece, carriere }) => {
    const dieux = GRAINES.map((g) => {
      const dieu = diviniteDuSuivi(brouillonSuiviNeuf(espece, carriere, g, IMPORTANT));
      expect(dieuxDeLaFiche(espece, carriere, g), `graine ${g}`).toEqual([dieu]);
      return dieu;
    });
    expect(new Set(dieux).size).toBeGreaterThan(1);
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : chaque divinité se garde avec le brouillon, à son Talent de carrière ou à part, et se relit', (_c, { espece, carriere }) => {
    for (const { id } of divinitesOffertes(carriere).slice(0, 2)) {
      const suivi = brouillonSuiviNeuf(espece, carriere, GRAINES[0], IMPORTANT, id);
      const lu = lireLeDocument(ecrireLeDocument([{ entite: faconPJ(personnageDuProfil(profilsDuBestiaire()[0].id), suivi, { [carriere]: 1 }), ...suivi }], []));
      expect(lu).toMatchObject({ refus: [], pnj: [JSON.parse(JSON.stringify(suivi))] });
      expect('pnj' in lu && diviniteGardee(lu.pnj[0])).toBe(id);
    }
  });

  it.each(AUX_DIEUX.map((x) => [x.carriere, x] as const))('%s : un dieu qu’elle n’offre pas est ignoré sans lever, un des siens est tenu', (_c, { espece, carriere }) => {
    const { brouillon } = brouillonSuiviNeuf(espece, carriere, GRAINES[0], IMPORTANT);
    const offerts = divinitesOffertes(carriere).map((d) => d.id);
    expect(offerts).toContain(diviniteDuSuivi(suiviALaDivinite(brouillon, 'dieu-hors-de-la-carriere')));
  });

  it('la page offre le champ Dieu à cadenas : choisi, il fait la fiche ; figé, « Un autre » le garde, et le cadenas reste au personnage neuf', () => {
    const { espece, carriere } = AUX_DIEUX[0];
    const [, dieu] = divinitesOffertes(carriere);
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
