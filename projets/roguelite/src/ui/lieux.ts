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
import { figurine } from '../../../../hotes/pions/figures';
import { apparenceDuCombattant, terrainDeLaScene } from '../../../../src/hote/projection';
import { dessinerLePlateau, ECHELLE_DES_FIGURINES, placeDuPion } from '../../../../hotes/pions/plateau';
import { ANCRES, HAUTEUR, LARGEUR, sceneDuHameau } from '../hameau';
import { actionDeCoin, caseObjet, esc, jauge, medaillon, picto, plaque, portrait, rond } from '../../../../hotes/kit/kit';
import { glose, nom } from '../../../../hotes/kit/textes';
import { rangDePas } from '../../../../hotes/kit/marques';
import type { Vignette } from '../vignettes';
import { CADRES, cadreA, cartoucheAuTitre, place } from '../../../../hotes/kit/ecran';
import { CADRES_DE_L_HOTE, carton, ecran, TAILLES, tailleChoisie, type Socle, type Taille } from './ecran';
import { dessinerLeSon } from '../../../../hotes/pions/son';
import { busteDuHeros, casesDuSac, herosEnLigne, icone } from './pieces';
import type { PanneauDeService } from './services';

/** Les cases jouables du fond de l'expédition. */
const FOND = { w: 7, h: 4 };

/** Le fond de l'expédition vers la destination `d` : une arène de son terrain entourée de sa lisière semée (`sceneEnJeu`), toute en vue
 *  (`terrainDeLaScene`), sur son hors-carte, où se tiennent les figurines des `heros` ; mis à l'échelle par `ajusterLeFond`. */
export function fondDeLExpedition(d: J.Destination, heros: J.Heros[]): string {
  const plateau = dessinerLePlateau(terrainDeLaScene(sceneEnJeu(avecLaLisiere({ ...arena({ id: `fond-${d.id}`, label: d.nom, ...FOND, terrain: d.terrain }), ambientLight: d.lumiere }, d.lisiere))));
  const { x: x0, y: y0 } = plateau.terrain.zoneJouable;
  const places = heros.map((_, i) => placeDuPion(plateau, x0 + 2 + (i % 2) * 2, y0 + i, 1, 0));
  const pions = heros.map((h, i) => {
    const q = places[i];
    return `<div class="pion camp-heros${J.valide(h) ? '' : ' gisant'}" style="left:${q.gauche}px;top:${q.haut}px;z-index:${q.rang};--s:${q.echelle}">${figurine(apparenceDuCombattant(h.c), 'heros')}</div>`;
  }).join('');
  const { x, y, largeur, hauteur } = plateau.cadrage;
  const [gx, gy] = places.length ? [places.reduce((t, q) => t + q.px, 0) / places.length, places.reduce((t, q) => t + q.py, 0) / places.length - 50 * places[0].echelle] : [x + largeur / 2, y + hauteur / 2];
  return `<div class="fond-expe" data-cadrage="${x} ${y} ${largeur} ${hauteur}" data-groupe="${gx} ${gy}" aria-hidden="true"><div class="plateau">${plateau.svg}<div class="pions">${pions}</div></div></div>`;
}

/** Où se tient le groupe d'un fond, en part de la place au-dessus du socle : entre les colonnes des cadres. */
const CENTRE_DU_GROUPE = [0.5, 0.5];
/** La hauteur d'une figurine du fond, en part de la place libre. */
const HAUTEUR_DE_FIGURINE = 0.24;

/** Cadre le fond de l'expédition : il couvre l'écran, le groupe au centre de la place libre. */
export function ajusterLeFond(): void {
  const t = document.querySelector<HTMLElement>('.fond-expe');
  if (!t) return;
  const [x, y, l, h] = (t.dataset.cadrage ?? '').split(' ').map(Number);
  const [gx, gy] = (t.dataset.groupe ?? '').split(' ').map(Number);
  const W = t.clientWidth;
  const H = t.clientHeight;
  const libre = H - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bas')) || 0);
  // Une figurine (150 px de haut à son échelle) ne passe pas le quart de la place libre ; le plateau couvre l'écran quand il le peut.
  const k = Math.min(Math.max(W / l, H / h), (libre * HAUTEUR_DE_FIGURINE) / (150 * ECHELLE_DES_FIGURINES));
  const tx = W * CENTRE_DU_GROUPE[0] - (gx - x) * k;
  const ty = libre * CENTRE_DU_GROUPE[1] - (gy - y) * k;
  t.querySelector<HTMLElement>('.plateau')!.style.transform = `translate(${tx}px, ${ty}px) scale(${k}) translate(${-x}px, ${-y}px)`;
}

