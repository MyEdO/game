/** Le parcours passe par les mêmes boutons que l'hôte. MyEdO/game#6497, #6504, #6509. */
import { expect, it } from 'vitest';
import { jouerLeJeu, type PartieDeLHote } from '../../../src/hote/jouerLeJeu';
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
import { t } from '../../../src/i18n';
import { garanti } from '../../../src/lib/garanti';
import { cycle } from '../cycle';
import { coucherUnMarcheur } from '../../../src/noyau/marcheurTombe.testkit';
import { immobilises, pilote, premierePartie } from '../pilote.testkit';
import { ouvrir, ouvrirLInterlude } from '../partie';
import { jouerLeCombat } from '../../../src/hote/combat';

it('sans « Argent à gaspiller », n’annonce aucune perte et la clôture ne retire de la bourse que les jours de repos payés, sans que personne ait faim (LDB 57 l.36 ; MyEdO/game#7129)', () => {
  const o = ouvrir(9);
  const { passer } = pilote(o);
  const bourse = () => toBrass(totalDesBourses(o.partie.etat().party));
  try {
    expect(cycle(o).objectif).toBe('La première semaine');
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    expect(interludeEnVue(o.partie.etat())!.gaspille).toBeNull();
    const avant = bourse();
    const ecrites: ResultatDeLAppel['journal'] = [];
    const coup = jouerLeJeu(o, { type: 'fenetreValider', args: ['interlude'] }, null, (r) => ecrites.push(...r.journal));
    expect(coup.resultats.find((r) => r.refus)?.refus).toBeFalsy();
    const mouvements = ecrites.flatMap((l) => (l.de === 'journal' && l.entree.sorte === 'fait' && l.entree.fait.genre === 'argent' ? [l.entree.fait.valeur] : []));
    expect(mouvements.filter((v) => v < 0).length).toBeGreaterThan(0);
    expect(bourse()).toBe(avant + mouvements.reduce((n, v) => n + v, 0));
    expect(o.partie.etat().party.filter((h) => !h.dead && (h.hunger?.days ?? 0) > 0).map((h) => h.id)).toEqual([]);
  } finally { o.partie.fermer(); }
}, 60_000);

it('sous « Argent à gaspiller » cochée dans les réglages, annonce la perte réelle avant de clore et déduit la somme mise en planque (LDB 23 l.15, l.164)', () => {
  const o = ouvrir(9);
  const { passer, agir } = pilote(o);
  try {
    expect(reglerUneRegleMaison(null, {}, o.partie, 'argent-a-gaspiller', true)).not.toBeNull();
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    const bourses = toBrass(totalDesBourses(o.partie.etat().party));
    const vue = interludeEnVue(o.partie.etat())!;
    expect(toBrass(vue.gaspille!)).toBe(bourses);
    expect(cycle(o).aide).toContain(formatMoney(vue.gaspille!));
    expect(cycle(o).aide).toContain('Planquer');
    const { geste } = vue.heros.find((h) => h.depot!.max >= 240)!.depot!;
    agir({ type: geste.verbe, args: [...geste.args, 'planque', 240] });
    const montant = interludeEnVue(o.partie.etat())!.gaspille!;
    expect(toBrass(montant)).toBe(bourses - 240);
    expect(cycle(o).aide).toContain(formatMoney(montant));
    const ecrites: ResultatDeLAppel['journal'] = [];
    jouerLeJeu(o, { type: 'fenetreValider', args: ['interlude'] }, null, (r) => ecrites.push(...r.journal));
    const gaspillees = ecrites.flatMap((l) => (l.de === 'journal' && l.entree.sorte === 'fait' && l.entree.fait.genre === 'argent' && l.entree.source?.libelle === t('if.gaspillage') ? [l.entree.fait.valeur] : []));
    expect(gaspillees.reduce((n, v) => n + v, 0)).toBe(-toBrass(montant));
    expect(o.partie.etat().bank?.[0]?.brass).toBe(240);
  } finally { o.partie.fermer(); }
}, 60_000);

it('chaque façon de mener un véhicule à moteur est une offre à elle, le rythme forcé compris (EW 16 l.37-39)', () => {
  const o = ouvrir(11);
  const { passer } = pilote(o);
  try {
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    const s = o.partie.etat();
    const aMoteur = s.catalogue['vehicles.json'].filter((v) => v.propulsions?.some((p) => 'm' in p));
    const metiers = s.catalogue['propulsions.json'].flatMap((p) => (p.machiniste ? [{ ...p.machiniste.skill, characteristic: 'dexterite', advances: 10 }] : []));
    const garage = {
      ...s, interlude: null, pendingCascade: null, party: s.party.map((h) => ({ ...h, skills: [...h.skills, ...metiers] })),
      possessions: aMoteur.map((v) => ({ uid: v.id, ownerId: s.party[0].id, nature: 'vehicule', vehicleId: v.id, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [] })),
    } as unknown as typeof s;
    const departs = cycle({ ...o, partie: { ...o.partie, etat: () => garage } }).commandes.filter((c) => c.id.startsWith('depart/'));
    const rythmes = departs.filter((c) => JSON.stringify(c.jouer()).includes('"rythme"'));
    expect(rythmes.length, 'prémisse : un rythme forcé s’offre').toBeGreaterThan(1);
    expect(new Set(departs.map((c) => c.id)).size).toBe(departs.length);
  } finally { o.partie.fermer(); }
}, 60_000);

