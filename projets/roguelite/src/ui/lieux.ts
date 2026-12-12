/**
 * Les deux lieux où l'on se tient, au gabarit commun (`./ecran`, classe `lieu`) posé sur leur décor : le hameau (son
 * panorama et ses enseignes) et l'expédition (le plateau de son terrain, le groupe debout). Le cartouche, la route, la salle,
 * les sacs et le socle de la compagnie sont aux rectangles des maquettes, les mêmes que ceux des services et de la
 * fiche : rien ne saute d'un écran à l'autre. Un service ouvert se pose en panneau sur le hameau, une fiche couvre le
 * lieu ; un carton (récit d'une salle, Recommencer) n'y laisse que le cartouche et le socle.
 */
import { avecSigne } from '../../../../src/lib/avecSigne';
import * as J from '../jeu';
import {
  arena,
  avecLaLisiere,
  sceneEnJeu,
  deElide,
  ficheDuSort,
  formatMoney,
  nomDeCreature,
  nomDeMaladie,
  partiesDuTest,
  refusDuMontant,
  saitSoigner,
  voiesTentables,
  type Epreuve,
  type IconId,
} from '../noyau';
import { fondDeGroupe } from '../../../../hotes/pions/fondDeGroupe';
import { apparenceDuCombattant, terrainDeLaScene } from '../../../../src/hote/projection';
import { ANCRES, HAUTEUR, LARGEUR, sceneDuHameau } from '../../../../hotes/pions/panoramaDuHameau';
import { cadresDuHameau, cadresDuVoyage, expedition, hameau, titreDuLieu, type ActionDuSac } from '../../../../hotes/pions/lieuxDAventure';
import {
  choixDAventure,
  confirmationDeReprise,
  epreuveEnPieces,
  gestesDuRecit,
  recitEnLignes,
  reglagesDAventure,
} from '../../../../hotes/pions/recitDAventure';
import type { Vignette } from '../../../../hotes/pions/vignettesDAventure';
import { VIGNETTE_DE_SALLE } from '../vignettes';
import { carton, ecran, TAILLES, tailleChoisie, type Socle, type Taille } from './ecran';
import { busteDuHeros, casesDuSac, herosEnLigne } from './pieces';
import type { PanneauDeService } from './services';

/** Les cases jouables du fond de l'expédition. */
const FOND = { w: 7, h: 4 };

/** Le fond de l'expédition vers la destination `d` : une arène de son terrain entourée de sa lisière semée (`sceneEnJeu`), toute en vue
 *  (`terrainDeLaScene`), sur son hors-carte, où se tiennent les figurines des `heros` ; mis à l'échelle par `ajusterLeFond`. */
export function fondDeLExpedition(d: J.Destination, heros: J.Heros[]): string {
  const terrain = terrainDeLaScene(sceneEnJeu(avecLaLisiere({ ...arena({ id: `fond-${d.id}`, label: d.nom, ...FOND, terrain: d.terrain }), ambientLight: d.lumiere }, d.lisiere)));
  return fondDeGroupe(terrain, heros.map((h, i) => ({
    x: 2 + (i % 2) * 2, y: i, apparence: apparenceDuCombattant(h.c), gisant: !J.valide(h),
  })));
}

const VICTOIRE = 'L’Autel du Chaos est tombé';
const trophees = (n: number) => `${n} trophée${n > 1 ? 's' : ''}`;

function enseigne(e: J.PartieDuRoguelite, b: J.Etablissement) {
  const [x, y] = ANCRES[b.id];
  const suivant = J.palierSuivant(e, b.id);
  const peutBatir = !!suivant && !refusDuMontant(e.etat, J.enCouronnes(suivant.cout), 'compagnie') && e.trophees >= suivant.trophees;
  const ruine = J.enRuine(e.niveaux, b.id);
  const etape = etablissementDeQuete(e) === b.id ? J.etapeCourante(e)! : null;
  return {
    id: b.id, x, y, nom: b.nom, role: b.role, icone: b.icone, ruine, etape: etape?.titre, peutBatir,
    soins: b.id === 'hospice' && !ruine && e.roster.some(J.aSoigner),
  };
}

