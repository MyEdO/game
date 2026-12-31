/**
 * LE COMPENDIUM AU POSTE (#4020, #5004) : il s'ouvre sur une entrée, rend ses zones, la fiche entière où chaque
 * référence se suit d'un bouton, joue les boutons et les formulaires que ses zones offrent et refuse les autres ;
 * « Enregistrer » rend le texte à écrire au dépôt et son empreinte d'avant, puis tient l'atelier fermé à l'issue
 * réussie ; une entrée désignée ne se supprime pas.
 */
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { auPoste, refusDe } from './auPoste.testkit';
import { composerLeJeu } from './catalogue';
import { remettreLaDonnee } from './catalogue.testkit';
import { bibliothequeDeLHote } from './catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Bouton, Choix, Entite, Formulaire } from './elements';
import type { ZonesDuCompendium } from './compendium';
import { setDataset, setEnTete } from '../data/overrides';
import { hash32 } from '../lib/hash';
import { rangee } from '../data/schemas/defs/sante/mutationTables';
import { traitCapabilitiesSchema } from '../data/schemas/defs/creatures/traits';
import { versDisque } from '../data/schemas/grammaire/prose';
import { validateDataset } from '../data/schemas/validate';
import { categoryByKey } from '../noyau/index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { jugerSousCatalogue, parserSousCatalogue } from '../data/schemas/catalogue/references';

/** Le libellé de fiche de l'entrée `id` de la catégorie `categorie`. */
const libelleDe = (categorie: string, id: string): string => categoryByKey(categorie)!.items.find((i) => i.id === id)!.label;

afterEach(remettreLaDonnee);

/** Le premier niveau de carrière, et le premier talent qu'il accorde. */
const NIVEAU = collectionDuCatalogue('careerLevels', catalogueDuProcessus())[0];
const TALENT = NIVEAU.talents.flatMap((r) => ('id' in r ? [r.id] : []))[0];

/** Le bouton d'id `id` des zones `zones`, parmi les boutons à plat, les valeurs des choix et les éléments des entités. */
function boutonDe(zones: ZonesDuCompendium, id: string): Bouton {
  const tous = Object.values(zones).flat().flatMap((e: Bouton | Choix | Entite | Formulaire | { type: string }) =>
    e.type === 'bouton' ? [e as Bouton] : e.type === 'choix' || e.type === 'liste' ? (e as Choix).valeurs : e.type === 'entite' ? (e as Entite).elements.filter((x): x is Bouton => x.type === 'bouton') : []);
  const b = tous.find((x) => x.id === id);
  expect(b, `bouton ${id}`).toBeDefined();
  return b!;
}

