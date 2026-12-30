import { expect, it } from 'vitest';
import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { buildWeapon } from '../engine/items/arme';
import { ciblePsy, identiteDeCiblage } from '../engine/psych/ciblage';
import { ouvrirLeBanc } from './banc.testkit';
import { refusDuChoixNomme, reglageDuChoixDeFenetre, semaineAReprendre } from './choixDeFenetre';
import { DESIGNATIONS } from './designations';
import { type Jeu } from './etat';
import { choixDInterlude } from './interlude/choix';
import { appliquerLActivite } from './interlude/resolution';
import { etapeDActivite } from './interlude/activite';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { choixDeLaBataille, type MassBattleState } from './chocDeBataille';
import { flowFromEffects } from './monde/flow';
import { seaActivitiesCatalog, validationsDeLaSemaineEnMer } from './seaActivities';
import { brouillonDe } from './verdictsDInterlude/composition';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { estJete } from '../engine/tests';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const { compagnies, compagnieDuGroupe, detenus } = etatInitialDuJeu();

type SortDeTest = NonNullable<LivreDeTest['spells.json']>[number];

const commun: SortDeTest = {
  id: 'sort-commun', label: 'Sort du premier livre', type: 'spells', ecole: 'Magie des Arcanes', famille: 'arcane',
  subType: null, cn: 0, range: null, target: null, duration: null, desc: '', source: { book: 'livre-de-base', page: 238 },
};
const exclusif: SortDeTest = { ...commun, id: 'sort-exclusif', label: 'Sort exclusif' };
const etatDesSorts = (sorts: SortDeTest[]): Jeu & CatalogueDeLaPartie =>
  ({ catalogue: catalogueDeTest({ 'spells.json': sorts }) } as Jeu & CatalogueDeLaPartie);

it('les ids et les noms des sorts suivent le catalogue de chaque partie', () => {
  const a = etatDesSorts([commun, exclusif]);
  const b = etatDesSorts([{ ...commun, label: 'Sort du second livre' }]);
  const sorts = DESIGNATIONS.IdDeSort;
  for (const [etat, ids, nomCommun, nomExclusif] of [
    [a, [commun.id, exclusif.id], 'Sort du premier livre', 'Sort exclusif'],
    [b, [commun.id], 'Sort du second livre', null],
    [a, [commun.id, exclusif.id], 'Sort du premier livre', 'Sort exclusif'],
  ] as const) {
    expect(sorts.lire(etat)).toEqual(ids);
    const { proxy, revoke } = Proxy.revocable(etat, {});
    const nommer = sorts.nom(proxy);
    revoke();
    expect(nommer(commun.id)).toBe(nomCommun);
    expect(nommer(exclusif.id)).toBe(nomExclusif);
    expect(nommer('sort-absent')).toBeNull();
  }
});

it('lit et nomme les disciplines de dressage marquées dans le catalogue de la partie', () => {
  type TraitDeTest = NonNullable<LivreDeTest['traits.json']>[number];
  const magie: TraitDeTest = {
    id: 'dresse-magie', type: 'traits', label: 'Magie', desc: '', source: { book: 'livre-de-base', page: 339 },
  };
  const guerre: TraitDeTest = { ...magie, id: 'dresse-guerre', label: 'Guerre A', disciplineDeDressage: true };
  const a = catalogueDeTest({ 'traits.json': [guerre, { ...magie, disciplineDeDressage: true }] });
  const b = catalogueDeTest({ 'traits.json': [{ ...guerre, label: 'Guerre B' }, magie] });
  const banc = ouvrirLeBanc();
  const disciplines = DESIGNATIONS.IdDeDisciplineDeDressage;
  for (const [catalogue, ids, nomGuerre, nomMagie] of [
    [a, [guerre.id, magie.id], 'Guerre A', 'Magie'],
    [b, [guerre.id], 'Guerre B', null],
    [a, [guerre.id, magie.id], 'Guerre A', 'Magie'],
  ] as const) {
    const etat = { ...banc.getState(), catalogue };
    expect(disciplines.lire(etat)).toEqual(ids);
    const nom = disciplines.nom(etat);
    expect(nom(guerre.id)).toBe(nomGuerre);
    expect(nom(magie.id)).toBe(nomMagie);
  }
});

