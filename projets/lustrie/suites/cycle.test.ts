/** Le parcours passe par les mêmes boutons que l'hôte. MyEdO/game#6497, #6504, #6509. */
import { expect, it } from 'vitest';
import { zonesDeLEcran } from '../../../src/hote/ecran';
import type { Bouton, Jeu } from '../../../src/hote/elements';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { jouerLeJeu, jouerLeResultat, type PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { projeter, PROJECTION_SANS_BORNE } from '../../../src/hote/projection';
import { reglerUneRegleMaison } from '../../../src/hote/reglesMaison';
import {
  domainesEnVue,
  effetDArgentDuGroupe,
  fenetreDuJeu,
  flowFromEffects,
  formatMoney,
  interludeEnVue,
  lieuDuGroupe,
  marchandEnVue,
  marcheEnVue,
  preferenceDef,
  toBrass,
  totalDesBourses,
  type ResultatDeLAppel,
} from '../../../src/noyau';
import { COLONIE, RELAIS_DU_COMPTOIR } from '../cote';
import { apres, cycle } from '../cycle';
import { ouvrir, ouvrirLInterlude } from '../partie';
import { jouerLeCombat } from '../../../src/hote/combat';
import { choisirSansJoueur } from '../../../src/hote/rencontre';

function zones(o: PartieDeLHote) {
  const s = o.partie.etat();
  return zonesDeLEcran(s, projeter(s, 0, o.lignes, PROJECTION_SANS_BORNE), fenetreADessiner(s), null, null, []);
}

function pilote(o: PartieDeLHote) {
  function agir(jeu: Jeu | ResultatDeLAppel) {
    const avant = o.partie.etat();
    const coup = 'issue' in jeu ? jouerLeResultat(o, jeu, null) : jouerLeJeu(o, jeu, null);
    expect(coup.resultats.find((r) => r.refus)?.refus).toBeFalsy();
    const suite = apres(o, 'issue' in jeu ? undefined : jeu, avant);
    expect(suite.refus).toBeFalsy();
    return [...coup.journal, ...suite.journal];
  }
  function passer(arret = () => false) {
    for (let i = 0; i < 2000; i++) {
      const s = o.partie.etat();
      const fen = fenetreADessiner(s);
      if (!fen || arret()) return;
      const z = zones(o);
      const gestes = [...z['fenetre.gestes'], ...z['groupe.heros'].flatMap((h) => h.elements)]
        .filter((e): e is Bouton => e.type === 'bouton' && 'type' in e.jeu && !e.refus);
      const reglages = z['fenetre.reglages'].flatMap((e) => (e.type === 'choix' || e.type === 'liste' ? e.valeurs : e.type === 'bouton' ? [e] : []))
        .filter((e) => 'type' in e.jeu && !e.refus);
      const defaut = JSON.stringify(choisirSansJoueur(fenetreDuJeu(s)!, s));
      const b = gestes.find((x) => x.focus) ?? gestes[0] ?? reglages.find((x) => x.focus) ?? reglages.find((x) => JSON.stringify(x.jeu) === defaut);
      if (!b) throw Error('Aucun geste pour ' + fenetreDuJeu(s)?.cle);
      agir(b.jeu);
    }
    throw Error('Le voyage ne se termine pas.');
  }
  function choisir(id: string) {
    passer();
    const c = cycle(o).commandes.find((x) => !x.refus && (x.id.startsWith(id) || x.destination === id));
    if (!c) throw Error('Choix absent ou refusé ' + id);
    agir(c.jouer());
  }
  return { agir, passer, choisir };
}

it('sans « Argent à gaspiller », n’annonce aucune perte et la clôture ne retire des 30 CO du départ que les jours de repos payés, sans que personne ait faim (LDB 57 l.36 ; MyEdO/game#7129)', () => {
  const o = ouvrir(7);
  const { passer } = pilote(o);
  const bourse = () => toBrass(totalDesBourses(o.partie.etat().party));
  try {
    expect(cycle(o).objectif).toBe('La première semaine');
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    expect(interludeEnVue(o.partie.etat())!.gaspille).toBeNull();
    const avant = bourse();
    expect(avant).toBe(toBrass({ gold: 30, silver: 0, brass: 0 }));
    const ecrites: ResultatDeLAppel['journal'] = [];
    const coup = jouerLeJeu(o, { type: 'fenetreValider', args: ['interlude'] }, null, (r) => ecrites.push(...r.journal));
    expect(coup.resultats.find((r) => r.refus)?.refus).toBeFalsy();
    const mouvements = ecrites.flatMap((l) => (l.de === 'journal' && l.entree.sorte === 'fait' && l.entree.fait.genre === 'argent' ? [l.entree.fait.valeur] : []));
    expect(mouvements.filter((v) => v < 0).length).toBeGreaterThan(0);
    expect(bourse()).toBe(avant + mouvements.reduce((n, v) => n + v, 0));
    expect(o.partie.etat().party.filter((h) => !h.dead && (h.hunger?.days ?? 0) > 0).map((h) => h.id)).toEqual([]);
  } finally { o.partie.fermer(); }
}, 60_000);

it('sous « Argent à gaspiller » cochée dans les réglages, annonce la perte réelle avant de clore et déduit la somme mise en planque (LDB 23 l.15, l.166)', () => {
  const o = ouvrir(7);
  const { passer, agir } = pilote(o);
  try {
    expect(reglerUneRegleMaison(null, {}, o.partie, 'argent-a-gaspiller', true)).not.toBeNull();
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    const vue = interludeEnVue(o.partie.etat())!;
    expect(vue.gaspille).toEqual({ gold: 30, silver: 0, brass: 0 });
    expect(cycle(o).aide).toContain(formatMoney(vue.gaspille!));
    expect(cycle(o).aide).toContain('Planquer');
    const { geste } = vue.heros.find((h) => h.depot.max >= 240)!.depot;
    agir({ type: geste.verbe, args: [...geste.args, 'planque', 240] });
    const montant = interludeEnVue(o.partie.etat())!.gaspille!;
    expect(montant).toEqual({ gold: 29, silver: 0, brass: 0 });
    expect(cycle(o).aide).toContain(formatMoney(montant));
    const recit = agir({ type: 'fenetreValider', args: ['interlude'] });
    expect(recit.some((l) => l.texte.includes(formatMoney(montant)))).toBe(true);
    expect(o.partie.etat().bank?.[0]?.brass).toBe(240);
  } finally { o.partie.fermer(); }
}, 60_000);

it('guide vers le relais puis propose une autre activité', () => {
  const o = ouvrir(7);
  const { passer, agir } = pilote(o);
  try {
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    expect(cycle(o).aide).toContain('Bâtir un établissement');
    const { id } = interludeEnVue(o.partie.etat())!.heros.find((h) => h.restantes > 0)!;
    agir({ type: 'fenetreChoisir', args: ['interlude', 'activite', 'batir-au-comptoir', id] });
    agir({ type: 'fenetreChoisir', args: ['interlude', 'batiment', RELAIS_DU_COMPTOIR, id] });
    expect(cycle(o).aide).toContain('Entreprendre');
    agir({ type: 'fenetreChoisir', args: ['interlude', 'pratiquer', true, id] });
    expect(lieuDuGroupe(o.partie.etat())?.services?.map((e) => e.kind.id)).toContain(RELAIS_DU_COMPTOIR);
    expect(cycle(o).aide).toContain('Déforestation');
  } finally { o.partie.fermer(); }
}, 60_000);

it('garde le choix de Déforestation au premier plan tant que le double quart reste à décider', () => {
  const o = ouvrir(86);
  const { passer, agir } = pilote(o);
  try {
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    const id = o.partie.etat().party[0].id;
    agir({ type: 'fenetreChoisir', args: ['interlude', 'activite', 'deforestation', id] });
    agir({ type: 'fenetreChoisir', args: ['interlude', 'pratiquer', true, id] });
    expect(fenetreDuJeu(o.partie.etat())?.cle).toBe('cascade');
    expect(cycle(o).objectif).toBe('Terminer l’activité en cours');
    expect(cycle(o).commandes).toEqual([]);
  } finally { o.partie.fermer(); }
}, 60_000);

it('suspend la reprise quand un héros ne marche plus, puis reprend quand il se réveille', () => {
  const o = ouvrir(48);
  const { passer, choisir } = pilote(o);
  try {
    choisir('terres-des-cendres');
    passer();
    const halte = cycle(o);
    expect(halte.objectif).toBe('Groupe immobilisé');
    expect(halte.commandes.find((c) => c.id === 'reprendreLeVoyage')?.refus).toBeTruthy();
    expect(halte.commandes.find((c) => c.id === 'ouvrirLeMedecin')?.refus).toBeTruthy();
    expect(halte.commandes.some((c) => c.id.startsWith('inventaire/') && !c.refus)).toBe(true);
    for (let nuit = 0; nuit < 5 && cycle(o).commandes.find((c) => c.id === 'reprendreLeVoyage')?.refus; nuit++) {
      choisir('ouvrirLeRepos');
      passer();
    }
    expect(cycle(o).commandes.find((c) => c.id === 'reprendreLeVoyage')?.refus).toBeNull();
    choisir('reprendreLeVoyage');
    passer();
    expect(lieuDuGroupe(o.partie.etat())?.id).toBe('terres-des-cendres');
  } finally { o.partie.fermer(); }
}, 60_000);

it('après l’épuisement du dernier marcheur sur la route, rapatrie la compagnie sans la recréer', () => {
  const o = ouvrir(71);
  const { passer, choisir } = pilote(o);
  try {
    const ids = o.partie.etat().party.map((h) => h.id);
    choisir('pyramides-des-lianes');
    choisir('entrerAuSite');
    choisir('fouille/excaver-la-pyramide/');
    passer();
    if (cycle(o).commandes.some((c) => c.id.startsWith('fouille/fuir-la-patrouille/'))) choisir('fouille/fuir-la-patrouille/');
    choisir('quitterLeSite');
    choisir('swamp-town');
    choisir('boutique/');
    choisir(COLONIE);
    passer();
    for (let i = 0; i < 6 && o.partie.etat().travelPlan; i++) {
      choisir('ouvrirLeRepos');
      passer(() => o.partie.etat().partyWiped);
    }
    expect(o.partie.etat().partyWiped).toBe(true);
    passer();
    expect(lieuDuGroupe(o.partie.etat())?.id).toBe(COLONIE);
    expect(o.partie.etat().party.map((h) => h.id)).toEqual(ids);
    expect(cycle(o).issue).toBeNull();
    choisir('convalescence');
    expect(o.partie.etat().interlude?.weeks).toBe(1);
  } finally { o.partie.fermer(); }
}, 60_000);

it('part, fouille, passe au marché et ne rouvre la semaine qu’après le récit du retour', () => {
  const o = ouvrir(7);
  const { passer, choisir } = pilote(o);
  const etat = o.partie.etat;
  try {
    expect(cycle(o).commandes).toEqual([]);
    passer();
    expect(cycle(o).aide).toContain('Pyramides des Lianes');
    choisir('pyramides-des-lianes');
    passer();
    expect(cycle(o).objectif).toBe('Explorer le site');
    choisir('entrerAuSite');
    expect(etat().site).toBeTruthy();
    expect(cycle(o).objectif).toBe('Fouiller les ruines');
    expect(cycle(o).commandes.some((c) => c.destination)).toBe(false);
    choisir('fouille/');
    choisir('quitterLeSite');
    passer();
    expect(cycle(o).aide).toContain('Swamp Town');
    choisir('swamp-town');
    passer();
    expect(cycle(o).objectif).toBe('Faire commerce');
    choisir('ouvrirLeMarche');
    passer(() => fenetreDuJeu(etat())?.cle === 'marcheDeTerre');
    expect(fenetreDuJeu(etat())?.cle).toBe('marcheDeTerre');
    const halle = zones(o)['fenetre.corps'];
    expect(halle.some((e) => e.id.startsWith('offre/'))).toBe(false);
    expect(halle.find((e) => e.id === 'marche/vide')?.type).toBe('ligne');
    expect(halle.find((e) => e.id === 'marche/production')).toMatchObject({ valeur: 'Bois, Produits de luxe' });
    expect(halle.find((e) => e.id === 'marche/demande')).toMatchObject({ valeur: 'Vivres' });
    choisir(COLONIE);
    passer(() => fenetreDuJeu(etat())?.cle === 'recitDeVoyage');
    const arrivee = etat();
    expect(lieuDuGroupe(arrivee)?.id).toBe(COLONIE);
    expect(arrivee.interlude).toBeFalsy();
    passer(() => !!etat().interlude);
    expect(arrivee.travelRecap?.status).toBe('arrived');
    expect(etat().travelRecap).toBeFalsy();
    expect(etat().interlude?.weeks).toBe(1);
    expect(cycle(o).objectif).toBe('De retour au comptoir');
    expect(cycle(o).commandes).toEqual([]);
  } finally { o.partie.fermer(); }
}, 60_000);

it('la ruine annoncée ne devient une défaite qu’au prochain interlude', () => {
  // Lustria 87 l.15. Cette compagnie tire « Ruine des cités » à la première semaine.
  const o = ouvrir(37);
  const { passer, choisir } = pilote(o);
  try {
    passer();
    expect(o.partie.etat().ruinesAnnoncees[COLONIE]).toBeTruthy();
    expect(cycle(o).issue).toBeNull();
    expect(cycle(o).aide).toContain('au prochain interlude');
    choisir('swamp-town');
    choisir(COLONIE);
    passer(() => cycle(o).issue === 'defaite');
    expect(o.partie.etat().ruinesAnnoncees[COLONIE]).toBeFalsy();
    expect(cycle(o)).toMatchObject({ issue: 'defaite', commandes: [] });
  } finally { o.partie.fermer(); }
}, 60_000);

it('sous la 4e, vend à Skeggi le joyau des Bassins de Jade, au prix annoncé (Lustria 85 l.7, #6506)', () => {
  const o = ouvrir(8, '4e');
  try {
    const { choisir, agir } = pilote(o);
    choisir('bassins-de-jade');
    choisir('entrerAuSite');
    choisir('fouille/eviter-la-patrouille');
    choisir('fouille/plonger-dans-les-ruines');
    choisir('fouille/fuir-la-patrouille');
    choisir('quitterLeSite');
    choisir(COLONIE);
    choisir('depart/mer-skeggi/');
    choisir('boutique');
    const boutique = () => marchandEnVue(o.partie.etat(), o.partie.etat().catalogue)!;
    const avant = boutique();
    const joyau = avant.vente.heros.flatMap((h) => h.possessions).find((p) => p.objet === 'joyau')!;
    expect(joyau).toMatchObject({ gain: { gold: 3, silver: 0, brass: 0 }, refus: null });
    agir({ type: joyau.basculer.verbe, args: [...joyau.basculer.args] });
    const lot = boutique().vente;
    expect(lot.total).toEqual(joyau.gain);
    expect(lot.vendre.refus).toBeNull();
    expect(cycle(o).aide).toContain(formatMoney(lot.total));
    agir({ type: lot.vendre.geste.verbe, args: [...lot.vendre.geste.args] });
    expect(boutique().bourse).toEqual({ ...avant.bourse, gold: avant.bourse.gold + 3 });
    expect(o.partie.etat().party.flatMap((h) => h.items ?? []).some((it) => it.uid === joyau.uid)).toBe(false);
  } finally { o.partie.fermer(); }
}, 60_000);

it('établit la colonie quand les constructions franchissent les deux paliers', () => {
  const o = ouvrir(10);
  const { passer, agir } = pilote(o);
  try {
    passer();
    agir(o.partie.jouerLeFlowDeScene({
      label: 'Livraison de bois pour les trois chantiers',
      flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'apporterDuFret', cargo: { id: 'bois-mer' }, enc: 200 }] }]),
    }));
    agir(ouvrirLInterlude(o));
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    for (const [i, batiment] of ['ferme', 'monument', 'lieu-de-divertissement'].entries()) {
      expect(cycle(o).issue).toBeNull();
      const id = o.partie.etat().party[i]!.id;
      const choisir = (axe: string, valeur: string | boolean) =>
        agir({ type: 'fenetreChoisir', args: ['interlude', axe, valeur, id] });
      choisir('activite', 'construction');
      choisir('batiment', batiment);
      if (batiment === 'monument') { choisir('dieu', 'sigmar'); choisir('benediction', 'benediction-de-bataille'); }
      choisir('pratiquer', true);
    }
    expect(domainesEnVue(o.partie.etat()).find((d) => d.ici)).toMatchObject({ taille: 2, richesse: 2 });
    expect(cycle(o).issue).toBe('victoire');
    passer();
    expect(cycle(o).objectif).toBe('Victoire · Colonie établie');
    const trajet = cycle(o).commandes.find((c) => c.destination && !c.refus)!;
    agir(trajet.jouer());
    expect(cycle(o).issue).toBe('victoire');
    expect(cycle(o).objectif).not.toContain('Victoire');
  } finally { o.partie.fermer(); }
}, 60_000);

