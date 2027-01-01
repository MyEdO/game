/** Le formulaire d’un dialogue et d’une rencontre. */
import { describe, expect, it } from 'vitest';
import { type EncounterDef } from '../monde/scene';
import { ecritureAuFormulaire, ecritureOfferte, type Segment } from './formulaire';
import { choixDuChamp, formulaireDe, porteurDeLaSel, formeDuPorteur } from '../porteursDuProjet';
import { type ProjetDEdition, type Sel } from '../sceneEditLecture';
import { variantesAChoisir } from '../valeursNeuves';
import { editer } from './gestes';
import { ouvrirLEdition, sceneEditee, type SessionDEdition } from './session';
import { encounterDefSchema, victoryConditionSchema } from '../../data/schemas/defs-scenes/scene';
import { CADRE_DE_LA_RENCONTRE, CADRE_DU_DIALOGUE, DIALOGUE, NARRATIF_VIDE, RENCONTRE, SCENE_DU_DIALOGUE } from './formulaire.testkit';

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

describe('le formulaire d’une rencontre (#3606 M4b)', () => {
  it('offre ses circonstances, sa fin, les entrées qu’elle couvre, et de chaque membre seulement sa monture et ce qu’il subit à l’ouverture (#3606)', () => {
    const champs = formulaireDe('rencontre', RENCONTRE, CADRE_DE_LA_RENCONTRE);
    expect(champs.map((c) => c.key)).toEqual(['victoryCondition', 'onVictory', 'onDefeat', 'auRound', 'camps', 'surprise', 'embuscade', 'maneuverability', 'threat', 'terrain', 'banRanged', 'siege', 'seulMeneur', 'rixe', 'dangereuse', 'butinDesVaincus', 'couvre', 'adversaire', 'depart', 'grappins', 'deroute', 'members']);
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
      ['tenirLesObjets', 'Tenir les objets du scénario', { type: 'tenirLesObjets', auRound: 1, egalite: 'groupe' }],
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