/** L'établissement où mène l'étape en cours de la quête : le départ se prépare au Cartographe. */
const etablissementDeQuete = (e: J.PartieDuRoguelite): J.IdEtablissement | undefined => {
  const mene = J.etapeCourante(e)?.mene;
  return mene === 'depart' ? 'cartographe' : mene;
};

/** La quête en cours, au cadre de la note : son nom au ruban, puis son étape en cours (`J.etapeCourante`), son titre,
 *  sa consigne et, au hameau, le geste qui ouvre son écran ; l'Autel tombé, plus rien n'attend. */
function noteDeQuete(e: J.PartieDuRoguelite) {
  const q = J.etapeCourante(e);
  if (!q) return;
  const destination = e.expedition || !q.mene ? undefined
    : q.mene === 'depart' ? { geste: 'ouvrir-depart' } : { geste: 'batiment', id: q.mene };
  return { quete: q.quete, titre: q.titre, consigne: q.consigne, destination };
}

function maitres(e: J.PartieDuRoguelite) {
  const purgees = J.DESTINATIONS.filter((d) => e.bossVaincus.includes(d.id)).map((d) => d.nom);
  return {
    nom: J.victoireFinale(e) ? VICTOIRE : 'Maîtres vaincus',
    bulle: purgees.length ? `Purgées : ${purgees.join(', ')}` : 'Aucune route purgée',
    pleins: purgees.length, total: J.DESTINATIONS.length,
  };
}

/** Le hameau : son panorama et ses enseignes, et par-dessus sa scène (cartouche, dernier récit, départ, coins,
 *  socle). Un bâtiment ouvert s'y pose en grand au-dessus du socle ; une fiche le couvre ; un carton n'y laisse que
 *  le cartouche et le socle. */
export function ecranDuHameau(e: J.PartieDuRoguelite, fiche: string, service: PanneauDeService | null, carte: string): string {
  const titre = titreDuLieu('scenario/hameau', 'Grisefosse', `Hameau du Reikland · jour ${e.jour}`);
  const socleDuHameau = { heros: e.roster, geste: 'heros', choisi: () => false, progresse: (h: J.Heros) => J.peutProgresser(e, h) };
  const scene = (!carte && fiche) || ecran({
    nom: 'Grisefosse', classe: 'lieu',
    cadres: carte ? titre + carte : service ? service.cadre : cadresDuHameau(titre, {
      ressources: [formatMoney(J.bourseDe(e.roster)), trophees(e.trophees)],
      objectif: maitres(e), etape: noteDeQuete(e), journal: e.journal[0]?.replace(/^Jour \d+ — /, '') ?? '',
      action: J.compagnieEpuisee(e)
        ? { libelle: 'Attendre une semaine', geste: 'attendre', icone: 'interface/attendre', titre: 'Personne n’est en état de partir : seuls ceux logés à l’auberge ou à l’hospice se reposent.' }
        : { libelle: 'Partir', geste: 'ouvrir-depart', icone: 'scenario/voyage', appel: true },
    }),
    socle: !carte && service ? service.socle : socleDuHameau,
    vide: 'La compagnie est vide. Engagez des voyageurs à l’auberge relais : ils s’engagent sans frais.',
  });
  return hameau({
    dessin: sceneDuHameau('Le hameau de Grisefosse', e.niveaux, (id) => J.enRuine(e.niveaux, id)), largeur: LARGEUR, hauteur: HAUTEUR, scene,
    enseignes: fiche || carte || service ? [] : J.ETABLISSEMENTS.map((b) => enseigne(e, b)),
    victoire: J.victoireFinale(e) ? VICTOIRE : undefined,
  });
}

