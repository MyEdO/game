/** Le pilote de la partie de Lustrie au clic : il joue les gestes que l'hôte présente (`fenetre.gestes`, choix dépliés,
 *  et ceux des héros), puis le relais du cycle (`apres`). Partagé par les suites, la recette et l'équilibrage
 *  (`.claude/rules/tests.md`). MyEdO/game#6497, #2853 */
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import type { Bouton, Jeu } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, jouerLeResultat, refusDesResultats, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { projeter } from '../../src/hote/projection';
import { PROJECTION_SANS_BORNE } from '../../src/hote/formesDeLaProjection';
import { fenetreDuJeu, type Coeur, type ResultatDeLAppel } from '../../src/noyau';
import { apres, cycle } from './cycle';
import { ouvrir } from './partie';

/** Les gestes au plus qu'une passe joue avant de déclarer la partie bloquée. */
const BORNE = 180;

export function pilote(o: PartieDeLHote) {
  const etat = o.partie.etat;
  function zones(fenetre = fenetreADessiner(etat())) {
    const s = etat();
    return zonesDeLEcran(s, projeter(s, 0, o.lignes, PROJECTION_SANS_BORNE), fenetre, null, null, []);
  }
  /** Joue `jeu`, puis le relais du cycle ; lève le premier refus. */
  function agir(jeu: Jeu | ResultatDeLAppel) {
    const avant = etat();
    const coup = 'issue' in jeu ? jouerLeResultat(o, jeu, null) : jouerLeJeu(o, jeu, null);
    const suite = apres(o, 'issue' in jeu ? undefined : jeu, avant);
    const refus = refusDesResultats(o, coup.resultats) ?? suite.refus;
    if (refus) throw new Error(refus);
    return [...coup.journal, ...suite.journal];
  }
  /** Clique le geste en `focus`, sinon le premier non refusé, sinon le premier réglage ni refusé ni pressé, tant qu'une
   *  fenêtre est ouverte et que `arret` est faux. */
  function passer(arret = () => false) {
    for (let i = 0; i < BORNE; i++) {
      const fenetre = fenetreADessiner(etat());
      if (!fenetre || arret()) return;
      const z = zones(fenetre);
      const gestes = [...z['fenetre.gestes'].flatMap((e) => (e.type === 'choix' ? e.valeurs : [e])), ...z['groupe.heros'].flatMap((h) => h.elements)]
        .filter((e): e is Bouton => e.type === 'bouton' && 'type' in e.jeu && !e.refus);
      const reglage = z['fenetre.reglages'].flatMap((e) => e.type === 'choix' || e.type === 'liste' ? e.valeurs : [])
        .find((x) => !x.refus && !x.presse);
      const b = gestes.find((x) => x.focus) ?? gestes[0] ?? reglage;
      if (!b) throw new Error('Aucun geste pour ' + fenetreDuJeu(etat())?.cle);
      agir(b.jeu);
    }
    throw new Error('Limite de ' + BORNE + ' gestes atteinte dans ' + fenetreDuJeu(etat())?.cle);
  }
  /** Le jeu de la première commande du cycle ouverte dont l'id commence par `id` ou qui mène à `id`. */
  function commande(id: string) {
    const c = cycle(o).commandes.find((x) => !x.refus && (x.id.startsWith(id) || x.destination === id));
    if (!c) throw new Error('Commande indisponible ' + id + ' · ' + (cycle(o).commandes.find((x) => x.id === id)?.refus ?? cycle(o).objectif));
    return c.jouer();
  }
  function choisir(id: string) {
    passer();
    agir(commande(id));
  }
  /** Joue la valeur `valeur` d'un choix des réglages de la fenêtre. */
  function decider(valeur: unknown) {
    const b = zones()['fenetre.reglages'].flatMap((e) => e.type === 'choix' ? e.valeurs : [])
      .find((x) => !x.refus && 'type' in x.jeu && x.jeu.args[2] === valeur);
    if (!b) throw new Error('Décision indisponible ' + String(valeur));
    agir(b.jeu);
  }
  /** Entreprend l'Activité `activite` du héros `heros` à l'interlude, sur le bâtiment `batiment` s'il s'en choisit un. */
  function pratiquer(heros: string, activite: string, batiment?: string) {
    for (const [axe, valeur] of [['activite', activite], ...(batiment ? [['batiment', batiment]] : []), ['pratiquer', true]]) {
      agir({ type: 'fenetreChoisir', args: ['interlude', axe, valeur, heros] });
    }
  }
  return { zones, agir, passer, commande, choisir, decider, pratiquer };
}

/** Les graines essayées au plus. */
const GRAINES = 200;

/** La première partie, de la graine 1 en montant, que `parcours` mène à son terme, laissée ouverte à ce point, et ce qu'il y
 *  rend ; `false`, `undefined` ou un geste refusé en route écarte la graine. Tout lot qui ajoute un jet au monde décale les dés d'une graine fixe. MyEdO/game#7188 */
export function premierePartie<T>(parcours: (o: PartieDeLHote) => T | false | undefined, coeur?: Coeur): { graine: number; o: PartieDeLHote; rendu: T } {
  let refus: unknown;
  for (let graine = 1; graine <= GRAINES; graine++) {
    const o = ouvrir(graine, { coeur });
    try {
      const rendu = parcours(o);
      if (rendu !== false && rendu !== undefined) return { graine, o, rendu };
    } catch (e) { refus = e; }
    o.partie.fermer();
  }
  throw new Error(`Aucune graine de 1 à ${GRAINES} ne mène « ${parcours.name} » à son terme.`, { cause: refus });
}

/** Ce que dort un marcheur tombé en route (`immobilises`) : la fin de son Étape et la nuit qui la suit. */
const SOMMEIL_MIN = 36 * 60;

/** Le départ aux Terres des cendres s'arrête en route, un héros couché par `coucher`, `SOMMEIL_MIN` minutes durant. */
export const immobilises = (coucher: (etat: ReturnType<PartieDeLHote['partie']['etat']>, minutes: number) => void) => function immobilises(o: PartieDeLHote): boolean {
  const { passer, commande, agir } = pilote(o);
  passer();
  agir(commande('terres-des-cendres'));
  passer(() => !!o.partie.etat().travelPlan?.kmDone);
  coucher(o.partie.etat(), SOMMEIL_MIN);
  passer();
  return cycle(o).objectif === 'Groupe immobilisé';
};
