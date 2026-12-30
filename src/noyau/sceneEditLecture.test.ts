/**
 * Les lectures de l'édition de scène (#3508) : les fiches qu'un personnage posé nomme, les profils standard
 * (`LDB 77 l.7`) en tête ; les caps qu'une entité peut prendre, ceux que son type admet (`capDecorAdmis`).
 */
import { describe, expect, it } from 'vitest';
import { capsOfferts, DOCUMENTS, fichesDePersonnage } from './sceneEditLecture';
import { choixDuChamp, formulaireDe } from './porteursDuProjet';
import { sourceServie } from './edition/adresseDeProse';
import { emptyNarratif } from './monde/campaignNarratif';
import { type SceneEntity } from './monde/scene';
import { documentDeProjet } from './documentDeProjet';
import { decorBoiteDeTest, LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { ficheDeHerosDuPretire } from '../data/schemas/catalogue/valeursNeuves';
import { OBJET_DE_L_ATELIER } from '../data/schemas/catalogue/valeursNeuves.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { AFFAIRE, LIVRE_DU_GENERATEUR, TAVERNE } from '../data/schemas/defs/regles/generateurDeTest.testkit';
import type { z } from 'zod';
import type { conditionSchema } from '../data/schemas/grammaire/mecanique/conditions';
import type { FicheDeHerosEcrite } from '../data/schemas/grammaire/ficheDeHeros';
import { emptyScene } from './monde/sceneNeuve';

const VIDE = catalogueDeTest({});
const DECOR = decorBoiteDeTest(idDeFixtureSousCatalogue('prop', 'decor-de-lecture', undefined, VIDE));
const AXE = idDeFixtureSousCatalogue('axe', 'axe-de-projet-du-banc', undefined, VIDE);
const [STANDARD] = LIVRE_DU_PERSONNAGE['creatures.json'];
const { M, B: _blessures, ...caracteristiques } = STANDARD.char;
const ESPECE = idDeFixtureSousCatalogue('species', 'espece-de-lecture', undefined, VIDE);
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-du-pretire-de-lecture', undefined, VIDE);
const COMPETENCE = idDeFixtureSousCatalogue('skill', 'connaissance-du-banc-de-lecture', undefined, VIDE);
const OBJET = idDeFixtureSousCatalogue('trapping', OBJET_DE_L_ATELIER.id, undefined, VIDE);
const SOURCE = { book: 'livre-de-l-atelier-de-test', page: 1 };
const FICHE = {
  species: { id: ESPECE },
  carrieres: { [CARRIERE]: 1 },
  initiales: caracteristiques,
  charAdvances: { force: 2 },
  skills: [{ id: COMPETENCE, spec: 'rivieres', advances: 3 }, { id: COMPETENCE, spec: 'chemins', advances: 1 }],
  talents: [],
  trappings: [{ id: OBJET, count: { fixed: 2 } }],
  spells: [],
  fate: 2,
  resilience: 1,
} satisfies FicheDeHerosEcrite;
const PRETIRE = {
  ...FICHE, id: 'pretire-du-banc-de-lecture', type: 'pregens', label: 'Passeur du banc',
  desc: 'Prétiré de test.', xp: 7, motivation: { id: 'curieux' }, age: 31, sex: 'M', richesse: { monnaie: 'brass', count: { fixed: 3 } }, source: SOURCE,
} satisfies NonNullable<LivreDeTest['pregens.json']>[number];
const CAT = catalogueDeTest({
  'semences-de-scene.json': LIVRE_DE_SCENE['semences-de-scene.json'],
  'props.json': [DECOR],
  'creatures.json': [
    { ...STANDARD, id: 'second-personnage-de-lecture', label: 'Autre personnage de test' },
    { ...STANDARD, id: 'creature-sans-blessures-de-lecture', label: 'Créature sans Blessures', char: { M, ...caracteristiques } },
    STANDARD,
  ],
  'species.json': [{
    id: ESPECE, type: 'species', label: 'Espèce de test', source: { book: 'livre-de-base', page: 1 },
    refChar: { id: 'humain' }, refCareer: { id: 'humain' }, movement: M, fate: { fate: 0, resilience: 0, extra: 0 },
    baseChar: caracteristiques, skills: [], talents: [], grantGroups: [],
    profilStandard: { id: idDeFixtureSousCatalogue('creature', STANDARD.id, undefined, VIDE) },
  }],
  'axes.json': [{ id: AXE, type: 'axes', label: 'Axe du projet de test', maison: 'Axe du formulaire de test.' }],
  'classes.json': [{ id: 'citadins', type: 'classes', label: 'Classe du banc', trappings: [], source: SOURCE }],
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière du passeur', class: { id: 'citadins' }, source: SOURCE }],
  'careerLevels.json': [{
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau du passeur', carriere: { id: CARRIERE }, niveau: 1,
    skills: [], talents: [], characteristics: [], statut: { tier: 'bronze', standing: 2 }, trappings: [], source: SOURCE,
  }],
  'skills.json': [{
    id: COMPETENCE, type: 'skills', label: 'Connaissance du banc', acces: 'avancee', characteristic: 'intelligence',
    specs: [{ id: 'rivieres', label: 'Rivières' }, { id: 'chemins', label: 'Chemins' }], source: SOURCE,
  }],
  'trappings.json': [OBJET_DE_L_ATELIER],
  'pregens.json': [PRETIRE],
  'motivations.json': [{ id: 'curieux', type: 'motivations', label: 'Curieux', reconnue: [], source: SOURCE }],
});

describe('les lectures de l’édition', () => {
  it('les fiches d’un personnage : les créatures qui ont des Blessures, chacune une fois, les profils standard en tête', () => {
    const fiches = fichesDePersonnage(CAT).map((c) => c.id);
    const standard = new Set(profilsStandardDe(collectionDuCatalogue('species', CAT)));
    expect(new Set(fiches)).toEqual(new Set(collectionDuCatalogue('creatures', CAT).filter((c) => typeof c.char.B === 'number').map((c) => c.id)));
    expect(fiches).toHaveLength(new Set(fiches).size);
    const premiere = fiches.findIndex((id) => !standard.has(id));
    expect(fiches.slice(0, premiere).every((id) => standard.has(id)) && fiches.slice(premiere).every((id) => !standard.has(id))).toBe(true);
    expect(premiere).toBeGreaterThan(0);
  });

  it('les caps : les quatre cardinaux d’un décor du catalogue, les huit sinon', () => {
    const pos = { x: 0, y: 0 };
    expect(capsOfferts({ id: 'a', kind: 'prop', decor: { id: DECOR.id }, pos }, CAT)).toEqual(['N', 'E', 'S', 'O']);
    expect(capsOfferts({ id: 'b', kind: 'prop', decor: { id: 'decor-hors-catalogue' }, pos }, CAT)).toHaveLength(8);
    expect(capsOfferts({ id: 'c', kind: 'personnage', creature: { id: STANDARD.id }, pos }, CAT)).toHaveLength(8);
  });

  it('copie uniquement la part mécanique du prétiré sans reconstruire ses références', () => {
    const [pretire] = collectionDuCatalogue('pregens', CAT);
    const fiche = ficheDeHerosDuPretire(pretire);
    expect(fiche).toStrictEqual({ ...FICHE, sortsParDomaine: undefined, variante: undefined, options: undefined });
    expect(fiche).not.toBe(pretire);
    expect(fiche.species).toBe(pretire.species);
    expect(fiche.carrieres).toBe(pretire.carrieres);
    expect(fiche.skills).toBe(pretire.skills);
    expect(fiche.trappings).toBe(pretire.trappings);
  });

  it('propose au personnage les copies des seuls prétirés de son catalogue', () => {
    const scene = emptyScene('atelier-de-lecture', 4, 4, CAT);
    const projet = { scenes: [scene], narratif: emptyNarratif() };
    const personnage: SceneEntity = { id: 'passeur', kind: 'personnage', pos: { x: 1, y: 1 }, heros: FICHE };
    const cadre = { scene, projet, source: sourceServie(null), catalogue: CAT };

    expect(choixDuChamp('entite', personnage, ['heros'], cadre)).toEqual([
      { libelle: expect.stringContaining(PRETIRE.label), valeur: { ...FICHE, variante: undefined }, refus: null },
    ]);
    expect(choixDuChamp('entite', personnage, ['heros'], { ...cadre, catalogue: VIDE })).toEqual([]);
    expect(choixDuChamp('entite', personnage, ['statblock'], cadre)?.[0]).toMatchObject({
      valeur: { type: 'statblock', label: LIVRE_DE_SCENE['semences-de-scene.json'].profil, char: { M: 4 } }, refus: null,
    });
  });

  it('les dés imposés d’un Effet `engendrer` se choisissent parmi les étapes de son générateur, sous leur libellé', () => {
    const catalogue = catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'generateurs.json': [TAVERNE, AFFAIRE] });
    const cadre = { scene: emptyScene('atelier-de-lecture', 4, 4, CAT), projet: { scenes: [], narratif: emptyNarratif() }, source: sourceServie(null), catalogue };
    const choix = ({ id }: typeof TAVERNE | typeof AFFAIRE) => choixDuChamp('entite', {
      id: 'comptoir', kind: 'prop', pos: { x: 1, y: 1 },
      usable: { actions: [{ id: 'tirer', label: 'Tirer', flow: { kind: 'effet', effet: { type: 'engendrer', generateur: { id }, des: {} } } }] },
    }, ['usable', 'actions', 0, 'flow', 'effet', 'des'], cadre);
    for (const gen of [TAVERNE, AFFAIRE]) expect(choix(gen)).toEqual(gen.etapes.map((e) => ({ valeur: e.id, libelle: e.label, refus: null })));
  });

  it('sous la clé `etat`, une Condition offre les états de campagne où elle en lit un, et ceux du catalogue où elle désigne un État', () => {
    const narratif = { ...emptyNarratif(), etats: [{ id: 'issue', label: 'Issue du procès', forme: { kind: 'enum' as const, valeurs: [{ id: 'relache', label: 'Relâché' }] } }] };
    const cadre = { scene: emptyScene('atelier-de-lecture', 4, 4, CAT), projet: { scenes: [], narratif }, source: sourceServie(null), catalogue: CAT };
    const choix = (condition: z.output<typeof conditionSchema>) => choixDuChamp('entite', {
      id: 'comptoir', kind: 'prop', pos: { x: 1, y: 1 },
      usable: { actions: [{ id: 'lire', label: 'Lire', flow: { kind: 'si', condition, alors: { kind: 'sequence', etapes: [] } } }] },
    }, ['usable', 'actions', 0, 'flow', 'condition', 'etat'], cadre);
    expect(choix({ kind: 'etat', etat: '', value: '' })).toEqual([{ valeur: 'issue', libelle: 'Issue du procès', refus: null }]);
    expect(choix({ kind: 'parCeSort' })).toBeUndefined();
  });

  it('projette dans les réglages du projet ses seuls axes actifs, et les y réécrit', () => {
    const scene = { ...emptyScene('bourg', 4, 4, CAT), label: 'Le Bourg' };
    const projet = documentDeProjet(
      { type: 'projet', id: 'essai', label: 'Essai', versionContenu: 1, maison: 'fixture de test' },
      [scene],
      { narratif: emptyNarratif(), activeAxes: [AXE] },
    );
    const reglages = DOCUMENTS.projet.lire(projet, scene.id)!;
    expect(reglages).toStrictEqual({ id: 'essai', activeAxes: [AXE] });
    expect(formulaireDe('projet', reglages, { scene, projet, source: sourceServie(null), catalogue: CAT }).map(({ key }) => key)).toEqual(['activeAxes']);
    const vierge = DOCUMENTS.projet.ecrire(projet, scene.id, { id: projet.id });
    expect(DOCUMENTS.projet.lire(vierge, scene.id)).toStrictEqual({ id: 'essai' });
    expect(DOCUMENTS.projet.ecrire(vierge, scene.id, reglages)).toStrictEqual(projet);
  });
});
