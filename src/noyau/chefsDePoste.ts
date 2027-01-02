/**
 * LES CHEFS DE POSTE (MyEdO/game#7672) : qui commande la garnison, le Guet et la milice d'un lieu (`chefDuPoste`). Un héros
 * prend la place d'un chef mort ; faute de lui, un homme sorti du rang la prend une semaine plus tard. Et le lieu remplace, de
 * semaine en semaine, ses hommes morts (`EtatDesPostes.manquants`), et entraîne ses recrues.
 */
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeHerosPlace, IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import { groupeVoitLaGarde } from './renseignement';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { paysDuLieu } from './paysDuLieu';
import { peutRecruter } from './regieDesLieux';
import { designeLeLieu, placeById } from './worldMap';
import { auxPostes, avecLesHommes, nombreDHommes, POSTES_DU_LIEU, troupesDe, type PosteDuLieu } from '../engine/effectifs';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, minutesParSemaine, semainesCompletes } from '../engine/clock';
import { apresLesMontees, montees, NIVEAU_DE_RECRUE, niveauDuProfil, recrueDe } from '../engine/metierDesHommes';
import { nomDe } from '../engine/nom';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { compagnieDeLaPlace, compagnieParId, effectifDeLaCompagnie, placeDuHeros } from './compagnies';
import { estEnferme } from './etatsDesLieux';
import { chefDuPoste, ecrireLEffectif, ecrireLesManquants, hommesDuLieuEntier, nommerLeChef, tenantEnPersonne, viderLePoste } from './garde';
import { jouerLOpDeLaTenue } from './tenueFlow';
import { refuserGeste } from './refusVisible';
import { chefsDuLieu, constater, factionDuPoste, leChef, poserLEstime } from './viesDesChefs';
import type { GestesDe } from './classesDesActions';

/** Le poste que tient le héros `heros`, et son lieu ; `undefined` : aucun. PUR. */
export function posteDuHeros(s: Pick<Jeu, 'worldMap' | 'postesDesLieux'>, heros: string): { lieu: IdDeLieu; poste: PosteDuLieu } | undefined {
  for (const { id: lieu } of s.worldMap?.places ?? []) {
    const poste = POSTES_DU_LIEU.find((p) => chefDuPoste(s, lieu, p)?.heros?.id === heros);
    if (poste) return { lieu, poste };
  }
  return undefined;
}

/** Ce qui refuse au héros `heros` de la compagnie `id` la place du chef du poste `poste` au lieu où elle se tient : en combat,
 *  sous une rencontre révélée ; une compagnie inconnue, en route ou hors carte ; un héros qui n'en est pas, ou mort ; un poste
 *  sans place de chef, ou dont le chef vit ; une compagnie d'une autre faction que le poste, qui ne tient pas le lieu en propre ;
 *  `null` : il la prend. PUR. */
export function refusDePrendreLePoste(s: Jeu, id: IdDeCompagnie, heros: string, poste: PosteDuLieu): RaisonDuRefus | null {
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne?.rencontres.length) return { motif: 'tourRevele' };
  const c = compagnieParId(s, id);
  if (!c) return { motif: 'compagnieHorsDeLaPartie' };
  const compagnie = dataLabel(c.label);
  if (!c.position || !s.worldMap) return { motif: 'compagnieHorsCarte', compagnie };
  if (!effectifDeLaCompagnie(s, id).some((h) => h.id === heros && !h.dead)) return { motif: 'chefAbsent', compagnie };
  const lieu = garanti(placeById(s.worldMap, c.position.lieu), c.position.lieu, 'lieu du poste');
  if (chefDuPoste(s, lieu.id, poste)?.vacantDepuis === undefined) return { motif: 'posteTenu' };
  const faction = factionDuPoste(s, lieu.id, poste);
  const sert = faction !== undefined && (c.faction === undefined || c.faction === faction);
  return sert || tenantEnPersonne(s, lieu.id, c) ? null : { motif: 'lieuNonCommande', compagnie };
}

