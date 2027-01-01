/** La bataille entre les bandes de deux joueurs de Malepierre (MyEdO/game#6358) : une partie dérivée que tient l'hôte du monde,
 *  chaque siège mène la sienne et la voit par les yeux de son camp, et chaque bande rentre au monde. */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  combattantEnVue,
  compagnieParId,
  effectifDeLaCompagnie,
  exporterLaSauvegarde,
  fenetreDuJeu,
  flowFromEffects,
  lireSave,
  partieVueDuSiege,
  type Combatant,
  type Intention,
  type ResultatDeLAppel,
  type SaveGame,
} from '../../../src/noyau';
import { hasCondition } from '../../../src/engine/conditions';
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import { appliquerLInstantane, instantaneDeLaCoop } from '../../../src/noyau/coop';
import type { EntreeDuJournal } from '../../../src/engine/journal';
import { TOUCHE_DE_TEST } from '../../../src/engine/journal.testkit';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../../../src/engine/ops/contexte';
import { garanti } from '../../../src/lib/garanti';
import { memoParIdentite } from '../../../src/lib/memoParIdentite';
import { chebyshev } from '../../../src/engine/grid';
import type { Pt } from '../../../src/engine/scatter';
import { changer as changerLaPartie, neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { bus, EVT } from '../../../src/noyau/bus';
import { objetsDeLaLigne } from '../../../src/noyau/effets/butin';
import { runFlow } from '../../../src/noyau/effets/effets';
import { avanceEtapeCascade } from '../../../src/noyau/cascade.testkit';
import { initialNet, type EtatDeJeu, type Jeu, type NetState } from '../../../src/noyau/etat';
import { aiDriven, controlsCombatant, quiTientLaMain, siegesRequis, withActingSeat } from '../../../src/noyau/netOwnership';
import { fermerLeSiege, jetSurfaced, siegeDe, siegeDuCombattant, worldSeat } from '../../../src/noyau/sieges';
import type { OrdreDeCampagne } from '../../../src/noyau/tourDeCampagne/etat';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { resetDesFixes, setDesFixes } from '../../../src/engine/fixedDie';
import { blessuresPosees } from '../../../src/engine/characteristics';
import { campOf } from '../../../src/engine/relations';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { appliquerLIntentionDUnSiege, intentionAuJeu } from '../../../src/noyau/intentionsDeSiege';
import { applyMiscast } from '../../../src/noyau/combat/contrecoupDuSort';
import { franchirLeTour } from '../../../src/noyau/combat/passageDuTour';
import { attackEnv } from '../../../src/noyau/combat/environnement';
import { castSpell, ouvrirLIncantation } from '../../../src/noyau/combat/incantation';
import { zoneSousLeCurseur } from '../../../src/noyau/combat/poseDuSort';
import { crochetsDInvocation } from '../../../src/noyau/combat/crochets';
import { heldGroundStanceBlock, intoCrowdStanceBlock } from '../../../src/noyau/combat/defense';
import { finishCombatEnd } from '../../../src/noyau/combat/victoire';
import { openAttackCascade } from '../../../src/noyau/combat/attaque';
import { ev } from '../../../src/noyau/combatLog';
import { fenetreDAttaque } from '../../../src/noyau/fenetreDAttaque';
import { t } from '../../../src/i18n';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { appelDuGeste } from '../../../src/hote/elements';
import type { CatalogueDeLaPartie } from '../../../src/noyau/machinerieDuNoyau';
import { lignesDuJournal } from '../../../src/hote/ecran/ensemble';
import { zonesDuTour } from '../../../src/hote/ecran/tour';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { lignesDeLObjectif } from '../../../src/hote/objectif';
import { tenirLaBataille } from '../../../src/hote/bataillePartagee';
import { campEnVue } from '../../../src/hote/campDuCombattant';
import { terrainEnVue } from '../../../src/hote/projection';
import { jouerLIntentionRecue } from '../../../src/hote/geste';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../../../src/hote/partie';
import { jouerUnReglage } from '../../../src/hote/reglages';
import { choisirSansJoueur, jouerLesGestesAttendus, temoinDeLaRencontre } from '../../../src/hote/rencontre';
import { jouerLaPremiereRencontre, ouvrirLaRencontre, rendreLeRapport } from '../../../src/hote/tour';
import { REGLAGES } from '../contenu';
import { reglerLaPartie } from '../../../src/noyau/reglesDeLaPartie.testkit';
import { COMPOSITION } from '../livre';
import { JEU } from '../partie';
import { attabler, compagnieDe, sauver, secretDe, troisBandesFondees, TROIS_FACTIONS } from './bandes.testkit';
import { attaquerAuCroisement, draineLeTour, resoudreAuSiege } from '../../../src/tourAuSiege.testkit';
import { etapeTenue } from '../../../src/noyau/rompreLeContact.testkit';
import { reniementAPoser, reniementDu } from '../../../src/noyau/corruptionDue.testkit';
import { defenseEnCours } from '../../../src/noyau/combat/oppositionDuCoup';
import { idDeLaDefense, jouerLaDefense } from '../../../src/noyau/defenseReactive.testkit';
import { attaqueEnCours } from '../../../src/noyau/combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque, lancerLAttaque } from '../../../src/noyau/attaque.testkit';
import type { AttaqueDue } from '../../../src/noyau/pendings/attaque';
import type { CascadeStep, PendingCascade } from '../../../src/noyau/pendings/cascade';
import { oppositionEnCours } from '../../../src/noyau/oppositionAuSort.testkit';
import { idDeLIncantation, jeterLIncantation } from '../../../src/noyau/incantation.testkit';
import { incantationEnCours } from '../../../src/noyau/etapeDIncantation';
import { fixtureText } from '../../../src/i18n/fixtureText';
import { issueEnVue, pertesEnVue } from '../../../src/noyau/blocs';
import { enTexte } from '../../../src/lib/enTexte';
import { naitreLaTouche } from '../../../src/engine/modeDeCombat';

const QUAND = '2026-01-01T00:00:00.000Z';
const CATALOGUE = composerLeJeu(COMPOSITION);
const [MARC, ANNA, CARL, DORA, EMIL] = [0, 1, 2, 3, 4];
const SCENARIOS = REGLAGES.tour.scenarios!;

const parties: PartieAuGroupe[] = [];
afterEach(() => { for (const o of parties.splice(0)) o.partie.fermer(); });
const etat = (o: Pick<PartieAuGroupe, 'partie'>) => o.partie.etat();
const rouvrir = (save: SaveGame, jeu: typeof JEU = JEU): PartieDeLHote => {
  const lue = lireSave(exporterLaSauvegarde(save), null, CATALOGUE);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  const o = { ...rouvrirLaSauvegarde(lue, jeu, () => {}), lignes: 0, jour: null };
  parties.push(o);
  return o;
};
const auRepos = (o: PartieAuGroupe) => {
  draineLeTour(o, undefined, undefined, attaquerAuCroisement);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
};

/** Le monde des trois bandes fondées, chacune chez son joueur, et son secret. */
let fondees: SaveGame;
beforeAll(() => { fondees = troisBandesFondees(QUAND, neGarderQue); }, 240_000);

/** `save`, où nulle bande de joueur ne rompt au Test de déroute, où chacun tient soixante Blessures de plus, et où le premier de chacune connaît un Sort et sait le lancer. */
const avecUnSorcier = memoParIdentite((save: SaveGame): SaveGame => {
  const { party, compagnies } = save.data;
  const tenace = (h: Combatant): Combatant => {
    const porteur = { ...h, characteristics: { ...h.characteristics, sociabilite: 99 } };
    return { ...porteur, wounds: blessuresPosees(porteur, h.wounds.max + 60) };
  };
  const sorcier = (h: Combatant): Combatant => tenace({
    ...h, spells: ['flechette'], characteristics: { ...h.characteristics, intelligence: 95 }, talents: [...h.talents, { talentId: 'magie-mineure', times: 1 }],
    skills: [...h.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }],
  } as Combatant);
  return { ...save, data: { ...save.data,
    party: party.map((h, i) => (i ? tenace : sorcier)(h)),
    compagnies: compagnies.map((c) => (c.participant ? { ...c, reserve: c.reserve.map((m, i) => ({ ...m, heros: (i ? tenace : sorcier)(m.heros) })) } : c)),
  } };
});

/** `save`, où deux compagnies de l'IA, réduites à deux membres, sont les bandes de Dora et d'Emil, alliées d'Anna et de Carl. */
const aQuatre = (save: SaveGame): { monde: SaveGame; allies: [string, string] } => {
  const [dora, emil] = save.data.compagnies.filter((c) => c.pilotage && c.reserve.length > 1).map((c) => c.id);
  const factions: Record<string, [number, string]> = { [dora]: [DORA, TROIS_FACTIONS[ANNA]], [emil]: [EMIL, TROIS_FACTIONS[CARL]] };
  const compagnies = save.data.compagnies.map(({ pilotage, ...c }) => (factions[c.id] ? { ...c, participant: factions[c.id][0], faction: factions[c.id][1], reserve: c.reserve.slice(0, 2) } : { ...c, ...(pilotage ? { pilotage } : {}) }));
  return { monde: { ...save, data: { ...save.data, compagnies, participantsDeCampagne: [...save.data.participantsDeCampagne, { id: DORA, nom: 'Dora' }, { id: EMIL, nom: 'Emil' }] } } as SaveGame, allies: [dora, emil] };
};

/** Le monde `monde` à la table, chaque bande de joueur et chacune de `allies` à son siège. */
function aTable(monde: SaveGame, jeu: typeof JEU, allies: readonly string[]): PartieDeLHote {
  const o = rouvrir(monde, jeu);
  attabler(o);
  for (const siege of [ANNA, CARL]) o.partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [compagnieParId(etat(o), compagnieDe(etat(o), siege))!.participant!, siege] });
  for (const [i, c] of allies.entries()) o.partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [compagnieParId(etat(o), c)!.participant!, DORA + i] });
  return o;
}

/** Les rencontres déjà menées de chaque monde (`auCombat`). */
const rencontres = memoParIdentite((_monde: SaveGame) => new Map<string, { save: SaveGame; bandes: readonly string[] }>());
/** Le monde où les bandes des sièges `sieges`, et de leurs alliées `allies`, se rencontrent à la situation du scénario `id`, l'autre
 *  bande d'un joueur ailleurs ; une rencontre déjà menée se relit. */