it.each([
  ['terres-des-cendres', 'victoire'],
  ['bassins-de-jade', 'defaite'],
])('affronte le maître à %s, puis revient en exploration après la %s (#6505)', (lieu, issue) => {
  const o = ouvrir(8);
  const etat = o.partie.etat;
  const cadence = preferenceDef('combat-cadence')!;
  const avant = cadence.get();
  try {
    const { choisir, passer } = pilote(o);
    choisir(lieu);
    choisir('entrerAuSite');
    passer();
    const id = etat().prochainId;
    const combat = cycle(o).commandes.find((c) => c.id === 'affronterLeMaitre');
    expect(combat?.refus).toBeNull();
    expect(etat().prochainId).toBe(id);
    cadence.set('auto');
    const entree = combat!.jouer();
    if (!('issue' in entree)) throw new Error('La rencontre doit être entrée.');
    expect(etat().battle).toBeTruthy();
    expect(jouerLeCombat(o, [entree], { choisir: choisirSansJoueur }).issue).toBe(issue);
    expect(etat().battle).toBeNull();
    const ici = lieuDuGroupe(etat());
    expect(ici?.id).toBe(issue === 'victoire' ? lieu : COLONIE);
    expect(etat().scene?.id).toBe(ici?.scene.id);
    expect(cycle(o).commandes.some((c) => c.id === 'affronterLeMaitre')).toBe(false);
    if (issue === 'victoire') {
      expect(cycle(o).commandes.some((c) => c.id.startsWith('fouille/butin-des-profanateurs/') && !c.refus)).toBe(true);
    } else {
      expect(etat().site).toBeNull();
      expect(cycle(o).issue).toBeNull();
      expect(cycle(o).commandes.length).toBeGreaterThan(0);
    }
  } finally {
    cadence.set(avant);
    o.partie.fermer();
  }
}, 60_000);