it('guide vers le relais puis propose une autre activité', () => {
  const o = ouvrir(11);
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
  const { passer, pratiquer } = pilote(o);
  try {
    passer(() => o.partie.etat().interlude?.phase === 'activities');
    pratiquer(o.partie.etat().party[0].id, 'deforestation');
    expect(fenetreDuJeu(o.partie.etat())?.cle).toBe('cascade');
    expect(cycle(o).objectif).toBe('Terminer l’activité en cours');
    expect(cycle(o).commandes).toEqual([]);
  } finally { o.partie.fermer(); }
}, 60_000);

it('suspend la reprise quand un héros ne marche plus, puis reprend quand il se réveille', () => {
  const { o } = premierePartie(immobilises(coucherUnMarcheur));
  const { passer, choisir } = pilote(o);
  try {
    const halte = cycle(o);
    expect(halte.commandes.find((c) => c.id === 'reprendreLeVoyage')?.refus).toBeTruthy();
    expect(halte.commandes.some((c) => c.id.startsWith('inventaire/') && !c.refus)).toBe(true);
    // Une maladie peut tenir le dormeur plus longtemps que la halte du test. LDB 20 l.164
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'cureDisease', count: 9 }] }]) });
    for (let nuit = 0; nuit < 5 && cycle(o).commandes.find((c) => c.id === 'reprendreLeVoyage')?.refus; nuit++) {
      choisir('ouvrirLeRepos');
      passer();
    }
    expect(cycle(o).commandes.find((c) => c.id === 'reprendreLeVoyage')?.refus).toBeNull();
    const parcourus = garanti(o.partie.etat().travelPlan, 'travelPlan', 'trajet interrompu').kmDone;
    choisir('reprendreLeVoyage');
    passer();
    expect(o.partie.etat().travelPlan?.kmDone ?? Infinity, 'le groupe avance ou arrive').toBeGreaterThan(parcourus);
  } finally { o.partie.fermer(); }
}, 60_000);

it('après l’épuisement du dernier marcheur sur la route, rapatrie la compagnie sans la recréer', () => {
  const { o } = premierePartie(immobilises(coucherUnMarcheur));
  const { passer, choisir } = pilote(o);
  try {
    const ids = o.partie.etat().party.map((h) => h.id);
    const dansUneHeure = (Math.floor(o.partie.etat().gameTime / 60) + 1) % 24;
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }] }, { type: 'setTime', heure: dansUneHeure }]) });
    expect(o.partie.etat().partyWiped).toBe(true);
    passer();
    expect(lieuDuGroupe(o.partie.etat())?.id).toBe(COLONIE);
    expect(o.partie.etat().party.map((h) => h.id)).toEqual(ids);
    expect(cycle(o).issue).toBeNull();
    choisir('convalescence');
    expect(o.partie.etat().interlude?.semaines).toBe(1);
  } finally { o.partie.fermer(); }
}, 60_000);

/** Une fouille, le marché de Swamp Town, et la compagnie rentre au comptoir. */
function fouilleEtRentre(o: PartieDeLHote): boolean {
  const { passer, choisir } = pilote(o);
  for (const id of ['pyramides-des-lianes', 'entrerAuSite', 'fouille/', 'quitterLeSite', 'swamp-town', 'ouvrirLeMarche']) choisir(id);
  passer(() => fenetreDuJeu(o.partie.etat())?.cle === 'marcheDeTerre');
  choisir(COLONIE);
  passer(() => fenetreDuJeu(o.partie.etat())?.cle === 'recitDeVoyage');
  return lieuDuGroupe(o.partie.etat())?.id === COLONIE && o.partie.etat().travelRecap?.status === 'arrived';
}

