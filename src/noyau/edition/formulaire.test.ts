/**
 * Le formulaire tiré du schéma (#3606) : la description d'une zone d'effet et de la condition d'entrée d'un déclencheur
 * (`formulaireDe`, `champsOfferts`), leurs unions choisies par variante nommée (`unionDuNoeud`, `variantesAChoisir`),
 * leurs listes élément par élément (`elementDuNoeud`, `champDeLElement`, `monteeAuFormulaire`), la valeur neuve d'un nœud
 * et d'une op (`valeurNeuveDe`, `newOp`), et le geste `valeur` de la session, qui écrit, change de variante, ajoute,
 * retire et monte un élément de liste, retire (un conteneur vidé part avec son dernier champ), refuse ce que le
 * formulaire n'offre pas en disant pourquoi (`refusDeLaValeur`), et entre dans l'historique. Les choix d'une union
 * réunissent ceux de ses feuilles, énumérations et littéraux ; une union se lit aussi à la présence de son discriminant
 * (`optionalEntrySchema`, #3606 M1a).
 */
import { enTexte } from '../../lib/enTexte';
import { CONDITION_TOUJOURS, recastSousCatalogue } from '../../data/schemas/catalogue/valeursNeuves';
import { EFFECT_HANDLERS } from '../effets/effets';
import { creatureSemee } from '../effets/semis';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { choixDeLaFeuilleDId, choixDeLaSpec } from '../../data/schemas/catalogue/choix';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { objetDeCampagne } from '../../scenes/fixtures/objetDeCampagne.testkit';
import { type Scene } from '../monde/scene';
import { addEffectZone } from '../sceneEdit/zonesDEffet';
import { addTrigger } from '../sceneEdit/entrees';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import { avecLaValeur, monteeAuFormulaire, type Segment } from './formulaire';
import { choixDuChamp, formulaireDe, porteurDeLaPortee, porteurDeLaSel, porteurDuProjet, porteursDuProjet, projetAvecLePorteur } from '../porteursDuProjet';
import { type AccesDuPorteur, type CadreDuPorteur, type DonneeDuPorteur, type ProjetDEdition, type SorteDePorteur } from '../sceneEditLecture';
import { emptyWorldMap, type MapPlace, type WorldMap } from '../worldMap';
import { NATURE_DES_MOTIFS, estDeNature, type IdDeMotif, type IdDeMotifDe } from '../../data/schemas/motifs';
import type { NatureDeMotif } from '../../data/schemas/motifs/types';
import { newOp, valeurNeuveDe, variantesAChoisir } from '../valeursNeuves';
import { givePossessionSchema, playSfxSchema } from '../../data/schemas/defs-scenes/variantesDEffet';
import { entree as entreeDePossession } from '../../data/schemas/defs/objets/trappings';
import {
  ariteDuNoeud,
  bornesAuPoint,
  champDeLElement,
  champsDeclares,
  champsDuRecord,
  champsOfferts,
  choixDuNoeud,
  clesPosees,
  elementDuNoeud,
  formeAuPoint,
  identiteTenue,
  inferFields,
  kindDuNoeud,
  recordDuNoeud,
  unionDuNoeud,
  varianteCourante,
  type FieldDesc,
} from '../codex/editFields';
import { ouverts } from '../../data/schemas/grammaire/descente';
import { profilDePropulsionSchema, profilDeTractionSchema } from '../../data/schemas/grammaire/deplacement';
import { listeCle } from '../../data/schemas/grammaire/collection-cle';
import { tableTotale } from '../../lib/tableTotale';
import { editer } from './gestes';
import { ouvrirLEdition, sceneEditee, type GesteDEdition, type SessionDEdition } from './session';
import { refusDeLaValeur } from './tirages';
import { conditionSchema } from '../../data/schemas/grammaire/mecanique/conditions';
import { flowTestSchema, menaceSchema } from '../../data/schemas/grammaire/mecanique/tests';
import { OP_DEFS } from '../../data/schemas/grammaire/mecanique/opsRecursives';
import { CONSTANTES_DES_OPS } from '../../data/schemas/grammaire/mecanique/constantes/constantesDesOps';
import { idDe, refOuSpec, specDe, TYPES, type TypeEntite } from '../../data/schemas/grammaire/ref';
import { idsDe, idsDeLaSousListe } from '../../data/schemas/catalogue/ids';
import { entreeOuverte } from '../../data/schemas/catalogue/marqueurs';
import { CIBLE_D_APPARTENANCE } from '../../data/schemas/grammaire/sousListes';
import { VOCABULAIRES } from '../../data/schemas/grammaire/vocabulaires';
import { statblockDeLaCreature } from '../monde/spawn';
import { DIFFICULTY_NAMES } from '../../engine/types';
import { estNomDOpACrochet, FAMILLES_DU_MONDE, FAMILLES_DU_NAVIRE, estNomDOpDeFamille } from '../../engine/famillesDOps';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { seaPerils } from '../../data';
import { especeDApparenceSchema, tenueFermeeSchema } from '../../data/schemas/grammaire/valeurs/objets';
import { optionalEntrySchema } from '../../data/schemas/defs/creatures/creatures';
import { trappingRefSchema } from '../../data/schemas/grammaire/reference';
import { ajoutDEmpriseSchema } from '../../data/schemas/grammaire/bati';
import { dialogueNodeSchema, dialogueSchema } from '../../data/schemas/defs-scenes/scene';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { nommerChamps, nommerNoeud } from '../../data/schemas/grammaire/meta';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { sourceDeLaGraine } from '../rollSeam';
import { CADRE_VIDE, CAT, champ, type Condition, declencheur, type Declencheur, DIALOGUE, NARRATIF_VIDE, RENCONTRE, SANS_SOURCE } from './formulaire.testkit';
import { emptyScene } from '../monde/sceneNeuve';

type Zone = NonNullable<Scene['effectZones']>[number];

/** Une zone d'effet neuve, ses champs `champs` posés. */
const zone = (champs: Partial<Zone> = {}): Zone => ({ ...addEffectZone(emptyScene('s', 4, 4), { x: 0, y: 0, w: 2, h: 2 }).scene.effectZones![0], ...champs });

it('une condition d’objet combine les choix de la campagne et du catalogue du processus', () => {
  const objet = objetDeCampagne({}, CAT);
  const condition = (id: string) => ({ kind: 'hasItem', objet: { id } } as const);
  const local = declencheur(condition(objet.id));
  const cadre = {
    ...CADRE_VIDE,
    projet: { ...CADRE_VIDE.projet, narratif: { ...NARRATIF_VIDE, objets: [objet] } },
  };
  const chemin = ['when', 'objet', 'id'];
  const choix = choixDuChamp('declencheur', local, chemin, cadre)!;
  expect(choix).toContainEqual({ valeur: objet.id, libelle: objet.label, refus: null });
  expect(choix).toContainEqual({ valeur: 'corde', libelle: 'Corde', refus: null });
  const catalogue = avecLaValeurDuPorteur('declencheur', local, chemin, 'corde', cadre);
  expect(catalogue).toMatchObject({ ok: true, valeur: { when: condition('corde') } });
  if (!catalogue.ok) throw new Error('Le formulaire doit permettre de choisir un objet du catalogue.');
  expect(avecLaValeurDuPorteur('declencheur', catalogue.valeur, chemin, objet.id, cadre))
    .toMatchObject({ ok: true, valeur: { when: condition(objet.id) } });
});