/** Le poste `poste` du lieu `lieu` est pris, fait `poste-pris` au journal du tour, par le héros `heros`, par le chef `chef` d'un poste moindre ou, sans eux, un homme du rang. */
function dire(get: Get, lieu: IdDeLieu, poste: PosteDuLieu, par: { heros?: { id: string; nom: string }; chef?: string } = {}): void {
  const { tourDeCampagne, worldMap, ecrireAuJournal } = get();
  if (tourDeCampagne) ecrireAuJournal({ sorte: 'tour', fait: { genre: 'poste-pris', numero: tourDeCampagne.numero, lieu: designeLeLieu(worldMap, lieu), poste, ...par } });
}

/** Les chefs ambitieux qui briguent le poste `poste` du lieu `lieu` : ceux d'un poste moindre du même lieu, de la même faction, du plus haut au plus bas. PUR. */
const briguent = (s: Jeu, lieu: IdDeLieu, poste: PosteDuLieu) => chefsDuLieu(s, lieu).filter((ref) =>
  POSTES_DU_LIEU.indexOf(ref.poste) > POSTES_DU_LIEU.indexOf(poste) && leChef(s, ref)!.vie?.caractere === 'ambition' && factionDuPoste(s, lieu, ref.poste) === factionDuPoste(s, lieu, poste));

/** Le chef du poste `de` du lieu `lieu` prend le poste vacant `vers`, fait `poste-pris`, et s'en souvient ; le sien est vacant. MyEdO/game#7711 */
export function monterEnGrade(get: Get, set: Set, lieu: IdDeLieu, de: PosteDuLieu, vers: PosteDuLieu): void {
  const s = get();
  const { id, nom, vie } = garanti(chefDuPoste(s, lieu, de), lieu, 'chef promu');
  dire(get, lieu, vers, { chef: leChef(s, { lieu, poste: de })!.nom });
  nommerLeChef(get, set, lieu, vers, { id: chefDuPoste(s, lieu, vers)!.id, ...(nom === undefined ? {} : { nom }), ...(vie ? { vie } : {}) });
  nommerLeChef(get, set, lieu, de, { id, vacantDepuis: s.gameTime });
  constater(get, set, { lieu, poste: vers }, 'promu');
}

/** Les actions que `creerActionsDesChefsDePoste` joue. */
export interface ActionsDesChefsDePoste {
  /** Le héros `herosPlaceId` de la compagnie `compagnie` prend la place du chef mort du poste `poste`, au lieu où elle se tient ; il quitte
   *  celui qu'il commandait, et sa compagnie sans faction entre au service du poste (noyau/chefsDePoste). Refus DIT
   *  (`refusDePrendreLePoste`). MyEdO/game#7672 */
  prendreLePoste: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, poste: PosteDuLieu) => void;
  /** Le héros `herosPlaceId` de la compagnie `compagnie` rend le poste qu'il commande, vacant. MyEdO/game#7672 */
  quitterLeCommandement: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  prendreLePoste: { classe: 'invité', qui: 'compagnieArg0' },
  quitterLeCommandement: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDesChefsDePoste>;

/** Les verbes des chefs de poste. */
export function creerActionsDesChefsDePoste(get: Get, set: Set) {
  return {
    prendreLePoste: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, poste: PosteDuLieu) => {
      const s = get();
      const refus = refusDePrendreLePoste(s, compagnie, herosPlaceId, poste);
      if (refus) return void refuserGeste(get, set, refus);
      const { position, faction: sienne } = compagnieParId(s, compagnie)!;
      const lieu = placeById(s.worldMap!, position!.lieu)!;
      const quitte = posteDuHeros(s, herosPlaceId);
      if (quitte) viderLePoste(get, set, quitte.lieu, quitte.poste);
      const faction = factionDuPoste(s, lieu.id, poste);
      if (sienne === undefined && faction !== undefined) jouerLOpDeLaTenue(get, set, { op: 'changerDeFaction', compagnie: { id: compagnie }, faction: { id: faction } });
      nommerLeChef(get, set, lieu.id, poste, { id: chefDuPoste(s, lieu.id, poste)!.id, heros: { id: herosPlaceId } });
      dire(get, lieu.id, poste, { heros: { id: herosPlaceId, nom: nomDe(placeDuHeros(s, herosPlaceId)!.heros) } });
      for (const ref of briguent(get(), lieu.id, poste)) {
        constater(get, set, ref, 'placeManquee');
        poserLEstime(get, set, ref, compagnie, 0);
      }
    },
    quitterLeCommandement: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace) => {
      const s = get();
      const tenu = effectifDeLaCompagnie(s, compagnie).some((h) => h.id === herosPlaceId) ? posteDuHeros(s, herosPlaceId) : undefined;
      if (!tenu) return void refuserGeste(get, set, { motif: 'sansPoste' });
      viderLePoste(get, set, tenu.lieu, tenu.poste);
    },
  } satisfies FabriqueDuNoyau;
}

