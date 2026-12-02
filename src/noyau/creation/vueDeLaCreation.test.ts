/**
 * LA CRÉATION EN PAGES (#3328) : un hôte joue l'assistant page à page, chaque option par le geste qu'elle porte ; aucun
 * dé ne parle avant le geste qui le jette.
 */
import { describe, it, expect } from 'vitest';
import {
  buildHero,
  charRolls,
  draftFromHero,
  rollDraftDetails,
  carrieresOffertes,
  draftSpecies,
  draftWealth,
  dotationsDuNiveauSuivantOffertes,
  especesOffertes,
  languesDEspece,
  newDraft,
  pettySpellQuota,
  rollDraftCareer,
  rollDraftChars,
  rollDraftName,
  rollDraftSpecies,
  rollDraftTalents,
  rollDraftWealth,
  speciesSkillRefs,
  speciesTalentFixedEntries,
  speciesTalentRandomDrawn,
  tirerUneEspeceOfferte,
  withCareer,
  withCareerTalent,
  withCoastalSwap,
  withSpecies,
  type CreatorDraft,
} from './brouillon';
import { apresLeGeste, brouillonDeLaPartie, pagesDeCreation, rubriquesDeLaPage, type RubriqueDeCreation } from './vueDeLaCreation';
import {
  advancementLabel,
  careerLabelFor,
  carrieresAleatoires,
  dataLabel,
  especesAleatoires,
  eyes,
  fabricationAtouts,
  findQualityById,
  findSpellById,
  findTrappingById,
  libelleDeCouleur,
  names,
  offreDuJet,
  refLabel,
  species,
  tableDeCarrieres,
  talentsAleatoires,
  trappingRefLabel,
  varianteDe,
} from '../../data';
import { procedureDe } from './procedure';
import { avecDotations, CARRIERE_FIXTURE, DOTATIONS_FIXTURE } from '../../data/dotations.fixture';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { resetData, setDataset, type DatasetKey } from '../../data/overrides';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { resetRule, setRule } from '../../engine/policy';
import { enregistrerEntree } from '../../data/atelierDuCodex';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { codexLookupById } from '../codex/registry';
import { randomSpeciesTable, rollCareer, XP_CAREER_TOP3, XP_CHARS_KEPT, XP_CHARS_REASSIGNED, XP_SPECIES_ACCEPTED } from '../../engine/creation';
import { aucunDe, deFixe, deMin } from '../../engine/dice.testkit';

const rubrique = (r: RubriqueDeCreation[], id: string): RubriqueDeCreation => {
  const x = r.find((e) => e.id === id);
  if (!x) throw new Error(`aucune rubrique ${id} : ${r.map((e) => e.id).join(', ')}`);
  return x;
};
const options = (r: RubriqueDeCreation) => (r.genre === 'choix' ? r.options : []);
type Genre<G extends RubriqueDeCreation['genre']> = Extract<RubriqueDeCreation, { genre: G }>;
/** La rubrique d'id `id`, du genre `genre`. */
const du = <G extends RubriqueDeCreation['genre']>(r: RubriqueDeCreation[], id: string, genre: G): Genre<G> => {
  const x = rubrique(r, id);
  if (x.genre !== genre) throw new Error(`${id} : ${x.genre}, pas ${genre}`);
  return x as Genre<G>;
};
/** Le nom d'une option, `null` quand elle n'en porte pas. */
const nomDe = (o: ReturnType<typeof options>[number]): string | null => (o.genre === 'nom' ? o.nom : null);
/** Les Atouts d'une option, `null` quand elle n'en porte pas. */
const atoutsDe = (o: ReturnType<typeof options>[number]) => (o.genre === 'atouts' ? o.atouts : null);
/** Le nombre d'une option, `null` quand elle n'en porte pas. */
const nombreDe = (o: ReturnType<typeof options>[number]): number | null => (o.genre === 'nombre' ? o.n : null);
/** La donnée de la valeur d'id `id`. */
const donnee = (r: RubriqueDeCreation[], id: string) => du(r, id, 'valeur').donnee;

