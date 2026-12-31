import { porteurALEquipementEffectif } from '../engine/items/armesDuPorteur';
import { tirerSurLaFiche } from './tiragesDePersonnage';
import { refusDeLaBande } from '../engine/factions';
import { poserLObjet } from './objetsAuSol';
import { type Get, type Set } from './flowTypes';
import { applyEffects } from './effets/effets';
import { nePeutPasDifferer } from './effets/marche';
import { type FabriqueDuNoyau } from './machinerieDuNoyau';
import { compagnieParId, herosDeLaReserve } from './compagnies';
import { installerLeMembre } from './lieuDeLaReserve';
import { premierJeuDuGroupe } from './succession';
import { garanti } from '../lib/garanti';
import {
  acheterLaCaracteristique,
  acheterLaCompetence,
  acheterLeTalent,
  acheterLeTrait,
  creerLaPanoplie,
  designerLeCreneau,
  donnerDesPx,
  equiperLObjet,
  garnirLaPanoplie,
  jouerAchatDeProgression,
  poserLApparence,
  rangerLObjet,
  supprimerLaPanoplie,
  transmettreLObjet,
  poserLeRangement,
} from './progressionDuHeros';
import {
  acheterLaComposante,
  changerDeCarriere,
  designerLObjet,
  ecrireLHistorique,
  entrainerLaProthese,
  fixerLaDestinee,
  libererLOccupant,
  nourrirLObjet,
  tirerLaDestinee,
  verserLaDose,
} from './partyFlow';
import {
  compositionRefusee,
  recruterLeHeros,
  renvoyerLeHeros,
  creerLaCompagnie,
  engagerLeHeros,
  mettreEnReserve,
  changerDeCompagnie,
  remplacerLeHeros,
} from './compositionDuGroupe';
import { affecterAuPatron } from './affectationAuPatron';

export function creerActionsDuGroupe(get: Get, set: Set) {
  return {
    recruterLeHeros: (heros, compagnie, options) => recruterLeHeros(get, set, heros, compagnie, options),
    renvoyerLeHeros: (heroId) => renvoyerLeHeros(get, set, heroId),
    creerLaCompagnie: (label, profil, o) => creerLaCompagnie(get, set, label, profil, o),
    changerDeCompagnie: (herosPlaceId, compagnie, options) => changerDeCompagnie(get, set, herosPlaceId, compagnie, options),
    affecterAuPatron: (herosPlaceId, patronId) => affecterAuPatron(get, set, herosPlaceId, patronId),
    engagerLeHeros: (heroId) => engagerLeHeros(get, set, heroId),
    mettreEnReserve: (heroId) => mettreEnReserve(get, set, heroId),
    installerLeMembre: (membreId, logement) => installerLeMembre(get, set, membreId, logement),
    remplacerLeHeros: (heroId, heros) => remplacerLeHeros(get, set, heroId, heros),
    equiperLObjet: (uid, porte) => equiperLObjet(get, set, uid, porte),
    rangerLObjet: (uid, containerUid) => rangerLObjet(get, set, uid, containerUid),
    verserLaDose: (uid, doseUid) => verserLaDose(get, set, uid, doseUid),
    creerLaPanoplie: (heroId) => creerLaPanoplie(get, set, heroId),
    supprimerLaPanoplie: (heroId, id) => supprimerLaPanoplie(get, set, heroId, id),
    garnirLaPanoplie: (heroId, id, slot, uid) => garnirLaPanoplie(get, set, heroId, id, slot, uid),
    transmettreLObjet: (uid, destinataireId, unites) => transmettreLObjet(get, set, uid, destinataireId, unites),
    poserLObjet: (uid, unites) => poserLObjet(get, set, uid, unites),
    poserLApparence: (uid, apparence) => poserLApparence(get, set, uid, apparence),
    poserLeRangement: (uid, emplacement) => poserLeRangement(get, set, uid, emplacement),
    acheterLaCaracteristique: (heroId, char) => acheterLaCaracteristique(get, set, heroId, char),
    acheterLaCompetence: (heroId, skill) => acheterLaCompetence(get, set, heroId, skill),
    acheterLeTalent: (heroId, talent) => acheterLeTalent(get, set, heroId, talent),
    acheterLeTrait: (acheteurId, trait) => acheterLeTrait(get, set, acheteurId, trait),
    donnerDesPx: (possessionUid, montant) => donnerDesPx(get, set, possessionUid, montant),
    designerLeCreneau: (heroId, slotKey, option) => designerLeCreneau(get, set, heroId, slotKey, option),
    quitterLeTalent: (heroId, talent) => void jouerAchatDeProgression(get, set, { verbe: 'quitterLeTalent', args: [heroId, talent] }),
    entrainerLaMainSecondaire: (heroId) => void jouerAchatDeProgression(get, set, { verbe: 'entrainerLaMainSecondaire', args: [heroId] }),
    acheterLeSort: (heroId, sort) => void jouerAchatDeProgression(get, set, { verbe: 'acheterLeSort', args: [heroId, sort] }),
    acheterLaComposante: (heroId, spellId) => acheterLaComposante(get, set, heroId, spellId),
    nourrirLObjet: (uid, nourrir) => nourrirLObjet(get, set, uid, nourrir),
    libererLOccupant: (uid) => libererLOccupant(get, set, uid),
    designerLObjet: (uid, designe) => designerLObjet(get, set, uid, designe),
    ecrireLHistorique: (heroId, patch) => ecrireLHistorique(get, set, heroId, patch),
    tirerLaDestinee: (heroId) => tirerLaDestinee(get, set, heroId),
    tirerSurLaFiche: (heroId, generateur, avec) => tirerSurLaFiche(get, set, heroId, generateur, avec),
    fixerLaDestinee: (heroId, texteAttendu, accord) => fixerLaDestinee(get, set, heroId, texteAttendu, accord),
    entrainerLaProthese: (uid) => entrainerLaProthese(get, set, uid),
    changerDeCarriere: (heroId, newCareer, newLevel, alternatif) => changerDeCarriere(get, set, heroId, newCareer, newLevel, alternatif),
    fixerLeGroupe: (p) => {
      const { compagnies, compagnieDuGroupe, catalogue } = get();
      const sienne = garanti(compagnieParId({ compagnies }, compagnieDuGroupe), compagnieDuGroupe, 'compagnie du groupe');
      if (compositionRefusee(get, set, refusDeLaBande(sienne.faction, [...p, ...herosDeLaReserve(sienne)], catalogue))) return;
      get().marquerLesIdsPortes(p);
      const s = get();
      const party = p.map((porteur) => porteurALEquipementEffectif(porteur, s.catalogue));
      const groupe = s.campaignSceneId !== null ? premierJeuDuGroupe(s, party) : { party };
      set({ ...groupe, tailleDuGroupe: Math.max(s.tailleDuGroupe, p.length) });
    },
    // Longues Séances de Jeu (LDB 17 l.47) : réutilise l'Effet `restoreFortune` (NE DUPLIQUE PAS la
    // logique — même case que le début de session, qui appelle `engine/fortune.restoreFortune`).
    // Corps de BLOC, retour CONSOMMÉ (#1508) : une flèche à corps expression typée `() => void` avale le
    // signal en silence. `restoreFortune` est une donnée LITTÉRALE sans canal de dés — d'où le fail-fast.
    restaurerLaFortune: () => { nePeutPasDifferer(applyEffects(get, set, [{ type: 'restoreFortune' }]), 'partyFlow.restaurerLaFortune'); },
  } satisfies FabriqueDuNoyau;
}
