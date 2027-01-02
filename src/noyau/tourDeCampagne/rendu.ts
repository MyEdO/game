import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { IdDeCompagnie } from '../designations';
import { hasCondition, purgerLesEtats } from '../../engine/conditions';
import { ecrireActeur } from '../monde/combatants';
import { applyOps } from '../../engine/ops';
import { avecLaReserve, effectifDeLaCompagnie, membresDebout } from '../compagnies';
import { garanti } from '../../lib/garanti';
import { ecrireLesMarques } from '../marques';
import { ecrireLeSite, finirLaVisite } from '../sites';
import { auCompteurDuMonde } from '../idsDuMonde';
import type { RapportDeRencontre } from './rencontre';
import { auGroupeDuMonde, refusDeRendreLaRencontre, gardes, compagniesDe, membresDe } from './rencontre';
import { mortsDesCompagnies, journaliserLesMorts, avecLeTour, direLesRevelations } from './journal';
import {
  retirerLesAbsents,
  rendreLaBandeDeLAffaire,
  ecrireLeJournalDuRapport,
  resumerLaRencontre,
  reprendreLeTour,
  avantLaRencontre,
  suivreLIssue,
} from './bataille';
import { COND } from '../../engine/etatsNommes';

/** Les membres des compagnies `ids` ne sont plus Brisés : leur retour les tient cachés de tout ennemi. LDB 16 l.56-58 ; CRB 042 l.69 */
function reprendreCourage(get: Get, set: Set, ids: readonly IdDeCompagnie[]): void {
  const { catalogue } = get();
  const brises = ids.flatMap((id) => effectifDeLaCompagnie(get(), id)).filter((h) => !h.dead && hasCondition(h, COND.brise, catalogue)).map((h) => h.id);
  if (!brises.length) return;
  set((s: Jeu) => ecrireActeur(s, brises, (h) => {
    const remis = structuredClone(h);
    purgerLesEtats(remis, (x) => x.id === COND.brise, catalogue);
    return remis;
  }));
}

/** Chaque membre en vie des compagnies `ids` dont l'un des leurs tient debout reçoit les premiers soins du jeu (`ReglageDuTour.premiersSoins`). MyEdO/game#7875 */
function donnerLesPremiersSoins(get: Get, set: Set, ids: readonly IdDeCompagnie[]): void {
  const { reglageDuTour, forgerUnId, gameTime: now, catalogue } = get(), ops = reglageDuTour?.premiersSoins;
  if (!ops) return;
  const blesses = ids.flatMap((id) => (membresDebout(get(), id).length ? effectifDeLaCompagnie(get(), id) : [])).filter((h) => !h.dead).map((h) => h.id);
  set((s: Jeu) => ecrireActeur(s, blesses, (h) => {
    const soigne = structuredClone(h);
    applyOps(soigne, [...ops], { idNeuf: forgerUnId, auteurId: null, source: { kind: 'regle', id: 'guerison-des-blessures' }, now, catalogue });
    return soigne;
  }));
}

/** Rend au monde de `get` le rapport `rapport` de sa première affaire en attente, jouée dans sa partie dérivée, ses ids neufs à la
 *  suite de ceux du monde (`auCompteurDuMonde`), ceux qu'il ne
 *  rend pas à leur compagnie retirés (`retirerLesAbsents`). D'une
 *  visite (MyEdO/game#7015) : chaque héros de la réserve de sa compagnie remplacé par celui du rapport, à son logement
 *  et à son rang, les possessions de ses membres vivants remplacées, le compteur d'ids avancé au-delà des ids portés
 *  (`marquerLesIdsPortes`), son journal ajouté, ses morts (`journaliserLesMorts`), le site du rapport à son lieu (`ecrireLeSite`), la fin
 *  de la visite (`finirLaVisite`), la visite retirée, puis la suivante résumée si elle peut l'être (`resumerLaRencontre`),
 *  et quand aucune n'attend plus, la reprise du pas (`reprendreLeTour`). D'une rencontre : la réserve de ses
 *  compagnies (jamais leur position ni leur faction), le groupe engagé (`party`) quand la compagnie du groupe en est,
 *  et les possessions de leurs membres (`membresDe`) remplacés, le compteur d'ids avancé, son journal ajouté, puis la
 *  suite de son issue (`suivreLIssue`). Rend le refus (`refusDeRendreLaRencontre`), sans rien écrire ; `null` : le
 *  rapport est rendu. MyEdO/game#5221 */