describe('la description du formulaire d’une zone d’effet', () => {
  it('offre son Test de traversée, ses effets à la traversée et à chaque Round, chacun une liste d’ops, et son rendu ; absent, le Test s’ajoute vide', () => {
    const champs = formulaireDe('zone', zone(), CADRE_VIDE);
    expect(champs.map((c) => [c.key, c.label, c.nullable])).toEqual([['crossTest', 'Test de traversée', true], ['onCross', 'à la traversée', true], ['perRound', 'par Round', true], ['rendu', 'rendu', true], ['who', 'ne concerne que', true], ['auCombat', 'seulement au combat', true]]);
    expect(valeurNeuveDe(champs[0].noeud)).toEqual({});
    for (const liste of champs.slice(1, 3)) expect(unionDuNoeud(elementDuNoeud(liste.noeud))?.discriminant, liste.key).toBe('op');
  });

  it('barrée, elle offre aussi de retenir qui veut sortir', () => {
    const z = zone({ barriere: {} });
    const champs = formulaireDe('zone', z, CADRE_VIDE);
    expect(champs.map((c) => c.key)).toEqual(['crossTest', 'onCross', 'perRound', 'rendu', 'who', 'auCombat', 'barriere']);
    expect(champ(champs, z, 'barriere', 'deuxSens').nullable).toBe(true);
  });

  it('décrit le Test présent : la référence de Compétence au catalogue, la caractéristique et la difficulté au choix, les nombres bornés, sa garde en Condition, ses listes, son enjeu authoré (#4056)', () => {
    const z = zone({ crossTest: { skill: { id: 'athletisme' as never }, characteristic: 'force', drRequis: 2 } });
    const champs = formulaireDe('zone', z, CADRE_VIDE);
    const competence = champ(champs, z, 'crossTest', 'skill', 'id');
    expect(competence).toMatchObject({ nullable: false });
    expect(choixDuNoeud(competence.noeud)).toEqual(choixDeLaFeuilleDId({ type: 'skill' }, catalogueDuProcessus()).map((e) => ({ valeur: e.id, libelle: e.label })));
    expect(champ(champs, z, 'crossTest', 'skill', 'spec')).toMatchObject({ kind: 'text', nullable: true });
    expect(choixDuNoeud(champ(champs, z, 'crossTest', 'characteristic').noeud)?.map((o) => o.valeur)).toContain('force');
    expect(choixDuNoeud(champ(champs, z, 'crossTest', 'difficulty').noeud)).toEqual(Object.entries(DIFFICULTY_NAMES).map(([valeur, libelle]) => ({ valeur, libelle })));
    expect(choixDuNoeud(champ(champs, z, 'crossTest', 'noSupport').noeud)).toEqual([{ valeur: false, libelle: 'Non' }, { valeur: true, libelle: 'Oui' }]);
    expect(champ(champs, z, 'crossTest', 'drRequis')).toMatchObject({ kind: 'number', bornes: { entier: false, min: null, max: null } });
    const opposition = champ(champs, z, 'crossTest', 'opposed');
    expect(champsDeclares(opposition.noeud), 'un objet absent s’ajoute').toBeDefined();
    expect(valeurNeuveDe(opposition.noeud)).toEqual({ attacker: 'capacite-de-combat' });
    expect(unionDuNoeud(champ(champs, z, 'crossTest', 'when').noeud)?.discriminant).toBe('kind');
    expect(valeurNeuveDe(elementDuNoeud(champ(champs, z, 'crossTest', 'difficultyBy').noeud))).toEqual({ when: CONDITION_TOUJOURS, difficulty: 'tresFacile' });
    const enjeu = champ(champs, z, 'crossTest', 'stake');
    expect([champsDeclares(enjeu.noeud)?.map(([cle]) => cle), unionDuNoeud(enjeu.noeud)], 'l’enjeu d’un Test de scène est la phrase que la scène écrit').toEqual([['authored', 'source', 'adapteDe'], undefined]);
  });

  it('une référence se choisit dans la sous-liste que sa feuille déclare', () => {
    const schema = z.strictObject({ groupe: idDe('groupe', CIBLE_D_APPARTENANCE) });
    const hors = [...idsDe('groupe', catalogueDuProcessus())].find((id) => !idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, catalogueDuProcessus()).includes(id))!;
    expect(valeurNeuveDe(schema)).toEqual({ groupe: idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, catalogueDuProcessus())[0] });
    expect(avecLaValeur(schema, { groupe: 'x' }, ['groupe'], hors, () => undefined, CAT), 'hors de la sous-liste, refusée par le message de sa feuille').toEqual({ ok: false, refus: { regle: parserSousCatalogue(schema.shape.groupe, hors, catalogueDuProcessus()).error?.issues[0].message } });
  });

  it('une spécialisation nue d’une entrée fermée se choisit au catalogue de son entrée, celle d’une entrée ouverte se saisit (LDB 10 l.1010-1016)', () => {
    const choix = (type: TypeEntite, id: string) => choixDeLaSpec({ type, id }, catalogueDuProcessus()).map((e) => ({ valeur: e.id, libelle: e.label }));
    expect(choix('talent', 'resistance').length, 'la Menace a un catalogue').toBeGreaterThan(0);
    expect(choixDuNoeud(menaceSchema.optional()), 'la Menace, `specFermeeDe`').toEqual(choix('talent', 'resistance'));
    expect(choixDuNoeud(specDe('skill', 'voile')), 'la Spécialisation de Voile, `specDe`').toEqual(choix('skill', 'voile'));
    expect([entreeOuverte('skill', 'metier', catalogueDuProcessus()), choixDuNoeud(specDe('skill', 'metier'))], 'Métier, entrée ouverte').toEqual([true, undefined]);
  });

  it('toutes les opérations se choisissent au schéma, chacune nommée et décrite champ par champ', () => {
    const z = zone({ onCross: [{ op: 'charMod', characteristic: 'force', mod: -10 }] as never });
    const champs = formulaireDe('zone', z, CADRE_VIDE);
    const op = champ(champs, z, 'onCross', 0);
    expect(op).toMatchObject({ key: '0', label: 'à la traversée 1', nullable: false });
    const variantes = variantesAChoisir(op.noeud, z.onCross![0])!;
    expect(variantes.map((v) => v.cle).sort(), 'une zone ne joue ni op du monde, ni op de navire, ni attaques subies, ni météo, ni op à crochet, ni altération d’un objet visé').toEqual(Object.keys(OP_DEFS).filter((o) => !estNomDOpDeFamille(o, ...FAMILLES_DU_MONDE) && o !== 'meteoImposee' && !estNomDOpDeFamille(o, ...FAMILLES_DU_NAVIRE) && o !== 'attaquesSubies' && !estNomDOpACrochet(o) && !estNomDOpDeFamille(o, 'alteration')).sort());
    expect(unionDuNoeud(op.noeud)?.variantes.every((v) => v.noeud !== undefined)).toBe(true);
    for (const v of variantes) expect(v.libelle, v.cle).toBe(CONSTANTES_DES_OPS[v.cle as GameOp['op']].libelle);
    expect(variantes.find((v) => v.cle === 'corruption')!.valeur).toEqual(newOp('corruption'));
    expect(variantes.find((v) => v.courante), 'la courante pose sa valeur').toMatchObject({ cle: 'charMod', valeur: z.onCross![0] });
    expect(formeAuPoint(op.noeud, z.onCross![0])?.tenus).toEqual(['op']);
    expect(choixDuNoeud(champ(champs, z, 'onCross', 0, 'characteristic').noeud)?.map((o) => o.valeur)).toContain('force');
    expect(champ(champs, z, 'onCross', 0, 'mod')).toMatchObject({ kind: 'number' });
  });

  it('le modificateur de statut expose son champ au formulaire de zone', () => {
    const valeur = { op: 'statusMod', amount: 1 } as const;
    const z = zone({ onCross: [valeur] });
    const formulaire = formulaireDe('zone', z, CADRE_VIDE);
    const noeud = champ(formulaire, z, 'onCross', 0).noeud;
    const variante = varianteCourante(unionDuNoeud(noeud)!, valeur);
    expect(variante?.cle).toBe('statusMod');
    expect(variante?.noeud).toBe(OP_DEFS.statusMod);
    expect(formeAuPoint(noeud, valeur)?.tenus).toEqual(['op']);
    expect(champ(formulaire, z, 'onCross', 0, 'amount')).toMatchObject({ kind: 'number' });
  });

  it('une saisie en cours au fond de la valeur garde sa variante à l’union sans discriminant', () => {
    const noeud = z.union([nommerNoeud(profilDePropulsionSchema, { label: 'Par un équipage' }), nommerNoeud(profilDeTractionSchema, { label: 'Par des bêtes' })]);
    const enCours = { propulsion: { id: 'attelage' }, betes: { min: 1, max: 1 }, m: 6, crew: 2, perte: [{ op: 'condition', id: { id: '' }, value: 'x' }] };
    expect(parserSousCatalogue(noeud, enCours, catalogueDuProcessus()).success).toBe(false);
    expect(varianteCourante(unionDuNoeud(noeud)!, enCours)?.libelle).toBe('Par des bêtes');
    expect(varianteCourante(unionDuNoeud(noeud)!, { inconnue: 1 })).toBeUndefined();
  });

  it('conserve les formes des opérations de jauge et de tirage sur table', () => {
    for (const [noeud, formes] of [[OP_DEFS.jauge, 3], [OP_DEFS.rollTable, 2]] as const) {
      const variantes = unionDuNoeud(noeud)?.variantes;
      expect(variantes).toHaveLength(formes);
      expect(variantes?.every((v) => v.libelle && v.noeud !== undefined)).toBe(true);
    }
  });
});

describe('la référence au catalogue d’un type', () => {
  it('s’offre en choix pour tout type : les ids qu’admet sa validation, chacun au libellé de son entrée', () => {
    for (const type of Object.keys(TYPES) as TypeEntite[]) expect(choixDuNoeud(idDe(type))?.map((o) => o.valeur).sort(), type).toEqual([...idsDe(type, catalogueDuProcessus())].sort());
    expect(choixDuNoeud(idDe('seaHazard'))).toEqual(seaPerils.hazards.map((h) => ({ valeur: h.id, libelle: h.label })));
  });
});

describe('`newOp`', () => {
  it('sans fabrique dédiée, le brouillon se tire du schéma avec les références à choisir', () => {
    expect(newOp('incomingAttackMod')).toEqual(valeurNeuveDe(OP_DEFS.incomingAttackMod));
    expect(newOp('exposeDisease')).toEqual({ op: 'exposeDisease', disease: { id: '' } });
    expect(newOp('incomingAttackMod')).toMatchObject({ op: 'incomingAttackMod' });
    expect(newOp('intoxicate')).toEqual({ op: 'intoxicate' });
    expect(() => newOp('pas-une-op')).toThrow(/pas-une-op/);
  });

  it('la maladie que contracte l’op neuve se choisit, aucune élue à la place de l’auteur', () => {
    expect(newOp('contractDisease')).toEqual({ op: 'contractDisease', disease: { id: '' } });
  });
});

describe('la description de la condition d’entrée d’un déclencheur', () => {
  it('une Condition `all` qui porte un `not` : chaque union se choisit par variante nommée, la liste élément par élément', () => {
    const when: Condition = { kind: 'all', of: [{ kind: 'flag', expr: 'porte' }, { kind: 'not', of: { kind: 'foeInLoS' } }] };
    const d = declencheur(when);
    const champs = formulaireDe('declencheur', d, CADRE_VIDE);
    expect(champs.map((c) => [c.key, c.nullable]), 'le camp et la condition d’entrée, absents admis, puis le flux, requis').toEqual([['camp', true], ['when', true], ['flow', false]]);
    const variantes = variantesAChoisir(champ(champs, d, 'when').noeud, when)!;
    expect(new Set(variantes.map((v) => v.cle)).size, 'une variante par sorte de Condition').toBe(variantes.length);
    expect(new Set(variantes.map((v) => v.libelle)).size, 'chacune nommée par son schéma, d’un nom propre').toBe(variantes.length);
    expect(['all', 'any', 'not'].map((k) => variantes.find((v) => v.cle === k)?.libelle)).toEqual(['TOUS (ET)', 'AU MOINS UN (OU)', 'NON']);
    expect(variantes.find((v) => v.cle === 'not')!.valeur, 'NON enveloppe la courante (`recastSousCatalogue`)').toEqual({ kind: 'not', of: when });
    expect(variantes.find((v) => v.cle === 'any')!.valeur, 'OU reprend les conditions de ET').toEqual({ kind: 'any', of: when.of });
    expect(variantesAChoisir(champ(champs, d, 'when').noeud, { kind: 'any', of: when.of })!.find((v) => v.cle === 'all')!.valeur, 'ET celles de OU').toEqual(when);
    expect(variantes.find((v) => v.courante)?.cle).toBe('all');
    const contenu = champ(champs, d, 'when', 'of');
    expect(valeurNeuveDe(elementDuNoeud(contenu.noeud))).toEqual(CONDITION_TOUJOURS);
    expect([0, 1].map((rang) => champDeLElement(contenu, rang).label)).toEqual([`${contenu.label} 1`, `${contenu.label} 2`]);
    expect(champ(champs, d, 'when', 'of', 0, 'expr')).toMatchObject({ kind: 'text' });
    const non = champ(champs, d, 'when', 'of', 1, 'of');
    expect(variantesAChoisir(non.noeud, { kind: 'foeInLoS' })!.find((v) => v.courante)?.cle).toBe('foeInLoS');
  });

  it('une variante qui est elle-même une union se choisit au même chemin, nommée par l’énumération de son discriminant ; ni `kind` ni `what` ne s’écrivent en champ', () => {
    const has = { kind: 'has', who: 'target', what: 'group', ref: { id: 'x' } } as Condition;
    const d = declencheur(has);
    const { noeud } = champ(formulaireDe('declencheur', d, CADRE_VIDE), d, 'when');
    const interne = varianteCourante(unionDuNoeud(noeud)!, has)!.noeud;
    const u = unionDuNoeud(interne)!;
    expect(u.discriminant).toBe('what');
    expect(u.variantes.map((v) => v.cle)).toEqual(['group', 'talent', 'trait', 'psych', 'immunity', 'arme', 'skill', 'possession', 'objet', 'sort', 'sequelle', 'maladie', 'effet']);
    expect(u.variantes.every((v) => v.libelle.length > 0)).toBe(true);
    const forme = formeAuPoint(noeud, has)!;
    expect(forme.tenus).toEqual(['kind', 'what']);
    expect(champsOfferts(forme.noeud, has as Record<string, unknown>, forme.tenus).map((c) => c.key)).toEqual(['who', 'ref']);
  });
});

