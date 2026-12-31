/** La carte du tour et la cité de la semaine. */
import { type Entite, type Ligne, motifsDesPlans } from '../../../src/hote/elements';
import { EN_MEMOIRE, REPARTIR, type Seance, aLaSemaine, auJourLeJour, etat } from './seance';
import { type EcranDeLaCarte, ICONES_DE_LA_CARTE, ouvrirLEcranDeLaCarte } from '../ecranDeLaCarte';
import { groupeALaTable } from '../../../src/hote/joueurDeCampagne';
import { t } from '../../../src/i18n';
import { quandDuMonde } from '../../../src/hote/projection';
import { bandeEnScene, enScene, jourDeRoute } from '../../../src/hote/enScene';
import { dessinDeLIcone } from '../../../src/hote/icones';
import { cartesDesHeros } from '../../kit/lieuOuvert';
import { dessinerLesElements, journalAuPied } from '../../kit/elements';
import { glose } from '../../kit/textes';
import type { GesteEnRond } from '../../kit/kit';
import { carteEnScene } from '../../../src/hote/carteEnScene';
import { campEnScene, citeEnScene } from '../../../src/hote/citeEnScene';
import { alleger, auPied, bourseDeLaBande } from './compagnie';
import { COMMANDES } from '../../kit/commandes';
import { affairesDuGroupe } from '../../kit/grandeScene';
import { barreDuProjet } from './barre';
import { semaineQuiPasse } from '../../../src/hote/bilanDeLaSemaine';

/** Une ligne du journal que la scène du groupe dit : ni la date d'un jour, ni ce que son récit tait. */
export const deScene = (l: Ligne): boolean => !l.horsRecit && !l.id.startsWith('journal/jour/');
/** Les lignes `lignes`, une ligne redite d'affilée dite une fois, avec son compte. */
export const sansRepetition = (lignes: readonly Ligne[]): Ligne[] => lignes
  .reduce<{ ligne: Ligne; n: number }[]>((dites, ligne) => {
    const derniere = dites[dites.length - 1];
    if (derniere?.ligne.texte === ligne.texte) derniere.n++;
    else dites.push({ ligne, n: 1 });
    return dites;
  }, [])
  .map(({ ligne, n }) => (n > 1 ? { ...ligne, texte: `${ligne.texte} (×${n})` } : ligne));
export const montrerLaCarte = (seance: Seance, suivie: string, consultee = false): void => {
  const cle = `${suivie}/${consultee}`;
  if (seance.carte?.suivie === cle) return seance.carte.ecran.redessiner({ anime: true });
  seance.carte?.controle.abort();
  const sienne = new AbortController();
  const neuve = document.createElement('div');
  neuve.className = 'carte-du-tour';
  seance.route.replaceWith(neuve);
  seance.route = neuve;
  seance.carte = { suivie: cle, ecran: ouvrirLEcranDeLaCarte(seance.route, () => seance.modele!, AbortSignal.any([seance.vie, sienne.signal]), suivie, { centree: consultee }), controle: sienne };
};
/** Le tour en cours sur la carte du monde `monde`, sur la compagnie `suivie` : en route, ou le lieu qu'elle tient, les
 *  héros `heros` au socle, le journal, le geste `quitter` de l'employeur qu'elle est, et le tour suivant d'un jeu qui en a un, fermé tant
 *  que la `sequence` du tour se joue. En route dans une histoire, seules les compagnies en marche s'y voient. */