it('lit les activités en mer et filtre les choix en escale selon le catalogue de la partie', () => {
  type ActiviteDeTest = NonNullable<LivreDeTest['activities.json']>[number];
  const cartographie: ActiviteDeTest = {
    id: 'cartographie', type: 'activities', label: 'Cartographie A', contexts: ['mer'], resolver: 'seaChart',
    icon: 'navigation/campagne', source: { book: 'mer-des-griffes', page: 130 },
  };
  const entretien: ActiviteDeTest = {
    id: 'entretien-du-navire', type: 'activities', label: 'Entretien du navire', contexts: ['mer'], resolver: 'shipMaintenance',
    icon: 'voyage/reparer', source: { book: 'mer-des-griffes', page: 134 },
  };
  const etat = ouvrirLeBanc().getState();
  const a = { ...etat, catalogue: catalogueDeTest({ 'activities.json': [cartographie, entretien] }) };
  const b = { ...etat, catalogue: catalogueDeTest({ 'activities.json': [{ ...cartographie, label: 'Cartographie B' }] }) };
  const activites = DESIGNATIONS.IdDActiviteEnMer;
  for (const [partie, ids, nomCarte, nomEntretien, idsEnEscale] of [
    [a, [cartographie.id, entretien.id], 'Cartographie A', entretien.label, [entretien.id]],
    [b, [cartographie.id], 'Cartographie B', null, []],
    [a, [cartographie.id, entretien.id], 'Cartographie A', entretien.label, [entretien.id]],
  ] as const) {
    expect(activites.lire(partie)).toEqual(ids);
    const nom = activites.nom(partie);
    expect(nom(cartographie.id)).toBe(nomCarte);
    expect(nom(entretien.id)).toBe(nomEntretien);
    expect(seaActivitiesCatalog('escale-du-test', partie.catalogue).map((activite) => activite.id)).toEqual(idsEnEscale);
  }
});

it('valide la semaine avec l’activité ouverte dans le catalogue de la partie', () => {
  const activite: NonNullable<LivreDeTest['activities.json']>[number] = {
    id: 'mer-locale', label: 'Activité locale', type: 'activities', contexts: ['mer'],
    icon: 'navigation/activite', source: { book: 'mer-des-griffes', page: 130 },
  };
  const catalogue = catalogueDeTest({ 'activities.json': [activite] });
  const heros = combattantDeTest({ id: 'marin', camp: 'groupe' });
  const banc = ouvrirLeBanc();
  const jour = { kmFrom: 0, kmTo: 40, hours: 24, lines: [] };
  banc.setState({
    party: [heros],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() },
    travelPlan: {
      routeId: 'traversee', fromPlaceId: lieuDeTest('port-depart'), toPlaceId: lieuDeTest('port-arrivee'), mode: 'mer',
      km: 80, kmDone: jour.kmTo, hoursPerDay: jour.hours, diseasesAtStart: [], interrupted: false,
    },
    pendingSeaActivities: {
      picks: { [heros.id]: { activityId: activite.id } },
      day: jour,
    },
  });
  const get = () => ({ ...banc.getState(), catalogue });
  const choix = reglageDuChoixDeFenetre(get(), 'activitesEnMer', 'activite', heros.id);
  expect(choix.valeurs).toContainEqual({ valeur: activite.id, libelle: activite.label, refus: null });
  expect(semaineAReprendre(get())).toBe(false);
  validationsDeLaSemaineEnMer(get, banc.setState).activitesEnMer();
  expect(get().pendingSeaActivities).toBeNull();
  expect(get().pendingRest).toMatchObject({ travelHalt: true, places: { bord: true }, perHero: { [heros.id]: { lodging: 'bord' } } });
  expect(get().travelPlan?.log).toEqual([jour]);
});

