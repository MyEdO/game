/** L’adresse de prose, la sous-référence, le Test qu’un porteur pose et le retrait d’un champ. */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { cleDuChapitre, type SourceDeLEdition } from './adresseDeProse';
import { empreinteDe, parseChapitre } from '../../data/schemas/source/decoupe/chapitre';
import { type DescRef, type Fragment } from '../../data/schemas/source/decoupe/bloc';
import type { PresetPnj } from '../../data/schemas/defs-scenes/narratif';
import { objetDeCampagne } from '../../scenes/fixtures/objetDeCampagne.testkit';
import { type SceneEntity } from '../monde/scene';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import { champsDuFormulaire, ecritureAuFormulaire, type FormeDuFormulaire, type Segment } from './formulaire';
import { choixDuChamp, formulaireDe, porteurDeLaSel } from '../porteursDuProjet';
import { type CadreDuPorteur } from '../sceneEditLecture';
import { valeurNeuveDe } from '../valeursNeuves';
import { recordDuNoeud, type FieldDesc } from '../codex/editFields';
import { porteurDeTestFixe, testFixeSchema } from '../../data/schemas/grammaire/mecanique/tests';
import { rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { creatureSemee } from '../effets/semis';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { CADRE_VIDE, CAT, type Condition, declencheur, type Declencheur, NARRATIF_VIDE, SANS_SOURCE } from './formulaire.testkit';

describe('l’établissement qu’une entité tient (`SceneEntity.etablissement`, MyEdO/game#7827)', () => {
  const lieu = { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [{ id: 'ours', kind: { id: 'auberge' }, label: 'L’Ours' }] };
  const auLieu = (scene: string): CadreDuPorteur => ({ ...CADRE_VIDE, scene: { ...CADRE_VIDE.scene, id: scene }, projet: { ...CADRE_VIDE.projet, worldMap: { id: 'carte', label: 'Carte', places: [lieu], routes: [] } as never } });
  const homme = { id: 'homme', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 } } as SceneEntity;
  const offert = (ent: SceneEntity, scene: string) => formulaireDe('entite', ent, auLieu(scene)).some((f) => f.key === 'etablissement');

  it('s’offre dans la scène d’un lieu qui en déclare, parmi les siens, par leur nom ; hors d’elle, et au départ des héros, non', () => {
    expect([offert(homme, 'place'), offert(homme, 'grotte'), offert({ ...homme, kind: 'heroStart' }, 'place')]).toEqual([true, false, false]);
    expect(choixDuChamp('entite', homme, ['etablissement'], auLieu('place'))?.map((c) => [c.valeur, c.libelle])).toEqual([[{ id: 'ours' }, 'L’Ours']]);
    const tenancier = { ...homme, etablissement: { id: 'ours' } } as SceneEntity;
    expect(choixDuChamp('entite', tenancier, ['etablissement', 'id'], auLieu('place'))?.map((c) => c.valeur)).toEqual(['ours']);
    expect(avecLaValeurDuPorteur('entite', homme, ['etablissement'], { id: 'ours' }, auLieu('place'))).toEqual({ ok: true, valeur: tenancier });
  });
});

