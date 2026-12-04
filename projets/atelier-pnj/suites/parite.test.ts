// @vitest-environment jsdom
/** La parité de l'Atelier des PNJ avec sa v1, onglets Profil, Caractéristiques, Talents et traits : le nom fixé de la
 *  page au combat, l'apparence tirée dans l'encadré, la grille des Caractéristiques et les Blessures calculées, les
 *  Augm. d'une Compétence hors statbloc, les talents de carrière pris d'une puce ou tous. MyEdO/game#5815 */
import { beforeEach, describe, expect, it } from 'vitest';
import { careersForSpecies, entreeDe, especesOffertes, newDraft, refKey } from '../../../src/noyau';
import { jouerLaRencontre, profilsDuBestiaire } from '../atelier';
import { cat, choisir, cocher, ecrite, ficheDuNoyau, gardes, page, presser } from './page.testkit';

const profils = profilsDuBestiaire();
/** Un profil du bestiaire d'individu anonyme d'une espèce ouverte à des carrières, cette espèce, sa première carrière. */
const [profilDEspece, espece] = profils.flatMap((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar === cle);
  return sp && careersForSpecies(sp, false, cat).length ? [[p.id, sp] as const] : [];
})[0];
const carriere = careersForSpecies(espece, false, cat)[0].id;
/** Un profil du bestiaire qui imprime au moins une Compétence. */
const profilACompetences = profils.find((p) => (entreeDe('creatures', p.id, cat)?.skills.length ?? 0) > 0)!.id;

/** Le nom que montre l'encadré. */
const nomMontre = (racine: HTMLElement) => racine.querySelector('.atelier-corps .fiche [data-primitive="nom"]')!.textContent;
/** Le champ de la saisie de geste `a` et de clé `k`, sous l'onglet `onglet`. */
function champ(racine: HTMLElement, onglet: string, a: string, k: string): HTMLInputElement {
  presser(racine, 'onglet', onglet);
  return racine.querySelector<HTMLInputElement>(`[data-a="${a}"][data-k="${k}"]`)!;
}
/** Saisit `valeur` dans `el` et le quitte. */
function saisir(el: HTMLInputElement, valeur: string): void {
  el.value = valeur;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

beforeEach(() => localStorage.clear());

describe('Identité', () => {
  it('le nom que montre la page est fixé en le gardant : le même dans Mes PNJ et au combat (B3)', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const nom = nomMontre(racine);
    presser(racine, 'garder');
    const [garde] = gardes();
    expect(garde.entite.label).toBe(nom);
    expect(racine.querySelector('.mes-pnj .garde')!.textContent).toContain(nom);
    const issue = jouerLaRencontre({ allies: [garde.entite], ennemis: [{ ...garde.entite, id: `${garde.entite.id}-adverse` }] }, 1);
    expect(issue.combattants.map((c) => c.label)).toEqual([nom, nom]);
  }, 60_000);

  it('« Tirer » le nom l’écrit à l’entité ; le genre retire le nom fixé', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'tirerNom');
    const nom = racine.querySelector<HTMLInputElement>('[data-a="nom"]')!.value;
    expect(nom).not.toBe('');
    expect(nomMontre(racine)).toBe(nom);
    presser(racine, 'sexe', 'F');
    expect(racine.querySelector<HTMLInputElement>('[data-a="nom"]')!.value).toBe('');
    expect(ecrite(racine).appearance?.sex).toBe('F');
  });

  it('l’apparence tirée par le noyau va dans l’encadré, corrigible, et se garde avec la description', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'tirerApparence');
    const apparence = racine.querySelector<HTMLInputElement>('[data-a="apparence"]')!.value;
    expect(apparence).toMatch(/ans, \d+ cm, yeux .+, cheveux .+/);
    expect(racine.querySelector('.atelier-corps .fiche [data-section="apparence"]')!.textContent).toBe(apparence);
    choisir(racine, 'apparence', 'Borgne, 40 ans');
    choisir(racine, 'description', 'Accroche de test');
    expect(racine.querySelector('.atelier-corps .fiche [data-section="apparence"]')!.textContent).toBe('Borgne, 40 ans');
    expect(racine.querySelector('.atelier-corps .fiche [data-section="description"]')!.textContent).toBe('Accroche de test');
    cocher(racine, 'apparenceDansLEncadre', false);
    expect(racine.querySelector('.atelier-corps .fiche [data-section="apparence"]')).toBeNull();
    presser(racine, 'garder');
    expect(gardes()[0]).toMatchObject({ apparence: 'Borgne, 40 ans', description: 'Accroche de test' });
  });
});

