import { describe, expect, it } from 'vitest';
import {
  brouillonDeLaPartie, exporterLaSauvegarde, flowFromEffects, horlogeVirtuelle, lireSave, marchandEnVue, membresDeLaCompagnieDuGroupe, totalDesBourses,
  type Intention, type ResultatDeLAppel, type SaveGame,
} from '../../../src/noyau';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { porteurDeLObjet } from '../../../src/noyau/monde/carrier';
import { BOURSE_TRAPPING_ID } from '../../../src/engine/bourse';
import { validateScene } from '../../../src/noyau/validateScene';
import { buildScene } from '../../../src/noyau/mapSpec';
import type { Scene } from '../../../src/noyau/monde/scene';
import type { Combatant } from '../../../src/engine/types';
import { maxBy } from '../../../src/engine/pick';
import { semaineCourante } from '../../../src/engine/gages';
import { dayIndex } from '../../../src/engine/clock';
import { toBrass } from '../../../src/engine/money';
import { testValue } from '../../../src/engine/skills';
import { ouvrir, recharger, sauver } from '../partie';
import { FOUILLES, RANGEES, poserLaTableDesSites } from '../../../src/noyau/sites.testkit';
import { brouillonMene, deuxBandes } from './bandes.testkit';
import { livrerBataille, solderLaBataille } from '../bataille';
import { ruines } from '../ruines';

const DATE = '2026-01-01T00:00:00.000Z';

/** La sauvegarde `save` exportée puis relue, comme l'hôte la garde. */
function relue(save: SaveGame): SaveGame {
  const lue = lireSave(exporterLaSauvegarde(save), null);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  return lue;
}

/** Le marchand du bourg. */
const MARCHAND = 'marchand';

/** Le bourg où la bande vend son butin : le départ du groupe, et à côté un armurier de ville (MyEdO/game#5219) ; valeurs
 *  d'adaptation (MyEdO/game#5201 § 7). */