describe('la création en pages', () => {
  it('un brouillon neuf par rang, le même pour la même partie', () => {
    expect(brouillonDeLaPartie(7, 0)).toEqual(brouillonDeLaPartie(7, 0));
    expect(brouillonDeLaPartie(7, 1).seed).not.toBe(brouillonDeLaPartie(7, 0).seed);
  });

  it('les choix directs permettent de jouer une espèce, une carrière et une spécialité avant la répartition', () => {
    const initial = newDraft(7);
    const contexte = { choixComplets: true };
    expect(rubriquesDeLaPage(initial, 'species').some((r) => r.id === 'lignee')).toBe(false);
    const lignee = du(rubriquesDeLaPage(initial, 'species', contexte), 'lignee', 'choix');
    const humain = lignee.options.find((o) => o.geste.geste === 'espece' && o.geste.args[0] === 'humains-reiklander');
    expect(humain?.refus).toBeNull();
    const avecEspece = apresLeGeste(initial, humain!.geste);
    expect(avecEspece.speciesId).toBe('humains-reiklander');

    expect(rubriquesDeLaPage(avecEspece, 'career').some((r) => r.id === 'carriere')).toBe(false);
    const carrieres = du(rubriquesDeLaPage(avecEspece, 'career', contexte), 'carriere', 'choix');
    const ratier = carrieres.options.find((o) => o.geste.geste === 'carriere' && o.geste.args[0] === 'ratier');
    expect(ratier?.refus).toBeNull();
    const avecCarriere = apresLeGeste(avecEspece, ratier!.geste);
    expect(avecCarriere.careerId).toBe('ratier');
    expect(rubriquesDeLaPage(avecCarriere, 'skills.career').some((r) => r.id.startsWith('specialite/'))).toBe(false);

    const competence = rubriquesDeLaPage(avecCarriere, 'skills.career', contexte)
      .find((r) => r.genre === 'choix' && r.sujet?.genre === 'specialite' && r.sujet.competence.id === 'discretion');
    if (competence?.genre !== 'choix') throw new Error('La Discrétion du Ratier offre ses spécialités');
    const souterrains = competence.options.find((o) => o.geste.geste === 'specialiteDeCarriere' && o.geste.args[1] === 'souterrains');
    expect(souterrains?.refus).toBeNull();
    const specialise = apresLeGeste(avecCarriere, souterrains!.geste);
    expect(Object.values(specialise.specChoices)).toEqual(['souterrains']);
    expect(specialise.skillAdvances).toEqual({});
  });

  it('le nom offert se tire à la graine demandée', () => {
    const d = withSpecies(newDraft(7), 'humains-reiklander');
    const nom = du(rubriquesDeLaPage(d, 'details', { graineDuNom: 0 }), 'nom', 'geste');
    expect(nom.geste.args).toEqual([0]);
    expect(apresLeGeste(d, nom.geste).label).toBe(rollDraftName(d, 0).label);
  });

  it('aucun dé ne parle avant son geste : chaque tirage est un geste, son jet dit après', () => {
    const d = withCareer(withSpecies(brouillonDeLaPartie(7, 0), 'humains-reiklander'), 'soldat');
    for (const p of pagesDeCreation(d)) expect(rubriquesDeLaPage(d, p).filter((r) => r.genre === 'jet'), p).toEqual([]);
    const tirage = rubrique(rubriquesDeLaPage(d, 'chars'), 'tirage');
    expect(rubriquesDeLaPage(d, 'chars').filter((r) => r.id.startsWith('carac/')).map((r) => r.genre === 'valeur' && r.donnee.genre === 'carac' && r.donnee.valeur), 'les Caractéristiques se taisent avant les dés').toEqual(Array(10).fill(null));
    const tiree = apresLeGeste(d, (tirage as Extract<RubriqueDeCreation, { genre: 'geste' }>).geste);
    expect(rubriquesDeLaPage(tiree, 'chars').filter((r) => r.id.startsWith('carac/')).every((r) => r.genre === 'valeur' && r.donnee.genre === 'carac' && Number.isInteger(r.donnee.valeur)), 'puis se disent').toBe(true);
  });

  it('chaque option se choisit par son geste ; au-delà du quota, plus rien à répartir', () => {
    const d = brouillonDeLaPartie(7, 0);
    const halflings = options(rubrique(rubriquesDeLaPage(d, 'species'), 'famille')).find((o) => nomDe(o) === 'Halflings')!;
    expect(options(rubrique(rubriquesDeLaPage(apresLeGeste(d, halflings.geste), 'species'), 'famille')).filter((o) => o.choisie).map(nomDe)).toEqual(['Halflings']);

    let c = withCareer(withSpecies(d, 'humains-reiklander'), 'soldat');
    c = apresLeGeste(c, (rubrique(rubriquesDeLaPage(c, 'chars'), 'tirage') as Extract<RubriqueDeCreation, { genre: 'geste' }>).geste);
    const [premiere, seconde] = rubriquesDeLaPage(c, 'chars').filter((r) => r.id.startsWith('augmentation/'));
    c = apresLeGeste(c, options(premiere).find((o) => nombreDe(o) === 5)!.geste);
    expect(options(rubrique(rubriquesDeLaPage(c, 'chars'), seconde.id)).map((o) => [nombreDe(o), o.refus !== null])).toEqual([[0, false], [1, true], [2, true], [3, true], [4, true], [5, true]]);
  });

  it.each([
    ['hauts-elfes', 'haut-elfe', ['Citrine', 'Turquoise']],
    ['elfes-sylvains', 'elfe-sylvain', ['Châtain clair', 'Châtaigne']],
  ] as const)('affiche et restitue les deux couleurs de %s sans déplacer les autres jets', (espece, colonne, noms) => {
    const initial = withCareer(withSpecies(newDraft(7), espece), 'soldat');
    const physique = rubrique(rubriquesDeLaPage(initial, 'details'), 'physique');
    if (physique.genre !== 'geste') throw new Error('Le physique doit s’offrir aux dés');
    const tire = apresLeGeste(initial, physique.geste);
    const attendu = [{ id: 'marron-fonce', colonne }, { id: 'gris-pale', colonne }];
    const heros = buildHero(tire, idsDeTest, 'heros-elfe');
    expect(heros.details?.eyes).toEqual(attendu);
    const rouvert = draftFromHero(heros, 7);
    expect(rouvert.eyes).toEqual(attendu);
    expect(donnee(rubriquesDeLaPage(rouvert, 'details'), 'yeux')).toEqual({ genre: 'yeux', couleurs: attendu.map((ref, i) => ({ ref, nom: noms[i] })) });

    const autresTirages = (d: CreatorDraft) => ({
      carriere: rollDraftCareer(d).careerRolls,
      caracteristiques: charRolls(rollDraftChars(d)),
      bourse: rollDraftWealth(d).wealthRoll,
    });
    expect(autresTirages(tire)).toEqual(autresTirages(initial));
    expect(apresLeGeste(rollDraftChars(initial), physique.geste).eyes).toEqual(attendu);
  });

  it('choisit manuellement des rangées par leur id et peut laisser une seule couleur aux elfes', () => {
    const page = (d: CreatorDraft) => rubriquesDeLaPage(d, 'details');
    const prendre = (d: CreatorDraft, rubriqueId: string, rang: 0 | 1, id: string | null): CreatorDraft => {
      const o = options(rubrique(page(d), rubriqueId)).find((o) => o.geste.geste === 'couleurDesYeux'
        && o.geste.args[0] === rang && o.geste.args[1] === id);
      if (!o) throw new Error(`Choix d’yeux absent : ${id}`);
      return apresLeGeste(d, o.geste);
    };
    const initial = withCareer(withSpecies(newDraft(7), 'hauts-elfes'), 'soldat');
    const premier = prendre(initial, 'choixYeux', 0, 'au-choix');
    expect(premier.eyes).toEqual([{ id: 'au-choix', colonne: 'haut-elfe' }]);
    expect(rubrique(page(premier), 'physique')).toMatchObject({ genre: 'geste' });
    const deux = prendre(premier, 'choixSecondeCouleur', 1, 'bleu');
    expect(donnee(page(deux), 'yeux')).toEqual({ genre: 'yeux', couleurs: [{ ref: { id: 'au-choix', colonne: 'haut-elfe' }, nom: 'Jais' }, { ref: { id: 'bleu', colonne: 'haut-elfe' }, nom: 'Saphir' }] });
    const modifie = prendre(deux, 'choixYeux', 0, 'bleu');
    expect(buildHero(modifie, idsDeTest, 'heros-choisi').details?.eyes).toEqual([
      { id: 'bleu', colonne: 'haut-elfe' }, { id: 'bleu', colonne: 'haut-elfe' },
    ]);
    expect(prendre(modifie, 'choixSecondeCouleur', 1, null).eyes).toEqual([{ id: 'bleu', colonne: 'haut-elfe' }]);

    const passeHumain = withSpecies(deux, 'humains-reiklander');
    expect(donnee(page(passeHumain), 'yeux')).toEqual(donnee(page(deux), 'yeux'));
    expect(page(passeHumain).some((r) => r.id === 'choixSecondeCouleur')).toBe(false);
    expect(options(rubrique(page(passeHumain), 'choixYeux')).map(nomDe)).not.toContain('Au choix');
    expect(prendre(passeHumain, 'choixYeux', 0, 'vert').eyes).toEqual([{ id: 'vert', colonne: 'humain' }]);
  });
});

