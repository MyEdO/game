/**
 * Poursuite TERRESTRE jouable (#95, LDB 15 l.88-108) : l'Effet `startPursuit` ouvre la boucle de manches
 * (cascade influençable du socle de séquence) ; chaque manche compare le DR le plus bas des poursuivis au
 * DR le plus haut des poursuivants et fait varier la Distance ; issue par `pursuitOutcome` (semé/rattrapé).
 * Réutilise les primitives PARTAGÉES `engine/pursuit` et la CASCADE (noyau/cascade), pas un flux parallèle.
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { brancherLeCatalogue } from '../engine/policy';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, refusAuSiegeDuMonde, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { EFFECT_HANDLERS, applyEffects } from './effets/effets';
import { denouerLaPoursuite, roleDansLaPoursuite } from './coureurs';
import { startGroundPursuit, pursuitBands, pursuitOf, type PursuitSpec } from './pursuitFlow';
import { REGLE_DE_LA_POURSUITE, REGLES_DE_LA_POURSUITE, adversaireDeCourse, fichesDe, mancheCourue, poursuiteEnCours } from './pursuit.testkit';
import type { IssueDePoursuite } from '../engine/pursuit';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { closeSequenceRound, sequenceAbandonOf } from './sequenceCore';
import { type EtatDeFamille, type MancheClose } from './sequenceContract';
import { startCascade } from './cascade';
import { displayStep, libelleDuTeste, monoStep } from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import { effectiveMovement } from '../engine/encumbrance';
import { skillBaseValue, testValue } from '../engine/skills';
import { intentAllowedFor } from './netOwnership';
import { modalOwnerOf } from './modalArbiter';
import type { Combatant } from '../engine/types';
import { avanceEtapeCascade, TESTE_DE_TEST } from './cascade.testkit';
import { setCadence } from '../engine/cadence';
import { cleDeFixture } from './noyau.testkit';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { isDeepStrictEqual } from 'node:util';
import { LIVRE_DU_PERSONNAGE, PERSONNAGE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { testScene } from '../scenes/test-fixture';
import { LIVRE_DES_ASSISES } from './monde/seatingCatalogue.testkit';

const source = { book: 'livre-de-base', page: 166 } as const;
const PARCOURS = 'parcours-du-banc';
/** Les Vapeurs. VDM 75 l.211 */
const VAPEURS = { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp;
const LENTEUR = 'lenteur-du-banc';
const catalogue = catalogueDeTest({
  ...LIVRE_DU_PERSONNAGE,
  'trappings.json': LIVRE_DES_ASSISES['trappings.json'],
  'regles.json': [REGLE_DE_LA_POURSUITE],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, ...REGLES_DE_LA_POURSUITE],
  'skills.json': [
    { type: 'skills', id: 'athletisme', label: 'Athlétisme', acces: 'base', characteristic: 'agilite', source },
    { type: 'skills', id: 'calme', label: 'Calme', acces: 'base', characteristic: 'force-mentale', source },
    { type: 'skills', id: PARCOURS, label: 'Parcours d’agilité', acces: 'base', characteristic: 'agilite', source },
  ],
  'traits.json': [{ type: 'traits', id: LENTEUR, label: 'Lenteur du banc', source, passive: [{ op: 'moveMod', mod: -1 }] }],
  'etats.json': [{
    type: 'etats', id: 'sonne', label: 'Sonné', marqueCouleur: '#779966', source,
    passive: [{ op: 'testMod', amount: -10 }],
  }],
  'stakes.json': [{ type: 'stakes', id: 'poursuite-manche', label: 'Manche de poursuite', cascade: 'combat', source }, { type: 'stakes', id: 'agir-malgre-effet', label: 'Agir malgré l’effet', cascade: 'combat', source }],
});

const cloture = (role: RoleDansLaPoursuite, issue: IssueDePoursuite) =>
  entreeDeJalon({ flux: 'poursuite', moment: 'cloture', role, issue });
/** L'ouverture d'une poursuite à Distance 5, sur l'évasion par défaut (#7051). */
const ouverture = (role: RoleDansLaPoursuite) => entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', role, distance: 5, evasion: 10 });
const jalonsDe = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

function heroes() {
  const a = combattantDeTest({ id: 'alix', label: 'Alix', camp: 'groupe', characteristics: { agilite: 43, force: 62 } });
  const b = combattantDeTest({ id: 'brun', label: 'Brun', camp: 'groupe', characteristics: { agilite: 46 } });
  banc.setState({ party: [a, b] });
  return [a, b];
}

/** La manche close : chaque héros à `dr`, l'adversaire à `adverse`. */
const doneRound = (party: { id: string }[], dr: number, adverse: number): MancheClose =>
  mancheCourue({ ...Object.fromEntries(party.map((h) => [h.id, dr])), 'foe-1': adverse });

