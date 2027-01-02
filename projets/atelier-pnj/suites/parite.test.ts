// @vitest-environment jsdom
/** La parité de l'Atelier des PNJ avec sa v1, onglets Profil, Caractéristiques, Talents et traits : le nom fixé de la
 *  page au combat, l'apparence tirée dans l'encadré, la grille des Caractéristiques et les Blessures calculées, les
 *  Augm. d'une Compétence hors statbloc, les talents de carrière pris d'une puce ou tous. MyEdO/game#5815 */
import { levelsForCareer } from '../../../src/data/schemas/catalogue/porteurs';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, libelleDuStatut, makeRNG, refKey } from '../../../src/noyau';
import {
  accrocheDuProfil,
  auRangDuTalent,
  especesDuProfil,
  libelleDe,
  personnageDuProfil,
  specialisationLibre,
  specialisationsDe,
  type SceneEntity,
  catalogue,
} from '../atelier';
import { auxTraitsPrecises, avecLeTrait, traitsAProposer } from '../traits';
import { sortsDuPersonnage } from '../magie';
import { ouvrirLaRencontre } from '../combatDeRencontre';
import {
  choisir,
  cles,
  cocher,
  ecrite,
  ficheDuNoyau,
  galerie,
  garder,
  gardes,
  nomMontre,
  page,
  papier,
  presser,
  rencontreComposee,
  recharger,
} from './page.testkit';
import { AUCUN_PROFIL } from '../listes';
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
/** Un profil qui laisse la Précision d'un Trait au choix. */
const profilAuChoix = 'profil-au-choix';
/** Un profil qui laisse deux Précisions d'un Trait au choix. */
const profilADeuxChoix = 'profil-a-deux-choix';
/** Un profil qui imprime un Talent. */
const profilATalent = 'profil-a-talent';
/** Un profil qui porte une description. */
const profilDecrit = 'profil-decrit';
/** Un profil de la race `RACE`, celle de deux espèces. */
const profilDeRace = 'profil-de-race';
/** Un profil du bestiaire de fixture, d'id `id`, à l'apparence de l'espèce ou de la race `espece`. */
const profilDeFixture = (id: string, espece: typeof ESPECE | typeof RACE = ESPECE) => ({
  id, type: 'creatures' as const, label: `Profil ${id}`, titre: null, folder: null, source, appearance: { species: espece },
  char: { M: 4, ...CHAR, B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
});
poserLeDataset('races', (livre) => [...livre, documentDeRaceDeTest(RACE, source)]);
poserLeDataset('carrieresAleatoires', (livre) => [...livre, {
  id: COLONNE, type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la fixture', source, die: { n: 1, sides: 1 }, entries: [],
}]);
poserLeDataset('planDeBestiaire', (livre) => [...livre,
  { id: RACE, type: 'planDeBestiaire', label: 'Espèce de la fixture', omis: 'fixture', localisations: 'humanoide', source }]);
poserLeDataset('species', (livre) => [...livre, ...[ESPECE, AUTRE_ESPECE].map((id) => ({
  id, type: 'species' as const, label: `Espèce ${id}`, refChar: { id: RACE }, refCareer: { id: COLONNE }, movement: 4,
  fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR, skills: [], talents: [], source, grantGroups: [],
}))]);
poserLeDataset('careers', (livre) => [...livre, { id: carriere, type: 'careers', label: 'Carrière de la fixture', class: { id: 'citadins' }, races: [RACE], source }]);
poserLeDataset('careerLevels', (livre) => [...livre, ...[1, 2, 3, 4].map((level) => ({
  id: `${carriere}-${level}`, type: 'careerLevels' as const, label: `Niveau ${level} de la fixture`, carriere: { id: carriere }, niveau: level,
  skills: [{ id: 'charme' as const }, { id: 'calme' as const }], gain: { id: 'charme' as const }, talents: [{ id: 'affable' as const }, { id: 'sociable' as const }], trappings: [],
  characteristics: ['force' as const], statut: { tier: 'bronze' as const, standing: level }, source,
}))]);
poserLeDataset('creatures', (livre) => [...livre,
  profilDeFixture(profilDEspece),
  { ...profilDeFixture(profilACompetences), skills: [{ id: 'charme', value: 40 }] },
  { ...profilDeFixture(profilAFacultatifs), optionals: [{ id: 'armure', value: 2 }] },
  { ...profilDeFixture(profilAuChoix), traits: [{ id: 'prejuge', arg: 'un au choix' }] },
  { ...profilDeFixture(profilADeuxChoix), traits: [{ id: 'animosite', arg: 'deux au choix' }] },
  { ...profilDeFixture(profilATalent), talents: [{ id: 'ambidextre' }] },
  { ...profilDeFixture(profilDecrit), desc: `Une *accroche* de fixture${', qui se prolonge'.repeat(20)}.\n\nUn second paragraphe.` },
  profilDeFixture(profilDeRace, RACE),
]);

/** Le champ de la saisie de geste `a` et de clé `k`, sous l'onglet `onglet`. */
function champ(racine: HTMLElement, onglet: string, a: string, k: string): HTMLInputElement {
  presser(racine, 'onglet', onglet);
  return racine.querySelector<HTMLInputElement>(`[data-a="${a}"][data-k="${k}"]`)!;
}
/** Les lignes des Caractéristiques, le Mouvement et les Blessures compris, et le total que chacune montre. */
const caracteristiques = (racine: HTMLElement) => [...racine.querySelectorAll<HTMLElement>('[data-carac]')];
const totalMontre = (racine: HTMLElement, carac: string) => racine.querySelector(`[data-carac="${carac}"] > strong`)!.textContent;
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
    garder(racine);
    const [garde] = gardes();
    expect(garde.entite.label).toBe(nom);
    expect(galerie(racine).find((b) => b.getAttribute('aria-current') === 'true')!.textContent).toContain(nom);
    const r = rencontreComposee('Duel', [[garde.entite, 'groupe'], [{ ...garde.entite, id: `${garde.entite.id}-adverse` }, 'ennemis']]);
    const { partie } = ouvrirLaRencontre(r.scene, r.combat!, 1, { groupe: true, ennemis: false });
    try {
      expect(partie.partie.etat().battle!.combatants.map((c) => c.label)).toEqual([`${nom} 1`, `${nom} 2`]);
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
    expect(papier(racine).textContent).toContain(apparence);
    choisir(racine, 'apparence', 'Borgne, 40 ans');
    choisir(racine, 'description', 'Accroche de test');
    expect(papier(racine).textContent).toMatch(/Borgne, 40 ans.*Accroche de test/);
    cocher(racine, 'apparenceDansLEncadre', false);
    presser(racine, 'fermerDialogue');
    expect(papier(racine).textContent).not.toContain('Borgne');
    garder(racine);
    expect(gardes()[0]).toMatchObject({ apparence: 'Borgne, 40 ans', description: 'Accroche de test' });
  });
});

