/**
 * LA SEMAINE DE LA BANDE EN SCÈNE (MyEdO/game#7875) : le chef et ses lieutenants debout, chacun sa mission, les hommes de main ensemble
 * sous la leur ; à droite ce que fera qui est choisi et ce qu'il pourrait faire d'autre, puis le bouton qui passe la semaine. Chaînes HTML
 * que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { NominationsEnScene } from '../../src/hote/enScene';
import type { CommunDesMembres } from '../../src/hote/ficheEnScene';
import type { MembreEnSemaine, MissionEnVue, SemaineEnVue } from '../../src/hote/semaine';
import { enTete as enCapitale, listeEt } from '../../src/i18n';
import { COMMANDES } from './commandes';
import { panneauDeLaPlace, rangDeCompagnons } from './compagnieDeScene';
import { joue, type DessinsDeLHote } from './elements';
import { enLettres } from './enLettres';
import { aLaSuite } from './ficheDeScene';
import { esc } from './kit';
import {
  appelDeScene, bourseDeScene, familleDeScene, ligneDeScene, outilsDeScene, pageDeScene, panneauDeScene, piedDeScene, rondDeScene, scoresDeScene, vieDeScene, type OutilDeScene,
} from './piecesDeScene';

export interface VueDeLaSemaine {
  semaine: SemaineEnVue;
  /** Les membres choisis : un seul, ou tous ceux d'un groupe. */
  choisis: readonly string[];
  commun: CommunDesMembres;
  /** Ce que montre le panneau d'un groupe : ses ordres, à qui en donner un à part, ou qui nommer lieutenant. */
  volet: 'ordre' | 'seul' | 'nommer';
  nominations: NominationsEnScene | null;
  /** La semaine se joue : la page n'attend plus rien. */
  passe: boolean;
  refus: string | null;
}

const MOTS = {
  chef: 'Votre chef', lieutenant: 'Lieutenant', semaine: 'Cette semaine', repos: 'Se reposer', autre: 'Lui donner une autre mission', autres: 'Leur donner un autre ordre',
  progres: 'Leurs progrès', suivent: 'Ils suivent leur plan', suit: 'Il suit son plan', seuls: 'Leurs progrès vous attendent', passage: 'Au passage', seul: 'À qui donner cet ordre ?', passer: 'Passer la semaine', passe: 'La semaine passe…', rester: 'Rester au camp', manque: 'Reste à choisir',
};

/** Ce qui choisit les membres `ids`. */
const choisir = (ids: readonly string[]): string => `data-semaine-membres="${esc(ids.join(','))}"`;
const missionDe = (m: MembreEnSemaine): string => m.mission?.nom ?? MOTS.repos;