const ressources = (...e: string[]) => `<div class="ressources">${e.map((x) => `<span class="etiquette compte or">${x}</span>`).join('')}</div>`;

function enseigne(e: J.PartieDuRoguelite, b: J.Etablissement) {
  const [x, y] = ANCRES[b.id];
  const suivant = J.palierSuivant(e, b.id);
  const peutBatir = !!suivant && !refusDuMontant(e.etat, J.enCouronnes(suivant.cout), 'compagnie') && e.trophees >= suivant.trophees;
  const ruine = J.enRuine(e.niveaux, b.id);
  const etape = etablissementDeQuete(e) === b.id ? J.etapeCourante(e)! : null;
  return `<button type="button" class="enseigne${ruine ? ' ruine' : ''}${etape ? ' quete' : ''}"${etape ? ` data-bulle="${esc(etape.titre)}"` : ''} style="left:${(100 * x) / LARGEUR}%;top:${(100 * y) / HAUTEUR}%" data-a="batiment" data-id="${b.id}">
    ${medaillon(icone(b.icone), { taille: 'petit', ferme: ruine })}<span><span class="nom gothique">${esc(b.nom)}</span><span class="sous">${ruine ? 'en ruine' : b.role}</span></span>${peutBatir ? '<i class="pastille-batir" data-bulle="Vous pouvez bâtir"></i>' : ''}${b.id === 'hospice' && !ruine && e.roster.some(J.aSoigner) ? '<i class="pastille-soins" data-bulle="Des blessés à soigner"></i>' : ''}</button>`;
}

/** L'établissement où mène l'étape en cours de la quête : le départ se prépare au Cartographe. */
const etablissementDeQuete = (e: J.PartieDuRoguelite): J.IdEtablissement | undefined => {
  const mene = J.etapeCourante(e)?.mene;
  return mene === 'depart' ? 'cartographe' : mene;
};

/** La quête en cours, au cadre de la note : son nom au ruban, puis son étape en cours (`J.etapeCourante`), son titre,
 *  sa consigne et, au hameau, le geste qui ouvre son écran ; l'Autel tombé, plus rien n'attend. */
function noteDeQuete(e: J.PartieDuRoguelite): string {
  const q = J.etapeCourante(e);
  if (!q) return '';
  const geste = e.expedition ? '' : q.mene === 'depart' ? 'data-a="ouvrir-depart"' : q.mene ? `data-a="batiment" data-id="${q.mene}"` : '';
  const etape = `<div class="tete-quete">${nom({ texte: esc(q.titre) })}${geste ? plaque('Y aller', geste, { icone: icone('scenario/voyage'), taille: 'petite' }) : ''}</div><p class="consigne">${esc(q.consigne)}</p>`;
  return q ? cadreA(CADRES.note, etape, { ruban: esc(q.quete), classe: 'note-quete' }) : '';
}

/** L'avancée de la partie, au carnet : un pas par maître de route, plein une fois vaincu ; les routes purgées au survol. */
function maitres(e: J.PartieDuRoguelite): string {
  const purgees = J.DESTINATIONS.filter((d) => e.bossVaincus.includes(d.id)).map((d) => d.nom);
  return `<div class="but">${nom({ texte: J.victoireFinale(e) ? 'L’Autel du Chaos est tombé' : 'Maîtres vaincus', taille: 'petit' })}<span data-bulle="${esc(purgees.length ? `Purgées : ${purgees.join(', ')}` : 'Aucune route purgée')}">${rangDePas({ pleins: purgees.length, total: J.DESTINATIONS.length, taille: 'petit' })}</span></div>`;
}

/** Le cartouche de titre d'un lieu (`cartoucheAuTitre` du kit). */
const titreDuLieu = (id: IconId, nom: string, sous: string) => cartoucheAuTitre({ icone: icone(id), nom: esc(nom), sous: esc(sous) });