export const NOM_DE_SALLE: Record<J.TypeDeSalle, string> = {
  combat: 'Embuscade', elite: 'Élite', camp: 'Camp', tresor: 'Cache', rencontre: 'Rencontre', autel: 'Autel', puits: 'Puits', blesse: 'Blessé', boss: 'Maître',
};
export const PICTO_DE_SALLE: Record<J.TypeDeSalle, IconId> = {
  combat: 'action/attaquer', elite: 'action/se-defendre', camp: 'repos/campement', tresor: 'scenario/tresor', rencontre: 'interface/balance', autel: 'journal/mort',
  puits: 'scenario/puits', blesse: 'journal/soin', boss: 'scenario/maitre',
};
/** Les gestes d'un héros entre deux salles, en cases de son sac : chaque objet, qu'un clic utilise ; la Bénédiction de
 *  Guérison d'un Béni, une fois par expédition, sur le plus blessé ; « Se relever » d'un héros À Terre (`J.aTerre`), au
 *  prix d'un point de Détermination (LDB 17 l.61) ; la Guérison de qui sait la tenter, dont le blessé
 *  se choisit au socle (`choix`, un second clic y renonce). */
function sacsDuGroupe(e: J.PartieDuRoguelite, groupe: J.Heros[], choix: ChoixDeSalle | null) {
  const plusBlesse = groupe.filter((x) => !x.c.dead).sort((a, b) => a.c.wounds.current / a.c.wounds.max - b.c.wounds.current / b.c.wounds.max)[0];
  const f = ficheDuSort('benediction-de-guerison');
  return groupe.map((h) => {
    const actions: ActionDuSac[] = [];
    if ((h.c.spells ?? []).includes('benediction-de-guerison')) actions.push({
      icone: 'journal/soin', nom: f.label, apercu: { nom: f.label, nature: f.nature, texte: f.texte },
      geste: plusBlesse ? { action: 'prier', id: h.c.id, cible: plusBlesse.c.id } : undefined,
      refus: !J.peutPrier(e, h) ? 'Déjà priée pendant cette expédition, ou le Béni est hors de combat.' : !plusBlesse || plusBlesse.c.wounds.current >= plusBlesse.c.wounds.max ? 'Personne n’est blessé.' : null,
    });
    if (saitSoigner(h.c)) {
      const visee = J.viseeDuSoigneur(e, h);
      actions.push({
        icone: 'journal/soin', nom: J.SOIN_EN_ROUTE.libelle,
        apercu: { nom: J.SOIN_EN_ROUTE.libelle, nature: 'Test de Guérison', texte: visee ? `${visee.chances} % au mieux` : '' },
        geste: { action: 'soigneur', id: h.c.id, choisi: choix?.action === 'soigner' && choix.soigneur === h.c.id },
        refus: J.refusDuSoigneur(e, h),
      });
    }
    if (J.aTerre(h)) actions.push({
      icone: 'action/se-relever', nom: 'Se relever', apercu: { nom: 'Se relever', nature: 'Détermination −1', texte: '' },
      geste: { action: 'relever', id: h.c.id }, refus: J.refusDeSeRelever(h),
    });
    return { porteur: herosEnLigne(h), objets: casesDuSac(e, h, true), actions };
  });
}

/** Ce que coûte l'échec d'une épreuve, dit par les ops de sa branche d'échec : les Blessures qu'elle inflige, la
 *  Corruption et la maladie auxquelles elle expose ; `undefined` si elle ne coûte rien. */
function risqueDeLEchec(ep: Epreuve): string | undefined {
  const f = ep.flux.echec;
  const ops = f?.kind === 'effet' && f.effet.type === 'ops' ? f.effet.ops : [];
  const blessures = ops.reduce((n, o) => n + (o.op === 'wounds' && typeof o.amount === 'number' ? o.amount : 0), 0);
  const risques = [...(blessures ? [`−${blessures} Blessures`] : []),
    ...ops.flatMap((o) => (o.op === 'corruptionExposure' ? ['Corruption'] : o.op === 'exposeDisease' ? [nomDeMaladie(o.disease.id)] : []))];
  return risques.length ? `Raté : ${risques.join(', ')}` : undefined;
}

