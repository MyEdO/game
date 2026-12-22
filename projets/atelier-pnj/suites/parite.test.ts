// @vitest-environment jsdom
/** La parité de l'Atelier des PNJ avec sa v1, onglets Profil, Caractéristiques, Talents et traits : le nom fixé de la
 *  page au combat, l'apparence tirée dans l'encadré, la grille des Caractéristiques et les Blessures calculées, les
 *  Augm. d'une Compétence hors statbloc, les talents de carrière pris d'une puce ou tous. MyEdO/game#5815 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, levelsForCareer, libelleDuStatut, refKey } from '../../../src/noyau';
import {
  accrocheDuProfil,
  auRangDuTalent,
  avecLeTrait,
  brouillonDuPJ,
  carrieresOuvertes,
  catalogue,
  especesDeCreation,
  especesDuProfil,
  libelleDe,
  ouvrirLaRencontre,
  personnageDuProfil,
  sortsDuPersonnage,
  specialisationsDe,
  talentsDEspece,
  traitsAProposer,
  type SceneEntity,
} from '../atelier';
import { choisir, cles, cocher, ecrite, ficheDuNoyau, gardes, page, presser, rencontreComposee } from './page.testkit';
import { AUCUN_PROFIL } from '../listes';
import { CLE_DU_STOCKAGE } from '../mesPnj';
import { poserLeDataset } from '../../../src/data/datasetDeTest.testkit';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue } from '../../../src/data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base' as const, page: 1 };
const idDEspece = (id: string) => idDeFixtureSousCatalogue('species', id, undefined, catalogueDeTest({}));
const ESPECE = idDEspece('espece-de-la-fixture');
const AUTRE_ESPECE = idDEspece('autre-espece-de-la-fixture');
const RACE = idDeFixtureSousCatalogue('race', 'race-de-la-fixture', undefined, catalogueDeTest({}));
const COLONNE = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-de-la-fixture', 'colonne', catalogueDeTest({}));
const CHAR = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const carriere = idDeFixtureSousCatalogue('career', 'carriere-de-la-fixture', undefined, catalogueDeTest({}));
/** Un profil de l'espèce `ESPECE`, ouverte à la carrière `carriere`. */
const profilDEspece = 'profil-d-espece';
/** Un profil qui imprime une Compétence. */
const profilACompetences = 'profil-a-competences';
/** Un profil qui imprime un Trait facultatif. */
const profilAFacultatifs = 'profil-a-facultatifs';
/** Un profil qui porte une description. */
const profilDecrit = 'profil-decrit';
/** Un profil de la race `RACE`, celle de deux espèces. */
const profilDeRace = 'profil-de-race';
/** Un profil du bestiaire de fixture, d'id `id`, à l'apparence de l'espèce ou de la race `espece`. */
const profilDeFixture = (id: string, espece: typeof ESPECE | typeof RACE = ESPECE) => ({
  id, type: 'creatures' as const, label: `Profil ${id}`, title: null, folder: null, source, appearance: { species: espece },
  char: { M: 4, ...CHAR, B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
});
poserLeDataset('races', (livre) => [...livre, documentDeRaceDeTest(RACE, source)]);
poserLeDataset('carrieresAleatoires', (livre) => [...livre, {
  id: COLONNE, type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la fixture', source, die: { n: 1, sides: 1 }, entries: [],
}]);
poserLeDataset('planDeBestiaire', (livre) => [...livre,
  { id: RACE, type: 'planDeBestiaire', label: 'Espèce de la fixture', omis: 'fixture', localisations: 'humanoide', source }]);
poserLeDataset('species', (livre) => [...livre, ...[ESPECE, AUTRE_ESPECE].map((id) => ({
  id, type: 'species' as const, label: `Espèce ${id}`, refChar: RACE, refCareer: COLONNE, movement: 4,
  fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR, skills: [], talents: [], source, grantGroups: [],
}))]);
poserLeDataset('careers', (livre) => [...livre, { id: carriere, type: 'careers', label: 'Carrière de la fixture', class: { id: 'citadins' }, races: [RACE], source }]);
poserLeDataset('careerLevels', (livre) => [...livre, ...[1, 2, 3, 4].map((level) => ({
  id: `${carriere}-${level}`, type: 'careerLevels' as const, label: `Niveau ${level} de la fixture`, career: { id: carriere }, level,
  skills: [{ id: 'charme' as const }, { id: 'calme' as const }], gain: { id: 'charme' as const }, talents: [{ id: 'affable' as const }, { id: 'sociable' as const }], trappings: [],
  characteristics: ['force' as const], status: { tier: 'bronze' as const, standing: level }, source,
}))]);
poserLeDataset('creatures', (livre) => [...livre,
  profilDeFixture(profilDEspece),
  { ...profilDeFixture(profilACompetences), skills: [{ id: 'charme', value: 40 }] },
  { ...profilDeFixture(profilAFacultatifs), optionals: [{ id: 'armure', value: 2 }] },
  { ...profilDeFixture(profilDecrit), desc: `Une *accroche* de fixture${', qui se prolonge'.repeat(20)}.\n\nUn second paragraphe.` },
  profilDeFixture(profilDeRace, RACE),
]);

/** Le nom que montre l'encadré. */
const nomMontre = (racine: HTMLElement) => racine.querySelector('.atelier-corps .fiche [data-primitive="nom"]')!.textContent;
/** Le champ de la saisie de geste `a` et de clé `k`, sous l'onglet `onglet`. */
function champ(racine: HTMLElement, onglet: string, a: string, k: string): HTMLInputElement {
  presser(racine, 'onglet', onglet);
  return racine.querySelector<HTMLInputElement>(`[data-a="${a}"][data-k="${k}"]`)!;
}
/** Les cellules de la rangée `titre` de la grille des Caractéristiques, de ses deux moitiés, de M à B. */
const cellulesDeLaGrille = (racine: HTMLElement, titre: string): HTMLTableCellElement[] =>
  [...racine.querySelectorAll('.grille-des-caracteristiques tr')].filter((tr) => tr.querySelector('th')?.textContent === titre).flatMap((tr) => [...tr.querySelectorAll('td')]);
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
    presser(racine, 'voirMesPnj');
    expect(racine.querySelector('.mes-pnj .garde')!.textContent).toContain(nom);
    const r = rencontreComposee('Duel', [[garde.entite, 'allie'], [{ ...garde.entite, id: `${garde.entite.id}-adverse` }, 'ennemi']]);
    const { partie } = ouvrirLaRencontre(r.scene, r.combat!, 1, false);
    try {
      expect(partie.partie.etat().battle!.combatants.map((c) => c.label)).toEqual([nom, nom]);
    } finally {
      partie.partie.fermer();
    }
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
    choisir(racine, 'espece', ESPECE);
    choisir(racine, 'carriere', carriere);
    presser(racine, 'onglet', 'caracteristiques');
    const cellules = (titre: string) => cellulesDeLaGrille(racine, titre).slice(1, -1).map((td) => td.querySelector('input')?.value ?? td.textContent);
    const f = ficheDuNoyau(ecrite(racine));
    expect(cellules('Total')).toEqual(f.caracteristiques.map((x) => String(x.valeur)));
    expect(cellules('Augm.').filter((x) => x === '5').length).toBeGreaterThan(0);
    expect(racine.querySelectorAll('.grille-des-caracteristiques th[data-bulle$="(de carrière)"]').length).toBe(cellules('Augm.').filter((x) => x === '5').length);
  });

  it('« Blessures calculées » d’un statbloc retire les Blessures saisies, que le noyau calcule ; décochée, les saisit à cette valeur', () => {
    const racine = page();
    choisir(racine, 'profil', profilACompetences);
    presser(racine, 'mode', 'statbloc');
    cocher(racine, 'blessuresCalculees', true);
    const calcule = ecrite(racine);
    expect(calcule.statblock!.char.B).toBeUndefined();
    const total = cellulesDeLaGrille(racine, 'Total');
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
    const ligne = racine.querySelector(`[data-a="augmComp"][data-k="${cle}"]`)!.closest('[data-primitive="ligneDeListe"]')!;
    expect(ligne.querySelector('.total')!.textContent).toBe(String(premiere.valeur + 5));
  });

  it('un talent de carrière non pris s’ajoute d’une puce, choisi au parcours ; « Tous » les choisit tous', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', ESPECE);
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

describe('Traits, Talents et Augm. de Caractéristique d’un profil du bestiaire', () => {
  it('le rang d’un Talent d’auteur ne dépasse jamais son Maxi (LDB 10 l.18)', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const id = cles(racine, 'ajouterTalent').find((k) => !specialisationsDe('talents', k) && typeof entreeDe('talents', k, catalogue())?.max === 'number')!;
    const max = entreeDe('talents', id, catalogue())!.max as number;
    const ent = auRangDuTalent(personnageDuProfil(profilDEspece), { id }, max + 2);
    expect(ent.combat?.talents).toEqual([max > 1 ? { id, times: max } : { id }]);
  });

  it('une puce Facultatif ou Standard pose le Trait en option (`combat.optionals`), sa Précision et son Indice saisis, retirable', () => {
    const racine = page();
    choisir(racine, 'profil', profilAFacultatifs);
    presser(racine, 'onglet', 'talents');
    presser(racine, 'traitFacultatif');
    const [pose] = ecrite(racine).combat!.optionals!;
    expect(ficheDuNoyau(ecrite(racine)).traits.length).toBeGreaterThan(0);
    const standard = racine.querySelector<HTMLElement>('[data-a="traitStandard"]')!;
    const id = standard.dataset.k!;
    standard.click();
    expect(ecrite(racine).combat!.optionals).toEqual([pose, { id }]);
    saisir(racine.querySelectorAll<HTMLInputElement>('[data-a="champDuTrait"][data-champ="value"]')[1], '3');
    expect(ecrite(racine).combat!.optionals![1]).toEqual({ id, value: 3 });
    racine.querySelectorAll<HTMLElement>('[data-a="retirerTrait"]')[0].click();
    expect(ecrite(racine).combat!.optionals).toEqual([{ id, value: 3 }]);
  });

  it('un Talent ajouté hors carrière s’écrit en Talent d’auteur (`combat.talents`) ; le rajouter augmente son rang', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const imprimes = new Set(entreeDe('creatures', profilDEspece, catalogue())!.talents.map((t) => t.id));
    const talent = cles(racine, 'ajouterTalent').find((k) => !imprimes.has(k))!;
    choisir(racine, 'ajouterTalent', talent);
    choisir(racine, 'ajouterTalent', talent);
    const ent = ecrite(racine);
    expect(ent.combat?.talents).toEqual([{ id: talent, times: 2 }]);
    expect(racine.querySelector(`[data-a="rangTalent"][data-k="${talent}"]`)!.closest('.talents-du-pnj [data-primitive="ligneDeListe"]')).not.toBeNull();
    expect(ficheDuNoyau(ent).talents.find((x) => x.fois === 2)).toBeDefined();
  });

  it('l’Augm. d’une Caractéristique d’un profil du bestiaire s’écrit en Augmentation d’auteur (`combat.charAdvances`)', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const k = 'force';
    const avant = ficheDuNoyau(ecrite(racine)).caracteristiques.find((x) => x.cle === k)!.valeur;
    const el = champ(racine, 'caracteristiques', 'augmCar', k);
    saisir(el, String(Number(el.value) + 5));
    const ent = ecrite(racine);
    expect(ent.combat?.charAdvances).toEqual({ [k]: 5 });
    expect(ficheDuNoyau(ent).caracteristiques.find((x) => x.cle === k)!.valeur).toBe(avant + 5);
  });
});