/** L'action du coin : partir, ou, quand personne n'est en état de partir, attendre une semaine. */
const actionDuHameau = (e: J.PartieDuRoguelite) => actionDeCoin(J.compagnieEpuisee(e)
  ? plaque('Attendre une semaine', 'data-a="attendre"', { icone: icone('interface/attendre'), armee: true, titre: 'Personne n’est en état de partir : seuls ceux logés à l’auberge ou à l’hospice se reposent.' })
  : plaque('Partir', 'data-a="ouvrir-depart"', { icone: icone('scenario/voyage'), armee: true, taille: 'appel' }), place(CADRES['action-de-coin']));

/** Le hameau : son panorama et ses enseignes, et par-dessus sa scène (cartouche, dernier récit, départ, coins,
 *  socle). Un bâtiment ouvert s'y pose en grand au-dessus du socle ; une fiche le couvre ; un carton n'y laisse que
 *  le cartouche et le socle. */
export function ecranDuHameau(e: J.PartieDuRoguelite, fiche: string, service: PanneauDeService | null, carte: string): string {
  const titre = titreDuLieu('scenario/hameau', 'Grisefosse', `Hameau du Reikland · jour ${e.jour}`);
  const socleDuHameau = { heros: e.roster, geste: 'heros', choisi: () => false, progresse: (h: J.Heros) => J.peutProgresser(e, h) };
  const scene = (!carte && fiche) || ecran({
    nom: 'Grisefosse', classe: 'lieu',
    cadres: carte ? titre + carte : service ? service.cadre : `${titre}
      <div class="recit-lieu" ${place(CADRES_DE_L_HOTE['carnet-du-hameau'])}>${ressources(formatMoney(J.bourseDe(e.roster)), `${e.trophees} trophée${e.trophees > 1 ? 's' : ''}`)}${maitres(e)}<p>${esc(e.journal[0]?.replace(/^Jour \d+ — /, '') ?? '')}</p></div>
      <div class="coins haut" ${place(CADRES_DE_L_HOTE['coins-du-hameau'])}>${rond(icone('navigation/journal'), 'Chronique', 'data-a="chronique"')}${rond(icone('interface/reglages'), 'Réglages', 'data-a="reglages"')}</div>
      ${noteDeQuete(e)}
      ${actionDuHameau(e)}`,
    socle: !carte && service ? service.socle : socleDuHameau,
    vide: 'La compagnie est vide. Engagez des voyageurs à l’auberge relais : ils s’engagent sans frais.',
  });
  return `<div class="ecran hameau">
    <div class="panorama"><div class="toile">${sceneDuHameau(e.niveaux)}${fiche || carte || service ? '' : J.ETABLISSEMENTS.map((b) => enseigne(e, b)).join('')}</div></div>
    ${J.victoireFinale(e) ? '<div class="bandeau-victoire gothique">L’Autel du Chaos est tombé</div>' : ''}
    ${scene}
  </div>`;
}

export const NOM_DE_SALLE: Record<J.TypeDeSalle, string> = {
  combat: 'Embuscade', elite: 'Élite', camp: 'Camp', tresor: 'Cache', rencontre: 'Rencontre', autel: 'Autel', puits: 'Puits', blesse: 'Blessé', boss: 'Maître',
};
export const PICTO_DE_SALLE: Record<J.TypeDeSalle, IconId> = {
  combat: 'action/attaquer', elite: 'action/se-defendre', camp: 'repos/campement', tresor: 'scenario/tresor', rencontre: 'interface/balance', autel: 'journal/mort',
  puits: 'scenario/puits', blesse: 'journal/soin', boss: 'scenario/maitre',
};
/** La gravure d'une salle : la rencontre et le blessé se tiennent au bord du chemin, l'autel et le puits gardent un
 *  butin. */
export const VIGNETTE_DE_SALLE: Record<J.TypeDeSalle, Vignette> = {
  combat: 'combat', elite: 'elite', camp: 'camp', tresor: 'tresor', rencontre: 'camp', autel: 'tresor', puits: 'tresor', blesse: 'camp', boss: 'boss',
};

/** Les gestes d'un héros entre deux salles, en cases de son sac : chaque objet, qu'un clic utilise ; la Bénédiction de
 *  Guérison d'un Béni, une fois par expédition, sur le plus blessé ; « Se relever » d'un héros À Terre (`J.aTerre`), au
 *  prix d'un point de Détermination (LDB 17 l.61) ; la Guérison de qui sait la tenter, dont le blessé
 *  se choisit au socle (`choix`, un second clic y renonce). */
