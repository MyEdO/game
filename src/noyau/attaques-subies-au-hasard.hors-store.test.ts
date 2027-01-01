/** Une série d'attaques subies : sur un membre tiré au hasard, au bout d'une victoire. */
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { membreDuBord } from './registresDuBord';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { horsBataille } from './coupHorsBataille.testkit';
import { avanceEtapeCascade, draineCascade, poseLeMaximum, poseSurDeNonTombe } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { seedBattleRng } from './battleRng';
import { applyEffects } from './effets/effets';
import { rendreALEquipage } from './effets/equipage';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc, type EntreesDuBanc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { flowFromEffects } from './monde/flow';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { testScene } from '../scenes/scene.testkit';
import { applyZeroWounds, inDeathCondition } from '../engine/conditions';
import { limiteDeCritiques, poserLEtat } from '../engine/poseDesEtats';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { t } from '../i18n';
import { mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique/regimes';
import type { Combatant } from '../engine/types';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { garanti } from '../lib/garanti';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import type { CampaignVessel } from './etat';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { faitsDe } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { navireVise } from './navireOps';
import { sourceDeLaGraine } from './rollSeam';
import { composerLeJeu } from '../hote/catalogue';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { attaques, etatTouche, op, rats } from './attaquesSubies.testkit';
import { COND } from '../engine/etatsNommes';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('série d’attaques subies sur un membre de l’équipage tiré au hasard (#4458)', () => {
  const ratsGeants = jugerSousCatalogue(catalogueAvec({ 'maladies.json': MALADIES_DE_TEST }), () => mecaniqueDe(REGIMES_DE_SCENE).gameOp.parse({
    op: 'attaquesSubies', count: { dice: { n: 1, sides: 10 } },
    assaillant: { statblock: { ...rats, traits: [...rats.traits, { id: 'maladie', arg: 'fievre-de-test' }] } },
  }));
  /** Une coque sans voile : la Navigation d'un marin y reste au choix de son profil. */
  const SANS_VOILE = 'barque-fluviale';
  const voiles = (c: Combatant) => c.skills.filter((x) => x.id === 'voile').map((x) => x.spec);
  const auHasard = (o: typeof op): Effect => ({ type: 'ops', on: 'membreAuHasard', ops: [o] });
  /** L'attaque qui touche (5) contre la Défense d'office perdue (99), autant de fois que la série en joue. */
  const touches = Array.from({ length: 20 }, (_, i) => [5, 99][i % 2]);

  /** L'étape au curseur de la séquence ouverte. */
  const courante = (banc: Banc) => {
    const p = garanti(banc.getState().pendingCascade, 'pendingCascade', 'séquence ouverte');
    return p.participants[p.cursor];
  };

  /** Le héros du groupe à bord d'une Cogue aux `registres` ; l'op `o` sur `membreAuHasard`, le membre tiré
   *  à la plus haute face (le dernier inscrit), puis le dé `nombre` posé à `nombre` et les d100 de la série
   *  imposés. Rend le banc, le héros et le membre à son dernier état dans la série. */
  function serieSurLeMembre(registres: Partial<CampaignVessel>, des: number[], nombre: number, o = op, { catalogue }: { catalogue?: EntreesDuBanc['catalogue'] } = {}) {
    const { banc, H } = horsBataille(testScene(), catalogue);
    banc.setState({ vessel: { vehicleId: 'cogue', jauges: moralDeTest(), ...registres, uid: 'navire-1' } });
    applyEffects(banc.getState, banc.setState, [auHasard(o)]);
    avanceEtapeCascade(banc.getState, poseLeMaximum);
    const etape = courante(banc);
    expect(etape).toMatchObject({ kind: 'nombreDAttaquesSubies', worldOwner: true });
    expect(etape.actorId).toBeUndefined();
    let membre: Combatant | undefined;
    banc.subscribe((e) => { if (e.serieSubie?.membre) membre = structuredClone(e.serieSubie.membre.combattant); });
    imposerLesD100(...des);
    banc.getState().jetImposerLeResultat('cascadeTirage', nombre, etape.id);
    banc.getState().jetValider('cascade');
    return { banc, H, membre: () => garanti(membre, 'membre', 'membre de la série') };
  }
  /** Les entrées et sorties de `cible` au `journal` : variation, raison, nom, et ce qui l'y met. */
  const presences = (journal: readonly EntreeDuJournal[], cible: string) => journal.flatMap((e) =>
    (e.sorte === 'fait' && e.fait.genre === 'presence' && e.fait.cible === cible ? [[e.fait.valeur, e.fait.raison, e.nom, e.source?.libelle]] : []));
  const bandeDeLEquipage = (banc: Banc) => banc.getState().pendingCascade?.participants.find((x) => x.kind === 'maladieDeLEquipage');

  it('le membre tiré au registre prend le profil de son rôle, en camp `pnj`, nommé par son rôle ; la série le frappe, le groupe intact (MDG 79 l.65 ; MDG 77 l.22-97)', () => {
    const { banc, H, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 1);
    expect(membre()).toMatchObject({ creatureId: 'marin', camp: 'neutre', label: 'Timonier' });
    expect(membre().wounds.current).toBeLessThan(membre().wounds.max);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party).toEqual([H]);
    expect(s.vessel?.crew).toEqual([{ role: 'timonier', count: 15, blessures: [membre().wounds.current] }]);
    expect(presences(s.journal, membre().id)).toEqual([[1, 'assailli', 'Timonier', 'Rats géants'], [-1, 'retourABord', 'Timonier', undefined]]);
    expect(s.journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
  });

  it('dés fixés éteints : les dés du membre tombent sans fenêtre, et le font naître comme sa graine (#7589)', () => {
    const { banc, membre } = serieSurLeMembre({ vehicleId: SANS_VOILE, crew: [{ role: 'timonier', count: 15 }] }, touches, 1);
    expect(voiles(membre())).toEqual(voiles(membreDuBord(banc.getState(), { role: 'timonier', registre: 'crew' }, membre().id, sourceDeLaGraine)));
    expect(banc.getState().journal.flatMap((e) => (e.sorte === 'tirages' ? [[e.ailleurs, e.entrees.length]] : [])).slice(-1)).toEqual([[true, 1]]);
  });

  it('allumés : son dé attend entre le nombre et la série, et la face posée est celle du membre (#7589)', () => {
    const { banc, H } = horsBataille(testScene());
    const avant = desFixes();
    setDesFixes(true);
    try {
      banc.setState({ vessel: { vehicleId: SANS_VOILE, jauges: moralDeTest(), crew: [{ role: 'timonier', count: 15 }], uid: 'navire-1' } });
      applyEffects(banc.getState, banc.setState, [auHasard(op)]);
      avanceEtapeCascade(banc.getState, poseLeMaximum);
      let membre: Combatant | undefined;
      banc.subscribe((e) => { membre ??= e.serieSubie?.membre && structuredClone(e.serieSubie.membre.combattant); });
      avanceEtapeCascade(banc.getState, () => 1);
      const de = banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor];
      expect([de.kind, de.actorId, banc.getState().serieSubie]).toEqual(['naissance', undefined, null]);
      const face = de.de!.forcedRoll === 1 ? 2 : 1;
      avanceEtapeCascade(banc.getState, () => face);
      const ne = garanti(membre, 'membre', 'membre de la série');
      expect(voiles(ne)).not.toEqual(voiles(membreDuBord(banc.getState(), { role: 'timonier', registre: 'crew' }, ne.id, sourceDeLaGraine)));
      expect(banc.getState().party[0].id).toBe(H.id);
    } finally { setDesFixes(avant); }
  });

  it('chaque personne à bord pèse une part égale du tirage, un héros comme un inscrit ; parmi les inscrits, un rôle pèse son compte (MDG 79 l.65, l.69 ; MDG 77 l.11-20)', () => {
    const { banc } = horsBataille(testScene());
    /** Le dé du membre aux `registres`, posé tour à tour sur chacune de ses faces : combien désignent chaque cible. */
    const avant = banc.getState();
    const repartition = (registres: Partial<CampaignVessel>) => {
      const n: Record<string, number> = {};
      let faces = 1;
      for (let face = 1; face <= faces; face++) {
        banc.setState({ ...avant, vessel: { vehicleId: 'cogue', jauges: moralDeTest(), ...registres, uid: 'navire-1' } });
        applyEffects(banc.getState, banc.setState, [auHasard(op)]);
        const de = courante(banc);
        expect(de).toMatchObject({ kind: 'effetDe', worldOwner: true });
        faces = de.de!.spec.sides;
        avanceEtapeCascade(banc.getState, poseSurDeNonTombe(face));
        const etape = courante(banc);
        const poste = etape.meta?.membreDuBord?.poste;
        const k = etape.actorId ? 'heros' : poste && 'role' in poste ? `${poste.role}@${poste.registre}` : '?';
        n[k] = (n[k] ?? 0) + 1;
      }
      return n;
    };
    expect(repartition({ crew: [{ role: 'timonier', count: 3 }, { role: 'chirurgien', count: 1 }] }))
      .toEqual({ heros: 1, 'timonier@crew': 3, 'chirurgien@crew': 1 });
    expect(repartition({ crew: [{ role: 'chirurgien', count: 1 }, { role: 'timonier', count: 29 }] }))
      .toEqual({ heros: 1, 'chirurgien@crew': 1, 'timonier@crew': 29 });
    // Les recueillis sans solde après les salariés.
    expect(repartition({ crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }] }))
      .toEqual({ heros: 1, 'timonier@crew': 2, 'navigateur@recueillisSansSolde': 1 });
  });

  it('à deux héros, chaque face désigne le sien, dans l’ordre du groupe (MDG 79 l.65)', () => {
    const { banc, H } = horsBataille(testScene());
    const party = [H, { ...structuredClone(H), id: 'second' }];
    const designes = [1, 2].map((face) => {
      banc.setState({ party, vessel: null, pendingCascade: null });
      applyEffects(banc.getState, banc.setState, [auHasard(op)]);
      avanceEtapeCascade(banc.getState, poseSurDeNonTombe(face));
      return courante(banc).actorId;
    });
    expect(designes).toEqual([H.id, 'second']);
  });

  it.each<[string, Partial<CampaignVessel> | null]>([['sans inscrit', {}], ['sans navire', null]])('%s, le seul héros à bord est désigné sans dé (MDG 79 l.65)', (_, registres) => {
    const { banc, H } = horsBataille(testScene());
    banc.setState({ vessel: registres && { vehicleId: 'cogue', jauges: moralDeTest(), ...registres, uid: 'navire-1' } });
    applyEffects(banc.getState, banc.setState, [auHasard(op)]);
    expect(courante(banc)).toMatchObject({ kind: 'nombreDAttaquesSubies', actorId: H.id });
  });

  it('`combat-mort-subite` figurants : le membre tombe Inconscient et revient à l’équipage, l’effectif du registre inchangé, sa Blessure inscrite (LDB 18 l.46)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 10);
    expect(membre().conditions, 'l’Inconscient a pour source l’assaillant (#5347)').toContainEqual({ id: 'inconscient', value: 1, sourceId: expect.stringMatching(/^assaillant-/) });
    expect(membre().dead).toBeFalsy();
    const s = banc.getState();
    expect(s.vessel?.crew).toEqual([{ role: 'timonier', count: 15, blessures: [0] }]);
    expect(presences(s.journal, membre().id)).toEqual([[1, 'assailli', 'Timonier', 'Rats géants'], [-1, 'retourABord', 'Timonier', undefined]]);
  });

  // Navigateur : profil « Officier » sans Armure, MDG 77 l.59-70 ; LDB 63 l.30.
  it('`combat-mort-subite` désactivée, Critique mortel : l’effectif perd un membre, son rôle au registre aussi (LDB 18 l.34)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'navigateur', count: 15 }] }, [11, 99, 100, 100, 100], 3, op, { catalogue: composerLeJeu({ regles: { 'combat-mort-subite': 'off' } }) });
    const cascade = garanti(banc.getState().pendingCascade, 'pendingCascade', 'séquence du Critique');
    expect(cascade.participants[cascade.cursor]).toMatchObject({ kind: 'deviation', actorId: membre().id, table: { result: { roll: 100 } } });
    expect(cascade.participants[cascade.cursor].options).toBeUndefined();
    expect(draineCascade(banc.getState)).toEqual(['deviation']);
    expect(membre().dead).toBe(true);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.vessel).toMatchObject({ crew: [{ role: 'navigateur', count: 14 }] });
    const coque = navireVise(s)!.coque;
    expect(faitsDe(s.journal).filter((f) => f.genre === 'mort' || f.genre === 'equipage'), 'I-L3.4 : la mort du membre une fois, l’effectif du bord une fois').toEqual([
      expect.objectContaining({ genre: 'mort', cible: membre().id }),
      { genre: 'equipage', cible: coque.id, camp: 'groupe', raison: 'mort', valeur: -1, effectif: 15, nominal: 15, role: { id: 'navigateur', nom: 'Navigateur' } }, // 14 inscrits et le héros, sur 15 places (MDG 54 l.21-37)
    ]);
  });

  it('C5-mort — le membre rendu à l’équipage en condition de mort, sans être mort : sa mort constatée une fois, l’effectif du bord une fois (LDB 18 l.34 ; MDG 77 l.11-20)', () => {
    const { banc } = horsBataille(testScene());
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'navigateur', count: 15 }] } });
    const cat = banc.getState().catalogue;
    const poste = { role: 'navigateur', registre: 'crew' } as const;
    const membre = membreDuBord({ vessel: null, catalogue: cat }, poste, 'membre-du-banc', sourceDeLaGraine);
    applyOps(membre, [{ op: 'wounds', amount: membre.wounds.max, ignoreTB: true, ignoreAP: true }], { auteurId: null, idNeuf: banc.getState().forgerUnId });
    applyZeroWounds(membre, null, [], cat);
    poserLEtat(membre, COND.inconscient, 1, cat, { auteur: null });
    membre.criticalWounds = limiteDeCritiques(membre, cat) + 1;
    expect({ dead: membre.dead, mortLente: inDeathCondition(membre, cat) }, 'précondition : en condition de mort, pas encore mort').toEqual({ dead: undefined, mortLente: true });
    banc.getState().ecrireAuJournal(rendreALEquipage(banc.getState, banc.setState, membre, poste));
    const coque = navireVise(banc.getState())!.coque;
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'mort' || f.genre === 'equipage')).toEqual([
      { genre: 'mort', cible: membre.id, camp: 'neutre', cause: 'agonie', valeur: -1 },
      { genre: 'equipage', cible: coque.id, camp: 'groupe', raison: 'mort', valeur: -1, effectif: 15, nominal: 15, role: { id: 'navigateur', nom: 'Navigateur' } }, // 14 inscrits et le héros, sur 15 places (MDG 54 l.21-37)
    ]);
    expect(membre.dead).toBe(true);
  });

  it('un recueilli sans solde tiré meurt : l’effectif perd un membre, son rôle aux recueillis aussi (LDB 18 l.34 ; MDG 79 l.176)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }] },
      [11, 99, 100, 100, 100], 3, op, { catalogue: composerLeJeu({ regles: { 'combat-mort-subite': 'off' } }) });
    expect(membre()).toMatchObject({ label: 'Navigateur' });
    expect(draineCascade(banc.getState)).toEqual(['deviation']);
    expect(membre().dead).toBe(true);
    expect(banc.getState().vessel).toMatchObject({ crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [] });
  });

  it('rats géants : la touche qui blesse expose le membre, l’équipage revenu ouvre sa bande de Contraction (MDG 79 l.65 ; LDB 20 l.25)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 1, ratsGeants);
    expect(membre().diseaseExposure).toEqual([{ disease: 'fievre-de-test', transmetteur: { groupes: ['maladie'], traits: ['arme', 'maladie'] } }]);
    const bande = bandeDeLEquipage(banc);
    expect(bande?.meta).toEqual(membre().diseaseExposure![0]);
    expect(bande?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
  });

  it('rats : la touche qui blesse n’expose à aucune maladie, aucune bande (MDG 79 l.69)', () => {
    const { banc } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 1);
    expect(bandeDeLEquipage(banc)).toBeUndefined();
  });

  it('en bataille : refus nommé, aucun état posé', () => {
    const banc = ouvrirLeBanc();
    heroFaceAUnEnnemi(banc, testScene());
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() } });
    const avant = etatTouche(banc.getState());
    expect(() => applyEffects(banc.getState, banc.setState, [auHasard(op)])).toThrow(t('eff.attaquesSubiesSerieEngagee'));
    expect(etatTouche(banc.getState())).toEqual(avant);
  });
});

describe('la série d’attaques subies d’une victoire (#5663)', () => {
  it('une feuille `attaquesSubies` d’`onVictory` part avec la sortie de la victoire : la bataille close, son dé s’ouvre', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    seedBattleRng(4);
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H0', seed: 1 })] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const bataille = banc.getState().battle!;
    const [heros] = bataille.combatants.filter((c) => c.camp === 'groupe');
    for (const c of bataille.combatants) if (c.camp === 'ennemis') { c.traits = (c.traits ?? []).filter((x) => x.id !== 'corruption'); c.dead = true; }
    heros.corruption = 0;
    banc.setState({ battle: { ...bataille, onVictory: flowFromEffects([attaques('heros', heros.id)]) }, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] });
    checkBattleOver(banc.getState, banc.setState);
    expect(banc.getState().pendingVictory).toBeTruthy();
    banc.getState().fenetreFermer('victoire');
    expect(banc.getState().battle).toBeNull();
    expect(banc.getState().pendingCascade?.participants.map((s) => s.kind)).toContain('nombreDAttaquesSubies');
  });
});