describe('Caractéristiques', () => {
  it('un PNJ de carrière : le total effectif de la fiche, les Augmentations de sa carrière', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', ESPECE);
    choisir(racine, 'carriere', carriere);
    presser(racine, 'onglet', 'caracteristiques');
    const f = ficheDuNoyau(ecrite(racine));
    expect(f.caracteristiques.map((x) => totalMontre(racine, x.cle))).toEqual(f.caracteristiques.map((x) => String(x.valeur)));
    const augmentees = caracteristiques(racine).filter((l) => l.querySelector('input')?.value === '5');
    expect(augmentees.length).toBeGreaterThan(0);
    expect(caracteristiques(racine).filter((l) => 'deCarriere' in l.dataset)).toEqual(augmentees);
  });

  it('« Blessures calculées » d’un statbloc retire les Blessures saisies, que le noyau calcule ; décochée, les saisit à cette valeur', () => {
    const racine = page();
    choisir(racine, 'profil', profilACompetences);
    presser(racine, 'mode', 'statbloc');
    cocher(racine, 'blessuresCalculees', true);
    const calcule = ecrite(racine);
    expect(calcule.statblock!.char.B).toBeUndefined();
    expect(totalMontre(racine, 'B')).toBe(String(ficheDuNoyau(calcule).blessures[1]));
    cocher(racine, 'blessuresCalculees', false);
    expect(ecrite(racine).statblock!.char.B).toBe(ficheDuNoyau(calcule).blessures[1]);
  });

  it('façon PJ : l’Augm. saisie d’une Caractéristique s’écrit à la fiche de héros', () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    const k = 'force';
    const el = champ(racine, 'caracteristiques', 'augmCar', k);
const total = () => Number(totalMontre(racine, k));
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
    const ligne = racine.querySelector(`[data-a="augmComp"][data-k="${cle}"]`)!.closest('.gs-a-regler')!;
    expect(ligne.querySelector('strong')!.textContent).toBe(String(premiere.valeur + 5));
  });

  it('un talent de carrière non pris s’ajoute d’une puce, choisi au parcours ; « Tous » les choisit tous', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', ESPECE);
    choisir(racine, 'carriere', carriere);
    const talents = () => ficheDuNoyau(ecrite(racine)).talents.map((t) => t.libelle);
    const avant = talents();
    presser(racine, 'onglet', 'talents');
    const puce = racine.querySelector<HTMLElement>('[data-a="talentDeCarriere"]')!;
    const cle = puce.dataset.k!;
    puce.click();
    expect(ecrite(racine).talentsDeCarriere?.[carriere]?.map((r) => refKey(r.id, r.spec))).toContain(cle);
    expect(avant.length).toBeGreaterThan(0);
    expect(new Set(talents()), 'le Talent ajouté n’en remplace aucun').toEqual(new Set([...avant, puce.textContent!.replace(/^\+\s*/, '')]));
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

  it('la mort que prédit un Talent de Destinée se saisit à son nom et s’imprime avec lui (LDB 10 l.313 ; MyEdO/game#1621)', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'onglet', 'talents');
    const id = cles(racine, 'ajouterTalent').find((k) => entreeDe('talents', k, catalogue())?.destinee)!;
    choisir(racine, 'ajouterTalent', id);
    choisir(racine, 'specialisation', 'Un pont brisé', { sorte: 'talents' });
    expect(ecrite(racine).combat?.talents).toEqual([{ id, prediction: 'Un pont brisé' }]);
    expect(ficheDuNoyau(ecrite(racine)).talents.map((t) => t.libelle)).toContain('Destinée (Un pont brisé)');
    choisir(racine, 'specialisation', '', { sorte: 'talents' });
    expect(ecrite(racine).combat?.talents).toEqual([{ id }]);
  });

  it('une puce Facultatif pose le Trait en option (`combat.optionals`), son Indice saisi, retirable', () => {
    const racine = page();
    choisir(racine, 'profil', profilAFacultatifs);
    presser(racine, 'onglet', 'talents');
    presser(racine, 'traitFacultatif');
    const [pose] = ecrite(racine).combat!.optionals!;
    expect(ficheDuNoyau(ecrite(racine)).traits.length).toBeGreaterThan(0);
    saisir(racine.querySelector<HTMLInputElement>('[data-a="champDuTrait"][data-champ="value"]')!, '3');
    expect(ecrite(racine).combat!.optionals).toEqual([{ ...pose, value: 3 }]);
    presser(racine, 'retirerTrait');
    expect(ecrite(racine).combat?.optionals).toBeUndefined();
  });

  it('un Trait que le profil laisse au choix se propose « À préciser » ; précisé, il le remplace à la fiche (MyEdO/game#7800)', () => {
    const racine = page();
    choisir(racine, 'profil', profilAuChoix);
    const [{ id }] = traitsAProposer(ecrite(racine)).aPreciser;
    presser(racine, 'traitAPreciser', id);
    const [cible] = specialisationsDe('traits', id)!;
    choisir(racine, 'champDuTrait', cible.id);
    const tenus = ficheDuNoyau(ecrite(racine)).traits.filter((x) => x.renvoi?.id === id).map((x) => x.libelle);
    expect(tenus).toEqual([expect.stringContaining(cible.label)]);
    expect(traitsAProposer(ecrite(racine)).aPreciser).toEqual([]);
  });

  it('un tirage au hasard précise chaque Trait laissé au choix, autant de fois que le profil le dit, sans redite', () => {
    const ent = auxTraitsPrecises(personnageDuProfil(profilADeuxChoix), makeRNG(1));
    const args = ent.combat!.optionals!.map((o) => ('arg' in o ? o.arg : undefined));
    expect([args.length, new Set(args).size, traitsAProposer(ent).aPreciser]).toEqual([2, 2, []]);
    expect(ficheDuNoyau(ent).traits.map((x) => x.libelle).filter((l) => l.includes('au choix'))).toEqual([]);
  });

  it('une Augm. sous 0 revient à 0, une trop grande à 99, et le dit ; un Talent du profil mis à 0 dit qu’il y reste (MyEdO/game#7800)', () => {
    const racine = page();
    const dit = () => racine.querySelector('#toast')!.textContent;
    choisir(racine, 'profil', profilDEspece);
    saisir(champ(racine, 'caracteristiques', 'augmCar', 'force'), '-5');
    expect([dit(), ecrite(racine).combat?.charAdvances]).toEqual(['Une valeur sous 0 revient à 0.', undefined]);
    saisir(champ(racine, 'caracteristiques', 'augmCar', 'force'), '2000');
    expect([dit(), ecrite(racine).combat?.charAdvances]).toEqual(['Une valeur au-dessus de 99 revient à 99.', { force: 99 }]);
    choisir(racine, 'profil', profilATalent);
    saisir(champ(racine, 'talents', 'rangTalent', 'ambidextre'), '0');
    expect(dit()).toMatch(/vient de son profil : il y reste au rang 1\.$/);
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
    expect(racine.querySelector(`[data-a="rangTalent"][data-k="${talent}"]`)!.closest('.talents-du-pnj .gs-a-regler')).not.toBeNull();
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
    expect(ficheDuNoyau(ent).caracteristiques.find((x) => x.cle === k)!.valeur).toBe(avant! + 5);
  });
});