function auCombat(id: string, sieges: readonly number[], monde: SaveGame = fondees, allies: readonly string[] = []) {
  const scenario = SCENARIOS.find((x) => x.id === id)!;
  const jeu = { ...JEU, reglageDuTour: { ...REGLAGES.tour, scenarios: [scenario], rencontres: 'resumees' as const } };
  const menees = rencontres(monde), cle = [id, ...sieges].join();
  const { save, bandes } = menees.get(cle) ?? menees.set(cle, menerAuCombat(scenario, jeu, sieges, monde, allies)).get(cle)!;
  return { o: aTable(save, jeu, allies), jeu, bandes };
}
function menerAuCombat(scenario: (typeof SCENARIOS)[number], jeu: typeof JEU, sieges: readonly number[], monde: SaveGame, allies: readonly string[]) {
  const o = aTable(monde, jeu, allies);
  const s = etat(o);
  const lieux = s.worldMap!.places;
  const route = s.worldMap!.routes.find((r) => [r.a.id, r.b.id].every((l) => lieux.find((p) => p.id === l)!.rapporte) && !r.when)!;
  const [ici, la] = [route.a.id, route.b.id];
  const ailleurs = lieux.filter((p) => p.id !== ici && p.id !== la);
  const enChemin = !scenario.situations.some((x) => x !== 'chemin' && x !== 'rentre');
  const [premier, second] = sieges.map((siege) => compagnieDe(s, siege));
  const deplacer = (compagnie: string, lieu: string) => ({ op: 'deplacerCompagnie', compagnie: { id: compagnie }, vers: { lieu: { id: lieu } } });
  const hors = [MARC, ANNA, CARL].map((siege) => compagnieDe(s, siege)).filter((c) => c !== premier && c !== second);
  if (etat(o).lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [
    deplacer(premier, ici), deplacer(second, enChemin ? la : ici), ...allies.map((c) => deplacer(c, ici)), ...hors.map((c, i) => deplacer(c, ailleurs[i].id)),
    { op: 'changerDeTenant', lieu: { lieu: { id: ici } }, tenant: scenario.situations.includes('tenu') ? { faction: { id: TROIS_FACTIONS[sieges[0]] } } : null },
  ] as unknown as GameOp[] } as Effect]) }).issue).toBe('appliquee');
  if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
  const sortir = (lieu: string) => ({ verbe: 'sortir', lieu });
  for (const c of etat(o).compagnies.filter((x) => !x.candidats)) {
    const ordre = !enChemin ? { verbe: 'tenir' } : c.id === second ? sortir(ici) : c.id === premier ? sortir(la) : { verbe: 'tenir' };
    etat(o).ordonner(c.id, ordre as OrdreDeCampagne);
  }
  resoudreAuSiege(o);
  auRepos(o);
  const [rencontre] = etat(o).tourDeCampagne!.rencontres;
  expect('camps' in rencontre && rencontre.camps.map((l) => [...l].sort()), 'prémisse : les bandes se battent').toEqual([premier, second].map((c, i) => [c, ...allies.slice(i, i + 1)].sort()));
  return { save: sauver(o, QUAND), bandes: [premier, second, ...allies] };
}

/** Ce que reçoit le siège `siege` de la bataille `d`, appliqué chez lui. */
const chez = (d: PartieAuGroupe, siege: number): Jeu => {
  const recu = JSON.parse(JSON.stringify(instantaneDeLaCoop(partieVueDuSiege(etat(d), siege)))) as Record<string, unknown>;
  return { ...etat(d), ...appliquerLInstantane(recu, { ...etat(d), net: { ...initialNet(), mode: 'invite', mySeat: siege, roomCode: 'ABC234' } }).etat };
};
const actif = (d: PartieAuGroupe): Combatant => {
  const b = etat(d).battle!;
  return b.combatants.find((c) => c.id === b.order[b.turn])!;
};

/** L'intention qu'attend la fenêtre qui tient la main sur `vue` : son geste attendu, le choix de qui n'a pas de préférence, ou
 *  sa sortie ; `null` : le siège de `vue` n'y peut rien. */
function intentionDeLaFenetre(vue: Jeu): Intention | null {
  const gestes = fenetreADessiner(vue)?.gestes.filter((g) => g.ouvert) ?? [];
  const attendu = gestes.find((g) => g.attendu);
  if (attendu) return appelDuGeste(attendu) as Intention;
  const fenetre = fenetreDuJeu(vue);
  const choix = fenetre && choisirSansJoueur(fenetre, vue);
  if (choix) return choix;
  if (fenetre?.cle === 'destin') return { type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] } as unknown as Intention;
  const sortie = gestes.find((g) => g.verbe === 'fenetreFermer' || g.verbe === 'fenetreValider') ?? gestes.find((g) => g.verbe === 'jetAnnuler');
  return sortie ? appelDuGeste(sortie) as Intention : null;
}

/** `a` et `b` sont-ils le même état, au refus près : le geste joué entre eux n'a rien fait ? */
const pareils = (a: Jeu, b: Jeu): boolean => (Object.keys(b) as (keyof Jeu)[]).every((k) => k === 'refus' || a[k] === b[k]);

/** Les tables de `vue` qui ont pour clé un id de `caches`, hors des sièges de chacun et des noms déjà vus. */
const tablesDeCaches = (vue: ReturnType<typeof etat>, caches: ReadonlySet<string>): string[] => {
  const chemins = (v: unknown, ici: string): string[] => (v && typeof v === 'object' ? Object.entries(v).flatMap(([cle, x]) => [...(caches.has(cle) ? [ici] : []), ...chemins(x, `${ici}.${cle}`)]) : []);
  // La scène, la campagne et la carte ne se recopient pas : aucune table par combattant n'y vit.
  const { net: { ownership: _sieges, ...net }, personnesVues: _noms, ...reste } = instantaneDeLaCoop({ ...vue, scene: null, campaignDoc: null, worldMap: null }) as unknown as Jeu;
  return chemins({ net, ...reste }, '');
};

/** `vue` dit-elle à son siège ce que `s` dit à l'hôte de la main et du quorum, et rien de l'étape d'un caché que sa sorte ? */
function fidele(s: Jeu, vue: ReturnType<typeof etat>): void {
  const main = quiTientLaMain(s);
  expect([quiTientLaMain(vue), siegesRequis(vue), main && main !== '*' ? siegeDe(vue, main) : main]).toEqual([main, siegesRequis(s), main && main !== '*' ? siegeDe(s, main) : main]);
  expect(vue.battle!.combatants.map((c) => siegeDe(vue, c.id)), 'chaque combattant garde son siège').toEqual(s.battle!.combatants.map((c) => siegeDe(s, c.id)));
  expect(vue.reperesDuJournal, 'chaque entrée du journal a son repère').toHaveLength(vue.journal.length);
  const caches = new Set(vue.battle!.combatants.filter((c) => !combattantEnVue(vue, c)).map((c) => c.id));
  expect(tablesDeCaches(vue, caches), 'aucune table par combattant ne nomme un caché').toEqual([]);
  for (const e of vue.pendingCascade?.participants ?? []) if (e.actorId && caches.has(e.actorId) && !e.groupOwner) expect(Object.keys(e).sort()).toEqual(['actorId', 'id', 'kind', 'label']);
  expect([vue.battle!.stances, vue.actorMove?.id, vue.actorAim?.fromId, vue.actorAoe?.casterId].filter((x) => typeof x === 'string' && caches.has(x))).toEqual([]);
}

/** Les gestes d'un joueur à son tour, sur sa vue, chacun une fois, contre l'adversaire en vue le plus proche, qui n'a plus de
 *  Blessures en dernier : son Sort à portée, une fois par bataille, un coup, une charge, un pas vers lui, un coup encore. */
const attaquerDeSaVue = (faits: Set<string>) => (vue: Jeu): Intention | null => {
  const b = vue.battle!;
  const a = b.combatants.find((c) => c.id === b.order[b.turn])!;
  const cibles = b.combatants.filter((c) => campOf(c) !== campOf(a) && c.pos && a.pos && !c.outOfRencontre && !c.dead && !hasCondition(c, 'inconscient'))
    .sort((x, y) => Number(y.wounds.current > 0) - Number(x.wounds.current > 0) || chebyshev(x.pos!, a.pos!) - chebyshev(y.pos!, a.pos!));
  const [cible] = cibles;
  if (!cible) return null;
  const uneFois = (quoi: string, intention: { type: string; args: unknown[] } | null) => {
    const cle = `${quoi === 'sort' ? '' : b.round}/${a.id}/${quoi}`;
    return intention && !faits.has(cle) && faits.add(cle) ? intention as Intention : null;
  };
  const clic = (pos: Pt, id: string | null, plus = {}) => ({ type: 'cliquerLaCase', args: [pos, id, { confirm: true, ...plus }] });
  const pas = (n: number) => uneFois(`pas ${n}`, chebyshev(a.pos!, cible.pos!) > n ? clic({ x: a.pos!.x + n * Math.sign(cible.pos!.x - a.pos!.x), y: a.pos!.y + Math.max(-n, Math.min(n, cible.pos!.y - a.pos!.y)) }, null) : null);
  const aPortee = a.spells?.includes('flechette') && !b.acted ? cibles.find((c) => chebyshev(c.pos!, a.pos!) <= 8) : undefined;
  return uneFois('sort', aPortee ? { type: 'incanterLeSort', args: [a.id, 'flechette', aPortee.id] } : null)
    ?? uneFois('coup', b.acted ? null : clic(cible.pos!, cible.id))
    ?? uneFois('charge', b.acted ? null : clic(cible.pos!, cible.id, { intentionId: 'charge' }))
    ?? pas(4) ?? pas(2)
    ?? uneFois('second coup', b.acted ? null : clic(cible.pos!, cible.id));
};

/** Joue la bataille `d` jusqu'à ce que `fin` soit vrai : l'hôte reprend les jetons, ceux du réseau compris (`relever`), puis chaque siège de `sieges` joue sur sa
 *  vue la fenêtre qui l'attend, joue le geste que `agir` donne à son tour, ou le finit, que nul autre ne finit ; chaque vue dit
 *  la main et le quorum de l'hôte, et ne dit d'un caché que son nom et la sorte de son étape. Rend les sièges qui ont fini un
 *  tour ; `faits`, les jets ouverts à chacun. */