function sacsDuGroupe(e: J.PartieDuRoguelite, groupe: J.Heros[], choix: ChoixDeSalle | null) {
  const plusBlesse = groupe.filter((x) => !x.c.dead).sort((a, b) => a.c.wounds.current / a.c.wounds.max - b.c.wounds.current / b.c.wounds.max)[0];
  const f = ficheDuSort('benediction-de-guerison');
  return `<div class="sacs">${groupe.map((h) => {
    const priere = (h.c.spells ?? []).includes('benediction-de-guerison') ? caseObjet({
      icone: icone('journal/soin'), nom: f.label, apercu: { nom: f.label, nature: f.nature, texte: f.texte },
      ...(plusBlesse ? { attrs: `data-a="prier" data-id="${h.c.id}" data-k="${plusBlesse.c.id}"` } : {}),
      refus: !J.peutPrier(e, h) ? 'Déjà priée pendant cette expédition, ou le Béni est hors de combat.' : !plusBlesse || plusBlesse.c.wounds.current >= plusBlesse.c.wounds.max ? 'Personne n’est blessé.' : null,
    }) : '';
    const visee = J.viseeDuSoigneur(e, h);
    const guerison = saitSoigner(h.c) ? caseObjet({
      icone: icone('journal/soin'), nom: J.SOIN_EN_ROUTE.libelle,
      apercu: { nom: J.SOIN_EN_ROUTE.libelle, nature: 'Test de Guérison', texte: visee ? `${visee.chances} % au mieux` : '' },
      attrs: `data-a="soigneur" data-id="${h.c.id}"${choix?.action === 'soigner' && choix.soigneur === h.c.id ? ' aria-pressed="true"' : ''}`,
      refus: J.refusDuSoigneur(e, h),
    }) : '';
    const relever = J.aTerre(h) ? caseObjet({
      icone: icone('action/se-relever'), nom: 'Se relever', apercu: { nom: 'Se relever', nature: 'Détermination −1', texte: '' },
      attrs: `data-a="relever" data-id="${h.c.id}"`, refus: J.refusDeSeRelever(h),
    }) : '';
    return `<div class="sac-heros">${herosEnLigne(h)}<div class="cases-sac">${casesDuSac(e, h, true) + priere + guerison + relever || glose({ texte: 'sac vide' })}</div></div>`;
  }).join('')}</div>`;
}