/** La succession des chefs, à la clôture du tour. Le héros mort, détenu, sorti de la partie, ou dont la compagnie ne sert plus la
 *  faction du poste ni ne tient le lieu, perd sa place (`viderLePoste`). Un poste sans chef depuis une semaine va au premier des chefs qui le
 *  briguent (`briguent`), les autres le lui envient ; à défaut, où il reste un homme, il est pris par lui, un homme de moins au rang et un de plus à
 *  remplacer. Valeur maison. MyEdO/game#7672 ; MyEdO/game#7711 */
export function pourvoirLesPostes(get: Get, set: Set): void {
  const semaine = minutesParSemaine(catalogueDu(get()));
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    for (const poste of POSTES_DU_LIEU) {
      const s = get();
      const place = placeById(s.worldMap!, lieu)!;
      const chef = chefDuPoste(s, lieu, poste);
      if (!chef) continue;
      if (chef.heros) {
        const ou = placeDuHeros(s, chef.heros.id);
        const c = ou && !ou.heros.dead && ou.ou !== 'geole' ? compagnieParId(s, compagnieDeLaPlace(s, ou)) : undefined;
        if (!c || !(tenantEnPersonne(s, lieu, c) || (c.faction !== undefined && c.faction === factionDuPoste(s, lieu, poste)))) viderLePoste(get, set, lieu, poste, ou?.heros.dead === true);
        continue;
      }
      const [premier] = place.effectif?.[poste] ?? [];
      if (chef.vacantDepuis === undefined || s.gameTime - chef.vacantDepuis < semaine) continue;
      const [promu, ...envieux] = briguent(s, lieu, poste);
      if (promu) {
        monterEnGrade(get, set, lieu, promu.poste, poste);
        for (const ref of envieux) constater(get, set, ref, 'placeManquee');
        continue;
      }
      if (!premier) continue;
      const homme = { poste, id: premier.id };
      ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, homme, -1));
      nommerLeChef(get, set, lieu, poste, { id: chef.id });
      if (poste !== 'milice') ecrireLesManquants(get, set, lieu, (morts) => avecLesHommes(morts, homme, 1));
      dire(get, lieu, poste);
    }
  }
}

/** Les semaines qu'un tour parti à la minute `debut` a franchies. PUR. */
const semainesFranchies = (s: Pick<Jeu, 'gameTime'>, debut: number, cat: Catalogue): number =>
  semainesCompletes(dayIndex(s.gameTime), cat) - semainesCompletes(dayIndex(debut), cat);

/** Le poste `poste` du lieu `lieu` a-t-il son chef pour l'entraîner : ni mort ni parti, et, s'il est un héros, là. PUR. */
function sousSonChef(s: Jeu, lieu: IdDeLieu, poste: PosteDuLieu): boolean {
  const chef = chefDuPoste(s, lieu, poste);
  if (!chef?.heros) return chef?.vacantDepuis === undefined;
  const ou = placeDuHeros(s, chef.heros.id);
  return !!ou && compagnieParId(s, compagnieDeLaPlace(s, ou))?.position?.lieu === lieu;
}

/** La garnison et le Guet d'un lieu entraînent leurs recrues, à la clôture d'un tour parti à la minute `debut` : chaque semaine franchie, une part
 *  `entrainement-pct` des hommes d'un poste sous son chef (`sousSonChef`), un au moins, monte du niveau de recrue au suivant (`montees`) ; la milice n'en forme pas (LDB 08 l.1364) ; fait
 *  `recrues-formees` quand le poste n'en a plus. Valeur maison. MyEdO/game#7709 */