export const surLaCarte = (seance: Seance, monde: EcranDeLaCarte['monde'], suivie: string, heros: readonly Entite[], sequence: boolean, quitter: Entite | undefined): EcranDeLaCarte => {
  const ou = monde.compagnies.find((c) => c.id === suivie)?.ou;
  const nomDe = (id: string) => monde.lieux.find((l) => l.id === id)?.nom ?? '';
  const lieuEnVue = ou && 'lieu' in ou ? nomDe(ou.lieu) : undefined;
  const marche = ou && 'marche' in ou ? ou.marche : null, voyage = auJourLeJour(seance) ? marche : null;
  const { employeur } = groupeALaTable(seance.o), numero = etat(seance).tourDeCampagne?.numero;
  return {
    titre: {
      nom: lieuEnVue ?? (marche ? t('ecran.enScene.enRoute', { lieu: nomDe(marche.vers) }) : 'En route'),
      sous: quandDuMonde(etat(seance).gameTime), marque: voyage ? jourDeRoute(etat(seance), voyage) : numero !== undefined ? `${aLaSemaine(seance) ? 'Semaine' : 'Jour'} ${numero}` : undefined, icone: dessinDeLIcone('expedition/cartographie'),
    },
    monde: voyage ? { ...monde, compagnies: monde.compagnies.filter((c) => 'marche' in c.ou) } : monde, motifs: motifsDesPlans(), rencontres: [], socle: cartesDesHeros(heros, seance.dessins),
    panneaux: [...(employeur ? [{
      id: 'employeur', nom: employeur.label, icone: dessinDeLIcone('expedition/cartographie'),
      contenu: quitter ? dessinerLesElements(quitter.elements, seance.dessins) : glose({ texte: 'Vous pourrez la quitter à son prochain arrêt.' }),
    }] : []), ...(voyage ? [{ id: 'route', nom: 'En chemin', icone: dessinDeLIcone('voyage/boussole'), contenu: journalAuPied(sansRepetition(seance.journal.slice(seance.voyageDepuis).filter((l) => !l.horsRecit)), seance.dessins), aGauche: true as const }] : [{ id: 'journal', nom: 'Journal', icone: dessinDeLIcone('navigation/journal'), contenu: journalAuPied(seance.journal, seance.dessins) }])],
    ...(seance.lecture ? {} : { sortie: observer(seance) }),
    appel: seance.lecture ? { ...observer(seance), fermee: false } : (voyage && sequence) || numero === undefined ? undefined : { libelle: seance.calculDu ? 'Le tour se joue…' : employeur ? 'Rester avec eux' : voyage ? REPARTIR : 'Tour suivant', attrs: 'data-tour', icone: dessinDeLIcone('interface/fin-du-tour'), fermee: sequence },
    avertissement: seance.refus ?? (seance.garde.enMemoire() ? EN_MEMOIRE : null),
    icones: ICONES_DE_LA_CARTE,
  };
};
export const observer = (seance: Seance): GesteEnRond => ({ libelle: seance.sortie.libelle, attrs: 'data-observer', icone: dessinDeLIcone('interface/revenir'), fermee: seance.calculDu || !!seance.visite || (!seance.tableEnLigne && !seance.joueur.sauvegardable()) });
/** Montre la cité vue du camp de la bande, ou la carte vue du lieu du groupe, sur le plan `monde`, en lecture seule pendant que la semaine se joue ou une fois les ordres
 *  donnés ; `false` : le groupe n'est à aucun lieu. MyEdO/game#7875 */
export const rendreLaCite = (seance: Seance, s: ReturnType<typeof etat>, monde: EcranDeLaCarte['monde']): boolean => {
  const cite = citeEnScene(s, monde, seance.quartier) ?? carteEnScene(s, monde, seance.quartier);
  if (!cite) return false;
  const lue = seance.calculDu || !!seance.lecture;
  const { ambition = null, but = null } = enScene(s) ?? {};
  seance.barre.replaceChildren();
  seance.route.hidden = true;
  seance.afficher({ type: 'repos', refus: null });
  seance.grandeScene.montrerLaCite(monde, {
    cite: lue ? { ...cite, revenir: null, choisi: { ...cite.choisi, gestes: [] } } : cite, fil: { ambition, but }, semaine: cite.semaine, bourse: bourseDeLaBande(s), equipe: auPied(bandeEnScene(s)),
    pied: seance.lecture ? [{ ...COMMANDES.menu, icone: 'interface/sortir', nom: seance.sortie.libelle, attrs: 'data-observer' }] : seance.calculDu ? [] : [
      { ...COMMANDES.carte, icone: 'interface/revenir', nom: cite.revenir ? 'Fermer' : seance.motDuRetour, attrs: 'data-geste="scene"' },
      ...(cite.revenir ? [] : [{ ...COMMANDES.interlude, ...(campEnScene(s) ? {} : { nom: t('ecran.voyage.rester') }), attrs: 'data-interlude' }]),
      ...barreDuProjet([], [
        ['journal', { ...COMMANDES.journal, attrs: 'data-ouvrir="carnet"' }],
        ['compagnie', { ...COMMANDES.compagnie, ...seance.commandes.compagnie, attrs: 'data-ouvrir="compagnie"' }],
      ], affairesDuGroupe({ ambition, but }, null, seance.dessins)),
    ],
    remede: !lue && cite.choisi.aAlleger ? alleger(cite.choisi.aAlleger) : null, attente: seance.calculDu ? semaineQuiPasse(s) : null, refus: seance.refus,
  });
  return true;
};
