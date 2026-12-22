/**
 * La file d'écriture de l'Atelier des villes, sans DOM : elle lit la ville au dépôt servi (`GET villes/<id>`), garde la
 * base écrite, et envoie par `PUT villes/<id>` les seuls secteurs dont l'objet diffère de la base, une écriture en vol
 * à la fois (`hotes/godot/servir.mjs`, section « Villes »). La porte lui passe chaque nouvel état des secteurs dans le
 * tour du geste, puis appelle l'envoi après l'image ; la file rend son état, que la porte affiche.
 */
import { tableTotale } from '../../src/lib/tableTotale';
import type { EcritureDeLaVille, EtatDeLEcriture, SecteurEcrit } from '../../hotes/pions/pageDAtelierDeVille';

/** Le délai avant de rejouer un envoi tombé en panne, en ms. */
const REPRISE_APRES_PANNE_MS = 2000;

/** La réponse du serveur à un envoi : son statut et son corps JSON, ou `null` sans réponse (réseau coupé). */
type Reponse = { statut: number; corps: { raison?: string; secteur?: string; empreintes?: Record<string, number> } } | null;

/** La file d'écriture de la ville `id`, dont `empreintes` sont celles que le serveur a rendues à sa lecture. */
export function fileDEcriture(id: string, empreintesLues: Record<string, number>): EcritureDeLaVille {
  const base = new Map<string, SecteurEcrit>();
  const empreintes = new Map(Object.entries(empreintesLues));
  /** Pour chaque secteur refusé, l'objet refusé, ou `null` pour un retrait refusé. */
  const refuses = new Map<string, SecteurEcrit | null>();
  let courant: readonly SecteurEcrit[] = [];
  let enVol: { ecrits: SecteurEcrit[]; retires: string[] } | undefined;
  let bloquee: string | undefined;
  let panne: string | undefined;
  let refus: string | undefined;
  let reprise: ReturnType<typeof setTimeout> | undefined;
  const abonnes: ((etat: EtatDeLEcriture) => void)[] = [];

  /** Les secteurs à écrire (objet autre que celui de la base, hors refus) et les ids à retirer (hors retraits refusés). */
  function ecart() {
    const presents = new Set(courant.map((s) => s.id));
    const ecrits = courant.filter((s) => base.get(s.id) !== s && refuses.get(s.id) !== s);
    const retires = [...base.keys()].filter((sid) => !presents.has(sid) && refuses.get(sid) !== null);
    return { ecrits, retires };
  }
  /** Les refus encore actifs : ceux dont l'objet, ou l'absence, est encore celui de l'état courant. */
  function refusActifs(): string[] {
    const parId = new Map(courant.map((s) => [s.id, s]));
    return [...refuses].filter(([sid, objet]) => (objet === null ? !parId.has(sid) : parId.get(sid) === objet)).map(([sid]) => sid);
  }
  function etat(): EtatDeLEcriture {
    const { ecrits, retires } = ecart();
    const enAttente = [...new Set([...ecrits.map((s) => s.id), ...retires, ...(enVol ? [...enVol.ecrits.map((s) => s.id), ...enVol.retires] : [])])];
    const actifs = refusActifs();
    const secteurs = (ids: string[]) => (ids.length ? ` Secteurs non écrits : ${ids.join(', ')}.` : '');
    if (bloquee) return { ecriture: 'echec', texte: `${bloquee}${secteurs(enAttente)}` };
    if (actifs.length) return { ecriture: 'echec', texte: `${refus ?? 'Écriture refusée'}${secteurs([...new Set([...actifs, ...enAttente])])}` };
    if (panne) return { ecriture: 'echec', texte: `${panne}${secteurs(enAttente)}` };
    if (!enAttente.length) return { ecriture: 'a-jour', texte: 'Ville écrite.' };
    return { ecriture: 'en-cours', texte: `Écriture en cours.${secteurs(enAttente)}` };
  }
  function publier() {
    const e = etat();
    for (const f of abonnes) f(e);
  }

  async function poster(corps: unknown): Promise<Reponse> {
    try {
      const r = await fetch(`villes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(corps) });
      return { statut: r.status, corps: await r.json().catch(() => ({})) };
    } catch {
      return null;
    }
  }

  function envoyer() {
    clearTimeout(reprise);
    reprise = undefined;
    if (enVol || bloquee) return;
    const { ecrits, retires } = ecart();
    if (!ecrits.length && !retires.length) return publier();
    const places = new Set([...base.keys(), ...ecrits.map((s) => s.id)]);
    const secteurs = ecrits.map((s) => {
      const rang = courant.indexOf(s);
      const avant = courant.slice(0, rang).reverse().find((p) => places.has(p.id));
      return { apres: avant?.id ?? null, secteur: s };
    });
    const attendues = tableTotale([...ecrits.map((s) => s.id), ...retires], (sid) => empreintes.get(sid) ?? null);
    enVol = { ecrits, retires };
    publier();
    void poster({ id, secteurs, retires, attendues }).then(recevoir);
  }

  function recevoir(reponse: Reponse) {
    const vol = enVol!;
    enVol = undefined;
    if (reponse?.statut === 200) {
      for (const s of vol.ecrits) {
        base.set(s.id, s);
        empreintes.set(s.id, reponse.corps.empreintes![s.id]);
        refuses.delete(s.id);
      }
      for (const sid of vol.retires) {
        base.delete(sid);
        empreintes.delete(sid);
        refuses.delete(sid);
      }
      panne = undefined;
      return envoyer();
    }
    if (reponse?.statut === 409) {
      bloquee = 'Ville modifiée ailleurs : rechargez.';
      return publier();
    }
    if (reponse && [404, 413, 422].includes(reponse.statut)) {
      panne = undefined;
      refus = `Écriture refusée (${reponse.statut}) : ${reponse.corps.raison ?? 'sans raison'}.`;
      const envoyes = [...vol.ecrits.map((s) => s.id), ...vol.retires];
      const nomme = envoyes.includes(reponse.corps.secteur ?? '') ? reponse.corps.secteur : undefined;
      for (const s of vol.ecrits) if (nomme === undefined || nomme === s.id) refuses.set(s.id, s);
      for (const sid of vol.retires) if (nomme === undefined || nomme === sid) refuses.set(sid, null);
      return envoyer();
    }
    panne = 'Écriture en attente : serveur injoignable.';
    publier();
    reprise = setTimeout(envoyer, REPRISE_APRES_PANNE_MS);
  }

  return {
    ouvrir(secteurs) {
      courant = secteurs;
      base.clear();
      for (const s of secteurs) base.set(s.id, s);
      publier();
    },
    geste(secteurs) {
      courant = secteurs;
      publier();
    },
    envoyer,
    suivre(f) {
      abonnes.push(f);
      f(etat());
    },
  };
}

/** La ville `id` lue au dépôt servi, et sa file d'écriture ; `undefined` si aucun dépôt n'est servi (`GET villes/` ne
 *  rend pas la liste des villes). Une ville absente du dépôt servi, ou qui ne se lit pas, lève. */
export async function villeDuDepot(id: string): Promise<{ ville: unknown; ecriture: EcritureDeLaVille } | undefined> {
  const liste = await fetch('villes/').then((r) => (r.ok ? r.json() : undefined), () => undefined).catch(() => undefined);
  if (!Array.isArray(liste)) return undefined;
  if (!liste.includes(id)) throw new Error(`Ville absente du dépôt servi : ${id}`);
  const r = await fetch(`villes/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error(`Lecture de la ville ${id} au dépôt servi : ${r.status}`);
  const { ville, empreintes } = await r.json() as { ville: unknown; empreintes: Record<string, number> };
  return { ville, ecriture: fileDEcriture(id, empreintes) };
}
