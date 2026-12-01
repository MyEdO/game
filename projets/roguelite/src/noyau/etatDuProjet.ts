/** Les membres, le temps, les bourses et les drapeaux sont lus dans la partie du noyau. MyEdO/game#5251 */
import {
  campaignStart, dayIndex, effectifDeLaCompagnie, membresDeLaCompagnieDuGroupe, placeDuHeros, unitesDuTrapping,
  type Combatant, type Intention, type ResultatDeLAppel,
} from '../../../../src/noyau';
import type { PartieAuGroupe } from '../../../../src/hote/partie';
import { NOM_DE_VERBE } from '../../../../src/hote/verbes.generated';
import type { ContenuDuProjet, SuiviDuHeros } from '../../format';
import { piloterLaPartie } from './partie';

/** Un membre tel que le roguelite le présente : le combattant courant et les compteurs de récit. */
export type HerosEnVue = { c: Combatant } & SuiviDuHeros;

export const TROPHEE = 'trophee';
const suiviNeuf = (): SuiviDuHeros => ({ expeditions: 0, victoires: 0 });
const PREFIXE_DU_BOSS = 'boss-vaincu-';
export const drapeauDuBoss = (id: string): string => PREFIXE_DU_BOSS + id;

/** Le seul contenu éditorial additionnel d'une partie neuve. */
export const nouveauContenu = (graine: number): ContenuDuProjet => ({
  graine,
  batiments: { relais: 0, temple: 0, salle: 0, forge: 0, cartographe: 0 },
  expedition: null, tutoriel: { vus: [] }, journal: [], heros: {},
});

/** Une partie déjà ouverte. Tout geste et toute mutation du contenu entrent par la partie qu'elle tient. */
export class PartieDuRoguelite {
  constructor(readonly session: PartieAuGroupe) {}

  get etat() { return this.session.partie.etat(); }
  get jour() { return dayIndex(this.etat.gameTime) - dayIndex(campaignStart()) + 1; }
  get contenu(): ContenuDuProjet {
    const enveloppe = this.etat.contenuDuProjet;
    if (!enveloppe) throw new Error('Il manque le contenu de la partie de Grisefosse.');
    return enveloppe.donnees as ContenuDuProjet;
  }

  get batiments() { return this.contenu.batiments; }
  get expedition() { return this.contenu.expedition; }
  get tutoriel() { return this.contenu.tutoriel; }
  get journal() { return this.contenu.journal; }
  get bossVaincus() {
    return Object.entries(this.etat.flags).flatMap(([id, pose]) => pose && id.startsWith(PREFIXE_DU_BOSS) ? [id.slice(PREFIXE_DU_BOSS.length)] : []);
  }
  get trophees() { return unitesDuTrapping(membresDeLaCompagnieDuGroupe(this.etat), TROPHEE); }
  get roster() { return membresDeLaCompagnieDuGroupe(this.etat).map((c) => this.presenter(c)); }
  get idDesCandidats() {
    const s = this.etat;
    const candidats = s.compagnies.find((c) => c.id !== s.compagnieDuGroupe);
    if (!candidats) throw new Error('Il manque la compagnie des candidats.');
    return candidats.id;
  }

  get candidats() { return effectifDeLaCompagnie(this.etat, this.idDesCandidats).map((c) => this.presenter(c)); }
  get engages() { return this.etat.party.map((c) => this.presenter(c)); }
  heros(id: string) {
    const place = placeDuHeros(this.etat, id);
    return place && this.presenter(place.heros);
  }

  modifierContenu(modifier: (contenu: ContenuDuProjet) => void): void {
    const contenu = structuredClone(this.contenu);
    modifier(contenu);
    this.envoyer({ type: NOM_DE_VERBE.poserLeContenuDuProjet, args: [contenu] });
  }

  modifierLeSuivi(id: string, modifier: (suivi: SuiviDuHeros) => void): void {
    this.modifierContenu((contenu) => modifier(contenu.heros[id] ??= suiviNeuf()));
  }

  envoyer(intention: Intention): ResultatDeLAppel {
    return this.relever(this.session.partie.envoyer(intention));
  }

  renouvelerLeReposDuLieu(...args: Parameters<PartieAuGroupe['partie']['renouvelerLeReposDuLieu']>): ResultatDeLAppel {
    return this.relever(this.session.partie.renouvelerLeReposDuLieu(...args));
  }

  installerLeReserviste(...args: Parameters<PartieAuGroupe['partie']['installerLeReserviste']>): ResultatDeLAppel {
    return this.relever(this.session.partie.installerLeReserviste(...args));
  }

  transfererLeReservisteSurPlace(...args: Parameters<PartieAuGroupe['partie']['transfererLeReservisteSurPlace']>): ResultatDeLAppel {
    return this.relever(this.session.partie.transfererLeReservisteSurPlace(...args));
  }

  renvoyerLesHeros(...args: Parameters<PartieAuGroupe['partie']['renvoyerLesHeros']>): ResultatDeLAppel {
    return this.relever(this.session.partie.renvoyerLesHeros(...args));
  }

  remettreLesDotations(...args: Parameters<PartieAuGroupe['partie']['remettreLesDotations']>): ResultatDeLAppel {
    return this.relever(this.session.partie.remettreLesDotations(...args));
  }

  private relever(resultat: ResultatDeLAppel): ResultatDeLAppel {
    const pilote = piloterLaPartie(this.session, () => {});
    pilote.recevoir(resultat);
    pilote.pomper();
    return resultat;
  }

  private presenter(c: Combatant): HerosEnVue { return { c, ...suiviNeuf(), ...this.contenu.heros[c.id] }; }
}
