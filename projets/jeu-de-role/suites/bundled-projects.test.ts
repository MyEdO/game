import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { entreeDe } from '../../../src/data/schemas/catalogue/catalogue';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assert, describe, it, expect } from 'vitest';
import { cheminDe, fautesDeProvenance, proseSourcees, type ProseSourcee } from '../../../src/noyau/provenanceDuPaquet.testkit';
import { dossierDesProjetsLivres, listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';
import { catalogueDuPaquet, paquetsJuges } from './projetsLivres.testkit';
import { violationsDesLivres } from '../../../scripts/source/porteDuSource.mjs';
import type { ProjectDoc } from '../../../src/noyau/documentDeProjet';
import { validateScene } from '../../../src/noyau/validateScene';
import { avisDialogueJamaisOuvert } from '../../../src/noyau/validateScene/recit';
import { refusDe } from '../../../src/noyau/porteDuProjet.testkit';
import { idDuCorps } from '../../../src/noyau/monde/scene';
import { emptyScene } from '../../../src/noyau/monde/sceneNeuve';
import { books, races } from '../../../src/data';
import { carriedFlows, racinesDeFlow, walkFlow } from '../../../src/noyau/moteur.testkit';
import type { Effect, Flow } from '../../../src/data/schemas/defs-scenes/effets';
import { coupeAuMot } from '../../../src/lib/coupeAuMot.mjs';
import { coDescendre, type PointDeDonnee } from '../../../src/data/schemas/grammaire/descente';
import { declarationProseNommee } from '../../../src/data/schemas/grammaire/prose';
import { projetSchema } from '../../../src/data/schemas/defs-scenes/projet';
import { identiteSchema, motifEnMot } from '../../../src/data/schemas/grammaire/campagne';
import { identitesDe, nommer } from '../../../src/noyau/monde/identites';
import { metaDesChamps } from '../../../src/data/schemas/grammaire/meta';
import { sexeSchema } from '../../../src/data/schemas/grammaire/valeurs/apparence';

/**
 * Garde TRANSVERSE (#809) : tout paquet livré `projets/<projet>/…/<x>-projet.json` doit se relire dans
 * le modèle COURANT — `parseProject` sans lever, avec une IDENTITÉ valide (`id`/`label`/
 * `versionContenu`, plats à la racine depuis #1467 L1b). Couvre TOUT paquet présent OU futur (`listerProjetsLivres()`,
 * jamais une liste de noms en dur), puis `validateScene` sans erreur. C'est
 * la garde du contenu COMMITÉ au format courant (#2404) : aucun chargement ne migre, un paquet d'une
 * autre forme rougit ici avant d'atteindre un joueur.
 */
const bundledFiles = listerProjetsLivres();

/** Erreurs de contenu d'un paquet, chacune NOMMANT son fautif (scène / portée / réf) — jamais un compte. */
const erreursParmi = (avis: ReturnType<typeof validateScene>): string[] =>
  avis.filter((w) => w.level === 'error').map((w) => `${w.sceneId} [${w.scope}${w.refId ? ` ${w.refId}` : ''}] ${w.message}`);
const erreursDe = (doc: Pick<ProjectDoc, 'scenes' | 'worldMap' | 'narratif'>): string[] => erreursParmi(validateScene(doc.scenes, doc.worldMap, doc.narratif));

/** TOUS les `Effect` posés par un paquet, chacun avec la scène qui le porte : chaque racine
 *  (`racinesDeFlow`), l'arbre entier (`walkFlow`) et les Flows portés par une feuille (`carriedFlows`). */
function effetsDuProjet(doc: Pick<ProjectDoc, 'scenes'>): { sceneId: string; eff: Effect }[] {
  const out: { sceneId: string; eff: Effect }[] = [];
  const marche = (flow: Flow, sceneId: string): void => {
    walkFlow(flow, (noeud) => {
      if (noeud.kind !== 'effet') return;
      out.push({ sceneId, eff: noeud.effet });
      for (const { flow: porte } of carriedFlows(noeud.effet)) marche(porte, sceneId);
    });
  };
  for (const sc of doc.scenes) for (const r of racinesDeFlow(sc)) marche(r.flow as Flow, sc.id);
  return out;
}

describe('paquets de campagne bundlés — se relisent tous dans le modèle COURANT (#809)', () => {
  it('au moins un paquet trouvé (la garde couvre réellement quelque chose)', () => {
    expect(bundledFiles.length).toBeGreaterThan(0);
  });

  /**
   * NON-VACUITÉ des gardes ci-dessous : chaque famille a un SUJET dans les paquets livrés. Aucun
   * compte n'est écrit — seulement « il en existe ». Une famille tombée à zéro rend sa garde muette :
   * le rouge dit laquelle, à charge de retirer la garde ou de rendre son sujet.
   */
  it('chaque famille de garde a au moins un sujet dans les paquets livrés', () => {
    const docs = bundledFiles.map((f) => paquetsJuges(lireProjetLivre)(f));
    const entites = docs.flatMap((d) => d.scenes.flatMap((sc) => sc.entities));
    const rencontres = docs.flatMap((d) => d.scenes.flatMap((sc) => sc.encounters));
    const muettes = Object.entries({
      'amélioration navale d’instance': entites.some((e) => e.upgrades?.length),
      'coffre à munitions de poste': entites.some((e) => (e.postes ?? []).some((p) => p.munitions)),
      'équipage exposé': entites.some((e) => e.equipage?.length),
      'marchand à archétype': entites.some((e) => e.merchant?.merchantArchetype),
      'CustomStatblock d’auteur': entites.some((e) => e.statblock),
      'victoire par seuil de Blessures': rencontres.some((enc) => enc.victoryCondition?.type === 'woundsThreshold'),
      'port par référence, que la porte résout': docs.some((d) => d.worldMap?.places.some((p) => p.port)),
      'dialogue joueur': docs.some((d) => d.scenes.some((sc) => sc.dialogues.length > 0)),
      'Effect de campagne': docs.some((d) => effetsDuProjet(d).length > 0),
    }).filter(([, sujet]) => !sujet).map(([nom]) => nom);
    expect(muettes, 'famille(s) de garde sans sujet — la garde ne mesure plus rien').toEqual([]);
  });

  it.each(bundledFiles.map((f) => [f] as const))('%s : parseProject ne lève pas sur son document GELÉ, et porte une identité valide', (file) => {
    const doc = paquetsJuges(lireProjetLivre)(file);
    expect(doc.id, `${file} : identité absente — régénérer via projectDoc()`).toBeTruthy();
    expect(typeof doc.id).toBe('string');
    expect(doc.id!.length).toBeGreaterThan(0);
    expect(typeof doc.label).toBe('string');
    expect(doc.label!.length).toBeGreaterThan(0);
    expect(typeof doc.versionContenu).toBe('number');
  });

  it('la FORME DISQUE d’un projet livré (prose adressée sans son texte) est refusée : `prose-non-materialisee`, chaque nœud à son chemin', () => {
    const disque = JSON.parse(readFileSync(join(dossierDesProjetsLivres(), 'jeu-de-role/campagnes/diligence/diligence-projet.json'), 'utf8')) as ProjectDoc;
    const scenes = disque.scenes.map(({ id, label }) => ({ ...emptyScene(id, 2, 2), label }));
    const presets = disque.narratif.presetsPnj;
    const adresses = presets.flatMap((p, i) => (p.profil && 'descRef' in p.profil ? [['narratif', 'presetsPnj', i, 'profil']] : []));
    expect(adresses.length, 'aucun preset adressé sur le disque : le refus ne mesurerait rien').toBeGreaterThan(0);
    const refus = refusDe({ ...disque, scenes });
    expect(refus.cause).toBe('prose-non-materialisee');
    expect(refus.fautes.map((f) => f.chemin)).toEqual(adresses);
    expect(refus.message).toContain(`Bloc narratif › PNJ « ${presets[Number(adresses[0][2])].id} » › profil`);
  });

  /**
   * Toute entité `personnage` porte un NOM affichable au combat : soit sa réf de catalogue (le label
   * vient de la créature/du véhicule, `creatureToCombatant`, `src/noyau/monde/spawn.ts`), soit le label de son
   * CustomStatblock d'auteur (`statblockToCombatant` lit `sb.label` SANS repli — un statbloc sans label spawne un
   * combattant anonyme).
   * Le `label` d'entité, lui, est facultatif : les ennemis de rencontre n'en portent pas.
   */
  it.each(bundledFiles.map((f) => [f] as const))('%s : toute entité PERSONNAGE porte un nom résoluble (réf, preset, ou label de statbloc)', (file) => {
    const doc = paquetsJuges(lireProjetLivre)(file);
    const presets = new Map((doc.narratif?.presetsPnj ?? []).map((p) => [p.id, p.profil]));
    const anonymes: string[] = [];
    for (const sc of doc.scenes)
      for (const e of sc.entities) {
        if (e.kind !== 'personnage') continue;
        if (!idDuCorps(e) && !e.statblock?.label && !e.label && !presets.get(e.presetId ?? '')?.label) anonymes.push(`${sc.id}:${e.id}`);
      }
    expect(anonymes, 'entité(s) de personnage sans nom — le combattant spawne anonyme (spawn.ts:339)').toEqual([]);
  });

  /** Et le CustomStatblock d'auteur porte SON label : `statblockToCombatant` le lit sans repli — le `label`
   *  d'entité ne le sauve pas, il n'est jamais consulté par ce chemin. */
  it.each(bundledFiles.map((f) => [f] as const))('%s : tout CustomStatblock d’auteur porte son label', (file) => {
    const doc = paquetsJuges(lireProjetLivre)(file);
    const fautifs = doc.scenes.flatMap((sc) => sc.entities.filter((e) => e.statblock && !e.statblock.label).map((e) => `${sc.id}:${e.id}`));
    expect(fautifs).toEqual([]);
  });

  /**
   * `validateScene` est le juge du CONTENU d'un projet (réfs cassées, connectivité, empreinte de spawn,
   * porte orpheline, arrivée de carte du monde — familles couvertes sur fixtures par
   * `noyau/validateScene-contenu.test.ts`). Un paquet livré ne part avec AUCUNE de ses erreurs : la garde
   * ne nomme ni scène ni contenu, elle relit le verdict du moteur sur ce que le glob trouve.
   */
  it.each(bundledFiles.map((f) => [f] as const))('%s : validateScene ne rend AUCUNE erreur, et chaque dialogue a son ouvreur (#1869)', (file) => {
    const { scenes, worldMap, narratif } = paquetsJuges(lireProjetLivre)(file);
    const avis = validateScene(scenes, worldMap, narratif, catalogueDuPaquet(file));
    expect(erreursParmi(avis)).toEqual([]);
    const jamaisOuverts = avis.filter((w) => w.refId && w.message === avisDialogueJamaisOuvert(w.refId)).map((w) => `${w.sceneId} › ${w.refId}`);
    expect(jamaisOuverts, 'donner le dialogue à une entité, l’ouvrir par un effet, ou le supprimer').toEqual([]);
  });

  /**
   * EFFETS DE CAMPAGNE, relus par glob — chacun est une RÉFÉRENCE, jamais une valeur devinée :
   * l'op `jauge` un facteur ou un score atteint, jamais une variation brute,
   * `setVessel` un véhicule du catalogue et un roster de rôles réels en effectif non nul,
   * `setObjective` un id d'objectif non vide (la pile est keyée par id STABLE).
   */
  it.each(bundledFiles.map((f) => [f] as const))('%s : tout Effect de campagne référence du catalogue (facteur de jauge, navire, rôles d’équipage, objectif)', (file) => {
    const doc = paquetsJuges(lireProjetLivre)(file);
    const fautifs: string[] = [];
    for (const { sceneId, eff } of effetsDuProjet(doc)) {
      if (eff.type === 'ops') {
        for (const o of eff.ops) if (o.op === 'jauge' && o.delta !== undefined) fautifs.push(`${sceneId} : op jauge « ${o.jauge.id} » sans facteur`);
      }
      if (eff.type === 'setVessel') {
        if (!entreeDe('vehicles', eff.navire.id, catalogueDuProcessus())) fautifs.push(`${sceneId} : setVessel « ${eff.navire.id} » absent de vehicles.json`);
        for (const hire of eff.crew ?? []) {
          if (!entreeDe('crewRoles', hire.role, catalogueDuProcessus())) fautifs.push(`${sceneId} : rôle d’équipage « ${hire.role} » absent de crew-roles.json`);
          if (hire.count <= 0) fautifs.push(`${sceneId} : rôle d’équipage « ${hire.role} » embauché à ${hire.count}`);
        }
      }
      if (eff.type === 'setObjective' && !eff.id) fautifs.push(`${sceneId} : setObjective sans id stable`);
    }
    expect(fautifs).toEqual([]);
  });

  /** Une condition de victoire par seuil de Blessures porte un seuil utile ; sa cible, le parse la juge parmi les membres. */
  it.each(bundledFiles.map((f) => [f] as const))('%s : toute victoire par seuil de Blessures porte un seuil dans ]0,100]', (file) => {
    const doc = paquetsJuges(lireProjetLivre)(file);
    const fautifs: string[] = [];
    for (const sc of doc.scenes) {
      for (const enc of sc.encounters) {
        const vc = enc.victoryCondition;
        if (vc?.type !== 'woundsThreshold') continue;
        if (!(vc.atOrBelowPercent > 0 && vc.atOrBelowPercent <= 100)) fautifs.push(`${sc.id}/${enc.id} : seuil ${vc.atOrBelowPercent} % hors ]0,100]`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  /**
   * ZÉRO jargon technique dans les textes JOUEUR (dialogues, journal, modales document, objectifs) :
   * le nom d'une op, d'un champ d'état ou d'une réf de folio n'a rien à faire sous les yeux du joueur.
   */
  it.each(bundledFiles.map((f) => [f] as const))('%s : aucun jargon technique dans les textes joueur', (file) => {
    const doc = paquetsJuges(lireProjetLivre)(file);
    const jargon = /`|INEXPRIMABLE|CONTOURN|\bstate\.|\bvessel\.|\bTODO\b|voyageEnMer\/|op:'testMod'|engine\/ops\.ts|adjustVessel|setVessel|setObjective|saboteurDR|factorId|woundsThreshold|[A-Z]{2,4} \d+ l\.\d/;
    const fautifs: string[] = [];
    for (const sc of doc.scenes)
      for (const d of sc.dialogues)
        for (const n of d.nodes) {
          if (n.desc && jargon.test(n.desc)) fautifs.push(`${sc.id}/${d.id}/${n.id} : node.desc`);
          for (const c of n.choix) if (jargon.test(c.label)) fautifs.push(`${sc.id}/${d.id}/${n.id} : choix « ${c.label} »`);
        }
    for (const { sceneId, eff } of effetsDuProjet(doc)) {
      if (eff.type === 'journal' && eff.desc && jargon.test(eff.desc)) fautifs.push(`${sceneId} : journal « ${eff.desc} »`);
      if (eff.type === 'setObjective' && eff.desc && jargon.test(eff.desc)) fautifs.push(`${sceneId} : objectif « ${eff.desc} »`);
    }
    // Les modales document lisent le registre (#679) : tout document du paquet, remis ou non.
    for (const d of doc.narratif.documents)
      if (jargon.test(d.titre) || jargon.test(d.prose)) fautifs.push(`narratif.documents « ${d.id} » : document « ${d.titre} »`);
    expect(fautifs).toEqual([]);
  });

  it('CONTRE-PREUVE : une réf de créature inexistante glissée dans une COPIE d’un paquet livré rougit la garde, en nommant la scène et l’entité', () => {
    // ⚠ copie EN MÉMOIRE — aucun fichier touché.
    const trouve = bundledFiles
      .map((file) => ({ file, doc: paquetsJuges(lireProjetLivre)(file) }))
      .flatMap(({ file, doc }) =>
        doc.scenes.flatMap((sc) =>
          sc.entities
            .filter((e) => e.kind === 'personnage' && e.creature && !e.statblock && !e.presetId)
            .map((e) => ({ file, doc, sceneId: sc.id, entityId: e.id, entity: e })),
        ),
      )[0];
    expect(trouve, 'aucun paquet livré ne porte de personnage à réf de bestiaire — la contre-preuve n’a plus de sujet').toBeTruthy();
    const { doc, sceneId, entityId, entity } = trouve!;
    const casse = {
      ...doc,
      scenes: doc.scenes.map((sc) =>
        sc.id !== sceneId ? sc : { ...sc, entities: sc.entities.map((e) => (e === entity ? { ...e, creature: { id: 'creature-qui-n-existe-pas' } } : e)) },
      ),
    };
    const erreurs = erreursDe(casse);
    expect(erreurs.some((m) => m.includes(sceneId) && m.includes(entityId) && m.includes('creature-qui-n-existe-pas'))).toBe(true);
  });

  it('CONTRE-PREUVE : une transition vers une scène inconnue glissée dans une COPIE d’un paquet livré rougit `validateScene`, en NOMMANT la cible', () => {
    // ⚠ copie EN MÉMOIRE — aucun fichier touché. Le projet vivant de l'éditeur ne repasse pas par le schéma du
    // projet, qui juge la cible au parse : `validateScene` la juge pour lui.
    const CIBLE = 'scene-qui-n-existe-pas';
    const trouve = bundledFiles
      .map((file) => structuredClone(paquetsJuges(lireProjetLivre)(file)))
      .flatMap((doc) => effetsDuProjet(doc).filter(({ eff }) => eff.type === 'transition').map(({ eff }) => ({ doc, eff })))[0];
    expect(trouve, 'aucun paquet livré ne porte de transition — la contre-preuve n’a plus de sujet').toBeTruthy();
    const { doc, eff } = trouve!;
    (eff as Extract<Effect, { type: 'transition' }>).scene = { id: CIBLE };
    expect(erreursDe(doc).some((m) => m.includes(CIBLE)), 'la transition pendante n’est pas rapportée').toBe(true);
  });
});

/**
 * Règle stricte 5 — une prose de campagne qui DÉCLARE sa source en est un COPIÉ/COLLÉ : chacun de ses
 * paragraphes se retrouve À L'OCTET dans le livre déclaré. Le livre se résout par le REGISTRE
 * (`books.json`, champ `dir` — patron `src/data/book-source-integrity.test.ts`), jamais par un chemin
 * écrit à la main, et AUCUN numéro de ligne du `Source/` n'est cité (AGENTS.md § Sources VF : la
 * ré-extraction Marker 2026-06-22 les a fait dériver, le texte non). Garde TRANSVERSE : le même glob de
 * paquets livrés, aucune scène ni aucun titre nommé.
 */
type Citation = { book: string; texte: string; manque: string };

/** Le `manque` de chaque citation dont le `texte` n'est pas À L'OCTET dans le texte de son livre (`book`), chapitres
 *  joints, ni dans un de ses blocs, recollés au saut de folio comme les sert une prose adressée : la porte du Source lit les seuls livres cités (`violationsDesLivres`) et rend les violations. */
const absentsDeLeurLivre = (citations: Citation[]): string[] =>
  violationsDesLivres((chapitres, cites) => {
    const livre = chapitres.flatMap((c) => [c.texte, ...c.parse.sections.flatMap((s) => s.blocks.map((b) => b.md))]).join('\n');
    return cites.filter((c) => !livre.includes(c.texte)).map((c) => c.manque);
  }, { cites: citations }).map((v) => v.violation);

const prosesSourcees = bundledFiles.flatMap((file) => {
  const out: ProseSourcee[] = [];
  proseSourcees(paquetsJuges(lireProjetLivre)(file), file, out);
  return out;
});

describe('prose de campagne SOURCÉE — copiée À L’OCTET du livre déclaré (règle stricte 5)', () => {
  it('chaque preset à prose ADRESSÉE y est jugé sur sa prose SERVIE (`lireProjetLivre`) : l’adresse ne sort pas de la garde (#680)', () => {
    const vus = new Set(prosesSourcees.map((p) => p.chemin));
    const adresses = bundledFiles.flatMap((rel) => {
      const disque = JSON.parse(readFileSync(join(__dirname, '..', '..', rel), 'utf8')) as {
        narratif?: { presetsPnj?: { id: string; profil?: { descRef?: unknown } }[] };
      };
      return (disque.narratif?.presetsPnj ?? [])
        .filter((p) => p.profil?.descRef !== undefined)
        .map((p) => `${rel}.narratif.presetsPnj[${p.id}].profil.desc`);
    });
    expect(adresses.length, 'aucun preset adressé dans les paquets livrés — l’assertion ne mesurerait rien').toBeGreaterThan(0);
    expect(adresses.filter((c) => !vus.has(c))).toEqual([]);
  });

  it('chaque prose sourcée déclare un livre du REGISTRE et son folio', () => {
    const ids = new Set<string>(books.map((b) => b.id));
    const fautives = prosesSourcees.flatMap((p) => {
      if (typeof p.source.book !== 'string' || !ids.has(p.source.book)) return [`${p.chemin} : book « ${String(p.source.book)} » absent de books.json`];
      if (typeof p.source.page !== 'number') return [`${p.chemin} : folio manquant (source.page)`];
      return [];
    });
    expect(fautives).toEqual([]);
  });

  it('chaque paragraphe d’une prose sourcée est contenu À L’OCTET dans son livre', () => {
    const vides: string[] = [];
    const citations = prosesSourcees.flatMap((p): Citation[] => {
      const book = p.source.book;
      if (typeof book !== 'string' || !books.some((b) => b.id === book)) return [];
      const paragraphes = p.texte.split('\n\n').map((paragraphe) => paragraphe.trim()).filter((paragraphe) => paragraphe.length > 0);
      // Une prose VIDE qui déclare une source ne cite plus rien, et « chaque paragraphe est dans le
      // livre » y serait vrai sans rien vérifier : c'est l'anomalie elle-même.
      if (paragraphes.length === 0) vides.push(`${p.chemin} → ${book} : prose VIDE alors qu’elle déclare une source`);
      return paragraphes.map((paragraphe) => ({
        book,
        texte: paragraphe,
        manque: `${p.chemin} → ${book} : « ${coupeAuMot(paragraphe, 60)} » absent du livre (reformulation ou typographie « corrigée »)`,
      }));
    });
    expect([...vides, ...absentsDeLeurLivre(citations)]).toEqual([]);
  });
});

describe('provenance locale, références présentes résolubles et régime documentaire canonique (#2001)', () => {
  it.each(bundledFiles.map((f) => [f] as const))('%s : provenance locale, références présentes résolubles et régime documentaire canonique', (file) => {
    expect(fautesDeProvenance(paquetsJuges(lireProjetLivre)(file), file)).toEqual([]);
  });
});

/** Les proses de PAQUET d'un projet (champs déclarés par `PROSES_NOMMEES`), par co-descente. */
function prosesDePaquet(projet: unknown): string[] {
  const out: string[] = [];
  coDescendre(projetSchema, projet, (p) => {
    const d = p.noeuds.map(declarationProseNommee).find((x) => x !== undefined);
    const texte = d && p.valeur && typeof p.valeur === 'object' ? (p.valeur as Record<string, unknown>)[d.champ] : undefined;
    if (typeof texte === 'string') out.push(texte);
  });
  return out;
}

/** Un point sous une identité (`identiteSchema`) : ses valeurs ne s'affichent que par `nommer`, jamais telles quelles. */
const sousIdentite = (p: PointDeDonnee): boolean => {
  for (let a: PointDeDonnee | undefined = p; a; a = a.parent) if (a.noeuds.includes(identiteSchema)) return true;
  return false;
};

/** Les textes de régime `designation` d'un projet rendus VERBATIM (`MetaChamp.texte.regime`, au nœud parent du champ). */
function textesDeDesignation(projet: unknown): { chemin: string; texte: string }[] {
  const out: { chemin: string; texte: string }[] = [];
  coDescendre(projetSchema, projet, (p) => {
    const cle = p.chemin[p.chemin.length - 1];
    if (typeof p.valeur !== 'string' || typeof cle !== 'string' || !p.parent || sousIdentite(p)) return;
    if (p.parent.noeuds.some((n) => metaDesChamps(n)?.[cle]?.texte?.regime === 'designation')) out.push({ chemin: cheminDe(p), texte: p.valeur });
  });
  return out;
}

function fautesDeDesignation(projet: ProjectDoc, fichier: string): string[] {
  const ancres = projet.narratif.etats.flatMap((e) => (e.forme.kind === 'membre' ? e.forme.identite?.ancres ?? [] : []));
  if (!ancres.length) return [];
  const motif = motifEnMot(ancres);
  return textesDeDesignation(projet).filter((t) => motif.test(t.texte)).map((t) => `${fichier}${t.chemin} : « ${t.texte} »`);
}

describe('identité d’un état `heros` dans les paquets livrés (EDO 16 l.37-52, #686)', () => {
  const projets = bundledFiles.map((f) => ({ f, p: paquetsJuges(lireProjetLivre)(f) }));
  const identites = projets.flatMap(({ f, p }) => p.narratif.etats.flatMap((e) => (e.forme.kind === 'membre' && e.forme.identite ? [{ f, p, etat: e.id, identite: e.forme.identite }] : [])));

  it('au moins une identité livrée (la garde couvre réellement quelque chose)', () => {
    expect(identites.length).toBeGreaterThan(0);
  });

  it('chaque valeur `source` est contenue À L’OCTET dans son livre', () => {
    const citations = identites.flatMap(({ f, etat, identite }) => identite.lignes.flatMap((l) => l.valeurs
      .flatMap((v): Citation[] => (v.source
        ? [{ book: v.source.book, texte: v.value, manque: `${f} ${etat} ${l.race} ${l.sex} ${v.repere} : « ${v.value} » absent de ${v.source.book}` }]
        : []))));
    expect(absentsDeLeurLivre(citations)).toEqual([]);
  });

  it('chaque repère est EFFECTIVEMENT substitué au moins une fois (un repère masqué par un plus long est mort)', () => {
    const morts = identites.flatMap(({ f, p, etat, identite }) => {
      const marques = identitesDe(new Map(identite.reperes.map((r) => [r.fragment, `\uE000${r.id}\uE000`])));
      const tires = new Set(prosesDePaquet(p).flatMap((t) => [...nommer(t, marques).matchAll(/\uE000([^\uE000]+)\uE000/g)].map((m) => m[1])));
      return identite.reperes.filter((r) => !tires.has(r.id)).map((r) => `${f} ${etat} : repère « ${r.id} » jamais substitué`);
    });
    expect(morts).toEqual([]);
  });

  it('aucune ancre dans un texte de régime `designation` : la désignation ne dévoile pas le nom', () => {
    expect(projets.flatMap(({ f, p }) => fautesDeDesignation(p, f))).toEqual([]);
  });

  it('repère une ancre dans le libellé du profil d’un PNJ précomposé', () => {
    const fichier = 'jeu-de-role/campagnes/diligence/diligence-projet.json';
    const id = 'edo-fhluger-dagh';
    const label = 'Kastor Lieberung';
    const projet: ProjectDoc = structuredClone({ ...paquetsJuges(lireProjetLivre)(fichier), scenes: [] });
    const profil = projet.narratif.presetsPnj.find((pnj) => pnj.id === id)?.profil;
    assert(profil, `Profil de ${id} dans ${fichier}`);
    profil.label = label;

    expect(fautesDeDesignation(projet, fichier)).toEqual([
      `${fichier}.narratif.presetsPnj[${id}].profil.label : « ${label} »`,
    ]);
  });

  it('chaque identité couvre la totalité race du catalogue × sexe', () => {
    const manquants = identites.flatMap(({ f, etat, identite }) => races.map((r) => r.id).flatMap((espece) => sexeSchema.options
      .filter((sexe) => !identite.lignes.some((l) => l.race === espece && l.sex === sexe))
      .map((sexe) => `${f} ${etat} : ${espece} ${sexe}`)));
    expect(manquants).toEqual([]);
  });
});
