/**
 * Registre `narratif.documents` et références narratives au parse (#679).
 *
 * Contrats : chaque registre de `REGISTRES_NARRATIFS` participe à l'unicité inter-registres (un id de
 * document pris par N'IMPORTE QUEL autre registre est refusé, nommé) et à l'anti-collision globale ; un
 * document a titre et prose non vides ; un stade d'indice porte sa prose, son document, ou les deux, et
 * son `documentId` résout ; au parse du projet, `document.documentId`, `revealClue.indiceId`/`stade` et
 * `discreditClue.indiceId` résolvent au narratif du document, jusque dans un Flow PORTÉ et dans la carte
 * du monde — la faute NOMME son chemin.
 */
import { describe, it, expect } from 'vitest';
import { projetSchema } from './projet';
import { narratifSchema } from './narratif';
import { REGISTRES_NARRATIFS, type CleDeRegistreNarratif } from './registres-narratifs';
import { cheminLisible, validateDocument } from '../validate';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { objetDeCampagne } from '../../../scenes/fixtures/objetDeCampagne.testkit';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { catalogueDuBanc } from '../../../noyau/banc.testkit';

const CAT = catalogueDuBanc();

type Jouet = Record<string, unknown>;

const fautes = (valeur: unknown, schema: typeof projetSchema | typeof narratifSchema = projetSchema): string[] =>
  (validateDocument(schema, valeur, catalogueDuProcessus()) ?? []).map((f) => `${cheminLisible(f.lieu)} :: ${f.message}`);

/** Une entrée VALIDE de chaque registre, à l'id donné — son type exige une ligne par registre. */
const ENTREE_DE: { readonly [K in CleDeRegistreNarratif]: (id: string) => Jouet } = {
  affaires: (id) => ({ id, titre: 'Une affaire' }),
  indices: (id) => ({ id, affaireId: 'aff-socle', kind: 'indice', titre: 'Un indice', stades: [{ id: 's1', prose: 'Un indice.' }] }),
  presetsPnj: (id) => ({ id, base: { id: 'gobelin' } }),
  objets: (id) => objetDeCampagne({ id }, CAT),
  documents: (id) => ({ id, titre: 'Un document', prose: 'Un texte.' }),
  etats: (id) => ({ id, label: 'Un état', source: { book: 'ennemi-dans-l-ombre', page: 26, note: 'EDO 16 l.17' }, forme: { kind: 'membre' } }),
  ambitions: (id) => ({ id, titre: 'Une Ambition', desc: 'Une Ambition.', sorte: { id: 'ambition-longue' }, etapes: [{ id: `${id}-etape`, desc: 'Une étape.', when: { kind: 'flag', expr: 'fait' } }] }),
  origines: (id) => ({ id, titre: 'Une origine', desc: 'Une origine.' }),
  clotures: (id) => ({ id, titre: 'Une fin', when: { kind: 'flag', expr: 'fait' } }),
};

/** Narratif portant l'affaire socle (à laquelle un indice se rattache) et `over`. */
const narratif = (over: Jouet = {}): Jouet => ({ ...emptyNarratif(), affaires: [ENTREE_DE.affaires('aff-socle')], ...over });

const LETTRE = { id: 'doc-lettre', titre: 'Lettre', prose: '« Au moulin. »' };
const INDICE = { id: 'ind-moulin', affaireId: 'aff-socle', kind: 'indice', titre: 'Le moulin', stades: [{ id: 's1', prose: 'Un moulin.' }, { id: 's2', documentId: 'doc-lettre' }] };

const scene = (over: Jouet = {}): Jouet => ({
  type: 'scene',
  id: 'scene-1',
  label: 'Une salle',
  desc: 'Scène minimale de fixture.',
  dimensions: { w: 4, h: 4 },
  reliefDefaults: { cliff: { id: 'terre' }, ramp: { id: 'terre' }, deck: { id: 'pierre' }, pilier: { id: 'pilier' } },
  roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: 45, riseMaxStoreys: 1 },
  ...over,
});

const projet = (over: Jouet = {}): Jouet => ({
  type: 'projet',
  id: 'projet-jouet',
  label: 'Projet jouet',
  versionContenu: 1,
  maison: 'fixture de test — aucun livre ne publie ce projet-jouet',
  narratif: narratif({ documents: [LETTRE], indices: [INDICE] }),
  scenes: [scene()],
  ...over,
});