describe('la valeur neuve d’un nœud', () => {
  it('d’un objet, ses seuls champs requis : la première option d’un choix, 0 ou la borne basse d’un nombre, un texte vide, faux, une liste vide', () => {
    const schema = z.strictObject({
      n: z.number(), borne: z.number().int().min(3), t: z.string(), b: z.boolean(), l: z.array(z.string()), e: z.enum(['a', 'b']), o: z.string().optional(),
    });
    expect(valeurNeuveDe(schema)).toEqual({ n: 0, borne: 3, t: '', b: false, l: [], e: 'a' });
    expect(valeurNeuveDe(flowTestSchema), 'un Test n’exige aucun champ').toEqual({});
    expect(valeurNeuveDe(refOuSpec('skill'))).toEqual({ id: choixDeLaFeuilleDId({ type: 'skill' }, catalogueDuProcessus())[0].id });
  });

  it('d’un nombre à borne exclue, un nombre que ses bornes admettent', () => {
    const noeuds = [
      z.number().positive(), z.number().gt(0).lte(0.5), z.number().gt(0).lt(1), z.number().min(-0.5).lt(0), z.number().negative(),
      z.number().int().positive(), z.number().int().gt(3), z.number().int().negative(),
    ];
    for (const noeud of noeuds) expect(noeud.safeParse(valeurNeuveDe(noeud)).success).toBe(true);
    expect(noeuds.map((n) => valeurNeuveDe(n))).toEqual([1, 0.25, 0.5, -0.25, -1, 1, 4, -1]);
  });

  it('d’un champ exigé dont la méta déclare une valeur de départ, celle-ci ; absent, il reste refusé', () => {
    const schema = nommerChamps(z.strictObject({ w: z.number().positive(), o: z.number().optional() }), { w: { label: 'largeur', neuve: 1.41 }, o: { label: 'autre', neuve: 2 } });
    expect(valeurNeuveDe(schema)).toEqual({ w: 1.41 });
    expect(valeurNeuveDe(schema.optional())).toEqual({ w: 1.41 });
    expect(schema.safeParse({}).success).toBe(false);
  });

  it('de chaque variante d’ajout d’une emprise, un ajout que son schéma admet', () => {
    const variantes = variantesAChoisir(ajoutDEmpriseSchema, undefined, CAT)!;
    expect(variantes.length).toBeGreaterThan(0);
    for (const v of variantes) expect(parserSousCatalogue(ajoutDEmpriseSchema, v.valeur, CAT).error?.issues, v.cle).toBeUndefined();
  });
});

describe('l’écriture bornée par le formulaire', () => {
  const schema = z.strictObject({ a: z.strictObject({ id: z.string(), n: z.number().optional(), b: z.strictObject({ m: z.number().optional() }).optional() }).optional() });

  it('une clé `id` hors de toute liste-clé est une désignation, qui s’écrit ; la clé d’une liste-clé est une identité, qui se change par son geste dédié, sauf la référence', () => {
    expect(avecLaValeur(schema, { a: { id: 'x' } }, ['a', 'id'], 'y', () => undefined, CAT)).toEqual({ ok: true, valeur: { a: { id: 'y' } } });
    expect(avecLaValeur(schema, { a: { id: 'x' } }, ['a', 'n'], 2, () => undefined, CAT)).toEqual({ ok: true, valeur: { a: { id: 'x', n: 2 } } });
    const identifiee = z.strictObject({ l: listeCle(z.strictObject({ nom: z.string(), n: z.number().optional() }), 'nom').optional() });
    expect([avecLaValeur(identifiee, { l: [{ nom: 'x' }] }, ['l', 0, 'nom'], 'y', () => undefined, CAT), avecLaValeur(identifiee, { l: [{ nom: 'x' }] }, ['l', 0, 'n'], 2, () => undefined, CAT)])
      .toEqual([{ ok: false, refus: 'nonOffert' }, { ok: true, valeur: { l: [{ nom: 'x', n: 2 }] } }]);
    const [premiere, seconde] = choixDeLaFeuilleDId({ type: 'skill' }, catalogueDuProcessus());
    const designee = z.strictObject({ l: listeCle(z.strictObject({ skill: idDe('skill') }), 'skill').optional() });
    expect(avecLaValeur(designee, { l: [{ skill: premiere.id }] }, ['l', 0, 'skill'], seconde.id, () => undefined, CAT), 'la clé qui est une référence se choisit').toEqual({ ok: true, valeur: { l: [{ skill: seconde.id }] } });
  });

  it('un conteneur vidé par le retrait de son dernier champ part avec lui, de proche en proche, tant que son absence est admise', () => {
    expect(avecLaValeur(schema, { a: { id: 'x', b: { m: 1 } } }, ['a', 'b', 'm'], undefined, () => undefined, CAT), '`a` garde son `id` requis').toEqual({ ok: true, valeur: { a: { id: 'x' } } });
    const sansId = z.strictObject({ a: z.strictObject({ b: z.strictObject({ m: z.number().optional() }).optional() }).optional() });
    expect(avecLaValeur(sansId, { a: { b: { m: 1 } } }, ['a', 'b', 'm'], undefined, () => undefined, CAT)).toEqual({ ok: true, valeur: {} });
    expect(avecLaValeur(sansId, { a: { b: { m: 1 } } }, ['a', 'b'], {}, () => undefined, CAT), 'poser sa valeur neuve ne retire rien').toEqual({ ok: true, valeur: { a: { b: {} } } });
  });

  it('refuse un pas sous un objet absent, une clé non déclarée, un rang hors d’une liste, le retrait d’un champ requis, chacun avec sa raison', () => {
    expect(avecLaValeur(schema, {}, ['a', 'n'], 1, () => undefined, CAT)).toEqual({ ok: false, refus: 'nonOffert' });
    expect(avecLaValeur(schema, { a: { id: 'x' } }, ['a', 'z'], 1, () => undefined, CAT)).toEqual({ ok: false, refus: 'nonOffert' });
    expect(avecLaValeur(schema, { a: { id: 'x' } }, ['a', 0], 1, () => undefined, CAT)).toEqual({ ok: false, refus: 'nonOffert' });
    expect(avecLaValeur(schema, { a: { id: 'x' } }, [], 1, () => undefined, CAT)).toEqual({ ok: false, refus: 'nonOffert' });
    expect(avecLaValeur(z.strictObject({ r: z.number() }), { r: 1 }, ['r'], undefined, () => undefined, CAT), 'un champ requis ne se retire pas').toEqual({ ok: false, refus: 'horsSorte' });
    expect(avecLaValeur(z.strictObject({ r: z.number() }), { r: 1 }, ['r'], null, () => undefined, CAT), 'un JSON illisible arrive `null`').toEqual({ ok: false, refus: 'illisible' });
  });

  it('un rang de liste s’écrit au chemin, entier, dans la liste présente ; un élément s’ajoute au rang qui suit le dernier, se retire et monte à son rang ; la liste s’écrit entière si elle se parse', () => {
    const liste = z.strictObject({ l: z.array(z.strictObject({ n: z.number(), t: z.string().optional() })).optional() });
    const l = [{ n: 1 }, { n: 2 }];
    expect(avecLaValeur(liste, { l }, ['l', 1, 'n'], 5, () => undefined, CAT)).toEqual({ ok: true, valeur: { l: [{ n: 1 }, { n: 5 }] } });
    for (const rang of [2, -1, 0.5, '1']) expect(avecLaValeur(liste, { l }, ['l', rang, 'n'], 5, () => undefined, CAT), String(rang)).toEqual({ ok: false, refus: 'nonOffert' });
    expect(avecLaValeur(liste, { l }, ['l', 2], { n: 0 }, () => undefined, CAT), 'la valeur neuve au rang qui suit le dernier').toEqual({ ok: true, valeur: { l: [...l, { n: 0 }] } });
    expect(avecLaValeur(liste, {}, ['l', 0], { n: 0 }, () => undefined, CAT), 'au rang 0 d’une liste absente').toEqual({ ok: true, valeur: { l: [{ n: 0 }] } });
    expect(avecLaValeur(liste, { l }, ['l', 0], undefined, () => undefined, CAT), 'le premier retiré').toEqual({ ok: true, valeur: { l: [{ n: 2 }] } });
    expect(avecLaValeur(liste, { l }, ['l', 2], undefined, () => undefined, CAT), 'aucun élément au rang').toEqual({ ok: false, refus: 'horsSorte' });
    const forme = { noeud: liste, champs: [['l']], retraits: [] };
    expect(monteeAuFormulaire(forme, { l }, ['l', 1], () => undefined, SANS_SOURCE, CAT)).toEqual({ ok: true, valeur: { l: [{ n: 2 }, { n: 1 }] } });
    for (const rang of [0, 2, '1']) expect(monteeAuFormulaire(forme, { l }, ['l', rang], () => undefined, SANS_SOURCE, CAT), `le rang ${String(rang)} ne monte pas`).toEqual({ ok: false, refus: 'nonOffert' });
    expect(monteeAuFormulaire({ ...forme, champs: [['l', 0, 'n']] }, { l }, ['l', 1], () => undefined, SANS_SOURCE, CAT), 'une liste que le formulaire n’écrit pas entière').toEqual({ ok: false, refus: 'nonOffert' });
    expect(avecLaValeur(liste, { l }, ['l'], [{ n: 2 }, { n: 1 }], () => undefined, CAT)).toEqual({ ok: true, valeur: { l: [{ n: 2 }, { n: 1 }] } });
    expect(avecLaValeur(liste, { l }, ['l'], [{ n: 1 }, { n: 'deux' }], () => undefined, CAT), 'refusée par le message de son parse').toEqual({ ok: false, refus: { regle: 'Entrée invalide : nombre attendu, chaîne de caractères reçu' } });
    expect(avecLaValeur(liste, { l: [{ n: 1 }] }, ['l'], [], () => undefined, CAT), 'vidée, la liste dont l’absence est admise part').toEqual({ ok: true, valeur: {} });
    expect(avecLaValeur(z.strictObject({ l: z.array(z.number()) }), { l: [1] }, ['l'], [], () => undefined, CAT), 'requise, elle reste vide').toEqual({ ok: true, valeur: { l: [] } });
  });

  it('un retrait refuse la faute qu’il fait naître au parse de l’objet, dite ; un retrait sans faute neuve et un ajout incomplet s’écrivent (#3606, décision 3)', () => {
    const noeud = (id: string, next?: string) => ({ ...(valeurNeuveDe(dialogueNodeSchema) as object), id, desc: `Réplique ${id}.`, choix: next ? [{ id: `${id}-suite`, label: 'suite', next: { id: next } }] : [] });
    const dialogue = { id: 'd', start: { id: 'a' }, nodes: [noeud('a', 'c'), noeud('b'), noeud('c', 'mort')] };
    const deja = parserSousCatalogue(dialogueSchema, dialogue, catalogueDuProcessus()).error?.issues.map((i) => i.path.slice(0, 5));
    expect(deja, 'la référence morte du nœud `c` est une faute préexistante').toEqual([['nodes', 2, 'choix', 0, 'next']]);
    const [sansA, sansB, sansC] = dialogue.nodes.map((_, rang) => dialogue.nodes.filter((_, i) => i !== rang));
    const fauteAu = (nodes: unknown[], chemin: Segment[]) => parserSousCatalogue(dialogueSchema, { ...dialogue, nodes }, catalogueDuProcessus()).error!.issues.find((i) => jsonCanonique(i.path.slice(0, chemin.length)) === jsonCanonique(chemin))!.message;
    expect(avecLaValeur(dialogueSchema, dialogue, ['nodes', 0], undefined, () => undefined, CAT), 'le nœud de départ').toEqual({ ok: false, refus: { regle: fauteAu(sansA, ['start']) } });
    expect(avecLaValeur(dialogueSchema, dialogue, ['nodes', 2], undefined, () => undefined, CAT), 'le nœud suivant d’une réponse').toEqual({ ok: false, refus: { regle: fauteAu(sansC, ['nodes', 0, 'choix', 0, 'next']) } });
    expect(avecLaValeur(dialogueSchema, dialogue, ['nodes', 1], undefined, () => undefined, CAT), 'non référencé : la faute de `c` passe du rang 2 au rang 1, déjà là').toEqual({ ok: true, valeur: { ...dialogue, nodes: sansB } });
    const ajoutes = [...dialogue.nodes, valeurNeuveDe(dialogueNodeSchema)];
    expect(parserSousCatalogue(dialogueSchema, { ...dialogue, nodes: ajoutes }, catalogueDuProcessus()).error?.issues.length, 'le nœud neuf porte une faute neuve').toBeGreaterThan(deja!.length);
    expect(avecLaValeur(dialogueSchema, dialogue, ['nodes', dialogue.nodes.length], valeurNeuveDe(dialogueNodeSchema), () => undefined, CAT)).toEqual({ ok: true, valeur: { ...dialogue, nodes: ajoutes } });
  });
});

