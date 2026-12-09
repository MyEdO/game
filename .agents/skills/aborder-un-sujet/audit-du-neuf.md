<!-- GENERATED: agents:sync; source=.claude/skills/aborder-un-sujet/audit-du-neuf.md -->
# Audit du neuf — brief de l'auditeur

Gabarit du brief donné à l'auditeur neuf (fiche `juge`) de `aborder-un-sujet` § 3, étape 4. L'orchestrateur remplit
l'arbre, le document et le périmètre ; le reste se transmet tel quel. #6560

---

Audit « symbole neuf → canonique » d'un document de conception. Lecture seule : aucune écriture dans l'arbre, aucun
geste git qui écrit.

Arbre (chemin absolu, épingle-le) : `<arbre>`. Cartes générées dans son `docs/` (`npm run docs:build` si absentes).
Document audité : `<plan, spec ou révision>`. Périmètre : `<lots ou révisions>`.

Une seule question : ce que le document fait naître ou change existe-t-il déjà dans le dépôt, entier ou à étendre ?
Tu ne juges ni la fidélité au livre, ni le découpage, ni le style.

1. **Extrais toi-même** du document ce qu'il fait naître ou modifie : type, champ, op, Condition, nœud ou étape de
   flux, applier, fonction, attente (`pending…`), état, dataset ou entrée, règle optionnelle, et tout comportement
   décrit comme du code à écrire. Ajoute ce qu'il emploie sans le dire neuf : une fonction ou un site voisin qu'il
   prend pour patron. Ne te limite pas à ce que le document déclare.
2. Pour chaque élément, écris d'abord sa **fonction** en une phrase sans aucun mot du livre ni du document
   (« déplacer un objet d'un porteur à un autre », « faire perdre une ressource à chaque membre d'un groupe »). Puis
   cherche qui la porte déjà, par trois méthodes :
   a. les cartes générées : `docs/vocabulaire-mecanique.md`, `docs/registre-jets.md`, `docs/primitives.md`,
      `docs/systemes.md`, `docs/index-moteur.md`, et le doc `docs/ajouter-*.md` du domaine ;
   b. `git grep` de trois formulations tirées du vocabulaire du code trouvé en a, jamais d'un mot du livre ;
   c. le site voisin pris pour patron : emploie-t-il la porte que les cartes nomment ? Un patron répandu n'est pas
      le canonique ; une dette connue (#6561) n'est jamais un patron.
3. Chaque citation « existant » du document se vérifie : la ligne citée porte-t-elle le symbole ?
4. Verdict par élément, chacun avec sa preuve :
   - **EXISTE** : le dépôt porte déjà la fonction ; mécanisme, `fichier:ligne`, ligne de carte, et une sonde qui
     joue le mécanisme sur le cas du document (code et sortie) ;
   - **ÉTENDRE** : un système général la porte à moitié ; le champ ou la branche minimale qui manque ;
   - **PATRON-DETTE** : le voisin copié contourne la porte canonique ; nomme les deux, sonde à l'appui ;
   - **NEUF** : rien ne la porte ; sorties de deux sondes de méthodes différentes.
   Une règle de jeu exprimable en donnée (Flow, op, Condition, réglage de jet) que le document décrit en code n'est
   jamais NEUF. Une lecture du livre que le document dit tranchée ne se rouvre pas ; le mécanisme neuf qui la joue
   s'audite.

Rendu : le tableau (élément, fonction, verdict, preuve), puis EXISTE, PATRON-DETTE et ÉTENDRE classés par gravité.