describe('Poursuite terrestre (#95)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, sequence: null }));

  it('C14 — l’ouverture est le jalon de la poursuite : le rôle du groupe, la Distance et l’évasion (#7051)', () => {
    heroes();
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'fleeing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    expect(jalonsDe(banc.getState().journal)).toEqual([ouverture('fleeing')]);
  });

  it.each([
    ['fleeing', 'caught', ['enc-poursuite']],
    ['fleeing', 'abandon', ['enc-poursuite']],
    ['pursuing', 'abandon', []],
  ] as const)('C14 — rôle %s, issue %s : la clôture est dite, le combat de la rencontre s’ouvre : %j (LDB 15 l.94 ; #7051)', (role, issue, combats) => {
    const party = heroes();
    const lances: string[] = [];
    banc.setState({ lancerLeCombat: (id: string) => { lances.push(id); } } as never);
    if (issue === 'abandon') {
      startGroundPursuit(banc.getState, banc.setState, { partyRole: role, distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }], encounter: 'enc-poursuite' });
      banc.setState({ journal: [] });
      banc.getState().jetRegler('cascade', 'abandon', true);
    } else {
      banc.setState({ sequence: poursuiteEnCours(banc.getState(), { role: role, distance: 2, suite: { verbe: 'ouvrirLaRencontre', encounter: 'enc-poursuite' }, foes: [{ label: 'Cavalier' }] }) });
      closeSequenceRound(banc.getState, banc.setState, doneRound(party, -6, 5));
      const choix = banc.getState().pendingCascade!.participants[0];
      banc.getState().jetRegler('cascade', 'choix', 'affronter', choix.id);
      banc.getState().jetValider('cascade');
    }
    expect({ jalons: jalonsDe(banc.getState().journal), combats: lances }).toEqual({ jalons: [cloture(role, issue)], combats });
  });

  it.each([
    ['escaped', [], []], ['caught', [], ['a', 'b']], ['escaped', [{ id: 'b', face: 'foe-1' }], ['b']], ['escaped', [{ id: 'b' }], []],
  ] as const)('issue %s, laissés %j : %j subissent le rattrapage de la fuite sans rencontre (LDB 15 l.94 ; Salzenmund 65 l.66)', (issue, laisses, blesses) => {
    const heros = ['a', 'b'].map((id) => combattantDeTest({ id, label: id, camp: 'groupe' }));
    const avant = heros.map((h) => h.wounds.current);
    banc.setState({ party: heros });
    const { chargeUtile } = poursuiteEnCours(banc.getState(), { foes: [{ label: fixtureText('Cavalier') }] });
    denouerLaPoursuite(banc.getState, banc.setState, {
      ...chargeUtile, fuyards: chargeUtile.fuyards.filter((f) => !laisses.some((l) => l.id === f.id)), abandonnes: [...laisses],
      suite: { verbe: 'subirLeRattrapage', label: fixtureText('Rattrapage'), flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }] } } },
    }, issue);
    expect(banc.getState().party.filter((h, i) => h.wounds.current < avant[i]).map((h) => h.id)).toEqual(blesses);
  });

  it.each([['caught', 'rendu'], ['escaped', 'perdu']] as const)('le groupe poursuivant, issue %s : le dialogue « %s » s’ouvre, sans rencontre (LDB 15 l.94 ; EDO 44 l.69)', (issue, attendu) => {
    const dialogue = (id: string) => ({ id, start: { id: 'n' }, nodes: [{ id: 'n', desc: fixtureText('…'), choix: [] }] });
    banc.setState({ party: [combattantDeTest({ id: 'a', label: 'a', camp: 'groupe' })], scene: { ...testScene(), dialogues: [dialogue('rendu'), dialogue('perdu')] } });
    const { chargeUtile } = poursuiteEnCours(banc.getState(), { role: 'pursuing', foes: [{ label: fixtureText('Fuyard') }] });
    denouerLaPoursuite(banc.getState, banc.setState, { ...chargeUtile, suite: { verbe: 'direLaPoursuite', rejoints: 'rendu', semes: 'perdu' } }, issue);
    expect(banc.getState().dialogue?.dialogue.id).toBe(attendu);
  });

  it('C14b — la poursuite bornée à une manche : son ouverture, la borne du socle, puis les poursuivis semés (#7051, #511)', () => {
    const party = heroes();
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'fleeing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    const seq = banc.getState().sequence as EtatDeFamille<'pursuit'>;
    banc.setState({ sequence: { ...seq, parametres: { ...seq.parametres, maxRounds: 1 }, chargeUtile: { ...seq.chargeUtile, poursuivants: [{ id: 'foe-1' }], fiches: [adversaireDeCourse('foe-1', 'Bandit')] } } });
    closeSequenceRound(banc.getState, banc.setState, doneRound(party, 0, 0));
    expect(jalonsDe(banc.getState().journal)).toEqual([ouverture('fleeing'), entreeDeJalon({ flux: 'sequence', moment: 'borne', tours: 1 }), cloture('fleeing', 'escaped')]);
  });

  it('un adversaire est une RÉFÉRENCE : son Mouvement et sa valeur de Test se LISENT sur la fiche du bestiaire (L2 #1548)', () => {
    const bestiaire = catalogueDuBanc();
    banc.recomposer(bestiaire);
    heroes();
    startGroundPursuit(banc.getState, banc.setState, {
      partyRole: 'fleeing', distance: 4, skill: 'athletisme',
      foes: [{ id: 'brute' }, { id: 'athlete' }],
    });
    const p = pursuitOf(banc.getState())!;
    // Rien n'est authoré sur l'Effet : chaque coureur EST sa fiche — nom, `char.M` et Athlétisme, et
    // deux fiches différentes donnent deux coureurs différents (`creatures.json` : Brute M 4 /
    // Athlétisme 45, Middenheim 52 l.13 ; Athlète M 5 / Athlétisme 65, Middenheim 52 l.23).
    expect(fichesDe(p, p.poursuivants).map((f) => [f.id, f.label, f.movement, testValue(f, { skill: { id: 'athletisme' } }, undefined, bestiaire)])).toEqual([
      ['foe-1', 'Brute', 4, 45], ['foe-2', 'Athlète', 5, 65],
    ]);
    for (const [id, m, v] of [['brute', 4, 45], ['athlete', 5, 65]] as const) {
      const fiche = entreeDe('creatures', id, bestiaire)!; // la SOURCE, au bestiaire
      expect([fiche.char.M, fiche.skills.find((s) => s.id === 'athletisme')?.value]).toEqual([m, v]);
    }
  });

  it.each([
    ['chevaucher', 39],
    ['athletisme', 46],
  ] as const)('teste %s sur le profil de Moritz avec son Encombrement (LDB 15 l.92, LDB 61 l.38)', (skill, valeurImprimee) => {
    const bestiaire = catalogueDuBanc();
    banc.recomposer(bestiaire);
    heroes();
    startGroundPursuit(banc.getState, banc.setState, {
      partyRole: 'pursuing', distance: 4, skill, foes: [{ id: 'moritz-valgeir' }],
    });
    const fiche = entreeDe('creatures', 'moritz-valgeir', bestiaire)!;
    // Middenheim 13 l.126-132 ; LDB 61 l.5, l.21, l.38
    const malusEncombrement = -10;
    expect(fiche.skills.find((s) => s.id === skill)?.value).toBe(valeurImprimee);
    expect(testValue(pursuitOf(banc.getState())!.fiches![0], { skill: { id: skill } }, undefined, bestiaire)).toBe(valeurImprimee + malusEncombrement);
  });

  it('l’ouverture lit le Trait du PNJ et la Compétence de la rangée dans la partie sous une même ambiance', () => {
    const autre = catalogueDeTest({
      ...livreDe(catalogue),
      'skills.json': [{ type: 'skills', id: PARCOURS, label: 'Parcours de force', acces: 'base', characteristic: 'force', source }],
      'traits.json': [{ type: 'traits', id: LENTEUR, label: 'Lenteur du banc', source, passive: [{ op: 'moveMod', mod: -2 }] }],
    });
    const [h] = heroes();
    const spec: PursuitSpec = {
      distance: 4, skill: PARCOURS,
      foes: [{ custom: {
        type: 'statblock', label: 'Poursuivant du banc', char: { M: 4, B: 12, agilite: 40, force: 40, endurance: 30 },
        traits: [{ id: idDeFixtureSousCatalogue('trait', LENTEUR, undefined, catalogue) }],
      } }],
    };
    brancherLeCatalogue(() => catalogue);
    try {
      expect([catalogue, autre, catalogue].map((cat) => {
        banc.setState({ party: [h], pendingCascade: null, sequence: null });
        const get = () => ({ ...banc.getState(), catalogue: cat });
        startGroundPursuit(get, banc.setState, spec);
        const bande = banc.getState().pendingCascade?.participants[0];
        const rang = bande?.participants?.[0];
        expect(rang).toMatchObject({ interactive: true, result: null });
        return [effectiveMovement(pursuitOf(banc.getState())!.fiches![0], cat), rang?.base, libelleDuTeste(rang!.teste, cat)];
      })).toEqual([[3, 43, 'Parcours d’agilité'], [2, 62, 'Parcours de force'], [3, 43, 'Parcours d’agilité']]);

      const sansEnjeu = catalogueDeTest({ ...livreDe(autre), 'stakes.json': [] });
      const get = () => ({ ...banc.getState(), catalogue: sansEnjeu });
      banc.setState({ pendingCascade: null, sequence: null });
      expect(() => startGroundPursuit(get, banc.setState, spec)).toThrow('poursuite-manche');
    } finally {
      brancherLeCatalogue(() => banc.getState().catalogue);
    }
  });

  it('PORTE : une référence de créature cassée est REFUSÉE à la validation (aucune stat à lire)', () => {
    const ctx = { catalogue, sceneIds: new Set<string>(), entityIds: new Set<string>(), npcSheet: () => undefined, within: () => true, walkable: () => true };
    const eff = (creatureId: string) => ({
      type: 'startPursuit' as const, partyRole: 'fleeing' as const, distance: 4, skill: { id: 'athletisme' },
      foes: [{ id: creatureId }],
    });
    expect(EFFECT_HANDLERS.startPursuit.refs!(eff(PERSONNAGE_DE_SCENE), ctx)).toEqual([]);
    const issues = EFFECT_HANDLERS.startPursuit.refs!(eff('fantome-inexistant'), ctx);
    expect(issues).toHaveLength(1);
    expect(issues[0].level).toBe('error');
    expect(issues[0].message).toContain('fantome-inexistant');
  });

  it('l’Effet startPursuit ouvre la manche en UNE bande — un rang par coureur, jamais une étape par héros (#1246)', () => {
    const [a, b] = heroes();
    applyEffects(banc.getState, banc.setState, [{
      type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' },
      foes: [{ id: PERSONNAGE_DE_SCENE }],
    }]);
    const p = pursuitOf(banc.getState());
    expect(roleDansLaPoursuite(banc.getState(), p!)).toBe('fleeing');
    expect(p?.distance).toBe(4);
    expect(p?.manche).toBe(1);
    const casc = banc.getState().pendingCascade;
    expect(casc?.purpose).toBe('sequence');
    expect(casc?.participants).toHaveLength(1); // UNE fenêtre pour la manche entière
    const bande = casc!.participants[0];
    expect(bande.aggregate).toBe('none'); // jets INDÉPENDANTS
    expect(bande.participants?.map((r) => [r.id, r.interactive, !!r.result])).toEqual([[a.id, true, false], [b.id, true, false], ['foe-1', false, true]]);
  });

  it('la ligne de chaque rangée est montée par le MONTEUR : base NUE + mods NOMMÉS, jamais une valeur fondue (#1246)', () => {
    const [a] = heroes();
    // Un État Sonné (LDB 16) : son malus DOIT apparaître en ligne nommée, pas fondu dans `base`.
    banc.setState({ party: [{ ...a, conditions: [{ id: 'sonne', value: 2 }] }] });
    startGroundPursuit(banc.getState, banc.setState, {
      partyRole: 'fleeing', distance: 4, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }],
    });
    const row = banc.getState().pendingCascade!.participants[0].participants![0];
    expect(row.base).toBe(skillBaseValue(a, { skill: { id: 'athletisme' } }, catalogue)); // NIVEAU NU
    expect(row.target).toBe(testValue(banc.getState().party[0], { skill: { id: 'athletisme' } }, undefined, catalogue)); // cible DÉRIVÉE
    expect(row.base + (row.mods ?? []).reduce((n, m) => n + m.value, 0)).toBe(row.target); // tout l'écart est NOMMÉ
    expect(row.mods?.some((m) => m.value < 0)).toBe(true); // le Sonné a sa propre ligne
  });

  it('coureur qu’aucun humain ne pilote (héros conduit par l’IA) : sa rangée est un TÉMOIN déjà roulé (#1246)', () => {
    const [a, b] = heroes();
    banc.setState({ party: [a, { ...b, aiControlled: true }] });
    banc.getState().ensemencerLeTirage(21);
    startGroundPursuit(banc.getState, banc.setState, {
      partyRole: 'fleeing', distance: 4, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }],
    });
    const rows = banc.getState().pendingCascade!.participants[0].participants!;
    expect(rows.find((r) => r.id === a.id)).toMatchObject({ interactive: true, result: null });
    const temoin = rows.find((r) => r.id === b.id)!;
    expect(temoin.interactive).toBe(false);
    expect(temoin.result).not.toBeNull(); // roulé À LA CONSTRUCTION — son DR comptera à la clôture
  });

  it('COOP : le coureur d’un AUTRE siège garde SA rangée à jouer, et la manche est une fenêtre de GROUPE (#1246)', () => {
    const [a, b] = heroes();
    const net0 = banc.getState().net;
    banc.setState({ net: { ...net0, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { [b.id]: 1 } } as Jeu['net'] });
    banc.getState().ensemencerLeTirage(7);
    startGroundPursuit(banc.getState, banc.setState, {
      partyRole: 'fleeing', distance: 4, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }],
    });
    const band = banc.getState().pendingCascade!.participants[0];
    // Le jet du héros de l'invité est SURFACÉ (`jetSurfaced`, seat-agnostique) : l'hôte ne le roule pas
    // à sa place — c'est SON joueur qui le tiendra.
    expect(band.participants!.find((r) => r.id === b.id)).toMatchObject({ interactive: true, result: null });
    expect(band.participants!.find((r) => r.id === a.id)).toMatchObject({ interactive: true, result: null });
    // Fenêtre de GROUPE : sans `groupOwner`, l'arbitre rend `undefined` (modale hôte-only) et l'invité
    // ne verrait JAMAIS la manche où se tient son Test.
    expect(band.groupOwner).toBe(true);
    const s = banc.getState();
    expect(modalOwnerOf(s)).toBe('*');
    expect(intentAllowedFor(s, 1, 'jetLancer', ['cascadeEnBande', b.id]), 'l’invité roule SA rangée').toBe(true);
    expect(intentAllowedFor(s, 0, 'jetLancer', ['cascadeEnBande', a.id]), 'l’hôte roule la sienne').toBe(true);
  });

  it('manche gagnée par les poursuivis (poursuivants médiocres) → Distance grimpe jusqu’à l’évasion', () => {
    const party = heroes();
    banc.setState({ sequence: poursuiteEnCours(banc.getState(), { role: 'fleeing', distance: 8, foes: [{ label: 'Bandit' }] }) });
    closeSequenceRound(banc.getState, banc.setState, doneRound(party, 6, -4));
    expect(pursuitOf(banc.getState())).toBeNull(); // dénoué
    expect(jalonsDe(banc.getState().journal), 'C14 (#7051)').toEqual([cloture('fleeing', 'escaped')]);
  });

  it('manche gagnée par les poursuivants (proie lente) → Distance ≤ 0 : le camp poursuivi DÉCIDE (l.94)', () => {
    const party = heroes();
    banc.setState({ sequence: poursuiteEnCours(banc.getState(), { role: 'fleeing', distance: 2, foes: [{ label: 'Cavalier' }] }) });
    closeSequenceRound(banc.getState, banc.setState, doneRound(party, -6, 5));
    // La poursuite n'est PAS dénouée d'office : « Les poursuivis ont alors la possibilité, pour ce Round,
    // de sacrifier le plus lent d'entre eux […], ou ils peuvent s'arrêter et les affronter » (l.94).
    const p = pursuitOf(banc.getState());
    expect(p?.phase).toBe('choix-fuyards');
    const choix = banc.getState().pendingCascade!.participants[0];
    expect(choix.options?.map((o) => o.key)).toEqual(['laisser:alix', 'laisser:brun', 'affronter']);
    expect(p!.distance, 'témoin : la Distance passée sous zéro').toBeLessThan(0);
    expect(banc.getState().pendingCascade!.title, 'dite à zéro (MyEdO/game#7160)').toContain(t('pursuit.titreDistance', { distance: 0, evasion: p!.escapeAt }));
    // Voie « s'arrêter et les affronter » → rattrapage, poursuite close.
    banc.getState().jetRegler('cascade', 'choix', 'affronter', choix.id);
    banc.getState().jetValider('cascade');
    expect(pursuitOf(banc.getState())).toBeNull();
    expect(jalonsDe(banc.getState().journal), 'C14 (#7051)').toEqual([cloture('fleeing', 'caught')]);
  });

  /** MUTATION : `entrepris` ôté de `[PURSUIT_MOVE_KIND]` (`pursuitFlow.ts`), `subi` de `rangeeDeCourse` (`coureurs.ts`), ou
   *  `sansLesGardes` de `closeSequenceRound` (`sequenceCore.ts`) : rouge. */
  it.each([['pursuing', 1, ['calme'], 4], ['pursuing', 99, ['calme'], 0], ['fleeing', 99, [], 4]] as const)(
    'sous les Vapeurs, au rôle %s, un Calme au dé %i : gardes %j, le héros court à %i DR (VDM 75 l.211)', (role, calme, gardes, dr) => {
      const [a] = heroes();
      banc.setState({ party: [a] });
      applyOps(a, [VAPEURS], { idNeuf: idsDeTest, auteurId: null });
      startGroundPursuit(banc.getState, banc.setState, { partyRole: role, distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
      const adverse = banc.getState().pendingCascade!.participants[0].participants!.find((r) => r.id !== a.id)!.result!.sl;
      const vues: string[] = [];
      const ecart = () => banc.getState().journal.flatMap((e) => (e.sorte === 'compte' && e.compte.flux === 'poursuite' && e.compte.quoi === 'manche' ? [e.compte.ecart] : []))[0];
      for (let i = 0; i < 4 && ecart() === undefined; i++) {
        const p = banc.getState().pendingCascade!;
        const garde = p.participants[p.cursor].teste?.skill?.id;
        if (garde) vues.push(garde);
        avanceEtapeCascade(banc.getState, (_e, rangee) => (rangee ? 1 : calme));
      }
      expect([vues, ecart()]).toEqual([gardes, role === 'pursuing' ? adverse - dr : dr - adverse]);
    });

  it('manche indécise → une nouvelle manche s’ouvre (la poursuite continue)', () => {
    const party = heroes();
    banc.setState({ sequence: poursuiteEnCours(banc.getState(), { role: 'fleeing', distance: 5, foes: [{ label: 'Bandit' }] }) });
    closeSequenceRound(banc.getState, banc.setState, doneRound(party, 0, 0));
    // Distance reste dans ]0, escapeAt[ → la poursuite n’est pas dénouée, une manche rouvre.
    expect(pursuitOf(banc.getState())).not.toBeNull();
    expect(banc.getState().pendingCascade?.purpose).toBe('sequence');
    expect(pursuitOf(banc.getState())?.manche).toBe(2);
  });

  it('l’abandon de la séquence est au siège du monde : refusé au siège d’un invité, et dans l’état d’un invité', () => {
    const [, b] = heroes();
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'pursuing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', ownership: { [b.id]: 1 } } });
    expect([0, 1].filter((siege) => intentAllowedFor(banc.getState(), siege, 'jetRegler', ['cascade', 'abandon', true])), 'l’hôte seul').toEqual([0]);
    banc.setState({ net: { ...banc.getState().net, mode: 'invite', mySeat: 1 } });
    banc.getState().jetRegler('cascade', 'abandon', true);
    expect(banc.getState().refus?.raison).toEqual(refusAuSiegeDuMonde(banc.getState()));
    expect(pursuitOf(banc.getState()), 'la poursuite continue').not.toBeNull();
  });

  it('abandon : le groupe renonce et la poursuite se ferme', () => {
    heroes();
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'pursuing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    banc.getState().jetRegler('cascade', 'abandon', true);
    expect(pursuitOf(banc.getState())).toBeNull();
    expect(jalonsDe(banc.getState().journal), 'C14 (#7051)').toEqual([ouverture('pursuing'), cloture('pursuing', 'abandon')]);
  });

  it.each(['manuel', 'auto'] as const)('abandon d’une poursuite ouverte PAR-DESSUS une cascade hôte (%s) : la cascade parquée reprend — l’abandon immédiat sort par la même queue de clôture que l’abandon demandé', (mode) => {
    setCadence(mode);
    heroes();
    banc.setState({ suspendedCascades: [] });
    startCascade(banc.getState, banc.setState, { title: fixtureText('Journée'), purpose: 'test', steps: [displayStep({ id: 'hote-1', kind: cleDeFixture('reveal'), label: fixtureText('Une ombre'), worldOwner: true })] });
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'pursuing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    expect(banc.getState().suspendedCascades.map((c) => c.purpose), 'la cascade hôte est parquée sous la poursuite').toEqual(['test']);
    banc.getState().jetRegler('cascade', 'abandon', true);
    expect(pursuitOf(banc.getState())).toBeNull();
    expect(banc.getState().pendingCascade?.purpose, 'la cascade hôte reprend').toBe('test');
    expect(banc.getState().suspendedCascades, 'plus rien de parqué').toEqual([]);
  });

  it('abandon : libellé et titre suivent le rôle du groupe et la rencontre', () => {
    heroes();
    const libelles = (p: { partyRole: RoleDansLaPoursuite; encounter?: string }) => {
      banc.setState({ sequence: null, pendingCascade: null });
      startGroundPursuit(banc.getState, banc.setState, { distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }], ...p });
      const a = sequenceAbandonOf(banc.getState)!;
      return [a.label, a.title, a.issue];
    };
    expect(libelles({ partyRole: 'pursuing' })).toEqual(['Abandonner la poursuite', 'Le groupe renonce à traquer sa proie — la poursuite est perdue.', 'abandon']);
    expect(libelles({ partyRole: 'fleeing', encounter: 'embuscade' })).toEqual(['Abandonner la fuite', 'Le groupe cesse de fuir et fait face — les poursuivants fondent sur lui.', 'abandon']);
    expect(libelles({ partyRole: 'fleeing' })).toEqual(['Abandonner la fuite', 'Le groupe cesse de fuir et fait face.', 'abandon']);
  });

  it('cadence AUTO : la bande naît tirée, l’abandon DEMANDÉ clôt la manche par le chemin du joueur (manche appliquée) puis finit la poursuite (LDB 12 l.176)', () => {
    setCadence('auto');
    heroes();
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'fleeing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    const bande = banc.getState().pendingCascade!.participants[0].participants!;
    expect(bande.every((r) => r.interactive === false && r.result), 'toutes les rangées tirées à l’ouverture').toBe(true);
    expect(sequenceAbandonOf(banc.getState), 'manche résolue : abandon offert').not.toBeNull();
    banc.getState().jetRegler('cascade', 'abandon', true);
    const journal = banc.getState().journal;
    const manche = journal.findIndex((l) => l.sorte === 'compte' && l.compte.flux === 'poursuite' && l.compte.quoi === 'manche' && 'manche' in l.compte && l.compte.manche === 1);
    const renonce = journal.findIndex((l) => isDeepStrictEqual(l, cloture('fleeing', 'abandon')));
    expect(manche, 'la manche tirée est appliquée').toBeGreaterThanOrEqual(0);
    expect(renonce, 'puis le groupe renonce').toBeGreaterThan(manche);
    expect(pursuitOf(banc.getState())).toBeNull();
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('cadence AUTO : la clôture menée par l’abandon passe par le dénouement générique — un groupe anéanti est vaincu, il n’abandonne pas', () => {
    setCadence('auto');
    const [a, b] = heroes();
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'fleeing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    expect(sequenceAbandonOf(banc.getState), 'manche résolue : abandon offert').not.toBeNull();
    banc.setState({ partyWiped: false, party: [{ ...a, dead: true }, { ...b, dead: true }] });
    banc.getState().jetRegler('cascade', 'abandon', true);
    expect(banc.getState().partyWiped, 'checkPartyWiped constate la défaite').toBe(true);
    expect(pursuitOf(banc.getState())).toBeNull();
    expect(banc.getState().journal, 'aucun abandon raconté').not.toContainEqual(cloture('fleeing', 'abandon'));
  });

  it('manche MANUELLE à jet posé mais incomplète : ni offert, ni accepté', () => {
    heroes();
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'fleeing', distance: 5, skill: 'athletisme', foes: [{ id: PERSONNAGE_DE_SCENE }] });
    const bande = () => banc.getState().pendingCascade!.participants[0].participants!;
    const jouables = bande().filter((r) => r.interactive !== false);
    expect(jouables.length, 'deux héros, deux rangées à jouer').toBe(2);
    banc.getState().jetLancer('cascadeEnBande', jouables[0].id);
    expect(sequenceAbandonOf(banc.getState)).toBeNull();
    banc.getState().jetRegler('cascade', 'abandon', true);
    expect(pursuitOf(banc.getState()), 'la poursuite continue').not.toBeNull();
    expect(bande().find((r) => r.id === jouables[0].id)!.result, 'le jet posé reste à résoudre').toBeTruthy();
  });

  it('poursuite JOUÉE de bout en bout via les bandes (rangées influençables) atteint une issue terminale', () => {
    banc.getState().ensemencerLeTirage(11);
    heroes();
    startGroundPursuit(banc.getState, banc.setState, {
      partyRole: 'fleeing', distance: 5, escapeAt: 8, skill: 'athletisme',
      foes: [{ id: PERSONNAGE_DE_SCENE }],
    });
    // Pilote la boucle : rouler CHAQUE RANGÉE de la bande puis avancer, manche après manche.
    const manches: number[] = [];
    for (let guard = 0; guard < 40 && banc.getState().pendingCascade; guard++) {
      const casc = banc.getState().pendingCascade!;
      manches.push(casc.participants.length);
      // Fenêtre de DÉCISION (rattrapés, l.94) : le pilote tranche la 1ʳᵉ voie — la boucle ne s'arrête pas dessus.
      avanceEtapeCascade(banc.getState, undefined, (st) => st.options![0].key);
    }
    // Chaque manche est UNE fenêtre (le « 1/8 » du signal utilisateur ne peut plus se produire).
    expect(manches.every((n) => n === 1)).toBe(true);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(pursuitOf(banc.getState())).toBeNull(); // poursuite dénouée (semé ou rattrapé)
  });

  it('MANCHE SUIVANTE : une manche indécise rouvre UNE bande neuve, jamais la précédente rejouée', () => {
    const party = heroes();
    banc.setState({ sequence: poursuiteEnCours(banc.getState(), { role: 'fleeing', distance: 5, foes: [{ label: 'Bandit' }] }) });
    closeSequenceRound(banc.getState, banc.setState, doneRound(party, 0, 0));
    const casc = banc.getState().pendingCascade!;
    expect(casc.participants).toHaveLength(1);
    expect(casc.participants[0].participants?.map((r) => [r.id, !!r.result])).toEqual([...party.map((h) => [h.id, false]), ['foe-1', true]]);
  });
});