const PICTO_D_ACTION: Record<J.ActionDeSalle, IconId> = {
  fouiller: 'interface/oeil', desarmer: 'scenario/piege', parlementer: 'interface/balance', intimider: 'drapeau/peur', purifier: 'foi/priere',
  piller: 'ressource/bourse', descendre: 'scenario/voyage', sonder: 'interface/oeil', panser: 'journal/soin', questionner: 'interface/balance',
  passer: 'scenario/voyage', reposer: 'navigation/repos',
};

/** Ce qui attend son héros au socle : l'action à jet de la salle ouverte, puis, son `heros` choisi, la voie qu'il
 *  tente parmi celles qu'il peut tenter (`J.voiesTentables`) ; ou le blessé du soin de Guérison d'un soigneur entre
 *  deux salles. */
export type ChoixDeSalle = { action: J.IdActionAJet; heros?: string } | { action: 'soigner'; soigneur: string };

/** Une action de la salle ouverte, en pièce : son Test (rubrique, Difficulté), ce que rapporte sa réussite et ce que
 *  coûte son échec ; `savent` : combien du groupe peuvent la tenter, absent pour une action sans héros. */
interface Offre { id: J.ActionDeSalle; libelle: string; rub: string; difficulte?: string; gain?: string; icone?: IconId; risque?: string; savent?: number }

/** La salle à choix ouverte : son titre, son annonce et ses offres. */
function offresDeLaSalle(e: J.PartieDuRoguelite): { titre: string; annonce: string; offres: Offre[] } {
  const x = e.expedition!;
  const groupe = J.herosDuGroupe(e);
  const type = x.salles[x.index].type;
  if (type === 'camp') return { titre: J.CAMP.titre, annonce: J.CAMP.annonce, offres: [{ id: 'reposer', libelle: J.CAMP.reposer.libelle, rub: 'Sans Test', gain: J.CAMP.reposer.issue }] };
  const s = J.EPREUVES[type as J.SalleAJet];
  const d = J.destinationCourante(e)!;
  const offre = (id: J.IdActionAJet): Offre => {
    const a = J.ACTIONS_A_JET[id];
    const { competence, difficulte } = partiesDuTest(a.epreuve.flux);
    const c = a.consequence;
    const risque = c?.type === 'combat' ? 'Raté : un combat' : c?.type === 'bourse' ? `Raté −${formatMoney(J.enCouronnes(Math.round(c.part * d.or)))} au plus` : risqueDeLEchec(a.epreuve);
    return { id, libelle: a.libelle, rub: `Test ${deElide(competence)}`, difficulte, gain: s.gain.libelle, icone: 'ressource/bourse', risque, savent: groupe.filter((h) => !J.refusDAction(h, id)).length };
  };
  return { titre: s.titre, annonce: s.annonce, offres: [
    ...(Object.keys(s.actions) as J.IdActionAJet[]).map(offre),
    { id: 'passer', libelle: s.passer.libelle, rub: 'Sans Test', gain: s.passer.issue.replace(/^./, (c) => c.toUpperCase()) },
  ] };
}

/** La salle à choix ouverte, en carton : son annonce, puis une pièce par action, qui est son geste — son Test
 *  (Compétence, Difficulté), ce que rapporte sa réussite et ce que coûte son échec ; combien du groupe savent la
 *  tenter, en bulle, que le socle détaille héros par héros ; `choix` : l'action qui attend son héros au socle. */
function salleAChoixEnCarton(e: J.PartieDuRoguelite, choix: ChoixDeSalle | null): string {
  const x = e.expedition!;
  const type = x.salles[x.index].type;
  const groupe = J.herosDuGroupe(e);
  const { titre, annonce, offres } = offresDeLaSalle(e);
  const quiPeut = (savent: number) => (savent === groupe.length ? 'Tous savent le tenter' : savent ? `${savent} sur ${groupe.length} sait le tenter`.replace(/^([2-9].*) sait/, '$1 savent') : 'Personne ne sait le tenter');
  return carton({
    ruban: NOM_DE_SALLE[type], vignette: VIGNETTE_DE_SALLE[type], titre, surTitre: routeDeLaSalle(e),
    ...choixDAventure(annonce, offres.map((o) => ({
      ...o, pictogramme: PICTO_D_ACTION[o.id],
      disponibilite: o.savent === undefined ? undefined : { bulle: quiPeut(o.savent), possible: o.savent > 0 },
    })), choix?.action),
  });
}

