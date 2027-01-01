/**
 * LES RUINES : ce que devient un lieu dont la ruine annoncée (`EtatDeJeu.ruinesAnnoncees`) tombe. Lustria 87 l.15
 */
import type { Get, Set } from './flowTypes';
import type { EntreeDuJournal } from '../engine/journal';
import { avecLaPosition, avecLaReserve } from './compagnies';
import { detruireLesEtablissements } from './developpement';
import { ecrireAuLieu, entreeDeLEtat } from './etatsDesLieux';
import { jouerLOpDeLaTenue } from './tenueFlow';
import { quitterLeTravail } from './travailDesCompagnies';
import { ecrireLaCarte } from './worldMap';
import { majLieu } from './worldMapEdit';

/** Les états d'un lieu que ses habitants tenaient ou subissaient, et que sa ruine emporte. */
const ETATS_DE_SES_HABITANTS = ['ruinesAnnoncees', 'fretDesLieux', 'ravitaillementEchange', 'mecenes', 'blocus', 'guetRenforce', 'postesDesLieux', 'jungle', 'etatsPosesDesLieux'] as const;

/** Fait tomber chaque ruine annoncée (`EtatDeJeu.ruinesAnnoncees`), où que se tienne l'interlude qui s'ouvre : tous les
 *  établissements du lieu détruits (`detruireLesEtablissements`), ses présences de factions retirées et les compagnies qui
 *  s'y tiennent, hors celle du groupe, chassées hors de la carte ; les héros n'y meurent pas. Le
 *  lieu, dans sa scène déserte (`MapPlace.scenesSelonSesHabitants`), n'a plus ni habitants, ni fret, ni vivres, ni tenant, ni rien de ce qui pesait sur lui. Chaque détaché d'une
 *  compagnie chassée (`Combatant.gages`) rentre, son contrat fini, à la réserve de sa compagnie, sans logement. L'état
 *  levé, rend les entrées du journal. Lustria 87 l.15 ; MyEdO/game#7018 (maison) */
export function tomberLesRuines(get: Get, set: Set): EntreeDuJournal[] {
  return (get().worldMap?.places ?? []).filter((place) => get().ruinesAnnoncees[place.id]).flatMap(({ id: lieu, services = [], scenesSelonSesHabitants }) => {
    const lignes = detruireLesEtablissements(get, set, lieu, services.map((sv) => sv.id));
    const aChasser = () => get().compagnies.filter((c) => c.id !== get().compagnieDuGroupe && c.position?.lieu === lieu);
    for (const { id } of aChasser()) quitterLeTravail(get, set, id);
    const chassees = aChasser();
    const { compagnies } = chassees.reduce((s, c) => avecLaPosition({ ...s, compagnieDuGroupe: get().compagnieDuGroupe }, null, c.id), { compagnies: get().compagnies });
    const rentres = chassees.flatMap((c) => c.reserve.flatMap(({ heros: { gages, ...heros } }) => (gages?.detacheDe === undefined ? [] : [{ de: c.id, vers: gages.detacheDe, heros }])));
    const finales = rentres.reduce((cs, { de, vers, heros }) => avecLaReserve(avecLaReserve(cs, de, (r) => r.filter((m) => m.heros.id !== heros.id)), vers, (r) => [...r, { heros, lieu: null }]), compagnies);
    ecrireLaCarte(get, set, (carte) => majLieu(carte, lieu, { presences: undefined, effectif: undefined, ...(scenesSelonSesHabitants && { scene: scenesSelonSesHabitants.desert }) }), { compagnies: finales });
    for (const etat of ETATS_DE_SES_HABITANTS) ecrireAuLieu(get, set, etat, lieu, () => undefined);
    jouerLOpDeLaTenue(get, set, { op: 'changerDeTenant', lieu: { lieu: { id: lieu } }, tenant: null });
    return [...lignes, entreeDeLEtat(get(), 'ruineTombee', lieu)];
  });
}
