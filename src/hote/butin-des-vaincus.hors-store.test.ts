/**
 * LE BUTIN DES VAINCUS (#5204, conception #5201 § 7) : une rencontre qui le déclare (`butinDesVaincus`) met au butin de la
 * victoire chaque objet que porte un adversaire hors de combat resté sur le terrain, sauf celui qui survit et regagne sa compagnie, par une ligne qui transfère son
 * instance (`butinDesVaincus`, `livrerLeButin`). Attribuée, la ligne change l'objet de porteur ; non attribuée, elle va au
 * premier héros à la fermeture de l'écran ; la sauvegarde d'une victoire ouverte la garde. Et le groupe d'un Effet ou
 * d'un Test de scène, après le report, est le groupe engagé, jamais la bande vaincue revenue à sa réserve
 * (`groupeEnJeu` : cible `groupe`, testeurs d'un Test, meneur d'un Test étendu, cible de Corruption par défaut) ; ses
 * soutiens sont son camp en bataille, le groupe engagé après (`soutiensPossibles`).
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeLancement, type PartieOuverte } from './partie';
import { jouerLaRencontre } from './rencontre';
import { heros, herosMefiant } from '../noyau/herosDeRencontre.testkit';
import { buildScene } from '../noyau/mapSpec';
import type { Combatant, FlowDeScene, ItemInstance, Jeu, Scene } from '../noyau/index';
import type { BattleState } from '../noyau/etatDeBataille';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from '../noyau/persistance/save';
import { deuxCompagnies } from '../noyau/compagnies.testkit';
import { effectifDeLaCompagnie } from '../noyau/compagnies';
import { engage } from '../noyau/creation/engagement.testkit';
import { porteurDeLObjet } from '../noyau/monde/carrier';
import { butinDesVaincus, gearFromEffects, vaincusADepouiller, verserLesBourses } from '../noyau/effets/butin';
import { EFFECT_HANDLERS } from '../noyau/effets/effets';
import { previsualiserLeTest } from '../noyau/effets/branches';
import { corruptionTarget } from '../noyau/corruptionFlow';
import { isOutOfAction } from '../engine/poseDesEtats';
import { campOf } from '../engine/relations';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { laisserTomber } from '../engine/items/lacher';
import { recevoirEnMainLibre } from '../engine/items/reception';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { BOURSE_TRAPPING_ID } from '../engine/bourse';
import { catalogueDuBanc, ouvrirLeBanc } from '../noyau/banc.testkit';
import { poserLeCombat } from '../noyau/combatOrParty.testkit';
import { checkBattleOver } from '../noyau/combat/finDeCombat';
import { lacherAuSol, ramasserDuSol } from '../noyau/objetsAuSol';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDeFait, faitDeConnaissance } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { fromBrass, toBrass } from '../engine/money';
import type { LootGear } from '../noyau/pendings/butin';
import { t } from '../i18n';
import { tableTotale } from '../lib/tableTotale';
import { lesDesA } from '../noyau/battleRng.testkit';
import { poserLInventaire } from '../engine/items/pose';

const ENTREES = { graine: 7, regles: {}, cadence: 'auto', desFixes: false } as const;
const TAILLE = 4;
const JEU = { tailleDuGroupe: TAILLE, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } } as const;
const GROUPE = ['b1', 'b2', 'b3', 'b4'];
const ADVERSES = ['c1', 'c2'];
/** La recrue de la compagnie adverse que la rencontre n'engage pas : elle reste en réserve. */
const RESERVISTE = 'c3';
/** La bourse de départ du premier héros, en sous de laiton. */
const LAITON_DE_B1 = 7;

/** La lisière : la rencontre `bataille`, qui déclare le butin des vaincus, et `sansButin`, qui ne le déclare pas, toutes
 *  deux contre un adversaire ancré au point d'entrée `adverse`, `bataille` contre un aubergiste aussi, d'aucune compagnie. Ses Effets de victoire créditent 10 PX au `groupe`. */
function lisiere(): Scene {
  const adversaire = { id: 'adverse' };
  const onVictory: FlowDeScene = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] } };
  return buildScene({
    id: 'lisiere', label: 'Lisière', size: [24, 16], terrain: 'herbe', heroStart: [3, 2], ambientLight: 'jour',
    entryPoints: { adverse: [20, 2] },
    encounters: [{ id: 'bataille', adversaire, enemies: [{ creature: { id: 'aubergiste-excellent' }, pos: { x: 18, y: 4 } }], butinDesVaincus: true, onVictory }, { id: 'sansButin', adversaire, onVictory }],
  });
}