it('désigne chaque site et ses fouilles dans le catalogue de la partie', () => {
  const idSite = 'site-temoin';
  const idFouille = 'restes-d-expedition';
  const etatDesSites = (site: string, fouille: string) => ({
    catalogue: catalogueDeTest({
      'sites.json': [{
        id: 'table-temoin', type: 'sites', label: 'Sites témoins', die: { n: 1, sides: 10 },
        entries: [
          { id: idSite, label: site, min: 1, max: 5, fouilles: [idFouille] },
          { id: 'autre-site', label: 'Autre site', min: 6, max: 10, fouilles: [idFouille] },
        ],
      }],
      'activities.json': [
        { id: idFouille, label: fouille, type: 'activities', icon: 'interface/rechercher', contexts: [], source: { book: 'lustria', page: 208 } },
        { id: 'autre-activite', label: 'Autre activité', type: 'activities', icon: 'navigation/activite', contexts: [], source: { book: 'lustria', page: 208 } },
      ],
    }),
  } as Jeu & CatalogueDeLaPartie);
  const a = etatDesSites('Site A', 'Fouille A');
  const b = etatDesSites('Site B', 'Fouille B');
  const sites = DESIGNATIONS.IdDeRangeeDeSite;
  const fouilles = DESIGNATIONS.IdDeFouille;
  for (const [etat, site, fouille] of [
    [a, 'Site A', 'Fouille A'], [b, 'Site B', 'Fouille B'], [a, 'Site A', 'Fouille A'],
  ] as const) {
    expect(sites.lire(etat)).toEqual([idSite, 'autre-site']);
    expect(fouilles.lire(etat)).toEqual([idFouille]);
    const nomDeSite = sites.nom(etat);
    const nomDeFouille = fouilles.nom(etat);
    expect(nomDeSite(idSite)).toBe(site);
    expect(nomDeFouille(idFouille)).toBe(fouille);
    expect(nomDeSite('id-absent')).toBeNull();
    expect(nomDeFouille('id-absent')).toBeNull();
  }
});

it('nomme le dépôt choisi même après le départ du héros d’un autre dépôt', () => {
  const heros = combattantDeTest({ id: 'heros-present', label: 'Hilde', camp: 'groupe' });
  const etatDesDepots: Pick<Jeu, 'battle' | 'party' | 'possessions' | 'compagnies' | 'compagnieDuGroupe' | 'detenus' | 'bank'> & CatalogueDeLaPartie = {
    battle: null, party: [heros], possessions: [], compagnies, compagnieDuGroupe, detenus,
    bank: [
      { uid: 'depot-orphelin', heroId: 'heros-renvoye', kind: 'planque', brass: 24, rate: 0 },
      { uid: 'depot-valide', heroId: heros.id, kind: 'planque', brass: 48, rate: 0 },
    ],
    catalogue: catalogueDeTest({}),
  };
  const etat = etatDesDepots as Jeu & CatalogueDeLaPartie;
  const depots = DESIGNATIONS.IdDeDepot;
  expect(depots.lire(etat)).toEqual(['depot-orphelin', 'depot-valide']);
  const { proxy, revoke } = Proxy.revocable(etat, {});
  const nommer = depots.nom(proxy);
  revoke();
  expect(nommer('depot-valide')).toContain(heros.label);
  expect(nommer('depot-inconnu')).toBeNull();
  expect(() => nommer('depot-orphelin')).toThrow('héros du dépôt');
});