/** Un déclencheur dont le Flow porte `effet` sous un `delayedEffect` (Flow PORTÉ). */
const declencheurPortant = (effet: Jouet): Jouet => ({
  id: 'courrier',
  rect: { x: 0, y: 0, w: 1, h: 1 },
  flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: 5, flow: { kind: 'effet', effet: effet } } }] },
});

describe('registre `documents` — un registre narratif comme les autres (table unique)', () => {
  it.each(REGISTRES_NARRATIFS.filter((r) => r.cle !== 'documents').map((r) => [r.cle, r.de] as const))(
    'un id de document déjà pris au registre `%s` est refusé, nommé',
    (cle, de) => {
      const doc = narratif({ [cle]: [...((narratif()[cle] as unknown[]) ?? []), ENTREE_DE[cle]('commun')], documents: [ENTREE_DE.documents('commun')] });
      expect(fautes(doc, narratifSchema)).toContain(`document « commun » › identifiant :: l'id de document « commun » collisionne avec un id ${de}.`);
    },
  );

  it('un id de document qui résout dans la règle globale est refusé, nommé', () => {
    expect(fautes(narratif({ documents: [ENTREE_DE.documents('gobelin')] }), narratifSchema)).toEqual([
      'document « gobelin » › identifiant :: l\'id de document « gobelin » collisionne avec un id de la règle globale (créature, possession, véhicule ou structure).',
    ]);
  });

  it('titre et prose VIDES sont refusés, nommés', () => {
    expect(fautes(narratif({ documents: [{ id: 'd', titre: '', prose: '' }] }), narratifSchema)).toEqual([
      'document « d » › titre :: titre vide.',
      'document « d » › texte :: prose vide.',
    ]);
  });

  it('un narratif valide porteur d’un document et d’un stade qui le croise passe', () => {
    expect(fautes(projet())).toEqual([]);
  });
});

describe('stade d’indice — prose, document, ou les deux', () => {
  it('un stade sans prose ni document est refusé, nommé', () => {
    const doc = narratif({ indices: [{ ...INDICE, stades: [{ id: 's1' }] }], documents: [LETTRE] });
    expect(fautes(doc, narratifSchema)).toEqual(['indice « ind-moulin » › stade « s1 » :: ni prose ni document : un stade en porte au moins un.']);
  });

  it('un `documentId` de stade qui ne résout pas est refusé, nommé', () => {
    const doc = narratif({ indices: [{ ...INDICE, stades: [{ id: 's1', documentId: 'doc-fantome' }] }], documents: [LETTRE] });
    expect(fautes(doc, narratifSchema)).toEqual(['indice « ind-moulin » › stade « s1 » › document :: document inconnu « doc-fantome » (narratif.documents).']);
  });
});

