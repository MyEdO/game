/** Mener la bataille entre les bandes de deux joueurs de Malepierre : ce que chaque siège en voit, le geste qu'il y joue de sa vue, et la bataille jouée jusqu'à une fin donnée. MyEdO/game#6358 */
import { expect } from 'vitest';
import {
  combattantEnVue,
  effectifDeLaCompagnie,
  fenetreDuJeu,
  partieVueDuSiege,
  type Combatant,
  type Intention,
  type ResultatDeLAppel,
} from '../../../src/noyau';
import { hasCondition } from '../../../src/engine/conditions';
import { appliquerLInstantane, instantaneDeLaCoop } from '../../../src/noyau/coop';
import { garanti } from '../../../src/lib/garanti';
import { chebyshev } from '../../../src/engine/grid';
import type { Pt } from '../../../src/engine/scatter';
import { changer as changerLaPartie } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { objetsDeLaLigne } from '../../../src/noyau/effets/butin';
import { initialNet, type EtatDeJeu, type Jeu } from '../../../src/noyau/etat';
import { quiTientLaMain, siegesRequis } from '../../../src/noyau/netOwnership';
import { fermerLeSiege, siegeDe, siegeDuCombattant } from '../../../src/noyau/sieges';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { campOf } from '../../../src/engine/relations';
import { appelDuGeste } from '../../../src/hote/elements';
import type { CatalogueDeLaPartie } from '../../../src/noyau/machinerieDuNoyau';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { type PartieAuGroupe } from '../../../src/hote/partie';
import { jouerUnReglage } from '../../../src/hote/reglages';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { ouvrirLaRencontre } from '../../../src/hote/tour';
import { COMPOSITION } from '../livre';
import { JEU } from '../partie';
import { defenseEnCours } from '../../../src/noyau/combat/oppositionDuCoup';
import { attaqueEnCours } from '../../../src/noyau/combat/attaqueEnCours';
import { incantationEnCours } from '../../../src/noyau/etapeDIncantation';

export const CATALOGUE = composerLeJeu(COMPOSITION);
export const [MARC, ANNA, CARL, DORA, EMIL] = [0, 1, 2, 3, 4];
export const etat = (o: Pick<PartieAuGroupe, 'partie'>) => o.partie.etat();

/** Ce que reçoit le siège `siege` de la bataille `d`, appliqué chez lui. */
export const chez = (d: PartieAuGroupe, siege: number): Jeu => {
  const recu = JSON.parse(JSON.stringify(instantaneDeLaCoop(partieVueDuSiege(etat(d), siege)))) as Record<string, unknown>;
  return { ...etat(d), ...appliquerLInstantane(recu, { ...etat(d), net: { ...initialNet(), mode: 'invite', mySeat: siege, roomCode: 'ABC234' } }).etat };
};
export const actif = (d: PartieAuGroupe): Combatant => {
  const b = etat(d).battle!;
  return b.combatants.find((c) => c.id === b.order[b.turn])!;
};

/** L'intention qu'attend la fenêtre qui tient la main sur `vue` : son geste attendu, le choix de qui n'a pas de préférence, ou
 *  sa sortie ; `null` : le siège de `vue` n'y peut rien. */
export function intentionDeLaFenetre(vue: Jeu): Intention | null {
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
export const pareils = (a: Jeu, b: Jeu): boolean => (Object.keys(b) as (keyof Jeu)[]).every((k) => k === 'refus' || a[k] === b[k]);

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
export const attaquerDeSaVue = (faits: Set<string>) => (vue: Jeu): Intention | null => {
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
export function jouer(d: PartieAuGroupe, sieges: readonly number[], fin: () => boolean, recus: ResultatDeLAppel[] = [], agir: (vue: Jeu) => Intention | null = () => null, faits: Set<string> = new Set()): number[] {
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
export const FINIR = { type: 'terminerLeTour', args: [] } as unknown as Intention;
export const auRound = (d: PartieAuGroupe, round: number) => () => !etat(d).battle || etat(d).battle!.over !== null || etat(d).battle!.round >= round;
export const membres = (s: EtatDeJeu, compagnie: string) => effectifDeLaCompagnie(s, compagnie).map((h) => ({ id: h.id, mort: h.dead ?? false, blessures: h.wounds.current, sac: (h.items ?? []).filter((i) => !i.capabilities?.isRations).map((i) => i.uid).sort() }));
/** Les ids des objets que le vainqueur emporte de l'écran de victoire de `s` : ceux des lignes qui ont un destinataire. */
export const emportes = (s: Jeu & CatalogueDeLaPartie): Set<string> => {
  const { gear = [], destinataires } = s.pendingVictory!;
  return new Set(gear.filter((g) => destinataires[g.uid]).flatMap((g) => objetsDeLaLigne(s, g).map((i) => i.uid)));
};
/** La table passe la bataille `d` en Auto, à ses réglages. */
export const passerEnAuto = (d: PartieAuGroupe): ResultatDeLAppel => jouerUnReglage(null, null, { type: 'preference', args: ['combat-cadence', 'auto'] }, d.partie)!;
/** Laisse à l'ordinateur la fin de la bataille `d`, où chacun du camp `vaincu` a une seule Blessure et nulle adresse, le dernier mort, l'autre camp touchant à chaque coup : l'hôte en Auto, qui répond aux fenêtres du monde, chaque siège d'un autre joueur fermé. */
export const finirParLOrdinateur = (d: PartieAuGroupe, vaincu: 'groupe' | 'ennemis' = 'ennemis'): void => {
  const [mort] = etat(d).battle!.combatants.flatMap((c) => (campOf(c) === vaincu ? [c.id] : [])).slice(-1);
  const quiSeBat = (c: Combatant, cc: number): Combatant => ({ ...c, characteristics: { ...c.characteristics, 'capacite-de-combat': cc, agilite: cc } });
  changerLaPartie(d.partie, ({ battle }) => ({ battle: { ...battle!, combatants: battle!.combatants.map((c) => (campOf(c) !== vaincu ? quiSeBat(c, 99) : { ...quiSeBat(c, 1), skills: [], wounds: { ...c.wounds, current: c.id === mort ? 0 : Math.min(1, c.wounds.current) }, ...(c.id === mort && { dead: true }) })) } }));
  etat(d).poserLeReseau(Object.keys(etat(d).net.seatNames).map(Number).filter((k) => k !== MARC).reduce(fermerLeSiege, etat(d).net));
  jouer(d, [MARC], () => etat(d).battle!.over !== null, [passerEnAuto(d)]);
};
/** Ouvre la rencontre de `o`, jusqu'au repos. */
export const ouvrirAuRepos = (o: PartieAuGroupe, jeu: typeof JEU) => {
  const d = ouvrirLaRencontre(o, jeu);
  jouerLesGestesAttendus(d, [d.lancement], {}, () => null);
  return d;
};

/** Les phrases du scénario de la bataille `s`, au rôle de chaque camp, le groupe d'abord. */
export const phrasesDe = (s: Jeu): string[] => { const { groupe, ennemis } = s.battle!.scenario!.annonce; return [groupe!, ennemis!]; };