describe('les deux noms offerts aux ogres (ADE II 02 l.325-382)', () => {
  const ogre = withSpecies(newDraft(7), 'ogres');
  const reiklander = withSpecies(newDraft(7), 'humains-reiklander');
  const page = (d: CreatorDraft) => rubriquesDeLaPage(d, 'details');
  const tirer = (d: CreatorDraft, id: string) => {
    const r = rubrique(page(d), id);
    if (r.genre !== 'geste') throw new Error('Le nom doit s’offrir aux dés');
    return apresLeGeste(d, r.geste);
  };

  it('propose un nom traditionnel et un nom humain à l’Ogre', () => {
    expect(du(page(ogre), 'nom', 'geste').donnees).toEqual({ genre: 'nom', ogre: true });
    expect(du(page(ogre), 'nom-humain', 'geste')).toMatchObject({ geste: { geste: 'tirerUnNom', args: [expect.any(Number), 'humain'] }, donnees: null });
    expect(du(page(reiklander), 'nom', 'geste').donnees).toEqual({ genre: 'nom', ogre: false });
    expect(page(reiklander).map((r) => r.id).filter((id) => id.startsWith('nom'))).toEqual(['nom']);
    const traditionnel = tirer(ogre, 'nom');
    expect(traditionnel.label).toBe('Marenn');
    expect(donnee(page(traditionnel), 'nomTire')).toEqual({ genre: 'nom', nom: 'Marenn' });
    expect(tirer(ogre, 'nom-humain').label).toBe(tirer(reiklander, 'nom').label);
  });

  it('relit la banque humaine éditée au Codex quand le joueur choisit le nom humain', () => {
    const index = names.findIndex((pool) => pool.id === 'humain');
    const humain = names[index];
    const avant = tirer(ogre, 'nom-humain').label;
    const transaction = enregistrerEntree('names', {
      ...humain, maleFirstNames: ['Aubrin'], femaleFirstNames: ['Aubrine'], lastNames: ['Des Saules'],
    }, index, [], catalogueDuProcessus());
    if (!transaction.ok) throw new Error(transaction.erreurs.join(', '));
    transaction.poserALaBaseVivante();
    try {
      expect(transaction.texte).toContain('Des Saules');
      expect(tirer(ogre, 'nom-humain').label).toBe('Aubrin Des Saules');
      expect(tirer(reiklander, 'nom').label).toBe('Aubrin Des Saules');
      expect(tirer(ogre, 'nom').label).toBe('Marenn');
    } finally {
      resetData();
    }
    expect(tirer(ogre, 'nom-humain').label).toBe(avant);
  });

  it.each([
    ['une racine sans terminaison', { firstNameSuffixes: undefined }, 'vont de pair'],
    ['une banque vide', { firstNamePrefixes: undefined, firstNameSuffixes: undefined }, 'former un nom'],
    ['des composantes avec des noms de famille', { lastNames: ['Des Saules'] }, 'remplacent les listes de noms'],
    ['des composantes avec des suffixes patronymiques', { lastNameSuffixes: { M: ['sson'], F: ['sdottir'] } }, 'remplacent les listes de noms'],
    ['une terminaison blanche', { firstNameSuffixes: [' '] }, 'former un seul mot'],
    ['une racine à plusieurs mots', { firstNamePrefixes: ['Grum tar'] }, 'former un seul mot'],
  ] as const)('refuse %s au Codex', (_, champs, erreur) => {
    const index = names.findIndex((pool) => pool.id === 'ogre');
    const transaction = enregistrerEntree('names', { ...names[index], ...champs }, index, [], catalogueDuProcessus());
    if (transaction.ok) throw new Error('La banque aurait dû être refusée : ' + erreur);
    expect(transaction.erreurs.join(' ')).toContain(erreur);
  });

  it('relit une ancienne banque complète de prénoms et de noms de famille', () => {
    const index = names.findIndex((pool) => pool.id === 'ogre');
    const banque = names[index];
    const ancienne = enregistrerEntree('names', {
      ...banque, firstNamePrefixes: undefined, firstNameSuffixes: undefined,
      maleFirstNames: ['Athel'], femaleFirstNames: ['Athèle'], lastNames: ['Bauer'],
    }, index, [], catalogueDuProcessus());
    if (!ancienne.ok) throw new Error(ancienne.erreurs.join(', '));
    ancienne.poserALaBaseVivante();
    try {
      expect(tirer(ogre, 'nom').label).toBe('Athel Bauer');
    } finally {
      resetData();
    }
  });

  it('édite les deux composantes ogres au Codex et les relit dans le tirage traditionnel', () => {
    const index = names.findIndex((pool) => pool.id === 'ogre');
    const banque = names[index];
    const transaction = enregistrerEntree('names', { ...banque, firstNamePrefixes: ['Grum'], firstNameSuffixes: ['attha'] }, index, [], catalogueDuProcessus());
    if (!transaction.ok) throw new Error(transaction.erreurs.join(', '));
    transaction.poserALaBaseVivante();
    try {
      expect(transaction.texte).toContain('attha');
      expect(codexLookupById('names', 'ogre')?.sections).toEqual([
        { title: 'Racines de prénoms', layout: 'chips', rows: [{ t: 'text', text: 'Grum' }] },
        { title: 'Terminaisons de prénoms', layout: 'chips', rows: [{ t: 'text', text: 'attha' }] },
      ]);
      expect(tirer(ogre, 'nom').label).toBe('Grumattha');
    } finally {
      resetData();
    }
    expect(tirer(ogre, 'nom').label).toBe('Marenn');
  });
});

