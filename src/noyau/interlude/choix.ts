import type { CloturesDuJet } from '../rollFlowSpecs';
import { garanti } from '../../lib/garanti';
import type { IdDeQualiteDArtisanat } from '../designations';
import { avecLOption, sansLOption } from '../verdictsDInterlude/ouvrages';
import { brouillonDe, poserDansLeBrouillon } from '../verdictsDInterlude/composition';
import type { AxeDuBrouillon, CompositionDActivite } from '../verdictsDInterlude/composition';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { qualitesDArtisanat } from '../../data/schemas/catalogue/objets';
import type { Get, Set } from '../flowTypes';
import type { ValidationsDeFenetre } from '../validationDeFenetre';
import type { CorpsDesChoix } from '../choixDesFenetres';
import { composerLActivite } from './ouvrages';
import { abandonnerLOuvrage, pratiquer } from './pratique';
import { refuserLaDette, cloreLInterlude } from './cloture';
import { fixerLaPhaseDInterlude } from './evenement';
import { appliquerLActivite } from './resolution';

/** Le corps des choix de l'interlude (`fenetreChoisir('interlude', …)`) : le héros `pid` compose son Activité — une autre
 *  Activité recommence la composition —, puis la pratique. */
export function choixDInterlude(get: Get, set: Set) {
  const composer = (pid: string, c: CompositionDActivite) => composerLActivite(set, pid, c);
  const composee = (pid: string): CompositionDActivite => garanti(get().interlude?.perHero[pid]?.composition, pid, 'Activité composée');
  const poser = (axe: AxeDuBrouillon) => (valeur: string, pid: string) => composer(pid, poserDansLeBrouillon(composee(pid), axe, valeur, get().catalogue));
  return {
    interlude: {
      activite: (activite, pid) => composer(pid, brouillonDe(get().interlude?.perHero[pid]?.composition, activite)),
      talent: poser('talent'),
      entrainement: poser('entrainement'),
      ouvrage: poser('ouvrage'),
      ajouterLaQualite: (q, pid) => {
        const c = composee(pid);
        composer(pid, qualitesDArtisanat(get().catalogue).defauts.some((d) => d === q) ? { ...c, defauts: [...c.defauts, q] } : { ...c, atouts: [...c.atouts, q] });
      },
      retirerLaQualite: (q, pid) => {
        const c = composee(pid);
        const sansUne = (ids: IdDeQualiteDArtisanat[]) => ids.filter((_, i) => i !== ids.lastIndexOf(q));
        const cibles = { ...c.cibles };
        if (entreeDe('qualities', q, get().catalogue)?.specsSource) delete cibles.groupId; // DPG 34 l.53
        composer(pid, { ...c, cibles, atouts: sansUne(c.atouts), defauts: sansUne(c.defauts) });
      },
      chantier: poser('chantier'),
      abandonner: (uid, pid) => abandonnerLOuvrage(get, set, pid, uid),
      ajouterLOption: (cle, pid) => composer(pid, avecLOption(composee(pid), cle, get().catalogue)),
      retirerLOption: (cle, pid) => composer(pid, sansLOption(composee(pid), cle)),
      objet: poser('objet'),
      sort: poser('sort'),
      groupe: poser('groupe'),
      phrase: (phrase, pid) => composer(pid, { ...composee(pid), phrase: phrase.trim() }),
      traitPsychologique: poser('traitPsychologique'),
      animal: poser('animal'),
      discipline: poser('discipline'),
      batiment: poser('batiment'),
      contact: poser('contact'),
      cible: poser('cible'),
      vise: poser('vise'),
      sens: poser('sens'),
      identite: (identite, pid) => {
        const c = composee(pid);
        const { identite: _, ...cibles } = c.cibles;
        composer(pid, identite === null ? { ...c, cibles } : poserDansLeBrouillon(c, 'identite', identite, get().catalogue));
      },
      parTalent: (parTalent, pid) => {
        const c = composee(pid);
        const { parTalent: _, ...cibles } = c.cibles;
        composer(pid, parTalent === null ? { ...c, cibles } : poserDansLeBrouillon(c, 'parTalent', parTalent, get().catalogue));
      },
      dieu: poser('dieu'),
      benediction: poser('benediction'),
      etablissement: poser('etablissement'),
      possession: poser('possession'),
      montant: (montant, pid) => composer(pid, { ...composee(pid), montant }),
      associe: poser('associe'),
      ingredient: (ingredient, pid) => {
        const c = composee(pid);
        const { ingredient: _, ...sansIngredient } = c;
        composer(pid, ingredient === null ? sansIngredient : poserDansLeBrouillon(c, 'ingredient', ingredient, get().catalogue));
      },
      apport: (apport, pid) => {
        const c = composee(pid);
        composer(pid, { ...c, apports: { ...c.apports, [c.associe ?? pid]: apport } });
      },
      creancier: poser('creancier'),
      competence: poser('competence'),
      source: (source, pid) => {
        const c = composee(pid);
        const { sourceId: _, ...cibles } = c.cibles;
        composer(pid, source === null ? { ...c, cibles } : poserDansLeBrouillon(c, 'source', source, get().catalogue));
      },
      refus: (refus, pid) => refuserLaDette(get, set, pid, refus === 'aucun' ? undefined : refus),
      pratiquer: (_vrai, pid) => pratiquer(get, set, pid, composee(pid)),
    },
  } satisfies Partial<CorpsDesChoix>;
}

export function validationsDInterlude(get: Get, set: Set) {
  return {
    interlude: () => {
      const interlude = get().interlude;
      if (interlude?.phase === 'achats') {
        const rabais = fixerLaPhaseDInterlude(set, 'activities');
        if (rabais.length) get().ecrireAuJournal(rabais);
      }
      else cloreLInterlude(get, set);
    },
  } satisfies Partial<ValidationsDeFenetre>;
}

export function cloturesDInterlude(get: Get, set: Set) {
  return { activite: () => appliquerLActivite(get, set) } satisfies Partial<CloturesDuJet>;
}