export function rendreLaRencontre(get: Get, set: Set, rendu: RapportDeRencontre): RaisonDuRefus | null {
  const rapport = auGroupeDuMonde(get(), auCompteurDuMonde(rendu, get().prochainId));
  const refus = refusDeRendreLaRencontre(get(), rapport);
  if (refus) return refus;
  const monde = get();
  const { rencontres: [rencontre] } = monde.tourDeCampagne!;
  const faits = rapport.journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []));
  for (const { ref, marques } of rapport.biens) ecrireLesMarques(get, set, ref, () => marques);
  if ('visite' in rencontre) {
    const { site } = garanti('site' in rapport ? rapport : undefined, rencontre.visite, 'rapport de la visite');
    const rendus = new Map(rapport.party.map((h) => [h.id, h]));
    const morts = mortsDesCompagnies(get());
    retirerLesAbsents(get, set, effectifDeLaCompagnie(get(), rencontre.visite), rapport);
    const joueurs = new Set([...rendus.keys(), ...gardes(rapport).map((h) => h.id)]);
    set((s: Jeu) => ({
      ...rendreLaBandeDeLAffaire(s, monde, { party: s.party, compagnies: avecLaReserve(s.compagnies, rencontre.visite, (reserve) => reserve.map((m) => ({ ...m, heros: rendus.get(m.heros.id) ?? m.heros }))) }, rapport, (id) => joueurs.has(id), monde.catalogue),
      possessions: [...s.possessions.filter((p) => !joueurs.has(p.ownerId)), ...rapport.possessions],
    }));
    get().marquerLesIdsPortes(rapport);
    ecrireLeJournalDuRapport(get, monde, rapport);
    direLesRevelations(get, faits);
    journaliserLesMorts(get, morts);
    ecrireLeSite(set, rencontre.lieu.lieu, site);
    finirLaVisite(set, rencontre.visite, rencontre.lieu.lieu, monde.catalogue);
    avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
    if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
    else reprendreLeTour(get, set);
    return null;
  }
  const { issues, compagnies, enfuis } = garanti('issues' in rapport ? rapport : undefined, rencontre.fait, 'rapport de la rencontre');
  const ids = compagniesDe(rencontre);
  const rendues = new Map(compagnies.map((c) => [c.id, c]));
  const membres = new Set([...membresDe({ party: rapport.party, compagnies, compagnieDuGroupe: get().compagnieDuGroupe }, ids), ...gardes(rapport).map((h) => h.id)]);
  const avant = avantLaRencontre(get(), rencontre);
  retirerLesAbsents(get, set, ids.flatMap((id) => effectifDeLaCompagnie(monde, id)), rapport);
  set((s: Jeu) => ({
    ...rendreLaBandeDeLAffaire(s, monde, {
      party: ids.includes(s.compagnieDuGroupe) ? rapport.party : s.party,
      compagnies: s.compagnies.map((c) => {
        const { reserve = c.reserve, flags } = rendues.get(c.id) ?? {};
        return { ...c, reserve, ...(flags ? { flags: { ...c.flags, ...flags } } : {}) };
      }),
    }, rapport, (id) => membres.has(id), monde.catalogue),
    possessions: [...s.possessions.filter((p) => !membres.has(p.ownerId)), ...rapport.possessions],
  }));
  get().marquerLesIdsPortes(rapport);
  ecrireLeJournalDuRapport(get, monde, rapport);
  direLesRevelations(get, faits);
  reprendreCourage(get, set, ids);
  donnerLesPremiersSoins(get, set, ids);
  suivreLIssue(get, set, rencontre, issues, avant, enfuis);
  return null;
}
