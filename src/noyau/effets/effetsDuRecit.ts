/** Les Effets du récit, du décor et des biens. */
import { jouerFlowEntier } from './marche';
import { retirerLeGabarit } from '../gabaritRetire';
import { cleDeLaCible } from '../../engine/cibleDesignee';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import { sorteDe } from '../partyFlow';
import { recruterLeHeros, refusDeRecruter } from '../compositionDuGroupe';
import { terminerLaSeance } from '../paieDesAmbitions';
import { engagementDeLaPersonne, engagementDeLExpert, engagementDuPersonnage, refusDeLaFiche } from '../creation/engagement';
import { avecLeDepart } from '../generateur';
import { etablissementEcrit, majLieu } from '../worldMapEdit';
import { ouvrirDialogue } from '../dialogue';
import { refusDInteragir } from '../accueil';
import { entreeDeFait, faitDAcquis, faitDePossession } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import { retenirLeSort } from '../../engine/grimoire';
import { dialoguesDeLaScene } from '../monde/scene';
import { setDoorOpen, setDoorRevealed, setDoorTentee } from '../monde/gestesDePorte';
import { restoreFortune } from '../../engine/fortune';
import { ambitionsDeLaPartie, documentDuNarratif, indiceDuNarratif } from '../monde/resolveursDuNarratif';
import { revealClue, discreditClue } from '../monde/clues';
import { placeById, ecrireLaCarte } from '../worldMap';
import { LIEU_NEUF, refDeLieuDe } from '../../data/schemas/grammaire/lieu';
import { leverAuLieu } from '../etatsDesLieux';
import { refusDeLaDesignation } from '../campagne';
import { MINUTES_PER_DAY, scheduleAt } from '../../engine/clock';
import { TIME_COST } from '../../engine/timeCost';
import { flowFromEffects } from '../monde/flow';
import { removeEntity } from '../combatPlacement';
import { engendrer, refusDEngendrer } from '../engendrer';
import { intriguer, refusDIntriguer } from '../intrigueFlow';
import { ouvrirLIntrigue } from '../../engine/intrigues';
import { estEntiteDeNavire } from '../planDeNavire';
import { porterLeNavire } from '../shipManeuver';
import { bus, EVT } from '../bus';
import { premierOffert } from '../../data/schemas/catalogue/semences';
import { ecrireActeur } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { humanizeRefus } from '../codex/refus';
import { ajouterLaPossession } from '../possessionsFlow';
import { possessionNeuve } from '../../engine/possessionGrants';
import { possessionLabel } from '../../engine/possession';
import type { Possession, PossessionInput, PossessionLocation } from '../../engine/possession';
import { dataLabel } from '../../data/schemas/dataLabel';
import { deplacerLEntite, montrerLEntite, cacherLEntite } from '../monde/decorVise';
import { nomDe } from '../../engine/nom';
import { nouvellesDuMonde } from '../nouvelles';
import { membreParId, membresDeLaCompagnieDuGroupe, porteurDuFlow, positionDuGroupe} from '../compagnies';
import { entreeDeNarration, entreeDeRefus, entreeDePiste } from '../../engine/journal';
import { donnerLObjet } from './butin';
import { tirageDuDon, pousserUnDeDuMonde } from './ops';
import { ecrireLeDrapeau, ciblesDuFlow } from './environnement';
import type { EffectHandler } from './contratDesEffets';
import type { EffectHandlerMap } from './semis';
import { sansRefus, refusSansHeros, refusSansCible } from './refus';
import {
  refusDuPoseur,
  poseurDeLObjectif,
  montantAuSoldeDeLObjectif,
  poserLObjectif,
  porteurDeLaSorte,
  quitterLesEtapes,
  poserLesEtapes,
  revelerLesObjectifs,
} from './objectifs';
import { personneSemee, auxConditionsDe, A_GAGES, engagerLExpert, creatureSemee, apprentiDuSort, gardeSemee, gabaritSeme } from './semis';
import { porteurDeLEnv } from './equipage';
import { compagnieDeLEngage } from './effets';
import { changerLeCoffre, direLeCoffre, refusDePuiserAuCoffre } from '../coffre';
import { poserLesVolets, verrouillerLaPorte } from '../monde/fermetures';
import type { IdDeCompagnie } from '../designations';

