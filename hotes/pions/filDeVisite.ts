import { nomsDesLieux } from '../../src/hote/carnetDeVisite';
import type { transporterLaVisite } from '../../src/hote/partieDuCommun';
import { interroger, tenirLeFil } from '../kit/filDeTravail';

export const NOM_DU_FIL_DE_VISITE = 'visite-de-ville';
type Visite = ReturnType<typeof transporterLaVisite> & { noms: ReturnType<typeof nomsDesLieux> };
type Portes = Parameters<typeof transporterLaVisite>[1];
type Demande = { ville: ArrayBuffer; portes: Portes } | 'save';
type Reponse = Omit<Visite, 'save'> | Pick<Visite, 'save'>;
const PANNE = 'La préparation de la visite s’est interrompue.';

/** Une visite par fil, la scène auteur et la partie en deux messages pour laisser respirer la page entre leurs lectures. */
export function servirLaVisite(campagnes: Parameters<typeof nomsDesLieux>[0]) {
  let save: Visite['save'] | undefined;
  tenirLeFil<Demande, Reponse>(async (demande) => {
    if (demande === 'save') {
      if (!save) throw new Error(PANNE);
      return { save };
    }
    const { transporterLaVisite } = await import('../../src/hote/partieDuCommun');
    const noms = nomsDesLieux(campagnes);
    const brut: unknown = JSON.parse(new TextDecoder().decode(demande.ville));
    const visite = transporterLaVisite(brut, demande.portes);
    save = visite.save;
    return { label: visite.label, depart: visite.depart, auteur: visite.auteur, noms };
  }, () => []);
}

export const visiteEnFond = (adresse: string) => async (chargerVille: () => Promise<ArrayBuffer>, portes: Portes, signal: AbortSignal, sceneRecue: () => void): Promise<Visite> => {
  signal.throwIfAborted();
  const fin = new AbortController();
  const fil = new Worker(adresse, { type: 'module', name: NOM_DU_FIL_DE_VISITE });
  try {
    const demander = interroger<Demande, Reponse>(fil, PANNE, AbortSignal.any([signal, fin.signal]), (d) => d === 'save' ? [] : [d.ville]);
    const ville = await chargerVille();
    const scene = await demander({ ville, portes });
    if ('save' in scene) throw new Error(PANNE);
    sceneRecue();
    const partie = await demander('save');
    if (!('save' in partie)) throw new Error(PANNE);
    return { ...scene, ...partie };
  } finally {
    fin.abort();
  }
};