describe('les porteurs du narratif : une entrée de chaque registre créable, un écart, le narratif (#3606 M6)', () => {
  const NARRATIF = {
    ...NARRATIF_VIDE,
    affaires: [{ id: 'aff', titre: 'La route' }, { id: 'aff-2', titre: 'Le fleuve' }],
    indices: [
      { id: 'ind-lettre', affaireId: 'aff', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lue', prose: 'a' }, { id: 'dechiffree', prose: 'b' }] },
      { id: 'ind-sceau', affaireId: 'aff', kind: 'indice', titre: 'Le sceau', refs: ['ind-lettre'], stades: [{ id: 'vu', prose: 'c' }] },
      { id: 'ind-carte', affaireId: 'aff-2', kind: 'rumeur', titre: 'La carte', stades: [{ id: 'dite', prose: 'd' }] },
    ],
    documents: [{ id: 'doc-affiche', titre: 'L’affiche', prose: 'VOYAGEURS' }],
    etats: [{ id: 'humeur', label: 'Humeur', maison: 'fixture', forme: { kind: 'enum', valeurs: [{ id: 'calme', label: 'Calme' }] } }],
    ecartes: [{ entree: 'EDO-01#x', motif: 'm' }],
  } as typeof NARRATIF_VIDE;
  const cadre: CadreDuPorteur = { ...CADRE_VIDE, projet: { scenes: [], narratif: NARRATIF } };
  const cles = (fs: FieldDesc[]) => fs.map((f) => f.key);
  const [lettre, sceau] = NARRATIF.indices;
  const valeurs = (sorte: Parameters<typeof choixDuChamp>[0], donnee: unknown, chemin: Segment[]) => choixDuChamp(sorte, donnee as never, chemin, cadre)?.map((c) => c.valeur);

  it('une sélection d’une entrée d’un registre créable ou d’un écart désigne son porteur, sous la clé de sa collection', () => {
    expect([porteurDeLaSel({ type: 'indices', id: 'ind-lettre' }, 'narratif', 's'), porteurDeLaSel({ type: 'ecart', id: 'EDO-01#x' }, 'narratif', 's')])
      .toEqual([{ sorte: 'indices', id: 'ind-lettre' }, { sorte: 'ecart', id: 'EDO-01#x' }]);
  });

  it('chaque entrée offre les champs de son schéma hors de son identifiant ; un indice, ses stades par rang ; un écart, son motif ; une fin, sa condition, sa tenue et ses titres ; le narratif, son ouverture et ses récits de rangée', () => {
    expect(cles(formulaireDe('affaires', NARRATIF.affaires[0], cadre))).toEqual(['titre', 'desc']);
    expect(cles(formulaireDe('documents', NARRATIF.documents[0], cadre))).toEqual(['titre', 'prose', 'source']);
    expect(cles(formulaireDe('indices', lettre, cadre))).toEqual(['affaireId', 'kind', 'titre', 'refs', 'ambitionId', 'couvre', 'stades']);
    expect(cles(formulaireDe('etats', NARRATIF.etats[0], cadre))).toEqual(['label', 'source', 'maison', 'politiqueDe', 'forme']);
    expect(cles(formulaireDe('ecart', NARRATIF.ecartes![0], cadre))).toEqual(['motif']);
    expect(cles(formulaireDe('clotures', { id: 'fin', when: { kind: 'always' }, titre: 'Fin' }, cadre))).toEqual(['when', 'pendantJours', 'perdue', 'titre', 'sousTitre']);
    expect(cles(formulaireDe('narratif', NARRATIF, cadre))).toEqual(['ouverture', 'recits']);
    expect([['stades', 1, 'prose'], ['stades', 1, 'documentId'], ['stades', 1, 'id'], ['stades']].map((c) => avecLaValeurDuPorteur('indices', lettre, c as Segment[], c[2] === 'documentId' ? 'doc-affiche' : 'z', cadre).ok))
      .toEqual([true, true, false, false]);
  });

  it('le narratif offre à ses récits les rangées de table qu’aucun autre ne raconte, un récit neuf au nom de sa rangée (MyEdO/game#7827)', () => {
    const [une, autre] = rangeesNommees(cadre.catalogue).map(({ rangee }) => ({ rangee: rangee.id, prose: rangee.label ?? rangee.id }));
    expect(valeurs('narratif', NARRATIF, ['recits'])).toEqual(expect.arrayContaining([[une], [autre]]));
    const raconte = { ...NARRATIF, recits: [une] };
    const suivants = valeurs('narratif', raconte, ['recits', 1])!;
    expect([suivants.length > 0, suivants].flat()).toEqual(expect.arrayContaining([true, autre]));
    expect(suivants).not.toContainEqual(une);
    expect(valeurs('narratif', raconte, ['recits', 0, 'rangee'])).toEqual(expect.arrayContaining([une.rangee, autre.rangee]));
    expect(avecLaValeurDuPorteur('narratif', raconte, ['recits', 1], autre, cadre)).toMatchObject({ ok: true, valeur: { recits: [une, autre] } });
  });

  it('un objet de campagne offre son profil fixe, avec les champs réservés au catalogue absents', () => {
    const objet = objetDeCampagne({}, CAT);
    const champs = cles(formulaireDe('objets', objet, cadre));
    expect(champs).toEqual(expect.arrayContaining(['source', 'qualities', 'damage']));
    expect(champs).not.toContain('variants');
    expect(champs).not.toContain('qualitesAuChoix');
  });

  it('les références du narratif reçoivent leurs choix : l’affaire d’un indice, le document d’un stade, par le registre ; ses renvois, les autres indices hors des renvoyés', () => {
    expect(valeurs('indices', lettre, ['affaireId'])).toEqual(['aff', 'aff-2']);
    expect(valeurs('indices', lettre, ['stades', 0, 'documentId'])).toEqual(['doc-affiche']);
    expect(valeurs('indices', lettre, ['refs', 0])).toEqual(['ind-sceau', 'ind-carte']);
    expect(valeurs('indices', sceau, ['refs', 1]), 'le renvoi posé ne se repropose pas').toEqual(['ind-carte']);
    expect(valeurs('indices', sceau, ['refs', 0]), 'le renvoi courant reste offert').toEqual(['ind-lettre', 'ind-carte']);
  });

  it('au rang qui suit le dernier stade, le stade neuf, d’identifiant frais ; au rang qui suit la dernière valeur d’un état, la valeur neuve', () => {
    expect(valeurs('indices', lettre, ['stades', 2])).toEqual([{ id: 'stade-3', prose: '' }]);
    expect(valeurs('etats', NARRATIF.etats[0], ['forme', 'valeurs', 1])).toEqual([{ id: 'valeur-2', label: 'Valeur 2' }]);
    expect(avecLaValeurDuPorteur('indices', lettre, ['stades', 2], { id: 'autre', prose: '' }, cadre).ok, 'seul l’élément neuf s’ajoute').toBe(false);
  });

  it('un état héros reçoit son identité neuve absente, puis le repère neuf au rang qui suit le dernier ; seul ce repère s’y ajoute', () => {
    const heros = { id: 'elu', label: 'Élu', maison: 'fixture', forme: { kind: 'membre' } } as unknown as (typeof NARRATIF.etats)[number];
    const [neuve] = valeurs('etats', heros, ['forme', 'identite']) as { reperes: unknown[] }[];
    expect(neuve).toEqual({ ancres: ['Nom'], reperes: [{ id: 'repere-1', fragment: 'Nom' }], lignes: [] });
    const avec = { ...heros, forme: { kind: 'membre', identite: neuve } } as typeof heros;
    expect([valeurs('etats', avec, ['forme', 'identite']), valeurs('etats', avec, ['forme', 'identite', 'reperes', 1])]).toEqual([undefined, [{ id: 'repere-2', fragment: '' }]]);
    expect(avecLaValeurDuPorteur('etats', avec, ['forme', 'identite', 'reperes', 1], { id: 'autre', fragment: '' }, cadre).ok).toBe(false);
  });

  it('l’identité posée s’écrit par ses champs, jamais ses repères ni ses lignes entiers ni le repère d’une valeur ; elle et chacune de ses lignes se retirent entières, déclarées ; un rang non déclaré, non', () => {
    const identite = { ancres: ['Nom'], reperes: [{ id: 'repere-1', fragment: 'Nom' }], lignes: [{ race: 'humain', sex: 'M', valeurs: [{ repere: 'repere-1', value: 'Otto' }] }] };
    const avec = { id: 'elu', label: 'Élu', maison: 'fixture', forme: { kind: 'membre', identite } } as unknown as (typeof NARRATIF.etats)[number];
    const ici = (...chemin: Segment[]) => ['forme', 'identite', ...chemin];
    const ecrit = (chemin: Segment[], v?: unknown) => avecLaValeurDuPorteur('etats', avec, chemin, v, cadre);
    expect([ecrit(ici('ancres'), ['Nom', 'Baron']), ecrit(ici('reperes', 0, 'fragment'), 'Baron Nom'), ecrit(ici('lignes', 0, 'sex'), 'F'), ecrit(ici('lignes', 0, 'valeurs', 0, 'value'), 'Karl')].map((e) => e.ok))
      .toEqual([true, true, true, true]);
    expect([ecrit(ici('lignes', 0, 'valeurs', 0, 'repere'), 'autre'), ecrit(ici('reperes'), []), ecrit(ici('lignes'), []), ecrit(ici(), { ...identite, lignes: [] }), ecrit(ici('reperes', 0, 'id'), 'autre')].map((e) => (e.ok ? 'ok' : e.refus)))
      .toEqual(['nonOffert', 'nonOffert', 'nonOffert', 'nonOffert', 'nonOffert']);
    const sansLigne = ecrit(ici('lignes', 0));
    const sansIdentite = ecrit(ici());
    expect([sansLigne.ok && (sansLigne.valeur.forme as typeof avec.forme & { identite: typeof identite }).identite.lignes, sansIdentite.ok && sansIdentite.valeur.forme]).toEqual([[], { kind: 'membre' }]);
    const refus = [ecrit(ici('reperes', 0)), avecLaValeurDuPorteur('indices', lettre, ['stades', 0], undefined, cadre)];
    expect(refus.map((e) => (e.ok ? 'ok' : e.refus)), 'un rang qu’aucun formulaire ne déclare, de la liste qu’il n’écrit pas entière, ne se retire pas').toEqual(['nonOffert', 'nonOffert']);
  });
});

describe('l’adresse de prose d’un porteur hors scène : le profil d’un PNJ du narratif (#3606 M6)', () => {
  const TEXTE = ['# Les Armures', '', 'Une armure protège son porteur des coups, au prix de sa discrétion.', ''].join('\n');
  const LIVRE = 'livre-de-base';
  const CHARGEE: SourceDeLEdition = {
    manifeste: { [LIVRE]: { abbr: 'LDB', chapitres: [{ ch: '01', fichier: '01 - Armures.md', titre: 'Les Armures', octets: TEXTE.length }] } },
    chapitres: { [cleDuChapitre(LIVRE, '01')]: parseChapitre(TEXTE) },
  };
  const ARMURES: Fragment = { kind: 'blocs', sec: 'les-armures', secOcc: 1, b0: 0, b1: 0, sum: '' };
  const preset = { id: 'pnj-1', base: { id: creatureSemee(catalogueDuProcessus()) } };
  const cadre = (source: SourceDeLEdition): CadreDuPorteur => ({ ...CADRE_VIDE, projet: { scenes: [], narratif: { ...NARRATIF_VIDE, presetsPnj: [preset] } }, source });

  it('l’adresse écrite au profil d’un PNJ se scelle sur le chapitre chargé, comme sous un porteur de la scène ; sans lui, elle n’est pas offerte', () => {
    const vide = { ...preset, profil: { descRef: { book: LIVRE, ch: '01', parts: [] } } } as unknown as PresetPnj;
    const PARTS: Segment[] = ['profil', 'descRef', 'parts'];
    const choisie = choixDuChamp('presetsPnj', vide, [...PARTS, 0], cadre(CHARGEE))?.map((c) => c.valeur).find((v) => (v as Fragment).kind === 'blocs');
    const ecrite = avecLaValeurDuPorteur('presetsPnj', vide, [...PARTS, 0], choisie, cadre(CHARGEE));
    expect(ecrite.ok && (ecrite.valeur.profil as { descRef: DescRef }).descRef.parts).toEqual([{ ...ARMURES, sum: empreinteDe(parseChapitre(TEXTE), ARMURES) }]);
    expect(avecLaValeurDuPorteur('presetsPnj', vide, [...PARTS, 0], { ...ARMURES, sum: empreinteDe(parseChapitre(TEXTE), ARMURES) }, cadre({ ...CHARGEE, chapitres: {} })), 'même scellé, aucun fragment ne s’ajoute sans son chapitre').toEqual({ ok: false, refus: 'horsSorte' });
  });
});

describe('une sous-référence se choisit parmi les sous-entrées de l’entrée que désigne sa référence sœur (`SOUS_REFERENCES`)', () => {
  const NARRATIF = {
    ...NARRATIF_VIDE,
    etats: [
      { id: 'humeur', label: 'Humeur', forme: { kind: 'enum', valeurs: [{ id: 'calme', label: 'Calme' }, { id: 'colere', label: 'Colère' }] } },
      { id: 'meneur', label: 'Meneur', forme: { kind: 'membre' } },
    ],
    indices: [{ id: 'piste', affaireId: 'a', kind: 'indice', titre: 'Piste', stades: [{ id: 'vu', prose: '' }, { id: 'compris', prose: '' }] }],
  } as unknown as typeof NARRATIF_VIDE;
  const CADRE: CadreDuPorteur = { ...CADRE_VIDE, projet: { scenes: [], narratif: NARRATIF } };
  const VALEURS = [{ valeur: 'calme', libelle: 'Calme', refus: null }, { valeur: 'colere', libelle: 'Colère', refus: null }];
  const avecEffet = (effet: object): Declencheur => ({ ...declencheur(), flow: { kind: 'effet', effet } }) as Declencheur;

  it('la valeur comparée de la clôture, la valeur posée d’un effet et la valeur d’une condition de déclencheur : les valeurs déclarées de l’état désigné', () => {
    expect(choixDuChamp('clotures', { id: 'fin', when: { kind: 'etat', etat: 'humeur' }, titre: '' }, ['when', 'value'], CADRE)).toEqual(VALEURS);
    expect(choixDuChamp('declencheur', avecEffet({ type: 'poserEtat', etat: 'humeur', value: 'calme' }), ['flow', 'effet', 'value'], CADRE)).toEqual(VALEURS);
    expect(choixDuChamp('declencheur', declencheur({ kind: 'etat', etat: 'humeur' } as Condition), ['when', 'value'], CADRE)).toEqual(VALEURS);
  });

  it('le stade d’un indice révélé : ses stades, libellés de leur rang ; un état sans valeurs déclarées n’en offre aucune', () => {
    expect(choixDuChamp('declencheur', avecEffet({ type: 'revealClue', indiceId: 'piste' }), ['flow', 'effet', 'stade'], CADRE)).toEqual([{ valeur: 'vu', libelle: 'stade 1', refus: null }, { valeur: 'compris', libelle: 'stade 2', refus: null }]);
    expect(choixDuChamp('declencheur', declencheur({ kind: 'etat', etat: 'meneur' } as Condition), ['when', 'value'], CADRE)).toEqual([]);
  });
});

describe('le Test qu’un porteur fixe (`porteurDeTestFixe`)', () => {
  /** Un porteur d'un Test, et sa donnée : une compétence, une caractéristique et une difficulté posées. */
  const porteur = z.strictObject({ test: testFixeSchema, fallM: z.number() });
  const donnee = { r: { test: { skill: { id: 'chevaucher' }, characteristic: 'agilite', difficulty: 'complexe' }, fallM: 2 } };
  /** Le formulaire d'un champ facultatif `r` de nœud `noeud`. */
  const forme = (noeud: z.ZodType): FormeDuFormulaire => ({ noeud: z.strictObject({ r: noeud.optional() }), champs: [['r']], retraits: [] });
  /** Le champ `cle` du Test au formulaire `f` : exigé par son porteur, que le contexte du formulaire n'offre pas au
   *  retrait (`ContexteDuChamp.exige`), et l'issue de son retrait. */
  const retrait = (f: FormeDuFormulaire, cle: string) => {
    const chemin = ['r', 'test', cle];
    const ecrite = ecritureAuFormulaire(f, donnee, chemin, undefined, () => undefined, SANS_SOURCE, CAT);
    const [r] = champsDuFormulaire(f, donnee, () => undefined, SANS_SOURCE, CAT);
    return [cle, r.contexte!.exige(chemin) ? 'exigé' : 'libre', ecrite.ok ? 'retiré' : ecrite.refus];
  };

  it('n’offre pas le retrait de la compétence ni de la difficulté qu’il exige, et le refuse requis ; un porteur nu les retire', () => {
    const fixe = forme(porteurDeTestFixe(porteur, 'skill', 'difficulty'));
    expect(['skill', 'difficulty', 'characteristic'].map((cle) => retrait(fixe, cle))).toEqual([['skill', 'exigé', 'requis'], ['difficulty', 'exigé', 'requis'], ['characteristic', 'libre', 'retiré']]);
    expect(['skill', 'difficulty'].map((cle) => retrait(forme(porteur), cle)), 'porteur nu').toEqual([['skill', 'libre', 'retiré'], ['difficulty', 'libre', 'retiré']]);
  });
});

describe('le retrait d’un champ nullable requis', () => {
  /** Un objet nullable requis `r`, un nombre requis `n` et sa donnée. */
  const forme: FormeDuFormulaire = { noeud: z.strictObject({ r: z.strictObject({ a: z.number() }).nullable(), n: z.number() }), champs: [['r'], ['n']], retraits: [] };
  const donnee = { r: { a: 1 }, n: 2 };
  const retire = (chemin: Segment[]) => {
    const ecrite = ecritureAuFormulaire(forme, donnee, chemin, undefined, () => undefined, SANS_SOURCE, CAT);
    return ecrite.ok ? ecrite.valeur : ecrite.refus;
  };

  it('écrit le vide de son nœud, `null`, lui ou le champ requis qu’il porte retiré ; un champ requis sans vide reste refusé', () => {
    expect(retire(['r']), 'le champ même').toEqual({ r: null, n: 2 });
    expect(retire(['r', 'a']), 'son seul champ requis, qui le vide').toEqual({ r: null, n: 2 });
    expect(retire(['n']), 'un nombre requis').toBe('requis');
  });
});

describe('un record à clé ouverte', () => {
  /** Une rampe : un offset en pourcentage vers une couleur, deux arrêts au moins. */
  const rampe = z.record(z.string().regex(/^\d+%$/), z.string().regex(/^#[0-9a-f]{6}$/)).refine((r) => Object.keys(r).length >= 2, { message: 'deux arrêts au moins' });
  const forme: FormeDuFormulaire = { noeud: z.strictObject({ r: rampe }), champs: [['r']], retraits: [] };
  const deux = { r: { '0%': '#000000', '100%': '#ffffff' } };
  const ecrire = (donnee: typeof deux, chemin: Segment[], valeur?: unknown) => {
    const ecrite = ecritureAuFormulaire(forme, donnee, chemin, valeur, () => undefined, SANS_SOURCE, CAT);
    return ecrite.ok ? ecrite.valeur : ecrite.refus;
  };
  const exige = (donnee: typeof deux, cle: string) => champsDuFormulaire(forme, donnee, () => undefined, SANS_SOURCE, CAT)[0].contexte!.exige(['r', cle]);

  it('ajoute une clé que son nœud de clé admet, à la valeur neuve de son nœud de valeur, puis l’écrit ; refuse une clé hors de son nœud', () => {
    const ajoutee = ecrire(deux, ['r', '50%'], valeurNeuveDe(recordDuNoeud(rampe)!.valeur)) as typeof deux;
    expect(ajoutee.r).toEqual({ '0%': '#000000', '100%': '#ffffff', '50%': '' });
    expect(ecrire(ajoutee, ['r', '50%'], '#808080'), 'sa valeur').toEqual({ r: { '0%': '#000000', '100%': '#ffffff', '50%': '#808080' } });
    expect(ecrire(deux, ['r', 'milieu'], ''), 'une clé hors de son nœud').toBe('nonOffert');
  });

  it('exige la clé dont le retrait enfreint le record, et refuse ce retrait ; au-delà du minimum, la retire', () => {
    const trois = { r: { ...deux.r, '50%': '#808080' } };
    expect([exige(deux, '0%'), exige(trois, '0%')]).toEqual([true, false]);
    expect(ecrire(deux, ['r', '0%']), 'deux arrêts').toEqual({ regle: 'deux arrêts au moins' });
    expect(ecrire(trois, ['r', '0%']), 'trois arrêts').toEqual({ r: { '100%': '#ffffff', '50%': '#808080' } });
  });
});