it('lit les scènes de la situation et les postes proposés dans le catalogue de chaque bataille', () => {
  const id = 'scene-du-round';
  const epreuve: NonNullable<LivreDeTest['activities.json']>[number] = {
    id, label: 'Épreuve du premier livre', type: 'activities', icon: 'navigation/activite',
    contexts: ['bataille-round'], sceneKind: 'test', source: { book: 'archives-de-l-empire-2', page: 149 },
    tests: [{ characteristic: 'endurance', difficulty: 'intermediaire' }],
  };
  const combat = { ...epreuve, label: 'Combat du second livre', sceneKind: 'combat' } as const;
  const massBattle: MassBattleState = {
    allie: { label: 'Alliés', combatant: combattantDeTest({ id: 'allies' }) },
    ennemi: { label: 'Ennemis', combatant: combattantDeTest({ id: 'ennemis' }) },
    phase: 'round', plannedRounds: 1, round: 1, modificateurAllie: 0, firstRoundBonus: 0, planningBonus: 0,
    activitiesDone: [], pool: [id], situationSize: 1, situation: [id], imposed: [], activeThreats: [],
    resolvedScenes: [], actedHeroes: [], assignment: {}, ralliedHeroes: [], sceneState: {},
  };
  const heros = combattantDeTest({ id: 'heros-de-la-bataille', camp: 'groupe' });
  const banc = ouvrirLeBanc({ etat: { party: [heros], screen: 'massBattle', massBattle } });
  const etat = banc.getState();
  const a = { ...etat, catalogue: catalogueDeTest({ 'activities.json': [epreuve] }) };
  const b = { ...etat, catalogue: catalogueDeTest({ 'activities.json': [combat] }) };
  const scenes = DESIGNATIONS.IdDeSceneDeBataille;
  const postes = DESIGNATIONS.IdDePosteDeBataille;
  for (const [partie, postesAttendus, libelle] of [
    [a, [id], epreuve.label],
    [b, [], combat.label],
    [a, [id], epreuve.label],
  ] as const) {
    expect(scenes.lire(partie)).toEqual([id]);
    expect(postes.lire(partie)).toEqual(postesAttendus);
    const { proxy, revoke } = Proxy.revocable(partie, {});
    const nomDeScene = scenes.nom(proxy);
    const nomDePoste = postes.nom(proxy);
    revoke();
    expect(nomDeScene(id)).toBe(libelle);
    expect(nomDePoste(id)).toBe(libelle);
    expect(nomDeScene('scene-absente')).toBeNull();
    expect(nomDePoste('scene-absente')).toBeNull();

    const scene = reglageDuChoixDeFenetre(partie, 'batailleDeMasse', 'scene');
    const sansPoste = postesAttendus.length ? { motif: 'aucunPoste', action: libelle } : null;
    expect(scene.valeurs).toEqual([{ valeur: id, libelle, refus: sansPoste }]);
    expect(refusDuChoixNomme(partie, 'batailleDeMasse', 'scene', id)).toEqual(sansPoste);

    banc.setState({ massBattle });
    const get = () => ({ ...banc.getState(), catalogue: partie.catalogue });
    const poste = reglageDuChoixDeFenetre(get(), 'batailleDeMasse', 'ajouterAuPoste', heros.id);
    expect(poste.valeurs).toEqual(postesAttendus.map((valeur) => ({ valeur, libelle, refus: null })));
    const refus = refusDuChoixNomme(get(), 'batailleDeMasse', 'ajouterAuPoste', id, heros.id);
    expect(refus).toEqual(postesAttendus.length ? null : { motif: 'choixFerme' });
    if (refus === null) choixDeLaBataille(get, banc.setState).batailleDeMasse.ajouterAuPoste(id, heros.id);
    expect(get().massBattle?.assignment[id]).toEqual(postesAttendus.length ? [heros.id] : undefined);
  }
});

it('compose et confirme l’activité locale de l’interlude sous le catalogue de la partie', () => {
  const id = 'activite-interlude-locale';
  const activite: NonNullable<LivreDeTest['activities.json']>[number] = {
    id, label: 'Activité du premier livre', type: 'activities', contexts: ['interlude'], icon: 'navigation/activite',
    tests: [{ characteristic: 'endurance', difficulty: 'intermediaire' }], endeavours: 1,
    source: { book: 'livre-de-base', page: 195 },
  };
  const autre = { ...activite, label: 'Activité du second livre', endeavours: 2 };
  const a = catalogueDeTest({ 'activities.json': [activite], 'reglesOptionnelles.json': REGLES_DES_FLUX });
  const b = catalogueDeTest({ 'activities.json': [autre], 'reglesOptionnelles.json': REGLES_DES_FLUX });
  const heros = combattantDeTest({ id: 'heros-de-l-interlude', camp: 'groupe' });
  const interlude: NonNullable<Jeu['interlude']> = {
    semaines: 2, phase: 'activities', perHero: { [heros.id]: { left: 2, granted: 2, revenueBrass: 0 } },
  };
  const banc = ouvrirLeBanc({ etat: { party: [heros], interlude } });
  expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'activite', heros.id).valeurs)
    .not.toContainEqual(expect.objectContaining({ valeur: id }));

  for (const [catalogue, def] of [[a, activite], [b, autre], [a, activite]] as const) {
    banc.setState({ interlude });
    const get = () => ({ ...banc.getState(), catalogue });
    const choix = choixDInterlude(get, banc.setState).interlude;
    const composition = reglageDuChoixDeFenetre(get(), 'interlude', 'activite', heros.id);
    expect(composition.valeurs).toEqual([{ valeur: id, libelle: def.label, refus: null }]);
    expect(refusDuChoixNomme(get(), 'interlude', 'activite', id, heros.id)).toBeNull();
    choix.activite(id, heros.id);
    expect(reglageDuChoixDeFenetre(get(), 'interlude', 'activite', heros.id).courant).toBe(id);

    const pratique = reglageDuChoixDeFenetre(get(), 'interlude', 'pratiquer', heros.id);
    expect(pratique.valeurs).toEqual([{ valeur: true, libelle: expect.any(String), refus: null }]);
    expect(refusDuChoixNomme(get(), 'interlude', 'pratiquer', true, heros.id)).toBeNull();
    choix.pratiquer(true, heros.id);
    const { etape } = etapeDActivite(get())!;
    expect(etape.meta?.activiteEnCours).toMatchObject({ activityId: id, label: def.label });
    expect(estJete(etape.result)).toBe(false);

    const jetee = { ...etape, result: { roll: 20, target: 40, sl: drFixe(2), success: verdictFixe(true) } };
    const appliquer = () => appliquerLActivite(get, banc.setState, jetee, get().party[0], { steps: [jetee], index: 0 });
    const interludeCompose = get().interlude!;
    if (catalogue === b) {
      const st = interludeCompose.perHero[heros.id]!;
      banc.setState({ interlude: { ...interludeCompose, perHero: { ...interludeCompose.perHero, [heros.id]: { ...st, left: 1 } } } });
      expect(appliquer()).toBeUndefined();
      expect(get().interlude?.perHero[heros.id]?.left).toBe(1);
      expect(get().refus?.raison).toEqual({ motif: 'noActivityLeft', qui: nomDe(heros) });
    }
    banc.setState({ interlude: interludeCompose, pendingCascade: null });
    appliquer();
    expect(get().interlude?.perHero[heros.id]?.left).toBe(2 - (def.endeavours ?? 1));
  }
});