describe('références narratives des Effects — résolues au parse du projet', () => {
  it('`document.documentId` inconnu, dans un Flow PORTÉ : refusé à son chemin complet', () => {
    const f = fautes(projet({ scenes: [scene({ triggers: [declencheurPortant({ type: 'document', documentId: 'doc-fantome' })] })] }));
    expect(f).toHaveLength(1);
    expect(f[0]).toBe('scène « scene-1 » › déclencheur « courrier » › étape 1 › effet Effet différé › effet Document › document :: document inconnu « doc-fantome » (narratif.documents).');
  });

  it('`revealClue.indiceId` inconnu et `stade` inconnu : refusés, nommés', () => {
    const choix = (id: string, effect: Jouet) => ({ id, label: 'Lire', flow: { kind: 'si', condition: { kind: 'flag', expr: 'x' }, alors: { kind: 'effet', effet: effect } } });
    const dialogue = { id: 'dlg', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Un meunier.', choix: [
      choix('lire-fantome', { type: 'revealClue', indiceId: 'ind-fantome' }),
      choix('lire-moulin', { type: 'revealClue', indiceId: 'ind-moulin', stade: 's9' }),
      choix('lire-perdu', { type: 'discreditClue', indiceId: 'ind-perdu' }),
    ] }] };
    const f = fautes(projet({ scenes: [scene({ dialogues: [dialogue] })] }));
    expect(f).toHaveLength(3);
    expect(f[0]).toBe('scène « scene-1 » › dialogue « dlg » › nœud « n1 » › réponse « lire-fantome » › alors › effet Révéler un indice › indice :: indice inconnu « ind-fantome » (narratif.indices).');
    expect(f[1]).toBe("scène « scene-1 » › dialogue « dlg » › nœud « n1 » › réponse « lire-moulin » › alors › effet Révéler un indice › stade :: stade inconnu « s9 » de l'indice « ind-moulin ».");
    expect(f[2]).toBe('scène « scene-1 » › dialogue « dlg » › nœud « n1 » › réponse « lire-perdu » › alors › effet Écarter un indice › indice :: indice inconnu « ind-perdu » (narratif.indices).');
  });

  it('dans la carte du monde (péril de route) : refusé, nommé', () => {
    const worldMap = {
      id: 'carte', label: 'Carte',
      places: [{ id: 'a', label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'scene-1' } }, { id: 'b', label: 'B', pos: { x: 1, y: 0 }, scene: { id: 'scene-1' } }],
      routes: [{ id: 'r', a: { id: 'a' }, b: { id: 'b' }, km: 1, modes: ['pied'], perils: [{ label: 'Crieur', chance: 5, effects: [{ type: 'document', documentId: 'doc-fantome' }] }] }],
    };
    const f = fautes(projet({ worldMap }));
    expect(f).toHaveLength(1);
    expect(f[0]).toBe('Carte du monde › routes « r » › périls 1 › effets 1 › document :: document inconnu « doc-fantome » (narratif.documents).');
  });

  it('`documentId` pendant sous une ACTION d’entité (`usable.actions[].flow`) : refusé à son chemin complet', () => {
    const coffre = { id: 'coffre', kind: 'prop', pos: { x: 1, y: 1 }, decor: { id: 'coffre' }, usable: { actions: [
      { id: 'fouiller', flow: { kind: 'effet', effet: { type: 'document', documentId: 'doc-fantome' } } },
    ] } };
    expect(fautes(projet({ scenes: [scene({ entities: [coffre] })] }))).toEqual([
      'scène « scene-1 » › entité « coffre » › utilisable › actions « fouiller » › effet Document › document :: document inconnu « doc-fantome » (narratif.documents).',
    ]);
  });

  it('`mene` d’un indice : un lieu de la carte du projet, ou refusé, nommé (#4277)', () => {
    const vers = (id: string) => projet({
      narratif: narratif({ documents: [LETTRE], indices: [{ ...INDICE, mene: { id } }] }),
      worldMap: { id: 'carte', label: 'Carte', places: [{ id: 'moulin', label: 'Le moulin', pos: { x: 0, y: 0 }, scene: { id: 'scene-1' } }], routes: [] },
    });
    expect(fautes(vers('moulin'))).toEqual([]);
    expect(fautes(vers('lieu-fantome'))).toEqual([expect.stringContaining('mène à')]);
  });

  it('`indiceId` pendant sous l’`onVictory` d’une RENCONTRE : refusé à son chemin complet', () => {
    const embuscade = { id: 'embuscade', onVictory: { kind: 'effet', effet: { type: 'revealClue', indiceId: 'ind-fantome' } } };
    expect(fautes(projet({ scenes: [scene({ encounters: [embuscade] })] }))).toEqual([
      'scène « scene-1 » › rencontres « embuscade » › à la victoire › effet Révéler un indice › indice :: indice inconnu « ind-fantome » (narratif.indices).',
    ]);
  });

  it('les mêmes Effects, résolus, passent', () => {
    const f = fautes(projet({ scenes: [scene({ triggers: [
      declencheurPortant({ type: 'document', documentId: 'doc-lettre' }),
    ] })] }));
    expect(f).toEqual([]);
  });
});

