/** Les membres, le temps, les bourses et les drapeaux sont lus dans la partie du noyau. MyEdO/game#5251 */
import {
  campaignStart, cleDuNoeud, dawnMinute, dayIndex, effectifDeLaCompagnie, entreeDe, membresDeLaCompagnieDuGroupe, niveauDe, placeDuHeros, reserveDuGroupe, unitesDuTrapping,
  type Catalogue, type Combatant, type Intention, type ResultatDeLAppel,
} from '../../../../src/noyau';
import type { PartieAuGroupe } from '../../../../src/hote/partie';
import { NOM_DE_VERBE } from '../../../../src/hote/verbes.generated';
import { tableTotale } from '../../../../src/lib/tableTotale';
import type { ContenuDuProjet, SuiviDuHeros } from '../../format';
import type { LieuDeSejour } from '../jeu/valeurs';
import { etablissementDuHameau, LOGEMENT_DE_L_HOSPICE } from './hameau';
import { ETABLISSEMENTS_DU_HAMEAU, TROPHEE, type IdEtablissement } from './livre';
import { piloterLaPartie } from './partie';

/** Le séjour d'un membre à l'hospice : les nuits qu'il lui reste à y passer, sur `total`. MyEdO/game#5122 */
export type Sejour = { ou: LieuDeSejour; reste: number; total: number };
/** Un membre tel que le roguelite le présente : le combattant courant, le libellé de son espèce au catalogue de la partie,
 *  les compteurs de récit et son séjour. */
export type HerosEnVue = { c: Combatant; espece: string; sejour?: Sejour } & SuiviDuHeros;

/** Le libellé de l'espèce de `c` au catalogue `cat`, modifications de la composition comprises. */
export const libelleDEspece = (c: Pick<Combatant, 'species'>, cat: Catalogue): string => entreeDe('species', c.species, cat)?.label ?? c.species ?? '';

const suiviNeuf = (): SuiviDuHeros => ({ expeditions: 0, victoires: 0 });
const PREFIXE_DU_BOSS = 'boss-vaincu-';
export const drapeauDuBoss = (id: string): string => PREFIXE_DU_BOSS + id;

/** Le seul contenu éditorial additionnel d'une partie neuve. */
export const nouveauContenu = (graine: number): ContenuDuProjet => ({
  graine,
  expedition: null, journal: [], heros: {},
});

/** Une partie déjà ouverte. Tout geste et toute mutation du contenu entrent par la partie qu'elle tient. */
export class PartieDuRoguelite {
  /** `nuitsALHospice` : les nuits qu'un membre installé à l'hospice y séjourne. */
  constructor(readonly session: PartieAuGroupe, private readonly nuitsALHospice: number) {}

  get etat() { return this.session.partie.etat(); }
  get jour() { return dayIndex(this.etat.gameTime) - dayIndex(campaignStart()) + 1; }
  get contenu(): ContenuDuProjet {
    const enveloppe = this.etat.contenuDuProjet;
    if (!enveloppe) throw new Error('Il manque le contenu de la partie de Grisefosse.');
    return enveloppe.donnees as ContenuDuProjet;
  }

  /** Le niveau atteint de chaque établissement du hameau, lu de la carte de l'état (`niveauDe`). MyEdO/game#5479 */
  get niveaux(): Record<IdEtablissement, number> {
    return tableTotale(ETABLISSEMENTS_DU_HAMEAU, (id) => niveauDe(this.etat, etablissementDuHameau(id)));
  }
  get expedition() { return this.contenu.expedition; }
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

  private presenter(c: Combatant): HerosEnVue {
    const sejour = this.sejourDe(c.id);
    return { c, espece: libelleDEspece(c, this.etat.catalogue), ...suiviNeuf(), ...this.contenu.heros[c.id], ...(sejour ? { sejour } : {}) };
  }

  /** Le séjour du membre, lu de son logement dans la réserve : logé à l'hospice, les nuits qui lui restent depuis son
   *  arrivée, tant qu'il en reste. */
  private sejourDe(id: string): Sejour | undefined {
    const lieu = reserveDuGroupe(this.etat).find((m) => m.heros.id === id)?.lieu;
    if (!lieu || cleDuNoeud(lieu.noeud) !== cleDuNoeud(LOGEMENT_DE_L_HOSPICE)) return undefined;
    const aube = dawnMinute();
    const reste = this.nuitsALHospice - (dayIndex(this.etat.gameTime - aube) - dayIndex(lieu.depuis - aube));
    return reste > 0 ? { ou: 'hospice', reste, total: this.nuitsALHospice } : undefined;
  }
}