describe('Caractéristiques', () => {
  it('la grille Profil / Augm. / Modif. / Total d’un PNJ de carrière : Total effectif de la fiche, Augm. de la carrière', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', espece.id);
    choisir(racine, 'carriere', carriere);
    presser(racine, 'onglet', 'caracteristiques');
    const rangee = (titre: string) => [...racine.querySelectorAll('.grille-des-caracteristiques tr')].find((tr) => tr.querySelector('th')?.textContent === titre)!;
    const cellules = (titre: string) => [...rangee(titre).querySelectorAll('td')].slice(1, -1).map((td) => td.textContent);
    const f = ficheDuNoyau(ecrite(racine));
    expect(cellules('Total')).toEqual(f.caracteristiques.map((x) => String(x.valeur)));
    expect(cellules('Augm.').filter((x) => x === '+5').length).toBeGreaterThan(0);
    expect(racine.querySelectorAll('.grille-des-caracteristiques th[title$="(de carrière)"]').length).toBe(cellules('Augm.').filter((x) => x === '+5').length);
  });

  it('« Blessures calculées » d’un statbloc retire les Blessures saisies, que le noyau calcule ; décochée, les saisit à cette valeur', () => {
    const racine = page();
    choisir(racine, 'profil', profilACompetences);
    presser(racine, 'mode', 'statbloc');
    cocher(racine, 'blessuresCalculees', true);
    const calcule = ecrite(racine);
    expect(calcule.statblock!.char.B).toBeUndefined();
    const total = [...racine.querySelectorAll('.grille-des-caracteristiques tr')].find((tr) => tr.querySelector('th')?.textContent === 'Total')!.querySelectorAll('td');
    expect(total[total.length - 1].textContent).toBe(String(ficheDuNoyau(calcule).blessures[1]));
    cocher(racine, 'blessuresCalculees', false);
    expect(ecrite(racine).statblock!.char.B).toBe(ficheDuNoyau(calcule).blessures[1]);
  });

  it('façon PJ : l’Augm. saisie d’une Caractéristique s’écrit à la fiche de héros', () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    const k = 'force';
    const el = champ(racine, 'caracteristiques', 'augmCar', k);
    const total = () => Number(racine.querySelector(`[data-a="augmCar"][data-k="${k}"]`)!.closest('table')!.querySelectorAll('tr')[4].querySelectorAll('td')[1 + 2].textContent);
    const avant = total();
    saisir(el, String(Number(el.value) + 3));
    expect(total()).toBe(avant + 3);
    expect(ficheDuNoyau(ecrite(racine)).caracteristiques.find((x) => x.cle === k)!.valeur).toBe(avant + 3);
  });
});

describe('Compétences et Talents hors statbloc', () => {
  it('l’Augm. d’une Compétence d’un profil du bestiaire s’écrit en Compétence d’auteur, une seule fois à la fiche', () => {
    const racine = page();
    choisir(racine, 'profil', profilACompetences);
    const [premiere] = ficheDuNoyau(ecrite(racine)).competences;
    const cle = premiere.spec ? `${premiere.id}|${premiere.spec}` : premiere.id;
    saisir(champ(racine, 'caracteristiques', 'augmComp', cle), String(premiere.avances + 5));
    const ent = ecrite(racine);
    expect(ent.combat?.skills).toEqual([{ id: premiere.id, ...(premiere.spec ? { spec: premiere.spec } : {}), value: expect.any(Number) }]);
    const apres = ficheDuNoyau(ent).competences.filter((c) => c.id === premiere.id && c.spec === premiere.spec);
    expect(apres.map((c) => [c.avances, c.valeur])).toEqual([[premiere.avances + 5, premiere.valeur + 5]]);
    const ligne = racine.querySelector(`[data-a="augmComp"][data-k="${cle}"]`)!.closest('.competence')!;
    expect(ligne.querySelector('.total')!.textContent).toBe(String(premiere.valeur + 5));
  });

  it('un talent de carrière non pris s’ajoute d’une puce, choisi au parcours ; « Tous » les choisit tous', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', espece.id);
    choisir(racine, 'carriere', carriere);
    presser(racine, 'onglet', 'talents');
    const puce = racine.querySelector<HTMLElement>('[data-a="talentDeCarriere"]')!;
    const cle = puce.dataset.k!;
    puce.click();
    const ent = ecrite(racine);
    expect(ent.talentsDeCarriere?.[carriere]?.map((r) => refKey(r.id, r.spec))).toEqual([cle]);
    expect(ficheDuNoyau(ent).talents.length).toBeGreaterThan(0);
    expect(racine.querySelector(`[data-a="talentDeCarriere"][data-k="${cle}"]`)).toBeNull();
    presser(racine, 'talentsDeCarriere', 'tous');
    expect(racine.querySelector('[data-a="talentDeCarriere"]')).toBeNull();
  });
});