/** La compagnie du porteur `porteurId` du Flow, sinon celle du groupe. */
const compagnieDuPorteur = (s: Jeu, porteurId: string | undefined): IdDeCompagnie => porteurDuFlow(s, porteurId)?.compagnie ?? s.compagnieDuGroupe;

/** Les Effets du récit, du décor et des biens. */
export const EFFETS_DU_RECIT: Pick<EffectHandlerMap, 'journal' | 'document' | 'revealClue' | 'discreditClue' | 'startDialogue' | 'endDialogue' | 'setFlag' | 'poserEtat' | 'designerHeros' | 'setObjective' | 'poserAmbition' | 'revelerLesObjectifs' | 'setLight' | 'setDoor' | 'moveEntity' | 'retirerGabarit' | 'engagerAGages' | 'engendrer' | 'intriguer' | 'playSfx' | 'giveTrapping' | 'changerLeCoffre' | 'givePossession' | 'learnSpell' | 'sessionEnd' | 'openCharacterCreator' | 'restoreFortune' | 'grantFavor' | 'leverLaRuine' | 'leverLeBlocus' | 'franchirLaGarde'> = {
  // ── Narration ──────────────────────────────────────────────────────────
  journal: {
    group: 'Narration', label: libelleEffet('journal'), icon: 'journal/detail',
    make: () => ({ type: 'journal', desc: undefined, descRef: undefined, adapteDe: undefined }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      const s = env.get(), qui = env.porteurId === undefined ? undefined : membreParId(s, env.porteurId);
      if (e.nouvelles && qui && s.tourDeCampagne) {
        const faits = nouvellesDuMonde(s, e.nouvelles, 1 + (e.uneParDR ? Math.max(0, env.issue?.sl ?? 0) : 0), true);
        s.ecrireAuJournal({ sorte: 'nouvelles', acteur: { id: qui.id, nom: nomDe(qui) }, faits }, qui.id);
      } else if (e.desc) s.ecrireAuJournal({ ...entreeDeNarration(dataLabel(e.desc)), ...(env.activite && qui ? { acteur: { id: qui.id, nom: nomDe(qui) } } : {}) }, env.porteurId);
    },
  },
  document: {
    group: 'Narration', label: libelleEffet('document'), icon: 'fichier/document',
    make: () => ({ type: 'document', documentId: '' }),
    refusDOuverture: (e, s) => (documentDuNarratif(s.campaignNarratif)(e.documentId) ? null : { motif: 'documentInconnu', id: e.documentId }),
    // EDO 16 l.15-21 : chaque document remis se lit avant la suite, refermé par sa sortie (`fenetreFermer('document')`) qui la rejoue.
    apply: (e, env) => {
      const doc = documentDuNarratif(env.get().campaignNarratif)(e.documentId);
      if (!doc) { console.warn(`document : document inconnu « ${e.documentId} ».`); return; }
      env.get().remettreLeDocument({ genre: 'auteur', title: doc.titre, text: doc.prose, documentId: doc.id, ...(doc.source ? { source: structuredClone(doc.source) } : {}) }); // #2097
    },
  },
  revealClue: {
    group: 'Narration', label: libelleEffet('revealClue'), icon: 'interface/rechercher',
    make: () => ({ type: 'revealClue', indiceId: '' }),
    refusDOuverture: (e, s) => {
      const ind = indiceDuNarratif(s.campaignNarratif)(e.indiceId);
      return ind && revealClue(s.clues, ind, s.gameTime, e.stade) === s.clues ? { motif: 'indiceSansNouveau', qui: dataLabel(ind.titre) } : null;
    },
    apply: (e, env) => {
      const ind = indiceDuNarratif(env.get().campaignNarratif)(e.indiceId);
      if (!ind) { console.warn(`revealClue : indice inconnu « ${e.indiceId} ».`); return; }
      const before = env.get().clues[e.indiceId];
      const clues = revealClue(env.get().clues, ind, env.get().gameTime, e.stade);
      if (clues === env.get().clues) return;
      env.set({ clues });
      env.get().ecrireAuJournal(entreeDePiste({ genre: 'indice', issue: before?.statut === 'refute' ? 'reactive' : before ? 'precise' : 'revele', indice: { id: e.indiceId, nom: dataLabel(ind.titre) } }), env.porteurId);
    },
  },
  discreditClue: {
    group: 'Narration', label: libelleEffet('discreditClue'), icon: 'interface/interdit',
    make: () => ({ type: 'discreditClue', indiceId: '' }),
    refusDOuverture: (e, s) => {
      const ind = indiceDuNarratif(s.campaignNarratif)(e.indiceId);
      return ind && discreditClue(s.clues, ind, s.gameTime) === s.clues ? { motif: 'indiceSansNouveau', qui: dataLabel(ind.titre) } : null;
    },
    apply: (e, env) => {
      const ind = indiceDuNarratif(env.get().campaignNarratif)(e.indiceId);
      if (!ind) { console.warn(`discreditClue : indice inconnu « ${e.indiceId} ».`); return; }
      const clues = discreditClue(env.get().clues, ind, env.get().gameTime);
      if (clues === env.get().clues) return;
      env.set({ clues });
      env.get().ecrireAuJournal(entreeDePiste({ genre: 'indice', issue: 'ecarte', indice: { id: e.indiceId, nom: dataLabel(ind.titre) } }), env.porteurId);
    },
  },
  startDialogue: {
    group: 'Narration', label: libelleEffet('startDialogue'), icon: 'journal/dialogue',
    make: () => ({ type: 'startDialogue', dialogue: { id: '' } }),
    moment: 'horsDuCombat',
    refusDOuverture: (e, s) => (s.battle ? { motif: 'enCombat', effet: e.type } : e.speakerId ? refusDInteragir(s, e.speakerId.id) : null),
    apply: (e, env) => {
      const { scene, battle } = env.get();
      if (battle) return;
      const dlg = scene && dialoguesDeLaScene(scene).get(e.dialogue.id);
      if (dlg) env.set({ dialogue: ouvrirDialogue(env.get(), dlg, e.speakerId?.id) });
    },
    ouvreDialogues: (e) => [e.dialogue.id],
  },
  endDialogue: {
    group: 'Narration', label: libelleEffet('endDialogue'), icon: 'interface/fermer',
    make: () => ({ type: 'endDialogue' }),
    refusDOuverture: (_e, s) => (s.dialogue ? null : { motif: 'aucunDialogue' }),
    apply: (_e, env) => {
      if (!env.get().dialogue) return;
      env.set({ dialogue: null });
      jouerFlowEntier(env.get().avancerLeTemps(TIME_COST.dialogue));
    },
  },
  setFlag: {
    group: 'Narration', label: libelleEffet('setFlag'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'setFlag', flag: '', value: true }),
    refusDOuverture: sansRefus,
    apply: (e, env) => ecrireLeDrapeau(env.get, env.set, env.porteurId, e.target ? `${e.flag}:${cleDeLaCible(e.target.designee)}` : e.flag, e.value ?? true),
  },
  // États de campagne (#2539, registre `narratif.etats`) : forme et valeur contrôlées au chargement.
  poserEtat: {
    group: 'Narration', label: libelleEffet('poserEtat'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'poserEtat', etat: '', value: '' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => env.set((s: Jeu) => ({ etats: { ...s.etats, [e.etat]: e.value } })),
  },
  designerHeros: {
    group: 'Narration', label: libelleEffet('designerHeros'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'designerHeros', etat: '' }),
    // EDO 16 l.17 : décision de GROUPE (`pendingDesignationHeros`, modale `designationHeros`) refermée
    // par son choix (`designationHeros.heros`) ou, sans héros vivant, par sa sortie, qui rejouent la suite.
    refusDOuverture: (_e, s) => refusDeLaDesignation(s),
    apply: (e, env) => { env.get().ouvrirLaDesignation({ etat: e.etat, ...(e.invite ? { invite: e.invite } : {}) }); },
  },
  setObjective: {
    group: 'Narration', label: libelleEffet('setObjective'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'setObjective', id: '', titre: '', desc: '' }),
    refusDOuverture: (e, s, porteurId) => refusDuPoseur(s, e.poseur, porteurId),
    apply: (e, env) => {
      // Le patron de `document` : la même résolution que le refus, rien de posé sans elle. MyEdO/game#7115
      const poseur = e.poseur && poseurDeLObjectif(env.get(), e.poseur, env.porteurId);
      if (e.poseur && poseur === undefined) { console.warn(`setObjective : aucun poseur de la faction « ${e.poseur.faction.id} » au lieu du porteur.`); return; }
      const texte = garanti(e.desc, e.id, 'texte de l’objectif matérialisé');
      // Re-poser la même clé remplace l'objectif et le remonte en fin de pile. #238 ; MyEdO/game#7017
      const hasSched = e.afterMinutes != null || e.afterDays != null || e.atDate != null || e.atHour != null || e.atMinute != null;
      const { gameTime, catalogue } = env.get();
      const deadline = hasSched ? scheduleAt(gameTime, e, catalogue) : undefined;
      const porteur = e.secret && env.porteurId !== undefined ? { heros: env.porteurId } : porteurDuFlow(env.get(), env.porteurId);
      const montantAuSolde = montantAuSoldeDeLObjectif(env.get(), e, env.porteurId);
      const paie = {
        ...(poseur ? { poseur } : {}),
        ...(montantAuSolde === undefined ? {} : { montantAuSolde }),
      };
      const tenue = e.pendantJours === undefined ? {} : { tenue: { minutes: e.pendantJours * MINUTES_PER_DAY } };
      poserLObjectif(env.get, env.set, { id: e.id, titre: e.titre, texte, deadline, ...(e.when ? { when: e.when } : {}), ...(porteur ? { porteur } : {}), ...paie, ...(e.auSolde ? { auSolde: e.auSolde } : {}), ...tenue, ...(e.intrigue ? { intrigue: ouvrirLIntrigue(e.intrigue) } : {}), ...(e.mandat ? { mandat: e.mandat } : {}), ...(e.secret ? { secret: true } : {}), ...(e.vers ? { vers: e.vers } : {}), ...(e.enRetrait ? { enRetrait: true } : {}) });
    },
  },
  poserAmbition: {
    group: 'Narration', label: libelleEffet('poserAmbition'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'poserAmbition', ambitionId: '' }),
    // Une Ambition de groupe va au porteur du Flow, la partie sans héros. LDB 06 l.498 ; MyEdO/game#7020
    refusDOuverture: (e, s, porteurId) => {
      const ambition = ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).get(e.ambitionId);
      return ambition && sorteDe(ambition, s).portee === 'groupe' ? null : refusSansHeros(s, porteurId, e.heroId);
    },
    apply: (e, env) => {
      const ambition = garanti(ambitionsDeLaPartie(env.get().campaignNarratif, env.get().catalogue).get(e.ambitionId), e.ambitionId, 'Ambition de la partie');
      const designe = e.heroId ?? env.porteurId;
      const personnelle = sorteDe(ambition, env.get()).portee === 'heros';
      const heros = personnelle ? env.hero(designe) : undefined;
      if (personnelle && !heros) return;
      const porteur = porteurDeLaSorte(env.get(), sorteDe(ambition, env.get()), heros?.id ?? designe);
      if (e.ambitionQuittee) quitterLesEtapes(env.set, garanti(ambitionsDeLaPartie(env.get().campaignNarratif, env.get().catalogue).get(e.ambitionQuittee), e.ambitionQuittee, 'Ambition de la partie').etapes, porteur);
      poserLesEtapes(env.get, env.set, ambition, porteur);
    },
  },
  revelerLesObjectifs: {
    group: 'Narration', label: libelleEffet('revelerLesObjectifs'), icon: 'interface/oeil',
    make: () => ({ type: 'revelerLesObjectifs' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => revelerLesObjectifs(env.get, env.set, (o) => e.id === undefined || o.id === e.id),
  },
  setLight: {
    group: 'Narration', label: libelleEffet('setLight'), icon: 'scene/lumiere',
    make: () => ({ type: 'setLight', niveau: 0.3 }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.set({ lightLevel: Math.max(0, Math.min(1, e.niveau)) }); }, // mise en scène (Lot L) : niveau borné [0,1]
  },
  setDoor: {
    group: 'Narration', label: libelleEffet('setDoor'), icon: 'outil-de-carte/porte',
    make: () => ({ type: 'setDoor', x: 0, y: 0, side: 'N', open: true }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      env.set((s: Jeu) => {
        if (!s.scene) return {};
        const z = e.z ?? 0;
        const tentee = e.attempted === undefined ? s.scene : setDoorTentee(s.scene, e.x, e.y, e.side, z, e.attempted);
        const revelee = e.revealed === undefined ? tentee : setDoorRevealed(tentee, e.x, e.y, e.side, z, e.revealed);
        const posee = e.open === undefined ? revelee : poserLesVolets(setDoorOpen(revelee, e.x, e.y, e.side, z, e.open), e.x, e.y, e.side, z, e.open);
        return { scene: e.verrouille ? verrouillerLaPorte(posee, e.x, e.y, e.side, z) : posee };
      });
    },
  },
  moveEntity: {
    group: 'Narration', label: libelleEffet('moveEntity'), icon: 'voyage/a-pied',
    make: () => ({ type: 'moveEntity', id: { id: '' } }),
    refusDOuverture: (e, s) => (s.scene?.entities.some((x) => x.id === e.id.id) ? null : { motif: 'entiteAbsente', id: e.id.id }),
    apply: (e, env) => {
      const sc = env.get().scene;
      if (!sc) return;
      const ent = sc.entities.find((x) => x.id === e.id.id);
      if (!ent) return; // entité introuvable → no-op
      // Un navire posé emporte ce qui est à son bord (`porterLeNavire`) ; ce qu'une autre entité porte la suit, et ce
      // qui ne tient plus sur elle (une autre couche) retombe au sol.
      if (e.to && estEntiteDeNavire(ent, env.get().catalogue)) porterLeNavire(env.get, env.set, ent.id, { pos: { x: e.to.x, y: e.to.y }, facing: ent.facing });
      else if (e.to) {
        env.set({ scene: montrerLEntite(deplacerLEntite(sc, e.id.id, e.to, env.get().catalogue), e.id.id) });
      }
      if (e.cache) env.set({ scene: cacherLEntite(sc, e.id.id) });
      if (e.remove) removeEntity(env.get, env.set, e.id.id); // APRÈS le repositionnement (fuite-puis-disparition)
    },
  },
  retirerGabarit: {
    group: 'Narration', label: libelleEffet('retirerGabarit'), icon: 'interface/retirer',
    make: (cat) => ({ type: 'retirerGabarit', entite: { id: '' }, gabarit: { id: gabaritSeme(cat) } }),
    refusDOuverture: (e, s) => (s.scene?.entities.some((x) => x.id === e.entite.id) ? null : { motif: 'entiteAbsente', id: e.entite.id }),
    apply: (e, env) => retirerLeGabarit(env.get, env.set, e.entite.id, e.gabarit.id),
  },
  engagerAGages: {
    group: 'Récompenses', label: libelleEffet('engagerAGages'), icon: 'interface/ajouter',
    make: (cat) => ({ type: 'engagerAGages', personne: personneSemee(cat) }),
    tientLeFlow: true,
    refusDOuverture: (e, s, porteurId) => {
      const cat = catalogueDu(s);
      const { personne } = e, compagnie = compagnieDeLEngage(s, e, porteurId);
      if (personne !== 'expert' && 'entite' in personne) {
        const ent = s.scene?.entities.find((x) => x.id === personne.entite.id);
        const engagement = ent && engagementDuPersonnage(ent, cat);
        return engagement ? refusDeRecruter(s, engagement, compagnie, auxConditionsDe(personne)) : { motif: 'entiteAbsente', id: personne.entite.id };
      }
      if (personne !== 'expert') return refusDeRecruter(s, engagementDeLaPersonne(personne, cat), compagnie, auxConditionsDe(personne));
      const preneur = porteurId === undefined ? undefined : membreParId(s, porteurId);
      if (!preneur) return { motif: 'aucuneCible' };
      return preneur.expertConnu ? refusDeRecruter(s, engagementDeLExpert(preneur.expertConnu, cat), compagnie, A_GAGES) : { motif: 'sansExpert', qui: nomDe(preneur) };
    },
    apply: (e, env) => {
      const refus = EFFETS_DU_RECIT.engagerAGages.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const { catalogue } = env.get(), compagnie = compagnieDeLEngage(env.get(), e, env.porteurId);
      if (e.personne === 'expert') return engagerLExpert(env.get, env.set, garanti(env.porteurId, e.type, 'preneur'), compagnie);
      const { personne } = e;
      if ('entite' in personne) {
        const { id } = personne.entite;
        const engagement = engagementDuPersonnage(garanti(env.get().scene?.entities.find((x) => x.id === id), id, e.type), catalogue, personne.nom);
        const connus = new Set(env.get().party.map((h) => h.id));
        if (!engagement || !recruterLeHeros(env.get, env.set, engagement, compagnie, auxConditionsDe(personne))) return;
        removeEntity(env.get, env.set, id);
        // La personne engagée finit sa conversation sous l'identité du héros qu'elle est devenue.
        const [heros] = env.get().party.filter((h) => !connus.has(h.id));
        const { dialogue } = env.get();
        if (heros && dialogue?.speakerId === id) env.set({ dialogue: { ...dialogue, speakerId: heros.id } });
        return;
      }
      if (!recruterLeHeros(env.get, env.set, engagementDeLaPersonne(personne, catalogue), compagnie, auxConditionsDe(personne)) || !e.lieu) return;
      const { lieu, etablissement } = refDeLieuDe(e.lieu);
      ecrireLaCarte(env.get, env.set, (carte) => {
        const place = placeById(carte, lieu);
        const quitte = place?.services?.find((sv) => sv.id === etablissement);
        return place && quitte ? majLieu(carte, lieu, etablissementEcrit(place, avecLeDepart(quitte, personne, catalogue))) : carte;
      });
    },
    refs: (e, { catalogue = catalogueDuProcessus() }) => {
      if (e.personne === 'expert' || 'entite' in e.personne) return [];
      const refus = refusDeLaFiche(engagementDeLaPersonne(e.personne, catalogue).fiche, catalogue);
      return refus ? [{ level: 'error', message: `Engager à gages « ${e.personne.profil.id} » : ${humanizeRefus(refus, catalogue)}` }] : [];
    },
  },
  engendrer: {
    group: 'Narration', label: libelleEffet('engendrer'), icon: 'navigation/des',
    make: (cat) => {
      const id = premierOffert(collectionDuCatalogue('generateurs', cat), 'Générateur semé par un effet neuf');
      return { type: 'engendrer', generateur: { id }, ...(entreeDe('generateurs', id, cat)?.sortie.genre === 'pnj' ? { entityId: { id: '' } } : {}) };
    },
    refusDOuverture: (e, s) => refusDEngendrer(s, e),
    apply: (e, env) => {
      const refus = refusDEngendrer(env.get(), e);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      engendrer(env.get, env.set, e, env.porteurId);
    },
  },
  intriguer: {
    group: 'Narration', label: libelleEffet('intriguer'), icon: 'journal/dialogue',
    make: (cat) => ({ type: 'intriguer', acte: { id: premierOffert(collectionDuCatalogue('methodesDIntrigue', cat).flatMap((m) => m.actes), 'Acte d’intrigue semé par un effet neuf') } }),
    refusDOuverture: (e, s, porteurId) => refusDIntriguer(s, e, porteurId),
    apply: (e, env) => intriguer(env.get, env.set, e, env.porteurId),
  },
  playSfx: {
    group: 'Narration', label: libelleEffet('playSfx'), icon: 'son/volume',
    make: () => ({ type: 'playSfx', id: '' }),
    refusDOuverture: sansRefus,
    // Le son est un ÉVÉNEMENT (`EVT.SFX`) que l'hôte joue (`state/audioWiring`). Coop : `applyEffects`
    // tourne côté HÔTE, le son ponctuel scripté ne sonne donc que chez lui.
    apply: (e) => { bus.emit(EVT.SFX, { id: e.id }); },
  },

  // ── Récompenses ────────────────────────────────────────────────────────
  giveTrapping: {
    group: 'Récompenses', label: libelleEffet('giveTrapping'), icon: 'objet/divers',
    make: () => ({ type: 'giveTrapping', custom: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => donnerLObjet(e, env, e.heroId),
  },
  givePossession: {
    group: 'Récompenses', label: libelleEffet('givePossession'), icon: 'objet/divers',
    make: (cat) => ({ type: 'givePossession', nature: 'bete', possession: { id: creatureSemee(cat), type: 'creature' } }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId) ?? (e.auLieu && positionDuGroupe(s) === null ? { motif: 'horsDesLieux' } : null),
    apply: (e, env) => {
      const owner = env.hero(e.heroId ?? env.porteurId);
      if (!owner) return;
      const tirage = tirageDuDon(e);
      if (tirage) {
        return pousserUnDeDuMonde(env.get, env.set, 'possessionDe', tirage, env.porteurId ?? owner.id, {
          possessionATirer: flowFromEffects([e]), flowPorteur: porteurDeLEnv(env) ?? { heroId: owner.id },
          ...(env.label !== undefined ? { flowLabel: env.label } : {}),
        });
      }
      // La possession au choix se résout à la composition de l'Activité (`flowDeLActivite`).
      const r = garanti(e.possession, 'givePossession', 'possession résolue avant la pose (`flowDeLActivite`)');
      // Le `type` de la référence choisit la variante : un véhicule ou un navire, ou le vivant (`LivingRef`) de sa nature.
      const ici = positionDuGroupe(env.get());
      const location: PossessionLocation = e.auLieu && ici ? { kind: 'au-lieu', ref: { lieu: ici.lieu } } : { kind: 'avec-son-proprietaire' };
      const commun = { ownerId: owner.id, location, items: [] };
      const nature = e.nature === 'serviteur' ? 'serviteur' : 'bete';
      const input = ((): PossessionInput => {
        if ('custom' in r) return { nature, ref: r, ...commun };
        switch (r.type) {
          case 'vehicle': return possessionNeuve(r, commun, env.get().gameTime, env.get().catalogue);
          case 'creature':
            return { nature, ref: { id: r.id }, ...(e.jeune && nature === 'bete' ? { jeune: true as const } : {}), ...commun };
        }
      })();
      const uid = ajouterLaPossession(env.get, env.set, input);
      const nom = possessionLabel({ ...input, uid } as Possession, env.get().catalogue);
      env.get().ecrireAuJournal(entreeDeFait(owner, faitDePossession(owner, { possession: { id: uid, nom } }, 1)), env.porteurId);
    },
    // La bête ou le serviteur donné est une RÉFÉRENCE : sa fiche (monture de combat, `spawnEnemy`) s'y lit (#1882).
    refs: (e, ctx) => (e.parmi ?? [e.possession]).flatMap((r): ReturnType<NonNullable<EffectHandler['refs']>> => {
      if (!r || 'custom' in r) return [];
      switch (r.type) {
        case 'creature':
          return entreeDe('creatures', r.id, catalogueDu(ctx)) ? [] : [{ level: 'error', message: `Possession → créature inexistante « ${r.id || '(aucune)'} »` }];
        case 'vehicle':
          return entreeDe('vehicles', r.id, catalogueDu(ctx)) ? [] : [{ level: 'error', message: `Possession → véhicule inexistant « ${r.id || '(aucun)'} »` }];
      }
    }),
  },
  learnSpell: {
    group: 'Récompenses', label: libelleEffet('learnSpell'), icon: 'magie/puissance',
    make: () => ({ type: 'learnSpell', spell: { id: '' }, heroId: '' }),
    refusDOuverture: (e, s, porteurId) => { const a = apprentiDuSort(s, porteurId, e); return a && 'refus' in a ? a.refus : null; },
    apply: (e, env) => {
      // LDB 46 l.14-20, #1702, #2312.
      const a = apprentiDuSort(env.get(), env.porteurId, e);
      if (!a) return;
      if ('refus' in a) return void env.get().ecrireAuJournal(entreeDeRefus(a.refus), env.porteurId);
      const { sp, who } = a;
      env.mutateHero(who.id, (h) => { const apprenti = { ...h }; retenirLeSort(apprenti, sp, undefined, env.get().catalogue); return apprenti; });
      env.get().ecrireAuJournal(entreeDeFait(who, faitDAcquis(who, { quoi: 'sort', sort: { id: sp.id } }, false)), env.porteurId);
    },
  },
  sessionEnd: {
    group: 'Récompenses', label: libelleEffet('sessionEnd'), icon: 'journal/detail',
    make: () => ({ type: 'sessionEnd' }),
    refusDOuverture: sansRefus,
    // La fin de séance est celle du porteur du Flow (`porteurDuFlow`) : seule la partie en a une. MyEdO/game#7093
    apply: (_e, env) => { if (porteurDuFlow(env.get(), env.porteurId) === undefined) terminerLaSeance(env.get, env.set); },
  },
  openCharacterCreator: {
    group: 'Récompenses', label: libelleEffet('openCharacterCreator'), icon: 'interface/ajouter',
    make: () => ({ type: 'openCharacterCreator' }),
    refusDOuverture: sansRefus,
    apply: () => { bus.emit(EVT.HEROS_A_CREER); }, // l'hôte ouvre son assistant de création, nouveau héros
  },
  restoreFortune: {
    group: 'Récompenses', label: libelleEffet('restoreFortune'), icon: 'ressource/chance',
    make: () => ({ type: 'restoreFortune' }),
    refusDOuverture: sansRefus,
    apply: (_e, env) => {
      // LDB 17 l.41 ; CRB 076 l.73
      const { catalogue } = env.get();
      const source = { libelle: libelleEffet('restoreFortune') };
      const membres = membresDeLaCompagnieDuGroupe(env.get());
      const faits = membres.flatMap((h) => {
        const { fait } = restoreFortune(h, catalogue);
        return fait ? [entreeDeFait(h, fait, source)] : [];
      });
      env.set((s: Jeu) => ecrireActeur(s, membres.map((h) => h.id), (h) => restoreFortune(h, catalogue).heros));
      env.get().ecrireAuJournal(faits, env.porteurId);
    },
  },
  grantFavor: {
    group: 'Récompenses', label: libelleEffet('grantFavor'), icon: 'interface/balance',
    make: () => ({ type: 'grantFavor', niveau: 'mineure', owedTo: '', desc: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansCible(ciblesDuFlow(s, porteurId, 'heros', e.heroId)),
    apply: (e, env) => {
      // Faveur de départ de campagne ou octroi narratif (#509) — cible : héros désigné, sinon le
      // premier héros vivant (`env.targets` : même défaut que les autres Effets `heros`).
      const hero = env.targets('heros', e.heroId)[0];
      if (hero) env.get().accorderLaFaveur(hero.id, e.niveau, e.owedTo, garanti(e.desc, e.owedTo, 'texte de la Faveur matérialisé'), 'due');
    },
  },

  leverLaRuine: {
    group: 'Navigation', label: libelleEffet('leverLaRuine'), icon: 'scenario/siege',
    make: () => ({ type: 'leverLaRuine', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().ecrireAuJournal(leverAuLieu(env.get, env.set, 'ruinesAnnoncees', e.lieu.id), env.porteurId); },
  },

  leverLeBlocus: {
    group: 'Navigation', label: libelleEffet('leverLeBlocus'), icon: 'voyage/ancre',
    make: () => ({ type: 'leverLeBlocus', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().ecrireAuJournal(leverAuLieu(env.get, env.set, 'blocus', e.lieu.id), env.porteurId); },
  },

  changerLeCoffre: {
    group: 'Récompenses', label: libelleEffet('changerLeCoffre'), icon: 'ressource/bourse',
    make: (cat) => ({ type: 'changerLeCoffre', objet: { id: premierOffert(collectionDuCatalogue('trappings', cat), 'Objet semé par un effet neuf') }, count: 1 }),
    refusDOuverture: (e, s, porteurId) => (e.count < 0 ? refusDePuiserAuCoffre(s, compagnieDuPorteur(s, porteurId), e.objet.id, -e.count) : null),
    apply: (e, env) => {
      const refus = EFFETS_DU_RECIT.changerLeCoffre.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const compagnie = compagnieDuPorteur(env.get(), env.porteurId);
      changerLeCoffre(env.set, compagnie, e.objet.id, e.count);
      direLeCoffre(env.get, compagnie, e.objet.id, e.count);
    },
  },

  franchirLaGarde: {
    group: 'Navigation', label: libelleEffet('franchirLaGarde'), icon: 'action/attaquer',
    make: (cat) => ({ type: 'franchirLaGarde', activite: { id: gardeSemee(cat) } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().franchirLaGarde(e.activite.id); },
  },
};
