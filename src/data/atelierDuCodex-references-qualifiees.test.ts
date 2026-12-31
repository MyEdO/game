import { afterEach, describe, expect, it } from 'vitest';
import { enregistrerEntree } from './atelierDuCodex';
import { setDataset, type DatasetKey } from './overrides';
import { RACINES_VIVANTES } from './_racines-vivantes.generated';
import { versDisque } from './schemas/grammaire/prose';
import { specAuCatalogue } from './schemas/catalogue/ids';
import { validateDataset } from './schemas/validate';
import { bibliothequeDe, collectionDuCatalogue, composer, type Catalogue } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';

type Entree = Record<string, unknown>;

const restaurations: (() => void)[] = [];
afterEach(() => {
  for (const restaurer of restaurations.splice(0).reverse()) restaurer();
});

function ajouter(cle: DatasetKey, ...entrees: Entree[]): void {
  const avant = collectionDuCatalogue(cle, catalogueDuProcessus()).slice();
  setDataset(cle, [...avant, ...entrees] as Parameters<typeof setDataset>[1]);
  restaurations.push(() => setDataset(cle, avant as Parameters<typeof setDataset>[1]));
}

function fiche(type: string, nom: string) {
  return { type, id: `qualification-test-${nom}`, label: nom };
}

function sourceDeTest() {
  const livre = fiche('books', 'livre');
  ajouter('books', { ...livre, abbr: 'QLF', langue: null });
  return { book: livre.id, page: 1 };
}

function groupe(nom: string, source: ReturnType<typeof sourceDeTest>) {
  return { ...fiche('weaponGroups', nom), kind: 'weapon', source };
}

function objet(nom: string, source: ReturnType<typeof sourceDeTest>) {
  return { ...fiche('trappings', nom), accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source };
}

/** L'écriture `invalide` de `cle`, que le lecteur `lecteur` refuse avec `diagnostic`, rend la bibliothèque reçue et la
 *  base vivante intactes ; l'écriture `compatible` passe, sa bibliothèque candidate la porte, et rien n'est posé :
 *  `verifierEdition` reçoit le catalogue candidat. */
function verifierRefusPuisEdition(
  cle: DatasetKey,
  origine: { id: string },
  invalide: Entree,
  lecteur: string,
  diagnostic: string,
  compatible: Entree,
  { creation = false, verifierEdition }: { creation?: boolean; verifierEdition?: (candidat: Catalogue) => void } = {},
): void {
  const vivante = collectionDuCatalogue(cle, catalogueDuProcessus());
  const entrees = vivante.slice();
  const valeurs = structuredClone(entrees);
  const index = vivante.findIndex((e) => 'id' in e && e.id === origine.id);
  expect(index).toBeGreaterThanOrEqual(0);
  const cat = catalogueDuProcessus();
  const bib = bibliothequeDe(cat);
  const racines = { ...bib };
  const relire = () => validateDataset(lecteur, versDisque(RACINES_VIVANTES[lecteur]), catalogueDuProcessus());
  expect(relire()).toBeNull();

  const refus = enregistrerEntree(cle, invalide, creation ? -1 : index, [], cat);
  expect(refus).toMatchObject({
    ok: false,
    erreurs: expect.arrayContaining([expect.stringContaining(lecteur), expect.stringContaining(diagnostic)]),
  });
  expect(bibliothequeDe(cat)).toBe(bib);
  expect(bib).toEqual(racines);
  expect(Object.entries(bib).every(([f, r]) => racines[f] === r)).toBe(true);
  expect(vivante.every((entree, i) => entree === entrees[i])).toBe(true);
  expect(vivante).toEqual(valeurs);

  const edition = enregistrerEntree(cle, compatible, creation ? -1 : index, [], cat);
  expect(edition.ok, edition.ok ? '' : edition.erreurs.join('\n')).toBe(true);
  if (!edition.ok) return;
  expect(JSON.parse(edition.texte)).toContainEqual(expect.objectContaining(compatible));
  const candidat = composer(edition.bibliotheque, cat.composition);
  verifierEdition?.(candidat);
  expect(vivante.every((entree, i) => entree === entrees[i])).toBe(true);
  expect(relire()).toBeNull();
}