describe('compendium', () => {
  it('s’ouvre sur une entrée, sa fiche entière, chaque référence un bouton qui la suit', () => {
    const { compendium } = auPoste();
    const zones = compendium({ ouvrir: true, categorie: 'careerLevels', id: NIVEAU.id }).zones;
    expect(zones['compendium.fiche'][0].nom).toBe(libelleDe('careerLevels', NIVEAU.id));
    const suivre = Object.values(zones['compendium.fiche']).flatMap((e) => e.elements).find((x): x is Bouton => x.type === 'bouton' && JSON.stringify(x.jeu).includes(`"id":"${TALENT}"`))!;
    const talent = compendium(suivre.jeu).zones;
    expect(talent['compendium.fiche'][0].nom).toBe(libelleDe('talents', TALENT));
    expect(refusDe(() => compendium({ compendium: { geste: 'montrer', id: 'nulle-part' } })).categorie).toBe('validation');
  });

  it('une Compétence montre ses Races et ses Carrières par rang en renvois, une seule fois, à jour dès la première relecture après édition', async () => {
    const { idDe, ref } = await import('../data/schemas/grammaire/ref');
    const source = { book: 'codex-test-livre-renvois', page: 1 };
    const desc = 'Entrée de recette.';
    setDataset('books', [...collectionDuCatalogue('books', catalogueDuProcessus()), { id: source.book, label: 'Livre de test', type: 'books', abbr: 'CTR', langue: null, folder: null }]);
    const competence = {
      id: 'codex-test-competence-renvois', label: 'Cartographie des brumes', type: 'skills' as const,
      characteristic: 'intelligence' as const, acces: 'base' as const, source, desc,
    };
    setDataset('skills', [...collectionDuCatalogue('skills', catalogueDuProcessus()), competence]);
    const classe = { id: 'codex-test-classe-renvois', label: 'Explorateurs des brumes', type: 'classes' as const, trappings: [], source, desc };
    setDataset('classes', [...collectionDuCatalogue('classes', catalogueDuProcessus()), classe]);
    const carriere = {
      id: 'codex-test-carriere-renvois', label: 'Traceur des brumes', type: 'careers' as const,
      class: jugerSousCatalogue(catalogueDuProcessus(), () => ref('classe').parse({ id: classe.id })), source, desc,
    };
    setDataset('careers', [...collectionDuCatalogue('careers', catalogueDuProcessus()), carriere]);
    const referenceDeCarriere = jugerSousCatalogue(catalogueDuProcessus(), () => ref('career').parse({ id: carriere.id }));
    const marques = [['capacite-de-combat', 'capacite-de-tir', 'force'], ['endurance'], ['initiative'], ['agilite']] as const;
    const niveaux = marques.map((characteristics, index) => {
      const level = index + 1;
      return {
        id: `${carriere.id}-${level}`, label: `Traceur au rang ${level}`, type: 'careerLevels' as const,
        carriere: referenceDeCarriere, niveau: level, characteristics: [...characteristics],
        skills: level === 1 || level === 4 ? [{ id: competence.id }] : [], talents: [], trappings: [],
        statut: { tier: 'bronze' as const, standing: 1 }, source,
      };
    });
    setDataset('careerLevels', [...collectionDuCatalogue('careerLevels', catalogueDuProcessus()), ...niveaux]);
    const colonne = {
      id: 'codex-test-colonne-renvois', label: 'Colonne de test', type: 'carrieres-aleatoires' as const, kind: 'colonne' as const,
      die: { n: 1, sides: 10 }, entries: [{ ...referenceDeCarriere, min: 1, max: 10 }], source,
    };
    setDataset('carrieresAleatoires', [...collectionDuCatalogue('carrieresAleatoires', catalogueDuProcessus()), colonne]);
    const baseDEspece = {
      type: 'species' as const, refChar: { id: 'humain' as const },
      refCareer: { id: jugerSousCatalogue(catalogueDuProcessus(), () => idDe('carrieresAleatoires', 'colonne').parse(colonne.id)) },
      movement: 3, fate: { fate: 1, resilience: 1, extra: 1 },
      baseChar: {
        'capacite-de-combat': 20, 'capacite-de-tir': 20, force: 20, endurance: 20, initiative: 20,
        agilite: 20, dexterite: 20, intelligence: 20, 'force-mentale': 20, sociabilite: 20,
      },
      skills: [{ id: competence.id }], talents: [], grantGroups: [], source,
    };
    const zephyrs = { ...baseDEspece, id: 'codex-test-espece-zephyrs', label: 'Zéphyrs des brumes' };
    const alizes = { ...baseDEspece, id: 'codex-test-espece-alizes', label: 'Alizés des brumes' };
    setDataset('species', [...collectionDuCatalogue('species', catalogueDuProcessus()), zephyrs, alizes]);

    const { compendium } = auPoste();
    const ouvert = compendium({ ouvrir: true, categorie: 'skills', id: competence.id }).zones;
    expect(ouvert['compendium.fiche'][0].nom).toBe(competence.label);
    const sections = (zones: ZonesDuCompendium) => zones['compendium.fiche'].filter((e) => e.id !== 'tete' && e.id !== 'prose');
    const attendues = [
      ['renvoi/especes', 'Races', []],
      ['renvoi/careers', 'Carrières', ['par rang']],
    ];
    const notes = (e: Entite) => e.elements.flatMap((x) => (x.type === 'ligne' && x.id === 'note' ? [x.texte] : []));
    const [renvoiEspeces, renvoiCarrieres] = sections(ouvert);
    expect(sections(ouvert).map((e) => [e.id, e.nom, notes(e)])).toEqual(attendues);
    const liens = (section: Entite) => section.elements
      .filter((e): e is Bouton => e.type === 'bouton')
      .map(({ libelle, detail, jeu }) => ({ libelle, detail, jeu }));
    const lien = (categorie: string, id: string, libelle: string, detail: string | null = null) => ({ libelle, detail, jeu: { compendium: { geste: 'suivre', categorie, id } } });
    expect(liens(renvoiEspeces)).toEqual([lien('especes', alizes.id, alizes.label), lien('especes', zephyrs.id, zephyrs.label)]);
    expect(liens(renvoiCarrieres)).toEqual([lien('careers', carriere.id, carriere.label, 'N1, N4')]);
    const suivie = compendium(boutonDe(ouvert, `careers/${carriere.id}`).jeu).zones;
    expect(suivie['compendium.fiche'][0].nom).toBe(carriere.label);

    const ficheDuNiveau = compendium({ ouvrir: true, categorie: 'careerLevels', id: niveaux[0].id }).zones;
    const atelier = compendium(boutonDe(ficheDuNiveau, 'modifier').jeu).zones;
    const modifie = compendium(boutonDe(atelier, 'valeur/skills/0/retirer').jeu).zones;
    const enregistre = compendium(boutonDe(modifie, 'enregistrer').jeu);
    expect(enregistre).toMatchObject({ donnees: { fichier: 'careerLevels.json' } });
    const ferme = compendium({ compendium: { geste: 'enregistrement', reussi: true } }).zones;
    const famille = compendium(boutonDe(ferme, 'competences').jeu).zones;
    const competences = compendium(boutonDe(famille, 'skills').jeu).zones;
    const relu = compendium(boutonDe(competences, competence.id).jeu).zones;
    const relues = sections(relu);
    expect(relues.map((e) => [e.id, e.nom, notes(e)])).toEqual(attendues);
    expect(liens(relues[1])).toEqual([lien('careers', carriere.id, carriere.label, 'N4')]);
  });

  it('la liste de bataille de masse ouvre la baliste ADE II dans l’atelier du catalogue d’engins', () => {
    const { compendium } = auPoste();
    const bataille = compendium({ ouvrir: true, categorie: 'massBattleWarMachines', id: 'mass-battle' }).zones;
    expect(bataille['compendium.atelier']).toEqual([]);
    const baliste = boutonDe(bataille, '0/0/0');
    expect(baliste.jeu).toEqual({ compendium: { geste: 'suivre', categorie: 'siegeEngines', id: 'baliste-ade2' } });
    const ade = compendium(baliste.jeu).zones;
    expect(ade['compendium.fiche'][0].nom).toBe('Baliste (ADE II)');
    expect(ade['compendium.fiche'].find((e) => e.id === 'prose')?.elements).toContainEqual(
      expect.objectContaining({ id: 'texte', texte: expect.stringContaining('similaire à une arbalète') }),
    );

    const aa = compendium({ ouvrir: true, categorie: 'siegeEngines', id: 'baliste' }).zones;
    expect(aa['compendium.fiche'][0].nom).toBe('Baliste (AA)');
    expect(aa['compendium.fiche'].find((e) => e.id === 'prose')?.elements).toContainEqual(
      expect.objectContaining({ id: 'texte', texte: expect.stringContaining('arbalètes géantes') }),
    );
    const atelier = compendium(boutonDe(aa, 'modifier').jeu).zones;
    expect(atelier['compendium.atelier'].map((e) => e.id)).toContain('valeur/label');
  });

  it('modifier, écrire une valeur, enregistrer : le texte à écrire et l’empreinte d’avant ; l’issue réussie ferme l’atelier', () => {
    const { compendium } = auPoste();
    const ouvert = compendium({ ouvrir: true, categorie: 'talents', id: TALENT }).zones;
    const atelier = compendium(boutonDe(ouvert, 'modifier').jeu).zones;
    const libelle = atelier['compendium.atelier'].find((e): e is Formulaire => e.type === 'formulaire' && e.id === 'valeur/label')!;
    const [porteur, chemin] = libelle.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
    const ecrit = compendium({ type: 'valeur', args: [porteur, chemin, 'Libellé édité'] }).zones;
    const avant = readFileSync('src/data/talents.json', 'utf8');
    const r = compendium(boutonDe(ecrit, 'enregistrer').jeu);
    expect([r.donnees!.fichier, r.donnees!.avant, r.donnees!.texte.includes('Libellé édité')]).toEqual(['talents.json', hash32(avant), true]);
    const fermee = compendium({ compendium: { geste: 'enregistrement', reussi: true } }).zones;
    expect(fermee['compendium.atelier'].map((e) => e.id)).toEqual(['modifier', 'creer']);
    expect(fermee['compendium.fiche'][0].nom).toBe('Libellé édité');
  });

  it.each([
    { categorie: 'propulsions', id: 'vapeur', fichier: 'propulsions.json', choix: 'valeur/colonne/"voile"', champ: 'colonne', valeur: 'voile' },
    { categorie: 'voiesDeDeplacement', id: 'fluvial', fichier: 'voies-de-deplacement.json', choix: 'valeur/procedure/"mer"', champ: 'procedure', valeur: 'mer' },
  ])('$categorie s’ouvre à l’atelier, un choix s’y écrit et s’exporte valide (#7491)', ({ categorie, id, fichier, choix, champ, valeur }) => {
    const { compendium } = auPoste();
    const ouvert = compendium({ ouvrir: true, categorie, id }).zones;
    expect(ouvert['compendium.fiche'][0].nom).toBe(libelleDe(categorie, id));
    const atelier = compendium(boutonDe(ouvert, 'modifier').jeu).zones;
    const ecrit = compendium(boutonDe(atelier, choix).jeu).zones;
    const donnees = compendium(boutonDe(ecrit, 'enregistrer').jeu).donnees!;
    const exportees = JSON.parse(donnees.texte);
    expect(donnees.fichier).toBe(fichier);
    expect(validateDataset(fichier, exportees, catalogueDuProcessus())).toBeNull();
    expect(exportees.find((e: { id: string }) => e.id === id)).toMatchObject({ [champ]: valeur });
  });

  it('choisit la mutation d’une rangée par son libellé et exporte son id avec ses bornes', () => {
    const mutations = [
      { id: 'mutation-3915-originale', label: 'Mutation originale' },
      { id: 'mutation-3915-choisie', label: 'Mutation choisie' },
    ].map((m) => ({ ...m, type: 'mutations' as const, source: { book: 'livre-de-base', page: 184 }, desc: 'Mutation de test.', kind: 'physique' as const }));
    setDataset('mutations', [...collectionDuCatalogue('mutations', catalogueDuProcessus()), ...mutations]);
    const bornes = { min: 1, max: 6 };
    const originale = { id: mutations[0].id, ...bornes };
    const document = {
      id: 'table-de-corruption-3915',
      type: 'mutationTables' as const,
      label: 'Table de test',
      source: { book: 'livre-de-base', page: 183 },
      die: { n: 1, sides: 6 },
      entries: [jugerSousCatalogue(catalogueDuProcessus(), () => rangee.parse(originale))],
    };
    setDataset('mutationTables', [...collectionDuCatalogue('mutationTables', catalogueDuProcessus()), document]);

    const { compendium } = auPoste();
    const ouvert = compendium({ ouvrir: true, categorie: 'mutationTables', id: document.id }).zones;
    const atelier = compendium(boutonDe(ouvert, 'modifier').jeu).zones;
    const mutation = boutonDe(atelier, `valeur/entries/0/id/${JSON.stringify(mutations[1].id)}`);
    expect(mutation.libelle).toBe(mutations[1].label);
    const ecrit = compendium(mutation.jeu).zones;
    const enregistre = compendium(boutonDe(ecrit, 'enregistrer').jeu);
    const exportees = JSON.parse(enregistre.donnees!.texte);
    expect(enregistre.donnees!.fichier).toBe('mutationTables.json');
    expect(validateDataset(enregistre.donnees!.fichier, exportees, catalogueDuProcessus())).toBeNull();
    expect(exportees.find((e: { id: string }) => e.id === document.id)).toEqual({
      ...document,
      entries: [{ id: mutations[1].id, ...bornes }],
    });
  });

  it('offre les psychologies qualifiées d’un Trait, enregistre le choix et peut le vider', () => {
    const source = { book: 'codex-test-livre-psychologie', page: 1 };
    setDataset('books', [...collectionDuCatalogue('books', catalogueDuProcessus()), { id: source.book, label: 'Livre de test', type: 'books', abbr: 'CTP', langue: null, folder: null }]);
    const initiale = { id: 'codex-test-psychologie-initiale', label: 'Psychologie initiale', type: 'psychology' as const, marqueCouleur: '#c0301e', rendu: null, desc: 'Psychologie de test.', source };
    const autre = { ...initiale, id: 'codex-test-psychologie-remplacement', label: 'Psychologie de remplacement' };
    const exclue = { ...initiale, id: 'codex-test-psychologie-exclue', label: 'Immunité de test', psychImmune: true };
    setDataset('psychologies', [...collectionDuCatalogue('psychologies', catalogueDuProcessus()), initiale, autre, exclue]);
    const porteur = {
      id: 'codex-test-trait-psychologique', label: 'Trait de test', type: 'traits' as const, desc: 'Trait de test.', source, rendu: null,
      capabilities: { psychType: jugerSousCatalogue(catalogueDuProcessus(), () => traitCapabilitiesSchema.shape.psychType.parse(initiale.id)) },
    };
    setDataset('traits', [...collectionDuCatalogue('traits', catalogueDuProcessus()), porteur]);
    const { compendium } = auPoste();
    const ouvrir = () => {
      const ouvert = compendium({ ouvrir: true, categorie: 'traits', id: porteur.id }).zones;
      return compendium(boutonDe(ouvert, 'modifier').jeu).zones;
    };
    const enregistrer = (zones: ZonesDuCompendium) => {
      const r = compendium(boutonDe(zones, 'enregistrer').jeu);
      expect(r.donnees!.fichier).toBe('traits.json');
      const entrees = JSON.parse(r.donnees!.texte) as typeof porteur[];
      expect(validateDataset(r.donnees!.fichier, entrees, catalogueDuProcessus())).toBeNull();
      const entree = entrees.find((e) => e.id === porteur.id);
      expect(entree).toBeDefined();
      return entree?.capabilities;
    };
    const atelier = ouvrir();
    const champ = 'valeur/capabilities/psychType';
    const choix = atelier['compendium.atelier'].find((e): e is Choix => (e.type === 'choix' || e.type === 'liste') && e.id === champ)!;
    const option = (id: string) => `${champ}/${JSON.stringify(id)}`;
    expect(choix.libelle).toBe('Type psychologique');
    expect(new Map(choix.valeurs.map((b) => [b.id, b.libelle]))).toEqual(new Map(
      collectionDuCatalogue('psychologies', catalogueDuProcessus()).filter((e) => !e.psychImmune).map((e) => [option(e.id), e.label]),
    ));
    expect(boutonDe(atelier, option(initiale.id)).presse).toBe(true);
    expect(parserSousCatalogue(traitCapabilitiesSchema.shape.psychType, exclue.id, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(traitCapabilitiesSchema.shape.psychType, 'psychologie-inexistante', catalogueDuProcessus()).success).toBe(false);

    const choisie = compendium(boutonDe(atelier, option(autre.id)).jeu).zones;
    expect(enregistrer(choisie)).toMatchObject({ psychType: autre.id });
    compendium({ compendium: { geste: 'enregistrement', reussi: true } });
    const rouverte = ouvrir();
    expect(boutonDe(rouverte, option(autre.id)).presse).toBe(true);
    const retiree = compendium(boutonDe(rouverte, `${champ}/aucune`).jeu).zones;
    expect(enregistrer(retiree) ?? {}).not.toHaveProperty('psychType');
  });

  it('un nombre que le schéma veut entier se saisit au pas de 1 : la page d’une source', () => {
    const { compendium } = auPoste();
    const ouvert = compendium({ ouvrir: true, categorie: 'talents', id: TALENT }).zones;
    const atelier = compendium(boutonDe(ouvert, 'modifier').jeu).zones;
    const page = atelier['compendium.atelier'].find((e): e is Formulaire => e.type === 'formulaire' && e.id === 'valeur/source/page')!;
    expect(page.champs.find((c) => c.type === 'saisieNombre')).toMatchObject({ pas: 1 });
  });

  it('une écriture au dépôt refusée laisse la bibliothèque de l’hôte et la base vivante telles qu’avant, et l’atelier reste ouvert', () => {
    const { compendium } = auPoste();
    const ouvert = compendium({ ouvrir: true, categorie: 'talents', id: TALENT }).zones;
    const atelier = compendium(boutonDe(ouvert, 'modifier').jeu).zones;
    const libelle = atelier['compendium.atelier'].find((e): e is Formulaire => e.type === 'formulaire' && e.id === 'valeur/label')!;
    compendium({ type: 'valeur', args: [...libelle.champs.slice(0, 2).map((c) => (c.type === 'fixe' ? c.valeur : undefined)), 'Libellé refusé'] });
    const bibliotheque = bibliothequeDeLHote();
    const base = collectionDuCatalogue('talents', catalogueDuProcessus());
    const r = compendium({ compendium: { geste: 'enregistrer' } });
    expect(r.donnees!.texte.includes('Libellé refusé')).toBe(true);
    const refusee = compendium({ compendium: { geste: 'enregistrement', reussi: false, refus: 'disque changé' } }).zones;
    expect(refusee['compendium.etat'][0].texte).toBe('disque changé');
    expect(bibliothequeDeLHote(), 'la bibliothèque de l’hôte est celle d’avant').toBe(bibliotheque);
    expect(collectionDuCatalogue('talents', catalogueDuProcessus()), 'la base vivante est celle d’avant').toBe(base);
    const encore = compendium({ compendium: { geste: 'enregistrer' } });
    expect(encore.donnees!.avant).toBe(hash32(readFileSync('src/data/talents.json', 'utf8')));
  });

  describe('une écriture confirmée', () => {
    const GROUPE = 'groupe-du-compendium-de-test';
    const DIEU = 'dieu-du-compendium-de-test';
    /** Le catalogue que l'hôte sert à ce qui s'ouvre. */
    const servi = () => composerLeJeu({ regles: {} });
    /** L'entrée neuve d'id `id` et de libellé `libelle` de la catégorie `categorie`, ouverte sur sa première entrée,
     *  écrite à l'atelier puis enregistrée : ses zones avant « Enregistrer », et ce que l'enregistrement rend. */
    const creer = (compendium: ReturnType<typeof auPoste>['compendium'], categorie: 'groups' | 'gods', id: string, libelle: string, avant: (z: ZonesDuCompendium) => ZonesDuCompendium = (z) => z) => {
      const ouvert = compendium({ ouvrir: true, categorie, id: (collectionDuCatalogue(categorie, catalogueDuProcessus())[0] as { id: string }).id }).zones;
      compendium(boutonDe(ouvert, 'creer').jeu);
      compendium({ type: 'identifier', args: [id] });
      const ecrit = avant(compendium({ type: 'valeur', args: [categorie, ['label'], libelle] }).zones);
      return compendium(boutonDe(ecrit, 'enregistrer').jeu).donnees!;
    };

    it('un Groupe puis un dieu qui le désigne, chacun confirmé : le second se juge sous le catalogue du premier, l’hôte sert les deux', () => {
      const { compendium } = auPoste();
      expect(creer(compendium, 'groups', GROUPE, 'Groupe du Compendium').fichier).toBe('groups.json');
      expect(entreeDe('groups', GROUPE, servi()), 'rien ne se sert avant l’issue').toBeUndefined();
      compendium({ compendium: { geste: 'enregistrement', reussi: true } });
      const dieu = creer(compendium, 'gods', DIEU, 'Dieu du Compendium', (z) => {
        compendium({ type: 'valeur', args: ['gods', ['source', 'page'], 216] });
        compendium(boutonDe(z, `valeur/associatedSkills/ajouter/${JSON.stringify('savoir')}`).jeu);
        return compendium(boutonDe(z, `valeur/grantGroups/ajouter/${JSON.stringify(GROUPE)}`).jeu).zones;
      });
      expect(dieu.fichier).toBe('gods.json');
      compendium({ compendium: { geste: 'enregistrement', reussi: true } });
      const cat = servi();
      expect([entreeDe('groups', GROUPE, cat)?.label, entreeDe('gods', DIEU, cat)?.grantGroups]).toEqual(['Groupe du Compendium', [GROUPE]]);
    });
  });

  it('l’identifiant d’un élément de liste à clé se change à son formulaire, son chemin fixé ; une clé que le moteur fige n’en a pas', () => {
    const { compendium } = auPoste();
    compendium({ ouvrir: true });
    for (const g of [{ geste: 'famille', famille: categoryByKey('seaPerils')!.group }, { geste: 'categorie', categorie: 'seaPerils' }]) compendium({ compendium: g });
    const atelier = compendium({ compendium: { geste: 'modifier' } }).zones['compendium.atelier'];
    const rang = catalogueDuProcessus()['sea-perils.json'].detroits.findIndex((d) => d.id === 'faible');
    const formulaire = atelier.find((e): e is Formulaire => e.type === 'formulaire' && e.id === `identifier/detroits/${rang}`)!;
    expect(formulaire.champs.map((c) => [c.type, c.type === 'fixe' ? c.valeur : null])).toEqual([['fixe', ['detroits', rang]], ['saisieTexte', null]]);
    const renomme = compendium({ type: 'identifier', args: [['detroits', rang], 'tres-faible'] }).zones['compendium.atelier'];
    expect(renomme.find((e): e is Formulaire => e.type === 'formulaire' && e.id === `identifier/detroits/${rang}`)!.champs[1]).toMatchObject({ valeur: 'tres-faible' });
    expect(refusDe(() => compendium({ type: 'identifier', args: [['detroits', 99], 'x'] })).categorie, 'un chemin qu’aucun formulaire ne fixe').toBe('validation');
    compendium({ compendium: { geste: 'abandonner' } });
    for (const g of [{ geste: 'famille', famille: categoryByKey('riverNavigation')!.group }, { geste: 'categorie', categorie: 'riverNavigation' }]) compendium({ compendium: g });
    const fleuve = compendium({ compendium: { geste: 'modifier' } }).zones['compendium.atelier'];
    expect(fleuve.some((e) => e.id.startsWith('identifier/windForces/')), 'une force de vent se renomme (#1692)').toBe(true);
    expect(fleuve.some((e) => e.id.startsWith('identifier/windDirections/')), 'une direction est fixée par le schéma').toBe(false);
  });

  it('le dé de la table s’écrit par deux saisies de nombre entier de 1, enregistré avec l’entrée ; zéro dé refusé (#4056)', () => {
    const { compendium } = auPoste();
    const [rangee] = collectionDuCatalogue('drunkenness', catalogueDuProcessus());
    const atelier = compendium(boutonDe(compendium({ ouvrir: true, categorie: 'drunkenness', id: rangee.id }).zones, 'modifier').jeu).zones;
    const de = atelier['compendium.atelier'].find((e): e is Formulaire => e.type === 'formulaire' && e.id === 'enTete')!;
    expect(de.champs.map((c) => [c.type, c.nom, 'min' in c ? c.min : null, 'pas' in c ? c.pas : null, 'valeur' in c ? c.valeur : null])).toEqual([['saisieNombre', 'n', 1, 1, 1], ['saisieNombre', 'sides', 1, 1, 10]]);
    expect(refusDe(() => compendium({ type: 'enTete', args: [0, 10] }))).toMatchObject({ categorie: 'regle', message: 'Trop petit : nombre doit être >=1' });
    expect(refusDe(() => compendium({ type: 'enTete', args: ['2d10'] })).categorie).toBe('validation');
    const ecrit = compendium({ type: 'enTete', args: [2, 10] }).zones;
    const r = compendium(boutonDe(ecrit, 'enregistrer').jeu);
    expect(JSON.parse(r.donnees!.texte).die).toEqual({ n: 2, sides: 10 });
  });

  describe('édition des plages de création', () => {
    const couleur = { id: 'couleur-test', label: 'Une couleur', min: 2, max: 20 };
    const signe = { id: 'signe-test', label: 'Un signe', min: 1, max: 100, source: { book: 'archives-de-l-empire-2', page: 39 }, sub: { min: 1, max: 5 } };
    const rangeeDuSigne = {
      id: 'rangee-test', label: 'Une rangée', min: 1, max: 100, desc: 'Une rangée', signe: 'Signe', classique: 'Classique',
      ascendant: 'Ascendant', dates: 'Dates', dieux: 'Dieux', appearance: 'Apparence', source: signe.source,
    };
    const formulaire = (zones: ZonesDuCompendium, chemin: string): Formulaire => {
      const trouve = zones['compendium.atelier'].find((e): e is Formulaire => e.type === 'formulaire' && e.id === `valeur/${chemin}`);
      expect(trouve, chemin).toBeDefined();
      return trouve!;
    };
    const saisir = (f: Formulaire, valeur: number) => ({
      type: 'valeur', args: [...f.champs.flatMap((c) => c.type === 'fixe' ? [c.valeur] : []), valeur],
    });

    it.each([
      {
        categorie: 'races', id: 'gnome', chemin: 'cheveux/entries/0', max: 20,
        poser: () => {
          setDataset('races', collectionDuCatalogue('races', catalogueDuProcessus()).map((race) => (race.id === 'gnome' ? { ...race, cheveux: { ...race.cheveux, entries: [couleur] } } : race)));
        },
      },
      {
        categorie: 'stars', id: signe.id, chemin: 'sub', max: 5,
        poser: () => {
          setEnTete('stars', [{ ancetre: '', champ: 'sub', valeur: { die: { n: 1, sides: 10 } } }]);
          setDataset('stars', [rangeeDuSigne, signe, { ...signe, id: 'autre-signe', sub: { min: 6, max: 10 } }]);
        },
      },
      {
        categorie: 'celestialHouses', id: 'demeure-test', chemin: '', max: 10,
        poser: () => {
          setDataset('celestialHouses', [{
            ...versDisque(collectionDuCatalogue('celestialHouses', catalogueDuProcessus())[0]), id: 'demeure-test', label: 'Demeure de test', min: 1, max: 10,
          }]);
        },
      },
    ] as const)('$categorie offre les deux bornes par le formulaire et refuse une plage incomplète', ({ categorie, id, chemin, max, poser }) => {
      poser();
      const { compendium } = auPoste();
      const ouvert = compendium({ ouvrir: true, categorie, id }).zones;
      const atelier = compendium(boutonDe(ouvert, 'modifier').jeu).zones;
      const prefixe = chemin ? `${chemin}/` : '';
      expect(formulaire(atelier, `${prefixe}min`).champs).toContainEqual(expect.objectContaining({ type: 'saisieNombre', pas: 1 }));
      const borne = formulaire(atelier, `${prefixe}max`);
      expect(borne.champs).toContainEqual(expect.objectContaining({ type: 'saisieNombre', valeur: max, pas: 1 }));
      compendium(saisir(borne, max - 1));
      expect(refusDe(() => compendium({ compendium: { geste: 'enregistrer' } }))).toMatchObject({ categorie: 'regle' });
    });
  });

  it('supprimer une entrée désignée est refusé en règle, sa raison dite', () => {
    const { compendium } = auPoste();
    compendium({ ouvrir: true, categorie: 'talents', id: TALENT });
    const atelier = compendium({ compendium: { geste: 'modifier' } }).zones;
    const supprimer = boutonDe(atelier, 'supprimer');
    expect(supprimer.refus).toMatch(/^D’autres données désignent cette entrée/);
    expect(refusDe(() => compendium(supprimer.jeu))).toEqual({ categorie: 'regle', message: supprimer.refus });
  });

  it('un geste de liste ne porte que l’élément à son rang : le plus gros jeu de l’atelier d’une table de noms, l’élément le plus gros d’une de ses listes et son enveloppe (#4020)', () => {
    const { compendium } = auPoste();
    const [entree] = collectionDuCatalogue('races', catalogueDuProcessus());
    const atelier = compendium(boutonDe(compendium({ ouvrir: true, categorie: 'races', id: entree.id }).zones, 'modifier').jeu).zones['compendium.atelier'];
    const jeux = atelier.flatMap((e) => (e.type === 'bouton' ? [e.jeu] : e.type === 'choix' || e.type === 'liste' ? e.valeurs.map((v) => v.jeu) : []));
    const valeurDe = (jeu: unknown): unknown => {
      const j = jeu as { compendium?: { valeur?: unknown }; args?: unknown[] };
      return j.compendium ? j.compendium.valeur : j.args?.[2];
    };
    const taille = (v: unknown): number => (v === undefined ? 0 : JSON.stringify(v).length);
    const elementsDe = (v: unknown): number[] => (Array.isArray(v)
      ? [...v.map(taille), ...v.flatMap(elementsDe)]
      : typeof v === 'object' && v !== null ? Object.values(v).flatMap(elementsDe) : []);
    const elements = elementsDe(entree);
    const enveloppe = Math.max(...jeux.map((j) => taille(j) - taille(valeurDe(j))));
    expect(Math.max(...elements), 'l’entrée porte des listes').toBeGreaterThan(0);
    expect(Math.max(...jeux.map(taille))).toBeLessThanOrEqual(Math.max(...elements) + enveloppe);
  });

  it('un record à clé ouverte s’édite par gestes : une clé ajoutée par son formulaire, sa valeur écrite, une clé retirée au-delà du minimum', () => {
    const { compendium } = auPoste();
    const atelier = compendium(boutonDe(compendium({ ouvrir: true, categorie: 'terrains', id: 'bois' }).zones, 'modifier').jeu).zones;
    const formulaire = (zones: ZonesDuCompendium, id: string) => zones['compendium.atelier'].find((e): e is Formulaire => e.type === 'formulaire' && e.id === id);
    const fixes = (f: Formulaire | undefined) => f!.champs.flatMap((c) => (c.type === 'fixe' ? [c.valeur] : []));
    const retirer = (zones: ZonesDuCompendium) => zones['compendium.atelier'].filter((e) => /^valeur\/stops\/[^/]+\/retirer$/.test(e.id)).length;
    expect(retirer(atelier), 'deux arrêts : aucun ne se retire').toBe(0);
    const ajoutee = compendium({ type: 'valeur', args: [...fixes(formulaire(atelier, 'valeur/stops/ajouter')), '50%'] }).zones;
    const ecrite = compendium({ type: 'valeur', args: [...fixes(formulaire(ajoutee, 'valeur/stops/50%')), '#808080'] }).zones;
    expect(retirer(ecrite), 'trois arrêts : chacun se retire').toBe(3);
    expect(refusDe(() => compendium({ type: 'valeur', args: [...fixes(formulaire(ecrite, 'valeur/stops/ajouter')), 'milieu'] })).categorie, 'une clé que le record n’admet pas').toBe('regle');
    const retiree = compendium(boutonDe(ecrite, 'valeur/stops/100%/retirer').jeu).zones;
    const r = compendium(boutonDe(retiree, 'enregistrer').jeu);
    expect((JSON.parse(r.donnees!.texte) as { id: string; stops: Record<string, string> }[]).find((t) => t.id === 'bois')!.stops).toEqual({ '0%': '#4d7a38', '50%': '#808080' });
  });

  it('les recettes d’invention offrent un seul sélecteur de résultats et seuls les composants des recettes posées', () => {
    const { compendium } = auPoste();
    const jouer = (b: Bouton) => compendium(b.jeu).zones;
    const ouverte = compendium({ ouvrir: true, categorie: 'activities', id: 'invention-5e' }).zones;
    const atelier = jouer(boutonDe(ouverte, 'modifier'));
    const choixDe = (zones: ZonesDuCompendium, id: string) => {
      const liste = zones['compendium.atelier'].find((e): e is Choix => (e.type === 'choix' || e.type === 'liste') && e.id === id);
      expect(liste, id).toBeDefined();
      return liste!;
    };
    const choixDeComposant = (zones: ZonesDuCompendium, chemin: string, composant: string) =>
      choixDe(zones, chemin).valeurs.find(({ jeu }) => 'args' in jeu && jeu.args[2] === composant)!;
    const racine = 'valeur/recettes';
    const posees = (zones: ZonesDuCompendium) => zones['compendium.atelier']
      .filter(({ id, type }) => type === 'ligne' && /^valeur\/recettes\/[^/]+$/.test(id)).map(({ id }) => id);
    const resultat = `${racine}/tromblon`;
    expect(atelier['compendium.atelier'].filter(({ id }) => /^valeur\/recettes\/[^/]+\/ajouter$/.test(id)).map(({ id }) => id))
      .toEqual([`${racine}/pistolet-a-repetition/ajouter`]);
    const ajout = choixDe(atelier, `${racine}/ajouter`);
    expect(ajout.valeurs.some(({ id }) => id === `${racine}/ajouter/pistolet-a-repetition`)).toBe(false);
    const ajoutee = jouer(boutonDe(atelier, `${racine}/ajouter/tromblon`));
    expect(posees(ajoutee)).toContain(resultat);
    const premier = jouer(choixDeComposant(ajoutee, `${resultat}/ajouter`, 'pistolet'));
    const deux = jouer(choixDeComposant(premier, `${resultat}/ajouter`, 'arc'));
    expect(choixDeComposant(deux, `${resultat}/0`, 'pistolet').presse).toBe(true);
    expect(choixDeComposant(deux, `${resultat}/1`, 'arc').presse).toBe(true);
    const editee = jouer(choixDeComposant(deux, `${resultat}/1`, 'arc-long'));
    expect(choixDeComposant(editee, `${resultat}/1`, 'arc-long').presse).toBe(true);
    const retiree = jouer(boutonDe(editee, `${resultat}/retirer`));
    expect(posees(retiree)).toEqual([`${racine}/pistolet-a-repetition`]);
    const r = compendium(boutonDe(retiree, 'enregistrer').jeu);
    expect((JSON.parse(r.donnees!.texte) as { id: string; recettes?: Record<string, string[]> }[]).find(({ id }) => id === 'invention-5e')?.recettes)
      .toEqual({ 'pistolet-a-repetition': ['pistolet', 'pistolet'] });
  });

  it('la famille du kit d’escalier d’un terrain bâti se choisit parmi celles de son énumération, puis s’enregistre (#4471)', () => {
    const { compendium } = auPoste();
    const atelier = compendium(boutonDe(compendium({ ouvrir: true, categorie: 'terrains', id: 'plancher' }).zones, 'modifier').jeu).zones;
    const familles = atelier['compendium.atelier'].find((e): e is Choix => e.type === 'choix' && e.id === 'valeur/kitDEscalier');
    expect(familles?.valeurs.map((v) => [v.libelle, v.presse])).toEqual([['Bois', true], ['Pierre', false]]);
    const ecrite = compendium(familles!.valeurs.find((v) => v.libelle === 'Pierre')!.jeu).zones;
    const r = compendium(boutonDe(ecrite, 'enregistrer').jeu);
    expect(r.donnees!.fichier).toBe('terrains.json');
    expect((JSON.parse(r.donnees!.texte) as { id: string; kitDEscalier?: string }[]).find((t) => t.id === 'plancher')!.kitDEscalier).toBe('pierre');
  });
});