it('part, fouille, passe au marché et ne rouvre la semaine qu’après le récit du retour', () => {
  const trouvee = premierePartie(fouilleEtRentre);
  trouvee.o.partie.fermer();
  const o = ouvrir(trouvee.graine);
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
    const boutiques = cycle(o).commandes.filter((c) => c.id.startsWith('boutique/')).map((c) => c.titre);
    expect(boutiques).toEqual(['Port · Acheter un navire', 'Vendre le butin · Boutique']);
    choisir('ouvrirLeMarche');
    passer(() => fenetreDuJeu(etat())?.cle === 'marcheDeTerre');
    expect(fenetreDuJeu(etat())?.cle).toBe('marcheDeTerre');
    choisir(COLONIE);
    passer(() => fenetreDuJeu(etat())?.cle === 'recitDeVoyage');
    const arrivee = etat();
    expect(lieuDuGroupe(arrivee)?.id).toBe(COLONIE);
    expect(arrivee.interlude).toBeFalsy();
    passer(() => !!etat().interlude);
    expect(arrivee.travelRecap?.status).toBe('arrived');
    expect(etat().travelRecap).toBeFalsy();
    expect(etat().interlude?.semaines).toBe(1);
    expect(cycle(o).objectif).toBe('De retour au comptoir');
    expect(cycle(o).commandes).toEqual([]);
  } finally { o.partie.fermer(); }
}, 60_000);

/** Le marché de Swamp Town s'ouvre sans aucune offre. */
function halleSansOffre(o: PartieDeLHote): boolean {
  const { passer, choisir } = pilote(o);
  choisir('swamp-town');
  choisir('ouvrirLeMarche');
  passer(() => fenetreDuJeu(o.partie.etat())?.cle === 'marcheDeTerre');
  return marcheEnVue(o.partie.etat(), o.partie.etat().catalogue)?.offres.length === 0;
}

it('la halle sans offre le dit, avec ce que le lieu produit et demande', () => {
  const { o } = premierePartie(halleSansOffre);
  try {
    const halle = pilote(o).zones()['fenetre.corps'];
    expect(halle.some((e) => e.id.startsWith('offre/'))).toBe(false);
    expect(halle.find((e) => e.id === 'marche/vide')?.type).toBe('ligne');
    expect(halle.find((e) => e.id === 'marche/production')).toMatchObject({ valeur: 'Bois, Produits de luxe' });
    expect(halle.find((e) => e.id === 'marche/demande')).toMatchObject({ valeur: 'Vivres' });
  } finally { o.partie.fermer(); }
}, 60_000);

/** La compagnie tire « Ruine des cités » à la première semaine. Lustria 87 l.15 */
function ruineAnnoncee(o: PartieDeLHote): boolean {
  pilote(o).passer();
  return !!o.partie.etat().ruinesAnnoncees[COLONIE];
}

it('la ruine annoncée ne devient une défaite qu’au prochain interlude', () => {
  const { o } = premierePartie(ruineAnnoncee);
  const { passer, choisir } = pilote(o);
  try {
    expect(cycle(o).issue).toBeNull();
    expect(cycle(o).aide).toContain('au prochain interlude');
    choisir('swamp-town');
    choisir(COLONIE);
    passer(() => cycle(o).issue === 'defaite');
    expect(o.partie.etat().ruinesAnnoncees[COLONIE]).toBeFalsy();
    expect(cycle(o)).toMatchObject({ issue: 'defaite', commandes: [] });
  } finally { o.partie.fermer(); }
}, 60_000);

/** La compagnie, arrivée à Swamp Town, y ouvre la boutique, un joyau au sac. */
function porteUnJoyauALaBoutique(o: PartieDeLHote): boolean {
  const { agir, choisir, passer } = pilote(o);
  choisir('swamp-town');
  passer();
  agir(o.partie.jouerLeFlowDeScene({ label: 'Trouvaille', flow: flowFromEffects([{ type: 'ops', on: 'membreAuHasard', ops: [{ op: 'giveTrapping', objet: { id: 'joyau' } }] }]) }));
  choisir('boutique');
  return !!marchandEnVue(o.partie.etat(), o.partie.etat().catalogue)?.vente.heros.some((h) => h.possessions.some((p) => p.objet === 'joyau'));
}

it('sous la 4e, vend un joyau à Swamp Town au prix annoncé (Lustria 85 l.7, #6506)', () => {
  const { o } = premierePartie(porteUnJoyauALaBoutique, '4e');
  try {
    const { agir } = pilote(o);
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

/** Quatre chantiers bâtis à la première semaine, le domaine à ses deux paliers ; les deux Fermes ravitaillent les deux autres
 *  (Lustria 86 l.30). */
function batitLesQuatreChantiers(o: PartieDeLHote): boolean {
  const { passer, agir } = pilote(o);
  passer();
  agir(o.partie.jouerLeFlowDeScene({
    label: 'Livraison de bois pour les quatre chantiers',
    flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'apporterDuFret', cargo: { id: 'bois-mer' }, enc: 300 }] }]),
  }));
  agir(ouvrirLInterlude(o));
  passer(() => o.partie.etat().interlude?.phase === 'activities');
  for (const [i, batiment] of ['ferme', 'ferme', 'monument', 'lieu-de-divertissement'].entries()) {
    expect(cycle(o).issue).toBeNull();
    const id = o.partie.etat().party[i]!.id;
    const choisir = (axe: string, valeur: string | boolean) =>
      agir({ type: 'fenetreChoisir', args: ['interlude', axe, valeur, id] });
    choisir('activite', 'construction');
    choisir('batiment', batiment);
    if (batiment === 'monument') { choisir('dieu', 'sigmar'); choisir('benediction', 'benediction-de-bataille'); }
    choisir('pratiquer', true);
  }
  const ici = domainesEnVue(o.partie.etat()).find((d) => d.ici);
  return ici?.taille === 2 && ici.richesse === 2;
}