function specialisationDeTest() {
  const source = sourceDeTest();
  const club = { ...groupe('club', source), combat: 'melee' };
  const arc = { ...groupe('arc', source), combat: 'distance' };
  ajouter('weaponGroups', club, arc);
  const competence = { ...fiche('skills', 'competence'), desc: 'Compétence de test', source, characteristic: 'capacite-de-tir', acces: 'avancee' };
  ajouter('skills', { ...competence, specsSource: 'weaponGroupsRanged' });
  const classe = { ...fiche('classes', 'classe'), desc: 'Classe de test', source, trappings: [] };
  ajouter('classes', classe);
  const carriere = { ...fiche('careers', 'carriere'), desc: 'Carrière de test', source, class: { id: classe.id } };
  ajouter('careers', carriere);
  const niveau = {
    ...fiche('careerLevels', 'niveau'),
    id: `${carriere.id}-1`,
    carriere: { id: carriere.id },
    niveau: 1,
    skills: [{ id: competence.id, spec: arc.id }],
    talents: [],
    trappings: [],
    characteristics: ['capacite-de-tir', 'agilite', 'dexterite'],
    statut: { tier: 'bronze', standing: 1 },
    source,
  };
  ajouter('careerLevels', niveau,
    ...['initiative', 'endurance', 'force'].map((caracteristique, i) => ({
      ...niveau, id: `${carriere.id}-${i + 2}`, niveau: i + 2, characteristics: [caracteristique],
    })),
  );
  return { arc, club, competence, niveau };
}