it('une couleur renommée au Codex suit le même héros rouvert dans la création', () => {
  const initial = withCareer(withSpecies(newDraft(7), 'humains-reiklander'), 'soldat');
  const d = rollDraftDetails(initial);
  const heros = buildHero(d, idsDeTest, 'heros-couleurs');
  const rouvert = draftFromHero(heros, 7);
  const yeux = () => rubrique(rubriquesDeLaPage(rouvert, 'details'), 'yeux');
  expect(heros.details?.eyes).toEqual([{ id: 'gris', colonne: 'humain' }]);
  expect(rouvert.eyes).toEqual(heros.details?.eyes);
  expect(yeux()).toMatchObject({ genre: 'valeur', donnee: { genre: 'yeux', couleurs: [{ ref: { id: 'gris', colonne: 'humain' }, nom: 'Gris' }] } });

  const index = eyes.findIndex((r) => r.id === 'gris');
  const rangee = eyes[index];
  const transaction = enregistrerEntree('eyes', { ...rangee, color: { ...rangee.color, humain: 'Gris perle' } }, index, [], catalogueDuProcessus());
  if (!transaction.ok) throw new Error(transaction.erreurs.join(', '));
  transaction.poserALaBaseVivante();
  try {
    expect(transaction.texte).toContain('Gris perle');
    expect(yeux()).toMatchObject({ genre: 'valeur', donnee: { genre: 'yeux', couleurs: [{ ref: { id: 'gris', colonne: 'humain' }, nom: 'Gris perle' }] } });
    expect(heros.details?.eyes).toEqual([{ id: 'gris', colonne: 'humain' }]);
  } finally {
    resetData();
  }
});

describe('la race puis la lignée : les espèces se groupent par race (`refChar`), jamais par leur libellé `family`', () => {
  it('une lignée au `family` renommé reste dans sa race, sous le libellé de l’espèce canonique', () => {
    const origine = [...species];
    const renommee = origine.map((s) => (s.id === 'nains-norse' ? { ...s, family: 'Nains du Norsca' } : s));
    setDataset('species', renommee);
    try {
      const page = rubriquesDeLaPage(withSpecies(newDraft(1), 'nains'), 'species');
      const races = options(rubrique(page, 'famille')).map(nomDe);
      expect(races.filter((l) => l?.startsWith('Nains'))).toEqual(['Nains']);
      expect(options(rubrique(page, 'lignee')).map(nomDe)).toEqual(renommee.filter((s) => s.refChar === 'nain').map((s) => s.variant ?? s.label));
    } finally {
      setDataset('species', origine);
    }
  });
});