/** Une pièce d'épreuve : sa marque (sceau, portrait, médaillon), sa rubrique et son corps ; avec un `geste`, un bouton. */
const pieceDEpreuve = (classe: string, marque: string, rub: string, corps: string, geste = '') =>
  `<${geste ? `button type="button" ${geste}` : 'article'} class="piece-epreuve ${classe}">${marque}<span class="dit"><span class="rub">${rub}</span>${corps}</span></${geste ? 'button' : 'article'}>`;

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
  const piece = (o: Offre) => pieceDEpreuve(`action${o.savent === undefined ? ' passer' : ''}${choix?.action === o.id ? ' choisi' : ''}`, '', esc(o.rub),
    `<span class="titre-action">${nom({ texte: `${picto(icone(PICTO_D_ACTION[o.id]), 18)}${esc(o.libelle)}` })}${o.difficulte ? `<span class="difficulte">· ${esc(o.difficulte)}</span>` : ''}</span>
    <span class="enjeu">${o.gain ? `<span${o.icone ? ' class="gain"' : ''}>${o.icone ? picto(icone(o.icone), 15) : ''}${esc(o.gain)}</span>` : ''}${o.risque ? `<span class="risque">${esc(o.risque)}</span>` : ''}</span>`,
    `data-a="action" data-k="${o.id}"${o.savent === undefined ? '' : ` data-bulle="${quiPeut(o.savent)}"`}${o.savent === 0 ? ' disabled' : ''}`);
  return carton({
    ruban: NOM_DE_SALLE[type], vignette: VIGNETTE_DE_SALLE[type], titre, surTitre: routeDeLaSalle(e),
    texte: `<div class="recit epreuve choix"><p>${esc(annonce)}</p><div class="pieces-epreuve">${offres.map(piece).join('')}</div></div>`,
    gestes: glose({ texte: choix ? 'Un second clic sur l’action y renonce.' : 'Choisissez une action.' }),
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

/** L'expédition : le fond de son terrain, et par-dessus sa scène (cartouche, sacs, salle, route, socle du groupe). Une
 *  salle à choix ouverte s'y pose en carton (`salleAChoixEnCarton`) ; sinon le panneau `service` ouvert (la
 *  chronique) s'y pose sur la salle, le socle restant au groupe. Tant qu'aucune action n'est prise, le socle
 *  ouvre les fiches ; puis il demande qui tente l'action `choix`, ou qui reçoit le soin (`socleDuChoix`), chaque carte fermée disant
 *  pourquoi elle l'est. `relire` : le récit de la dernière salle se rouvre, son combat compris. */
/** La salle où le groupe se trouve, sur la route de l'expédition : « <destination> · salle N sur M ». */
export function routeDeLaSalle(e: J.PartieDuRoguelite): string {
  const x = e.expedition!;
  return `${J.destinationCourante(e)!.nom} · salle ${x.index + 1} sur ${x.salles.length}`;
}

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
    cadres: carte ? titre + carte : service ? service.cadre : `${titre}
      ${cadreA(CADRES['colonne-gauche'], sacsDuGroupe(e, groupe, choix), { ruban: 'Sacs', classe: 'colonne-sacs' })}
      ${cadreA(CADRES['colonne-droite'], `${ressources(formatMoney(J.gainDeLExpedition(e)), `${J.tropheesDeLExpedition(e)} trophée${J.tropheesDeLExpedition(e) > 1 ? 's' : ''}`, `${x.px} PX chacun`)}<div class="nom-propre grand gothique">${NOM_DE_SALLE[salle.type]}</div><p class="glose consigne">${esc(annonce)}</p>
        ${valides && valides < groupe.length ? glose({ texte: `${groupe.length - valides} héros hors de combat ne se battront pas tant qu’ils n’auront pas récupéré.`, variante: 'avertissement' }) : ''}
        <div class="gestes colonne pied-salle">${plaque(appel, 'data-a="avancer"', { icone: icone(PICTO_DE_SALLE[salle.type]), armee: !!valides, fermee: !valides, taille: 'appel', titre: valides ? '' : 'Tout le groupe est hors de combat.' })}${plaque('Rentrer au hameau', 'data-a="rentrer"', { icone: icone('scenario/voyage') })}${relire ? plaque('Relire la dernière salle', 'data-a="relire"', { icone: icone('navigation/compendium') }) : ''}</div>`, { classe: 'carte-salle' })}
      ${noteDeQuete(e)}
      <div class="coins" ${place(CADRES.coins)}>${rond(icone('navigation/journal'), 'Chronique', 'data-a="chronique"')}${rond(icone('interface/reglages'), 'Réglages', 'data-a="reglages"')}</div>
      <ol class="frise-route" ${place(CADRES.frise)}>${x.salles.map((s, i) => `<li class="${s.faite ? 'faite' : ''}${i === x.index ? ' ici' : ''}" data-bulle="${NOM_DE_SALLE[s.type]}">${medaillon(icone(PICTO_DE_SALLE[s.type]), { taille: 'petit', ferme: s.faite })}</li>`).join('')}</ol>`,
    socle,
    vide: 'Personne.',
  });
  return `<div class="ecran expedition">${fondDeLExpedition(d, groupe)}${scene}</div>`;
}

/** Le récit d'une épreuve en pièces : le Test (qui le passe, sa Compétence et sa Difficulté, son issue et ses DR au sceau
 *  de cire), chaque héros marqué à son portrait (s'il est encore du groupe) : touché, ses Blessures avant et après et sa
 *  vie restante en jauge ; sa Corruption avant et après face au seuil, ses maladies contractées et ses mutations ; la
 *  bourse prise ou perdue (s'il y en a une) en couronnes ; dessous, ce qu'il advient. */
