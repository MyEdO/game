import { describe, expect, it } from 'vitest';
import {
  brouillonDeLaPartie, especesOffertes, exporterLaSauvegarde, newDraft, withSpecies, gesteDuRepos, horlogeVirtuelle, lireSave, marchandEnVue, membresDeLaCompagnieDuGroupe, totalDesBourses,
  isOutOfAction, placeDuHeros, type Intention, type ResultatDeLAppel, type SaveGame,
} from '../../../src/noyau';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { brouillonAuxJets } from '../../../src/noyau/creation/remplir.testkit';
import { porteurDeLObjet } from '../../../src/noyau/monde/carrier';
import { BOURSE_TRAPPING_ID } from '../../../src/engine/bourse';
import { validateScene } from '../../../src/noyau/validateScene';
import { buildScene } from '../../../src/noyau/mapSpec';
import type { Scene } from '../../../src/noyau/monde/scene';
import type { Combatant } from '../../../src/engine/types';
import { jouerLeJeu, type PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { maxBy } from '../../../src/engine/pick';
import { semaineCourante } from '../../../src/engine/gages';
import { dayIndex } from '../../../src/engine/clock';
import { toBrass } from '../../../src/engine/money';
import { testValue } from '../../../src/engine/skills';
import { brouillonLeve, leverLaBande, leverLaBandeAdverse, ouvrir, ouvrirLInterlude, recharger, renvoyerLaBandeAdverse, sauver } from '../partie';
import { FOUILLES, RANGEES, poserLaTableDesSites } from '../../../src/noyau/sites.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { ESPECE_DU_LIVRE, LIVRE_D_UNE_ESPECE } from '../../../src/hote/catalogue.testkit';
import { deuxBandes } from './bandes.testkit';
import { bourg, MARCHAND } from '../bourg';
import { livrerBataille, solderLaBataille } from '../bataille';
import { ruines } from '../ruines';

const DATE = '2026-01-01T00:00:00.000Z';

describe('la création remplie sous le catalogue qu’elle reçoit (MyEdO/game#5218)', () => {
  it('un brouillon de l’espèce d’un livre se remplit sous le catalogue à livre ; sous la base, qui l’ignore, son espèce se tire parmi celles qu’elle offre, hors partie branchée', () => {
    const avecLivre = composerLeJeu({ regles: { 'creation-5e': true }, livre: LIVRE_D_UNE_ESPECE });
    const base = composerLeJeu({ regles: { 'creation-5e': true } });
    const d = withSpecies(newDraft(1, avecLivre), ESPECE_DU_LIVRE);
    expect(brouillonAuxJets(d, 'presentation', avecLivre).speciesId).toBe(ESPECE_DU_LIVRE);
    const sousLaBase = brouillonAuxJets(d, 'presentation', base).speciesId;
    expect([sousLaBase === ESPECE_DU_LIVRE, especesOffertes(d, base).map((e): string => e.id).includes(sousLaBase)]).toEqual([false, true]);
  });
});

/** La sauvegarde `save` exportée puis relue, comme l'hôte la garde. */
function relue(save: SaveGame): SaveGame {
  const lue = lireSave(exporterLaSauvegarde(save), null);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  return lue;
}

/** Le pilotage de la partie `o` : `exiger` un résultat appliqué, ses jetons repris jusqu'au dernier comme l'hôte vide
 *  son horloge ; `envoyer` une intention exigée ; `drainer` la cascade ouverte jusqu'à sa clôture (`draineCascade`). */
function pilote(o: PartieDeLHote) {
  const vider = (r: ResultatDeLAppel) => horlogeVirtuelle((id) => o.jetons.programmes(o.jetons.reprendre(id)), o.jetons.programmes(r)).vider();
  const exiger = (r: ResultatDeLAppel, quoi: string) => {
    expect(r.issue, quoi).toBe('appliquee');
    vider(r);
  };
  const envoyer = (intention: Intention, quoi: string) => exiger(o.partie.envoyer(intention), quoi);
  const drainer = () => {
    draineCascade(o.partie.etat);
    vider(o.partie.relever());
    expect(o.partie.etat().pendingCascade, 'une cascade reste ouverte').toBeNull();
  };
  return { exiger, envoyer, drainer };
}

/** Un cas de l'après-bataille gagnée : le chef adverse tombé sous le groupe et les PX du solde, un Destin dépensé de la
 *  bataille, une séquelle ; le Destin se retrouve à la fin de la semaine, la séquelle au retour de la sauvegarde. */
interface ApresLaBataille {
  chefTombe: boolean; pxDuSolde: number[]; destinDepense: boolean; sequelle: boolean;
}

/** Les cas de l'après-bataille, chacun cherché parmi `GRAINES_DE_L_APRES_BATAILLE`. */
const APRES_LA_BATAILLE: readonly ApresLaBataille[] = [
  { chefTombe: true, pxDuSolde: [65, 32, 32, 32, 32], destinDepense: false, sequelle: false },
  { chefTombe: true, pxDuSolde: [65, 32, 32, 32, 32], destinDepense: false, sequelle: true },
  { chefTombe: false, pxDuSolde: [50, 25, 25, 25, 25], destinDepense: true, sequelle: true },
];
/** Les effectifs des deux bandes de l'après-bataille. */
const EFFECTIFS_DE_L_APRES_BATAILLE = [5, 4] as const;
/** Les graines où chaque cas de l'après-bataille se cherche. */
const GRAINES_DE_L_APRES_BATAILLE = Array.from({ length: 30 }, (_, i) => i + 1);
/** Le cas de chaque graine déjà jouée de l'après-bataille ; `null` : pas une victoire. */
const casDesGraines = new Map<number, Omit<ApresLaBataille, 'pxDuSolde'> | null>();
const memeCas = (a: Omit<ApresLaBataille, 'pxDuSolde'> | null | undefined, b: ApresLaBataille) =>
  !!a && a.chefTombe === b.chefTombe && a.destinDepense === b.destinDepense && a.sequelle === b.sequelle;

/** La nuit qui suit la bataille de `o`, jouée sur sa sauvegarde relue après la relève des morts, laisse-t-elle un blessé
 *  au groupe : sans lui, la guérison de l'interlude (CRB 044 l.19) ne prouve rien. */
function blesseApresLaNuit(o: PartieDeLHote): boolean {
  const copie = recharger(relue(sauver(o, DATE)));
  try {
    const { exiger, envoyer, drainer } = pilote(copie);
    const morts = copie.partie.etat().party.filter((h) => h.dead).map((h) => h.id);
    if (morts.length) exiger(copie.partie.renvoyerLesHeros(morts, 'compagnie'), 'renvoi des morts');
    envoyer({ type: 'ouvrirLeRepos', args: [] }, 'repos de la nuit');
    envoyer({ type: 'fenetreValider', args: ['repos'] }, 'la nuit qui suit la bataille');
    drainer();
    return copie.partie.etat().party.some((h) => h.wounds.current < h.wounds.max);
  } finally {
    copie.partie.fermer();
  }
}

/** La première graine de `GRAINES_DE_L_APRES_BATAILLE` dont la bataille est gagnée dans le cas `attendu` et laisse un
 *  blessé après la nuit (`blesseApresLaNuit`), sa partie laissée ouverte après la bataille : la bande adverse, ses
 *  possessions, le Destin de chaque héros à la fin de la bataille, le chef adverse ; le test échoue si aucune. */
function batailleGagneeDuCas(attendu: ApresLaBataille) {
  for (const graine of GRAINES_DE_L_APRES_BATAILLE) {
    if (casDesGraines.has(graine) && !memeCas(casDesGraines.get(graine), attendu)) continue;
    const { o, adversaire } = deuxBandes(graine, EFFECTIFS_DE_L_APRES_BATAILLE);
    const reserveAdverse = o.partie.etat().compagnies.find((c) => c.id === adversaire.compagnie)!.reserve.map((m) => m.heros);
    const possessionsAdverses = reserveAdverse.flatMap((h) => (h.items ?? []).filter((i) => i.trappingId !== BOURSE_TRAPPING_ID).map((i) => ({ porteur: h.id, uid: i.uid })));
    const destinAvant = new Map(o.partie.etat().party.map((h) => [h.id, h.fate ?? 0]));
    const livree = livrerBataille(o, adversaire);
    const { issue, chefAdverse } = livree;
    const party = o.partie.etat().party;
    const cas = issue === 'victoire' ? {
      chefTombe: party.some((h) => h.misHorsDeCombat?.includes(chefAdverse)),
      destinDepense: party.some((h) => (h.fate ?? 0) < destinAvant.get(h.id)!),
      sequelle: party.some((h) => (h.traumas ?? []).length > 0 || (h.criticalWounds ?? 0) > 0),
    } : null;
    casDesGraines.set(graine, cas);
    // Un vaincu hors de combat sans fuite laisse son butin (`butinDesVaincus`) : la graine retenue en a un.
    const aDuButin = livree.combattants.some((c) => adversaire.membres.includes(c.id) && !c.exitReason && isOutOfAction(c, o.partie.etat().catalogue));
    if (memeCas(cas, attendu) && aDuButin && blesseApresLaNuit(o)) return { o, adversaire, possessionsAdverses, destinDeLaBataille: new Map(party.map((h) => [h.id, h.fate ?? 0])), chefAdverse };
    o.partie.fermer();
  }
  throw new Error(`aucune des graines ${GRAINES_DE_L_APRES_BATAILLE[0]} à ${GRAINES_DE_L_APRES_BATAILLE[GRAINES_DE_L_APRES_BATAILLE.length - 1]} ne donne la victoire de ce cas, un vaincu à butin et un blessé après la nuit`);
}

/** La graine mesurée de la boucle : deux batailles, des survivants à chacune. */
const GRAINE_DE_LA_BOUCLE = 1;

describe('recette du projet malepierre', () => {
  sousLaCadence('auto');

  poserLaTableDesSites();
  it('la partie jouée, sauvée puis rechargée par son point d’entrée garde son état par sa seule sauvegarde', () => {
    const o = ouvrir(1);
    expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonLeve(o, brouillonDeLaPartie(1, 0)) }] }).issue).toBe('appliquee');
    expect(o.partie.entrer({ scene: bourg() }).issue).toBe('appliquee');
    const heure = o.partie.etat().gameTime;
    expect(o.partie.envoyer({ type: 'laisserPasserLeTemps', args: [60] }).issue).toBe('appliquee');
    expect(o.partie.etat().gameTime, 'l’heure passée').toBe(heure + 60);
    const s = o.partie.etat();
    const r = recharger(relue(sauver(o, DATE))).partie.etat();
    expect([r.tailleDuGroupe, r.party, r.scene?.id, r.gameTime]).toEqual([s.tailleDuGroupe, s.party, s.scene?.id, s.gameTime]);
  });

  it('un héros créé par la porte suit la création de la 5e, porte le barème de la 5e, et revient de la sauvegarde sous ses règles', () => {
    const o = ouvrir(7);
    const brouillon = brouillonDeLaPartie(7, 0);
    expect(brouillon.procedure).toBe('5e');
    expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonLeve(o, brouillon) }] }).issue).toBe('appliquee');
    const [heros] = o.partie.etat().party;
    expect(heros.progression).toBe('5e');
    const rechargee = recharger(relue(sauver(o, DATE)));
    expect(rechargee.partie.etat().party).toEqual([heros]);
    expect(brouillonDeLaPartie(7, 1).procedure).toBe('5e');
  });

  it('deux bandes se recrutent par les gestes du noyau, chaque membre après le chef à gages payés d’avance par sa compagnie, la bande du joueur au groupe jusqu’à 15, la bande adverse dans sa compagnie, et reviennent de la sauvegarde', () => {
    const { o, adversaire } = deuxBandes(11, [15, 5]);
    const s = o.partie.etat();
    const bandeAdverse = s.compagnies.find((c) => c.id === adversaire.compagnie)!.reserve.map((m) => m.heros);
    expect([s.party.length, bandeAdverse.length]).toEqual([15, 5]);
    for (const h of [...s.party, ...bandeAdverse]) {
      expect(h.progression, `${h.label} n’est pas créé en 5e`).toBe('5e');
      expect(h.items?.length, `${h.label} n’a reçu aucune dotation de carrière`).toBeGreaterThan(0);
    }
    for (const bande of [s.party, bandeAdverse]) {
      const [chef, ...membres] = bande;
      expect(chef!.gages, `${chef!.label}, le chef, n’est pas à gages`).toBeUndefined();
      for (const h of membres) expect(h.gages, `${h.label} n’a pas sa première semaine payée`).toEqual({ payeeJusqua: semaineCourante(s) });
    }
    const faits = s.journal.flatMap((e) => (e.sorte === 'fait' ? [e.fait] : []));
    const payes = faits.filter((f) => f.genre === 'gages');
    // Le journal ne garde que ses dernières lignes (`ecrireAuJournal`) : la bande adverse, levée la dernière, y est entière.
    expect(payes.map((f) => f.cible).slice(1 - bandeAdverse.length)).toEqual(bandeAdverse.slice(1).map((h) => h.id));
    const richesse = toBrass({ gold: 100, silver: 0, brass: 0 });
    expect(faits.filter((f) => f.genre === 'argent' && f.valeur === richesse).map((f) => f.cible).slice(-1), 'la richesse de départ va au chef de la bande').toEqual([bandeAdverse[0]!.id]);
    const rechargee = recharger(relue(sauver(o, DATE))).partie.etat();
    expect([rechargee.party, rechargee.compagnies, rechargee.compagnieDuGroupe]).toEqual([s.party, s.compagnies, s.compagnieDuGroupe]);
    expect(rechargee.compagnies.map((c) => c.richesseVersee), 'chaque bande a reçu sa richesse de départ, une fois').toEqual([true, true]);
  });

  it('les membres d’une bande se lient à son patron ; mort, son meilleur Homme de main en Commandement lui succède, et la succession revient de la sauvegarde', () => {
    const o = ouvrir(12);
    for (let i = 0; i < 5; i++) {
      expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonLeve(o, brouillonDeLaPartie(12, i)) }] }).issue, `recrue ${i}`).toBe('appliquee');
    }
    const [patron, ...membres] = o.partie.etat().party.map((h) => h.id);
    for (const id of membres) expect(o.partie.envoyer({ type: 'affecterAuPatron', args: [id, patron] }).issue, id).toBe('appliquee');
    const patrons = (party: readonly Pick<Combatant, 'id' | 'patron'>[]) => party.map((h) => h.patron);
    expect(patrons(o.partie.etat().party)).toEqual([undefined, patron, patron, patron, patron]);

    const scene = buildScene({ id: 'fosse', label: 'Fosse', size: [8, 8], terrain: 'herbe', heroStart: [2, 4], ambientLight: 'jour', encounters: [] });
    const kill = { op: 'kill' } as const;
    const autel = {
      id: 'autel', kind: 'prop', decor: { id: 'table' }, pos: { x: 3, y: 4 },
      usable: { actions: [{ id: 'frapper', label: 'Frapper', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [kill, kill, kill, kill, kill, kill] } } }] },
    } satisfies Scene['entities'][number];
    scene.entities.push(autel);
    expect(o.partie.lancer({ party: o.partie.etat().party, scene, projet: null }).issue).toBe('appliquee');
    const vivants = o.partie.etat().party.filter((h) => h.id !== patron);
    const successeur = maxBy(vivants, (h) => testValue(h, { skill: { id: 'commandement' } }))!.item.id;
    expect(o.partie.envoyer({ type: 'jouerAction', args: [autel.id, 'frapper'] }).issue).toBe('appliquee');

    const s = o.partie.etat();
    expect(s.party.find((h) => h.id === patron)?.dead).toBe(true);
    const attendus = s.party.map((h) => (h.id === patron || h.id === successeur ? undefined : successeur));
    expect(patrons(s.party)).toEqual(attendus);
    expect(patrons(s.party).filter((p) => p === successeur)).toHaveLength(3);
    expect(patrons(recharger(relue(sauver(o, DATE))).partie.etat().party)).toEqual(attendus);
  });

  it('la bande entre au site par le dé à graine fixe puis par sa rangée, fouille, reçoit le butin, et le site revient de la sauvegarde avec ses fouilles closes', () => {
    const o = ouvrir(13);
    for (let i = 0; i < 3; i++) {
      expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonLeve(o, brouillonDeLaPartie(13, i)) }] }).issue, `recrue ${i}`).toBe('appliquee');
    }
    expect(o.partie.envoyer({ type: 'entrerAuSite', args: [] }).issue).toBe('appliquee');
    const etape = o.partie.etat().pendingCascade!.participants[0];
    expect(o.partie.envoyer({ type: 'jetLancer', args: ['cascadeTirage', etape.id] }).issue).toBe('appliquee');
    expect(o.partie.envoyer({ type: 'jetValider', args: ['cascade'] }).issue).toBe('appliquee');
    expect(o.partie.etat().site).toMatchObject({ surPiste: false, closes: [] });

    expect(o.partie.envoyer({ type: 'entrerAuSite', args: [RANGEES.profanee] }).issue).toBe('appliquee');
    const [heros] = o.partie.etat().party;
    expect(o.partie.envoyer({ type: 'fouillerLeSite', args: [heros.id, FOUILLES.sansTest] }).issue).toBe('appliquee');
    const recus = o.partie.etat().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'acquisition' && e.fait.cible === heros.id);
    expect(recus.length, 'la fouille ne rapporte aucun objet').toBeGreaterThan(0);
    const site = o.partie.etat().site;
    expect(site?.closes).toEqual([FOUILLES.sansTest]);
    expect(recharger(relue(sauver(o, DATE))).partie.etat().site).toEqual(site);
  });
  it(`graine ${GRAINE_DE_LA_BOUCLE} : la bande créée par la porte livre deux batailles contre une bande adverse à son effectif, chacune soldée comme la page la solde, la première suivie d’une nuit, la seconde d’un interlude clos par ses fenêtres, et revient deux fois de la sauvegarde`, () => {
    const ouvertes: PartieDeLHote[] = [ouvrir(GRAINE_DE_LA_BOUCLE)];
    /** La bataille de la partie `o` contre une bande adverse levée à l'effectif vivant du groupe, soldée par les gestes
     *  de la page (`apresLaBataille`, `page.ts`) : PX des survivants, morts renvoyés, bande adverse renvoyée. */
    const livrerEtSolder = (o: PartieDeLHote) => {
      const { exiger } = pilote(o);
      const effectif = o.partie.etat().party.filter((h) => !h.dead).length;
      const { adversaire } = leverLaBandeAdverse(o, effectif);
      expect(adversaire.membres, 'la bande adverse levée à l’effectif du groupe').toHaveLength(effectif);
      const { issue, chefAdverse } = livrerBataille(o, adversaire);
      expect(['victoire', 'defaite'], `la bataille finit en ${issue}`).toContain(issue);
      const survivants = o.partie.etat().party.filter((h) => !h.dead);
      expect(survivants.length, 'aucun survivant au groupe : la graine ne prouve rien').toBeGreaterThan(0);
      exiger(solderLaBataille(o, chefAdverse), 'solde de la bataille');
      for (const h of survivants) expect(o.partie.etat().party.find((m) => m.id === h.id)!.xp, `${h.label} sans PX du solde`).toBeGreaterThan(h.xp ?? 0);
      const morts = o.partie.etat().party.filter((h) => h.dead).map((h) => h.id);
      if (morts.length) exiger(o.partie.renvoyerLesHeros(morts, 'compagnie'), 'renvoi des morts');
      expect(o.partie.etat().party.filter((h) => h.dead), 'un mort reste au groupe').toEqual([]);
      exiger(renvoyerLaBandeAdverse(o, adversaire), 'renvoi de la bande adverse');
      expect(adversaire.membres.filter((id) => placeDuHeros(o.partie.etat(), id)), 'un membre adverse reste au monde').toEqual([]);
    };
    /** La partie `o` sauvée, relue puis rechargée, son état égal à celui d'avant la sauvegarde. */
    const sauveeEtRechargee = (o: PartieDeLHote): PartieDeLHote => {
      const s = o.partie.etat();
      const rechargee = recharger(relue(sauver(o, DATE)));
      ouvertes.push(rechargee);
      const r = rechargee.partie.etat();
      expect([r.party, r.compagnies, r.gameTime]).toEqual([s.party, s.compagnies, s.gameTime]);
      return rechargee;
    };
    try {
      const o = ouvertes[0]!;
      leverLaBande(o, 5);
      expect(o.partie.etat().party.map((h) => h.progression), 'cinq membres créés en 5e').toEqual(Array(5).fill('5e'));

      livrerEtSolder(o);
      const repos = gesteDuRepos(o.partie.etat());
      expect(repos.refus, 'la nuit refusée après la bataille').toBeNull();
      jouerLeJeu(o, { type: repos.geste.verbe, args: repos.geste.args }, null);
      const { envoyer, drainer } = pilote(o);
      envoyer({ type: 'fenetreValider', args: ['repos'] }, 'la nuit qui suit la bataille');
      drainer();
      expect(o.partie.etat().lastNightDay, 'la nuit n’est pas dormie').toBe(dayIndex(o.partie.etat().gameTime));

      const seconde = sauveeEtRechargee(o);
      livrerEtSolder(seconde);
      const p = pilote(seconde);
      p.exiger(ouvrirLInterlude(seconde), 'interlude');
      expect(seconde.partie.etat().interlude, 'l’interlude ouvert').not.toBeNull();
      p.drainer();
      for (let n = 0; n < 4 && seconde.partie.etat().interlude; n++) {
        p.envoyer({ type: 'fenetreValider', args: ['interlude'] }, `fenêtre ${n} de l’interlude`);
        p.drainer();
      }
      expect(seconde.partie.etat().interlude, 'l’interlude clos').toBeNull();
      sauveeEtRechargee(seconde);
    } finally {
      for (const o of ouvertes) o.partie.fermer();
    }
  }, 60_000);
  for (const graine of [1, 2, 3]) {
    it(`graine ${graine} : la bande du joueur et la bande adverse, quinze contre quinze, se livrent bataille dans les ruines jusqu’à la victoire ou la défaite, les deux camps sur le plateau, et la partie revient de la sauvegarde`, () => {
      expect(validateScene([ruines()]).filter((w) => w.level === 'error')).toEqual([]);
      const { o, adversaire } = deuxBandes(graine, [15, 15]);
      try {
        const groupe = o.partie.etat().party.map((h) => h.id);
        const issue = livrerBataille(o, adversaire);
        expect(['victoire', 'defaite'], `la bataille finit en ${issue.issue}`).toContain(issue.issue);
        const vus = new Set(issue.pas.flatMap((p) => p.plateau.map((c) => `${c.camp}:${c.id}`)));
        expect([groupe.every((id) => vus.has(`heros:${id}`)), adversaire.membres.every((id) => vus.has(`ennemi:${id}`))], 'un combattant d’une bande n’est jamais vu dans son camp').toEqual([true, true]);
        const s = o.partie.etat();
        const rechargee = recharger(relue(sauver(o, DATE))).partie.etat();
        expect([rechargee.party, rechargee.compagnies, rechargee.compagnieDuGroupe]).toEqual([s.party, s.compagnies, s.compagnieDuGroupe]);
      } finally {
        o.partie.fermer();
      }
    }, 180_000); // banc : trente héros créés puis quinze contre quinze en cadence auto (MyEdO/game#5203)
  }

  for (const attendu of APRES_LA_BATAILLE) {
    it(`chef adverse ${attendu.chefTombe ? 'tombé' : 'debout'}, Destin ${attendu.destinDepense ? 'dépensé' : 'gardé'}, ${attendu.sequelle ? 'une' : 'aucune'} séquelle : la bataille gagnée se solde par les gestes du noyau — PX, butin des vaincus au premier héros, la nuit qui suit, morts relevés, vente du butin, recrue à gages, interlude jusqu’à sa clôture — et revient de la sauvegarde`, () => {
      const { o, possessionsAdverses, destinDeLaBataille, chefAdverse } = batailleGagneeDuCas(attendu);
      const { exiger, envoyer, drainer } = pilote(o);
      const releves: Combatant[] = [];
      /** Les morts du groupe relevés de la compagnie (`renvoyerLesHeros`), tels qu'à leur relève. */
      const releverLesMorts = () => {
        const morts = o.partie.etat().party.filter((h) => h.dead);
        if (morts.length) exiger(o.partie.renvoyerLesHeros(morts.map((h) => h.id), 'compagnie'), 'renvoi des morts');
        expect(o.partie.etat().party.filter((h) => h.dead), 'un mort reste au groupe').toEqual([]);
        releves.push(...morts);
      };
      try {
        const groupe = o.partie.etat().party.map((h) => h.id);
        const xp = () => groupe.map((id) => o.partie.etat().party.find((h) => h.id === id)?.xp ?? 0);
        const xpAvant = xp();
        exiger(solderLaBataille(o, chefAdverse), 'solde de la bataille');
        expect(xp().map((n, i) => n - xpAvant[i]!), 'les PX du solde').toEqual(attendu.pxDuSolde);

        const premier = o.partie.etat().party[0]!.id;
        const porteurs = possessionsAdverses.map(({ uid }) => porteurDeLObjet(o.partie.etat(), uid));
        const butin = possessionsAdverses.filter((_, i) => porteurs[i] === premier).map((p) => p.uid);
        expect(butin.length, 'aucune possession des vaincus au premier héros').toBeGreaterThan(0);
        expect(possessionsAdverses.filter((p, i) => porteurs[i] !== undefined && porteurs[i] !== premier && porteurs[i] !== p.porteur), 'une possession des vaincus portée ni par le premier héros ni par son porteur').toEqual([]);

        releverLesMorts();
        envoyer({ type: 'ouvrirLeRepos', args: [] }, 'repos de la nuit');
        envoyer({ type: 'fenetreValider', args: ['repos'] }, 'la nuit qui suit la bataille');
        drainer();
        expect(o.partie.etat().lastNightDay, 'la nuit n’est pas dormie').toBe(dayIndex(o.partie.etat().gameTime));
        releverLesMorts();

        exiger(o.partie.entrer({ scene: bourg() }), 'entrée au bourg');
        envoyer({ type: 'jouerAction', args: [MARCHAND, 'commercer'] }, 'échoppe');
        const vendables = marchandEnVue(o.partie.etat())!.vente.heros.find((h) => h.id === premier)!.possessions.filter((p) => butin.includes(p.uid) && p.refus === null);
        expect(vendables.length, 'aucun objet du butin vendable').toBeGreaterThan(0);
        for (const p of vendables) envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterALaVente', p.uid] }, `vente de ${p.nom}`);
        const prix = toBrass(marchandEnVue(o.partie.etat())!.vente.total);
        const bourses = toBrass(totalDesBourses(o.partie.etat().party));
        envoyer({ type: 'fenetreChoisir', args: ['marchand', 'vendre', true] }, 'vendre');
        expect(toBrass(totalDesBourses(o.partie.etat().party)) - bourses, 'la vente au prix du marchand').toBe(prix);
        expect(vendables.map((p) => porteurDeLObjet(o.partie.etat(), p.uid)), 'un objet vendu reste porté').toEqual(vendables.map(() => undefined));
        envoyer({ type: 'fenetreFermer', args: ['marchand'] }, 'sortie de l’échoppe');

        const membres = o.partie.etat().party.map((h) => h.id);
        leverLaBande(o, 1);
        const recrue = o.partie.etat().party.find((h) => !membres.includes(h.id))!;
        expect(o.partie.etat().party.find((h) => h.id === recrue.id), 'la recrue à gages, liée au chef').toMatchObject({ gages: { payeeJusqua: semaineCourante(o.partie.etat()) }, patron: premier });

        expect(o.partie.etat().party.some((h) => h.wounds.current < h.wounds.max), 'aucun blessé avant l’interlude : la graine ne prouve rien').toBe(true);
        const veille = o.partie.etat();
        const bande = () => membresDeLaCompagnieDuGroupe(o.partie.etat()).filter((h) => !h.dead);
        const aGages = () => bande().filter((h) => h.gages).map((h) => h.id);
        const aGagesALaVeille = aGages();
        exiger(ouvrirLInterlude(o), 'interlude');
        drainer();
        expect(bande().map((h) => h.wounds.current), 'CRB 044 l.19').toEqual(bande().map((h) => h.wounds.max));
        expect(o.partie.etat().interlude?.phase, 'les achats de l’interlude au bourg (CRB 044 l.23)').toBe('achats');
        envoyer({ type: 'fenetreValider', args: ['interlude'] }, 'fin des achats');
        envoyer({ type: 'fenetreValider', args: ['interlude'] }, 'clôture de l’interlude');
        drainer();
        releverLesMorts();
        const semaine = o.partie.etat();
        expect(semaine.interlude, 'l’interlude clos').toBeNull();
        expect(dayIndex(semaine.gameTime) - dayIndex(veille.gameTime), 'huit aubes passées (CRB 038 l.214)').toBe(8);
        expect(semaineCourante(semaine), 'la semaine passée').toBeGreaterThan(semaineCourante(veille));
        const finDeSemaine = [...membresDeLaCompagnieDuGroupe(semaine), ...releves];
        expect([...destinDeLaBataille.keys()].filter((id) => !finDeSemaine.some((h) => h.id === id)), 'un héros de la bataille ni à la compagnie ni relevé').toEqual([]);
        expect(finDeSemaine.filter((h) => destinDeLaBataille.has(h.id) && (h.fate ?? 0) > destinDeLaBataille.get(h.id)!).map((h) => h.id), 'un Destin dépensé depuis la bataille revenu à la fin de la semaine, morts relevés compris').toEqual([]);
        expect(aGages(), 'un membre à gages parti, impayé').toEqual(aGagesALaVeille);
        for (const h of bande().filter((m) => m.gages)) expect(h.gages, `${h.label} n’a pas ses gages de la semaine`).toEqual({ payeeJusqua: semaineCourante(semaine) });

        const s = o.partie.etat();
        const rechargee = recharger(relue(sauver(o, DATE)));
        try {
          const r = rechargee.partie.etat();
          expect([r.party, r.compagnies, r.gameTime]).toEqual([s.party, s.compagnies, s.gameTime]);
          expect(r.party.some((h) => (h.traumas ?? []).length > 0 || (h.criticalWounds ?? 0) > 0), 'une séquelle revenue de la sauvegarde').toBe(attendu.sequelle);
        } finally {
          rechargee.partie.fermer();
        }
      } finally {
        o.partie.fermer();
      }
    }, 180_000); // banc : jusqu’à trente batailles cherchées par `batailleGagneeDuCas` avant le cas
  }
});