function jouer(d: PartieAuGroupe, sieges: readonly number[], fin: () => boolean, recus: ResultatDeLAppel[] = [], agir: (vue: Jeu) => Intention | null = () => null, faits: Set<string> = new Set()): number[] {
  const menes = new Set<number>();
  let dernier = -1;
  const envoyer = (intention: Intention, siege: number) => {
    const r = d.partie.envoyer({ ...intention, siege } as Intention);
    recus.push(r);
    return r.issue === 'appliquee';
  };
  for (let n = 0; n < 600; n++) {
    let lu: Jeu | null = null;
    jouerLesGestesAttendus(d, [...recus.splice(0), d.partie.relever()], {}, (e) => {
      const fige = !!lu && pareils(lu, e);
      lu = e;
      for (const [jet, qui] of [['attaque', attaqueEnCours(e)?.attackerId], ['defense', defenseEnCours(e)?.defenderId], ['incantation', incantationEnCours(e)?.casterId]] as const) if (qui) faits.add(`${siegeDe(e, qui)}/${jet}`);
      return fige || fin() ? true : null;
    });
    if (fin()) return [...menes].sort();
    const avant = etat(d);
    if (fenetreDuJeu(avant)) {
      const { proprietaire } = fenetreDuJeu(avant)!;
      const rang = (k: number) => (proprietaire !== '*' && siegeDe(avant, proprietaire!) !== k ? 2 : Number(k <= dernier));
      const joue = [...sieges].sort((a, b) => rang(a) - rang(b) || a - b).some((siege) => {
        const vue = partieVueDuSiege(avant, siege);
        fidele(avant, vue);
        const intention = intentionDeLaFenetre({ ...vue, net: { ...vue.net, mySeat: siege } });
        if (intention === null || !envoyer(intention, siege) || etat(d) === avant) return false;
        expect(proprietaire === '*' || siegeDe(avant, proprietaire!) === siege, `le siège ${siege} joue la fenêtre de ${proprietaire}`).toBe(true);
        dernier = siege;
        return true;
      });
      if (!joue) throw new Error(`personne ne joue la fenêtre ${fenetreDuJeu(avant)!.cle}, étape ${JSON.stringify(fenetreDuJeu(avant)!.etape)}, à ${proprietaire}`);
      continue;
    }
    const siege = garanti(siegeDuCombattant(avant, actif(d)), actif(d).id, 'siège de l’actif au repos');
    for (const autre of [MARC, ANNA, CARL, DORA, EMIL].filter((x) => x !== siege)) expect(envoyer(FINIR, autre), `le siège ${autre} hors de son tour`).toBe(false);
    const vue = partieVueDuSiege(avant, siege);
    fidele(avant, vue);
    const geste = agir(vue);
    if (geste) {
      envoyer(geste, siege);
      continue;
    }
    expect(envoyer(FINIR, siege), `le siège ${siege} à son tour`).toBe(true);
    menes.add(siege);
  }
  throw new Error('la bataille ne finit pas');
}
const FINIR = { type: 'terminerLeTour', args: [] } as unknown as Intention;
const auRound = (d: PartieAuGroupe, round: number) => () => !etat(d).battle || etat(d).battle!.over !== null || etat(d).battle!.round >= round;
const membres = (s: EtatDeJeu, compagnie: string) => effectifDeLaCompagnie(s, compagnie).map((h) => ({ id: h.id, mort: h.dead ?? false, blessures: h.wounds.current, sac: (h.items ?? []).filter((i) => !i.capabilities?.isRations).map((i) => i.uid).sort() }));
/** Les ids des objets que le vainqueur emporte de l'écran de victoire de `s` : ceux des lignes qui ont un destinataire. */
const emportes = (s: Jeu & CatalogueDeLaPartie): Set<string> => {
  const { gear = [], destinataires } = s.pendingVictory!;
  return new Set(gear.filter((g) => destinataires[g.uid]).flatMap((g) => objetsDeLaLigne(s, g).map((i) => i.uid)));
};
/** La table passe la bataille `d` en Auto, à ses réglages. */
const passerEnAuto = (d: PartieAuGroupe): ResultatDeLAppel => jouerUnReglage(null, null, { type: 'preference', args: ['combat-cadence', 'auto'] }, d.partie)!;
/** Laisse à l'ordinateur la fin de la bataille `d`, où chacun du camp `vaincu` a une seule Blessure et nulle adresse, le dernier mort, l'autre camp touchant à chaque coup : l'hôte en Auto, qui répond aux fenêtres du monde, chaque siège d'un autre joueur fermé. */
const finirParLOrdinateur = (d: PartieAuGroupe, vaincu: 'groupe' | 'ennemis' = 'ennemis'): void => {
  const [mort] = etat(d).battle!.combatants.flatMap((c) => (campOf(c) === vaincu ? [c.id] : [])).slice(-1);
  const quiSeBat = (c: Combatant, cc: number): Combatant => ({ ...c, characteristics: { ...c.characteristics, 'capacite-de-combat': cc, agilite: cc } });
  changerLaPartie(d.partie, ({ battle }) => ({ battle: { ...battle!, combatants: battle!.combatants.map((c) => (campOf(c) !== vaincu ? quiSeBat(c, 99) : { ...quiSeBat(c, 1), skills: [], wounds: { ...c.wounds, current: c.id === mort ? 0 : Math.min(1, c.wounds.current) }, ...(c.id === mort && { dead: true }) })) } }));
  etat(d).poserLeReseau(Object.keys(etat(d).net.seatNames).map(Number).filter((k) => k !== MARC).reduce(fermerLeSiege, etat(d).net));
  jouer(d, [MARC], () => etat(d).battle!.over !== null, [passerEnAuto(d)]);
};
/** Ouvre la rencontre de `o`, jusqu'au repos. */
const ouvrirAuRepos = (o: PartieAuGroupe, jeu: typeof JEU) => {
  const d = ouvrirLaRencontre(o, jeu);
  jouerLesGestesAttendus(d, [d.lancement], {}, () => null);
  return d;
};

/** Les phrases du scénario de la bataille `s`, au rôle de chaque camp, le groupe d'abord. */
const phrasesDe = (s: Jeu): string[] => { const { groupe, ennemis } = s.battle!.scenario!.annonce; return [groupe!, ennemis!]; };

