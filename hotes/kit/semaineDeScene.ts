/**
 * LA SEMAINE DE LA BANDE EN SCÈNE (MyEdO/game#7875) : le chef et ses lieutenants debout, chacun sa mission, les hommes de main ensemble
 * sous la leur ; à droite ce que fera qui est choisi et ce qu'il pourrait faire d'autre, puis le bouton qui passe la semaine. Chaînes HTML
 * que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { SemaineQuiPasse } from '../../src/hote/bilanDeLaSemaine';
import type { NominationsEnScene } from '../../src/hote/enScene';
import type { CommunDesMembres } from '../../src/hote/ficheEnScene';
import type { MembreEnSemaine, MissionEnVue, SemaineEnVue } from '../../src/hote/semaine';
import { COMMANDES } from './commandes';
import { rangDeCompagnons, viesEnsemble } from './compagnieDeScene';
import { joue, type DessinsDeLHote } from './elements';
import { enLettres } from './enLettres';
import { aLaSuite } from './elementsDeScene';
import { esc, majuscule } from './kit';
import { pluriel } from './textes';
import {
  appelDeScene, attenteDeScene, blessuresDeScene, bourseDeScene, familleDeScene, ligneDeScene, membreDeScene, outilsDeScene, pageDeScene, panneauDeScene, piedDeScene, pucesDeScene, pxDeScene, rondDeScene, scoresDeScene, type OutilDeScene,
} from './piecesDeScene';

export interface VueDeLaSemaine {
  semaine: SemaineEnVue;
  bourse: Parameters<typeof bourseDeScene>[0];
  /** Les membres choisis : un seul, ou tous ceux d'un groupe. */
  choisis: readonly string[];
  commun: CommunDesMembres;
  /** Ce que montre le panneau d'un groupe : ses ordres, à qui en donner un à part, ou qui nommer lieutenant. */
  volet: 'ordre' | 'seul' | 'nommer';
  nominations: NominationsEnScene | null;
  /** La semaine qui se joue : la page n'attend plus rien. */
  attente: SemaineQuiPasse | null;
  refus: string | null;
}

const MOTS = {
  chef: 'Votre chef', lieutenant: 'Lieutenant', nommer: 'Nommer un lieutenant', libre: 'Place libre', pasEncore: 'Pas encore', sienne: 'Son occupation cette semaine', leur: 'Leur occupation cette semaine', repos: 'Se reposer',
  banque: 'À la banque', seul: 'À qui donner cet ordre ?', passer: 'Passer la semaine', revenir: 'Revenir', sansVivres: 'aucun vivre',
};

/** Ce qui choisit les membres `ids`. */
const choisir = (ids: readonly string[]): string => `data-semaine-membres="${esc(ids.join(','))}"`;
const missionDe = (m: MembreEnSemaine): string => m.mission?.nom ?? MOTS.repos;