describe('Spécialisations et sorts d’un Talent de magie', () => {
  it('une Compétence ou un Talent ajouté prend une spécialisation de sa liste, puis en change ; une autre saisie ne se prend que d’une entrée ouverte (LDB 09 l.40)', () => {
    for (const [sorte, onglet, ajouter] of [['skills', 'caracteristiques', 'ajouterComp'], ['talents', 'talents', 'ajouterTalent']] as const) {
      const racine = page();
      choisir(racine, 'profil', profilDEspece);
      presser(racine, 'onglet', onglet);
      const specs = (id: string) => ecrite(racine).combat![sorte]!.filter((x) => x.id === id).map((x) => x.spec);
      const offerts = cles(racine, ajouter).filter((k) => (specialisationsDe(sorte, k)?.length ?? 0) > 1);
      const libre = (a: string) => racine.querySelector<HTMLElement>(`.liste-a-choisir[data-attrs*='data-a="${a}" data-sorte="${sorte}"']`)!.hasAttribute('data-libre');
      const fermee = offerts.find((k) => !specialisationLibre(sorte, k))!;
      const [une, autre] = specialisationsDe(sorte, fermee)!;
      choisir(racine, ajouter, fermee);
      expect(libre('specialiserLAjout')).toBe(false);
      choisir(racine, 'specialiserLAjout', une.id, { sorte });
      expect([specs(fermee), libre('specialisation')]).toEqual([[une.id], false]);
      choisir(racine, 'specialisation', autre.id, { sorte });
      expect(specs(fermee)).toEqual([autre.id]);
      presser(racine, sorte === 'skills' ? 'retirerComp' : 'retirerTalent');
      const ouverte = offerts.find((k) => specialisationLibre(sorte, k))!;
      choisir(racine, ajouter, ouverte);
      expect(libre('specialiserLAjout')).toBe(true);
      choisir(racine, 'specialiserLAjout', 'Usage de test', { sorte });
      expect([specs(ouverte), libre('specialisation')]).toEqual([['Usage de test'], true]);
    }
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

describe('Comme un PJ', () => {
  it('gardé, il porte son brouillon, et un rechargement montre les mêmes Talents', () => {
    const talents = (racine: HTMLElement) => {
      presser(racine, 'modifier');
      presser(racine, 'onglet', 'talents');
      return [...racine.querySelectorAll('.talents-du-pnj [data-primitive="ligneDeListe"] > .n')].map((x) => x.textContent);
    };
    const racine = page();
    presser(racine, 'mode', 'heros');
    const montre = talents(racine);
    garder(racine);
    expect(gardes().map((p) => !!p.brouillon)).toEqual([true]);
    expect(talents(recharger())).toEqual(montre);
  });
});

describe('Profil, identité et sources des Modif.', () => {
  const sousTitreMontre = (racine: HTMLElement) => racine.querySelector('.gs-personnages header p')?.textContent?.split(' · Force au combat ')[0];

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
    expect(sousTitreMontre(racine)!.endsWith(`— ${libelleDuStatut(niveau.statut)}`)).toBe(true);
    choisir(racine, 'sousTitre', 'Sous-titre de test');
    expect(sousTitreMontre(racine)).toBe('Sous-titre de test');
    garder(racine);
    expect(gardes()[0].sousTitre).toBe('Sous-titre de test');
  });

  it('« Varier au hasard » refait le tirage du profil, que chaque ligne montre ; « Revenir au profil du livre » le défait', () => {
    let graine = 0;
    const racine = page(undefined, () => (graine += 1));
    choisir(racine, 'profil', profilDEspece);
    const profilMontre = () => {
      presser(racine, 'onglet', 'caracteristiques');
      return caracteristiques(racine).map((l) => l.querySelector('small')?.textContent);
    };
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
    expect(racine.querySelector('.grille > p')!.textContent).toContain(libelleDe('mutations', mutation));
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