/** La partie lancée : quatre héros d'épée au groupe, `b1` à bourse garnie, et trois recrues dans la compagnie adverse. */
function composee(): PartieOuverte & { candidats: string } {
  const depart = buildScene({ id: 'depart', label: 'Départ', size: [8, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour' });
  const groupe = GROUPE.map((id) => herosMefiant(id, 70, id === 'b1' ? ['epee-batarde', BOURSE_TRAPPING_ID] : ['epee-batarde']));
  poserLInventaire(groupe[0], groupe[0].items!.map((i) => (i.trappingId === BOURSE_TRAPPING_ID ? { ...i, money: fromBrass(LAITON_DE_B1) } : i)));
  const o = ouvrirLeLancement(ENTREES, JEU, () => ({ party: groupe, scene: depart, projet: null }), () => {});
  const { candidats } = deuxCompagnies(o.partie.etat);
  for (const id of [...ADVERSES, RESERVISTE]) o.partie.etat().recruterLeHeros(engage(id), candidats);
  return { ...o, candidats };
}

/** La bourse de `h`, en sous de laiton. */
const laitonDe = (h: Combatant | undefined): number => toBrass(h?.items?.find((i) => i.trappingId === BOURSE_TRAPPING_ID)?.money ?? fromBrass(0));

/** Ce que l'écran de victoire montre à son ouverture : ses lignes et leurs destinataires, l'argent gagné, les vaincus de la file à cet instant, ceux de la bande adverse qui vivent, la sauvegarde. */
interface VictoireOuverte { lignes: LootGear[]; destinataires: Readonly<Record<string, string>>; gagne: number; vaincus: Combatant[]; rentres: string[]; save: string }

/** Joue la rencontre `rencontre` de la partie `o` à son issue ; à l'ouverture de l'écran de victoire, relève ce qu'il
 *  montre et joue `pendant` (un geste du joueur) avant que l'écran se ferme. */
function jouer(o: PartieOuverte & { candidats: string }, rencontre: string, pendant: (v: VictoireOuverte) => void = () => {}): VictoireOuverte {
  const { partie } = o;
  let ouverte: VictoireOuverte | null = null;
  const entree = partie.entrer({ scene: lisiere(), combat: { rencontre, camps: { adverses: [[{ compagnie: o.candidats, membres: ADVERSES }]] } } });
  const issue = jouerLaRencontre(o, [o.lancement, entree], { surVidage: () => {
    const e = partie.etat();
    if (ouverte || !e.pendingVictory) return;
    ouverte = { lignes: structuredClone(e.pendingVictory.gear ?? []), destinataires: e.pendingVictory.destinataires, gagne: toBrass(e.pendingVictory.gold), vaincus: structuredClone(e.battle!.combatants), rentres: effectifDeLaCompagnie(e, o.candidats).filter((h) => !h.dead).map((h) => h.id), save: exporterLaSauvegarde(snapshotSave(e, '2026-12-02T00:00:00.000Z')) };
    pendant(ouverte);
  } });
  expect(issue.issue, 'la rencontre ne va pas à la victoire').toBe('victoire');
  return ouverte!;
}

describe('#5204 — le butin des vaincus', () => {
  it('victoire : chaque objet d’un vaincu resté sur le terrain fait une ligne, celui qui survit et regagne sa compagnie garde les siens ; chaque objet va à son destinataire, l’argent droit aux bourses du groupe', () => {
    const o = composee();
    const { partie } = o;
    const laitonDuGroupe = partie.etat().party.reduce((n, h) => n + laitonDe(h), 0);
    try {
      let attribuee: LootGear | undefined;
      const v = jouer(o, 'bataille', ({ lignes }) => {
        attribuee = lignes[0];
        partie.envoyer({ type: 'fenetreChoisir', args: ['victoire', 'ligne', attribuee.uid, 'b2'] });
      });
      const restes = v.vaincus.filter((c) => campOf(c) === 'ennemis' && !c.exitReason && isOutOfAction(c) && !v.rentres.includes(c.id));
      expect(restes.length, 'aucun vaincu resté sur le terrain : la graine ne prouve rien').toBeGreaterThan(0);
      const tetes = (items: readonly ItemInstance[]) => items.filter((i) => i.trappingId !== BOURSE_TRAPPING_ID && (!i.inside || !items.some((j) => j.uid === i.inside))).map((i) => i.uid);
      expect(v.lignes.map((g) => [g.transfert?.porteur, g.transfert?.lot[0].uid]), 'une ligne par objet hors contenant de chaque vaincu resté sur le terrain')
        .toEqual(restes.flatMap((c) => tetes(c.items ?? []).map((uid) => [c.id, uid])));
      const e = partie.etat();
      expect(Object.keys(v.destinataires), 'chaque ligne a son destinataire à l’ouverture').toEqual(expect.arrayContaining(v.lignes.map((g) => g.uid)));
      for (const g of v.lignes) for (const { uid } of g.transfert!.lot) expect(porteurDeLObjet(e, uid), `objet ${uid}`).toBe(g === v.lignes[0] ? 'b2' : v.destinataires[g.uid]);
      const dits = new Set(e.journal.flatMap((l) => (l.sorte === 'fait' && l.source?.libelle ? [l.source.libelle] : [])));
      expect([t('fenetre.victoire'), t('fenetre.butin')].filter((s) => !dits.has(s)), 'le journal dit d’où viennent l’expérience et les objets').toEqual([]);
      const laitonDesVaincus = laitonDuGroupe + v.gagne;
      expect(e.party.reduce((n, h) => n + laitonDe(h), 0), 'les bourses des vaincus dans celles du groupe').toBe(laitonDesVaincus);
      for (const id of restes.map((c) => c.id)) expect((effectifDeLaCompagnie(e, o.candidats).find((h) => h.id === id)?.items ?? []).filter((i) => i.trappingId !== BOURSE_TRAPPING_ID || laitonDe({ items: [i] } as never)), `${id} garde ses possessions`).toEqual([]);
      const partis = v.vaincus.filter((c) => campOf(c) === 'ennemis' && v.rentres.includes(c.id)).map((c) => c.id);
      expect(partis.length, 'aucun vaincu en vie : la graine ne prouve pas qu’il garde ses possessions').toBeGreaterThan(0);
      for (const id of partis) expect(effectifDeLaCompagnie(e, o.candidats).find((h) => h.id === id)?.items, `${id}, en vie, perd ses possessions`).toEqual(v.vaincus.find((c) => c.id === id)?.items);
    } finally {
      partie.fermer();
    }
  }, 60_000);

  it('la cible `groupe` d’un Effet de victoire crédite le groupe engagé, jamais la bande vaincue revenue à sa réserve', () => {
    const o = composee();
    const { partie } = o;
    try {
      const px = (hs: readonly Combatant[]) => Object.fromEntries(hs.map((h) => [h.id, h.xp ?? 0]));
      const avant = { ...px(partie.etat().party), ...px(effectifDeLaCompagnie(partie.etat(), o.candidats)) };
      jouer(o, 'sansButin');
      const e = partie.etat();
      const gain = (hs: readonly Combatant[]) => Object.fromEntries(Object.entries(px(hs)).map(([id, xp]) => [id, xp - avant[id]]));
      expect(gain(e.party.filter((h) => !h.dead))).toEqual(Object.fromEntries(e.party.filter((h) => !h.dead).map((h) => [h.id, 10])));
      expect(gain(effectifDeLaCompagnie(e, o.candidats))).toEqual(tableTotale([...ADVERSES, RESERVISTE], () => 0));
    } finally {
      partie.fermer();
    }
  }, 60_000);

  it('rencontre sans `butinDesVaincus` : aucune ligne, les vaincus gardent leurs possessions', () => {
    const o = composee();
    const { partie } = o;
    try {
      const avant = effectifDeLaCompagnie(partie.etat(), o.candidats);
      const v = jouer(o, 'sansButin');
      expect(v.lignes).toEqual([]);
      expect(effectifDeLaCompagnie(partie.etat(), o.candidats).map((h) => h.items)).toEqual(avant.map((h) => h.items));
    } finally {
      partie.fermer();
    }
  }, 60_000);

  it('la sauvegarde d’une victoire ouverte garde ses lignes de transfert', () => {
    const o = composee();
    let v: VictoireOuverte;
    try {
      v = jouer(o, 'bataille');
    } finally {
      o.partie.fermer();
    }
    const lue = lireSave(v.save, JEU.formatDuContenu);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat } = chargerLaSave(lue);
    expect(v.lignes.length).toBeGreaterThan(0);
    expect(etat.pendingVictory?.gear).toEqual(v.lignes);
  }, 60_000);

  it('seul un adversaire hors de combat sans `exitReason`, qui ne regagne pas sa compagnie, laisse ses possessions, un lot par objet hors contenant', () => {
    const objet = (id: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, ...over });
    const sac = objet('dague', { container: { capacity: 1 } });
    const dague = objet('dague', { inside: sac.uid });
    const epee = objet('epee-batarde');
    const tombe = combattantDeTest({ id: 'tombe', camp: 'ennemis', dead: true });
    poserLInventaire(tombe, [sac, dague, epee]);
    const blesse = combattantDeTest({ id: 'blesse', camp: 'ennemis', dead: true });
    poserLInventaire(blesse, [objet('dague')]);
    const enFuite = combattantDeTest({ id: 'enFuite', camp: 'ennemis', outOfRencontre: true, exitReason: 'fuite' });
    poserLInventaire(enFuite, [objet('dague')]);
    const debout = combattantDeTest({ id: 'debout', camp: 'ennemis' });
    poserLInventaire(debout, [objet('dague')]);
    const allie = combattantDeTest({ id: 'allie', camp: 'groupe', dead: true });
    poserLInventaire(allie, [objet('dague')]);
    const lignes = butinDesVaincus(vaincusADepouiller([tombe, blesse, enFuite, debout, allie], ['ennemis'], new Set(['blesse']), catalogueDuBanc()), idsDeTest, catalogueDuBanc());
    expect(lignes.map((g) => [g.transfert?.porteur, g.transfert?.lot.map((i) => i.uid)])).toEqual([['tombe', [sac.uid, dague.uid]], ['tombe', [epee.uid]]]);
  });

  it.each([
    ['ramassée au sol', (banc: ReturnType<typeof ouvrirLeBanc>, tombee: ItemInstance) => {
      lacherAuSol(banc.getState, banc.setState, tombee, { x: 7, y: 6 });
      ramasserDuSol(banc.getState, banc.setState, Object.keys(banc.getState().objetsAuSol)[0], 'e1');
    }],
    ['saisie au vol', (banc: ReturnType<typeof ouvrirLeBanc>, tombee: ItemInstance) => {
      recevoirEnMainLibre(banc.getState().battle!.combatants.find((c) => c.id === 'e1')!, tombee, [], undefined, catalogueDuBanc());
    }],
  ])('rencontre sans `butinDesVaincus` : l’arme d’un héros %s par l’adversaire qui tombe revient au groupe, seule (MyEdO/game#5042)', (_cas, prendre) => {
    const banc = ouvrirLeBanc({ desFixes: true });
    const { ally, enemy } = poserLeCombat(banc.setState);
    const h1 = { ...heros('h1', 40, ['epee-batarde']), pos: { x: 6, y: 6 } };
    poserLInventaire(enemy, [itemFromTrappingById('dague', idsDeTest)!]);
    banc.setState({ party: [structuredClone(h1), ally], battle: { ...banc.getState().battle!, combatants: [h1, ally, enemy] } });
    prendre(banc, laisserTomber(h1, h1.weapons[0], idsDeTest, [], catalogueDuBanc())!);
    const { battle } = banc.getState();
    banc.setState({ battle: { ...battle!, combatants: battle!.combatants.map((c) => (c.id === 'e1' ? { ...c, dead: true } : c)) } });
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
    expect(banc.getState().pendingVictory?.gear?.map((g) => [g.transfert?.porteur, g.transfert?.lot.map((i) => i.trappingId)])).toEqual([['e1', ['epee-batarde']]]);
  });

  it('les bourses des vaincus se vident dans celles de la compagnie du vainqueur', () => {
    const banc = ouvrirLeBanc();
    const compagnie = banc.getState().compagnieDuGroupe;
    const [vide, garni] = [0, 40].map((laiton, i) => {
      const c = combattantDeTest({ id: `vaincu-${i}`, camp: 'ennemis', dead: true });
      return { ...c, items: [{ ...itemFromTrappingById(BOURSE_TRAPPING_ID, idsDeTest)!, money: fromBrass(laiton) }] };
    });
    banc.setState({ party: [heros('b1', 40, [])] });
    const deLaCompagnie = () => effectifDeLaCompagnie(banc.getState(), compagnie).reduce((n, h) => n + laitonDe(h), 0);
    const avant = deLaCompagnie();
    expect(verserLesBourses(banc.getState, banc.setState, [vide, garni], compagnie)).toBe(40);
    expect(deLaCompagnie() - avant).toBe(40);
  });

  it('la ligne d’un artefact non identifié ne dit que son genre, celle d’un objet ordinaire son nom', () => {
    const don = (id: string, over: { identified?: false } = {}) => ({ type: 'giveTrapping', objet: { id }, ...over }) as const;
    const { gear } = gearFromEffects([don('dague', { identified: false }), don('silence', { identified: false }), don('silence')], trappingDuCatalogue(catalogueDuBanc()), idsDeTest);
    expect(gear.map((g) => g.label)).toEqual(['Dague', 'Arme', 'Silence']);
  });
});

describe('#5204 — après le report, le groupe d’un Test de scène est le groupe engagé', () => {
  /** Joue la rencontre sans butin et rend `lire` appliqué à l'état de l'écran de victoire. */
  function aLaVictoire<T>(lire: (e: Jeu) => T): T {
    const o = composee();
    let lu: { valeur: T } | undefined;
    try {
      jouer(o, 'sansButin', () => { lu = { valeur: lire(o.partie.etat()) }; });
    } finally {
      o.partie.fermer();
    }
    return lu!.valeur;
  }
  /** L'état `e`, chaque membre du groupe mort. */
  const groupeMort = (e: Jeu): Jeu => ({ ...e, party: e.party.map((h) => ({ ...h, dead: true })) });

  it('un Test de scène : le réserviste ne le jette pas, le groupe le jette', () => {
    const test = { characteristic: 'intelligence', difficulty: 'facile' } as const;
    expect(aLaVictoire((e) => [!!previsualiserLeTest(e, [RESERVISTE], { test }), !!previsualiserLeTest(e, [e.party.find((h) => !h.dead)!.id], { test })])).toEqual([false, true]);
  }, 60_000);

  it('un Test étendu, le groupe mort : personne ne le mène, pas le réserviste', () => {
    const e = { type: 'extendedTest', characteristic: 'force', difficulty: 'facile', label: 'Enfoncer', drCible: 3 } as const;
    expect(aLaVictoire((s) => EFFECT_HANDLERS.extendedTest.refusDOuverture!(e, groupeMort(s)))).not.toBeNull();
  }, 60_000);

  it('la Corruption sans héros désigné, le groupe mort : aucune cible, pas le réserviste', () => {
    expect(aLaVictoire((s) => corruptionTarget(groupeMort(s))?.id ?? null)).toBeNull();
  }, 60_000);
});

describe('#5204 — le Soutien d’un Test de scène : le camp en bataille, le groupe engagé après le report', () => {
  /** L'état d'une partie à un héros, `b1`, et d'un PNJ `allie` du même camp, hors du groupe, adjacent à `b1` sur la file de
   *  combat ; `over` : l'issue de la bataille. */
  function aCote(over: BattleState['over'], lire: (s: Jeu) => unknown): unknown {
    const depart = buildScene({ id: 'depart', label: 'Départ', size: [8, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour' });
    const o = ouvrirLeLancement(ENTREES, { ...JEU, tailleDuGroupe: 1 }, () => ({ party: [heros('b1', 40, [])], scene: depart, projet: null }), () => {});
    try {
      const e = o.partie.etat();
      const b1 = { ...e.party[0], pos: { x: 2, y: 2, z: 0 } };
      const allie = { ...heros('allie', 40, []), pos: { x: 3, y: 2, z: 0 } };
      const battle = { combatants: [b1, allie], order: ['b1', 'allie'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over } as unknown as BattleState;
      return lire({ ...e, battle });
    } finally {
      o.partie.fermer();
    }
  }
  const test = { characteristic: 'intelligence', difficulty: 'facile' } as const;
  /** Les soutiens du Test de scène que `b1` et `allie` jettent ensemble, aucun quand `allie` ne peut pas soutenir `b1`. */
  const soutiensDuTest = (s: Jeu) => previsualiserLeTest(s, ['b1', 'allie'], { test })?.ligne.mods?.flatMap((m) => ('by' in m && m.by ? m.by.map((r) => r.id) : [])) ?? [];
  /** Les soutiens du Test étendu, mené par `b1`. */
  const soutiensDuTestEtendu = (s: Jeu) => {
    let ids: readonly string[] = [];
    const e = { type: 'extendedTest', characteristic: 'intelligence', difficulty: 'facile', label: 'Déchiffrer', drCible: 3, flag: '' } as const;
    EFFECT_HANDLERS.extendedTest.apply(e, { get: () => ({ ...s, ouvrirLeTestEtendu: ({ jet }: { jet: { support?: { ids: readonly string[] } } }) => { ids = jet.support?.ids ?? []; } }) } as never);
    return ids;
  };

  it('en bataille, un PNJ adjacent du camp soutient le Test de scène et le Test étendu', () => {
    expect(aCote(null, (s) => [soutiensDuTest(s), soutiensDuTestEtendu(s)])).toEqual([['allie'], ['allie']]);
  }, 60_000);

  it('après le report, le même PNJ adjacent, hors du groupe engagé, ne soutient ni l’un ni l’autre', () => {
    expect(aCote({ groupe: 'victoire', ennemis: 'defaite' }, (s) => [soutiensDuTest(s), soutiensDuTestEtendu(s)])).toEqual([[], []]);
  }, 60_000);
});

describe('#5204 — la Détection d’artefact d’une ligne de butin des vaincus', () => {
  const source = { book: 'livre-de-base', page: 1 } as const;
  const DAGUE = 'dague-6859';
  /** La base du banc, que lisent l'arène et l'adversaire de `poserLeCombat`, et la dague de fixture que l'adversaire porte. */
  const base = livreDe(catalogueDuBanc());
  const catalogue = catalogueDeTest({ ...base, 'trappings.json': [...base['trappings.json'] ?? [], {
    id: DAGUE, type: 'trappings', label: 'Dague (fixture)', accord: 'feminin', categorie: 'melee', subType: null,
    availability: null, qualities: [], price: null, source, damage: { plusBF: true, flat: 2 } }] });
  /** La victoire d'un banc dont l'adversaire tombé porte `objet`, que le premier héros sait détecter ; et ce détecteur. */
  function victoire(objet: ItemInstance) {
    const banc = ouvrirLeBanc({ desFixes: true, catalogue });
    const { hero, ally, enemy } = poserLeCombat(banc.setState, { butinDesVaincus: true });
    const detecteur = { ...hero, talents: [{ talentId: 'detection-d-artefact', times: 1 }] } as Combatant;
    banc.setState({ party: [detecteur, ally], battle: { ...banc.getState().battle!, combatants: [detecteur, ally, { ...enemy, dead: true, items: [objet] }] } });
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
    return { banc, detecteur };
  }
  /** La dernière entrée que la Détection réussie (d100 5) de l'objet `uid` écrit au journal du banc, celui du combat tant qu'il est ouvert. */
  function detecter(banc: ReturnType<typeof ouvrirLeBanc>, uid: string): EntreeDuJournal {
    banc.getState().evaluerLObjet(uid, 'detection');
    lesDesA(1, 5, () => banc.getState().jetLancer('cascade'));
    banc.getState().jetValider('cascade');
    const { battle, journal } = banc.getState();
    return (battle ? battle.log.map((e) => e.entree) : journal).slice(-1)[0];
  }

  it('un objet à la magie connue : la ligne du vaincu dit le même savoir que l’objet porté, identifié et magique (LDB 10 l.334)', () => {
    const dague: ItemInstance = { ...itemFromTrappingById(DAGUE, idsDeTest, undefined, undefined, catalogue)!, qualities: [{ id: 'magique' }], magicKnown: true };
    const { banc, detecteur } = victoire(dague);
    const ligne = banc.getState().pendingVictory!.gear!.find((g) => g.transfert?.lot[0].uid === dague.uid)!;
    const surLaLigne = detecter(banc, ligne.uid);
    const { banc: temoin } = victoire(dague);
    temoin.setState({ pendingVictory: null, battle: null, party: temoin.getState().party.map((h, i) => (i === 0 ? { ...h, items: [...(h.items ?? []), dague] } : h)) });
    expect(surLaLigne).toEqual(detecter(temoin, dague.uid));
    expect(surLaLigne).toEqual(entreeDeFait(detecteur, faitDeConnaissance(detecteur, objetTenu(dague), { issue: 'identifiee', valeur: 1, magie: true })));
  });
});
