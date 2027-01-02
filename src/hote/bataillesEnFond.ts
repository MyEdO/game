/**
 * LES BATAILLES QUE PERSONNE NE VOIT, JOUÉES EN FOND (MyEdO/game#7989) : une rencontre aux dés du monde (`BatailleAuLoin`) ne dépend que
 * d'elle-même. Son rapport se calcule donc hors du fil de la page, en même temps que les autres, et dès que le joueur prépare sa
 * semaine : le tour que le monde jouerait s'il tenait sa position (`bataillesAVenir`) annonce celles qui viennent, qu'il sorte ou qu'il reste à son camp. Une bataille annoncée
 * que le vrai tour ne révèle pas à l'identique ne sert pas ; un fil qui casse laisse la page jouer les siennes elle-même.
 */
import { auxIds, sansLeCompteurDesIds, type SaveGame } from '../noyau/index';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { jusquAuBout } from '../lib/jusquAuBout';
import { ouvrirLaPartieJoueur } from './joueurDeCampagne';
import type { PartieDeCampagne } from './partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus } from './rencontre';
import { passerLaSemaine } from './semaine';
import { affaireEnAttente, bataillesAuLoin, jouerAuLoin, type BatailleAuLoin, type RencontreJouee } from './tour';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type Rapport = RencontreJouee['rapport'];

/** Ce que cède un travail long : rien, il reprend au prochain à-coup, ou ce qu'il attend. */
export type TravailCede = void | Promise<void>;

/** Ce que la page demande à un fil de fond : la bataille `bataille`, ou celles du tour que va jouer la sauvegarde `devancer`, sa bande d'abord une semaine à son camp si `auCamp`. */
export type DemandeEnFond = { bataille: BatailleAuLoin } | { devancer: SaveGame; auCamp: boolean };
/** Ce qu'il en rend. */
export type ReponseDuFond = { rapport: Rapport } | { batailles: BatailleAuLoin[] };

/** Un fil de fond : une demande à la fois. */
export interface FilDeFond {
  demander(demande: DemandeEnFond): Promise<ReponseDuFond>;
  couper(): void;
}

/** Les batailles que jouerait le tour de la sauvegarde `save` de `campagne`, les bandes du joueur tenant leur position, celle qui se fonde entrée
 *  dans la campagne telle quelle, ses Tests joués d'office ; aucune si le tour ne se résout pas. */
function bataillesAVenir(campagne: PartieDeCampagne, { devancer: save, auCamp }: Extract<DemandeEnFond, { devancer: unknown }>, cat: Catalogue = catalogueDuProcessus()): BatailleAuLoin[] {
  const joueur = ouvrirLaPartieJoueur(campagne, { reprise: save }, undefined, undefined, cat);
  try {
    if (joueur.avancement() !== 'enCampagne') joueur.commencer(() => {});
    const { o } = joueur;
    if (auCamp) passerLaSemaine(o);
    joueur.ouvrirLeLieu(null);
    joueur.tenirLesAutres(null);
    if (joueur.refusDOrdonner() !== null) return [];
    jusquAuBout(joueur.tourSuivant(null));
    jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (affaireEnAttente(s) ? true : null));
    return bataillesAuLoin(o.partie.etat());
  } finally {
    joueur.o.partie.fermer();
  }
}

/** Répond à la demande `demande` de la campagne `campagne`, dans un fil de fond. */
export const repondreEnFond = (campagne: PartieDeCampagne, demande: DemandeEnFond, cat: Catalogue = catalogueDuProcessus()): ReponseDuFond => ('bataille' in demande
  ? { rapport: jusquAuBout(jouerAuLoin(campagne.contenu, demande.bataille, cat)) } : { batailles: bataillesAVenir(campagne, demande, cat) });

/** Une demande, qui l'attend, et le nombre de ses combattants : la plus longue part la première. */
interface Travail { cle: string; demande: DemandeEnFond; taille: number; finir(reponse: ReponseDuFond | null): void }

/** Ce qui distingue une bataille d'une autre, et ses ids : le joueur qui acquiert un objet ou engage un homme décale ceux des bandes. */
const identiteDe = (bataille: BatailleAuLoin) => sansLeCompteurDesIds(jsonCanonique(bataille));
const combattants = ({ partie: { data } }: BatailleAuLoin): number => data.compagnies.reduce((n, c) => n + c.reserve.length, 0);