describe('les carrières offertes : celles que le tirage offre sur la table effective (LDB 05 l.204-212 ; MDG 09 l.9)', () => {
  /** Ce qu'offrent les jets de `rollCareer`, d100 de 1 à 100, à l'espèce du brouillon sous son remplacement, sans ou avec
   *  chaque rangée du second lancer (`offreDuJet`, `varianteDe`). */
  const tirees = (d: CreatorDraft) => {
    const sp = draftSpecies(d)!;
    return [...new Set(Array.from({ length: 100 }, (_, i) => {
      const { id } = rollCareer(sp, d.coastalSwap, deFixe(i + 1));
      return [...offreDuJet(sp, { id }), ...(varianteDe(id, sp)?.entries ?? []).flatMap((second) => offreDuJet(sp, { id, second }))];
    }).flat())].sort();
  };
  const offertes = (d: CreatorDraft) => carrieresOffertes(d).map((c) => c.id).sort();
  const brouillon = (speciesId: string, swap: boolean) => withCoastalSwap(withSpecies(newDraft(1), speciesId), swap);

  it('par espèce × remplacement, les offertes sont exactement les tirées', () => {
    for (const sp of species) for (const swap of [false, true]) {
      const d = brouillon(sp.id, swap);
      expect(offertes(d), `${sp.id} swap=${swap}`).toEqual(tirees(d));
    }
  });

  it('une colonne éditée au Codex qui porte une carrière de la Classe remplacée : la carrière tirée reste offerte', () => {
    const imprimes = structuredClone([...carrieresAleatoires]);
    try {
      // Officier (Côtiers, portion `cotiers-humain`) sans remplacement, Batelier (Riverains, colonne `humain`) avec.
      for (const [swap, document, id] of [[false, 'cotiers-humain', 'officier'], [true, 'humain', 'batelier']] as const) {
        const edite = structuredClone(imprimes);
        edite.find((x) => x.id === 'humain')!.entries[0].id = imprimes.find((x) => x.id === document)!.entries.find((r) => r.id === id)!.id;
        setDataset('carrieresAleatoires', edite);
        const d = brouillon('humains-reiklander', swap);
        expect(rollCareer(draftSpecies(d)!, swap, deMin).id).toBe(id);
        expect(offertes(d), `swap=${swap}`).toContain(id);
        expect(offertes(d), `swap=${swap}`).toEqual(tirees(d));
      }
    } finally {
      setDataset('carrieresAleatoires', imprimes);
    }
  });
});

describe('le second lancer : un geste offert au jet dont la carrière a une variante (AA 02 l.109-111 ; VDM 03 l.17-19)', () => {
  /** Le premier brouillon d'un Reiklander, graines 1.., dont le premier jet de carrière vérifie `voulu`. */
  const premierJetOu = (voulu: (d: CreatorDraft) => boolean) => {
    for (let graine = 1; graine < 5000; graine++) {
      const d = rollDraftCareer(withSpecies(newDraft(graine), 'humains-reiklander'));
      if (voulu(d)) return d;
    }
    throw new Error('aucune graine');
  };
  const aUneVariante = (d: CreatorDraft) => !!varianteDe(d.careerRolls[0].id, draftSpecies(d)!);

  it('offert sur un jet à variante, il tire le second d100, que le tirage dit, puis ne s’offre plus', () => {
    const soldat = premierJetOu((d) => d.careerRolls[0].id === 'soldat');
    const offert = du(rubriquesDeLaPage(soldat, 'career'), 'variante/0', 'geste');
    expect(offert.donnees).toEqual({ genre: 'variante', carriere: { id: 'soldat', nom: 'Soldat' } });
    const engage = apresLeGeste(soldat, offert.geste);
    const [jet] = engage.careerRolls;
    const page = rubriquesDeLaPage(engage, 'career');
    expect(page.filter((r) => r.id.startsWith('variante/')), 'fait, le second lancer ne s’offre plus').toEqual([]);
    expect(du(page, 'tirage', 'jet').jet, 'le tirage dit les deux d100').toEqual({ tirage: 'carriere', de: { n: 1, sides: 100 }, jets: [{ jet: jet.roll, second: jet.second!.roll }] });
  });

  it('absent sur un jet dont la carrière n’a pas de variante', () => {
    const sans = premierJetOu((d) => !aUneVariante(d));
    expect(rubriquesDeLaPage(sans, 'career').filter((r) => r.id.startsWith('variante/'))).toEqual([]);
  });
});

describe('les tirages disent le dé de leur table, jamais un littéral (#3578)', () => {
  /** Ce que la rubrique `tirage` de la page publie : le geste et ce qu'il tire, ou le jet tombé et son dé. */
  const tirage = (d: CreatorDraft, page: Parameters<typeof rubriquesDeLaPage>[1]) => {
    const r = rubrique(rubriquesDeLaPage(d, page), 'tirage');
    return r.genre === 'geste' ? r.donnees : r.genre === 'jet' && 'de' in r.jet ? r.jet.de : null;
  };
  const sousLeDeDe = <K extends DatasetKey>(cle: K, documents: Parameters<typeof setDataset<K>>[1], corps: () => void) => {
    const imprimes = [...documents];
    setDataset(cle, imprimes.map((x) => (typeof x === 'object' && 'die' in x ? { ...x, die: { n: 1, sides: 10 } } : x)));
    try { corps(); } finally { setDataset(cle, imprimes); }
  };
  const humain = () => withSpecies(newDraft(1), 'humains-reiklander');
  const d100 = { n: 1, sides: 100 };
  const d10 = { n: 1, sides: 10 };

  it('sans surcharge, le dé imprimé', () => {
    expect(tirage(newDraft(1), 'species')).toEqual({ genre: 'tirage', de: d100, gain: { px: 20 } });
    expect(tirage(humain(), 'career')).toEqual({ genre: 'tirage', de: d100, gain: { px: 50 } });
    expect(tirage(rollDraftCareer(humain()), 'career')).toEqual(d100);
    expect(tirage(humain(), 'skills.talents')).toEqual({ genre: 'talents', n: 3, des: [d100] });
  });

  it('sous un dé posé au Codex, le dé de la table tirée', () => {
    sousLeDeDe('especesAleatoires', especesAleatoires, () => expect(tirage(newDraft(1), 'species')).toEqual({ genre: 'tirage', de: d10, gain: { px: 20 } }));
    sousLeDeDe('carrieresAleatoires', carrieresAleatoires, () => {
      expect(tirage(humain(), 'career')).toEqual({ genre: 'tirage', de: d10, gain: { px: 50 } });
      expect(tirage(rollDraftCareer(humain()), 'career')).toEqual(d10);
    });
    sousLeDeDe('talentsAleatoires', talentsAleatoires, () => expect(tirage(humain(), 'skills.talents')).toEqual({ genre: 'talents', n: 3, des: [d10] }));
  });
});