it('classe la qualité choisie de l’ouvrage selon le catalogue de la partie', () => {
  const id = 'qualite-temoin';
  const objet: NonNullable<LivreDeTest['qualities.json']>[number] = {
    id, type: 'qualities', label: 'Qualité témoin', polarite: 'atout', subType: 'objet', desc: '',
    source: { book: 'livre-temoin', page: 1 },
  };
  const arme = { ...objet, id: 'qualite-arme-temoin', subType: 'arme' } as const;
  const a = catalogueDeTest({ 'qualities.json': [objet, arme] });
  const b = catalogueDeTest({ 'qualities.json': [{ ...objet, polarite: 'defaut' }, arme] });
  const heros = combattantDeTest({ id: 'artisan-temoin', camp: 'groupe' });
  const banc = ouvrirLeBanc();
  const { ajouterLaQualite } = choixDInterlude(banc.getState, banc.setState).interlude;
  const designation = DESIGNATIONS.IdDeQualiteDArtisanat;

  for (const [catalogue, atouts, defauts] of [[a, [id], []], [b, [], [id]], [a, [id], []]] as const) {
    const composition = brouillonDe(undefined, 'ouvrage-temoin');
    banc.setState({
      catalogue, party: [heros],
      interlude: {
        semaines: 1, phase: 'activities',
        perHero: { [heros.id]: { left: 3, granted: 3, revenueBrass: 0, composition } },
      },
    });
    expect(designation.lire(banc.getState())).toEqual([id]);
    expect(designation.nom(banc.getState())(id)).toBeNull();
    ajouterLaQualite(id, heros.id);
    expect(banc.getState().interlude?.perHero[heros.id]?.composition).toMatchObject({ atouts, defauts });
  }
});

it('nomme le Trait psychologique porté et son groupe sous le catalogue de la partie', () => {
  const groupe = 'groupe-du-temoin';
  const type = 'haine';
  const cible = ciblePsy.groupe(groupe);
  const cle = identiteDeCiblage(type, cible);
  const heros = combattantDeTest({ id: 'porteur-du-trait', camp: 'groupe', psychTraits: [{ type, cible }] });
  const livre = (lettre: string) => catalogueDeTest({
    'groups.json': [{ id: groupe, type: 'groups', label: `Groupe ${lettre}` }],
    'psychology.json': [{
      id: type, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: `Psychologie ${lettre}`, targets: ['groupe', 'individu'],
      source: { book: 'livre-de-base', page: 1 },
    }],
  });
  const etat = { ...ouvrirLeBanc().getState(), party: [heros] };
  const a = { ...etat, catalogue: livre('A') };
  const b = { ...etat, catalogue: livre('B') };
  const traits = DESIGNATIONS.IdDeTraitPsyPorte;
  for (const [partie, libelle] of [[a, 'Psychologie A (Groupe A)'], [b, 'Psychologie B (Groupe B)'], [a, 'Psychologie A (Groupe A)']] as const) {
    expect(traits.lire(partie)).toEqual([cle]);
    const { proxy, revoke } = Proxy.revocable(partie, {});
    const nommer = traits.nom(proxy);
    revoke();
    expect(nommer(cle)).toBe(libelle);
  }
});

