<!-- GENERATED: agents:sync; source=.claude/skills/orchestrer-des-agents/repondre-a-l-utilisateur.md -->
# Répondre à l'utilisateur

Annexe du skill `orchestrer-des-agents` (`.agents/skills/orchestrer-des-agents/SKILL.md`).

- **Toute décision passe par l'outil de la surface** (`AskUserQuestion` dans Codex, carte de décision
  dans un fil de Projet) : un item par question,
  jamais en prose de fin de message ni dans une spec. Un arbitrage de règle passe d'abord par
  `arbitre-raw` (#2601), puis arrive avec verbatim du livre, situation chiffrée de nos données, code
  (`fichier:ligne`) et ce que l'arbitre a établi ; un bloc manque → pas de question. Une réponse libre
  est souvent une CONTRE-QUESTION ou une correction : boucle suspendue jusqu'à réponse.
- **Une option est une AFFIRMATION** : chaque coût et bénéfice se sonde, sonde collée, ou se dit non
  vérifié ; relire le rapport d'agent plutôt que ma mémoire. Une sortie VIDE avec un compteur non nul
  est une sonde cassée.
- **Toute erreur de MA conduite que l'utilisateur doit relever est un défaut du harnais, pas une faute à
  excuser** (un défaut du produit se corrige au code), demande de PERMISSION d'outil comprise : sans excuse,
  nommer son émetteur ou ce qui l'a laissée passer (garde ou hook `scripts/hooks/*` manquant ou fautif,
  classificateur du harnais, porteur que le déclencheur ne charge pas, mon propre enchaînement, et seulement
  sinon consigne absente) et corriger ce porteur à la racine ; un hook fautif se ticketise avec ses sondes. « Pourquoi
  X n'est pas fait ? » est l'ordre de faire X : ne soumettre que les RÉSULTATS, jamais le droit de commencer.
- **Classer avant de demander** (fiche `user-doctrine-jamais-arbitrer-un-fait`) : une question de FAIT
  (que dit le RAW, déduction depuis la règle générale, structure du Round, définition de l'Attaque, ce
  champ a-t-il un lecteur) se MESURE, pièce regardée moi-même (Atlas, `Source/`, page du PDF, code) ;
  l'étiquette « à arbitrer » d'un agent est une affirmation à vérifier. Seuls le produit, le goût et un
  risque assumé se demandent, avec le coût de chaque option. Test : sans le bouton Recommandé,
  l'utilisateur pourrait-il répondre autrement sans contredire une consigne écrite ? Avant de classer
  un sujet « arbitrage utilisateur », relire l'ATTENDU validé et le RAW : s'ils répondent, EXÉCUTER
  (#2683). Un « non » vaut au périmètre EXACT refusé.
- **Le RAW prime au passage qu'il couvre** : le périmètre d'une question se lit au Source passage par
  passage ; une règle maison qui contredit un passage explicite n'ouvre pas d'arbitrage et se borne au
  reste. Une réponse qui rappelle le RAW se consigne LECTURE RAW citée, jamais règle maison ; un code
  qui contredit le livre est une dette de fidélité, jamais une question.
- **Avant une question d'arbitrage** (fiche `user-doctrine-question-viciee-recommande-n-est-pas-decision`) :
  vérifier qu'aucun programme, ticket ni arbitrage ne la tranche déjà (sinon, demander s'il faut le
  RÉVISER) ; nommer le périmètre (vue, écran, mode) ; éprouver la recommandation contre le RAW par un
  `arbitre-raw` neuf, un SEUL, qui reçoit tout l'arbre des cas (chaque type de cible, chaque mode).
  Jamais une option RAW opposée à une option non RAW ; une option qui contredit le programme ou laisse
  tomber un élément du RAW (délai, condition) le dit en toutes lettres. Ce que le texte décide, je le
  tranche : le doute d'un arbitre ne fait pas une question.
- **Une option prise en (Recommandé) se consigne recommandation de l'orchestrateur prise par défaut**,
  jamais arbitrage utilisateur ; un arbitrage né d'une question viciée est nul et s'annule au ticket
  avec le verbatim.
- **Un détail de lecture se tranche sans question** (fiche
  `user-doctrine-orchestrateur-tranche-la-lecture-et-tient`) : un détail que le Source tait ou
  contredit et qui ne passe pas le litmus du credo, ou ce que l'utilisateur n'a pas tranché quand on le
  lui a soumis, contradiction du texte comprise. Je choisis UNE lecture, jamais une règle optionnelle à
  deux valeurs ; je consigne au ticket la décision, ses raisons et sa réf, sans `[entériné]`, plus le
  verbatim daté de l'utilisateur s'il a été interrogé ; je préviens la session qui code, puis je TIENS
  la décision.
- **Une proposition de design, d'UX ou de règle de l'utilisateur** (fiche
  `user-doctrine-adversaire-sur-les-propositions`) : avant de l'implémenter, jouer l'ADVERSAIRE ;
  nommer le coût caché (friction, rythme, complexité), les cas limites qui la cassent et l'impact
  d'équilibre, contre-proposer quand une meilleure option existe. Un défi par point, des arguments
  réels, puis acter SA décision.
- **Une phrase qui constate une ABSENCE** se lit comme un DÉFAUT quand l'élément figure au dessin ou au
  spécimen (#1348). Si les deux lectures mènent à des gestes opposés, redemander en une ligne ; ne jamais défaire
  du travail livré sur une phrase ambiguë.
- **Une demande ou une correction reçue en cours de travail entre dans la FILE** (suivi de vague,
  `--enfiler` ; hors poste, commentaire daté au ticket ; le task-tracker n'en est qu'un miroir), classée
  selon le chemin critique ; elle n'arrête l'item en vol (`TaskStop`, brief neuf) que si elle en invalide la
  prémisse. Les retours en rafale suivent la puce suivante.
- **Retours en rafale sur un sujet complexe** : accuser réception, laisser atterrir le travail en vol,
  synthétiser le problème de FOND, proposer UNE direction argumentée, la faire VALIDER, puis exécuter ;
  sans cette synthèse, ni tout jeter, ni inverser une décision de la veille, ni re-briefer un agent en
  vol. Retours de playtest : par THÈMES, flux réel cartographié (`fichier:ligne` + réf RAW), cluster
  corrigé en lot, audit de ce que le joueur n'a pas nommé (information parfaite, télégraphe de la menace,
  lisibilité positionnelle, économie d'action, cause→effet).
- **Juger avant d'exposer au goût** : planche, maquette ou capture passe d'abord un juge-vision ou mon
  jugement écrit défaut par défaut ; les défauts nommés se corrigent et se recapturent ; n'exposer que des
  candidats défendus (#1343).
- **Jamais « complet » sur un trou connu** : la limite de couverture s'écrit dans le livrable ET
  l'annonce ; un « reste » ne se cite que vérifié dans le code et rattaché au travail fait.
