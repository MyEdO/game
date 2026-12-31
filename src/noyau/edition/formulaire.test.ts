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
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { cleDuChapitre, type SourceDeLEdition } from './adresseDeProse';
import { empreinteDe, parseChapitre, type DescRef, type Fragment } from '../../data/schemas/source/decoupe';
import type { PresetPnj } from '../../data/schemas/defs-scenes/narratif';
import { emptyNarratif } from '../monde/campaignNarratif';
import { objetDeCampagne } from '../../scenes/fixtures/objetDeCampagne.testkit';
import { emptyScene, type Dialogue, type EncounterDef, type Scene, type SceneEntity } from '../monde/scene';
import { addEffectZone } from '../sceneEdit/zonesDEffet';
import { addTrigger } from '../sceneEdit/entrees';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import {
  avecLaValeur,
  champsDuFormulaire,
  ecritureAuFormulaire,
  ecritureOfferte,
  monteeAuFormulaire,
  type FormeDuFormulaire,
  type Segment,
} from './formulaire';
import {
  choixDuChamp,
  formulaireDe,
  porteurDeLaPortee,
  porteurDeLaSel,
  porteurDuProjet,
  porteursDuProjet,
  projetAvecLePorteur,
  type AccesDuPorteur,
  type CadreDuPorteur,
  type DonneeDuPorteur,
  type ProjetDEdition,
  type Sel,
  type SorteDePorteur,
  formeDuPorteur,
} from '../sceneEditLecture';
import { emptyWorldMap, type MapPlace, type WorldMap } from '../worldMap';
import { NATURE_DES_MOTIFS, estDeNature, type IdDeMotif, type IdDeMotifDe } from '../../data/schemas/motifs';
import type { NatureDeMotif } from '../../data/schemas/motifs/types';
import { newEffect, newOp, valeurNeuveDe, variantesAChoisir } from '../valeursNeuves';
import { givePossessionSchema, playSfxSchema } from '../../data/schemas/defs-scenes/effets';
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
import { editer, ouvrirLEdition, refusDeLaValeur, sceneEditee, type GesteDEdition, type SessionDEdition } from './session';
import { conditionSchema } from '../../data/schemas/grammaire/mecanique/conditions';
import { flowTestSchema, menaceSchema, porteurDeTestFixe, testFixeSchema } from '../../data/schemas/grammaire/mecanique/tests';
import { OP_DEFS } from '../../data/schemas/grammaire/mecanique/opsRecursives';
import { OP_LABEL } from '../../data/schemas/grammaire/mecanique/libellesDesOps';
import { idDe, refOuSpec, specDe, TYPES, type TypeEntite } from '../../data/schemas/grammaire/ref';
import { idsDe, idsDeLaSousListe } from '../../data/schemas/catalogue/ids';
import { entreeOuverte } from '../../data/schemas/catalogue/marqueurs';
import { CIBLE_D_APPARTENANCE } from '../../data/schemas/grammaire/sousListes';
import { VOCABULAIRES } from '../../data/schemas/grammaire/vocabulaires';
import { CONDITION_TOUJOURS, recast } from '../../data/valeursNeuves';
import { statblockDeLaCreature } from '../monde/spawn';
import { DIFFICULTY_NAMES } from '../../engine/types';
import { rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { estNomDAlteration, estNomDAttaquesSubies, estNomDOpACrochet, estNomDOpDuMonde, estNomDOpDuNavire, estNomDeMeteo } from '../../engine/famillesDOps';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { choixDeLaSpec, choixDeLaFeuilleDId, creatureSemee, findCreatureById, seaPerils } from '../../data';
import { especeDApparenceSchema, tenueFermeeSchema } from '../../data/schemas/grammaire/valeurs/objets';
import { optionalEntrySchema } from '../../data/schemas/defs/creatures/creatures';
import { trappingRefSchema } from '../../data/schemas/grammaire/reference';
import { ajoutDEmpriseSchema } from '../../data/schemas/grammaire/bati';
import { dialogueNodeSchema, dialogueSchema, encounterDefSchema, victoryConditionSchema } from '../../data/schemas/defs-scenes/scene';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { nommerChamps, nommerNoeud } from '../../data/schemas/grammaire/meta';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { sourceDeLaGraine } from '../rollSeam';

/** Le catalogue sous lequel le formulaire juge chaque parse. */
const CAT = catalogueDuProcessus();

/** Un narratif vide : aucun preset de PNJ, aucune entrée à référencer. */
const NARRATIF_VIDE = emptyNarratif();

/** Aucun `Source/` servi : aucun chapitre. */
const SANS_SOURCE: SourceDeLEdition = { manifeste: null, chapitres: {} };

/** Le cadre d'un porteur d'une scène vide, au narratif vide. */
const CADRE_VIDE: CadreDuPorteur = { scene: emptyScene('s', 4, 4), projet: { scenes: [], narratif: NARRATIF_VIDE }, source: SANS_SOURCE, catalogue: catalogueDuProcessus() };

type Zone = NonNullable<Scene['effectZones']>[number];
type Declencheur = Scene['triggers'][number];
type Condition = NonNullable<Declencheur['when']>;

/** Une zone d'effet neuve, ses champs `champs` posés. */
const zone = (champs: Partial<Zone> = {}): Zone => ({ ...addEffectZone(emptyScene('s', 4, 4), { x: 0, y: 0, w: 2, h: 2 }).scene.effectZones![0], ...champs });

/** Un déclencheur neuf, sa condition d'entrée `when` posée. */
const declencheur = (when?: Condition): Declencheur => ({ ...addTrigger(emptyScene('s', 4, 4), { x: 0, y: 0, w: 1, h: 1 }).scene.triggers[0], ...(when ? { when } : {}) });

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

/** Le champ au chemin `[cle, ...reste]` de la donnée `donnee`, décrit comme l'hôte le descend : l'élément d'une liste à
 *  son rang (`champDeLElement`), les champs d'un objet ou de la variante courante d'une union (`formeAuPoint`,
 *  `champsOfferts`). */
function champ(champs: readonly FieldDesc[], donnee: unknown, cle: Segment, ...reste: Segment[]): FieldDesc {
  const trouve = champs.find((c) => c.key === String(cle));
  if (!trouve) throw new Error(`aucun champ ${cle}`);
  if (!reste.length) return trouve;
  const sous = (donnee as Record<Segment, unknown>)[cle];
  const [suivant] = reste;
  if (typeof suivant === 'number') return champ([champDeLElement(trouve, suivant)], sous, String(suivant), ...reste.slice(1));
  const forme = formeAuPoint(trouve.noeud, sous)!;
  return champ(champsOfferts(forme.noeud, sous as Record<string, unknown>, forme.tenus), sous, ...(reste as [Segment, ...Segment[]]));
}

describe('la description du formulaire d’une zone d’effet', () => {
  it('offre son Test de traversée, ses effets à la traversée et à chaque Round, chacun une liste d’ops, et son rendu ; absent, le Test s’ajoute vide', () => {
    const champs = formulaireDe('zone', zone(), CADRE_VIDE);
    expect(champs.map((c) => [c.key, c.label, c.nullable])).toEqual([['crossTest', 'Test de traversée', true], ['onCross', 'à la traversée', true], ['perRound', 'par Round', true], ['rendu', 'rendu', true], ['who', 'ne concerne que', true]]);
    expect(valeurNeuveDe(champs[0].noeud)).toEqual({});
    for (const liste of champs.slice(1, 3)) expect(unionDuNoeud(elementDuNoeud(liste.noeud))?.discriminant, liste.key).toBe('op');
  });

  it('barrée, elle offre aussi de retenir qui veut sortir', () => {
    const z = zone({ barriere: {} });
    const champs = formulaireDe('zone', z, CADRE_VIDE);
    expect(champs.map((c) => c.key)).toEqual(['crossTest', 'onCross', 'perRound', 'rendu', 'who', 'barriere']);
    expect(champ(champs, z, 'barriere', 'deuxSens').nullable).toBe(true);
  });

  it('décrit le Test présent : la référence de Compétence au catalogue, la caractéristique et la difficulté au choix, les nombres bornés, sa garde en Condition, ses listes, son enjeu authoré (#4056)', () => {
    const z = zone({ crossTest: { skill: { id: 'athletisme' as never }, characteristic: 'force', drRequis: 2 } });
    const champs = formulaireDe('zone', z, CADRE_VIDE);
    const competence = champ(champs, z, 'crossTest', 'skill', 'id');
    expect(competence).toMatchObject({ nullable: false });
    expect(choixDuNoeud(competence.noeud)).toEqual(choixDeLaFeuilleDId({ type: 'skill' }).map((e) => ({ valeur: e.id, libelle: e.label })));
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
    const choix = (type: TypeEntite, id: string) => choixDeLaSpec({ type, id }).map((e) => ({ valeur: e.id, libelle: e.label }));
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
    expect(variantes.map((v) => v.cle).sort(), 'une zone ne joue ni op du monde, ni op de navire, ni attaques subies, ni météo, ni op à crochet, ni altération d’un objet visé').toEqual(Object.keys(OP_DEFS).filter((o) => !estNomDOpDuMonde(o) && !estNomDeMeteo(o) && !estNomDOpDuNavire(o) && !estNomDAttaquesSubies(o) && !estNomDOpACrochet(o) && !estNomDAlteration(o)).sort());
    expect(unionDuNoeud(op.noeud)?.variantes.every((v) => v.noeud !== undefined)).toBe(true);
    for (const v of variantes) expect(v.libelle, v.cle).toBe(OP_LABEL[v.cle as GameOp['op']]);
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
    expect(variantes.find((v) => v.cle === 'not')!.valeur, 'NON enveloppe la courante (`recast`)').toEqual({ kind: 'not', of: when });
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
    expect(valeurNeuveDe(refOuSpec('skill'))).toEqual({ id: choixDeLaFeuilleDId({ type: 'skill' })[0].id });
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
    const [premiere, seconde] = choixDeLaFeuilleDId({ type: 'skill' });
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
    const pose = surDeclencheur(depart, ['when'], recast(CONDITION_TOUJOURS, 'flag'));
    const ecrite = surDeclencheur(pose, ['when', 'expr'], 'porte');
    expect(leWhen(ecrite)).toEqual(flag);
    const tous = surDeclencheur(ecrite, ['when'], recast(flag, 'all'));
    expect(leWhen(tous)).toEqual({ kind: 'all', of: [flag] });
    const avecNon = surDeclencheur(surDeclencheur(tous, ['when', 'of'], [flag, CONDITION_TOUJOURS]), ['when', 'of', 1], recast(CONDITION_TOUJOURS, 'not'));
    expect(leWhen(avecNon)).toEqual({ kind: 'all', of: [flag, { kind: 'not', of: CONDITION_TOUJOURS }] });
    const possede = surDeclencheur(avecNon, ['when', 'of', 1, 'of'], recast(CONDITION_TOUJOURS, 'has'));
    const has = recast(CONDITION_TOUJOURS, 'has');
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
    const maladie = choixDeLaFeuilleDId({ type: 'maladie' })[0];
    const zoneMaladie = laZone(avecMaladie);
    const champId = champ(formulaireDe('zone', zoneMaladie, CADRE_VIDE), zoneMaladie, 'onCross', 0, 'disease', 'id');
    expect(choixDuNoeud(champId.noeud)).toContainEqual({ valeur: maladie.id, libelle: maladie.label });
    expect(laZone(jouer(avecMaladie, ['onCross', 0, 'disease', 'id'], maladie.id)).onCross).toEqual([
      { op: 'contractDisease', disease: { id: maladie.id } },
    ]);

    const avecHas = surDeclencheur(depart, ['when'], recast(CONDITION_TOUJOURS, 'has'));
    expect(refusDeLaValeur(avecHas, geste(surTrig, ['when', 'what'], ['trait'])), 'un discriminant se change par le choix de la variante').toBe('nonOffert');
    for (const chemin of [['once'], ['rect', 'z']] as Segment[][]) {
      expect(refusDeLaValeur(avecHas, geste(surTrig, chemin, [1])), `${chemin.join('/')} : un champ qu’un geste dédié écrit, hors du formulaire`).toBe('nonOffert');
    }
    expect(refusDeLaValeur(avecHas, geste(surTrig, ['when', 'who'], ['caster']))).toBeNull();
  });
});

describe('les choix d’une union réunissent ses références, ses énumérations et ses littéraux (#3606 M1a)', () => {
  const ids = (type: 'species' | 'planDeBestiaire' | 'career' | 'trait') => choixDeLaFeuilleDId({ type }).map((e) => e.id);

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
    expect(choixDuNoeud(trait)).toEqual(choixDeLaFeuilleDId({ type: 'trait' }).map((e) => ({ valeur: e.id, libelle: e.label })));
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
    expect(variantes.find((v) => v.cle === '')?.valeur).toEqual({ id: choixDeLaFeuilleDId({ type: 'trait' })[0].id });
    expect(variantes.find((v) => v.cle === 'swap')).toMatchObject({ courante: true, valeur: note });
  });
});