describe('Spécialisations et sorts d’un Talent de magie', () => {
  it('une Compétence ou un Talent ajouté prend une spécialisation de sa liste, ou une autre saisie, puis en change', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'onglet', 'caracteristiques');
    const competence = cles(racine, 'ajouterComp').find((k) => specialisationsDe('skills', k)?.length)!;
    choisir(racine, 'ajouterComp', competence);
    const [connue] = specialisationsDe('skills', competence)!;
    choisir(racine, 'specialiserLAjout', connue.id, { sorte: 'skills' });
    expect(ecrite(racine).combat!.skills).toContainEqual(expect.objectContaining({ id: competence, spec: connue.id }));
    choisir(racine, 'specialisation', 'Spécialisation de test', { sorte: 'skills' });
    expect(ecrite(racine).combat!.skills!.filter((s) => s.id === competence).map((s) => s.spec)).toEqual(['Spécialisation de test']);
    presser(racine, 'onglet', 'talents');
    const talent = cles(racine, 'ajouterTalent').find((k) => specialisationsDe('talents', k)?.length)!;
    choisir(racine, 'ajouterTalent', talent);
    choisir(racine, 'specialiserLAjout', 'Utilisation de test', { sorte: 'talents' });
    expect(ecrite(racine).combat!.talents).toContainEqual({ id: talent, spec: 'Utilisation de test' });
  });

  it('un Talent de magie ajouté ouvre au PNJ la liste de ses sorts', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'onglet', 'talents');
    const base = personnageDuProfil(profilDEspece);
    const reserves = (ent: SceneEntity) => sortsDuPersonnage(ent).listes.filter((l) => l.reserve.length).length;
    const talent = cles(racine, 'ajouterTalent').find((k) => !specialisationsDe('talents', k) && reserves(auRangDuTalent(base, { id: k }, 1)) > reserves(base))!;
    choisir(racine, 'ajouterTalent', talent);
    presser(racine, 'onglet', 'magie');
    expect(racine.querySelectorAll('details.reserve').length).toBeGreaterThan(reserves(base));
  });
});