/** Les batailles jouées en fond par au plus `nombre` fils, chacun ouvert par `ouvrir` au premier travail, ou d'avance (`preparer`) ; un hôte qui refuse d'en ouvrir laisse tout à la page. */
export function bataillesEnFond(ouvrir: () => FilDeFond, nombre: number) {
  const rapports = new Map<string, { ids: readonly string[]; rendu: Promise<Rapport | null> }>();
  let attente: Travail[] = [];
  let fils: { fil: FilDeFond; travail: Travail | null }[] = [];
  let casse = false;
  let devance: string | null = null;
  /** Les batailles annoncées du tour à venir ; `null` : il se joue. */
  let annoncees: BatailleAuLoin[] | null = null;

  const casser = (): void => {
    casse = true;
    const abandonnes = [...attente, ...fils.flatMap((f) => f.travail ?? [])];
    fils.forEach((f) => f.fil.couper());
    attente = [];
    fils = [];
    abandonnes.forEach((t) => t.finir(null));
  };
  /** Un fil de plus, sans travail ; `null` : l'hôte en refuse, et tout revient à la page. */
  const ouvrirUnFil = (): typeof fils[number] | null => {
    try {
      const neuf = { fil: ouvrir(), travail: null };
      fils.push(neuf);
      return neuf;
    } catch {
      casser();
      return null;
    }
  };
  const lancer = (): void => {
    while (attente.length && !casse) {
      const poste = fils.find((f) => !f.travail) ?? (fils.length < nombre ? ouvrirUnFil() : null);
      if (!poste) return;
      const travail = attente.shift()!;
      poste.travail = travail;
      poste.fil.demander(travail.demande).then((reponse) => {
        if (poste.travail !== travail) return;
        poste.travail = null;
        travail.finir(reponse);
        lancer();
      }, () => { if (poste.travail === travail) casser(); });
    }
  };
  const placer = (bataille: BatailleAuLoin): void => {
    const { json: cle, ids } = identiteDe(bataille);
    if (rapports.has(cle)) return;
    rapports.set(cle, { ids, rendu: new Promise((finir) => {
      attente.push({ cle, demande: { bataille }, taille: combattants(bataille), finir: (r) => finir(r && 'rapport' in r ? r.rapport : null) });
    }) });
    attente.sort((a, b) => b.taille - a.taille);
  };
  /** Garde les batailles `batailles` et, si `annonces`, celles du tour à venir, et abandonne les autres. */
  const attendre = (batailles: readonly BatailleAuLoin[], annonces: boolean): void => {
    const cles = new Set(batailles.map((b) => identiteDe(b).json));
    const attendu = (t: Travail) => ('bataille' in t.demande ? cles.has(t.cle) : annonces);
    const abandonnes = attente.filter((t) => !attendu(t));
    attente = attente.filter(attendu);
    for (const cle of rapports.keys()) if (!cles.has(cle)) rapports.delete(cle);
    abandonnes.forEach((t) => t.finir(null));
    batailles.forEach(placer);
    lancer();
  };
  return {
    /** Ouvre les fils avant le premier travail : charger le jeu y prend autant de temps qu'une bataille. */
    preparer(): void { while (!casse && fils.length < nombre) ouvrirUnFil(); },
    /** Joue les batailles `batailles`, et n'en commence plus aucune autre ; celles déjà jouées ou en cours ne recommencent pas. Un fil occupé à une
     *  autre la finit : en ouvrir un neuf coûte plus que ce qu'il lui reste. */
    jouer(batailles: readonly BatailleAuLoin[]): void {
      if (casse) return;
      annoncees = null;
      attendre(batailles, false);
    },
    /** Le rapport de la bataille `bataille`, dès que son fil l'a jouée ; `null` : à la page de la jouer. */
    async rapportDe(bataille: BatailleAuLoin): Promise<Rapport | null> {
      const { json, ids } = identiteDe(bataille);
      const joue = rapports.get(json), rapport = await joue?.rendu;
      return joue && rapport ? auxIds(rapport, joue.ids, ids) : null;
    },
    /** Joue d'avance les batailles du tour que va jouer la sauvegarde `save`, une fois par instant du monde, par faction et par effectif du groupe, que
     *  voient les autres bandes, et de nouveau quand sa bande fondée entre en campagne ; `duCamp` : elle peut sortir ou passer la semaine à son camp, et les deux se préparent. */
    devancer(save: SaveGame, duCamp: boolean): void {
      const { tourDeCampagne, compagnies, compagnieDuGroupe, pendingCampaign, party } = save.data;
      const groupe = compagnies.find((c) => c.id === compagnieDuGroupe);
      const instant = [tourDeCampagne?.numero, save.gameTime, groupe?.faction, party.length + (groupe?.reserve.length ?? 0), pendingCampaign ? 'fondation' : 'campagne'].join('/');
      if (casse || instant === devance) return;
      devance = instant;
      const siennes: BatailleAuLoin[] = annoncees = [];
      const annoncer = (auCamp: boolean): Travail => ({ cle: instant, demande: { devancer: save, auCamp }, taille: Infinity, finir: (r) => {
        if (siennes !== annoncees || !r || !('batailles' in r)) return;
        siennes.push(...r.batailles);
        attendre(siennes, true);
      } });
      attente = [...(duCamp ? [false, true] : [false]).map(annoncer), ...attente.filter((t) => 'bataille' in t.demande)];
      lancer();
    },
  };
}
export type BataillesEnFond = ReturnType<typeof bataillesEnFond>;
