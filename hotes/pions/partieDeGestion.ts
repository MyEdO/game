/** La boucle d'une compagnie locale. Le projet fournit ses gestes, le recrutement et le solde de ses rencontres.
 *  L'hôte tient la partie, le journal, les panneaux, les sauvegardes et le passage au combat. MyEdO/game#5236, #5742 */
import { zonesDeLArrivee } from '../../src/hote/arrivee';
import { recitDeLaFenetre } from '../../src/hote/recit';
import { zonesDuCommerce, type TenueAuCommerce } from '../../src/hote/commerce';
import { zonesDuLieuTenu } from '../../src/hote/lieuTenu';
import { zonesDesPrisonniers } from '../../src/hote/prisonniers';
import { zonesDeLaVille } from '../../src/hote/villeGouvernee';
import { refaireLesZones, zonesDeLEcran, type ZonesDeLEcran } from '../../src/hote/ecran';
import { bouton, choix, type Element, type Jeu, type Ligne, type PanneauDeLHote } from '../../src/hote/elements';
import {
  jouerLeJeu,
  jouerLeReglage,
  jouerLeResultat,
  journalRelu,
  lignesSuivantes,
  refusDesResultats,
  type CoupJoue,
  type PartieDeLHote,
} from '../../src/hote/jouerLeJeu';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { graineDEntropie } from '../../src/hote/entropie';
import { fenetreADessiner } from '../../src/hote/gestes';
import { fenetreDuCombat } from '../../src/hote/fenetreDeCombat';
import { coeurARouvrir, idDuMeneur } from '../../src/hote/groupe';
import { PROJECTION_SANS_BORNE, projeter } from '../../src/hote/projection';
import { chargerLesPreferences } from '../../src/hote/preferences';
import type { TitreDuJeu } from '../../src/hote/accueil';
import { avisDeRemplacement, sauvegardable, type AnySlot, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { t, type MsgKey } from '../../src/i18n';
import { dansLaCarte } from '../kit/elements';
import type { Entite } from '../../src/hote/elements';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { apresLaPeinture, dessinsDeLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE, uneFois } from './page';
import { monterLaGestion, vueDeLAccueil, vueDesSauvegardes } from './pageDeGestion';
import { menuDeLaPage } from './pause';
import { demarrerLaColonie, type Colonie } from './colonie';

export { zoneDeLaBande } from './bande';

type Resultat = Parameters<typeof jouerLeResultat>[1];
type Partie = PartieDeLHote;
type Etat = ReturnType<Partie['partie']['etat']>;
type Action = { id: string; titre: MsgKey; refus: (etat: Etat) => string | null };
interface Rencontre {
  entree: Resultat;
  terminer: (resoudre: (r: Resultat) => void) => void;
}

export interface GestionDeCompagnie {
  ouvrir: (graine: number, coeur?: Extract<Jeu, { coeur: unknown }>['coeur']) => Partie;
  reprendre: (stockage: Stockage | null, slot?: AnySlot) => Partie | null;
  garder: (o: Partie, stockage: Stockage | null, date: string, slot?: AnySlot) => boolean;
  jeu: JeuQuiRelitSesSauvegardes;
  /** Le titre du jeu à son écran titre. */
  accueil: TitreDuJeu;
  candidats: (o: Partie) => Ligne[];
  fondation: (etat: Etat) => boolean;
  composer: { id: string; titre: MsgKey; desc: () => string; jouer: (o: Partie) => Ligne[] };
  bataille: Action & { ouvrir: (o: Partie) => Rencontre };
  gestes: (Action & { jouer: (o: Partie) => Jeu | Resultat })[];
  onglets: { partie: MsgKey; bande: MsgKey };
  bande: (etat: Etat) => Entite[];
  refusDuJeu: (etat: Etat, jeu: Jeu) => string | null;
  avantCreation: (o: Partie) => Jeu | null;
  apres: (o: Partie) => { journal: Ligne[]; refus?: string };
}

/** Le dessin du rond qui ouvre chaque page de la compagnie. */
const DESSINS_DES_PAGES = { partie: 'repos/campement', bande: 'nautique/equipage' } as const;
/** Les deux réponses à l'avis d'une partie gardée (`avisDeRemplacement`), sous l'id de leur bouton : `accepte`, la partie
 *  neuve s'ouvre ; sinon l'écran titre revient. */
const REPONSES_A_L_AVIS = [{ id: 'remplacer', accepte: true }, { id: 'annuler', accepte: false }] as const;

/** L'interlude garde seulement les liens vers les fiches. Ses panneaux, dont l'échoppe, couvrent le lieu. `commerce` : les
 *  zones de la halle, du port et du jet qui s'y joue, sur ce que la page en tient ; `null` ailleurs. `duJet` : la fenêtre
 *  d'un jet, aux places du kit (`fenetreDuCombat`) ; `null` sans dé. `tenir` : les zones du lieu dont le groupe voit les hommes, sur ce
 *  que la page en tient ; `null` où il n'en compte pas. */
export function vueDeGestion(o: Partie, panneau: PanneauDeLHote, refusDuJeu: GestionDeCompagnie['refusDuJeu'], montrerGroupe = false) {
  const etat = o.partie.etat();
  const fenetre = etat.interlude && panneau ? null : fenetreADessiner(etat);
  const disposition = !panneau ? fenetre?.disposition : undefined;
  const lieu = !!etat.interlude && fenetre?.disposition === 'interlude';
  const projection = projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE);
  const zones = zonesDeLEcran(etat, projection, fenetre, panneau, null, []);
  if (etat.interlude) {
    zones['exploration.gestes'] = [];
    zones['groupe.gestes'] = [];
    if (disposition !== 'repos' && disposition !== 'jeuxDeTaverne') zones['groupe.heros'] = lieu || montrerGroupe || disposition === 'marchand' || disposition === 'marcheDeTerre' || disposition === 'port'
      ? zones['groupe.heros'].map((h) => ({ ...h, elements: h.elements.filter(dansLaCarte) }))
      : [];
  }
  const fermer = <Z extends Partial<ZonesDeLEcran>>(z: Z) => refaireLesZones(z as Z & { [K in keyof Z]: Element[] }, (e) => (e.type === 'bouton' ? { ...e, refus: refusDuJeu(etat, e.jeu) ?? e.refus } : e));
  return {
    duJet: fenetre && zones['fenetre.corps'].some((e) => e.type === 'jet') ? fermer(fenetreDuCombat(etat, projection, fenetre, zones)) : null,
    lieu, disposition, monde: projection.monde, zones: fermer({ ...zones, ...(panneau ? null : zonesDeLArrivee(etat, projection)) }),
    commerce: (tenue: TenueAuCommerce) => {
      const duCommerce = panneau ? null : zonesDuCommerce(etat, projection, fenetre, zones, tenue);
      return duCommerce && fermer(duCommerce);
    },
    pagesDuLieu: {
      tenir: (tenue: TenueAuCommerce) => {
        const tenu = panneau ? null : zonesDuLieuTenu(etat, tenue);
        return tenu && fermer(tenu);
      },
      gouverner: (tenue: TenueAuCommerce) => {
        const ville = panneau ? null : zonesDeLaVille(etat, tenue);
        return ville && fermer(ville);
      },
      garder: (tenue: TenueAuCommerce) => {
        const captifs = panneau ? null : zonesDesPrisonniers(etat, tenue);
        return captifs && fermer(captifs);
      },
    },
  };
}