describe('les possessions : l’Atout au choix d’une arme au choix suit son arme, à son adresse (LDB 60 l.9-32)', () => {
  it('un joker à Atout donne deux rubriques, l’arme puis l’Atout à `[...chemin, 0]`, et le geste de l’Atout pose sa valeur là', () => {
    avecDotations(CARRIERE_FIXTURE, DOTATIONS_FIXTURE, () => {
      const dot = adresseDeCreation.dotation;
      const d = withCareer(withSpecies(brouillonDeLaPartie(7, 0), 'humains-reiklander'), CARRIERE_FIXTURE);
      const page = rubriquesDeLaPage(d, 'trappings');
      const ids = page.map((r) => r.id);
      expect(ids.indexOf(dot([7, 0])), 'l’Atout suit l’arme').toBe(ids.indexOf(dot([7])) + 1);
      const armes = options(rubrique(page, dot([7])));
      expect(armes.length).toBeGreaterThan(0);
      expect(armes.map(nomDe), 'chaque arme se dit par son nom').toEqual(armes.map((o) => (o.geste.geste === 'dotation' ? dataLabel(findTrappingById(String(o.geste.args[1]))!.label) : null)));
      const atout = rubrique(page, dot([7, 0]));
      expect(options(atout).map(atoutsDe)).toEqual(fabricationAtouts().map((id) => [{ id, nom: dataLabel(findQualityById(id)!.label) }]));
      const solide = options(atout).find((o) => atoutsDe(o)?.[0].id === 'solide')!;
      const pose = apresLeGeste(d, solide.geste);
      expect(pose.trappingChoices?.[dot([7, 0])]).toBe('solide');
      expect(options(rubrique(rubriquesDeLaPage(pose, 'trappings'), dot([7, 0]))).filter((o) => o.choisie).map(atoutsDe)).toEqual([atoutsDe(solide)]);
    });
  });
});