/** Un meneur debout, à sa mission. */
const meneur = (m: MembreEnSemaine, tenu: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" ${choisir([m.id])} aria-pressed="${tenu}">${piedDeScene(m.id, m.rang, d)}<b>${esc(m.nom)}${m.px > 0 ? ' <i class="gs-px">PX</i>' : ''}</b>${m.rang ? `<span>${MOTS[m.rang]}</span>` : ''}${
    vieDeScene(m.vie)}<em class="gs-mission">${esc(missionDe(m))}</em></button>`;

/** Combien d'hommes de main et de bêtes compte `membres`, en toutes lettres. */
export function hommesDeMain(membres: readonly { bete: boolean }[]): string {
  const betes = membres.filter((m) => m.bete).length, hommes = membres.length - betes;
  return enCapitale(listeEt([
    ...(hommes ? [hommes === 1 ? 'un homme de main' : `${enLettres(hommes)} hommes de main`] : []), ...(betes ? [betes === 1 ? 'une bête' : `${enLettres(betes)} bêtes`] : []),
  ]));
}

/** Ceux qu'un même ordre rassemble : leurs têtes, leur mission et combien ils sont. */
const groupe = (hommes: readonly MembreEnSemaine[], choisis: readonly string[], d: DessinsDeLHote): string => {
  const ids = hommes.map((m) => m.id), effet = hommes[0].mission?.effet;
  return `<button type="button" class="gs-groupe" style="--hommes:${hommes.length}" ${choisir(ids)} aria-pressed="${choisis.length > 0 && choisis.every((id) => ids.includes(id))}"><span class="gs-tetes">${hommes.map((m) => rondDeScene(m.id, undefined, d)).join('')}</span><b>${
    esc(missionDe(hommes[0]))}</b><small>${hommes.length > 1 ? hommesDeMain(hommes) : `${esc(hommes[0].nom)}, seul`}${effet ? `. ${esc(effet)}` : ''}</small></button>`;
};

const ligneDeMission = (m: MissionEnVue): string => ligneDeScene({ nom: m.nom, precision: m.refus === null ? m.effet : null, fermee: m.refus, tenue: m.tenue, attrs: joue(m.jeu) });

/** Le panneau de qui est choisi. */
function ordres(v: VueDeLaSemaine, d: DessinsDeLHote): string {
  const { meneurs, groupes, choix, auPassage } = v.semaine;
  const choisis = [...meneurs, ...groupes.flat()].filter((m) => v.choisis.includes(m.id));
  const [premier] = choisis;
  if (!premier) return '';
  const plusieurs = choisis.length > 1, cle = v.choisis.join(',');
  const outils: OutilDeScene[] = [
    ...(plusieurs ? [{ touche: 'D', nom: 'Donner un ordre à un seul', attrs: 'data-semaine-volet="seul"' }] : [{ ...COMMANDES.fiche, nom: 'Sa fiche', attrs: joue({ fiche: { porteur: premier.id } }) }]),
    ...(choix.plan ? [{ touche: 'S', nom: `${choix.plan.suivi ? 'Ne plus suivre' : 'Suivre'} ${plusieurs ? 'leur' : 'son'} plan`, attrs: `data-semaine-plan="${esc(v.choisis.join(','))}"` }] : []),
    ...(v.nominations?.libres && !premier.rang && !choisis.every((m) => m.bete) ? [{ touche: 'L', nom: 'Nommer un lieutenant', attrs: 'data-semaine-volet="nommer"' }] : []),
  ];
  if (v.volet === 'nommer' && v.nominations) return panneauDeLaPlace(v.nominations, d);
  if (v.volet === 'seul' && plusieurs) return panneauDeScene({
    titre: hommesDeMain(choisis), sousTitre: MOTS.seul, cle: `${cle}/seul`,
    corps: choisis.map((m) => ligneDeScene({ nom: m.nom, marques: `<em>${m.vie.join('/')}</em>`, attrs: choisir([m.id]) })).join(''),
  }, d);
  const tenue = choisis.every((m) => m.mission?.id === premier.mission?.id);
  return panneauDeScene({
    titre: plusieurs ? hommesDeMain(choisis) : premier.nom, rang: plusieurs ? undefined : premier.rang, cle,
    sousTitre: plusieurs || premier.px <= 0 ? null : `${premier.px} PX à dépenser`,
    corps: scoresDeScene(v.commun.scores, 6) + choix.guerison.map((x) => `<p>${esc(x)}</p>`).join('') + `<h3>${MOTS.semaine}</h3>`
      + (tenue ? ligneDeScene({ nom: missionDe(premier), precision: premier.mission?.manque ?? premier.mission?.effet, tenue: true }) : '') + aLaSuite(choix.precisions)
      + (choix.missions.length || choix.familles.length ? `<h3>${plusieurs ? MOTS.autres : MOTS.autre}</h3>` : '') + choix.missions.filter((m) => !m.tenue).map(ligneDeMission).join('')
      + choix.familles.map((f) => familleDeScene({ groupe: 'semaine', nom: f.nom, combien: f.missions.filter((m) => m.refus === null).length, precision: null, lignes: f.missions.map(ligneDeMission).join(''), ouverte: false })).join('')
      + aLaSuite(choix.banque)
      + (auPassage.length ? familleDeScene({ groupe: 'semaine', nom: MOTS.passage, combien: auPassage.filter((m) => m.refus === null).length, precision: null, lignes: auPassage.map(ligneDeMission).join(''), ouverte: auPassage.some((m) => m.tenue) }) : '')
      + (choix.plan && plusieurs ? `<h3>${MOTS.progres}</h3><p>${choix.plan.suivi ? MOTS.suivent : MOTS.seuls}</p>` : choix.plan?.suivi ? `<p>${MOTS.suit}</p>` : ''),
    pied: outilsDeScene(outils),
  }, d);
}

/** Combien sont prêts à se battre, sur combien. */
export const pretsAuCombat = (prets: number, membres: number): string => (membres === 1 ? '' : prets === membres ? 'Tous prêts à se battre' : `${prets} sur ${membres} prêt${prets > 1 ? 's' : ''} à se battre`);

export function semaineDeScene(v: VueDeLaSemaine, d: DessinsDeLHote): string {
  const { titre, dates, vivres, argent, cout, meneurs, groupes, prets, alertes, commencee, refus } = v.semaine;
  const hommes = groupes.flat();
  return pageDeScene({
    classe: 'gs-semaine', titre, refus: v.refus,
    sous: `<p>${[dates, ...(vivres === null ? [] : [`vivres pour ${vivres} jour${vivres > 1 ? 's' : ''}`])].map(esc).join(' · ')}</p>${bourseDeScene({ argent, precision: cout }, d)}`,
    outils: commencee || v.passe ? [] : [{ ...COMMANDES.menu, nom: MOTS.rester, attrs: 'data-semaine-rester' }],
    corps: `<div class="gs-bande-en-semaine">${rangDeCompagnons(meneurs.map((m) => meneur(m, v.volet !== 'nommer' && v.choisis.length === 1 && v.choisis[0] === m.id, d)).join(''), meneurs.length, 6)}${
      hommes.length ? `<div class="gs-hommes"><h3>${hommesDeMain(hommes)}</h3><div>${groupes.map((g) => groupe(g, v.choisis, d)).join('')}</div></div>` : ''}</div>
    <div class="gs-cote">${ordres(v, d)}<div class="gs-pret">${[pretsAuCombat(prets, meneurs.length + hommes.length), ...alertes].filter(Boolean).map((x, i) => `<p${i ? ' class="gs-alerte"' : ''}>${esc(x)}</p>`).join('')}${
      appelDeScene(v.passe ? { touche: 'Entrée', nom: MOTS.passe, attrs: 'data-semaine-passer', fermee: '' } : { touche: 'Entrée', nom: MOTS.passer, attrs: 'data-semaine-passer', fermee: refus })}</div></div>`,
  });
}