describe('les qualifications entre catalogues à la frontière d’écriture du Codex', () => {
  it('refuse qu’une possession garantie quitte la sous-liste des objets instanciables', () => {
    const possession = objet('possession', sourceDeTest());
    ajouter('trappings', possession);
    ajouter('merchants', { ...fiche('merchants', 'marchand'), categorie: {}, resaleRate: 0.5, bargainSkill: 40, curated: [possession.id] });

    verifierRefusPuisEdition('trappings', possession, { ...possession, service: true }, 'merchants.json', 'service', { ...possession, enc: 2 });
  });

  it('refuse de marquer un Groupe de possessions comme Groupe de siège', () => {
    const source = sourceDeTest();
    const commun = groupe('commun', source);
    ajouter('weaponGroups', commun);
    ajouter('trappings', { ...objet('arme', source), categorie: 'melee', subType: { id: commun.id } });

    verifierRefusPuisEdition('weaponGroups', commun, { ...commun, siege: true }, 'trappings.json', 'engin de siège', { ...commun, label: 'Groupe de campagne' });
  });

  it('refuse de retirer le marqueur du Groupe d’un engin de siège', () => {
    const source = sourceDeTest();
    const commun = groupe('siege', source);
    const siege = { ...commun, siege: true };
    ajouter('weaponGroups', siege);
    ajouter('siegeEngines', {
      ...fiche('siege-engines', 'engin'), categorie: 'distance', subType: { id: siege.id },
      source, qualities: [], carcasse: { id: 'charrette' }, availability: 'rare', price: { gold: 1, silver: 0, brass: 0 },
    });

    verifierRefusPuisEdition('weaponGroups', siege, commun, 'siege-engines.json', 'siège', { ...siege, label: 'Groupe renommé' });
  });

  it('refuse de retirer le marqueur de la Qualité d’une variante', () => {
    const qualite = {
      ...fiche('qualities', 'qualite'), polarite: 'atout', subType: 'objet', desc: 'Qualité de test', source: sourceDeTest(),
    };
    const aspect = { ...qualite, aspect: true };
    const forme = fiche('apparences', 'forme');
    ajouter('qualities', aspect);
    ajouter('apparences', forme, { ...fiche('apparences', 'variante'), shape: { id: forme.id }, qualities: [qualite.id] });

    verifierRefusPuisEdition('qualities', aspect, qualite, 'apparences.json', qualite.id, { ...aspect, label: 'Qualité renommée' });
  });

  it('refuse qu’une race de rendu emploie l’id d’un emplacement', () => {
    const gabarit = fiche('gabarits', 'gabarit');
    ajouter('gabarits', { ...gabarit, sl: 1, st: 1, legs: 1 });
    const race = { ...fiche('raceAppearance', 'race'), gabarit: { id: gabarit.id } };
    const emplacement = { ...fiche('garde-robe', 'emplacement'), kind: 'emplacement' };
    const nouvelleRace = { ...race, id: `${race.id}-ajoutee` };
    ajouter('raceAppearance', race);
    ajouter('gardeRobe', emplacement);

    verifierRefusPuisEdition(
      'raceAppearance', race, { ...race, id: emplacement.id }, 'garde-robe.json',
      emplacement.id, nouvelleRace, {
        creation: true,
        verifierEdition: (candidat) => {
          const plan = [{ ...fiche('planDeBestiaire', 'plan'), race: { id: nouvelleRace.id }, echelle: 1, localisations: 'humanoide', maison: 'fixture' }];
          expect(validateDataset('planDeBestiaire.json', plan, candidat))
            .toContain(`aucune tête dans la garde-robe pour la race de rendu « ${nouvelleRace.id} »`);

          const tete = { id: nouvelleRace.id, type: 'garde-robe', label: 'Tête de test', kind: 'tete', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -30 40 40"><circle r="8"/></svg>', sommet: -8 } as const;
          const bibCandidate = bibliothequeDe(candidat);
          const avecTete = composer({ ...bibCandidate, 'garde-robe.json': [...(bibCandidate['garde-robe.json'] as readonly unknown[]), tete] }, candidat.composition);
          expect(validateDataset('garde-robe.json', versDisque([...collectionDuCatalogue('gardeRobe', catalogueDuProcessus()), tete]), avecTete)).toBeNull();
          expect(validateDataset('planDeBestiaire.json', plan, avecTete)).toBeNull();
        },
      },
    );
  });

  it('refuse qu’un Groupe sorte de l’univers d’une Spécialisation utilisée', () => {
    const { arc, competence } = specialisationDeTest();
    expect(specAuCatalogue('skill', competence.id, arc.id, catalogueDuProcessus())).toBe(true);

    verifierRefusPuisEdition('weaponGroups', arc, { ...arc, combat: 'melee' }, 'careerLevels.json', arc.id, { ...arc, label: 'Arc renommé' });
    expect(specAuCatalogue('skill', competence.id, arc.id, catalogueDuProcessus())).toBe(true);
  });

  it('relit la source de l’univers et accepte une nouvelle Spécialisation du Niveau après édition', () => {
    const { arc, club, competence, niveau } = specialisationDeTest();
    const nouvelle = 'qualification-test-autre-specialisation';
    expect(specAuCatalogue('skill', competence.id, arc.id, catalogueDuProcessus())).toBe(true);
    expect(specAuCatalogue('skill', competence.id, club.id, catalogueDuProcessus())).toBe(false);
    expect(specAuCatalogue('skill', competence.id, nouvelle, catalogueDuProcessus())).toBe(false);
    const compatible = {
      ...competence, specs: [{ id: arc.id, label: 'Arc', maison: 'Témoin' }, { id: nouvelle, label: 'Autre spécialisation', maison: 'Témoin' }],
    };
    verifierRefusPuisEdition(
      'skills', competence, { ...competence, specsSource: 'weaponGroupsMelee' },
      'careerLevels.json', arc.id, compatible,
      {
        verifierEdition: (candidat) => {
          expect(specAuCatalogue('skill', competence.id, nouvelle, candidat)).toBe(true);
          const rang = collectionDuCatalogue('careerLevels', catalogueDuProcessus()).findIndex((e) => e.id === niveau.id);
          const transforme = { ...niveau, skills: [{ id: competence.id, spec: nouvelle }] };
          const porteur = enregistrerEntree('careerLevels', transforme, rang, [], candidat);
          expect(porteur.ok, porteur.ok ? '' : porteur.erreurs.join('\n')).toBe(true);
          if (!porteur.ok) return;
          expect(collectionDuCatalogue('careerLevels', composer(porteur.bibliotheque, { regles: {} }))[rang]).toEqual(transforme);
        },
      },
    );
    expect(specAuCatalogue('skill', competence.id, nouvelle, catalogueDuProcessus())).toBe(false);
  });
});