export function entrainerLesPostes(get: Get, set: Set, debut: number): void {
  const cat = catalogueDu(get());
  const part = regle('entrainement-pct', cat);
  const semaines = semainesFranchies(get(), debut, cat);
  if (part === 0 || semaines <= 0) return;
  for (const { id: lieu, effectif } of get().worldMap?.places ?? []) {
    for (const poste of ['garnison', 'guet'] as const) {
      if (!effectif?.[poste] || !sousSonChef(get(), lieu, poste)) continue;
      const deSemaine = Math.max(1, Math.ceil((nombreDHommes(effectif, poste) * part) / 100));
      const forment = montees(auxPostes(effectif, [poste]), ({ niveau }) => (niveau === NIVEAU_DE_RECRUE ? semaines * deSemaine : 0), cat);
      if (!forment.length) continue;
      ecrireLEffectif(get, set, lieu, (e) => apresLesMontees(e, forment));
      if (placeById(get().worldMap!, lieu)!.effectif![poste]!.some((t) => niveauDuProfil(t.id, cat) === NIVEAU_DE_RECRUE)) continue;
      get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'recrues-formees', numero: get().tourDeCampagne!.numero, lieu: designeLeLieu(get().worldMap, lieu), poste } });
    }
  }
}

/** Les morts qu'un lieu remplace, à la clôture d'un tour parti à la minute `debut` : chaque semaine qu'il a franchie, chaque
 *  poste reçoit la part `remplacement-des-morts-pct` de ses hommes au complet, réduite à celle des habitants que la guerre y a laissés (`paysDuLieu`), un au moins, au plus ceux qui lui manquent, et
 *  au plus ce que sa milice, si elle est comptée, a encore d'hommes à lui donner, en recrues (`recrueDe`) ; fait `releve` au journal du tour. Un lieu
 *  dont la milice s'épuise, ou, sans milice, qu'un siège enferme (`estEnferme`), ne remplace plus personne, ni qui n'a pas de quoi les payer (`peutRecruter`). Valeur maison. MSRC 40 l.267 ; MyEdO/game#7672 */
export function remplacerLesMorts(get: Get, set: Set, debut: number): void {
  const cat = catalogueDu(get());
  const part = regle('remplacement-des-morts-pct', cat);
  const semaines = semainesFranchies(get(), debut, cat);
  if (part === 0 || semaines <= 0) return;
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    let releves = 0;
    for (const { nombre, ...homme } of troupesDe(get().postesDesLieux[lieu]?.manquants)) {
      const { effectif = {} } = placeById(get().worldMap!, lieu)!;
      const dus = get().postesDesLieux[lieu]?.manquants ?? {};
      const complet = nombreDHommes(hommesDuLieuEntier(get(), lieu), homme.poste) + nombreDHommes(dus, homme.poste);
      const recrues = Math.min(nombre, semaines * Math.max(1, Math.ceil((complet * part * paysDuLieu(get(), lieu).habitants) / 10000)), effectif.milice ? nombreDHommes(effectif, 'milice') : estEnferme(get(), lieu) ? 0 : Infinity);
      if (recrues === 0 || !peutRecruter(get(), lieu, homme.poste)) continue;
      let reste = recrues;
      const sansEux = (effectif.milice ?? []).reduce((e, { id, count: n }) => {
        const pris = Math.min(reste, n);
        reste -= pris;
        return avecLesHommes(e, { poste: 'milice', id }, -pris);
      }, effectif);
      ecrireLEffectif(get, set, lieu, () => avecLesHommes(sansEux, { ...homme, id: recrueDe(homme.id, cat) }, recrues));
      ecrireLesManquants(get, set, lieu, (morts) => avecLesHommes(morts, homme, -recrues));
      releves += recrues;
    }
    if (releves) get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'releve', numero: get().tourDeCampagne!.numero, lieu: designeLeLieu(get().worldMap, lieu), ...(groupeVoitLaGarde(get(), lieu) ? { hommes: releves } : {}) } });
  }
}