it('achète une partie du bois de Swamp Town et charge le lot sur la cogue (#6506, MSRC 13)', () => {
  const o = ouvrir(3);
  const { passer, choisir, agir } = pilote(o);
  const etat = o.partie.etat;
  const marche = () => marcheEnVue(etat(), etat().catalogue)!;
  const decision = (valeur: unknown) => {
    const bouton = zones(o)['fenetre.reglages'].flatMap((e) => e.type === 'choix' ? e.valeurs : [])
      .find((b) => !b.refus && 'type' in b.jeu && b.jeu.args[2] === valeur);
    if (!bouton) throw Error('Décision du marché absente ' + valeur);
    agir(bouton.jeu);
  };
  try {
    for (const id of ['pyramides-des-lianes', 'entrerAuSite', 'fouille/', 'quitterLeSite', 'swamp-town']) choisir(id);
    passer();
    // Le financement ici isole l'achat d'une vente préalable.
    agir(o.partie.jouerLeFlowDeScene({ label: 'Avance du marchand', flow: flowFromEffects([effetDArgentDuGroupe({ gold: 100 })]) }));
    choisir('ouvrirLeMarche');
    passer(() => fenetreDuJeu(etat())?.cle === 'marcheDeTerre');
    const offre = zones(o)['fenetre.corps'].find((e) => e.id === 'offre/bois-terre');
    const achat = offre?.type === 'entite' && offre.elements.find((e) => e.id === 'acheter');
    if (!achat || achat.type !== 'bouton') throw new Error('Bouton d’achat du bois absent.');
    const bois = () => marche().offres.find((e) => e.id === 'bois-terre')!;
    const stock = bois().dispo;
    const libre = marche().porteurs[0].libre;
    agir(achat.jeu);
    agir({ type: 'fenetreChoisir', args: ['marcheDeTerre', 'encombrement', 20] });
    expect(bois().acheter.enc).toBe(20);
    decision(true);
    decision('acheter');
    passer(() => fenetreDuJeu(etat())?.cle === 'marcheDeTerre');
    expect(bois().dispo).toBe(stock - 20);
    expect(marche().porteurs[0].libre).toBe(libre - 20);
    expect(marche().cargaison[0].lots[0]).toMatchObject({ cargo: 'bois-terre', enc: 20 });
    expect(zones(o)['fenetre.corps'].some((e) => e.id.startsWith('lot/'))).toBe(true);
  } finally { o.partie.fermer(); }
}, 60_000);