describe('une union sans discriminant se lit à la forme de ses branches : la référence d’une possession (#3606 M2e2)', () => {
  it('la référence d’une possession offre « Créature ou véhicule », elle-même union discriminée, et « profil personnalisé » ; la courante est celle dont la valeur a la forme', () => {
    const effet = newEffect('givePossession') as Extract<ReturnType<typeof newEffect>, { type: 'givePossession' }>;
    const statbloc = { custom: statblockDeLaCreature(findCreatureById(creatureSemee())!, 'possession', sourceDeLaGraine) };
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
      if (!ecrite.ok) throw new Error(`${vers} : ${ecrite.refus}`);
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

/** Un dialogue à deux nœuds : le départ `a` porte une réponse gardée, payante, à effet, qui mène à `b`. */
const DIALOGUE: Dialogue = {
  id: 'd',
  start: { id: 'a' },
  nodes: [
    { id: 'a', choix: [{ id: 'suivre', label: 'Suivre', when: { kind: 'flag', expr: 'x' }, price: { montant: { brass: 240 }, payeur: 'groupe' }, flow: { kind: 'effet', effet: { type: 'fall', target: 'groupe', metres: 4 } }, next: { id: 'b' } }] },
    { id: 'b', choix: [] },
  ],
};

/** Une scène qui déclare `DIALOGUE`, un personnage `pnj` et un décor `table`. */
const SCENE_DU_DIALOGUE: Scene = {
  ...emptyScene('s', 4, 4),
  dialogues: [DIALOGUE],
  entities: [{ kind: 'personnage', id: 'pnj', pos: { x: 0, y: 0 }, creature: { id: 'humain' } }, { kind: 'prop', id: 'table', ref: 'x', pos: { x: 1, y: 1 } }] as Scene['entities'],
};

/** Le cadre de `DIALOGUE`, dans sa scène. */
const CADRE_DU_DIALOGUE: CadreDuPorteur = { ...CADRE_VIDE, scene: SCENE_DU_DIALOGUE };

describe('le formulaire d’un dialogue (#3606 M3b1a)', () => {
  it('offre son nœud de départ, ses reprises, ses nœuds et les entrées qu’il couvre', () => {
    expect(formulaireDe('dialogue', DIALOGUE, CADRE_DU_DIALOGUE).map((c) => c.key)).toEqual(['start', 'reprises', 'nodes', 'couvre']);
  });

  it('le nœud de départ et le nœud suivant d’une réponse se choisissent parmi ses nœuds, posés `{ id }` ; le locuteur parmi les personnages de la scène (#3606)', () => {
    const noeuds = [{ valeur: { id: 'a' }, libelle: 'a', refus: null }, { valeur: { id: 'b' }, libelle: 'b', refus: null }];
    expect(choixDuChamp('dialogue', DIALOGUE, ['start'], CADRE_DU_DIALOGUE)).toEqual(noeuds);
    expect(choixDuChamp('dialogue', DIALOGUE, ['nodes', 0, 'choix', 0, 'next'], CADRE_DU_DIALOGUE)).toEqual(noeuds);
    expect(choixDuChamp('dialogue', DIALOGUE, ['nodes', 1, 'speakerId'], CADRE_DU_DIALOGUE)?.map((c) => c.valeur)).toEqual([{ id: 'pnj' }]);
  });

  it('au rang qui suit le dernier, le nœud neuf et le choix neuf ont un id frais, posés par leur id ; ailleurs, aucun (#3606)', () => {
    const pris = { ...DIALOGUE, nodes: [...DIALOGUE.nodes, { id: 'n3', choix: [] }] };
    expect(choixDuChamp('dialogue', pris, ['nodes', 3], CADRE_DU_DIALOGUE)).toEqual([{ valeur: { id: 'n4', choix: [] }, libelle: 'n4', refus: null }]);
    expect(choixDuChamp('dialogue', DIALOGUE, ['nodes', 0, 'choix', 1], CADRE_DU_DIALOGUE)).toEqual([{ valeur: { id: 'choix-0', label: '' }, libelle: 'choix-0', refus: null }]);
    expect(choixDuChamp('dialogue', DIALOGUE, ['nodes', 1, 'choix', 0], CADRE_DU_DIALOGUE)?.[0].valeur).toEqual({ id: 'choix-0', label: '' });
    for (const chemin of [['nodes', 1], ['nodes', 0, 'choix', 0], ['nodes', 5, 'choix', 0]] as Segment[][]) expect(choixDuChamp('dialogue', DIALOGUE, chemin, CADRE_DU_DIALOGUE), chemin.join('/')).toBeUndefined();
  });

  it('la sélection d’un dialogue désigne son porteur, comme celle d’un déclencheur, d’une zone, d’une entité ; une entrée, aucun ; aucune sélection, la scène ouverte', () => {
    expect(([{ type: 'dialogue', id: 'd' }, { type: 'trigger', id: 't' }, { type: 'effectZone', id: 'z' }, { type: 'entity', id: 'e' }, { type: 'entry', id: 'p' }, null] as Sel[]).map((sel) => porteurDeLaSel(sel, 'scene', 'salle'))).toEqual([
      { sorte: 'dialogue', id: 'd' }, { sorte: 'declencheur', id: 't' }, { sorte: 'zone', id: 'z' }, { sorte: 'entite', id: 'e' }, undefined, { sorte: 'scene', id: 'salle' },
    ]);
  });

  describe('le geste `valeur` sur un dialogue', () => {
    const depart = ouvrirLEdition({ scenes: [SCENE_DU_DIALOGUE], narratif: NARRATIF_VIDE } as ProjetDEdition, { duDepot: false });
    const jouer = (s: SessionDEdition, chemin: Segment[], ...valeur: unknown[]): SessionDEdition =>
      editer(s, { geste: 'valeur', porteur: { sorte: 'dialogue', id: 'd' }, chemin, ...(valeur.length ? { valeur: valeur[0] } : {}) });
    const leDialogue = (s: SessionDEdition) => sceneEditee(s).dialogues[0];
    const laReponse = (s: SessionDEdition) => leDialogue(s).nodes[0].choix[0];

    it('écrit le départ, ajoute un nœud et une réponse, écrit son libellé, son suivant, le locuteur, le prix et la condition d’une réponse, les entrées couvertes', () => {
      const [neuf] = choixDuChamp('dialogue', DIALOGUE, ['nodes', 2], CADRE_DU_DIALOGUE)!;
      const ajoute = jouer(depart, ['nodes', 2], neuf.valeur);
      const [reponse] = choixDuChamp('dialogue', leDialogue(ajoute), ['nodes', 2, 'choix', 0], CADRE_DU_DIALOGUE)!;
      const ecrit = ([
        [['start'], { id: 'n3' }],
        [['nodes', 2, 'choix', 0], reponse.valeur],
        [['nodes', 2, 'choix', 0, 'label'], 'Partir'],
        [['nodes', 2, 'choix', 0, 'next'], { id: 'a' }],
        [['nodes', 2, 'speakerId'], { id: 'pnj' }],
        [['nodes', 0, 'choix', 0, 'price', 'montant', 'brass'], 36],
        [['nodes', 0, 'choix', 0, 'when', 'expr'], 'y'],
        [['couvre'], ['EDO-01#beat1']],
      ] as [Segment[], unknown][]).reduce((s, [chemin, valeur]) => jouer(s, chemin, valeur), ajoute);
      expect(leDialogue(ecrit)).toEqual({
        ...DIALOGUE,
        start: { id: 'n3' },
        couvre: ['EDO-01#beat1'],
        nodes: [
          { id: 'a', choix: [{ ...DIALOGUE.nodes[0].choix[0], when: { kind: 'flag', expr: 'y' }, price: { montant: { brass: 36 }, payeur: 'groupe' } }] },
          DIALOGUE.nodes[1],
          { id: 'n3', speakerId: { id: 'pnj' }, choix: [{ id: 'choix-0', label: 'Partir', next: { id: 'a' } }] },
        ],
      });
    });

    it('un prix retiré et un enchaînement retiré quittent la réponse', () => {
      const sansCout = jouer(jouer(depart, ['nodes', 0, 'choix', 0, 'price']), ['nodes', 0, 'choix', 0, 'flow']);
      expect(Object.keys(laReponse(sansCout))).toEqual(['id', 'label', 'when', 'next']);
    });
  });
});

/** La rencontre `enc` : `cavalier` y chevauche la monture `cheval`, `archer` va à pied ; sa victoire, au seuil de 50 %. */
const RENCONTRE: EncounterDef = {
  id: 'enc',
  members: [{ entityId: { id: 'cavalier' }, ridesEntityId: { id: 'cheval' } }, { entityId: { id: 'cheval' }, mount: true }, { entityId: { id: 'archer' } }],
  victoryCondition: { type: 'woundsThreshold', atOrBelowPercent: 50 },
};

/** Le cadre de `RENCONTRE`, dans une scène où `badaud` est un personnage hors de la rencontre. */
const CADRE_DE_LA_RENCONTRE: CadreDuPorteur = {
  ...CADRE_VIDE,
  scene: {
    ...emptyScene('s', 4, 4),
    encounters: [RENCONTRE],
    entities: ['cavalier', 'cheval', 'archer', 'badaud'].map((id) => ({ kind: 'personnage', id, pos: { x: 0, y: 0 }, creature: { id: 'humain' } })) as Scene['entities'],
  },
};

describe('le formulaire d’une rencontre (#3606 M4b)', () => {
  it('offre ses circonstances, sa fin, les entrées qu’elle couvre, et de chaque membre seulement sa monture et ce qu’il subit à l’ouverture (#3606)', () => {
    const champs = formulaireDe('rencontre', RENCONTRE, CADRE_DE_LA_RENCONTRE);
    expect(champs.map((c) => c.key)).toEqual(['victoryCondition', 'onVictory', 'auRound', 'camps', 'surprise', 'embuscade', 'maneuverability', 'threat', 'terrain', 'banRanged', 'siege', 'dangereuse', 'butinDesVaincus', 'couvre', 'adversaire', 'depart', 'grappins', 'deroute', 'members']);
    const offert = champs.find((c) => c.key === 'members')!.contexte!.offert;
    const sousLeMembre = (rang: number) => ['entityId', 'camp', 'ai', 'mount', 'ridesEntityId', 'ops'].filter((cle) => offert(['members', rang, cle]));
    expect([sousLeMembre(0), sousLeMembre(2)]).toEqual([['mount', 'ridesEntityId', 'ops'], ['mount', 'ridesEntityId', 'ops']]);
  });

  it('ce qu’un membre subit à l’ouverture s’écrit et se retire (#8007)', () => {
    const forme = formeDuPorteur('rencontre', RENCONTRE, CADRE_DE_LA_RENCONTRE);
    const ecrire = (enc: EncounterDef, ops: unknown) => ecritureAuFormulaire(forme, enc, ['members', 2, 'ops'], ops, (chemin) => choixDuChamp('rencontre', enc, chemin, CADRE_DE_LA_RENCONTRE), CADRE_DE_LA_RENCONTRE.source, CADRE_DE_LA_RENCONTRE.catalogue);
    const blesse = ecrire(RENCONTRE, [{ op: 'wounds', amount: 3 }]);
    expect(blesse).toMatchObject({ ok: true, valeur: { members: [{}, {}, { ops: [{ op: 'wounds', amount: 3 }] }] } });
    expect(blesse.ok && ecrire(blesse.valeur, undefined)).toEqual({ ok: true, valeur: RENCONTRE });
  });

  it('la cible de la victoire se choisit parmi les membres, la monture chevauchée parmi les montures, posées `{ id }` ; le parse refuse les autres (#3606)', () => {
    const vise = (chemin: Segment[]) => choixDuChamp('rencontre', RENCONTRE, chemin, CADRE_DE_LA_RENCONTRE)?.map((c) => c.valeur);
    expect(vise(['victoryCondition', 'targetId'])).toEqual([{ id: 'cavalier' }, { id: 'cheval' }, { id: 'archer' }]);
    expect(vise(['members', 2, 'ridesEntityId'])).toEqual([{ id: 'cheval' }]);
    const fautes = (enc: EncounterDef) => encounterDefSchema.safeParse(enc).error?.issues.map((i) => i.message) ?? [];
    expect(fautes({ ...RENCONTRE, victoryCondition: { type: 'woundsThreshold', targetId: { id: 'badaud' }, atOrBelowPercent: 50 } }))
      .toEqual([expect.stringContaining('« badaud » est absent du catalogue des membres de la rencontre')]);
    expect(fautes({ ...RENCONTRE, members: [RENCONTRE.members![0], { entityId: { id: 'cheval' } }, RENCONTRE.members![2]] }))
      .toEqual([expect.stringContaining('« cheval » est absent du catalogue des montures de la rencontre')]);
    expect(fautes(RENCONTRE)).toEqual([]);
  });

  it('l’ancre de l’adversaire se choisit parmi les points d’entrée de la scène, posée `{ id }` (#5252)', () => {
    const cadre = { ...CADRE_DE_LA_RENCONTRE, scene: { ...CADRE_DE_LA_RENCONTRE.scene, entryPoints: { adverse: { x: 3, y: 0 }, porte: { x: 0, y: 3 } } } };
    expect(choixDuChamp('rencontre', RENCONTRE, ['adversaire'], cadre)?.map((c) => c.valeur)).toEqual([{ id: 'adverse' }, { id: 'porte' }]);
  });

  it('une écriture sur le chemin d’un champ offert descend une liste élément par élément : la liste des membres et un membre entiers ne sont pas offerts, sa monture l’est (#3606)', () => {
    const offerts = [['members', 0, 'mount'], ['members', 0, 'ridesEntityId'], ['members', 1, 'mount'], ['members', 1, 'ridesEntityId']] as const;
    const [cavalier, cheval] = RENCONTRE.members!;
    expect(ecritureOfferte(offerts, ['members'], [cavalier, cheval])).toBe(false);
    expect(ecritureOfferte(offerts, ['members', 1], cheval)).toBe(false);
    expect(ecritureOfferte(offerts, ['members', 1, 'mount'], true)).toBe(true);
    expect(ecritureOfferte([['usable', 'actions']], ['usable'], { actions: [{ id: 'a' }] }), 'une liste sous un champ offert s’écrit entière').toBe(true);
  });

  it('chaque objectif de victoire se choisit par variante nommée ; la valeur neuve de chacune passe le parse de la rencontre (décision 3)', () => {
    const variantes = variantesAChoisir(victoryConditionSchema, undefined)!;
    expect(variantes.map((v) => [v.cle, v.libelle, v.valeur])).toEqual([
      ['allEnemiesDead', 'Tous les ennemis hors d’action', { type: 'allEnemiesDead' }],
      ['destroyStructure', 'Détruire une structure', { type: 'destroyStructure', edge: { x: 0, y: 0, side: 'N' } }],
      ['surviveRounds', 'Survivre N Rounds', { type: 'surviveRounds', rounds: 1 }],
      ['reachZone', 'Atteindre une zone', { type: 'reachZone', arrivees: [] }],
      ['tenirLesZones', 'Tenir des zones', { type: 'tenirLesZones', zones: [], auRound: 1, egalite: 'groupe' }],
      ['woundsThreshold', 'Sortie à seuil de dommage', { type: 'woundsThreshold', atOrBelowPercent: 0 }],
      ['firstBlood', 'Duel judiciaire — premier sang', { type: 'firstBlood' }],
    ]);
    for (const v of variantes) expect(encounterDefSchema.safeParse({ ...RENCONTRE, victoryCondition: v.valeur }).success, v.cle).toBe(true);
  });

  it.each([
    { type: 'surviveRounds', rounds: 1 },
    { type: 'woundsThreshold', atOrBelowPercent: 0 },
    { type: 'woundsThreshold', atOrBelowPercent: 50.5 },
    { type: 'woundsThreshold', atOrBelowPercent: 100 },
    { type: 'firstBlood' },
    { type: 'firstBlood', seuil: 0 },
    { type: 'firstBlood', seuil: 5 },
  ] as const)('conserve l’objectif valide %j après le parse', (victoryCondition) => {
    expect(encounterDefSchema.parse({ ...RENCONTRE, victoryCondition }).victoryCondition).toEqual(victoryCondition);
  });

  it.each([
    [{ type: 'surviveRounds', rounds: 0 }, 'rounds'],
    [{ type: 'surviveRounds', rounds: 0.01 }, 'rounds'],
    [{ type: 'woundsThreshold', atOrBelowPercent: -0.01 }, 'atOrBelowPercent'],
    [{ type: 'woundsThreshold', atOrBelowPercent: 100.01 }, 'atOrBelowPercent'],
    [{ type: 'firstBlood', seuil: -1 }, 'seuil'],
    [{ type: 'firstBlood', seuil: 0.01 }, 'seuil'],
  ] as const)('refuse la valeur de l’objectif %j au champ %s', (victoryCondition, champ) => {
    const resultat = encounterDefSchema.safeParse({ ...RENCONTRE, victoryCondition });
    expect(resultat.error?.issues.map((i) => i.path)).toEqual([['victoryCondition', champ]]);
  });

  it('la sélection d’une rencontre désigne son porteur', () => {
    expect(porteurDeLaSel({ type: 'encounter', id: 'enc' }, 'scene', 'salle')).toEqual({ sorte: 'rencontre', id: 'enc' });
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
  projet: [{ id: 'projet' }],
  affaires: [{ id: 'aff', titre: 'La route' }],
  indices: [{ id: 'ind', affaireId: 'aff', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lue', prose: 'a' }] }],
  presetsPnj: [{ id: 'pnj-1', base: { id: creatureSemee() } }],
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
      'presetsPnj/profil/skills/0/choix': 'variantes',
      'presetsPnj/profil/skills/0/choix<forme=1>': 'ajouter',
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
    expect(saisies.get(`${rencontres}/${choixDeLaFeuilleDId({ type: 'sceneDeBataille' })[0].id}/id`)).toBe(saisies.get('declencheur/flow<kind=effet>/effet<type=startCombat>/encounter/id'));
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
    expect(champsDeBase).toEqual(['label', 'scene', 'entry', 'assaut', 'motif', 'embleme', 'taille', 'richesse', 'habitants', 'port', 'amarrage', 'market', 'backdrop', 'when', 'couvre', 'tenant', 'octroi', 'presences', 'heberge', 'compagnies', 'effectif', 'chefs', 'gouvernement', 'region', 'croissance', 'site', 'presenceDuGuet', 'guet', 'controle', 'rapporte', 'prose', 'source', 'adapteDe', 'poi']);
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
  const preset = { id: 'pnj-1', base: { id: creatureSemee() } };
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