it('établit la colonie quand les constructions franchissent les deux paliers', () => {
  const { o } = premierePartie(batitLesQuatreChantiers);
  const { passer, agir } = pilote(o);
  try {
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
  ['terres-des-cendres', 'victoire', 40],
  ['bassins-de-jade', 'fuite', -10],
])('affronte le maître à %s, puis revient en exploration après la %s (#6505)', (lieu, issue, renfort) => {
  const cadence = preferenceDef('combat-cadence')!;
  const avant = cadence.get();
  cadence.set('auto');
  /** La partie entre au site, y affronte le maître à la force que l'issue demande (`renfort`) et finit le combat par l'issue du cas. */
  function affronteLeMaitre(jouee: PartieDeLHote): boolean {
    const { choisir, passer, agir } = pilote(jouee);
    choisir(lieu);
    choisir('entrerAuSite');
    passer();
    agir(jouee.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: (['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance'] as const)
      .map((characteristic) => ({ op: 'charMod' as const, characteristic, mod: renfort, durationHours: 24 })) }]) }));
    const id = jouee.partie.etat().prochainId;
    const combat = cycle(jouee).commandes.find((c) => c.id === 'affronterLeMaitre' && !c.refus);
    if (jouee.partie.etat().prochainId !== id) throw new Error('Lire les gestes du cycle forge un id.');
    const entree = combat?.jouer();
    return !!entree && 'issue' in entree && !!jouee.partie.etat().battle
      && jouerLeCombat(jouee, [entree]).issue === issue;
  }
  const { o } = premierePartie(affronteLeMaitre);
  const etat = o.partie.etat;
  try {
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
    o.partie.fermer();
    cadence.set(avant);
  }
}, 60_000);

/** Le bouton d'achat du bois au marché de terre ouvert de `o` ; `undefined` sans offre de bois. */
function achatDuBois(o: PartieDeLHote) {
  const offre = pilote(o).zones()['fenetre.corps'].find((e) => e.id === 'offre/bois-terre');
  const achat = offre?.type === 'entite' ? offre.elements.find((e) => e.id === 'acheter') : undefined;
  return achat?.type === 'bouton' ? achat : undefined;
}

/** Le marché de Swamp Town, où le bois est à vendre. */
function auMarcheDuBois(o: PartieDeLHote): boolean {
  const { passer, choisir, agir } = pilote(o);
  choisir('swamp-town');
  passer();
  // Le financement ici isole l'achat d'une vente préalable.
  agir(o.partie.jouerLeFlowDeScene({ label: 'Avance du marchand', flow: flowFromEffects([effetDArgentDuGroupe({ gold: 100 })]) }));
  choisir('ouvrirLeMarche');
  passer(() => fenetreDuJeu(o.partie.etat())?.cle === 'marcheDeTerre');
  return achatDuBois(o) !== undefined;
}

it('achète une partie du bois de Swamp Town et charge le lot sur la cogue (#6506, MSRC 40)', () => {
  const { o } = premierePartie(auMarcheDuBois);
  const { zones, passer, agir, decider } = pilote(o);
  const etat = o.partie.etat;
  const marche = () => marcheEnVue(etat(), etat().catalogue)!;
  try {
    const achat = achatDuBois(o)!;
    const bois = () => marche().offres.find((e) => e.id === 'bois-terre')!;
    const stock = bois().dispo;
    const libre = marche().porteurs[0].libre;
    agir(achat.jeu);
    agir({ type: 'fenetreChoisir', args: ['marcheDeTerre', 'encombrement', 20] });
    expect(bois().acheter.enc).toBe(20);
    decider(true);
    decider('acheter');
    passer(() => fenetreDuJeu(etat())?.cle === 'marcheDeTerre');
    expect(bois().dispo).toBe(stock - 20);
    expect(marche().porteurs[0].libre).toBe(libre - 20);
    expect(marche().cargaison[0].lots[0]).toMatchObject({ cargo: 'bois-terre', enc: 20 });
    expect(zones()['fenetre.corps'].some((e) => e.id.startsWith('lot/'))).toBe(true);
  } finally { o.partie.fermer(); }
}, 60_000);