function bourg(): Scene {
  const scene = buildScene({ id: 'bourg', label: 'Bourg', size: [6, 6], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', encounters: [] });
  const marchand = {
    id: MARCHAND, kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' },
  } satisfies Scene['entities'][number];
  scene.entities.push(marchand);
  return scene;
}

/** Ce que la graine `graine` doit montrer de l'après-bataille : le chef adverse tombé sous le groupe et les PX du solde,
 *  un Destin dépensé de la bataille à la fin de la semaine, les morts relevés du groupe, une séquelle qui revient de la
 *  sauvegarde. */
interface ApresLaBataille {
  graine: number; effectifs: readonly [number, number]; chefTombe: boolean; pxDuSolde: number[]; destinDepense: boolean; morts: number; sequelle: boolean;
}

/** Les graines mesurées de l'après-bataille. */
const APRES_LA_BATAILLE: readonly ApresLaBataille[] = [
  { graine: 11, effectifs: [3, 3], chefTombe: true, pxDuSolde: [65, 32, 32], destinDepense: false, morts: 0, sequelle: false },
  { graine: 34, effectifs: [4, 3], chefTombe: true, pxDuSolde: [65, 32, 32, 32], destinDepense: true, morts: 0, sequelle: true },
  { graine: 15, effectifs: [4, 4], chefTombe: false, pxDuSolde: [50, 25, 25, 25], destinDepense: true, morts: 1, sequelle: true },
];

describe('recette du projet malepierre', () => {
  poserLaTableDesSites();
  it('la partie jouée, sauvée puis rechargée par son point d’entrée garde son état par sa seule sauvegarde', () => {
    const o = ouvrir(1);
    expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(1, 0)) }] }).issue).toBe('appliquee');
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
    expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillon) }] }).issue).toBe('appliquee');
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
    expect(payes.map((f) => f.cible)).toEqual([...s.party.slice(1), ...bandeAdverse.slice(1)].map((h) => h.id));
    const richesse = toBrass({ gold: 100, silver: 0, brass: 0 });
    expect(faits.filter((f) => f.genre === 'argent' && f.valeur === richesse).map((f) => f.cible), 'la richesse de départ va au chef de chaque bande').toEqual([s.party[0]!.id, bandeAdverse[0]!.id]);
    const rechargee = recharger(relue(sauver(o, DATE))).partie.etat();
    expect([rechargee.party, rechargee.compagnies, rechargee.compagnieDuGroupe]).toEqual([s.party, s.compagnies, s.compagnieDuGroupe]);
    expect(rechargee.compagnies.map((c) => c.richesseVersee), 'chaque bande a reçu sa richesse de départ, une fois').toEqual([true, true]);
  });

  it('les membres d’une bande se lient à son patron ; mort, son meilleur Homme de main en Commandement lui succède, et la succession revient de la sauvegarde', () => {
    const o = ouvrir(12);
    for (let i = 0; i < 5; i++) {
      expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(12, i)) }] }).issue, `recrue ${i}`).toBe('appliquee');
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
      expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(13, i)) }] }).issue, `recrue ${i}`).toBe('appliquee');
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
    it(`graine ${attendu.graine} : la bataille gagnée se solde par les gestes du noyau — PX, butin des vaincus au premier héros, la nuit qui suit, morts relevés, vente du butin, recrue à gages, interlude jusqu’à sa clôture — et revient de la sauvegarde`, () => {
      const { o, adversaire } = deuxBandes(attendu.graine, attendu.effectifs);
      /** Les jetons que programme le résultat `r` repris jusqu'au dernier, comme l'hôte vide son horloge. */
      const vider = (r: ResultatDeLAppel) => horlogeVirtuelle((id) => o.jetons.programmes(o.jetons.reprendre(id)), o.jetons.programmes(r)).vider();
      const exiger = (r: ResultatDeLAppel, quoi: string) => {
        expect(r.issue, quoi).toBe('appliquee');
        vider(r);
      };
      const envoyer = (intention: Intention, quoi: string) => exiger(o.partie.envoyer(intention), quoi);
      /** La cascade ouverte jouée jusqu'à sa clôture (`draineCascade`). */
      const drainer = () => {
        draineCascade(o.partie.etat);
        vider(o.partie.relever());
        expect(o.partie.etat().pendingCascade, 'une cascade reste ouverte').toBeNull();
      };
      const releves: Combatant[] = [];
      /** Les morts du groupe relevés de la compagnie (`renvoyerLesHeros`), tels qu'à leur relève. */
      const releverLesMorts = () => {
        const morts = o.partie.etat().party.filter((h) => h.dead);
        if (morts.length) exiger(o.partie.renvoyerLesHeros(morts.map((h) => h.id), 'compagnie'), 'renvoi des morts');
        expect(o.partie.etat().party.filter((h) => h.dead), 'un mort reste au groupe').toEqual([]);
        releves.push(...morts);
      };
      try {
        const reserveAdverse = o.partie.etat().compagnies.find((c) => c.id === adversaire.compagnie)!.reserve.map((m) => m.heros);
        const possessionsAdverses = reserveAdverse.flatMap((h) => (h.items ?? []).filter((i) => i.trappingId !== BOURSE_TRAPPING_ID).map((i) => ({ porteur: h.id, uid: i.uid })));

        const destinAvant = new Map(o.partie.etat().party.map((h) => [h.id, h.fate ?? 0]));
        const { issue, chefAdverse } = livrerBataille(o, adversaire);
        expect(issue).toBe('victoire');
        const groupe = o.partie.etat().party.map((h) => h.id);
        expect(o.partie.etat().party.some((h) => h.misHorsDeCombat?.includes(chefAdverse)), 'le chef adverse tombé sous le groupe').toBe(attendu.chefTombe);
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
        envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(attendu.graine, attendu.effectifs[0] + attendu.effectifs[1])) }, undefined, { aGages: true }] }, 'recrue');
        const recrue = o.partie.etat().party.find((h) => !membres.includes(h.id))!;
        envoyer({ type: 'affecterAuPatron', args: [recrue.id, premier] }, 'lien de la recrue');
        expect(o.partie.etat().party.find((h) => h.id === recrue.id), 'la recrue à gages, liée au chef').toMatchObject({ gages: { payeeJusqua: semaineCourante(o.partie.etat()) }, patron: premier });

        expect(o.partie.etat().party.some((h) => h.wounds.current < h.wounds.max), 'aucun blessé avant l’interlude : la graine ne prouve rien').toBe(true);
        const veille = o.partie.etat();
        const bande = () => membresDeLaCompagnieDuGroupe(o.partie.etat()).filter((h) => !h.dead);
        const aGages = () => bande().filter((h) => h.gages).map((h) => h.id);
        const aGagesALaVeille = aGages();
        exiger(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', weeks: 1 }]), label: 'Interlude' }), 'interlude');
        drainer();
        expect(bande().map((h) => h.wounds.current), 'CRB 044 l.19').toEqual(bande().map((h) => h.wounds.max));
        expect(o.partie.etat().interlude?.phase, 'les achats de l’interlude au bourg (CRB 044 l.23)').toBe('achats');
        envoyer({ type: 'fenetreValider', args: ['interlude'] }, 'fin des achats');
        envoyer({ type: 'fenetreValider', args: ['interlude'] }, 'clôture de l’interlude');
        drainer();
        releverLesMorts();
        expect(releves.length, 'les morts relevés').toBe(attendu.morts);
        const semaine = o.partie.etat();
        expect(semaine.interlude, 'l’interlude clos').toBeNull();
        expect(dayIndex(semaine.gameTime) - dayIndex(veille.gameTime), 'huit aubes passées (CRB 038 l.214)').toBe(8);
        expect(semaineCourante(semaine), 'la semaine passée').toBeGreaterThan(semaineCourante(veille));
        expect([...membresDeLaCompagnieDuGroupe(semaine), ...releves].some((h) => (h.fate ?? 0) < destinAvant.get(h.id)!), 'un Destin dépensé de la bataille, morts relevés compris').toBe(attendu.destinDepense);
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
    }, 60_000);
  }
});