// EDO 16 l.17 (référence à un héros) ; EDO 09 l.163 (issue énumérée).
describe('états de campagne (#2539) — lus et posés résolus au parse du projet', () => {
  const SOSIE = { id: 'sosie', label: 'Le sosie', source: { book: 'ennemi-dans-l-ombre', page: 26, note: 'EDO 16 l.17' }, forme: { kind: 'membre' } };
  const ISSUE = { id: 'issue', label: 'Issue', source: { book: 'ennemi-dans-l-ombre', page: 17, note: 'EDO 09 l.163' }, forme: { kind: 'enum', valeurs: [{ id: 'relache', label: 'Relâché' }, { id: 'condamne', label: 'Condamné' }] } };
  const avecEtats = (scenes: Jouet[]): Jouet =>
    projet({ narratif: narratif({ documents: [LETTRE], indices: [INDICE], etats: [SOSIE, ISSUE] }), scenes });
  const declencheur = (when: unknown, effect?: Jouet): Jouet => ({
    id: 'tr', rect: { x: 0, y: 0, w: 1, h: 1 }, ...(when ? { when } : {}),
    flow: { kind: 'sequence', etapes: effect ? [{ kind: 'effet', effet: effect }] : [] },
  });
  const messages = (p: Jouet): string[] => fautes(p).map((m) => m.split(' :: ')[1]);

  it('un état LU non déclaré (Condition `etat`, sélecteur `who`) est refusé, nommé', () => {
    expect(messages(avecEtats([scene({ triggers: [declencheur({ kind: 'all', of: [{ kind: 'etat', etat: 'fantome' }, { kind: 'species', id: 'nains', who: { etat: 'spectre' } }] })] })]))).toEqual([
      'état de campagne non déclaré « fantome » (narratif.etats).',
      'état de campagne non déclaré « spectre » (narratif.etats).',
    ]);
  });

  it('le héros d’un tenant désigné (#5473), Condition `tenant` comme op `changerDeTenant`, est jugé : déclaré et de forme `heros`', () => {
    const lieu = { lieu: { id: 'bourg' } };
    expect(messages(avecEtats([scene({ triggers: [declencheur(
      { kind: 'tenant', lieu, tenant: { heros: { etat: 'spectre' } } },
      { type: 'ops', ops: [{ op: 'changerDeTenant', lieu, tenant: { heros: { etat: 'issue' } } }] },
    )] })])).filter((m) => m.includes('état'))).toEqual([
      'état de campagne non déclaré « spectre » (narratif.etats).',
      "l'état « issue » (Issue énumérée) ne se prête pas à : sélectionner le héros désigné.",
    ]);
  });

  it('un état POSÉ non déclaré est refusé, nommé', () => {
    expect(messages(avecEtats([scene({ triggers: [declencheur(undefined, { type: 'designerHeros', etat: 'fantome' })] })])))
      .toEqual(['état de campagne non déclaré « fantome » (narratif.etats).']);
  });

  it('une valeur hors des valeurs déclarées est refusée, posée (`poserEtat`) comme comparée (`etat` + `value`)', () => {
    expect(messages(avecEtats([scene({ triggers: [declencheur({ kind: 'etat', etat: 'issue', value: 'gracie' }, { type: 'poserEtat', etat: 'issue', value: 'pendu' })] })])))
      .toEqual(["valeur non déclarée « pendu » de l'état de campagne « issue ».", "valeur non déclarée « gracie » de l'état de campagne « issue »."]);
  });

  it('`poserEtat` sur un état de forme `heros` est refusé ; `designerHeros` sur un énuméré aussi', () => {
    expect(messages(avecEtats([scene({ triggers: [
      declencheur(undefined, { type: 'poserEtat', etat: 'sosie', value: 'h1' }),
      { ...declencheur(undefined, { type: 'designerHeros', etat: 'issue' }), id: 'tr2' },
    ] })]))).toEqual([
      "l'état « sosie » (Héros du groupe) ne se prête pas à : poser une valeur.",
      "l'état « issue » (Issue énumérée) ne se prête pas à : désigner un héros.",
    ]);
  });

  it('les mêmes usages, conformes à leur forme, passent', () => {
    expect(fautes(avecEtats([scene({ triggers: [
      declencheur({ kind: 'partyDead', who: { etat: 'sosie' } }, { type: 'designerHeros', etat: 'sosie' }),
      { ...declencheur({ kind: 'etat', etat: 'issue', value: 'condamne' }, { type: 'poserEtat', etat: 'issue', value: 'relache' }), id: 'tr2' },
    ] })]))).toEqual([]);
  });
});