describe('chaque rubrique se publie en données, que l’hôte compose (#4574)', () => {
  const soldat = (graine = 7) => withCareer(withSpecies(newDraft(graine), 'humains-reiklander'), 'soldat');
  /** Le dé de la Table de carrières aléatoires du brouillon `d`. */
  const deDeCarriere = (d: CreatorDraft) => tableDeCarrieres(draftSpecies(d)!.refCareer, d.coastalSwap).die;

  it('le tirage de l’espèce : le dé et ses PX, puis le jet, les espèces qu’il désigne et le gain', () => {
    const d = newDraft(1);
    const de = randomSpeciesTable(especesOffertes(d)).die;
    expect(du(rubriquesDeLaPage(d, 'species'), 'tirage', 'geste')).toMatchObject({ geste: { geste: 'tirerLEspece' }, donnees: { genre: 'tirage', de, gain: { px: XP_SPECIES_ACCEPTED } } });
    const tire = rollDraftSpecies(d);
    const page = rubriquesDeLaPage(tire, 'species');
    expect(du(page, 'tirage', 'jet').jet).toEqual({
      tirage: 'espece', de, jet: tire.speciesRoll!.roll,
      especes: tire.speciesRoll!.ids.map((id) => ({ id, nom: dataLabel(species.find((s) => s.id === id)!.label) })),
    });
    expect(donnee(page, 'px')).toEqual({ genre: 'gain', part: 'px', n: XP_SPECIES_ACCEPTED });
    expect(donnee(page, 'espece')).toEqual({ genre: 'entite', id: tire.speciesId, nom: dataLabel(draftSpecies(tire)!.label) });
  });

  it('les jets de carrière : deux de plus pour leurs PX, puis la relance sans gain', () => {
    const un = rollDraftCareer(withSpecies(newDraft(1), 'humains-reiklander'));
    const relance = (d: CreatorDraft) => du(rubriquesDeLaPage(d, 'career'), 'relance', 'geste').donnees;
    expect(relance(un)).toEqual({ genre: 'relance', de: deDeCarriere(un), gain: { px: XP_CAREER_TOP3 } });
    const trois = rollDraftCareer(un);
    expect(du(rubriquesDeLaPage(trois, 'career'), 'tirage', 'jet').jet).toMatchObject({ tirage: 'carriere', jets: trois.careerRolls.map((r) => ({ jet: r.roll, second: r.second?.roll ?? null })) });
    expect(trois.careerRolls).toHaveLength(3);
    expect(relance(trois)).toEqual({ genre: 'relance', de: deDeCarriere(trois), gain: {} });
  });

  it('la méthode et son gain, les compteurs et les paliers en nombres, chaque choix son sujet', () => {
    const d = soldat();
    const chars = rubriquesDeLaPage(d, 'chars');
    expect(du(chars, 'methode', 'choix').options.map((o) => o.genre === 'methode' && [o.methode, o.gain])).toEqual([['tire', { px: XP_CHARS_KEPT }], ['reassigne', { px: XP_CHARS_REASSIGNED }], ['repartition', {}]]);
    const [augmentation] = chars.filter((r) => r.id.startsWith('augmentation/'));
    expect(augmentation).toMatchObject({ genre: 'choix', sujet: { genre: 'augmentation', cle: augmentation.id.slice('augmentation/'.length) } });
    expect(options(augmentation).map(nombreDe)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(du(chars, 'destin', 'choix').sujet).toBeNull();
    const palier = du(rubriquesDeLaPage(d, 'skills.race'), 'palier/0', 'choix');
    const [ref] = speciesSkillRefs(d);
    expect(palier.sujet).toEqual({ genre: 'competence', id: ref.id, spec: ref.spec, nom: advancementLabel('skills', ref) });
    expect(palier.options.map((o) => o.genre === 'palier' && o.n)).toEqual([0, 3, 5]);
    const reparti = du(rubriquesDeLaPage(apresLeGeste(d, du(chars, 'methode', 'choix').options[2].geste), 'chars'), 'carac/force', 'choix');
    expect(reparti.sujet).toEqual({ genre: 'carac', cle: 'force' });
  });

  it('la bourse : son montant en Money et les faces de ses dés', () => {
    const d = rollDraftWealth(soldat());
    const { montant, faces } = draftWealth(d);
    expect(faces.length).toBeGreaterThan(0);
    expect(du(rubriquesDeLaPage(d, 'trappings'), 'bourse', 'jet').jet).toEqual({ tirage: 'bourse', montant, faces });
  });

  it('l’âge en années, la taille en centimètres, les couleurs par leur cellule ; sans taille, pas de rubrique de taille', () => {
    const d = rollDraftDetails(soldat());
    const page = rubriquesDeLaPage(d, 'details');
    expect(donnee(page, 'age')).toEqual({ genre: 'age', ans: d.age });
    expect(donnee(page, 'taille')).toEqual({ genre: 'taille', cm: d.height });
    expect(d.hair).toHaveProperty('colonne');
    expect(donnee(page, 'cheveux')).toEqual({ genre: 'cheveux', couleur: { ref: d.hair, nom: libelleDeCouleur('hairs', d.hair) } });
    expect(rubriquesDeLaPage({ ...d, height: undefined }, 'details').map((r) => r.id)).not.toContain('taille');
  });

  it('les Talents par id et spécialisation : acquis, tiré en double et sa relance', () => {
    const s = soldat();
    const [acquis] = speciesTalentFixedEntries(s);
    expect(donnee(rubriquesDeLaPage(s, 'skills.talents'), 'acquis/0')).toEqual({ genre: 'talent', id: acquis.id, spec: acquis.spec, nom: refLabel('talents', acquis), etat: null });
    const tire = rollDraftTalents(soldat(1));
    const double = speciesTalentRandomDrawn(tire).find((x) => x.doublon);
    if (!double) throw new Error('la graine 1 doit tirer un Talent en double');
    const page = rubriquesDeLaPage(tire, 'skills.talents');
    const talent = { id: double.ref.id, nom: refLabel('talents', { id: double.ref.id }) };
    expect(donnee(page, `tire/${double.adresse}`)).toEqual({ genre: 'talent', ...talent, etat: double.auMaxi ? 'auMaxi' : 'dejaPossede' });
    expect(du(page, `relance/${double.adresse}`, 'geste').donnees).toEqual({ genre: 'relanceDeTalent', talent });
  });

  it('le Talent de carrière : chaque option identifiée par son geste, sa spécialisation comprise', () => {
    const d = withCareer(withSpecies(newDraft(7), 'humains-reiklander'), 'artisan');
    const talents = (x: CreatorDraft) => du(rubriquesDeLaPage(x, 'skills.talents'), 'talentDeCarriere', 'choix').options;
    const refDe = (o: ReturnType<typeof talents>[number]) => (o.geste.geste === 'talentDeCarriere' ? o.geste.args[0] : null);
    const ids = talents(d).map((o) => refDe(o)!.id);
    const specialise = ids.find((id, i) => ids.indexOf(id) !== i);
    if (!specialise) throw new Error('la carrière doit offrir un Talent sous plusieurs spécialisations');
    const memes = talents(d).filter((o) => refDe(o)!.id === specialise);
    expect(new Set(memes.map((o) => refDe(o)!.spec)).size).toBe(memes.length);
    expect(memes.map(nomDe)).toEqual(memes.map((o) => refLabel('talents', refDe(o)!)));
    const choisi = apresLeGeste(d, memes[1].geste);
    expect(choisi.careerTalent).toEqual(refDe(memes[1]));
    expect(talents(choisi).filter((o) => o.choisie).map(nomDe)).toEqual([nomDe(memes[1])]);
  });

  it('les sorts de Magie mineure : leur quota au sujet, au-delà plus rien à répartir', () => {
    const d = withCareerTalent(withCareer(withSpecies(newDraft(7), 'humains-reiklander'), 'sorcier'), { id: 'magie-mineure' });
    const sorts = (x: CreatorDraft) => du(rubriquesDeLaPage(x, 'skills.talents'), 'sorts', 'choix');
    const quota = pettySpellQuota(d);
    expect(sorts(d).sujet).toEqual({ genre: 'sorts', quota });
    expect(sorts(d).options.map(nomDe)).toEqual(sorts(d).options.map((o) => (o.geste.geste === 'sortMineur' ? dataLabel(findSpellById(o.geste.args[0])!.label) : null)));
    expect(sorts(d).options.length).toBeGreaterThan(quota);
    const pleins = sorts(d).options.slice(0, quota).reduce((x, o) => apresLeGeste(x, o.geste), d);
    expect(sorts(pleins).options.slice(0, quota + 1).map((o) => [o.choisie, o.refus !== null]))
      .toEqual([...Array<[boolean, boolean]>(quota).fill([true, false]), [false, true]]);
  });

  it('la présentation : le total des PX et les Caractéristiques en nombres', () => {
    const d = rollDraftChars(soldat());
    const page = rubriquesDeLaPage(d, 'presentation');
    expect(donnee(page, 'px')).toMatchObject({ genre: 'pxTotal' });
    expect(donnee(page, 'carriere')).toEqual({ genre: 'entite', id: d.careerId, nom: careerLabelFor({ career: d.careerId, appearance: { sex: d.apparence.sex } }) });
    expect(page.filter((r) => r.id.startsWith('carac/')).every((r) => r.genre === 'valeur' && r.donnee.genre === 'carac' && Number.isInteger(r.donnee.valeur))).toBe(true);
  });
});

describe('la procédure 5e publie ses gains, ses dotations, ses langues et ses paliers en données (CRB 005-016)', () => {
  /** Le brouillon ouvert sous la règle `creation-5e`. */
  const neuf = (): CreatorDraft => {
    setRule('creation-5e', true);
    const d = newDraft(7);
    resetRule('creation-5e');
    return d;
  };
  /** Le brouillon 5e, l'espèce puis la carrière tirées. */
  const garde = (): CreatorDraft => rollDraftCareer(rollDraftSpecies(neuf()));

  it('l’espèce gardée vaut +1 Fortune, au geste puis en valeur', () => {
    const d = neuf();
    expect(du(rubriquesDeLaPage(d, 'species'), 'tirage', 'geste').donnees).toEqual({ genre: 'tirage', de: randomSpeciesTable(especesOffertes(d)).die, gain: { fortune: 1 } });
    expect(donnee(rubriquesDeLaPage(garde(), 'species'), 'fortune')).toEqual({ genre: 'gain', part: 'fortune', n: 1 });
  });

  it('le tirage parmi les espèces et carrières offertes ne pose aucun jet sur le brouillon', () => {
    const d = neuf();
    const especes = ['humains-reiklander', 'nains'];
    expect(tirerUneEspeceOfferte(d, deMin, { especes, carriere: 'ratier' })).toBe('humains-reiklander');
    expect(tirerUneEspeceOfferte(d, aucunDe, { especes, carriere: 'carriere-inexistante' })).toMatchObject({ refus: expect.any(String) });
    expect(tirerUneEspeceOfferte(d, aucunDe, { especes: ['humains-nordland'], carriere: 'ratier' })).toMatchObject({ refus: expect.any(String) });
    expect(d.speciesRoll).toBeUndefined();
    expect(d.speciesId).toBe('');
  });

  it('la carrière : la relance pour une dotation, le choix des dotations du niveau 2 et son quota, le gain en dotations', () => {
    const d = garde();
    const page = rubriquesDeLaPage(d, 'career');
    expect(du(page, 'relance', 'geste').donnees).toEqual({ genre: 'relance', de: tableDeCarrieres(draftSpecies(d)!.refCareer, d.coastalSwap).die, gain: { dotations: 1 } });
    const dotations = (x: CreatorDraft) => du(rubriquesDeLaPage(x, 'career'), 'dotationsDuNiveauSuivant', 'choix');
    const offertes = dotationsDuNiveauSuivantOffertes(d);
    expect(dotations(d).sujet).toEqual({ genre: 'dotationsDuNiveauSuivant', quota: 2 });
    expect(dotations(d).options.map(nomDe)).toEqual(offertes.map(trappingRefLabel));
    expect(offertes.length).toBeGreaterThan(2);
    const pleines = dotations(d).options.slice(0, 2).reduce((x, o) => apresLeGeste(x, o.geste), d);
    expect(dotations(pleines).options.slice(0, 3).map((o) => [o.choisie, o.refus !== null])).toEqual([[true, false], [true, false], [false, true]]);
    expect(donnee(page, 'dotations')).toEqual({ genre: 'gain', part: 'dotations', n: 2 });
  });

  it('les méthodes et le bonus de carrière qu’elles valent', () => {
    const page = rubriquesDeLaPage(rollDraftChars(garde()), 'chars');
    expect(du(page, 'methode', 'choix').options.map((o) => o.genre === 'methode' && o.gain)).toEqual([{ bonusDeCarriere: 6 }, { bonusDeCarriere: 3 }, {}]);
    expect(donnee(page, 'bonusDeCarriere')).toEqual({ genre: 'gain', part: 'bonusDeCarriere', n: 6 });
  });

  it('la langue courante et ses points, les seuls paliers que la procédure ouvre, les Augmentations par pas de 5', () => {
    const d = garde();
    const race = rubriquesDeLaPage(d, 'skills.race');
    const especes = procedureDe(d).especes;
    if (especes.type !== 'crb') throw new Error('la procédure 5e porte ses espèces CRB');
    const [ref] = languesDEspece(d).refs;
    expect(donnee(race, 'langue/0')).toEqual({ genre: 'langue', id: ref.id, spec: ref.spec, nom: refLabel('skills', ref), points: especes.pointsDesLangues });
    expect(du(race, 'palier/0', 'choix').options.map((o) => o.genre === 'palier' && o.n)).toEqual([0, 5]);
    const [competence] = rubriquesDeLaPage(d, 'skills.career').filter((r) => r.id.startsWith('competence/'));
    expect(options(competence).map(nombreDe)).toEqual([0, 5, 10, 15]);
  });

  it('la présentation : le Destin des premiers tirages gardés', () => {
    expect(donnee(rubriquesDeLaPage(rollDraftChars(garde()), 'presentation'), 'ohFickleFate')).toEqual({ genre: 'ohFickleFate', destin: 1 });
  });
});
