/**
 * CE QUE LE JOUEUR FAIT DE SES SAUVEGARDES depuis la pause d'une partie en scène (MyEdO/game#7875) : les relire, en écrire une de plus,
 * reprendre celle d'un emplacement ou d'un fichier, l'effacer, l'emporter en fichier.
 */
import {
  ecrireLaSauvegarde, fichierDeLaSauvegarde, lireLaSauvegarde, retirerLaSauvegarde, sauvegardeDuFichier, sauvegardesEnScene,
  type AnySlot, type JeuQuiRelitSesSauvegardes, type SauvegardeEnScene, type SaveSlot,
} from '../../src/hote/sauvegardes';
import { t } from '../../src/i18n';
import type { terrainDeLaScene } from '../../src/hote/projection';
import { depuisBase64 } from '../../src/lib/base64';
import type { Stockage } from '../../src/lib/stockage';
import { choisirUnFichier, enregistrerLeFichier, FICHIER_REFUSE } from '../kit/fichier';

type Sauvegarde = NonNullable<ReturnType<typeof lireLaSauvegarde>>;

/** L'instant de la partie : ce qui empêche de la garder (`refus`), si l'emplacement automatique le tient déjà (`aJour`), si ses semaines se
 *  taisent (`auJourLeJour`), le catalogue sous lequel leurs lieux se dessinent, ce qu'elle écrit, et la reprise d'une autre à sa place. */
interface InstantDeLaPartie { refus: string | null; aJour: boolean; auJourLeJour: boolean; catalogue: Parameters<typeof terrainDeLaScene>[1]; sauver(): Sauvegarde; reprendre(save: Sauvegarde): void }

/** Les gestes d'une garde, une raison rendue ou remise à `refuser` quand l'un d'eux échoue. */
export interface GardeDeLaPartie extends Pick<InstantDeLaPartie, 'refus' | 'aJour' | 'catalogue'> {
  lire(): SauvegardeEnScene[];
  garder(slot: SaveSlot): string | null;
  charger(slot: AnySlot): void;
  effacer(slot: AnySlot): void;
  enregistrer(slot: AnySlot, refuser: (raison: string) => void): void;
  ouvrir(refuser: (raison: string) => void): void;
}

/** La garde de la partie dont `instant` dit le moment présent, du jeu `jeu` sur `stockage`. */
export function gardeDeLaPartie(stockage: Stockage, jeu: JeuQuiRelitSesSauvegardes, { refus, aJour, auJourLeJour, catalogue, sauver, reprendre }: InstantDeLaPartie): GardeDeLaPartie {
  const lue = (slot: AnySlot) => lireLaSauvegarde(stockage, jeu, slot)!;
  return {
    refus, aJour, catalogue,
    lire: () => sauvegardesEnScene(stockage, jeu, { maintenant: new Date(), auJourLeJour }),
    garder: (slot) => (ecrireLaSauvegarde(stockage, jeu, slot, sauver()) ? null : t('saveload.error.save')),
    charger: (slot) => reprendre(lue(slot)),
    effacer: (slot) => retirerLaSauvegarde(stockage, jeu, slot),
    enregistrer: (slot, refuser) => {
      const { nom, texte } = fichierDeLaSauvegarde(lue(slot));
      void enregistrerLeFichier(nom, new Blob([texte], { type: 'application/json' })).then((fait) => { if (!fait) refuser(FICHIER_REFUSE); });
    },
    ouvrir: (refuser) => choisirUnFichier('.json', (contenu) => {
      if (!contenu) return;
      void sauvegardeDuFichier(new TextDecoder().decode(depuisBase64(contenu)), jeu).then((save) => {
        if ('refus' in save) refuser(save.refus);
        else reprendre(save);
      });
    }),
  };
}