/** Un meneur debout, à sa mission. */
const meneur = (m: MembreEnSemaine, tenu: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" ${choisir([m.id])} aria-pressed="${tenu}">${piedDeScene(m.id, m.rang, d)}<b style="--lettres:${m.nom.length}">${esc(m.nom)}${pxDeScene(m.px)}</b>${m.rang ? `<span>${MOTS[m.rang]}</span>` : ''}${
    blessuresDeScene(m.vie)}<em class="gs-mission">${esc(missionDe(m))}</em></button>`;

/** Combien d'hommes de main et de bêtes compte `membres`, en toutes lettres. */
export function hommesDeMain(membres: readonly { bete: boolean }[]): string {
  const betes = membres.filter((m) => m.bete).length, hommes = membres.length - betes;
  return majuscule([
    ...(hommes ? [hommes === 1 ? 'un homme de main' : `${enLettres(hommes)} hommes de main`] : []), ...(betes ? [betes === 1 ? 'une bête' : `${enLettres(betes)} bêtes`] : []),
  ].join(' et '));
}

/** Ceux qu'un même ordre rassemble : leurs têtes, leur mission et combien ils sont, que le titre dit déjà d'un groupe `seul`. */
const groupe = (hommes: readonly MembreEnSemaine[], choisis: readonly string[], seul: boolean, d: DessinsDeLHote): string => {
  const ids = hommes.map((m) => m.id), effet = hommes[0].mission?.effet;
  return `<button type="button" class="gs-groupe" style="--hommes:${hommes.length}" ${choisir(ids)} aria-pressed="${choisis.length > 0 && choisis.every((id) => ids.includes(id))}"${effet ? ` data-bulle="${esc(effet)}"` : ''}><span class="gs-tetes">${hommes.map((m) => rondDeScene(m.id, undefined, d)).join('')}</span><b>${
    esc(missionDe(hommes[0]))}</b>${hommes.length === 1 ? `<small>${esc(hommes[0].nom)}, seul</small>` : seul ? '' : `<small>${hommesDeMain(hommes)}</small>`}</button>`;
};

/** Une mission à sa place dans la liste, dessous son effet ou la raison qui la ferme ; sous celle qui est tenue, ce que donne chaque issue et ce qu'il y reste à préciser, `suite`. */
const ligneDeMission = (m: MissionEnVue, suite = ''): string => ligneDeScene({ nom: m.nom, precision: m.refus ?? m.effet, fermee: m.refus, tenue: m.tenue, attrs: joue(m.jeu) })
  + (m.tenue ? `<div class="gs-tenue">${m.issues.map((x) => `<p>${x.nom ? `<b>${esc(x.nom)}</b> : ` : ''}${esc(x.effet)}</p>`).join('')}${suite}</div>` : '');

/** Les missions `toutes`, celles qui se ferment après les autres. */
const ouvertesDAbord = (toutes: readonly MissionEnVue[]): MissionEnVue[] => [...toutes].sort((a, b) => Number(a.refus !== null) - Number(b.refus !== null));

/** Le panneau de qui est choisi. */
function ordres(v: VueDeLaSemaine, d: DessinsDeLHote): string {
  const { meneurs, groupes, choix, depots } = v.semaine;
  const choisis = [...meneurs, ...groupes.flat()].filter((m) => v.choisis.includes(m.id));
  const [premier] = choisis;
  if (!premier) return '';
  const plusieurs = choisis.length > 1, cle = v.choisis.join(',');
  const outils: OutilDeScene[] = [
    ...(plusieurs ? [{ touche: 'D', nom: 'Donner un ordre à un seul', attrs: 'data-semaine-volet="seul"' }] : [{ ...COMMANDES.fiche, nom: 'Sa fiche', attrs: joue({ fiche: { porteur: premier.id } }) }]),
    ...(choix.plan ? [{ touche: 'S', nom: `${choix.plan.suivi ? 'Ne plus suivre' : 'Suivre'} ${plusieurs ? 'leur' : 'son'} plan`, attrs: `data-semaine-plan="${esc(v.choisis.join(','))}"` }] : []),
    ...(v.nominations && v.nominations.places.tenues < v.nominations.places.max && !premier.rang && !choisis.every((m) => m.bete) ? [{ touche: 'L', nom: MOTS.nommer, attrs: 'data-semaine-volet="nommer"' }] : []),
  ];
  if (v.volet === 'nommer' && v.nominations) return panneauDeLaPlace(v.nominations, d);
  if (v.volet === 'seul' && plusieurs) return panneauDeScene({
    titre: hommesDeMain(choisis), sousTitre: MOTS.seul, cle: `${cle}/seul`,
    corps: choisis.map((m) => membreDeScene({ id: m.id, nom: m.nom, mesure: blessuresDeScene(m.vie), attrs: choisir([m.id]) }, d)).join(''),
  }, d);
  const { manque } = premier.mission ?? {};
  const suite = `${manque ? `<p class="mal">${esc(manque)}</p>` : ''}${aLaSuite(choix.precisions, d)}`;
  const horsListe = choisis.every((m) => m.mission?.id === premier.mission?.id) && ![...choix.missions, ...choix.familles.flatMap((f) => f.missions)].some((m) => m.tenue);
  return panneauDeScene({
    titre: plusieurs ? hommesDeMain(choisis) : premier.nom, rang: plusieurs ? undefined : premier.rang, cle,
    sousTitre: plusieurs || premier.px <= 0 ? null : `${premier.px} PX`,
    corps: scoresDeScene(v.commun.scores, Math.max(3, v.commun.scores.length)) + blessuresDeScene(viesEnsemble(choisis)) + pucesDeScene(choix.maux.map((x) => ({ ...x, mal: true }))) + `<h3>${plusieurs ? MOTS.leur : MOTS.sienne}</h3>`
      + (horsListe ? ligneDeScene({ nom: missionDe(premier), precision: premier.mission?.effet, tenue: true }) + suite : '') + `<div class="gs-occupations">${ouvertesDAbord(choix.missions).map((m) => ligneDeMission(m, suite)).join('')}</div>`
      + choix.familles.map((f) => familleDeScene({ groupe: 'semaine', nom: f.nom, combien: f.missions.filter((m) => m.refus === null).length, precision: null, lignes: ouvertesDAbord(f.missions).map((m) => ligneDeMission(m, suite)).join(''), ouverte: f.missions.some((m) => m.tenue) })).join('')
      + aLaSuite(choix.banque, d)
      + (depots.length ? `<h3>${MOTS.banque}</h3>${depots.map((m) => ligneDeMission(m)).join('')}` : ''),
    pied: outilsDeScene(outils),
  }, d);
}

/** Le panneau d'une place libre : qui peut la prendre, puis les autres sous leur raison. */
function panneauDeLaPlace({ candidats }: NominationsEnScene, d: DessinsDeLHote): string {
  const raisons = new Map<string, Set<string>>();
  for (const { nom, refus } of candidats) {
    if (refus === null) continue;
    const raison = refus.startsWith(`${nom} `) ? refus[nom.length + 1].toUpperCase() + refus.slice(nom.length + 2) : refus;
    raisons.set(raison, (raisons.get(raison) ?? new Set()).add(nom));
  }
  return panneauDeScene({
    titre: MOTS.nommer, sousTitre: MOTS.libre, cle: 'nommer',
    corps: candidats.flatMap((c) => (c.refus === null ? [ligneDeScene({ nom: c.nom, attrs: joue(c.jeu) })] : [])).join('')
      + (raisons.size ? `<h3>${MOTS.pasEncore}</h3>${[...raisons].map(([raison, noms]) => ligneDeScene({ nom: [...noms].join(', '), precision: raison })).join('')}` : ''),
  }, d);
}

/** Combien sont prêts à se battre, sur combien ; vide quand tous le sont. */
export const pretsAuCombat = (prets: number, membres: number): string => (prets === membres ? '' : `${pluriel(prets, 'prêt', `${prets} sur ${membres}`)} à se battre`);

export function semaineDeScene(v: VueDeLaSemaine, d: DessinsDeLHote): string {
  const { titre, dates, vivres, meneurs, groupes, prets, alertes, commencee, refus } = v.semaine;
  const hommes = groupes.flat();
  return pageDeScene({
    classe: 'gs-semaine', titre, refus: v.refus,
    sous: `<p>${[dates, ...(vivres === null ? [] : [vivres ? `vivres pour ${pluriel(vivres, 'jour')}` : MOTS.sansVivres])].map(esc).join(' · ')}</p>${bourseDeScene(v.bourse, d)}`,
    outils: commencee || v.attente ? [] : [{ ...COMMANDES.menu, nom: MOTS.revenir, attrs: 'data-semaine-rester' }],
    corps: `<div class="gs-bande-en-semaine">${rangDeCompagnons(meneurs.map((m) => meneur(m, v.volet !== 'nommer' && v.choisis.length === 1 && v.choisis[0] === m.id, d)).join(''), meneurs.length, 6)}${
      hommes.length ? `<div class="gs-hommes"><h3>${hommesDeMain(hommes)}</h3><div>${groupes.map((g) => groupe(g, v.choisis, groupes.length === 1, d)).join('')}</div></div>` : ''}</div>
    <div class="gs-cote">${v.attente ? attenteDeScene(v.attente, d) : `${ordres(v, d)}<div class="gs-pret">${[pretsAuCombat(prets, meneurs.length + hommes.length), ...alertes].filter(Boolean).map((x) => `<p class="gs-alerte">${esc(x)}</p>`).join('')}${
      appelDeScene({ touche: 'Entrée', nom: MOTS.passer, attrs: 'data-semaine-passer', fermee: refus })}</div>`}</div>`,
  });
}