describe('la bataille entre deux joueurs', () => {
  sousLaCadence('manuel');

  it.each(['present', 'absent'] as const)('toute la bande de l’hôte morte, son vainqueur %s : l’écran de fin se dessine, la bataille se ferme, le butin est au vainqueur', (presence) => {
    const { o, jeu, bandes } = auCombat('combat-de-rue', [MARC, ANNA]);
    const s = etat(ouvrirAuRepos(o, jeu));
    const morts = effectifDeLaCompagnie(s, bandes[0]).map((h) => h.id);
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: {
      ...s, pendingRoundStart: null, pendingCascade: null, suspendedCascades: [], net: { ...s.net, presence: { ...s.net.presence, [ANNA]: presence } },
      battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (morts.includes(c.id) ? { ...c, dead: true, wounds: { ...c.wounds, current: 0 } } : c)) },
    } });
    finishCombatEnd(banc.getState, banc.setState, { groupe: 'defaite', ennemis: 'victoire' });
    const sacs = (bande: string) => effectifDeLaCompagnie(banc.getState(), bande).flatMap((h) => (h.items ?? []).map((i) => i.uid));
    const pris = emportes(banc.getState()), avant = bandes.map(sacs);
    expect(pris.size, 'prémisse : un butin').toBeGreaterThan(0);
    for (const siege of presence === 'present' ? [MARC, ANNA] : [MARC]) {
      const vue = partieVueDuSiege(banc.getState(), siege);
      expect([issueEnVue(vue), fenetreDuJeu(vue)?.cle], `la fin du siège ${siege}`).toEqual(siege === MARC ? ['defaite', 'defaite'] : ['victoire', 'victoire']);
      const intention = intentionAuJeu(banc.getState(), garanti(intentionDeLaFenetre({ ...vue, net: { ...vue.net, mySeat: siege } }), siege, 'sortie de son écran'));
      expect(appliquerLIntentionDUnSiege(banc.getState, siege, intention.type, intention.args)).toBe('appliquee');
    }
    expect(banc.getState().battle, 'la bataille se ferme').toBeNull();
    expect(sacs(bandes[0]), 'aux vaincus, ce que nul n’a pu porter').toEqual(avant[0].filter((uid) => !pris.has(uid)));
    expect(sacs(bandes[1]), 'le butin passe au vainqueur').toHaveLength(avant[1].length + pris.size);
  }, 240_000);

  it('du scénario, un siège ne reçoit ni ce qui est caché, ni la réserve adverse ; sa phrase est celle de son rôle', () => {
    const cache = auCombat(SCENARIOS.find((x) => x.objets?.ou === 'cache')!.id, [ANNA, CARL]);
    const avecCache = etat(ouvrirAuRepos(cache.o, cache.jeu));
    const { lots, aFouiller } = avecCache.battle!.scenario!.cache!;
    const caches = lots.flatMap(({ lot }) => lot.filter((i) => i.inside).map((i) => i.uid));
    expect(caches.length, 'prémisse : un coffre plein').toBeGreaterThan(0);
    for (const siege of [ANNA, CARL]) {
      const vue = partieVueDuSiege(avecCache, siege);
      expect(vue.battle!.scenario!.cache).toEqual({ lots: [], aFouiller });
      const brut = JSON.stringify(instantaneDeLaCoop(vue));
      expect(caches.filter((uid) => brut.includes(JSON.stringify(uid)))).toEqual([]);
    }
    const surprise = auCombat(SCENARIOS.find((x) => x.reserve)!.id, [ANNA, CARL]);
    const d = ouvrirAuRepos(surprise.o, surprise.jeu);
    const s = etat(d);
    const { reserve } = s.battle!.scenario!;
    const [{ compagnie, membres: enReserve }] = reserve!.compagnies;
    expect(enReserve.length, 'prémisse : une réserve').toBeGreaterThan(0);
    const phrases = phrasesDe(s);
    expect(phrases[0]).not.toBe(phrases[1]);
    for (const [rang, siege] of [ANNA, CARL].entries()) {
      const vue = partieVueDuSiege(s, siege);
      const sienne = surprise.bandes[rang] === compagnie;
      expect(vue.battle!.scenario!.reserve, `la réserve, au siège ${siege}`).toEqual(sienne ? reserve : undefined);
      const recu = JSON.stringify({ ...vue.battle, scenario: vue.battle!.scenario!.reserve });
      expect(enReserve.map((id) => recu.includes(JSON.stringify(id)))).toEqual(enReserve.map(() => sienne));
      expect(lignesDeLObjectif(vue).map((l) => l.detail).join()).toContain(phrases[rang]);
      expect(phrases.map((phrase) => JSON.stringify([vue.journal, vue.pendingCascade, vue.suspendedCascades]).includes(phrase)), `l’introduction du siège ${siege}`).toEqual(phrases.map((_, k) => k === rang));
    }
    finirParLOrdinateur(d);
    rendreLeRapport(surprise.o, d, etat(d).battle!.over!.groupe);
    for (const [rang, bande] of surprise.bandes.entries()) {
      const { journal } = compagnieParId(etat(surprise.o), bande)!.memoire!;
      expect(phrases.map((phrase) => JSON.stringify(journal).includes(phrase)), 'rendu au monde, chaque journal garde la sienne').toEqual(phrases.map((_, k) => k === rang));
    }
  }, 240_000);

  it('ses joueurs tous partis, la bataille attend leur délai de grâce : elle reprend au retour de l’un, ou au départ des deux', () => {
    const { o, jeu } = auCombat(SCENARIOS[0].id, [ANNA, CARL]);
    const d = ouvrirAuRepos(o, jeu);
    jouer(d, [ANNA, CARL], () => !fenetreDuJeu(etat(d)));
    const { net } = etat(d);
    const presents = (ici: readonly number[]): NetState => ({ ...net, presence: { ...net.presence, [ANNA]: ici.includes(ANNA) ? 'present' : 'absent', [CARL]: ici.includes(CARL) ? 'present' : 'absent' } });
    const passer = () => {
      const { battle } = etat(d);
      const etape = JSON.stringify([battle!.round, battle!.turn, battle!.log.length]);
      jouerLesGestesAttendus(d, [d.partie.relever()], {}, (e) => (e.battle?.round !== battle!.round ? true : null));
      return JSON.stringify([etat(d).battle?.round, etat(d).battle?.turn, etat(d).battle?.log.length]) !== etape;
    };
    const menant = siegeDuCombattant(etat(d), actif(d))!;
    const autre = menant === ANNA ? CARL : ANNA;
    etat(d).poserLeReseau(presents([]));
    expect(passer(), 'nul n’est là : elle attend').toBe(false);
    etat(d).poserLeReseau(presents([autre]));
    expect(passer(), 'l’un revient : l’ordinateur joue l’absent').toBe(true);
    etat(d).poserLeReseau(presents([]));
    passer();
    expect(passer(), 'nul n’est là : elle attend').toBe(false);
    etat(d).poserLeReseau(fermerLeSiege(etat(d).net, ANNA));
    expect(passer(), 'la grâce de l’un court encore').toBe(false);
    etat(d).poserLeReseau(fermerLeSiege(etat(d).net, CARL));
    expect(passer(), 'les deux sièges fermés').toBe(true);
  }, 240_000);

  it('ses joueurs absents à son ouverture, la rencontre se joue aux dés du monde jusqu’à son issue', () => {
    const { o, jeu } = auCombat(SCENARIOS[0].id, [ANNA, CARL]);
    const { net } = etat(o);
    etat(o).poserLeReseau({ ...net, presence: { ...net.presence, [ANNA]: 'absent', [CARL]: 'absent' } });
    expect(jouerLaPremiereRencontre(o, jeu, [[], []], { choisir: choisirSansJoueur }, []).combat.issue).not.toBe('impasse');
    expect(etat(o).tourDeCampagne!.rencontres).toEqual([]);
  }, 240_000);

  it.each(['affecterAuRoleABord', 'affecterALaStation'])('%s, en bataille : chacun les siens', (type) => {
    const { o, jeu, bandes } = auCombat(SCENARIOS[0].id, [ANNA, CARL]);
    const d = ouvrirAuRepos(o, jeu);
    const valeur = type === 'affecterAuRoleABord' ? 'vigie' : 'cale';
    const lire = (id: string) => { const c = etat(d).battle!.combatants.find((x) => x.id === id)!; return type === 'affecterAuRoleABord' ? c.shipRole : c.station; };
    const [deCarl] = effectifDeLaCompagnie(etat(d), bandes[1]);
    const donner = (siege: number) => { d.partie.envoyer({ type, args: [deCarl.id, valeur], siege } as unknown as Intention); return lire(deCarl.id); };
    expect([donner(MARC), donner(ANNA), donner(CARL)]).toEqual([undefined, undefined, valeur]);
  }, 240_000);

  it.each([['Anna contre Carl, l’hôte n’y est pas', [ANNA, CARL]], ['Marc contre Anna', [MARC, ANNA]]] as const)('%s : chacun mène sa bande, attaque, se défend et incante, le second part et revient, chacun reçoit sa fin, et chaque bande rentre au monde', (_nom, sieges) => {
    const { o, jeu, bandes } = auCombat('rencontre-fortuite', sieges, avecUnSorcier(fondees));
    const d = ouvrirAuRepos(o, jeu);
    const s = etat(d);
    const [premier, second] = sieges;
    const siens = bandes.map((b) => effectifDeLaCompagnie(s, b).map((h) => h.id));
    const sien = (c: Combatant) => sieges[siens.findIndex((ids) => ids.includes(c.id))];
    expect(s.battle!.combatants.map((c) => [siegeDuCombattant(s, c), aiDriven(s, c), jetSurfaced(s, c)])).toEqual(s.battle!.combatants.map((c) => [sien(c), false, true]));
    for (const c of s.battle!.combatants) expect([MARC, ANNA, CARL].filter((k) => withActingSeat(k, () => controlsCombatant(s, c)))).toEqual([sien(c)]);
    expect([siegesRequis(s), worldSeat(s)]).toEqual([[...sieges], premier]);

    const faits = new Set<string>();
    const attaquer = attaquerDeSaVue(new Set());
    const finie = () => etat(d).battle!.over !== null;
    jouer(d, sieges, () => finie() || sieges.every((k) => ['attaque', 'defense'].every((jet) => faits.has(`${k}/${jet}`)) && faits.has(`${k}/incantation`)) , [], attaquer, faits);
    expect([...faits], 'prémisse : chacun a attaqué, s’est défendu et a incanté').toEqual(expect.arrayContaining(sieges.flatMap((k) => ['attaque', 'defense', 'incantation'].map((jet) => `${k}/${jet}`))));
    expect(finie()).toBe(false);
    const { net, battle } = etat(d);
    etat(d).poserLeReseau({ ...net, presence: { ...net.presence, [second]: 'absent' } });
    jouer(d, [premier], () => finie() || etat(d).battle!.round > battle!.round, [], attaquer, faits);
    etat(d).poserLeReseau(net);
    if (!finie()) jouer(d, sieges, () => finie() || etat(d).battle!.round > battle!.round + 1, [], attaquer, faits);

    if (!finie()) finirParLOrdinateur(d, premier === MARC ? 'groupe' : 'ennemis');
    etat(d).poserLeReseau(net);
    jouer(d, sieges, () => fenetreDuJeu(etat(d))?.cle !== 'cascade');
    const issue = garanti(etat(d).battle!.over, 'over', 'issue de la bataille').groupe;
    const [vaincue, gagnante] = issue === 'victoire' ? [1, 0] : [0, 1];
    for (const [rang, siege] of sieges.entries()) {
      const vue = partieVueDuSiege(etat(d), siege);
      const gagne = rang === gagnante;
      expect([issueEnVue(vue) === 'victoire', !!vue.pendingVictory, fenetreDuJeu(vue)?.cle === 'victoire'], `la fin du siège ${siege}`).toEqual([gagne, gagne, gagne]);
      expect(siens[rang], 'ses pertes, jamais celles de l’autre').toEqual(expect.arrayContaining(pertesEnVue(vue).map((x) => x.heroId)));
      if (!gagne) expect(pertesEnVue(vue).length, 'le vaincu a des pertes').toBeGreaterThan(0);
      expect(siegesRequis(vue)).toEqual(siegesRequis(etat(d)));
    }
    const fermer = (rang: number) => d.partie.envoyer({ ...intentionDeLaFenetre((() => { const vue = partieVueDuSiege(etat(d), sieges[rang]); return { ...vue, net: { ...vue.net, mySeat: sieges[rang] } }; })())!, siege: sieges[rang] } as Intention);
    const { gear = [] } = etat(d).pendingVictory!;
    expect(gear.length, 'prémisse : un butin').toBeGreaterThan(0);
    const { destinataires } = etat(d).pendingVictory!;
    const depouilles = gear.map((g) => g.transfert?.porteur);
    const preneur = garanti(membres(etat(d), bandes[gagnante]).find((h) => !h.mort && h.id !== destinataires[gear[0].uid]), 'preneur', 'autre vainqueur vivant').id;
    for (const heros of [siens[vaincue][0], preneur]) d.partie.envoyer({ type: 'fenetreChoisir', args: ['victoire', 'ligne', gear[0].uid, heros], siege: sieges[vaincue] } as unknown as Intention);
    expect(etat(d).pendingVictory!.destinataires, 'le perdant ne se sert pas, ni ne sert').toEqual(destinataires);
    d.partie.envoyer({ type: 'fenetreChoisir', args: ['victoire', 'ligne', gear[0].uid, preneur], siege: sieges[gagnante] } as unknown as Intention);
    expect(etat(d).pendingVictory!.destinataires[gear[0].uid], 'le vainqueur choisit').toBe(preneur);
    const pris = emportes(etat(d));
    const restent = membres(etat(d), bandes[vaincue]).filter((h) => depouilles.includes(h.id)).flatMap((h) => h.sac).filter((uid) => !pris.has(uid));
    expect(fermer(vaincue).issue).toBe('appliquee');
    expect([!!etat(d).battle, !!etat(d).pendingVictory], 'le perdant ne ferme que son écran').toEqual([true, true]);
    expect(fenetreADessiner(partieVueDuSiege(etat(d), sieges[vaincue]))!.gestes.filter((g) => g.ouvert), 'il a fermé le sien').toEqual([]);
    jouer(d, [sieges[gagnante]], () => !etat(d).battle);

    const rendues = bandes.map((b) => membres(etat(d), b));
    const vuDeMarc = etat(o).explored;
    // Le nom d'un inconnu se tait à qui ne l'a jamais vu : une ligne se reconnaît sans ses noms.
    const dit = (e: EntreeDuJournal) => JSON.stringify(e.sorte === 'fait' ? e.fait : e, (cle, valeur) => (cle === 'nom' ? undefined : valeur));
    const deja = new Set([etat(o).journal, ...etat(o).compagnies.map((c) => c.memoire?.journal ?? [])].flat().map(dit));
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: etat(d) });
    runFlow(banc.getState, banc.setState, flowFromEffects([{ type: 'setFlag', flag: 'terrain-connu', value: true } as Effect]));
    const mort = { ...effectifDeLaCompagnie(etat(d), bandes[1])[0], pos: { x: 1, y: 1 } };
    crochetsDInvocation(banc.getState, banc.setState).onReconstitution({ op: 'scheduleRespawn', creature: { id: 'gobelin' }, delayDays: 3, cancelFlag: 'precautions' } as Extract<GameOp, { op: 'scheduleRespawn' }>, { echeance: { jours: 3 }, nombre: 1 }, mort, {} as OpsCtx);
    const ecrites: EntreeDuJournal[] = [];
    const sourd = bus.on(EVT.LIGNE_AU_JOURNAL, ({ entree }) => { ecrites.push(entree); });
    const phrases = phrasesDe(s);
    const { rapport } = rendreLeRapport(o, { ...d, partie: { ...d.partie, etat: banc.getState } }, issue);
    sourd();
    expect(etat(o).scheduledEffects.filter((e) => e.respawn).map((e) => e.participant), 'la reconstitution du mort est à sa bande').toEqual([compagnieParId(etat(o), bandes[1])!.participant]);
    const connu = (b: string) => (b === etat(o).compagnieDuGroupe ? etat(o).flags : compagnieParId(etat(o), b)!.flags)?.['terrain-connu'] ?? false;
    expect([...bandes, ...etat(o).compagnies.filter((c) => c.id === etat(o).compagnieDuGroupe).map((c) => c.id)].map(connu), 'le drapeau de la scène').toEqual([true, true, sieges.includes(MARC as never)]);
    for (const [rang, siege] of sieges.entries()) for (const autre of sieges.filter((x) => x !== siege)) expect(compagnieParId(etat(o), bandes[rang])!.flags?.[secretDe(autre)], 'le secret d’un autre').toBeUndefined();
    const captifs = etat(o).detenus.map((x) => x.heros.id);
    const saignent = new Set(bandes.flatMap((b) => effectifDeLaCompagnie(etat(d), b)).filter((h) => hasCondition(h, 'hemorragique')).map((h) => h.id));
    expect(rendues[vaincue].map((h) => h.id), 'les captifs sont des vaincus').toEqual(expect.arrayContaining(captifs));
    expect(bandes.map((b) => membres(etat(o), b)), 'chaque bande rentre, sans ses captifs ; le soir a rendu une Blessure à qui ne saigne pas')
      .toEqual(rendues.map((l) => l.filter((h) => !captifs.includes(h.id)).map((h) => ({ ...h, blessures: h.mort || saignent.has(h.id) ? expect.any(Number) : expect.toSatisfy((n: number) => n >= h.blessures) }))));
    const px = (b: string) => effectifDeLaCompagnie(etat(o), b).filter((h) => !h.dead && !h.gages).map((h) => h.xp ?? 0);
    expect(Math.min(...px(bandes[gagnante])), 'les PX de la victoire au vainqueur, ceux de la survie aux deux : CRB 076 l.129, l.137').toBeGreaterThan(Math.max(0, ...px(bandes[vaincue])));
    expect(rendues[vaincue].filter((h) => depouilles.includes(h.id)).flatMap((h) => h.sac), 'aux vaincus, ce que nul n’a pu porter').toEqual(restent);

    /** L'entrée vue du siège de rang `rang` : `groupe` pour les siens et ce qu'ils invoquent, `ennemis` pour ceux d'en face. Le rapport dit le camp vu du rang 0. */
    const vueDe = (rang: number, e: EntreeDuJournal): EntreeDuJournal => {
      if (e.sorte !== 'fait' || !['groupe', 'ennemis'].includes(e.fait.camp ?? '')) return e;
      const auPremier = siens.flat().includes(e.fait.cible) ? siens[0].includes(e.fait.cible) : e.fait.camp === 'groupe';
      return { ...e, fait: { ...e.fait, camp: auPremier === (rang === 0) ? 'groupe' : 'ennemis' } };
    };
    // Chaque siège lit le camp d'une ligne à son point de vue : une ligne de la bataille se reconnaît sans lui.
    const sansCamp = (e: EntreeDuJournal) => dit(e.sorte === 'fait' ? { ...e, fait: { ...e.fait, camp: 'neutre' } } : e);
    const joue = new Set(rapport.journal.map(sansCamp));
    const deLaBataille = (e: EntreeDuJournal) => joue.has(sansCamp(e));
    const transfert = (e: EntreeDuJournal) => (e.sorte === 'fait' && (e.fait.genre === 'possession' || e.fait.genre === 'argent') ? e.fait.cible : null);
    expect(JSON.stringify(rapport.journal), 'le journal dit chacun par son nom').not.toContain(JSON.stringify(t('vision.horsDeVue')));
    expect(new Set(rapport.journal.flatMap((e) => transfert(e) ?? [])).size, 'prémisse : le butin passe de l’un à l’autre').toBeGreaterThan(1);
    auRepos(o);
    const lisibles = (siege: number, compagnie: string) => new Set((siege === MARC ? etat(o).journal : compagnieParId(etat(o), compagnie)!.memoire!.journal).filter((e) => !e.ailleurs).map(dit));
    for (const [rang, siege] of sieges.entries()) {
      const lues = lisibles(siege, bandes[rang]);
      expect(rapport.journal.filter((e) => e.sorte !== 'narration' && transfert(e) === null).map((e) => dit(vueDe(rang, e))).filter((l) => !lues.has(l)), `les lignes de sa bataille, au siège ${siege}, la nuit passée`).toEqual([]);
      expect(phrases.map((phrase) => [...lues].some((l) => l.includes(phrase))), `la phrase de son rôle, au siège ${siege}`).toEqual(phrases.map((phrase) => phrase === phrases[rang]));
      const memoire = siege === MARC ? { journal: ecrites, explored: etat(o).explored } : compagnieParId(etat(o), bandes[rang])!.memoire!;
      const cibles = memoire.journal.filter((e) => !deja.has(dit(e)) && deLaBataille(e)).flatMap((e) => transfert(e) ?? []);
      expect(cibles.length, `le siège ${siege} a ses transferts`).toBeGreaterThan(0);
      expect(siens[rang], `le journal du siège ${siege} : ses seuls transferts`).toEqual(expect.arrayContaining(cibles));
      expect(Object.keys(memoire.explored), `ce que la bande du siège ${siege} a vu du terrain`).toContain(s.scene!.id);
    }
    if (!sieges.includes(MARC as never)) {
      expect([ecrites.filter((e) => deLaBataille(e) && !deja.has(dit(e))), etat(o).explored], 'rien de la bataille des autres à Marc').toEqual([[], vuDeMarc]);
    }
  }, 240_000);

  it.each([['Anna contre Carl', [ANNA, CARL]], ['Marc contre Anna', [MARC, ANNA]]] as const)('%s : chaque siège reçoit la bataille par les yeux de sa bande, ni case, ni fiche, ni nom de qui elle ne voit pas, ni secret d’un autre', (_nom, sieges) => {
    const { o, jeu, bandes } = auCombat(SCENARIOS[0].id, sieges);
    for (const siege of [MARC, ANNA, CARL]) expect(JSON.stringify(etat(o)), 'prémisse : le monde tient chaque secret').toContain(secretDe(siege));
    const d = ouvrirAuRepos(o, jeu);
    const s = etat(d);
    for (const [rang, siege] of sieges.entries()) {
      const vue = chez(d, siege);
      const brut = JSON.stringify(instantaneDeLaCoop(partieVueDuSiege(s, siege)));
      expect(vue.party.map((h) => h.id)).toEqual(effectifDeLaCompagnie(s, bandes[rang]).map((h) => h.id));
      const autres = effectifDeLaCompagnie(s, bandes[1 - rang]);
      expect(autres.length).toBeGreaterThan(0);
      expect(vue.battle!.combatants.filter((c) => campEnVue(vue, c) === 'groupe').map((c) => c.id).sort(), 'les siens au camp des siens').toEqual(vue.party.map((h) => h.id).sort());
      for (const c of vue.battle!.combatants) {
        // L'instantané part sans les passifs projetés, que l'invité reprojette (`snapshotSave`).
        const { passifsProjetes: _derives, ...vrai } = s.battle!.combatants.find((x) => x.id === c.id)!;
        if (!autres.some((h) => h.id === c.id)) { expect(c).toEqual(JSON.parse(JSON.stringify(vrai))); continue; }
        expect([c.pos, c.weapons, c.skills, c.talents, c.items], `${vrai.label} derrière les murs`).toEqual([undefined, [], [], [], undefined]);
        expect(brut).not.toContain(JSON.stringify(vrai.label));
        expect(brut).not.toContain(JSON.stringify(vrai.weapons[0]));
      }
      for (const autre of [MARC, ANNA, CARL].filter((x) => x !== siege)) expect(brut).not.toContain(secretDe(autre));
    }
  }, 240_000);

  it('qui agit hors de la vue d’un siège n’y a pas de nom, au journal comme ailleurs', () => {
    const sieges = [ANNA, CARL];
    const { o, jeu } = auCombat(SCENARIOS[0].id, sieges);
    const d = ouvrirAuRepos(o, jeu);
    const inconnus = () => sieges.flatMap((siege) => {
      const vue = partieVueDuSiege(etat(d), siege);
      const dits = JSON.stringify([etat(d).battle!.log, etat(d).journal]);
      return vue.battle!.combatants.filter((c) => c.label === t('vision.horsDeVue')).flatMap((c) => {
        const nom = JSON.stringify(etat(d).battle!.combatants.find((x) => x.id === c.id)!.label);
        return dits.includes(nom) ? [{ siege, nom }] : [];
      });
    });
    jouer(d, sieges, () => inconnus().length > 0, [], attaquerDeSaVue(new Set()));
    for (const { siege, nom } of inconnus()) expect(JSON.stringify(instantaneDeLaCoop(partieVueDuSiege(etat(d), siege))), `${nom} agit hors de la vue du siège ${siege}`).not.toContain(nom);
  }, 240_000);

  it('au contact, un adversaire en vue se reçoit entier, celui d’un autre pan de mur non', () => {
    const { o, jeu } = auCombat('combat-de-rue', [ANNA, CARL]);
    const d = ouvrirAuRepos(o, jeu);
    const tous = etat(d).battle!.combatants.length;
    for (const siege of [ANNA, CARL]) {
      const vue = chez(d, siege);
      const enVue = vue.battle!.combatants.filter((c) => c.pos);
      expect(vue.battle!.combatants, 'prémisse : l’un des adversaires en vue, un autre non').toHaveLength(tous);
      expect(enVue.length > vue.party.length && enVue.length < tous).toBe(true);
      expect(enVue.map((c) => c.id), 'les siens').toEqual(expect.arrayContaining(vue.party.map((h) => h.id)));
      for (const c of enVue) expect(combattantEnVue(vue, c)).toBe(true);
      const adverses = enVue.filter((c) => siegeDuCombattant(etat(d), c) !== siege).map((c) => c.id);
      expect(vue.compagnies.filter((c) => c.id !== vue.compagnieDuGroupe).flatMap((c) => c.reserve.map((m) => m.heros.id)).sort(), 'd’une autre bande, ses membres en vue').toEqual([...adverses].sort());
      const tons = zonesDuTour(vue, { round: 1, tour: null, tours: 8, actif: null }, null)['combat.ordre'].filter((x) => x.type === 'entite').map((x) => [x.id.split('/')[1], x.ton]);
      expect(tons.filter(([, ton]) => ton === 'echec').map(([id]) => id).sort(), 'les adversaires de ce siège').toEqual(vue.battle!.order.filter((id) => !vue.party.some((h) => h.id === id)).sort());
      const [mort] = vue.party;
      const evenement = ev('mort', { sorte: 'fait', fait: { genre: 'mort', cible: mort.id } } as never, undefined, mort.id);
      expect(lignesDuJournal(vue, 0, [{ de: 'combat', evenement, heure: 0 }], 0).lignes.map((l) => l.ton), 'la mort d’un des siens').toEqual(['echec']);
      const [{ pos: vu }] = enVue.filter((c) => adverses.includes(c.id));
      const { pos: cachee } = etat(d).battle!.combatants.find((c) => !vue.battle!.combatants.find((x) => x.id === c.id)!.pos)!;
      expect(partieVueDuSiege({ ...etat(d), actorMove: { id: adverses[0], path: [cachee!, vu!] } }, siege).actorMove, 'son pas, aux cases vues').toEqual({ id: adverses[0], path: [vu] });
    }
  }, 240_000);

  /** La bataille au premier tour de Carl, au camp adverse, et l'une des Peaux-Vertes d'Anna. */
  let auTourDeCarl: { s: Jeu; carl: string; cible: string } | null = null;
  const jusquACarl = () => {
    const { o, jeu, bandes } = auCombat(SCENARIOS[0].id, [ANNA, CARL]);
    const d = ouvrirAuRepos(o, jeu);
    jouer(d, [ANNA, CARL], () => !fenetreDuJeu(etat(d)) && siegeDuCombattant(etat(d), actif(d)) === CARL);
    return { s: etat(d), carl: actif(d).id, cible: effectifDeLaCompagnie(etat(d), bandes[0])[0].id };
  };

  it('de qui il ne voit pas, un siège ne reçoit ni geste, ni visée, ni posture, ni pas ; ni membre absent, ni graine ; sa lumière, sans porteur', () => {
    const { s, carl, cible } = auTourDeCarl ??= jusquACarl();
    const deCarl = s.battle!.combatants.filter((c) => siegeDuCombattant(s, c) === CARL && c.id !== carl);
    const [absent] = deCarl;
    const sauf = (l: readonly string[] | undefined) => l?.filter((id) => id !== absent.id) ?? [];
    const { order, baseOrder, bandes } = s.battle!;
    const sans = { order: sauf(order), baseOrder: sauf(baseOrder), bandes: { ...bandes, ennemis: { ...bandes!.ennemis!, effectif: sauf(bandes!.ennemis!.effectif) } } };
    const torche = [{ source: { kind: 'trapping', id: 'torche' }, label: 'torche', bonuses: [], light: { radiusM: 200 }, remainingRounds: null }] as unknown as Combatant['activeEffects'];
    const geste = { ...s.battle!, action: 'incantation', selectedSpellId: 'flechette', selectedAttack: 'arc', tourEnCours: { cle: '1/0', armements: 0 }, stances: { [carl]: { immobile: true } } } as unknown as NonNullable<Jeu['battle']>;
    const arme: Jeu & CatalogueDeLaPartie = {
      ...s, catalogue: CATALOGUE, actorAim: { fromId: cible, toId: carl, kind: 'tir' as const }, actorAoe: { casterId: carl, cases: [{ x: 1, y: 1 }] }, actorMove: { id: carl, path: [{ x: 1, y: 1 }] }, preemptAiming: carl,
      facing: { [carl]: 'N', [cible]: 'S' },
      battle: { ...geste, ...sans, log: s.battle!.log.filter((e) => e.actorId !== absent.id) as unknown as NonNullable<Jeu['battle']>['log'], combatants: s.battle!.combatants.filter((c) => c.id !== absent.id).map((c) => (c.id === carl ? { ...c, activeEffects: torche } : c)) },
    };
    const lus = (vue: Jeu) => [vue.facing[carl] ?? null, vue.actorAim, vue.actorAoe, vue.actorMove, vue.preemptAiming, vue.battle!.action, vue.battle!.selectedSpellId, vue.battle!.selectedAttack ?? null, vue.battle!.tourEnCours ?? null, vue.battle!.stances];
    const vue = partieVueDuSiege(arme, ANNA);
    expect(combattantEnVue(vue, vue.battle!.combatants.find((c) => c.id === carl)!), 'prémisse : Anna ne voit pas Carl').toBe(false);
    expect(lus(vue)).toEqual([null, null, null, null, null, null, null, null, null, {}]);
    expect(lus(partieVueDuSiege(arme, CARL)), 'les siens, sauf la visée de qui il ne voit pas').toEqual(lus(arme).map((x, i) => (i === 1 ? null : x)));
    expect(vue.battle!.lumieres?.map((l) => Object.keys(l).filter((k) => /id|porteur/i.test(k)))).toEqual([[]]);
    expect(JSON.stringify(vue.battle!.lumieres)).not.toContain(carl);
    const { scene: _terrain, worldMap: _carte, ...recu } = instantaneDeLaCoop(vue);
    const chemins = (v: unknown, ici = ''): string[] => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [...(k === absent.id ? [`${ici}.${k}`] : []), ...chemins(x, `${ici}.${k}`)]) : v === absent.id || v === absent.label ? [ici] : []);
    expect(chemins(recu), 'un membre resté hors de la bataille').toEqual([]);
    for (const c of vue.compagnies.filter((x) => x.id !== vue.compagnieDuGroupe)) {
      expect(c.reserve).toEqual([]);
      expect(['id', 'label', 'position', 'reserve', 'faction', 'participant', 'pilotage', 'candidats']).toEqual(expect.arrayContaining(Object.keys(c)));
    }
    const graines = (v: unknown, cle = ''): string[] => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => graines(x, `${cle}.${k}`)) : /(graine|tirage|rng)[^.]*$/i.test(cle) && v ? [`${cle}=${enTexte(v)}`] : []);
    expect(graines({ tour: s.tourDeCampagne, suite: s.suiteDesBrouillons }).length, 'prémisse : l’hôte a ses graines').toBeGreaterThan(0);
    expect(graines({ ...recu, campaignDoc: null }), 'hors des scènes du paquet, dont les maisons portent celle de leur dessin').toEqual([]);
  }, 240_000);

  it('d’un coup porté à qui il ne voit pas, un siège ne reçoit ni la cible, ni l’aperçu', () => {
    const { s, carl, cible: tireur } = auTourDeCarl ??= jusquACarl();
    const etape = { id: 'coup', kind: 'jetDAttaque', label: fixtureText('Attaque'), actorId: tireur, meta: { coup: { attackerId: tireur, targetId: carl, location: null, result: null } } } as unknown as CascadeStep;
    const vise: Jeu & CatalogueDeLaPartie = {
      ...s, catalogue: CATALOGUE, pendingCascade: { title: fixtureText('Attaque'), purpose: 'combat', participants: [etape], cursor: 0 } as unknown as PendingCascade,
      battle: { ...s.battle!, order: [tireur], turn: 0, preview: { kind: 'attaque', targetId: carl } as unknown as NonNullable<Jeu['battle']>['preview'] },
    };
    const lus = (siege: number) => { const v = partieVueDuSiege(vise, siege); return [v.battle!.preview, v.pendingCascade!.participants]; };
    expect(lus(ANNA)).toEqual([null, [{ id: 'coup', kind: 'jetDAttaque', label: etape.label, actorId: tireur }]]);
  }, 240_000);

  it.each([['victoire', ANNA, CARL], ['defaite', CARL, ANNA]] as const)('issue %s, son vainqueur coupé à cet instant : son écran et son butin l’attendent ; d’une bande de l’IA, ni butin ni id forgé', (issue, gagnant, perdant) => {
    const { s } = auTourDeCarl ??= jusquACarl();
    const { net } = s;
    const battus = { ...s.battle!, combatants: s.battle!.combatants.map((c) => (siegeDuCombattant(s, c) === perdant ? { ...c, dead: true } : c)) };
    const tombes = { ...s, catalogue: CATALOGUE, battle: battus };
    expect([tombes, partieVueDuSiege(tombes, ANNA), partieVueDuSiege(tombes, CARL)].map(siegesRequis), 'une bande tombée n’est plus attendue, chez personne').toEqual([[gagnant], [gagnant], [gagnant]]);
    const clore = (plus: Partial<Jeu>) => {
      const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { ...s, pendingCascade: null, battle: battus, ...plus } });
      const avant = banc.getState().prochainId;
      finishCombatEnd(banc.getState, banc.setState, { groupe: issue, ennemis: issue === 'victoire' ? 'defaite' : 'victoire' });
      return { fin: banc.getState(), forges: banc.getState().prochainId - avant };
    };
    const { fin, forges } = clore({ net: { ...net, presence: { ...net.presence, [gagnant]: 'absent' } } });
    expect(forges).toBeGreaterThan(0);
    const siens = s.battle!.combatants.filter((c) => siegeDuCombattant(s, c) === gagnant).map((c) => c.id);
    expect(siens).toEqual(expect.arrayContaining(Object.values(fin.pendingVictory!.destinataires)));
    const destinees = Object.keys(fin.pendingVictory!.destinataires);
    expect(destinees.length, 'le butin réparti d’avance').toBeGreaterThan(0);
    expect(fin.pendingVictory!.gear!.map((g) => g.uid)).toEqual(expect.arrayContaining(destinees));
    const revenue = partieVueDuSiege({ ...fin, net }, gagnant);
    expect([issueEnVue(revenue), revenue.pendingVictory?.gear?.length]).toEqual(['victoire', fin.pendingVictory!.gear!.length]);
    const alIA = clore({ compagnies: s.compagnies.map(({ participant: _p, ...c }) => ({ ...c, pilotage: { profil: 'bande', dernierTour: 0 } }) as (typeof s.compagnies)[number]) });
    expect([alIA.forges, alIA.fin.pendingVictory?.gear]).toEqual([0, undefined]);
  }, 240_000);

  it('le bilan de la rencontre dit la sortie de chaque engagé, à l’un et l’autre camp', () => {
    const { s, carl, cible } = auTourDeCarl ??= jusquACarl();
    const temoin = temoinDeLaRencontre(s);
    const combatants = s.battle!.combatants.map((c) => (c.id === carl || c.id === cible ? { ...c, exitReason: 'reddition' as const } : c));
    expect(temoin({ ...s, battle: { ...s.battle!, over: { groupe: 'victoire' }, combatants } })).toBeNull();
    expect(temoin({ ...s, battle: null })!.sorties).toEqual({ [carl]: 'reddition', [cible]: 'reddition' });
  }, 240_000);

  it('deux contre deux, quatre joueurs : l’un part, l’ordinateur ne joue que la sienne ; revenu, il la reprend', () => {
    const { monde, allies } = aQuatre(fondees);
    const { o, jeu, bandes } = auCombat(SCENARIOS[0].id, [ANNA, CARL], monde, allies);
    const d = ouvrirAuRepos(o, jeu);
    const tous = [ANNA, CARL, DORA, EMIL];
    const aLIA = () => etat(d).battle!.combatants.filter((c) => aiDriven(etat(d), c)).map((c) => c.id).sort();
    expect(new Set(etat(d).battle!.combatants.map((c) => siegeDuCombattant(etat(d), c)))).toEqual(new Set(tous));
    expect(siegesRequis(etat(d))).toEqual(tous);
    expect(jouer(d, tous, auRound(d, 2))).toEqual(tous);
    const terrain = terrainEnVue(etat(d));
    etat(o);
    expect(terrainEnVue(etat(d)), 'lire une autre partie ne rebâtit pas le terrain').toBe(terrain);
    const { net } = etat(d);
    etat(d).poserLeReseau({ ...net, presence: { ...net.presence, [EMIL]: 'absent' } });
    expect(aLIA()).toEqual(effectifDeLaCompagnie(etat(d), bandes[3]).map((h) => h.id).sort());
    expect(jouer(d, [ANNA, CARL, DORA], auRound(d, 3))).toEqual([ANNA, CARL, DORA]);
    etat(d).poserLeReseau(net);
    expect(aLIA()).toEqual([]);
    expect(jouer(d, tous, auRound(d, 4))).toContain(EMIL);

    const bataille = tenirLaBataille({ derivee: { ...d, lignes: 0, jour: null }, recus: [], net, changee: () => {}, finie: () => { throw new Error('la bataille se joue encore'); } });
    expect(bataille.joueurs().sort(), 'chacun joue la sienne, alliés compris').toEqual(tous);
    const finis = new Set<number>();
    for (let n = 0; n < 40 && finis.size < tous.length; n++) {
      jouer(d, tous, () => !fenetreDuJeu(etat(d)) && etat(d).battle!.order.length > 0);
      const siege = siegeDuCombattant(etat(d), actif(d))!, { turn } = etat(d).battle!;
      for (const autre of tous.filter((x) => x !== siege)) {
        bataille.jouer(autre, FINIR.type, []);
        expect(etat(d).battle!.turn, `le siège ${autre} ne finit pas le tour du siège ${siege}`).toBe(turn);
      }
      expect(bataille.jouer(siege, FINIR.type, [])).toBeNull();
      finis.add(siege);
    }
    expect([...finis].sort(), 'chaque siège finit les siens').toEqual(tous);
  }, 240_000);

  it.each(SCENARIOS.map((x) => x.id))('%s entre deux joueurs : chacun joue ses tours', (id) => {
    const { o, jeu } = auCombat(id, [ANNA, CARL]);
    const d = ouvrirAuRepos(o, jeu);
    const menes = new Set<number>();
    const finis = jouer(d, [ANNA, CARL], () => menes.size === 2, [], (vue) => { menes.add(siegeDuCombattant(vue, vue.battle!.combatants.find((c) => c.id === vue.battle!.order[vue.battle!.turn])!)!); return null; });
    expect(finis.length).toBeGreaterThan(0);
    expect([...menes].sort()).toEqual([ANNA, CARL]);
    expect(etat(d).battle!.combatants.filter((c) => c.camp !== 'neutre' && aiDriven(etat(d), c))).toEqual([]);
    const vc = etat(d).battle!.victoryCondition;
    const arrivees = vc?.type === 'reachZone' ? vc.arrivees.map((a) => a.camp) : [];
    const buts = (siege: number) => terrainEnVue(chez(d, siege))!.buts.map((b) => b.camp).filter((camp, i) => camp && i < arrivees.length);
    expect(buts(ANNA), 'le but du groupe est le sien').toEqual(arrivees);
    expect(buts(CARL), 'au camp adverse, c’est celui de l’autre').toEqual(arrivees.map((camp) => (camp === 'groupe' ? 'ennemis' : 'groupe')));
  }, 240_000);

  it('l’hôte en Auto, l’ordinateur joue sa bande, jamais celle d’un autre joueur, qui garde ses jets', () => {
    const { o, jeu } = auCombat(SCENARIOS[0].id, [MARC, ANNA]);
    const d = ouvrirAuRepos(o, jeu);
    const recus = [passerEnAuto(d)];
    const s = etat(d);
    for (const c of s.battle!.combatants) {
      const siege = garanti(siegeDuCombattant(s, c), c.id, 'siège du combattant');
      expect(aiDriven(s, c), c.label).toBe(siege === MARC);
    }
    expect(jouer(d, [ANNA], auRound(d, 3), recus), 'Anna seule finit des tours').toEqual([ANNA]);
  }, 240_000);

  const PARTIR: Record<string, (net: NetState) => NetState> = {
    'perdu de vue': (net) => ({ ...net, presence: { ...net.presence, [CARL]: 'absent' } }),
    'parti de la table': (net) => fermerLeSiege(net, CARL),
  };
  it.each(Object.keys(PARTIR))('Carl %s à son jet puis en pleine bataille : l’ordinateur joue sa bande, Anna continue ; revenu, Carl la reprend', (cas) => {
    const { o, jeu, bandes } = auCombat('rencontre-fortuite', [ANNA, CARL], avecUnSorcier(fondees));
    const d = ouvrirAuRepos(o, jeu);
    const revenir = () => {
      const { net } = etat(d);
      etat(d).poserLeReseau({ ...net, presence: { ...net.presence, [CARL]: 'present' }, seatNames: { ...net.seatNames, [CARL]: 'Carl' } });
      d.partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [participant, CARL] });
    };
    const participant = compagnieParId(etat(d), bandes[1])!.participant!;
    const attenduDeCarl = () => { const id = fenetreDuJeu(etat(d))?.proprietaire; return !!id && effectifDeLaCompagnie(etat(d), bandes[1]).some((h) => h.id === id); };
    jouer(d, [ANNA, CARL], attenduDeCarl, [], attaquerDeSaVue(new Set()));
    const jet = etat(d), vue = partieVueDuSiege(jet, CARL);
    const lancer = garanti(intentionDeLaFenetre({ ...vue, net: { ...vue.net, mySeat: CARL } }), 'jet', 'geste de Carl à son jet');
    for (const siege of [MARC, ANNA]) d.partie.envoyer({ ...lancer, siege } as Intention);
    expect(pareils(jet, etat(d)), 'nul autre siège ne lance le dé de Carl').toBe(true);
    etat(d).poserLeReseau(PARTIR[cas](etat(d).net));
    jouerLesGestesAttendus(d, [d.partie.relever()], {}, () => null);
    expect(attenduDeCarl()).toBe(false);
    revenir();
    jouer(d, [ANNA, CARL], () => !fenetreDuJeu(etat(d)) && siegeDuCombattant(etat(d), actif(d)) === ANNA);
    const aLIA = () => etat(d).battle!.combatants.filter((c) => aiDriven(etat(d), c)).map((c) => c.id).sort();
    const deCarl = effectifDeLaCompagnie(etat(d), bandes[1]).map((h) => h.id).sort();
    expect(aLIA()).toEqual([]);
    const { round } = etat(d).battle!;
    etat(d).poserLeReseau(PARTIR[cas](etat(d).net));
    expect(aLIA()).toEqual(deCarl);
    expect(jouer(d, [ANNA], auRound(d, round + 2))).toEqual([ANNA]);
    revenir();
    expect(aLIA()).toEqual([]);
    expect(jouer(d, [ANNA, CARL], auRound(d, round + 4))).toEqual([ANNA, CARL]);
  }, 240_000);

  /** Ce tour au banc, Carl `presence` à la table, un arc et une épée en main à six cases de cette Peau-Verte. */
  function carlALAttaque(presence: 'present' | 'absent') {
    const { s, carl, cible } = auTourDeCarl ??= jusquACarl();
    const arme = (uid: string, type: 'distance' | 'melee', plus: object) => ({ label: uid, uid, type, damage: { plusBF: false, flat: 8 }, qualities: [], ...plus });
    const armes = [arme('arc', 'distance', { range: 60 }), arme('epee', 'melee', { hand: 'main', hands: 1 })] as unknown as Combatant['weapons'];
    const scene = { ...s.scene!, layers: [{ z: 0, tiles: new Array(s.scene!.dimensions.w * s.scene!.dimensions.h).fill('herbe') }], walls: [], edges: [], entities: [] } as unknown as Jeu['scene'];
    const banc = ouvrirLeBanc({
      catalogue: CATALOGUE,
      etat: {
        ...s, scene, pendingCascade: null, net: { ...s.net, presence: { ...s.net.presence, [CARL]: presence } },
        battle: {
          ...s.battle!, acted: false, movementUsed: 0,
          combatants: s.battle!.combatants.map((c) => (c.id === carl ? { ...c, pos: { x: 2, y: 5 }, weapons: armes } : c.id === cible ? { ...c, pos: { x: 8, y: 5 } } : { ...c, pos: undefined })),
        },
      },
    });
    const de = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const attaquer = (pa: object) => openAttackCascade(banc.getState, banc.setState, { attackerId: carl, targetId: cible, location: null, result: null, ...pa } as AttaqueDue, fixtureText('Attaque'), 'action/attaquer');
    return { banc, carl, cible, de, attaquer };
  }

  /** Le banc de Carl au contact de cette Peau-Verte, et la seconde à côté : la fenêtre que `ouvrir` y pose, à lui. */
  const FENETRES_DE_CARL: Record<string, (x: ReturnType<typeof carlALAttaque>) => void> = {
    'défense': ({ banc, carl, cible }) => frapper(banc, cible, carl, 8),
    'Destin': ({ banc, carl, cible }) => {
      changer(banc, carl, { fate: 2, talents: [], skills: [] });
      frapper(banc, cible, carl, 200);
      jouerLaDefense(banc.getState);
    },
    'reniement': ({ banc, carl }) => banc.setState({ ...reniementAPoser(carl) }),
    'sort à cibles': ({ banc, carl, cible }) => {
      for (const c of banc.getState().battle!.combatants) changer(banc, c.id, { skills: [] });
      incanter(banc, carl, cible, 'flechette');
      banc.getState().jetRegler('cascade', 'carte', 'cibles', idDeLIncantation(banc.getState()));
      expect(incantationEnCours(banc.getState())?.pickingTargets).toBe(true);
    },
    'opposition au sort d’Anna': ({ banc, carl, cible }) => {
      incanter(banc, cible, carl, 'charme-changeant');
      withActingSeat(ANNA, () => banc.getState().jetValider('cascade'));
      for (let n = 0; n < 9 && !oppositionEnCours(banc.getState()); n++) avanceEtapeCascade(banc.getState);
      expect(oppositionEnCours(banc.getState())?.participants?.map((p) => [p.id, !!p.result])).toEqual([[carl, false]]);
    },
    'balayage': ({ banc, carl, cible }) => {
      reglerLaPartie('combat-frappe-mortelle', true);
      changer(banc, carl, { characteristics: { ...de0(banc, carl).characteristics, 'capacite-de-combat': 80 } });
      changer(banc, cible, { fate: 0, skills: [], characteristics: { ...de0(banc, cible).characteristics, 'capacite-de-combat': 1, agilite: 1 } });
      frapper(banc, carl, cible, 200);
      withActingSeat(ANNA, () => { banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState())); banc.getState().jetImposerLeResultat('cascade', 100, idDeLaDefense(banc.getState())); banc.getState().jetValider('cascade'); });
      for (let n = 0; n < 20 && fenetreDuJeu(banc.getState())?.cle !== 'frappeMortelle'; n++) avanceEtapeCascade(banc.getState);
      expect(banc.getState().pendingCleave?.attackerId).toBe(carl);
    },
    'désengagement': ({ banc, carl, cible }) => {
      changer(banc, carl, { engagedWith: [cible] });
      changer(banc, cible, { engagedWith: [carl] });
      withActingSeat(CARL, () => banc.getState().rompreLEngagement());
      expect(etapeTenue(banc.getState(), 'desengagement')?.actorId).toBe(carl);
    },
  };
  type BancDeCarl = ReturnType<typeof carlALAttaque>['banc'];
  const changer = (banc: BancDeCarl, id: string, plus: Partial<Combatant>) =>
    banc.setState({ battle: { ...banc.getState().battle!, combatants: banc.getState().battle!.combatants.map((c) => (c.id === id ? { ...c, ...plus } : c)) } });
  const frapper = (banc: BancDeCarl, de: string, sur: string, flat: number) => {
    changer(banc, de, { weapons: [{ label: 'masse', uid: 'masse', type: 'melee', hand: 'main', hands: 1, damage: { plusBF: false, flat }, qualities: [] }] as unknown as Combatant['weapons'] });
    openAttackCascade(banc.getState, banc.setState, { attackerId: de, targetId: sur, location: 'corps', result: null, weaponUid: 'masse' } as AttaqueDue, fixtureText('Attaque'), 'action/attaquer');
    withActingSeat(siegeDuCombattant(banc.getState(), de0(banc, de))!, () => { lancerLAttaque(banc.getState()); banc.getState().jetImposerLeResultat('cascade', 21, idDeLAttaque(banc.getState())); banc.getState().jetValider('cascade'); });
    expect(defenseEnCours(banc.getState())?.defenderId).toBe(sur);
  };
  const incanter = (banc: BancDeCarl, de: string, sur: string, sort: string) => {
    changer(banc, de, { characteristics: { ...de0(banc, de).characteristics, intelligence: 95 }, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }] });
    castSpell(banc.getState, banc.setState, de0(banc, de), de0(banc, sur), sort, null);
    withActingSeat(siegeDuCombattant(banc.getState(), de0(banc, de))!, () => { jeterLIncantation(banc.getState()); banc.getState().jetImposerLeResultat('cascade', 1, idDeLIncantation(banc.getState())); });
    expect(incantationEnCours(banc.getState())?.result?.cast, 'prémisse : le Sort part').toBe(true);
  };
  const de0 = (banc: BancDeCarl, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

  it('un réglage d’incantation sans valeur, reçu de Carl, se refuse avant de se jouer', () => {
    const { banc, carl, cible } = carlALAttaque('present');
    incanter(banc, carl, cible, 'flechette');
    const { pendingCascade } = banc.getState();
    const id = idDeLIncantation(banc.getState());
    const partie = { etat: banc.getState, envoyer: ({ siege, type, args }: Intention): ResultatDeLAppel => ({ issue: appliquerLIntentionDUnSiege(banc.getState, siege!, type, args) } as ResultatDeLAppel) };
    expect(jouerLIntentionRecue(partie as unknown as PartieAuGroupe['partie'], 'jetRegler', ['cascade', 'optionsDeSurincantation', null, id], CARL)).toBe(t('refus.jetFerme.horsSiege'));
    expect(banc.getState().pendingCascade).toBe(pendingCascade);
    expect(jouerLIntentionRecue(partie as unknown as PartieAuGroupe['partie'], 'jetRegler', ['cascade', 'optionsDeSurincantation', [], id], CARL)).toBeUndefined();
  }, 240_000);

  it('le dé de l’attaquant n’est pas dans la vue du défenseur avant sa réponse', () => {
    const x = carlALAttaque('present');
    const { banc, carl, cible } = x;
    banc.setState({ battle: { ...banc.getState().battle!, combatants: banc.getState().battle!.combatants.map((c) => (c.id === cible ? { ...c, pos: { x: 3, y: 5 } } : c)) } });
    FENETRES_DE_CARL['défense'](x);
    const des = (siege: number) => {
      const { pendingCascade, suspendedCascades, battle } = partieVueDuSiege(banc.getState(), siege);
      const chemins = (v: unknown, ici = ''): string[] => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, y]) => (/roll$/i.test(k) && y === 21 ? [`${ici}.${k}`] : chemins(y, `${ici}.${k}`))) : []);
      return chemins({ pendingCascade, suspendedCascades, battle: { ...battle, log: [] } });
    };
    expect(des(ANNA)).toContain('.pendingCascade.participants.1.meta.defense.atk.roll');
    expect(des(CARL)).toEqual([]);
    const vue = partieVueDuSiege(banc.getState(), CARL);
    expect(fenetreADessiner({ ...vue, net: { ...vue.net, mySeat: CARL } })?.gestes.length, 'sa fenêtre se dessine').toBeGreaterThan(0);
    withActingSeat(CARL, () => banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState())));
    expect(des(CARL), 'il a répondu').toContain('.pendingCascade.participants.1.meta.defense.atk.roll');
    expect(defenseEnCours(banc.getState())!.defenderId).toBe(carl);
  }, 240_000);

  it.each(Object.keys(FENETRES_DE_CARL).flatMap((f) => Object.keys(PARTIR).map((p) => [f, p] as const)))('%s en attente, Carl %s : l’ordinateur la joue, nul autre siège ; revenu, il mène', (fenetre, depart) => {
    const x = carlALAttaque('present');
    const { banc, carl, cible } = x;
    const mien = (c: Combatant) => campOf(c) === campOf(x.de(carl));
    banc.setState({ battle: { ...banc.getState().battle!, combatants: banc.getState().battle!.combatants.map((c, rang) => (c.id === carl ? c : { ...c, pos: c.id === cible ? { x: 3, y: 5 } : mien(c) ? { x: 1 + rang, y: 9 } : { x: rang % 3 + 1, y: 4 } })) } });
    setDesFixes(true);
    FENETRES_DE_CARL[fenetre](x);
    resetDesFixes();
    const ouverte = () => { const s = banc.getState(); return JSON.stringify([s.pendingCascade?.cursor, s.pendingCascade?.participants.length, s.pendingFateSave, reniementDu(s), incantationEnCours(s)?.casterId === carl && incantationEnCours(s), s.pendingCleave, defenseEnCours(s)]); };
    const avant = ouverte();
    const { net } = banc.getState();
    banc.setState({ net: PARTIR[depart](net) });
    for (const siege of [MARC, ANNA]) {
      const vue = { ...banc.getState(), net: { ...banc.getState().net, mySeat: siege } };
      for (const g of (fenetreADessiner(vue)?.gestes ?? []).filter((x) => x.verbe !== 'jetRegler')) appliquerLIntentionDUnSiege(banc.getState, siege, appelDuGeste(g).type, appelDuGeste(g).args);
      expect(ouverte(), `le siège ${siege} n’y peut rien`).toBe(avant);
    }
    banc.reprendreTout();
    const s = banc.getState();
    expect(oppositionEnCours(s)).toBeUndefined();
    const f = fenetreDuJeu(s);
    expect(f && [f.cle, f.proprietaire, f.etape?.actorId], 'plus aucune fenêtre à Carl').toEqual(f && [f.cle, f.proprietaire, f.etape?.actorId].map((v) => (v === carl ? 'pas Carl' : v)));
    expect([incantationEnCours(s)?.casterId, reniementDu(s)?.heroId, s.pendingFateSave?.heroId, etapeTenue(s, 'desengagement')?.actorId]).not.toContain(carl);
    banc.setState({ net });
    expect(siegeDuCombattant(banc.getState(), x.de(carl))).toBe(CARL);
  }, 240_000);

  it.each([['present', true], ['absent', false]] as const)('la bande de Carl, %s, au camp adverse : les choix d’un joueur sont à elle (%s), sinon l’ordinateur joue comme il joue', (presence, joueur) => {
    const { banc, carl, cible, de, attaquer } = carlALAttaque(presence);
    const s = banc.getState();
    const refus = [heldGroundStanceBlock(s.battle!, de(carl), 2), intoCrowdStanceBlock(s.scene, s.battle!, de(carl))].map((x) => x?.motif);
    expect(refus, 'les deux postures de tir se jugent sur le tireur, héros des deux camps').not.toEqual(expect.arrayContaining([expect.stringMatching(/^stanceHeroOnly/)]));
    const enMouvement = (opts?: { tirImmobile: boolean }) => attackEnv(banc.getState, de(carl), de(cible), de(carl).weapons[0], opts).env.some((l) => l.ref?.id === 'tir-en-mouvement');
    const immobile = [enMouvement(), enMouvement({ tirImmobile: true })];
    banc.setState({ battle: { ...s.battle!, movedPreAction: true } });
    expect([immobile, enMouvement(), enMouvement({ tirImmobile: true })], 'CRB 036 l.161 : le seul déplacement d’avant le tir le gêne').toEqual([[false, false], true, true]);
    banc.setState({ battle: s.battle! });
    const { summon: _summon, ...nu } = de(carl);
    const invoquee = { ...nu, id: 'invocation-de-carl', summon: { byId: carl } } as Combatant;
    expect(siegeDuCombattant({ ...s, battle: { ...s.battle!, combatants: [...s.battle!.combatants, invoquee] } }, invoquee), 'son invocation').toBe(joueur ? CARL : null);
    const zone = collectionDuCatalogue('spells', CATALOGUE).find((x) => {
      banc.setState({ battle: { ...banc.getState().battle!, action: 'incantation', selectedSpellId: x.id } } as never);
      return zoneSousLeCurseur(banc.getState, { x: 4, y: 5 }) !== null;
    });
    expect(!!zone, 'le gabarit de la zone sous le curseur').toBe(joueur);
    banc.setState({ battle: { ...banc.getState().battle!, action: null, selectedSpellId: null } } as never);

    attaquer({ weaponUid: 'epee' });
    expect(!!fenetreDAttaque(banc.getState())?.retenirSesCoups, 'LDB 18 l.30').toBe(joueur);

    banc.setState({ pendingCascade: null, suspendedCascades: [] });
    const partagees: boolean[] = [];
    const taire = banc.subscribe((e) => { const st = e.pendingCascade?.participants.find((p) => p.kind === 'incantation'); if (st) partagees.push(!!st.groupOwner); });
    ouvrirLIncantation(banc.getState, banc.setState, de(carl), { casterId: carl, targetId: cible, spellId: 'flechette', missile: true, result: null });
    taire();
    expect(partagees[0], 'l’étape de son incantation').toBe(!joueur);
  }, 240_000);

  it.each([['present', true], ['absent', false]] as const)('un tir immobile de la bande de Carl, %s, lui coûte son Mouvement (%s) : LDB 14 l.70', (presence, joueur) => {
    const { banc, carl, cible } = carlALAttaque(presence);
    banc.setState({ ...attaquePosee({
      attackerId: carl, targetId: cible, location: null, tirImmobile: true, weaponUid: 'arc', defenseEnv: { parade: [], esquive: [] },
      result: naitreLaTouche({ attackerRoll: 40, netSL: 1, location: 'corps', damage: 3, woundsLost: 3, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee'),
    } as never) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.movementUsed > 0).toBe(joueur);
  }, 240_000);

  it.each([['present', true], ['absent', false]] as const)('la bande de Carl, %s : son Incantation imparfaite et sa fin de Round se montrent (%s)', (presence, joueur) => {
    const sort = carlALAttaque(presence);
    /** L'étape `label` montre-t-elle un fait de Carl, au fil des étapes que chacun joue ? */
    const montree = (banc: ReturnType<typeof carlALAttaque>['banc'], label: string) => Array.from({ length: 12 }).some(() => {
      const { pendingCascade, suspendedCascades } = banc.getState();
      const vue = [...(pendingCascade ? [pendingCascade] : []), ...suspendedCascades].some((c) => c.participants.some((e) => e.label === label && JSON.stringify(e).includes(JSON.stringify(sort.carl))));
      if (!vue && pendingCascade) avanceEtapeCascade(banc.getState);
      return vue;
    });
    applyMiscast(sort.banc.getState, sort.banc.setState, sort.de(sort.carl), 'mineure');
    expect(montree(sort.banc, t('step.imparfaite'))).toBe(joueur);

    const { banc, carl } = carlALAttaque(presence);
    changer(banc, carl, { conditions: [{ id: 'hemorragique', value: 1 }] as unknown as Combatant['conditions'] });
    const { battle } = banc.getState();
    banc.setState({ suspendedCascades: [], battle: { ...battle!, turn: battle!.order.length - 1 } });
    franchirLeTour(banc.getState, banc.setState);
    expect(montree(banc, t('cf.titreDeFinDeRound', { n: battle!.round }))).toBe(joueur);
    expect(banc.getState().battle!.log.some((e) => e.targetId === carl || e.actorId === carl), 'prémisse : il a saigné').toBe(true);
  }, 240_000);

  it('la Frénésie de Carl au camp adverse lui rend son Action après le coup : LDB 21 l.33', () => {
    const { banc, carl, cible, de } = carlALAttaque('present');
    banc.setState({ battle: { ...banc.getState().battle!, combatants: banc.getState().battle!.combatants.map((c) => (c.id === carl ? { ...c, psychState: [{ type: 'frenesie' }], talents: [...c.talents, { talentId: 'frenesie', times: 1 }] } : c)) } } as never);
    banc.setState({ ...attaquePosee({
      attackerId: carl, targetId: cible, location: null, weaponUid: 'epee', defenseEnv: { parade: [], esquive: [] },
      result: naitreLaTouche({ attackerRoll: 40, netSL: 1, location: 'corps', damage: 3, woundsLost: 3, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee'),
    } as never) });
    banc.getState().jetValider('cascade');
    expect(de(carl).freeAttacksThisTurn?.arme).toBe(1);
  }, 240_000);
});