describe('le geste `valeur` de la session', () => {
  const ouverte = (): { s: SessionDEdition; id: string; trig: string } => {
    const { scene } = addEffectZone(emptyScene('s', 4, 4), { x: 0, y: 0, w: 2, h: 2 });
    const avecTrig = addTrigger(scene, { x: 3, y: 3, w: 1, h: 1 });
    return { s: ouvrirLEdition({ scenes: [avecTrig.scene], narratif: NARRATIF_VIDE } as ProjetDEdition, { duDepot: false }), id: scene.effectZones![0].id, trig: avecTrig.id };
  };
  const { s: depart, id, trig } = ouverte();
  const porteur = { sorte: 'zone' as const, id };
  const surTrig = { sorte: 'declencheur' as const, id: trig };
  const geste = (p: { sorte: 'zone' | 'declencheur'; id: string }, chemin: Segment[], valeur: unknown[]): Extract<GesteDEdition, { geste: 'valeur' }> =>
    ({ geste: 'valeur', porteur: p, chemin, ...(valeur.length ? { valeur: valeur[0] } : {}) });
  const jouer = (s: SessionDEdition, chemin: Segment[], ...valeur: unknown[]): SessionDEdition => editer(s, geste(porteur, chemin, valeur));
  const surDeclencheur = (s: SessionDEdition, chemin: Segment[], ...valeur: unknown[]): SessionDEdition => editer(s, geste(surTrig, chemin, valeur));
  const laZone = (s: SessionDEdition) => sceneEditee(s).effectZones![0];
  const leWhen = (s: SessionDEdition) => sceneEditee(s).triggers.find((t) => t.id === trig)!.when;

  it('le retrait d’un élément sous une liste absente ne s’écrit pas : le Retirer de la dernière op, rejoué, ne lève pas', () => {
    const une = jouer(jouer(depart, ['onCross', 0], newOp('corruption')), ['onCross', 0]);
    expect(laZone(une).onCross, 'la liste vidée quitte la zone').toBeUndefined();
    expect(jouer(une, ['onCross', 0]), 'rejoué, le Retirer ne change rien').toBe(une);
    expect(jouer(une, ['onCross', 0, 'value']), 'un champ sous l’élément absent non plus').toBe(une);
  });

  it('ajoute le Test vide, y écrit chaque champ de sa sorte, retire le dernier avec le Test ; annuler et rétablir le suivent', () => {
    const ajoute = jouer(depart, ['crossTest'], {});
    expect(laZone(ajoute).crossTest).toEqual({});
    expect(jouer(ajoute, ['crossTest', 'characteristic']), 'retirer un champ absent ne vide pas le Test ajouté').toBe(ajoute);
    const ecrit = jouer(jouer(jouer(ajoute, ['crossTest', 'characteristic'], 'force'), ['crossTest', 'difficulty'], 'difficile'), ['crossTest', 'drRequis'], 1.5);
    expect(laZone(ecrit).crossTest).toEqual({ characteristic: 'force', difficulty: 'difficile', drRequis: 1.5 });
    expect(jouer(ecrit, ['crossTest', 'characteristic'], 'force'), 'la même valeur n’ajoute aucun cran').toBe(ecrit);

    const vide = jouer(jouer(jouer(ecrit, ['crossTest', 'drRequis']), ['crossTest', 'difficulty']), ['crossTest', 'characteristic']);
    expect(laZone(vide).crossTest, 'le Test vidé quitte la zone').toBeUndefined();
    const annule = editer(vide, { geste: 'annuler' });
    expect(laZone(annule).crossTest).toEqual({ characteristic: 'force' });
    expect(laZone(editer(annule, { geste: 'retablir' })).crossTest).toBeUndefined();
  });

  it('ajoute, change de variante, remplit, monte et retire les ops d’une liste ; la liste vidée quitte la zone', () => {
    const element = elementDuNoeud(formulaireDe('zone', laZone(depart), CADRE_VIDE)[1].noeud);
    const neuve = valeurNeuveDe(element);
    const ajoutee = jouer(depart, ['onCross', 0], neuve);
    expect(laZone(ajoutee).onCross).toEqual([neuve]);
    const corruption = jouer(ajoutee, ['onCross', 0], newOp('corruption'));
    expect(laZone(corruption).onCross, 'changer de variante pose l’op neuve choisie').toEqual([newOp('corruption')]);
    const deux = jouer(jouer(corruption, ['onCross', 1], neuve), ['onCross', 1], newOp('charMod'));
    const remplie = jouer(jouer(deux, ['onCross', 0, 'amount'], 3), ['onCross', 1, 'characteristic'], 'agilite');
    expect(laZone(remplie).onCross).toEqual([{ ...newOp('corruption'), amount: 3 }, { ...newOp('charMod'), characteristic: 'agilite' }]);
    expect(jouer(remplie, ['onCross', 1, 'op'], 'corruption'), 'le discriminant se change par le choix de la variante').toBe(remplie);
    const ops = laZone(remplie).onCross!;
    const montee = editer(remplie, { geste: 'monter', porteur, chemin: ['onCross', 1] });
    expect(laZone(montee).onCross).toEqual([ops[1], ops[0]]);
    const une = jouer(montee, ['onCross', 0]);
    expect(laZone(une).onCross).toEqual([ops[0]]);
    expect(laZone(jouer(une, ['onCross', 0])).onCross, 'vidée, elle quitte la zone').toBeUndefined();
  });

  it('écrit la condition d’un déclencheur : ET enveloppe la courante, une variante NON s’y choisit, une variante interne se choisit au même chemin, la condition se retire', () => {
    const flag: Condition = { kind: 'flag', expr: 'porte' };
    const pose = surDeclencheur(depart, ['when'], recastSousCatalogue(CONDITION_TOUJOURS, 'flag', catalogueDuProcessus())!);
    const ecrite = surDeclencheur(pose, ['when', 'expr'], 'porte');
    expect(leWhen(ecrite)).toEqual(flag);
    const tous = surDeclencheur(ecrite, ['when'], recastSousCatalogue(flag, 'all', catalogueDuProcessus())!);
    expect(leWhen(tous)).toEqual({ kind: 'all', of: [flag] });
    const avecNon = surDeclencheur(surDeclencheur(tous, ['when', 'of'], [flag, CONDITION_TOUJOURS]), ['when', 'of', 1], recastSousCatalogue(CONDITION_TOUJOURS, 'not', catalogueDuProcessus())!);
    expect(leWhen(avecNon)).toEqual({ kind: 'all', of: [flag, { kind: 'not', of: CONDITION_TOUJOURS }] });
    const possede = surDeclencheur(avecNon, ['when', 'of', 1, 'of'], recastSousCatalogue(CONDITION_TOUJOURS, 'has', catalogueDuProcessus())!);
    const has = recastSousCatalogue(CONDITION_TOUJOURS, 'has', catalogueDuProcessus())!;
    const parTrait = variantesAChoisir(varianteCourante(unionDuNoeud(conditionSchema)!, has)!.noeud, has)!.find((v) => v.cle === 'trait')!.valeur;
    const ecritTrait = surDeclencheur(possede, ['when', 'of', 1, 'of'], parTrait);
    expect(leWhen(ecritTrait)).toEqual({ kind: 'all', of: [flag, { kind: 'not', of: parTrait }] });
    expect(parTrait).toMatchObject({ kind: 'has', what: 'trait' });
    const retiree = surDeclencheur(ecritTrait, ['when']);
    expect(leWhen(retiree), 'la condition se retire').toBeUndefined();
    expect('when' in sceneEditee(retiree).triggers.find((t) => t.id === trig)!, 'sans clé laissée à `undefined`').toBe(false);
  });

  it('refuse une valeur hors de la sorte de son champ, par le message de son parse, un champ que le formulaire n’offre pas, un porteur absent, et dit pourquoi', () => {
    const ajoute = jouer(depart, ['crossTest'], {});
    const opInconnue = { regle: "GameOp « pas-une-op » : op inconnue de OP_DEFS." };
    for (const [chemin, valeur, refus] of [
      [['crossTest', 'characteristic'], 'vigueur', { regle: 'Option invalide : une valeur parmi "capacite-de-combat"|"capacite-de-tir"|"force"|"endurance"|"initiative"|"agilite"|"dexterite"|"intelligence"|"force-mentale"|"sociabilite" attendue' }],
      [['crossTest', 'drRequis'], 'deux', { regle: 'Entrée invalide : nombre attendu, chaîne de caractères reçu' }],
      [['crossTest', 'drRequis'], Number.POSITIVE_INFINITY, { regle: 'Entrée invalide : nombre attendu, nombre reçu' }],
      [['crossTest', 'label'], 3, { regle: 'Entrée invalide : chaîne de caractères attendu, nombre reçu' }],
      [['crossTest', 'easierIf'], { steps: 1 }, 'horsSorte'],
      [['crossTest', 'skill', 'id'], 'athletisme', 'nonOffert'],
      [['perRound'], [{ op: 'pas-une-op' }], opInconnue],
      [['label'], 'Autre', 'nonOffert'],
      [['id'], 'autre', 'nonOffert'],
    ] as [Segment[], unknown, unknown][]) {
      expect(jouer(ajoute, chemin, valeur), `${chemin.join('/')} ← ${String(valeur)}`).toBe(ajoute);
      expect(refusDeLaValeur(ajoute, geste(porteur, chemin, [valeur])), chemin.join('/')).toEqual(refus);
    }
    expect(refusDeLaValeur(ajoute, geste({ sorte: 'zone', id: 'nulle-part' }, ['crossTest', 'characteristic'], ['force']))).toBe('nonOffert');
    expect(laZone(jouer(jouer(ajoute, ['crossTest', 'skill'], valeurNeuveDe(refOuSpec('skill'))), ['crossTest', 'skill', 'id'], 'athletisme')).crossTest, 'la référence de Compétence se choisit').toEqual({ skill: { id: 'athletisme' } });

    const avecOps = jouer(depart, ['onCross'], [{ op: 'statusMod', amount: 1 }]);
    expect(laZone(jouer(avecOps, ['onCross', 0, 'amount'], 3)).onCross).toEqual([{ op: 'statusMod', amount: 3 }]);
    expect(refusDeLaValeur(avecOps, geste(porteur, ['onCross', 0], [{ op: 'pas-une-op' }]))).toEqual(opInconnue);

    const avecMaladie = jouer(avecOps, ['onCross', 0], newOp('contractDisease'));
    const maladie = choixDeLaFeuilleDId({ type: 'maladie' }, catalogueDuProcessus())[0];
    const zoneMaladie = laZone(avecMaladie);
    const champId = champ(formulaireDe('zone', zoneMaladie, CADRE_VIDE), zoneMaladie, 'onCross', 0, 'disease', 'id');
    expect(choixDuNoeud(champId.noeud)).toContainEqual({ valeur: maladie.id, libelle: maladie.label });
    expect(laZone(jouer(avecMaladie, ['onCross', 0, 'disease', 'id'], maladie.id)).onCross).toEqual([
      { op: 'contractDisease', disease: { id: maladie.id } },
    ]);

    const avecHas = surDeclencheur(depart, ['when'], recastSousCatalogue(CONDITION_TOUJOURS, 'has', catalogueDuProcessus())!);
    expect(refusDeLaValeur(avecHas, geste(surTrig, ['when', 'what'], ['trait'])), 'un discriminant se change par le choix de la variante').toBe('nonOffert');
    for (const chemin of [['once'], ['rect', 'z']] as Segment[][]) {
      expect(refusDeLaValeur(avecHas, geste(surTrig, chemin, [1])), `${chemin.join('/')} : un champ qu’un geste dédié écrit, hors du formulaire`).toBe('nonOffert');
    }
    expect(refusDeLaValeur(avecHas, geste(surTrig, ['when', 'who'], ['caster']))).toBeNull();
  });
});