function epreuveEnPieces(x: J.EpreuveDuRecit, heros: readonly J.Heros[]): string {
  const dr = avecSigne(x.dr);
  let pieces = pieceDEpreuve(`test ${x.reussite ? 'reussi' : 'rate'}`, `<div class="marque-dr"><div class="sceau maitre${x.reussite ? ' reussite' : ''}"><b>${dr}</b></div><span class="rub">DR</span></div>`, esc(`Test ${deElide(x.competence)}`),
    `${nom({ texte: esc(x.nom) })}<span class="issue"><span class="etiquette rectangle cire">${x.reussite ? 'Réussi' : 'Raté'}</span>${x.difficulte ? `<span class="difficulte">${esc(x.difficulte)}</span>` : ''}</span>`);
  for (const v of x.victimes) {
    const h = heros.find((g) => g.c.id === v.id);
    const { blessures: b, corruption: c } = v;
    const marques = [
      ...(b ? [`${jauge(b.apres / Math.max(1, b.max), { taille: 'forte' })}<span class="reste"><b class="chiffres">de ${b.avant} à ${b.apres} / ${b.max}</b> Blessures</span>`] : []),
      ...(c ? [`<span class="reste"><b class="chiffres">de ${c.avant} à ${c.apres} / ${c.seuil}</b> Corruption</span>`] : []),
      ...[...v.maladies, ...v.mutations].map((m) => `<span class="reste"><b>${esc(m)}</b></span>`),
    ].join('');
    pieces += pieceDEpreuve('touche', h ? portrait(busteDuHeros(h), 'heros', { taille: 'moyen' }) : '', b ? 'Touché·e' : 'Marqué·e', `<span class="nom-propre moyen gothique">${esc(v.nom)}</span>${marques}`);
  }
  if (x.or) pieces += pieceDEpreuve('bourse', '', esc(x.or > 0 ? x.bourse : 'Perdu'), `<span class="somme">${picto(icone('ressource/bourse'), 26)}<b class="chiffres">${avecSigne(x.or, (v) => formatMoney(J.enCouronnes(v)))}</b></span>`);
  return `<div class="recit epreuve"><div class="pieces-epreuve">${pieces}</div><p>${esc(x.dit)}</p></div>`;
}

/** Le récit d'une salle franchie, ou du retour, en carton : une épreuve en pièces (`heros` : le groupe, qui lui donne
 *  ses portraits), tout autre récit en lignes ; la défaite colore sa première ligne. L'épreuve qui tourne au combat
 *  n'offre que « Combattre », qui le livre (`avancer`). */
export function recitEnCarton(r: J.RecitDeSalle, o: { ruban: string; vignette: Vignette; surTitre: string }, heros: readonly J.Heros[]): string {
  return carton({
    ruban: o.ruban, vignette: o.vignette, titre: r.titre, surTitre: o.surTitre,
    texte: r.epreuve ? epreuveEnPieces(r.epreuve, heros) : `<div class="recit ${r.fin ?? ''}">${r.lignes.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`,
    gestes: r.combatAVenir ? plaque('Combattre', 'data-a="avancer"', { icone: icone(PICTO_DE_SALLE.combat), armee: true })
      : `${r.combat ? plaque('Revoir le combat', 'data-a="revoir"', { icone: icone('interface/oeil') }) : ''}${plaque('Continuer', 'data-a="fermer"', { armee: true })}`,
  });
}

/** Les réglages : la taille de l'interface, le son (`dessinerLeSon`), passer le tutoriel s'il court, et Recommencer. */
export function reglagesEnCarton(e: J.PartieDuRoguelite): string {
  const noms: Record<Taille, string> = { petite: 'Petite', moyenne: 'Moyenne', grande: 'Grande' };
  const actuelle = tailleChoisie();
  return carton({
    ruban: 'Réglages', vignette: 'reglages', titre: 'Réglages', surTitre: 'Grisefosse',
    texte: `<div class="rub">Taille de l’interface</div><div class="gestes">${(Object.keys(TAILLES) as Taille[]).map((t) => plaque(noms[t], `data-a="taille" data-k="${t}"`, { armee: t === actuelle, taille: 'petite' })).join('')}</div>
      <div class="rub">Le son</div>${dessinerLeSon()}
      <div class="rub">La partie</div><div class="gestes">${J.tutorielEnCours(e) ? plaque('Passer le tutoriel', 'data-a="passer-tutoriel"', { icone: icone('scenario/voyage'), taille: 'petite' }) : ''}${plaque('Recommencer…', 'data-a="reset"', { icone: icone('navigation/nouvelle-partie'), taille: 'petite' })}</div>`,
    gestes: plaque('Fermer', 'data-a="fermer"', { armee: true }),
  });
}

/** Recommencer : la partie effacée, ou gardée. */
export function recommencerEnCarton(): string {
  return carton({
    ruban: 'Recommencer', titre: 'Recommencer ?', surTitre: 'Grisefosse',
    vignette: 'recommencer',
    texte: '<div class="recit"><p>Le hameau et la compagnie seront effacés.</p></div>',
    gestes: `${plaque('Garder ma partie', 'data-a="fermer"', { armee: true })}${plaque('Tout effacer', 'data-a="reset-ok"')}`,
  });
}