/** Ce que le socle demande pour le `choix` en attente : qui tente l'action, chaque carte disant ce que son héros y
 *  viserait (`viseeDAction`), puis par quelle voie le héros choisi la tente, une carte par voie (`Socle.voies`) ; ou
 *  qui reçoit le soin du soigneur, chaque carte fermée disant son refus. */
function socleDuChoix(e: J.PartieDuRoguelite, groupe: J.Heros[], choix: ChoixDeSalle): Socle {
  if (choix.action === 'soigner') {
    const soigneur = groupe.find((h) => h.c.id === choix.soigneur)!;
    return { heros: groupe, geste: 'tenter', choisi: (h) => h.c.id === soigneur.c.id, refus: (h) => J.refusDuPatient(soigneur, h, e), consigne: J.SOIN_EN_ROUTE.patient };
  }
  const id = choix.action;
  const h = groupe.find((g) => g.c.id === choix.heros);
  if (h) {
    const voies = voiesTentables(h.c, J.ACTIONS_A_JET[id].epreuve.flux).map((v) => J.viseeDAction(e, h, id, v));
    return { heros: [h], geste: 'voie', choisi: () => false, voies, consigne: `${h.c.label} : quelle Compétence tenter ?` };
  }
  return { heros: groupe, geste: 'tenter', choisi: () => false, refus: (h) => J.refusDAction(h, id), visee: (h) => J.viseeDAction(e, h, id), consigne: J.ACTIONS_A_JET[id].question };
}

/** La salle où le groupe se trouve, sur la route de l'expédition : « destination · salle N sur M ». */
export function routeDeLaSalle(e: J.PartieDuRoguelite): string {
  const x = e.expedition!;
  return `${J.destinationCourante(e)!.nom} · salle ${x.index + 1} sur ${x.salles.length}`;
}

/** L'expédition : le fond de son terrain, et par-dessus sa scène (cartouche, sacs, salle, route, socle du groupe). Une
 *  salle à choix ouverte s'y pose en carton (`salleAChoixEnCarton`) ; sinon le panneau `service` ouvert (la
 *  chronique) s'y pose sur la salle, le socle restant au groupe. Tant qu'aucune action n'est prise, le socle
 *  ouvre les fiches ; puis il demande qui tente l'action `choix`, ou qui reçoit le soin (`socleDuChoix`), chaque carte fermée disant
 *  pourquoi elle l'est. `relire` : le récit de la dernière salle se rouvre, son combat compris. */