describe('les choix d’une union réunissent ses références, ses énumérations et ses littéraux (#3606 M1a)', () => {
  const ids = (type: 'species' | 'planDeBestiaire' | 'career' | 'trait') => choixDeLaFeuilleDId({ type }, catalogueDuProcessus()).map((e) => e.id);

  it('l’espèce d’une apparence : les espèces puis celles du plan de bestiaire', () => {
    const choix = choixDuNoeud(especeDApparenceSchema)!.map((o) => o.valeur);
    expect(Math.min(ids('species').length, ids('planDeBestiaire').length)).toBeGreaterThan(0);
    expect(choix).toEqual([...ids('species'), ...ids('planDeBestiaire')]);
  });

  it('la tenue : les carrières puis « nu »', () => {
    const choix = choixDuNoeud(tenueFermeeSchema)!.map((o) => o.valeur);
    expect(choix).toEqual([...ids('career'), 'nu']);
  });

  it('les choix d’une feuille unique et sa valeur neuve sont inchangés : la difficulté d’un Test de traversée, le Trait d’une condition d’entrée', () => {
    const z = zone({ crossTest: { characteristic: 'force' } });
    const difficulte = champ(formulaireDe('zone', z, CADRE_VIDE), z, 'crossTest', 'difficulty').noeud;
    expect(choixDuNoeud(difficulte)).toEqual(Object.entries(DIFFICULTY_NAMES).map(([valeur, libelle]) => ({ valeur, libelle })));
    expect(valeurNeuveDe(difficulte)).toBe(Object.keys(DIFFICULTY_NAMES)[0]);
    const d = declencheur({ kind: 'has', who: 'target', what: 'trait', ref: { id: 'a-distance' } } as Condition);
    const trait = champ(formulaireDe('declencheur', d, CADRE_VIDE), d, 'when', 'ref', 'id').noeud;
    expect(choixDuNoeud(trait)).toEqual(choixDeLaFeuilleDId({ type: 'trait' }, catalogueDuProcessus()).map((e) => ({ valeur: e.id, libelle: e.label })));
    expect(valeurNeuveDe(trait)).toBe(ids('trait')[0]);
  });
});

describe('une union se lit à la présence de son discriminant : les options d’un statbloc (LDB 76 ; #3606 M1a)', () => {
  const u = unionDuNoeud(optionalEntrySchema)!;
  const note = { note: 'swap', label: 'Remplacer Bestial par un bonus de +20 en Soc', remove: ['bestial'], grant: [{ characteristic: 'sociabilite', value: 20 }] };

  it('reconnaît le Trait, sans `note`, et chaque note par sa valeur', () => {
    expect([u.discriminant, u.variantes.map((v) => [v.cle, v.libelle])]).toEqual(['note', [['', 'Trait'], ['all-traits', 'tous les Traits'], ['swap', 'remplacement de Traits']]]);
    expect(varianteCourante(u, { id: 'rapide' })?.cle).toBe('');
    expect(varianteCourante(u, note)?.cle).toBe('swap');
    expect(formeAuPoint(optionalEntrySchema, note)?.tenus, 'la note se tient par le choix de sa variante').toEqual(['note']);
  });

  it('la variante Trait se pose sans `note` ; une note posée entière se garde à son choix', () => {
    const variantes = variantesAChoisir(optionalEntrySchema, note)!;
    expect(variantes.find((v) => v.cle === '')?.valeur).toEqual({ id: choixDeLaFeuilleDId({ type: 'trait' }, catalogueDuProcessus())[0].id });
    expect(variantes.find((v) => v.cle === 'swap')).toMatchObject({ courante: true, valeur: note });
  });
});

describe('une union sans discriminant se lit à la forme de ses branches : la référence d’une possession (#3606 M2e2)', () => {
  it('la référence d’une possession offre « Créature ou véhicule », elle-même union discriminée, et « profil personnalisé » ; la courante est celle dont la valeur a la forme', () => {
    const effet = EFFECT_HANDLERS.givePossession.make(catalogueDuProcessus());
    const statbloc = { custom: statblockDeLaCreature(entreeDe('creatures', creatureSemee(catalogueDuProcessus()), catalogueDuProcessus())!, 'possession', sourceDeLaGraine) };
    const parStatbloc = { ...effet, possession: statbloc };
    const d = (e: unknown) => ({ ...declencheur(), flow: { kind: 'effet', effet: e } } as Declencheur);
    const noeud = (e: unknown) => champ(formulaireDe('declencheur', d(e), CADRE_VIDE), d(e), 'flow', 'effet', 'possession').noeud;
    const u = unionDuNoeud(noeud(effet))!;
    expect(u.variantes.map((v) => [v.cle, v.libelle])).toEqual([['0', 'Créature ou véhicule'], ['1', 'profil personnalisé']]);
    expect(unionDuNoeud(u.variantes[0].noeud)?.discriminant, 'la référence se choisit encore par son type').toBe('type');
    expect([effet.possession, statbloc].map((r) => varianteCourante(u, r)?.cle)).toEqual(['0', '1']);
    expect(parserSousCatalogue(givePossessionSchema, parStatbloc, catalogueDuProcessus()).success, 'le statbloc réel parse').toBe(true);
    for (const [actuelle, vers] of [[effet, '1'], [parStatbloc, '0']] as const) {
      const choisie = variantesAChoisir(noeud(actuelle), actuelle.possession)!.find((v) => v.cle === vers)!;
      const ecrite = avecLaValeur(givePossessionSchema, actuelle, ['possession'], choisie.valeur, () => undefined, CAT);
      if (!ecrite.ok) throw new Error(`${vers} : ${enTexte(ecrite.refus)}`);
      expect([varianteCourante(u, ecrite.valeur.possession)?.cle, parserSousCatalogue(givePossessionSchema, ecrite.valeur, catalogueDuProcessus()).success], `${vers} : courante et admise par le parse`).toEqual([vers, true]);
    }
  });

  it('un contenu inachevé garde ouverts les champs de sa variante : les points du coût d’une option neuve, sous une table en ligne', () => {
    const table = (cout: object) => ({ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'atExpiry', flow: { kind: 'choix', invite: '', options: [{ id: 'oui', label: 'Oui', cout }, { id: 'non', label: 'Non' }] } }] }] });
    const d = (op: object) => ({ ...declencheur(), flow: { kind: 'effet', effet: { type: 'ops', ops: [op] } } } as unknown as Declencheur);
    const points = (cout: object) => champ(formulaireDe('declencheur', d(table(cout)), CADRE_VIDE), d(table(cout)), 'flow', 'effet', 'ops', 0, 'entries', 0, 'ops', 0, 'flow', 'options', 0, 'cout', 'points');
    expect(points({ en: 'avantage' }).noeud).toBe(points({ en: 'avantage', points: 1 }).noeud);
    const { noeud } = champ(formulaireDe('declencheur', d({ op: 'rollTable' }), CADRE_VIDE), d({ op: 'rollTable' }), 'flow', 'effet', 'ops', 0);
    expect(formeAuPoint(noeud, { op: 'rollTable' }), 'des clés que deux variantes portent n’en désignent aucune').toBeUndefined();
  });
});

/** La saisie que l'hôte rend à chaque chemin des formulaires tirés du schéma (`FORMULAIRES`) de chaque porteur de
 *  `PORTEURS`, toutes branches ouvertes, sans valeur, comme le descend `elementsDuChamp` (`src/hote/editeur/`) :
 *  `variantes` d'une union nommée, puis chaque variante, `ajouter` ou `json` d'une liste, `ajouter` d'un record dont les clés sont posées
 *  (`clesPosees`), puis sa première entrée, ou `aucune` s'il n'en pose aucune ; d'un record à clé ouverte, son ajout,
 *  sa clé et son entrée neuve ; sinon
 *  celle de la feuille (`choix`, `nombre`, `texte`, `json`), sauf d'un champ exigé à formes objet, toujours présent,
 *  dont l'hôte rend les champs de la forme que dessine sa valeur (`formeAuPoint`). Un nœud déjà descendu ne se redescend
 *  pas. */