/**
 * MANCHE RESTAURÉE (#1262 V2 lot 3) — la fabrique de bandification (`pursuitBands`) rendait un
 * littéral SANS possession : `modalOwnerOf` `undefined`, fenêtre au siège du monde, alors que la manche
 * VIVE, elle, était partagée. Depuis la déclaration au socle (`makeBandFactory`), les deux chemins
 * sortent par le MÊME mint.
 */
describe('Poursuite — une manche bandifiée se possède comme la manche vive', () => {
  /** Étape MONO de manche (une par coureur), MINTÉE : la fabrique n'accepte que des produits de la
   *  porte (#1262 V2). */
  const mono = (h: Combatant, round: string): BuiltCascadeStep => monoStep({
    id: `pursuit-${round}-${h.id}`, kind: 'mouvementDePoursuite', actor: h, icon: 'voyage/a-pied',
    label: fixtureText(`Manche ${round}`), rollLabel: 'Athlétisme', difficulty: 'intermediaire',
    teste: TESTE_DE_TEST, montee: { base: 40, target: 40 }, stake: combatStakeRef('poursuite-manche', { values: { distance: 10, evasion: 3 } }, catalogue),
  }, catalogue)!;

  it('N coureurs → fenêtre PARTAGÉE ; un seul → la manche EST la sienne', () => {
    const [a, b] = heroes();
    const deux = pursuitBands([mono(a, '1'), mono(b, '1')]);
    expect(deux).toHaveLength(1);
    expect(deux[0].groupOwner, 'deux coureurs : fenêtre de groupe').toBe(true);
    startCascade(banc.getState, banc.setState, { title: fixtureText('Manche'), purpose: 'sequence', steps: deux });
    expect(modalOwnerOf(banc.getState()), 'jamais `undefined` : c’était la fenêtre hôte-seul').toBe('*');

    banc.setState({ pendingCascade: null });
    const seul = pursuitBands([mono(b, '2')]);
    expect(seul[0].groupOwner).toBeUndefined();
    expect(seul[0].actorId, 'un seul coureur : la manche EST son étape').toBe(b.id);
  });

  it('une étape ÉTRANGÈRE traverse INTACTE (même référence — la migration compare pour savoir si rien n’a bougé)', () => {
    const [a] = heroes();
    const etrangere = displayStep({ id: 'reveal-x', kind: cleDeFixture('reveal'), label: fixtureText('Une ombre'), worldOwner: true });
    const out = pursuitBands([mono(a, '1'), etrangere]);
    expect(out[1]).toBe(etrangere);
  });

  /**
   * CE QUI DESCEND de l'étape MONO vers la RANGÉE, NOMMÉ (#1262 V2 lot 3) : la bandification passe par
   * le pli UNIQUE du socle (`bandRowOfStep`), donc une manche restaurée recopie aussi `menace` et
   * `meta` — que la fabrique locale d'avant laissait tomber. Inerte aujourd'hui (les monos de manche
   * sortent de `rollStep` sans `menace`), mais `menace` sur une rangée ALLUME l'affordance Résistance
   * (Menace) de la modale (`CascadeModal`) : ce test force la décision consciente le jour où un mono
   * de manche en porterait une.
   */
  it('les champs qui DESCENDENT sur la rangée sont ceux-là, et pas d’autres', () => {
    const [a] = heroes();
    const source = mono(a, '1');
    const rangee = pursuitBands([source])[0].participants![0];
    expect(Object.keys(rangee).sort()).toEqual(['base', 'difficulty', 'id', 'interactive', 'label', 'result', 'target', 'teste']);
    expect(rangee.menace, 'aucune Menace sur un mono de manche AUJOURD’HUI').toBeUndefined();
    expect(rangee.meta, 'ni charge de rangée').toBeUndefined();
    // …et quand l'étape en porte, elles descendent (pli du socle, jamais un oubli local).
    const avecMenace = monoStep({
      id: `pursuit-9-${a.id}`, kind: 'mouvementDePoursuite', actor: a, label: fixtureText('Manche 9'), rollLabel: 'Athlétisme',
      // Tag de catalogue quelconque : ce qui est vérifié ici est le PLI DU SOCLE (le champ descend), pas la Menace.
      difficulty: 'intermediaire', teste: TESTE_DE_TEST, montee: { base: 40, target: 40 }, menace: 'maladie', meta: { round: 9 },
      stake: combatStakeRef('poursuite-manche', { values: { distance: 10, evasion: 3 } }, catalogue),
    }, catalogue)!;
    const r2 = pursuitBands([avecMenace])[0].participants![0];
    expect(r2.menace).toBe('maladie');
    expect(r2.meta).toEqual({ round: 9 });
  });
});