describe('Façon PJ : Compétences et Talents d’espèce', () => {
  /** Une espèce de création dont les Talents d'espèce offrent un choix « A ou B » et des tirages. */
  const especeAChoix = especesDeCreation().find((sp) => {
    const { auChoix, tires } = talentsDEspece(brouillonDuPJ(sp.id, carrieresOuvertes(sp.id, false)[0].id, 0));
    return auChoix.length && tires.length;
  })!.id;
  const puces = (racine: HTMLElement) => [...racine.querySelectorAll<HTMLButtonElement>('[data-a="palierDEspece"]')];

  it('une puce de Compétence d’espèce passe au palier suivant que les quotas admettent (0, +5, +3) ; la fiche suit la répartition soldée', () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    presser(racine, 'onglet', 'caracteristiques');
    /** Les Augm. que la page montre de la Compétence `nom`, 0 si sa fiche ne la porte pas. */
    const augm = (nom: string) => Number([...racine.querySelectorAll('.competences-du-pnj [data-primitive="ligneDeListe"]')].find((r) => r.querySelector('.n')!.textContent!.replace('*', '') === nom)?.querySelector<HTMLInputElement>('[data-a="augmComp"]')!.value ?? 0);
    const sansSpec = puces(racine).filter((b) => !b.textContent!.includes('('));
    const cinq = sansSpec.find((b) => b.textContent!.endsWith(' +5'))!;
    const nomCinq = cinq.textContent!.slice(0, -' +5'.length);
    const avantCinq = augm(nomCinq);
    cinq.click();
    expect(racine.querySelector('.competences-d-espece .message')).not.toBeNull();
    expect(augm(nomCinq)).toBe(avantCinq);
    const zero = puces(racine).filter((b) => !b.textContent!.includes('(')).find((b) => !b.textContent!.includes(' +') && !b.disabled && b.textContent !== nomCinq)!;
    const nomZero = zero.textContent!;
    const avantZero = augm(nomZero);
    zero.click();
    expect(racine.querySelector('.competences-d-espece .message')).toBeNull();
    expect([augm(nomCinq), augm(nomZero)]).toEqual([avantCinq - 5, avantZero + 5]);
    expect(ficheDuNoyau(ecrite(racine)).competences.find((x) => x.libelle === nomZero)!.avances).toBe(avantZero + 5);
  });

  it('un Talent d’espèce « A ou B » se choisit, les Talents tirés se relancent ; la fiche suit', () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    choisir(racine, 'espece', especeAChoix);
    presser(racine, 'onglet', 'talents');
    const talents = () => [...racine.querySelectorAll('.talents-du-pnj [data-primitive="ligneDeListe"] > .n')].map((x) => x.textContent);
    const avant = talents();
    racine.querySelector<HTMLButtonElement>('[data-a="talentDEspece"][aria-pressed="false"]')!.click();
    expect(talents()).not.toEqual(avant);
    const tires = () => [...racine.querySelectorAll('.talents-d-espece .tire span')].map((x) => x.textContent);
    const tiresAvant = tires();
    const fiche = talents();
    presser(racine, 'relancerLesTalentsDEspece');
    expect(tires()).not.toEqual(tiresAvant);
    expect(talents()).not.toEqual(fiche);
  });

  /** Un PNJ façon PJ de l'espèce à choix, son Talent « A ou B » changé et ses Talents tirés relancés. */
  function pnjFaconPJ(): HTMLElement {
    const racine = page();
    presser(racine, 'mode', 'heros');
    choisir(racine, 'espece', especeAChoix);
    presser(racine, 'onglet', 'talents');
    racine.querySelector<HTMLButtonElement>('[data-a="talentDEspece"][aria-pressed="false"]')!.click();
    presser(racine, 'relancerLesTalentsDEspece');
    return racine;
  }
  /** Ce que montrent les blocs de Talents d'espèce et les Talents de la fiche. */
  const espece = (racine: HTMLElement) => [
    racine.querySelector('.talents-d-espece')?.textContent,
    [...racine.querySelectorAll('[data-a="talentDEspece"][aria-pressed="true"]')].map((b) => b.textContent),
    [...racine.querySelectorAll('.talents-du-pnj [data-primitive="ligneDeListe"] > .n')].map((x) => x.textContent),
  ];

  it('« Garder » un PNJ façon PJ déjà gardé en garde un autre, de même fiche, sans la tirer de nouveau', () => {
    const racine = pnjFaconPJ();
    const montre = espece(racine);
    presser(racine, 'garder');
    presser(racine, 'garder');
    const [premier, second] = gardes();
    expect(second.entite.id).not.toBe(premier.entite.id);
    expect(second.entite.heros).toEqual(premier.entite.heros);
    expect(espece(racine)).toEqual(montre);
  });

  it('un PNJ façon PJ rouvert de Mes PNJ, même rechargé, retrouve le brouillon que sa fiche suit', () => {
    let racine = pnjFaconPJ();
    const montre = espece(racine);
    presser(racine, 'garder');
    racine = page(localStorage.getItem(CLE_DU_STOCKAGE)!);
    presser(racine, 'ouvrir');
    presser(racine, 'onglet', 'talents');
    expect(espece(racine)).toEqual(montre);
    racine.querySelector<HTMLButtonElement>('[data-a="talentDEspece"][aria-pressed="false"]')!.click();
    expect(espece(racine)[2]).not.toEqual(montre[2]);
  });
});