function saisiesDesFormulaires(): Map<string, string> {
  const saisies = new Map<string, string>();
  const vus = new Set<unknown>();
  const sous = (noeud: unknown, tenus: readonly string[] = []): FieldDesc[] => (champsDeclares(noeud) ?? [])
    .filter(([cle]) => !tenus.includes(cle))
    .map(([cle, n]) => inferFields([{}], { noeud, niveau: 'profondeur' }).find((c) => c.key === cle) ?? { key: cle, label: cle, kind: kindDuNoeud(cle, n), nullable: true, noeud: n });
  const objet = (noeud: unknown, f: FieldDesc, chemin: string, tenus: readonly string[] = []) => {
    if (vus.has(noeud)) return;
    vus.add(noeud);
    for (const c of sous(noeud, tenus)) champ({ ...c, contexte: f.contexte }, `${chemin}/${c.key}`);
  };
  const feuille = (f: FieldDesc, chemin: string) => {
    const choix = f.contexte?.choix(segmentsDe(chemin)) ?? choixDuNoeud(f.noeud);
    const nombre = f.kind === 'number' || bornesAuPoint(f.noeud, undefined) !== undefined;
    saisies.set(chemin, choix ? 'choix' : nombre ? 'nombre' : f.kind === 'text' || f.kind === 'textarea' ? 'texte' : 'json');
  };
  function champ(f: FieldDesc, chemin: string, tenus: readonly string[] = []): void {
    if (champsDeclares(f.noeud)) return objet(f.noeud, f, chemin, tenus);
    const u = unionDuNoeud(f.noeud);
    if (u) {
      if (!chemin.endsWith('>')) saisies.set(chemin, 'variantes');
      if (vus.has(u.noeud)) return;
      vus.add(u.noeud);
      for (const v of u.variantes) {
        const ici = `${chemin}<${u.discriminant || 'forme'}=${v.cle}>`;
        if (unionDuNoeud(v.noeud)) champ({ ...f, noeud: v.noeud }, ici, [...tenus, u.discriminant]);
        else if (champsDeclares(v.noeud)) objet(v.noeud, f, ici, [...tenus, u.discriminant]);
        else if (elementDuNoeud(v.noeud) !== undefined) champ({ ...f, noeud: v.noeud }, ici);
        else feuille({ ...f, noeud: v.noeud, kind: kindDuNoeud('', v.noeud) }, ici);
      }
      return;
    }
    const element = elementDuNoeud(f.noeud);
    if (element !== undefined) {
      saisies.set(chemin, valeurNeuveDe(element) !== undefined || choixDuNoeud(element) ? 'ajouter' : 'json');
      const arite = ariteDuNoeud(f.noeud) ?? 1;
      for (let rang = 0; rang < arite; rang++) {
        const entree = champDeLElement(f, rang);
        if (!vus.has(entree.noeud)) champ(entree, `${chemin}/${rang}`, identiteTenue(f.noeud, undefined));
      }
      return;
    }
    if (clesPosees(f, segmentsDe(chemin))) {
      const [entree] = champsDuRecord(f, {}, segmentsDe(chemin));
      saisies.set(chemin, entree ? 'ajouter' : 'aucune');
      return entree && champ(entree, `${chemin}/${entree.key}`);
    }
    const record = recordDuNoeud(f.noeud);
    if (record) {
      saisies.set(chemin, 'ajouter');
      if (vus.has(f.noeud)) return;
      vus.add(f.noeud);
      feuille({ ...f, noeud: record.cle, kind: kindDuNoeud('cle', record.cle), contexte: undefined }, `${chemin}/{cle}`);
      const [entree] = champsDuRecord(f, { nouvelle: undefined }, segmentsDe(chemin));
      return champ(entree, `${chemin}/${entree.key}`);
    }
    const formes = ouverts([f.noeud]).filter((n) => champsDeclares(n));
    if (f.nullable || !formes.length) feuille(f, chemin);
    formes.forEach((n, i) => objet(n, f, `${chemin}{${i}}`));
  }
  const vide = emptyScene('s', 4, 4);
  const cadre: CadreDuPorteur = { ...CADRE_VIDE, scene: vide, projet: { scenes: [vide], narratif: NARRATIF_VIDE, worldMap: CARTE_DES_PORTEURS } };
  for (const sorte of Object.keys(PORTEURS) as SorteDePorteur[]) {
    for (const donnee of PORTEURS[sorte]) for (const f of formulaireDe(sorte, donnee as never, cadre)) champ(f, `${sorte}/${f.key}`);
  }
  return saisies;
}

/** Le chemin de données d'un chemin de `saisiesDesFormulaires`, sans ses variantes (`<…>`) ni ses formes (`{N}`), privé
 *  de sa sorte de porteur. */
const segmentsDe = (chemin: string): Segment[] => chemin.replace(/<[^>]*>|\{\d*\}/g, '').split('/').slice(1).map((s) => (/^\d+$/.test(s) ? Number(s) : s));

/** Le premier motif du registre de la nature `nature` (`NATURE_DES_MOTIFS`). */
const motifDeNature = <N extends NatureDeMotif>(nature: N) => (Object.keys(NATURE_DES_MOTIFS) as IdDeMotif[]).find((id): id is IdDeMotifDe<N> => estDeNature(id, nature))!;

/** La carte où vivent les porteurs de la carte de `PORTEURS` : deux lieux, reliés par une route à pied et en diligence, et
 *  une pose, une zone semée et un tracé du décor. */
const CARTE_DES_PORTEURS: WorldMap = {
  ...emptyWorldMap('monde'),
  places: [{ id: lieuDeTest('x'), label: 'X', pos: { x: 20, y: 20 }, scene: { id: 's' } }, { id: lieuDeTest('y'), label: 'Y', pos: { x: 60, y: 20 }, scene: { id: 's' } }],
  routes: [{ id: 'r', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 1, modes: ['pied', 'diligence'] }],
  decor: {
    poses: [{ id: 'pose-0', motif: motifDeNature('seme'), pos: { x: 30, y: 30 } }],
    zones: [{ id: 'zone-0', motif: motifDeNature('seme'), contour: [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 15, y: 20 }], graine: 1 }],
    traces: [{ id: 'trace-0', motif: motifDeNature('trace'), points: [{ x: 10, y: 50 }, { x: 40, y: 60 }] }],
  },
  regions: [{ id: regionDeTest('fief'), label: 'Fief', contour: [{ x: 10, y: 10 }, { x: 50, y: 10 }, { x: 30, y: 40 }] }],
};

