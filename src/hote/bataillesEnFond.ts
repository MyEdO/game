/**
 * LES BATAILLES QUE PERSONNE NE VOIT, JOUÉES EN FOND (MyEdO/game#7989) : une rencontre aux dés du monde (`BatailleAuLoin`) ne dépend que
 * d'elle-même. Son rapport se calcule donc hors du fil de la page, en même temps que les autres, et dès que le joueur prépare sa
 * semaine : le tour que le monde jouerait s'il tenait sa position (`bataillesAVenir`) annonce celles qui viennent. Une bataille annoncée
 * que le vrai tour ne révèle pas à l'identique ne sert pas ; un fil qui casse laisse la page jouer les siennes elle-même.
 */
import type { SaveGame } from '../noyau/index';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { jusquAuBout } from '../lib/jusquAuBout';
import { ouvrirLaPartieJoueur } from './joueurDeCampagne';
import type { PartieDeCampagne } from './partieDeCampagne';
import { bataillesAuLoin, jouerAuLoin, type BatailleAuLoin, type RencontreJouee } from './tour';

type Rapport = RencontreJouee['rapport'];

/** Ce que cède un travail long : rien, il reprend au prochain à-coup, ou ce qu'il attend. */
export type TravailCede = void | Promise<void>;

/** Ce que la page demande à un fil de fond : la bataille `bataille`, ou celles du tour que va jouer la sauvegarde `devancer`. */
export type DemandeEnFond = { bataille: BatailleAuLoin } | { devancer: SaveGame };
/** Ce qu'il en rend. */
export type ReponseDuFond = { rapport: Rapport } | { batailles: BatailleAuLoin[] };

/** Un fil de fond : une demande à la fois. */
export interface FilDeFond {
  demander(demande: DemandeEnFond): Promise<ReponseDuFond>;
  couper(): void;
}

/** Les batailles que jouerait le tour de la sauvegarde `save` de `campagne`, les bandes du joueur tenant leur position ; aucune si le tour
 *  ne se résout pas. */
function bataillesAVenir(campagne: PartieDeCampagne, save: SaveGame): BatailleAuLoin[] {
  const joueur = ouvrirLaPartieJoueur(campagne, { reprise: save });
  try {
    joueur.ouvrirLeLieu(null);
    joueur.tenirLesAutres(null);
    if (joueur.refusDOrdonner() !== null) return [];
    jusquAuBout(joueur.tourSuivant(null));
    joueur.sansJoueur(null);
    return bataillesAuLoin(joueur.o.partie.etat());
  } finally {
    joueur.o.partie.fermer();
  }
}

/** Répond à la demande `demande` de la campagne `campagne`, dans un fil de fond. */
export const repondreEnFond = (campagne: PartieDeCampagne, demande: DemandeEnFond): ReponseDuFond => ('bataille' in demande
  ? { rapport: jusquAuBout(jouerAuLoin(campagne.contenu, demande.bataille)) } : { batailles: bataillesAVenir(campagne, demande.devancer) });

/** Une demande, qui l'attend, et le nombre de ses combattants : la plus longue part la première. */
interface Travail { cle: string; demande: DemandeEnFond; taille: number; finir(reponse: ReponseDuFond | null): void }

const cleDe = (bataille: BatailleAuLoin): string => jsonCanonique(bataille);
const combattants = ({ partie: { data } }: BatailleAuLoin): number => data.compagnies.reduce((n, c) => n + c.reserve.length, 0);

/** Les batailles jouées en fond par au plus `nombre` fils, chacun ouvert par `ouvrir` au premier travail ; un hôte qui refuse d'en ouvrir laisse tout à la page. */
export function bataillesEnFond(ouvrir: () => FilDeFond, nombre: number) {
  const rapports = new Map<string, Promise<Rapport | null>>();
  let attente: Travail[] = [];
  let fils: { fil: FilDeFond; travail: Travail | null }[] = [];
  let casse = false;
  let devance: string | null = null;

  const casser = (): void => {
    casse = true;
    const abandonnes = [...attente, ...fils.flatMap((f) => f.travail ?? [])];
    fils.forEach((f) => f.fil.couper());
    attente = [];
    fils = [];
    abandonnes.forEach((t) => t.finir(null));
  };
  const lancer = (): void => {
    while (attente.length && !casse) {
      let libre = fils.find((f) => !f.travail);
      if (!libre && fils.length === nombre) return;
      if (!libre) {
        try { fils.push(libre = { fil: ouvrir(), travail: null }); } catch { return casser(); }
      }
      const poste = libre, travail = attente.shift()!;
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
    const cle = cleDe(bataille);
    if (rapports.has(cle)) return;
    rapports.set(cle, new Promise((finir) => {
      attente.push({ cle, demande: { bataille }, taille: combattants(bataille), finir: (r) => finir(r && 'rapport' in r ? r.rapport : null) });
    }));
    attente.sort((a, b) => b.taille - a.taille);
  };
  /** N'en garde que les travaux dont la clé est de `cles` : un fil occupé à un autre est coupé, et rouvert au besoin. */
  const neGarderQue = (cles: ReadonlySet<string>): void => {
    const autres = (t: Travail | null): t is Travail => t !== null && !cles.has(t.cle);
    const abandonnes = [...attente.filter(autres), ...fils.flatMap((f) => (autres(f.travail) ? [f.travail] : []))];
    attente = attente.filter((t) => !autres(t));
    fils = fils.filter((f) => {
      if (!autres(f.travail)) return true;
      f.travail = null;
      f.fil.couper();
      return false;
    });
    for (const cle of rapports.keys()) if (!cles.has(cle)) rapports.delete(cle);
    abandonnes.forEach((t) => t.finir(null));
  };
  const jouer = (batailles: readonly BatailleAuLoin[]): void => {
    if (casse) return;
    neGarderQue(new Set(batailles.map(cleDe)));
    batailles.forEach(placer);
    lancer();
  };
  return {
    /** Joue les batailles `batailles`, et plus aucune autre ; celles déjà jouées ou en cours ne recommencent pas. */
    jouer,
    /** Le rapport de la bataille `bataille`, dès que son fil l'a jouée ; `null` : à la page de la jouer. */
    rapportDe: (bataille: BatailleAuLoin): Promise<Rapport | null> => rapports.get(cleDe(bataille)) ?? Promise.resolve(null),
    /** Joue d'avance les batailles du tour que va jouer la sauvegarde `save`, une fois par instant du monde. */
    devancer(save: SaveGame): void {
      const instant = `${save.data.tourDeCampagne?.numero}/${save.gameTime}`;
      if (casse || instant === devance) return;
      devance = instant;
      neGarderQue(new Set());
      attente.push({ cle: instant, demande: { devancer: save }, taille: Infinity, finir: (r) => { if (r && 'batailles' in r) jouer(r.batailles); } });
      lancer();
    },
  };
}
export type BataillesEnFond = ReturnType<typeof bataillesEnFond>;
