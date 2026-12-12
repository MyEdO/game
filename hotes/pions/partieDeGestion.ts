/** La boucle d'une compagnie locale. Le projet fournit ses gestes, le recrutement et le solde de ses rencontres.
 *  L'hôte tient la partie, le journal, les panneaux, les sauvegardes et le passage au combat. MyEdO/game#5236, #5742 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import { bouton, type Entite, type Jeu, type Ligne, type PanneauDeLHote } from '../../src/hote/elements';
import { jouerLeJeu, jouerLeResultat, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { chargerLesPreferences } from '../../src/hote/preferences';
import type { AnySlot, ZonesDesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { t, type MsgKey } from '../../src/i18n';
import type { BandeAMontrer } from './bande';
import { brancherLaCadence } from './cadence';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { dessinsDeLaPage } from './page';
import { monterLaGestion } from './pageDeGestion';

type Resultat = Parameters<typeof jouerLeResultat>[1];
type Partie = PartieDeLHote;
type Etat = ReturnType<Partie['partie']['etat']>;
type Action = { id: string; titre: MsgKey; refus: (etat: Etat) => string | null };
interface Rencontre {
  journal: Ligne[];
  entree: Resultat;
  terminer: (resoudre: (r: Resultat) => void) => void;
}

export interface GestionDeCompagnie {
  ouvrir: (graine: number) => Partie;
  reprendre: (stockage: Stockage | null, slot?: AnySlot) => Partie | null;
  garder: (o: Partie, stockage: Stockage | null, date: string, slot?: AnySlot) => boolean;
  sauvegardes: (stockage: Stockage | null, etat: Etat) => ZonesDesSauvegardes;
  candidats: (o: Partie) => Ligne[];
  fondation: (etat: Etat) => boolean;
  titre: (e: Entite) => Entite;
  composer: { id: string; titre: MsgKey; jouer: (o: Partie) => Ligne[] };
  bataille: Action & { ouvrir: (o: Partie) => Rencontre };
  gestes: (Action & { jouer: (o: Partie, panneau: PanneauDeLHote) => CoupJoue })[];
  onglets: { partie: MsgKey; bande: MsgKey };
  bande: (etat: Etat) => BandeAMontrer;
  lieu: (etat: Etat) => 'lieu' | 'panneau' | null;
  zones: (o: Partie, panneau: PanneauDeLHote) => ZonesDeLEcran;
  jouer: (o: Partie, jeu: Jeu, panneau: PanneauDeLHote) => CoupJoue & { refus?: string };
}

/** Les commandes de la vue ne survivent pas au rechargement. Seul l'état fourni par la partie fait foi. */
export function demarrerLaGestion(racine: HTMLElement, stockage: Stockage | null, graine: number, config: GestionDeCompagnie): void {
  chargerLesPreferences(stockage);
  const reprise = config.reprendre(stockage);
  let o = reprise ?? config.ouvrir(graine);
  let lignes = reprise ? [] : config.candidats(o);
  let panneau: PanneauDeLHote = null;
  let onglet = 'partie';
  let fonder = config.fondation(o.partie.etat());
  let sauvegardes = false;
  let confirmation = '';
  let refus: string | null = null;
  const dessins = dessinsDeLaPage(() => o.partie.etat());
  const { afficher, combat, cadence, brancher, ecouter } = monterLaGestion(racine, dessins);
  const menu = bouton('sauvegardes', t('ecran.partie.sauvegardes'), { sauvegardes: true });
  const rendre = (): void => {
    const etat = o.partie.etat();
    if (sauvegardes) return afficher({ type: 'sauvegardes', zones: config.sauvegardes(stockage, etat), confirmation, refus });
    const zones = () => ({ ...config.zones(o, panneau), 'journal.lignes': lignes });
    const lieu = config.lieu(etat);
    if (lieu || (fonder && panneau)) return afficher({ type: panneau ? 'panneau' : lieu ?? 'panneau', zones: zones(), refus });
    const bande = config.bande(etat);
    const geste = ({ id, titre, refus: raison }: Action) => ({ id, libelle: t(titre), refus: raison(etat) });
    if (fonder) {
      const z = zones();
      return afficher({
        type: 'gestion', refus, geste: geste(config.bataille),
        raccourcis: bande.membres.length || etat.creation ? [] : [{ id: config.composer.id, libelle: t(config.composer.titre), refus: null }],
        zones: { ...z, 'groupe.titre': z['groupe.titre'].map(config.titre), 'groupe.gestes': [...z['groupe.gestes'], menu] },
      });
    }
    afficher({
      type: 'onglets', refus, onglet, menu,
      ouvrir: bouton('recruter', t('ecran.groupe.recruter'), { creation: { geste: 'ouvrir', args: [] } }),
      gestes: [config.bataille, ...config.gestes].map(geste),
      onglets: Object.entries(config.onglets).map(([id, titre]) => [id, t(titre)]),
      contenu: onglet === 'bande' ? bande : zones(),
    });
  };
  const poser = (coup: CoupJoue): void => {
    panneau = coup.panneau;
    lignes.push(...coup.journal);
  };
  const garder = (slot?: AnySlot): void => {
    if (!config.garder(o, stockage, new Date().toISOString(), slot)) throw new Error(t('saveload.error.save'));
  };
  const tenter = (faire: () => void, automatique = true): void => {
    if (combatOuvert()) return;
    refus = null;
    confirmation = '';
    try {
      faire();
      // La reprise d'une rencontre interrompue repart de l'avant-bataille, sans adversaire en double.
      if (automatique && !combatOuvert()) garder();
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    rendre();
  };
  const livrer = (): void => {
    const raison = config.bataille.refus(o.partie.etat());
    if (raison) throw new Error(raison);
    const rencontre = config.bataille.ouvrir(o);
    lignes.push(...rencontre.journal);
    fonder = false;
    ouvrirLeCombat(combat, {
      partie: o, recus: [rencontre.entree], dessins, stockage,
      fin: () => tenter(() => rencontre.terminer((r) => {
        if (r.refus) throw new Error(r.refus);
        poser(jouerLeResultat(o, r, panneau));
      })),
    });
  };
  brancher((jeu) => {
    if ('sauvegardes' in jeu) return tenter(() => { sauvegardes = jeu.sauvegardes; }, false);
    if ('sauvegarder' in jeu) return tenter(() => {
      garder(jeu.sauvegarder);
      confirmation = t('store.saveOk', { slot: jeu.sauvegarder });
    }, false);
    if ('charger' in jeu) return tenter(() => {
      const chargee = config.reprendre(stockage, jeu.charger);
      if (!chargee) throw new Error(t('ecran.accueil.reprendre.aucune'));
      o.partie.fermer();
      o = chargee;
      panneau = null;
      lignes = [];
      onglet = 'partie';
      sauvegardes = false;
      fonder = config.fondation(o.partie.etat());
    });
    tenter(() => {
      const coup = config.jouer(o, jeu, panneau);
      poser(coup);
      refus = coup.refus ?? null;
    });
  });
  brancherLaCadence(cadence, stockage, null, (regler) => tenter(() => void regler()));
  ecouter({
    onglet: (id) => { onglet = id; rendre(); },
    geste: (id) => tenter(() => {
      if (id === config.bataille.id) return livrer();
      if (id === config.composer.id && fonder && !o.partie.etat().creation && !config.bande(o.partie.etat()).membres.length) {
        lignes.push(...config.composer.jouer(o));
        return;
      }
      const action = config.gestes.find((g) => g.id === id);
      if (action) {
        const coup = action.jouer(o, panneau);
        const raison = coup.resultats.find((r) => r.refus)?.refus;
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
}