describe('Profil, identité et sources des Modif.', () => {
  const sousTitreMontre = (racine: HTMLElement) => racine.querySelector('.atelier-corps .fiche [data-primitive="sousTitre"]')?.textContent;

  it('« Aucun » ouvre un statbloc vide, hors du bestiaire, qui se rend en fiche', () => {
    const racine = page();
    expect(cles(racine, 'profil')).toContain(AUCUN_PROFIL);
    choisir(racine, 'profil', AUCUN_PROFIL);
    const ent = ecrite(racine);
    expect([ent.creature, ent.statblock]).toEqual([undefined, { type: 'statblock', label: 'PNJ', char: {} }]);
    expect(ficheDuNoyau(ent).nom).toBe('PNJ');
  });

  it('l’accroche du profil choisi se lit sous son menu, complète en infobulle', () => {
    const racine = page();
    choisir(racine, 'profil', profilDecrit);
    const accroche = racine.querySelector<HTMLElement>('.accroche')!;
    expect(accroche.dataset.bulle).toBe(accrocheDuProfil(profilDecrit));
    expect(accrocheDuProfil(profilDecrit)!.startsWith(accroche.textContent!.replace(/…$/, '').trimEnd())).toBe(true);
  });

  it('le Peuple d’un profil pose l’espèce de son apparence, dont il tire son nom', () => {
    const racine = page();
    choisir(racine, 'profil', profilDeRace);
    const [, autre] = especesDuProfil(personnageDuProfil(profilDeRace));
    choisir(racine, 'peuple', autre.id);
    expect(ecrite(racine).appearance?.species).toBe(autre.id);
  });

  it('le sous-titre est rempli d’office (Niveau, carrière, Statut) ; écrit, l’encadré et Mes PNJ le gardent', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', ESPECE);
    choisir(racine, 'carriere', carriere);
    const niveau = levelsForCareer(carriere, catalogue())[0];
    expect(sousTitreMontre(racine)).toContain(`${niveau.label} (`);
    expect(sousTitreMontre(racine)!.endsWith(`— ${libelleDuStatut(niveau.status)}`)).toBe(true);
    choisir(racine, 'sousTitre', 'Sous-titre de test');
    expect(sousTitreMontre(racine)).toBe('Sous-titre de test');
    presser(racine, 'garder');
    expect(gardes()[0].sousTitre).toBe('Sous-titre de test');
  });

  it('le récapitulatif d’un PNJ de carrière donne chaque Niveau de sa carrière jusqu’à celui atteint', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', ESPECE);
    choisir(racine, 'carriere', carriere);
    choisir(racine, 'niveau', '2');
    const niveaux = levelsForCareer(carriere, catalogue());
    const titres = [...racine.querySelectorAll('.recapitulatif .niveau > .rub')].map((x) => x.textContent!);
    expect(titres).toHaveLength(2);
    niveaux.slice(0, 2).forEach((n, k) => expect(titres[k]).toContain(n.label));
  });

  it('« Varier au hasard » refait le tirage du profil, que la grille montre ; « Revenir au profil du livre » le défait', () => {
    let graine = 0;
    const racine = page(undefined, () => (graine += 1));
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'onglet', 'caracteristiques');
    const profilMontre = () => cellulesDeLaGrille(racine, 'Profil').map((td) => td.textContent);
    const duLivre = profilMontre();
    presser(racine, 'varier');
    const premier = profilMontre();
    presser(racine, 'varier');
    expect(profilMontre()).not.toEqual(premier);
    expect(premier).not.toEqual(duLivre);
    presser(racine, 'revenir');
    expect(profilMontre()).toEqual(duLivre);
  });

  it('« Modif. » nomme chaque source d’un modificateur de Caractéristique : une mutation', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const mutation = cles(racine, 'ajouterTenu', 'mutation').find((id) => entreeDe('mutations', id, catalogue())?.passive?.some((o) => o.op === 'charMod'))!;
    choisir(racine, 'ajouterTenu', mutation, { sorte: 'mutation' });
    presser(racine, 'onglet', 'caracteristiques');
    expect(racine.querySelector('.sources-des-modif')!.textContent).toContain(libelleDe('mutations', mutation));
  });
});

describe('Facultatifs proposés au profil (#6006)', () => {
  const PROFIL = 'gor-de-la-fixture-6006';
  poserLeDataset('creatures', (livre) => [...livre, { ...profilDeFixture(PROFIL), traits: [{ id: 'armure', value: 1 }], optionals: [{ id: 'armure', value: 2 }] }]);
  const proposes = (ent: SceneEntity) => traitsAProposer(ent).facultatifs.map((f) => f.pose);

  it('un Trait au profil n’écarte pas le même Trait d’une autre valeur ; un Facultatif posé à l’identique ne l’est plus', () => {
    const ent = personnageDuProfil(PROFIL);
    expect(proposes(ent)).toEqual([{ id: 'armure', value: 2 }]);
    expect(proposes(avecLeTrait(ent, { id: 'armure', value: 2 }))).toEqual([]);
  });
});