/** Les données de chaque sorte de porteur que descend `saisiesDesFormulaires` : la table est totale. */
const PORTEURS: { readonly [S in SorteDePorteur]: readonly DonneeDuPorteur[S][] } = {
  zone: [zone()],
  declencheur: [declencheur()],
  entite: [
    { kind: 'personnage', id: 'p', pos: { x: 0, y: 0 }, vehicule: { id: 'x' } } as DonneeDuPorteur['entite'],
    { kind: 'prop', id: 'd', ref: 'x', pos: { x: 0, y: 0 }, usable: { actions: [{ id: 'a' }] } } as unknown as DonneeDuPorteur['entite'],
  ],
  dialogue: [DIALOGUE],
  rencontre: [RENCONTRE],
  scene: [emptyScene('s', 4, 4)],
  lieu: CARTE_DES_PORTEURS.places,
  route: CARTE_DES_PORTEURS.routes,
  pose: CARTE_DES_PORTEURS.decor!.poses,
  etendue: CARTE_DES_PORTEURS.decor!.zones,
  trace: CARTE_DES_PORTEURS.decor!.traces,
  region: CARTE_DES_PORTEURS.regions!,
  carte: [CARTE_DES_PORTEURS],
  affaires: [{ id: 'aff', titre: 'La route' }],
  indices: [{ id: 'ind', affaireId: 'aff', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lue', prose: 'a' }] }],
  presetsPnj: [{ id: 'pnj-1', base: { id: creatureSemee(catalogueDuProcessus()) } }],
  documents: [{ id: 'doc', titre: 'L’affiche', prose: 'VOYAGEURS' }],
  etats: [{ id: 'humeur', label: 'Humeur', maison: 'fixture', forme: { kind: 'enum', valeurs: [{ id: 'calme', label: 'Calme' }] } }],
  objets: [objetDeCampagne({}, CAT)],
  ambitions: [{ id: 'vengeance', titre: 'Se venger.', desc: 'Le récit.', sorte: { id: 'ambition-longue' }, etapes: [{ id: 'premier', desc: 'Le premier.', when: { kind: 'flag', expr: 'premier' } }] }],
  origines: [{ id: 'debarque', titre: 'Débarqué.', desc: 'Le récit.', when: { kind: 'flag', expr: 'fini' }, refus: { texte: 'Fermée.' }, selonLePersonnage: [{ when: { kind: 'always' }, desc: 'Le texte.' }], flow: { kind: 'sequence', etapes: [] } }],
  clotures: [{ id: 'fin', when: { kind: 'flag', expr: 'fini' }, titre: 'Fin' }],
  ecart: [{ entree: 'EDO-01#x', motif: 'm' }],
  narratif: [NARRATIF_VIDE],
};

describe('chaque feuille des formulaires tirés du schéma a un contrôle typé (#3606 M2e)', () => {
  const saisies = saisiesDesFormulaires();
  /** La saisie du premier chemin qui finit par `fin` : le parcours ne garde qu'un chemin d'un nœud partagé. */
  const saisieDe = (fin: string) => [...saisies].find(([chemin]) => chemin.endsWith(fin))?.[1];

  it('le sélecteur de héros, la fenêtre de Détermination, l’échéance d’un modificateur de navire, la cible d’un effet et d’un effet déclenché se choisissent par variante nommée, les fragments d’une adresse de prose s’ajoutent et se choisissent de même', () => {
    const effets = ['setObjective', 'journal', 'grantFavor'].map((type) => `declencheur/flow<kind=effet>/effet<type=${type}>/descRef/parts`);
    const attendues: Record<string, string> = Object.fromEntries([
      ...['partyDead', 'skill', 'talent', 'career', 'species', 'status'].map((kind) => [`zone/crossTest/when<kind=${kind}>/who`, 'variantes']),
      ['zone/onCross/0<op=condition>/resolveWindow', 'variantes'],
      ...['<op=navireMod>/jusqua', '<kind=effet>/effet/on'].map((fin) => [fin, 'variantes']),
      ['objets/onHitEffects/0/on', 'variantes'],
      ...effets.flatMap((parts) => [[parts, 'ajouter'], [`${parts}/0`, 'variantes']]),
    ]);
    expect(Object.keys(attendues)).toHaveLength(16);
    expect(tableTotale(Object.keys(attendues), saisieDe)).toEqual(attendues);
    // Le parcours global ne garde que le premier chemin d’une charge partagée avec les passifs.
    const onHitEffects = [
      { trigger: 'onHit', on: 'victime', flow: { kind: 'sequence', etapes: [] } },
    ] satisfies NonNullable<Extract<GameOp, { op: 'grantWeapon' }>['onHitEffects']>;
    const armes = [
      zone({ onCross: [{ op: 'grantWeapon', label: 'Arme de test', damage: 1, onHitEffects }] }),
      zone({ onCross: [{ op: 'augmentWeapon', onHitEffects }] }),
    ];
    for (const arme of armes) {
      const cible = champ(formulaireDe('zone', arme, CADRE_VIDE), arme, 'onCross', 0, 'onHitEffects', 0, 'on');
      const variantes = unionDuNoeud(cible.noeud)?.variantes;
      expect(variantes).toHaveLength(4);
      expect(choixDuNoeud(variantes?.find((v) => v.libelle === 'Cible désignée')?.noeud)?.map((c) => c.valeur)).toContain('victime');
    }
    const horsObjet = ['zone/onCross/0<op=condition>/resolveWindow', '<op=navireMod>/jusqua'];
    expect(horsObjet.map((c) => saisieDe(`${c}<forme=0>`)), 'la variante hors objet se choisit parmi ses valeurs').toEqual(horsObjet.map(() => 'choix'));
    const donnee = zone({ crossTest: { characteristic: 'force', when: { kind: 'partyDead', who: 'any' } } });
    const selecteur = champ(formulaireDe('zone', donnee, CADRE_VIDE), donnee, 'crossTest', 'when', 'who');
    const scalaire = unionDuNoeud(selecteur.noeud)?.variantes.find((v) => v.cle === '0');
    expect(choixDuNoeud(scalaire?.noeud)?.map((c) => c.valeur)).toEqual(expect.arrayContaining(['any', 'all']));
  });

  it('les modes d’une route se choisissent ; ses billets et sa vitesse, l’apparence des objets du profil d’un PNJ s’ajoutent par clé posée ; ses dotations et le choix d’une spécialisation se choisissent par variante nommée (#3606 L6)', () => {
    const attendues: Record<string, string> = {
      'route/modes/0': 'choix',
      'route/billets': 'ajouter',
      'route/billets/diligence/price': 'ajouter',
      'route/billets/diligence/price/interieur': 'nombre',
      'route/billets/diligence/suite/0': 'choix',
      'route/billets/diligence/depuis/id': 'choix',
      'route/billets/diligence/marchandage/presetId': 'choix',
      'route/billets/diligence/marchandage/paliers/0/price/interieur': 'nombre',
      'route/speed': 'ajouter',
      'route/speed/pied': 'nombre',
      'presetsPnj/profil/appearance/apparencesObjets': 'aucune',
      'presetsPnj/profil/trappings': 'ajouter',
      '/trappings/0': 'variantes',
      '/trappings/0<forme=0>/of/0': 'variantes',
      'entite/combat/optionals/0<note=swap>/grant/0<forme=1>/choix': 'variantes',
      'entite/combat/optionals/0<note=swap>/grant/0<forme=1>/choix<forme=1>': 'ajouter',
    };
    expect(tableTotale(Object.keys(attendues), saisieDe)).toEqual(attendues);
    expect(unionDuNoeud(trappingRefSchema)?.variantes.map((v) => v.libelle)).toEqual(['une parmi', 'objet du catalogue', 'mention', 'possession', 'somme d’argent', 'arme au choix', 'objet magique au choix', 'lot gravé']);
  });

  it('un champ d’un objet de campagne qui admet `null` se saisit comme sa forme non nulle : les formes d’une union par variante nommée, les effets d’un consommable compris, une allonge parmi ses valeurs, au profil d’arme dérivé comme à l’objet (#4171)', () => {
    const attendues: Record<string, string> = {
      'objets/ammoRangeMod': 'variantes',
      'objets/consumable': 'variantes',
      'objets/damage': 'variantes',
      'objets/price': 'variantes',
      'objets/price<forme=1>': 'choix',
      'objets/reach': 'choix',
      'objets/derivedWeapon': 'variantes',
      'objets/derivedWeapon<forme=0>/reach': 'choix',
    };
    expect(tableTotale(Object.keys(attendues), (c) => saisies.get(c))).toEqual(attendues);
    expect(unionDuNoeud(new Map(champsDeclares(entreeDePossession)).get('price'))?.variantes.map((v) => v.libelle)).toEqual(['montant', 'non disponible']);
  });

  it('une référence à un vocabulaire se choisit parmi ses ids, nommés par sa table ; les rencontres d’une bataille rangée s’ajoutent par activité offerte, chacune désignée comme la rencontre d’un `startCombat` (#4234)', () => {
    const rencontres = 'declencheur/flow<kind=effet>/effet<type=startMassBattle>/battle/sceneEncounters';
    const attendues: Record<string, string> = {
      'declencheur/flow<kind=effet>/effet<type=playSfx>/id': 'choix',
      'lieu/backdrop/id': 'choix',
      'lieu/market/backdrop/id': 'choix',
      [rencontres]: 'ajouter',
    };
    expect(tableTotale(Object.keys(attendues), (c) => saisies.get(c))).toEqual(attendues);
    // La rencontre d'une activité est une référence locale à la scène : même saisie que celle d'un `startCombat`.
    expect(saisies.get(`${rencontres}/${choixDeLaFeuilleDId({ type: 'sceneDeBataille' }, catalogueDuProcessus())[0].id}/id`)).toBe(saisies.get('declencheur/flow<kind=effet>/effet<type=startCombat>/encounter/id'));
    expect(choixDuNoeud(idDe('son'))).toEqual(Object.entries(VOCABULAIRES.sons).map(([valeur, libelle]) => ({ valeur, libelle })));
  });

  it('la carrière et l’espèce d’une Condition se choisissent à leur catalogue (#4234)', () => {
    const attendues: Record<string, string> = {
      'zone/crossTest/when<kind=career>/id': 'choix',
      'zone/crossTest/when<kind=species>/id': 'choix',
    };
    expect(tableTotale(Object.keys(attendues), (c) => saisies.get(c))).toEqual(attendues);
  });

  it('la carrière et l’espèce d’une Condition, le son d’un effet refusent au parse un id hors de leur catalogue (#4234)', () => {
    const [son] = idsDe('son', catalogueDuProcessus());
    expect([
      parserSousCatalogue(conditionSchema, { kind: 'career', id: 'soldat' }, catalogueDuProcessus()).success,
      parserSousCatalogue(conditionSchema, { kind: 'career', id: 'inconnue' }, catalogueDuProcessus()).success,
      parserSousCatalogue(conditionSchema, { kind: 'species', id: 'halflings' }, catalogueDuProcessus()).success,
      parserSousCatalogue(conditionSchema, { kind: 'species', id: 'inconnue' }, catalogueDuProcessus()).success,
      parserSousCatalogue(playSfxSchema, { type: 'playSfx', id: son }, catalogueDuProcessus()).success,
      parserSousCatalogue(playSfxSchema, { type: 'playSfx', id: 'inconnu' }, catalogueDuProcessus()).success,
    ]).toEqual([true, false, true, false, true, false]);
  });

  it('chaque champ du formulaire a une saisie structurée', () => {
    expect([...saisies].filter(([, s]) => s === 'json').map(([c]) => c)).toEqual([]);
  });
});

describe('l’accès d’un porteur à son document du projet (#3606)', () => {
  const MURS = [{ x: 1, y: 2, side: 'N' as const }, { x: 3, y: 0, side: 'E' as const, z: 1 }];
  const SCENE: Scene = { ...emptyScene('salle', 4, 4), walls: MURS };
  const CARTE: WorldMap = { ...emptyWorldMap('carte'), routes: [{ id: 'route', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 1, modes: ['pied'] }] };
  const projet = (worldMap?: WorldMap) => ({ scenes: [SCENE], narratif: NARRATIF_VIDE, ...(worldMap ? { worldMap } : {}) }) as ProjetDEdition;
  type Route = WorldMap['routes'][number];
  type Mur = NonNullable<Scene['walls']>[number];
  const ROUTES: AccesDuPorteur<Route> = { document: 'carte', collection: 'routes' };
  const LA_CARTE: AccesDuPorteur<WorldMap> = { document: 'carte' };

  it('un porteur de collection s’identifie par la clé que le schéma de son document déclare à la collection', () => {
    const murs: AccesDuPorteur<Mur> = { document: 'scene', collection: 'walls' };
    expect(porteurDuProjet<Mur>(murs, projet(), 'salle', '3,0,E,1')).toEqual({ donnee: MURS[1], chemin: ['walls', 1] });
    const plein = { ...MURS[0], kind: 'door' as const };
    expect(projetAvecLePorteur<Mur>(murs, projet(), 'salle', MURS[0], plein).scenes[0].walls).toEqual([plein, MURS[1]]);
  });

  it('un porteur d’un document absent du projet n’a aucun porteur ; présent, ceux de sa collection', () => {
    expect([porteursDuProjet<Route>(ROUTES, projet(), 'salle'), porteursDuProjet<WorldMap>(LA_CARTE, projet(), 'salle')]).toEqual([[], []]);
    expect(porteursDuProjet<Route>(ROUTES, projet(CARTE), 'salle')).toEqual(CARTE.routes);
  });

  it('le porteur singulier d’un document est le document, identifié par lui, au chemin vide ; le narratif, sans identifiant, en est un', () => {
    expect(porteurDuProjet<WorldMap>(LA_CARTE, projet({ ...CARTE, id: 'autre' }), 'salle', 'carte')).toEqual({ donnee: { ...CARTE, id: 'autre' }, chemin: [] });
    const renommee = { ...CARTE, label: 'Le Reikland' };
    const ecrit = projetAvecLePorteur<WorldMap>(LA_CARTE, projet(CARTE), 'salle', CARTE, renommee);
    expect([ecrit.worldMap, ecrit.scenes[0]]).toEqual([renommee, SCENE]);
    type Narratif = ProjetDEdition['narratif'];
    const LE_NARRATIF: AccesDuPorteur<Narratif> = { document: 'narratif' };
    expect([porteurDuProjet<Narratif>(LE_NARRATIF, projet(), 'salle', 'narratif'), porteurDuProjet<Narratif>(LE_NARRATIF, projet(), 'salle', 'salle')]).toEqual([{ donnee: NARRATIF_VIDE, chemin: [] }, undefined]);
    const enrichi = { ...NARRATIF_VIDE, presetsPnj: [] };
    expect(projetAvecLePorteur<Narratif>(LE_NARRATIF, projet(), 'salle', NARRATIF_VIDE, enrichi).narratif).toBe(enrichi);
    expect([porteurDeLaSel(null, 'scene', 'salle'), porteurDeLaSel(null, 'narratif', 'salle')], 'sans sélection, le singulier du document ouvert, le narratif compris (#3606 B3)').toEqual([{ sorte: 'scene', id: 'salle' }, { sorte: 'narratif', id: 'narratif' }]);
  });
});

describe('les porteurs de la carte du monde : lieu, route et carte (#3606 M5)', () => {
  const SALLE: Scene = { ...emptyScene('salle', 4, 4), entryPoints: { porte: { x: 0, y: 0 } } };
  const POI = { id: 'temple', label: 'Temple', pos: { x: 1, y: 1 }, sceneId: { id: 'salle' } };
  const CARTE: WorldMap = {
    ...emptyWorldMap('monde'),
    places: [{ id: lieuDeTest('x'), label: 'X', pos: { x: 20, y: 20 }, scene: { id: 'salle' }, poi: [POI] }, { id: lieuDeTest('y'), label: 'Y', pos: { x: 60, y: 20 }, scene: { id: 'salle' } }],
    routes: [{ id: 'r', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 1, modes: ['pied'] }],
    regions: [{ id: regionDeTest('reikland'), label: 'Reikland' }],
  };
  const projet = { scenes: [SALLE], narratif: NARRATIF_VIDE, worldMap: CARTE } as ProjetDEdition;
  const cadre: CadreDuPorteur = { ...CADRE_VIDE, scene: SALLE, projet, source: { manifeste: null, chapitres: {} } };
  const cles = (fs: FieldDesc[]) => fs.map((f) => f.key);

  it('une sélection d’un lieu ou d’une route désigne son porteur ; sans sélection, la carte ouverte désigne la carte', () => {
    expect([porteurDeLaSel({ type: 'place', id: 'x' }, 'carte', 'salle'), porteurDeLaSel({ type: 'route', id: 'r' }, 'scene', 'salle'), porteurDeLaSel(null, 'carte', 'salle')])
      .toEqual([{ sorte: 'lieu', id: 'x' }, { sorte: 'route', id: 'r' }, { sorte: 'carte', id: 'carte' }]);
  });

  it('le formulaire du lieu offre les champs d’auteur, les options de sa cale sèche et les champs de ses établissements et points d’intérêt', () => {
    const lieuDeLaCarte = CARTE.places[0];
    const champsDuLieu = (lieu: MapPlace) => cles(formulaireDe('lieu', lieu, cadre));
    const champsDeBase = champsDuLieu(lieuDeLaCarte);
    expect(champsDeBase).toEqual(['label', 'scene', 'entry', 'assaut', 'scenesSelonSesHabitants', 'enceinte', 'motif', 'embleme', 'taille', 'richesse', 'habitants', 'port', 'amarrage', 'market', 'backdrop', 'when', 'couvre', 'tenant', 'octroi', 'presences', 'heberge', 'compagnies', 'effectif', 'chefs', 'gouvernement', 'region', 'croissance', 'site', 'presenceDuGuet', 'guet', 'controle', 'rapporte', 'prose', 'source', 'adapteDe', 'poi']);
    expect(champsDuLieu({ ...lieuDeLaCarte, amarrage: 'simple' })).toEqual(champsDeBase);
    const avecSite = { ...lieuDeLaCarte, site: {} };
    expect(avecLaValeurDuPorteur('lieu', lieuDeLaCarte, ['site'], {}, cadre)).toEqual({ ok: true, valeur: avecSite });
    expect(avecLaValeurDuPorteur('lieu', avecSite, ['site', 'surPiste'], true, cadre)).toEqual({ ok: true, valeur: { ...avecSite, site: { surPiste: true } } });
    expect(avecLaValeurDuPorteur('lieu', avecSite, ['site'], undefined, cadre)).toEqual({ ok: true, valeur: lieuDeLaCarte });
    const rapporte = { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: 240 } }] } };
    expect(avecLaValeurDuPorteur('lieu', lieuDeLaCarte, ['rapporte'], rapporte, cadre), 'ce que le lieu rapporte (MyEdO/game#7431)').toEqual({ ok: true, valeur: { ...lieuDeLaCarte, rapporte } });
    const avecCale = champsDuLieu({ ...lieuDeLaCarte, amarrage: 'cale-seche' });
    expect(avecCale.filter((cle) => !champsDeBase.includes(cle))).toEqual(['constructeurDeBateaux', 'materiauxCaleSeche']);
    const lieu: MapPlace = { ...CARTE.places[0], services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }], poi: [POI, { id: 'forge', pos: { x: 2, y: 2 }, service: { id: 'auberge' } }] };
    const offert = (c: Segment[], v: unknown) => avecLaValeurDuPorteur('lieu', lieu, c, v, cadre).ok;
    expect([offert(['poi', 0, 'label'], 'Chapelle'), offert(['poi', 1, 'label'], 'Forge'), offert(['poi', 0, 'pos'], { x: 2, y: 2 }), offert(['poi', 0, 'id'], 'x'), offert(['poi', 0, 'sceneId'], { id: 'salle' }), offert(['poi'], [])]).toEqual([true, false, false, false, false, false]);
    expect([offert(['services', 0, 'label'], 'Le Cerf'), offert(['services', 0, 'rest'], {}), offert(['services', 0, 'id'], 'x'), offert(['services', 0, 'kind'], { id: 'temple' }), offert(['services'], [])]).toEqual([true, true, false, false, false]);
    expect([offert(['services', 0, 'scene'], { id: SALLE.id }), offert(['services', 0, 'scene'], { id: 'hors-projet' })], 'la scène d’un établissement, parmi les scènes du projet').toEqual([true, false]);
  });

  it('le niveau d’un établissement s’offre quand sa sorte se développe, borné par les niveaux qu’elle déclare', () => {
    const SORTE = 'relais-a-niveaux-de-test';
    const niveau = { price: { montant: { brass: 0 }, payeur: 'groupe' }, source: { book: 'livre-de-base', page: 302 } };
    const SANS_NIVEAUX = 'echoppe-de-test';
    const catalogue = catalogueAvec({ 'lieux-services.json': [
      { id: SORTE, type: 'lieux-services', label: 'Relais à niveaux', niveaux: [niveau, niveau] },
      { id: SANS_NIVEAUX, type: 'lieux-services', label: 'Échoppe de test' },
    ] } as never);
    const sorte = (id: string) => ({ id: idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, catalogue) });
    const lieu: MapPlace = { ...CARTE.places[0], services: [{ id: etablissementDeTest('relais'), kind: sorte(SORTE) }, { id: etablissementDeTest('echoppe'), kind: sorte(SANS_NIVEAUX) }] };
    const cadreDuLivre = { ...cadre, catalogue };
    const ecrit = (i: number, v: unknown) => avecLaValeurDuPorteur('lieu', lieu, ['services', i, 'niveau'], v, cadreDuLivre);
    expect([ecrit(0, 2).ok, ecrit(0, 3).ok, ecrit(0, 0).ok, ecrit(1, 1).ok]).toEqual([true, false, false, false]);
    expect(ecrit(0, 2)).toMatchObject({ ok: true, valeur: { services: [{ niveau: 2 }, { kind: { id: SANS_NIVEAUX } }] } });
  });

  it('un amarrage simple ou retiré exclut les options de la cale sèche ; la cale sèche les garde', () => {
    const sansCale = CARTE.places[0];
    const lieuACale: MapPlace = { ...sansCale, amarrage: 'cale-seche', constructeurDeBateaux: 80, materiauxCaleSeche: true };
    expect(avecLaValeurDuPorteur('lieu', lieuACale, ['amarrage'], 'simple', cadre)).toEqual({ ok: true, valeur: { ...sansCale, amarrage: 'simple' } });
    expect(avecLaValeurDuPorteur('lieu', lieuACale, ['amarrage'], undefined, cadre)).toEqual({ ok: true, valeur: sansCale });
    expect(avecLaValeurDuPorteur('lieu', lieuACale, ['label'], 'Y', cadre)).toEqual({ ok: true, valeur: { ...lieuACale, label: 'Y' } });
  });

  it('la route offre chaque champ de son schéma hors de son identifiant, de ses extrémités et de son sens, sa région parmi celles de la carte ; la carte, son libellé, ses réglages, son échelle, son lieu de départ et l’enceinte qu’on y bâtit', () => {
    expect(cles(formulaireDe('route', CARTE.routes[0], cadre))).toEqual(['km', 'etapes', 'modes', 'billets', 'speed', 'perilDie', 'rencontres', 'perils', 'ambush', 'inns', 'region', 'voie', 'navPenalty', 'seaHeading', 'detroit', 'courantDuDetroit', 'peage', 'ecluses', 'rencontresALEcluse', 'aval', 'courantNegligeable', 'sansCourant', 'horsPiste', 'riverPerils', 'when', 'refus', 'riverExposure', 'couvre', 'provenances']);
    expect(cles(formulaireDe('carte', CARTE, cadre))).toEqual(['label', 'params', 'echelle', 'depart', 'enceinteBatie']);

    const route = CARTE.routes[0];
    const region = ['region'];
    const reference = { id: 'reikland' };
    expect(choixDuChamp('route', route, region, cadre)?.map(({ valeur }) => valeur), 'les régions de la carte').toEqual([reference]);
    expect(avecLaValeurDuPorteur('route', route, region, reference, cadre))
      .toEqual({ ok: true, valeur: { ...route, region: reference } });
    expect(avecLaValeurDuPorteur('route', route, region, { id: 'hors-carte' }, cadre).ok).toBe(false);
  });

  it('le nombre d’Étapes d’une route se pose, se change et se retire, zéro compris ; un nombre négatif ou fractionnaire est refusé', () => {
    const route = CARTE.routes[0];
    const tracee = { ...route, provenances: { ...route.provenances, etapes: { maison: 'Étapes du banc d’édition.' } } };
    const etapes = ['etapes'];
    expect(avecLaValeurDuPorteur('route', tracee, etapes, 2, cadre)).toEqual({ ok: true, valeur: { ...tracee, etapes: 2 } });
    expect(avecLaValeurDuPorteur('route', { ...tracee, etapes: 2 }, etapes, 4, cadre)).toEqual({ ok: true, valeur: { ...tracee, etapes: 4 } });
    expect(avecLaValeurDuPorteur('route', { ...tracee, etapes: 4 }, etapes, undefined, cadre)).toEqual({ ok: true, valeur: tracee });
    expect([0, -1, 1.5].map((n) => avecLaValeurDuPorteur('route', tracee, etapes, n, cadre).ok)).toEqual([true, false, false]);
  });

  it('les choix d’un porteur restreignent ceux d’une référence locale : le départ d’un billet d’une route à sens unique, son seul lieu de départ, parmi les lieux de la carte', () => {
    const sensUnique = { ...CARTE.routes[0], from: { id: lieuDeTest('y') }, modes: ['pied', 'diligence'], billets: { diligence: { price: {}, depuis: { id: lieuDeTest('y') } } } };
    expect(choixDuChamp('route', sensUnique, ['billets', 'diligence', 'depuis'], cadre)?.map((c) => [c.valeur, c.libelle])).toEqual([[{ id: 'y' }, 'Y']]);
    const horsCarte = { ...sensUnique, from: { id: lieuDeTest('w') } };
    expect(choixDuChamp('route', horsCarte, ['billets', 'diligence', 'depuis'], cadre), 'un départ que la carte n’a pas ne s’offre pas').toEqual([]);
  });

  it('un avertissement de la carte désigne le lieu ou la route qui porte son élément ; sans élément, la carte ; un point d’intérêt, aucun porteur', () => {
    expect([porteurDeLaPortee('worldMap', 'x', projet, 'salle'), porteurDeLaPortee('worldMap', 'r', projet, 'salle'), porteurDeLaPortee('worldMap', undefined, projet, 'salle'), porteurDeLaPortee('worldMap', 'temple', projet, 'salle')])
      .toEqual([{ sorte: 'lieu', id: 'x' }, { sorte: 'route', id: 'r' }, { sorte: 'carte', id: 'carte' }, undefined]);
  });
});
