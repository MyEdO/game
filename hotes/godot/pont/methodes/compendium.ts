import { entreeDe, manifesteServi } from '../entrees';
import { ErreurDeGeste, valider } from '../../../../src/hote/partie';
import { compendium, paquetDisqueDuJeu, transactionDemandee } from '../../../../src/noyau';
import {
  compendiumOuvert,
  confirmerLaTransaction,
  estLIssueDUneTransaction,
  fermetureDuCompendium,
  gesteDesZones,
  jouerAuCompendium,
  jouerLaTransaction,
  refusDuCompendiumDit,
  zonesDuCompendium,
} from '../../../../src/hote/compendium';
import { type MethodesDuPont, catalogueDuPont, remettre } from '../etat';
import { estLIssueDUnChapitre } from '../../../../src/hote/editeur/gestes';
import type { Appel } from '../../../../src/hote/elements';
import { hash32 } from '../../../../src/lib/hash';

/** La méthode du Compendium. */
export const METHODES_DU_COMPENDIUM = {
  /**
   * `{ ouvrir: true, manifeste?, categorie?, id?, instance? }` : le texte de l'index des chapitres du `Source/` que sert
   * le poste, et l'entrée où le Compendium s'ouvre, son instance (« 8 Tentacules +8 »), sur les paquets des campagnes
   * que le jeu remet à `creerPont` ; ou `{ compendium }` : le geste
   * du Compendium (`GesteDuCompendium`, `src/noyau/codex/session.ts`) que porte un bouton des zones `compendium.*`, un
   * qui l'offre sans refus d'abord, l'issue de l'écriture au dépôt (`{ geste: 'enregistrement', reussi, refus? }`,
   * refusée en `validation` sans transaction en attente) ou celle du chapitre attendu ; ou `{ type: 'recherche' |
   * 'identifier' | 'enTete' | 'valeur', args }` : un formulaire des zones (section « Compendium »)
   *
   * @returns `{ zones, chapitre?, donnees? }` : les zones `compendium.*`, dont `compendium.gestes` pour fermer le panneau.
   * `chapitre` le `{ book, ch }` que la session
   * se met à attendre, que l'hôte charge puis rend en `{ compendium: { geste: 'chapitre', book, ch, texte } }` ;
   * `donnees` le `{ fichier, texte, avant }` qu'« Enregistrer » ou « Supprimer » vient de juger sur une bibliothèque
   * candidate, `avant` l'empreinte (`hash32`) du texte du fichier d'avant, que l'hôte écrit au dépôt
   * (`PUT donnees/<fichier>`) puis dont il rend l'issue : réussie, l'écriture est confirmée (`confirmerLaTransaction`)
   * et le catalogue de l'hôte remis au Compendium, à l'éditeur et à la partie tenue ; échouée, rien ne change. L'issue
   * vaut pour la transaction en attente, même après une réouverture du Compendium, qu'elle ne change pas alors ; une
   * transaction se refuse en `validation` tant qu'une autre attend son issue. Un bouton ou un formulaire refusé se
   * refuse en `regle`, avec sa raison, comme une transaction que la donnée refuse
   */
  compendium(pont, json) {
    const e = entreeDe('compendium', json, (e) => ('ouvrir' in e ? ['ouvrir', 'manifeste', 'categorie', 'id', 'instance'] : 'type' in e ? ['type', 'args'] : ['compendium']));
    const avant = 'ouvrir' in e ? null : pont.codex;
    let donnees: { fichier: string; texte: string; avant: number } | null = null;
    if ('ouvrir' in e) {
      valider(e.ouvrir === true, 'compendium : ouvrir, true');
      const cible = e.categorie === undefined && e.id === undefined ? undefined : e;
      valider(cible === undefined || (typeof cible.categorie === 'string' && typeof cible.id === 'string' && (cible.instance === undefined || typeof cible.instance === 'string')), 'compendium : categorie et id, l’entrée où il s’ouvre, instance son libellé montré');
      const manifeste = e.manifeste === undefined ? null : manifesteServi(e.manifeste);
      const paquets = pont.contenu.campagnes.map((c) => ({ fichier: c.fichier, projet: paquetDisqueDuJeu(c) }));
      pont.codex = compendiumOuvert(manifeste, paquets, cible && { categorie: cible.categorie as string, id: cible.id as string, ...(cible.instance === undefined ? {} : { instance: cible.instance as string }) }, catalogueDuPont(pont), null);
    } else {
      valider(pont.codex !== null, 'compendium : aucun Compendium ouvert, compendium { ouvrir } d’abord');
      const s = pont.codex!;
      const z = zonesDuCompendium(s);
      let geste;
      let confirmee = false;
      if (!('type' in e) && estLIssueDUneTransaction(e.compendium)) {
        valider(pont.enAttente, 'compendium : aucun enregistrement ni suppression en cours');
        if (e.compendium.reussi) confirmerLaTransaction(pont.enAttente!);
        confirmee = e.compendium.reussi;
        pont.enAttente = null;
        geste = e.compendium;
      } else if (!('type' in e) && estLIssueDUnChapitre(e.compendium)) {
        const { book, ch } = e.compendium;
        valider(s.source.chapitreEnAttente?.book === book && s.source.chapitreEnAttente.ch === ch, `compendium : chapitre, ${book} ch.${ch} n’est pas le chapitre attendu`);
        geste = e.compendium;
      } else {
        geste = gesteDesZones(z, s, e as Appel | { compendium: unknown });
      }
      const absorbee = geste.geste === 'enregistrement' && !transactionDemandee(s);
      let suite = absorbee ? s : jouerAuCompendium(s, geste);
      if (transactionDemandee(suite) && !transactionDemandee(s)) {
        valider(!pont.enAttente, 'compendium : une écriture au dépôt attend son issue');
        const issue = jouerLaTransaction(suite);
        if (!issue.ok) {
          suite = compendium(suite, { geste: 'enregistrement', reussi: false, refus: issue.erreurs.join(' ; ') });
          pont.codex = suite;
          throw new ErreurDeGeste('regle', refusDuCompendiumDit(suite.refus!));
        }
        donnees = { fichier: issue.fichier, texte: issue.texte, avant: hash32(issue.avant) };
        pont.enAttente = issue;
      }
      pont.codex = suite;
      if (confirmee) remettre(pont);
    }
    const attendu = pont.codex!.source.chapitreEnAttente;
    const demande = attendu && (attendu.book !== avant?.source.chapitreEnAttente?.book || attendu.ch !== avant.source.chapitreEnAttente.ch) ? attendu : null;
    return {
      zones: { ...zonesDuCompendium(pont.codex!), 'compendium.gestes': fermetureDuCompendium('compendium/fermer') },
      ...(demande ? { chapitre: demande } : {}),
      ...(donnees ? { donnees } : {}),
    };
  },
} satisfies MethodesDuPont;