it('nomme l’objet à ramasser d’une action de décor sous le catalogue de la partie', () => {
  const id = 'objet-du-coffre';
  const scene = emptyScene('scene-du-coffre', 2, 2);
  scene.entities.push({
    id: 'coffre', kind: 'prop', pos: { x: 0, y: 0 },
    usable: { actions: [{ id: 'fouiller', flow: flowFromEffects([{ type: 'giveTrapping', objet: { id } }]) }] },
  });
  const livre = (label: string) => catalogueDeTest({
    'trappings.json': [{
      id, label, type: 'trappings', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [],
      price: null, source: { book: 'livre-de-base', page: 1 },
    }],
  });
  const etat = { ...ouvrirLeBanc().getState(), scene };
  const a = { ...etat, catalogue: livre('Objet A') };
  const b = { ...etat, catalogue: livre('Objet B') };
  const objets = DESIGNATIONS.IdDObjetRamassable;
  const cle = 'fouiller:eff:0';
  for (const [partie, libelle] of [[a, 'Objet A'], [b, 'Objet B'], [a, 'Objet A']] as const) {
    expect(objets.lire(partie)).toEqual([cle]);
    const { proxy, revoke } = Proxy.revocable(partie, {});
    const nommer = objets.nom(proxy);
    revoke();
    expect(nommer(cle)).toBe(libelle);
  }
});

it('nomme le lot en cale selon la fiche de marchandise du catalogue de la partie', () => {
  const lot = { uid: 'lot-en-cale', cargoId: 'marchandise-du-temoin', enc: 1, basePriceGold: 1 };
  const vessel = {
    uid: 'navire-1', vehicleId: 'barge-fluviale', label: 'La Mouette', cargo: [lot],
    jauges: moralDeTest(),
  } satisfies NonNullable<Jeu['vessel']>;
  const etat = { ...ouvrirLeBanc().getState(), vessel };
  const livre = (label: string) => catalogueDeTest({
    'cargoes.json': [{
      id: lot.cargoId, type: 'cargoes', voie: 'mer', label, price: { printemps: 1, ete: 1, automne: 1, hiver: 1 },
      source: { book: 'livre-temoin', page: 1 },
    }],
  });
  const a = { ...etat, catalogue: livre('Marchandise A') };
  const b = { ...etat, catalogue: livre('Marchandise B') };
  const sansFiche = { ...etat, catalogue: catalogueDeTest({}) };
  const cargaisons = DESIGNATIONS.IdDeCargaison;
  for (const [partie, libelle] of [
    [a, 'Marchandise A'], [b, 'Marchandise B'], [a, 'Marchandise A'], [sansFiche, null],
  ] as const) {
    expect(cargaisons.lire(partie)).toEqual([lot.uid]);
    const { proxy, revoke } = Proxy.revocable(partie, {});
    const nommer = cargaisons.nom(proxy);
    revoke();
    expect(nommer(lot.uid)).toBe(libelle);
  }
});

it('l’arme d’un Trait se désigne et se nomme comme une arme tenue, sans être un objet', () => {
  const griffes = buildWeapon({ uid: 'trait-arme@Griffes & Crocs', label: 'Griffes & Crocs', type: 'melee', damage: { plusBF: true, flat: 4 } });
  const etat = { ...ouvrirLeBanc().getState(), party: [combattantDeTest({ id: 'rat', weapons: [griffes] })] };
  expect(DESIGNATIONS.IdDArme.lire(etat)).toContain(griffes.uid);
  expect(DESIGNATIONS.IdDArme.nom(etat)(griffes.uid!)).toBe('Griffes & Crocs');
  expect(DESIGNATIONS.IdDObjet.lire(etat)).not.toContain(griffes.uid);
});