export function pageDeGestion(config: GestionDeCompagnie) {
  return (racine = racineDeLaPage(), stockage: Stockage | null = STOCKAGE_DE_LA_PAGE, graine = graineDEntropie()) =>
    demarrerLaGestion(racine, stockage, graine, config);
}

/** Les commandes de la vue ne survivent pas au rechargement. Seul l'état fourni par la partie fait foi. */
function demarrerLaGestion(racine: HTMLElement, stockage: Stockage | null, graine: number, config: GestionDeCompagnie): Promise<void> {
  chargerLesPreferences(stockage);
  let o: Partie;
  let lignes: Ligne[];
  // L'écran titre, montré d'abord : « Jouer » le quitte pour la partie neuve, une sauvegarde chargée pour la sienne.
  let accueil = true;
  // La partie ouverte a déjà pris l'emplacement automatique : une partie neuve ne le prend qu'au premier geste qui la change.
  let engagee = false;
  // Tant qu'une partie automatique est gardée, une partie neuve attend que le joueur accepte de la remplacer.
  let accepte = false;
  let panneau: PanneauDeLHote = null;
  let onglet = 'partie';
  let fonder: boolean;
  let sauvegardes = false;
  let confirmation = '';
  let refus: string | null = null;
  const ouvrirLaPartie = uneFois(() => {
    o = config.ouvrir(graine);
    lignes = config.candidats(o);
    fonder = config.fondation(o.partie.etat());
  });
  const dessins = dessinsDeLaPage(() => { ouvrirLaPartie(); return o.partie.etat(); });
  const { afficher, combat, brancher, ecouter } = monterLaGestion(racine, dessins);
  const rendre = (): void => {
    if (accueil && !sauvegardes) return afficher({ ...vueDeLAccueil(stockage, config.jeu, config.accueil), refus });
    const etat = o.partie.etat();
    if (sauvegardes) return afficher({ ...vueDesSauvegardes(stockage, config.jeu, accueil ? null : etat), confirmation, refus });
    const recit = recitDeLaFenetre(etat);
    if (recit) return afficher({ type: 'recit', refus, zones: recit });
    const menu = menuDeLaPage(stockage, config.jeu, etat, (jeu) => 'sauvegardes' in jeu || 'quitter' in jeu);
    const vue = () => {
      const { lieu, zones, disposition, monde, commerce, pagesDuLieu, duJet } = vueDeGestion(o, panneau, config.refusDuJeu);
      return { disposition, monde, commerce, pagesDuLieu, duJet, type: lieu ? 'lieu' as const : 'panneau' as const, zones: { ...zones, 'journal.lignes': lignes } };
    };
    if (etat.interlude || (fonder && (panneau || etat.pendingCascade))) return afficher({ ...vue(), menu, refus });
    const bande = config.bande(etat);
    const geste = ({ id, titre, refus: raison }: Action) => ({ id, libelle: t(titre), refus: raison(etat) });
    if (fonder) {
      const { zones: z } = vue();
      const avis = engagee || accepte ? null : avisDeRemplacement(stockage, config.jeu);
      return afficher({
        type: 'gestion', refus, menu, zones: { ...z, 'groupe.titre': z['groupe.titre'].map((e) => ({ ...e, nom: t(config.onglets.bande) })) },
        depart: avis ? { nom: config.accueil.nom, desc: avis.texte, attend: true, gestes: [{ id: 'remplacer', libelle: avis.remplacer, refus: null }, { id: 'annuler', libelle: t('verbe.annuler'), refus: null, icone: 'interface/revenir' }] } : {
          nom: config.accueil.nom, desc: config.composer.desc(),
          gestes: [geste(config.bataille), ...(bande.length || etat.creation ? [] : [{ id: config.composer.id, libelle: t(config.composer.titre), refus: null, icone: DESSINS_DES_PAGES.bande }])],
        },
      });
    }
    const courante = vue();
    if (courante.disposition) return afficher({ ...courante, refus });
    const { zones } = courante;
    // L'ordre de marche se change sur le membre concerné, sans recopier la liste des noms en tête.
    const exploration = zones['exploration.gestes'];
    const meneur = (b: typeof exploration[number]) => 'suite' in b.jeu && b.jeu.suite.length === 1
      && b.jeu.suite[0].type === NOM_DE_VERBE.designerLeMeneur ? b.jeu.suite[0].args[0] : null;
    const formation = etat.creation ? [] : zones['groupe.heros'].flatMap((h) => {
      const heros = etat.party.find((c) => h.id === 'heros/' + c.id && !c.dead);
      if (!heros) return [];
      const rangs = (['devant', 'derriere'] as const).map((rang) => bouton(`rang/${heros.id}/${rang}`, t(`formation.${rang}`),
        { type: NOM_DE_VERBE.affecterAuRang, args: [heros.id, rang] }, rang === (heros.rangDeCombat ?? 'devant')));
      return [{ nom: h.nom, rang: choix(`rang/${heros.id}`, t('formation.rang'), rangs) }];
    });
    const aLaTete = etat.creation ? undefined : idDuMeneur(etat);
    zones['groupe.heros'] = zones['groupe.heros'].map((h) => {
      const mener = exploration.find((b) => h.id === 'heros/' + meneur(b))
        ?? (aLaTete && h.id === 'heros/' + aLaTete ? bouton('meneur', '', { type: NOM_DE_VERBE.designerLeMeneur, args: [aLaTete] }, true) : undefined);
      return mener ? { ...h, elements: [...h.elements, { ...mener, libelle: t(mener.presse ? 'exploration.mene' : 'exploration.mener'), detail: t('exploration.mener.detail') }] } : h;
    });
    zones['exploration.gestes'] = exploration.filter((b) => !meneur(b));
    afficher({
      type: 'onglets', refus, menu, ...(onglet === 'bande' ? { bande } : { zones }),
      campement: {
        formation, bataille: geste(config.bataille), gestes: config.gestes.map(geste),
        ouvrir: bouton('recruter', t('ecran.groupe.recruter'), { creation: { geste: 'ouvrir', args: [] } }),
      },
      pages: (['partie', 'bande'] as const).map((page) => ({ id: page, libelle: t(config.onglets[page]), icone: DESSINS_DES_PAGES[page], ouvert: page === onglet })),
    });
  };
  const poser = (coup: CoupJoue): void => {
    panneau = coup.panneau;
    if (panneau || o.partie.etat().creation) onglet = 'partie';
    lignes.push(...coup.journal);
  };
  const garder = (slot?: AnySlot): void => {
    if (!config.garder(o, stockage, new Date().toISOString(), slot)) throw new Error(t('saveload.error.save'));
    engagee ||= slot === undefined;
  };
  const tenter = (faire: () => void, automatique = true): void => {
    if (combatOuvert()) return;
    ouvrirLaPartie();
    refus = null;
    confirmation = '';
    const avant = o.partie.etat();
    try {
      faire();
      // La reprise d'une rencontre interrompue repart de l'avant-bataille, sans adversaire en double.
      if (automatique && !combatOuvert() && !accueil && sauvegardable(o.partie.etat()) && (engagee || o.partie.etat() !== avant)) garder();
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    rendre();
  };
  /** La partie `suivante` à la place de `o`, l'écran à son départ, le journal à `depart`. */
  const remplacer = (suivante: Partie, depart: Ligne[]): void => {
    o.partie.fermer();
    o = suivante;
    panneau = null;
    lignes = depart;
    onglet = 'partie';
    sauvegardes = false;
    accueil = false;
    fonder = config.fondation(o.partie.etat());
  };
  const livrer = (): void => {
    const raison = config.bataille.refus(o.partie.etat());
    if (raison) throw new Error(raison);
    const rencontre = config.bataille.ouvrir(o);
    fonder = false;
    ouvrirLeCombat(combat, {
      partie: o, recus: [rencontre.entree], dessins, stockage,
      fin: ({ journal }) => tenter(() => {
        lignes.push(...lignesSuivantes(o, journal));
        rencontre.terminer((r) => {
          const refusee = refusDesResultats(o, [r]);
          if (refusee) throw new Error(refusee);
          poser(jouerLeResultat(o, r, panneau));
        });
      }),
    });
  };
  /** L'écran titre, devant une partie neuve. */
  const quitter = (): void => {
    const neuve = config.ouvrir(graineDEntropie());
    remplacer(neuve, config.candidats(neuve));
    accueil = true;
    engagee = accepte = false;
  };
  brancher((jeu) => {
    if ('accueil' in jeu) return tenter(() => { accueil = accepte = false; }, false);
    if ('quitter' in jeu) return tenter(quitter, false);
    if ('sauvegardes' in jeu) return tenter(() => { sauvegardes = jeu.sauvegardes; }, false);
    if ('sauvegarder' in jeu) return tenter(() => {
      garder(jeu.sauvegarder);
      confirmation = t('store.saveOk', { slot: jeu.sauvegarder });
    }, false);
    if ('charger' in jeu) return tenter(() => {
      const chargee = config.reprendre(stockage, jeu.charger);
      if (!chargee) throw new Error(t('ecran.accueil.reprendre.aucune'));
      remplacer(chargee, journalRelu(chargee));
      engagee = true;
    });
    if ('coeur' in jeu) return tenter(() => {
      const demande = coeurARouvrir(o.partie.etat(), jeu.coeur);
      if (!demande) return;
      if ('refus' in demande) throw new Error(demande.refus);
      const rouverte = config.ouvrir(demande.graine, jeu.coeur);
      remplacer(rouverte, config.candidats(rouverte));
    }, engagee);
    tenter(() => {
      const { partyWiped: aneanti } = o.partie.etat();
      const raison = config.refusDuJeu(o.partie.etat(), jeu);
      if (raison) throw new Error(raison);
      if ('creation' in jeu && jeu.creation?.geste === 'ouvrir') {
        const ouverture = config.avantCreation(o);
        if (ouverture) poser(jouerLeJeu(o, ouverture, panneau));
      }
      poser(jouerLeJeu(o, jeu, panneau));
      // Le récit de l'anéantissement fermé rend la main à l'écran titre.
      if (aneanti && !o.partie.etat().partyWiped) return quitter();
      const suite = config.apres(o);
      lignes.push(...suite.journal);
      refus = suite.refus ?? null;
    });
  }, (reglage) => tenter(() => { const coup = jouerLeReglage(o, stockage, reglage, panneau); if (coup) poser(coup); }));
  ecouter({
    onglet: (id) => { onglet = id; rendre(); },
    geste: (id) => tenter(() => {
      const reponse = REPONSES_A_L_AVIS.find((r) => r.id === id);
      if (reponse) { accepte = reponse.accepte; accueil = !accepte; return; }
      if (id === config.bataille.id) return livrer();
      if (id === config.composer.id && fonder && !o.partie.etat().creation && !config.bande(o.partie.etat()).length) {
        lignes.push(...config.composer.jouer(o));
        return;
      }
      const action = config.gestes.find((g) => g.id === id);
      if (action) {
        const resultat = action.jouer(o);
        const coup = 'issue' in resultat ? jouerLeResultat(o, resultat, panneau) : jouerLeJeu(o, resultat, panneau);
        const raison = refusDesResultats(o, coup.resultats);
        if (raison) throw new Error(raison);
        poser(coup);
      }
    }),
    membre: (porteur) => tenter(() => {
      onglet = 'partie';
      poser(jouerLeJeu(o, { fiche: { porteur } }, panneau));
    }),
  });
  rendre();
  return apresLaPeinture(ouvrirLaPartie);
}

/** Le même hôte local avec une carte, un comptoir et le cycle des expéditions. MyEdO/game#6497 */
export function pageDeColonie(config: Colonie) {
  return (racine = racineDeLaPage(), stockage: Stockage | null = STOCKAGE_DE_LA_PAGE, graine = graineDEntropie()) =>
    demarrerLaColonie(racine, stockage, graine, config, vueDeGestion);
}