export function ecranDeLExpedition(e: J.PartieDuRoguelite, fiche: string, service: PanneauDeService | null, recit: string, choix: ChoixDeSalle | null, relire = false): string {
  const x = e.expedition!;
  const d = J.destinationCourante(e)!;
  const salle = x.salles[x.index];
  const groupe = J.herosDuGroupe(e);
  const valides = groupe.filter(J.valide).length;
  const aChoisir = !recit && J.salleAChoisir(e);
  const carte = aChoisir ? salleAChoixEnCarton(e, choix) : recit;
  const socle: Socle = recit || !choix ? { heros: groupe, geste: 'heros', choisi: () => false } : socleDuChoix(e, groupe, choix);
  const annonce = salle.ennemis.length ? `Devant : ${salle.ennemis.map(nomDeCreature).join(', ')}.`
    : salle.type === 'camp' ? J.CAMP.annonce : J.EPREUVES[salle.type as J.SalleAJet].annonce;
  const appel = salle.type === 'boss' ? 'Affronter le maître' : salle.ennemis.length ? 'Engager le combat' : salle.type === 'camp' ? 'Camper' : 'Approcher';

  const titre = titreDuLieu('scenario/voyage', d.nom, `Salle ${x.index + 1} sur ${x.salles.length} · jour ${e.jour}`);
  const scene = (!recit && fiche) || ecran({
    nom: d.nom, classe: 'lieu',
    cadres: carte ? titre + carte : service ? service.cadre : cadresDuVoyage(titre, {
      sacs: sacsDuGroupe(e, groupe, choix), annonce, appel, relire, etape: noteDeQuete(e),
      ressources: [formatMoney(J.gainDeLExpedition(e)), trophees(J.tropheesDeLExpedition(e)), `${x.px} PX chacun`],
      avertissement: valides && valides < groupe.length ? `${groupe.length - valides} héros hors de combat ne se battront pas tant qu’ils n’auront pas récupéré.` : undefined,
      refus: valides ? undefined : 'Tout le groupe est hors de combat.',
      index: x.index, salles: x.salles.map((s) => ({ nom: NOM_DE_SALLE[s.type], icone: PICTO_DE_SALLE[s.type], faite: s.faite })),
    }),
    socle,
    vide: 'Personne.',
  });
  return expedition(fondDeLExpedition(d, groupe), scene);
}

function bilanDeLEpreuve(x: J.EpreuveDuRecit, heros: readonly J.Heros[]): string {
  return epreuveEnPieces({
    dr: avecSigne(x.dr), nom: x.nom, test: `Test ${deElide(x.competence)}`, reussite: x.reussite, difficulte: x.difficulte, dit: x.dit,
    victimes: x.victimes.map((v) => {
      const h = heros.find((g) => g.c.id === v.id);
      return {
        nom: v.nom, buste: h ? busteDuHeros(h) : undefined, blessures: v.blessures, corruption: v.corruption,
        marques: [...v.maladies, ...v.mutations],
      };
    }),
    bourse: x.or ? { nom: x.or > 0 ? x.bourse : 'Perdu', somme: avecSigne(x.or, (v) => formatMoney(J.enCouronnes(v))) } : undefined,
  });
}

/** Le récit d'une salle franchie, ou du retour, en carton : une épreuve en pièces (`heros` : le groupe, qui lui donne
 *  ses portraits), tout autre récit en lignes ; la défaite colore sa première ligne. L'épreuve qui tourne au combat
 *  n'offre que « Combattre », qui le livre (`avancer`). */
export function recitEnCarton(r: J.RecitDeSalle, o: { ruban: string; vignette: Vignette; surTitre: string }, heros: readonly J.Heros[]): string {
  return carton({
    ruban: o.ruban, vignette: o.vignette, titre: r.titre, surTitre: o.surTitre,
    texte: r.epreuve ? bilanDeLEpreuve(r.epreuve, heros) : recitEnLignes(r.lignes, r.fin),
    gestes: gestesDuRecit({ engager: r.combatAVenir ? PICTO_DE_SALLE.combat : undefined, revoir: !!r.combat }),
  });
}

/** Les réglages : la taille de l'interface, le son (`dessinerLeSon`), passer le tutoriel s'il court, et Recommencer. */
export function reglagesEnCarton(e: J.PartieDuRoguelite): string {
  const noms: Record<Taille, string> = { petite: 'Petite', moyenne: 'Moyenne', grande: 'Grande' };
  const actuelle = tailleChoisie();
  return carton({
    ruban: 'Réglages', vignette: 'reglages', titre: 'Réglages', surTitre: 'Grisefosse',
    ...reglagesDAventure((Object.keys(TAILLES) as Taille[]).map((cle) => ({ cle, nom: noms[cle], active: cle === actuelle })), J.tutorielEnCours(e)),
  });
}

/** Recommencer : la partie effacée, ou gardée. */
export function recommencerEnCarton(): string {
  return carton({
    ruban: 'Recommencer', titre: 'Recommencer ?', surTitre: 'Grisefosse',
    vignette: 'recommencer',
    ...confirmationDeReprise('Le hameau et la compagnie seront effacés.'),
  });
}
