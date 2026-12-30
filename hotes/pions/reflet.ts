/** LE REFLET D'UNE BATAILLE ENTRE JOUEURS (MyEdO/game#6358) : la partie ordinaire où un joueur, hôte ou invité, voit la bataille
 *  que l'hôte tient. Ses vues la mettent à jour (`Partie.recevoir`), ses gestes partent (`transmettreLesIntentions`), un à la
 *  fois, et l'écran de combat la montre (`ouvrirLeCombat`). */
import { t } from '../../src/i18n';
import type { PartieEnvoyee } from '../../src/hote/coop/protocol';
import { bouton, type Bouton, type Jeu } from '../../src/hote/elements';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { recitDeLaFenetre } from '../../src/hote/recit';
import { relireLaPartie, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { poserLesCouches } from '../kit/pose';
import { ouvrirLeCombat } from './ecranDeCombat';
import { type SourceVivante } from './figurinesDuCombat';
import { gestesDuClic } from './gestesDuClic';
import { dessinsDeLaPage } from './page';

type GesteALaTable = Extract<Jeu, { table: unknown }>;

/** Qui la bataille attend, et les sièges que ce joueur peut confier à l'ordinateur. */
export interface AttenteDeLaBataille { texte: string; aConfier: readonly { siege: number; nom: string }[] }

export interface Reflet {
  id: string;
  /** Pose ce qui a changé de la bataille ; le geste parti est joué. */
  recevoir(data: Record<string, unknown>): void;
  /** Dit le refus du geste parti. */
  refuser(texte: string): void;
  /** Dit qui la bataille attend ; `null` : personne. */
  attendre(attente: AttenteDeLaBataille | null): void;
  fermer(): void;
}

/** Ouvre sous `section`, le temps de `vie`, le reflet de la bataille `envoyee` au siège `siege`, ou `null` si elle ne se lit pas ; `enScene`, comme les combats du jeu (`SourceVivante`). `envoyer` porte un
 *  geste à l'hôte ; `reprendreLaCadence` suit un réglage de la cadence, chez l'hôte seul. */
export function ouvrirLeReflet({ campagne, jeu, envoyee: { id, save }, siege, section, vie, stockage, enScene, envoyer, reprendreLaCadence, aLaTable }: {
  campagne: PartieDeCampagne; jeu: JeuQuiRelitSesSauvegardes; envoyee: PartieEnvoyee; siege: number; section: HTMLElement; vie: AbortSignal; stockage: Stockage | null; enScene: SourceVivante['enScene'];
  envoyer: (action: string, args: unknown[]) => void; reprendreLaCadence: () => void; aLaTable: (jeu: GesteALaTable) => void;
}): Reflet | null {
  const lue = relireLaPartie(save, jeu);
  if (!lue) return null;
  const { partie, jetons } = campagne.recharger(lue);
  const etat = partie.etat;
  let recu = save.data as unknown as Record<string, unknown>;
  let attente: AttenteDeLaBataille | null = null;
  etat().poserLeReseau({ ...etat().net, mode: 'invite', mySeat: siege });
  const demandes = gestesDuClic(envoyer);
  etat().transmettreLesIntentions(demandes.demander);
  partie.recevoir(recu);
  const o: PartieDeLHote = {
    partie: { ...partie, reprendreLaCadence: () => {
      reprendreLaCadence();
      return partie.reprendreLaCadence();
    } },
    jetons, lignes: 0, jour: null,
  };
  section.classList.toggle('en-scene', !!enScene);
  const { combat } = poserLesCouches(section, { combat: { classes: 'combat', cachee: true } });
  const { battle, gameTime } = etat();
  const controle = new AbortController();
  const ecran = ouvrirLeCombat(combat, {
    vie: AbortSignal.any([vie, controle.signal]),
    partie: o, dessins: dessinsDeLaPage(etat), stockage, enScene, aLaTable, fin: () => {},
    recus: [{ issue: 'appliquee', evenements: [], journal: (battle?.log ?? []).map((evenement) => ({ de: 'combat', evenement, heure: gameTime })) }],
  });
  /** Dit qui la bataille attend, ou, l'écran de fin refermé, qu'elle attend les autres. */
  const poserLAvis = (): void => {
    const fin = recitDeLaFenetre(etat());
    const texte = attente?.texte ?? (fin && !fin['recit.geste'].length ? t('ecran.table.batailleFinie') : null);
    const gestes = (attente?.aConfier ?? []).map((p): Bouton => bouton(`confier/${p.siege}`, t('ecran.table.confier', { nom: p.nom }), { table: 'confier', siege: p.siege }));
    ecran.aviser(texte, gestes);
  };
  return {
    id,
    recevoir(data) {
      if (Object.keys(data).length) {
        recu = { ...recu, ...data };
        ecran.recevoir(partie.recevoir(recu));
        poserLAvis();
      }
      demandes.joue();
    },
    refuser(texte) {
      demandes.oublier();
      ecran.refuser(texte);
    },
    attendre(nouvelle) {
      attente = nouvelle;
      poserLAvis();
    },
    fermer() {
      ecran.fermer();
      controle.abort();
      partie.fermer();
      section.remove();
    },
  };
}
