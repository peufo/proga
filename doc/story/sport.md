# Story : une banque d'exercices et un grand arbre

Statut : décisions prises du 2026-12-28 au 2026-12-29, première version en place. La session complète, à plusieurs objectifs et selon le matériel, est en place aussi : voir « Une session ». Maquettes : [step-formats.html](../mockups/step-formats.html) (une étape en trois formats, en place), [sport-tree.html](../mockups/sport-tree.html) (l'arbre, à relire) et [sport-navigation.html](../mockups/sport-navigation.html) (première version, quand le sport devait vivre dans Poj à côté des cartes ; ses données et son programme sont fictifs).

## Le besoin

Jonas veut s'entraîner (calisthénie, exercice physique) en visant une compétence et en voyant les étapes qui y mènent, un peu comme dans un jeu vidéo.

Les applications existantes y ajoutent des défis et des programmes qui relèvent plus du marketing que du suivi.

## Décisions de Jonas (2026-12-28 et 2026-12-29)

- **Usage personnel, pour tester.** Comptes multiples, droits et contributions de tous sont écartés pour l'instant. L'architecture doit seulement permettre d'y passer plus tard.
- **La banque d'exercices et l'arbre sont deux choses séparées.** On ajoute et on modifie des exercices d'un côté, on manipule l'arbre de l'autre.
- **Un seul grand arbre, pas plusieurs, mais sans racine unique.** Il a plusieurs points de départ : les étapes qui n'en demandent aucune autre. Les feuilles sont les figures les plus techniques ; les branches se relient entre elles. *Rejeté :* « Marcher » comme racine commune, qui n'est un vrai prérequis de rien et n'apporte rien.
- **L'arbre s'affiche en grille serrée, le domaine en signe sur chaque case** (décision du 2026-12-30). Les dépendances vont vers la droite, et les progressions courtes se partagent les lignes. Pas de zoom : une carte libre à zoomer a été essayée et écartée (« c'est le bordel »). *Rejeté :* une rangée par catégorie, 18 lignes dès la deuxième figure pour 34 étapes, contre 7 ; et le renforcement regroupé sous les figures, 11 lignes.
- **Un exercice est un dossier**, avec les fichiers qui produisent son rendu et toutes ses métadonnées.
- **Le rendu est une animation jouée sur l'appareil**, avec un avatar au choix. Voir « Les animations » plus bas.
- **Notre propre catalogue d'exercices**, au poids du corps et orienté calisthénie (handstand, L-sit, planche), fondé à terme sur une recherche approfondie de la littérature scientifique. [free-exercise-db](https://github.com/yuhonas/free-exercise-db) est trop léger et peu adapté.
- **Pas d'agenda : on vise un entraînement chaque jour**, plus léger certains jours. *Rejeté :* les jours fixes (lundi, mercredi, vendredi), retenus dans un premier temps, et un nombre de séances par semaine.
- **Une suite de jours, avec une tolérance.** Un jour raté ne casse pas la suite, deux jours ratés d'affilée la cassent. Elle s'affiche « Série de 19 jours » : seuls les jours entraînés comptent, pas le jour toléré. Cela revient sur l'exclusion des séries de régularité ; les défis, les badges et les records restent exclus. Ailleurs que dans ce compteur (Jonas, 2026-12-31), on écrit « suite » et non « série », mot réservé aux séries d'un exercice.
- **Un résultat garde toutes ses séries**, chacune avec sa valeur. *Rejeté :* une seule valeur par résultat, qui perd « 3 séries de 8 » sans rattrapage possible.
- **Un jour compte dès qu'une série est notée**, quel que soit l'exercice, souplesse comprise. Une session légère ne pousse donc pas à forcer. *Rejeté :* un bouton « session légère » sans rien saisir, et un minimum de séries par jour.
- **Une seule bonne série franchit une étape.** Le critère est une valeur, par exemple « 10 s » ou « 8 répétitions » : simple à lire et à appliquer. On sait soi-même si on est en forme ou non. *Rejeté :* plusieurs séries dans la séance, ou une confirmation sur deux séances.
- **On ne prouve pas ce qu'on sait déjà faire.** Franchir une étape acquiert toutes les étapes obligatoires d'avant. On peut aussi déclarer une étape « déjà acquise », sans créer de faux résultat.
- **L'arbre est un fichier versionné, séparé de la banque.** Un script le contrôle et l'app l'affiche sans le modifier. *Rejeté pour la première version :* l'arbre en base avec un éditeur dans l'app, trop coûteux pour un seul utilisateur. Le passer en base plus tard reste possible, car les résultats n'en dépendent pas.
- **Un exercice a un domaine principal et des domaines secondaires.** Le principal donne son signe dans la grille, les secondaires serviront aux filtres. Liste fermée, contrôlée par le script : tirage, gainage, poussée, équilibre, souplesse, jambes. Ni « bras » (les muscles sont déjà dans la fiche) ni « force » (elle s'appliquerait à presque tout). *Rejeté :* des tags sans domaine principal, qui dupliquent les étapes et leurs liens ; *remis à plus tard :* le choix des axes.
- **L'app dose la session, par une règle fixe et lisible.** Elle dit quoi faire, combien de séries, à quel objectif et avec quel repos. Voir « Une session ». *Rejeté :* un dosage fixe par étape, trop dur au début et trop facile à la fin, et une app qui ne fait que noter.
- **On vise une session difficile, pas l'échec musculaire.** Un seul retour par exercice, après la dernière série : facile, bien dosé ou échec. *Rejeté :* une question après chaque série, trop de saisie, et aucune question, qui ne voit pas quand c'est trop facile.
- **Une saisie se corrige.** On peut modifier ou supprimer un résultat, et retirer un acquis déclaré.
- **On ne durcit pas un critère, on ajoute une étape après** (L-sit 10 s, puis 15 s). Sinon, des étapes déjà franchies se perdent.
- **Les identifiants des étapes et des exercices ne changent plus, la mesure d'un exercice non plus.** Un exercice se retire sans supprimer son dossier, car des résultats peuvent s'y référer.
- **Les dépendances seules placent une étape de gauche à droite** (décision du 2026-12-30). Une étape vient juste après ce qu'elle demande, sans niveau affiché. *Rejeté :* une difficulté de 1 à 10 notée à la main, qui décalait des points de départ, laissait des colonnes vides et ne servait à rien d'autre.
- **L'app demande une connexion.** Un résultat se note après coup, à la bonne date, si le réseau manque pendant l'entraînement. *Rejeté pour la première version :* la saisie hors ligne.
- **Ne pas construire une encyclopédie.** On prend du contenu à diverses sources, on l'ajuste, et on juge le résultat.

## Modèle (validé le 2026-12-29)

| Donnée | Contenu | Où |
| --- | --- | --- |
| **Exercice** | nom, domaine principal, domaines secondaires, mesure (secondes ou répétitions), s'il se fait d'un côté puis de l'autre (`oneSided`), muscles, points d'attention, sources, mouvement. Ne sait rien de l'arbre. | un dossier versionné |
| **Arbre** | un seul, fait d'étapes. Une étape a son propre identifiant, un exercice, un critère, un nombre de séries, un repos, un cran de progression, les étapes d'avant. Les étapes facultatives viendront plus tard. | un fichier versionné |
| **Résultat** | un exercice, une date, une liste de séries avec leur valeur. S'il vient d'une session : l'étape visée par cette session, l'objectif du jour, le retour (facile, bien dosé, échec, ou aucun pour un exercice interrompu et un essai au critère) et si elle était légère. Jamais rattaché à une étape. | base |
| **Acquis déclaré** | une étape que l'on sait déjà faire, et la date de la déclaration. | base |
| **Objectif** | une étape. Plusieurs suivis à la fois, chacun une seule fois. | base |

Le reste se calcule, sans être enregistré :

- **franchie :** une série atteint le critère, l'étape est déclarée acquise, ou une étape franchie la demande (directement ou non) comme étape obligatoire ;
- **en cours :** l'étape n'est pas franchie, et toutes les étapes obligatoires juste avant le sont. Un point de départ est donc en cours tant qu'il n'est pas franchi ;
- **chemin :** l'étape visée et toutes les étapes obligatoires qui y mènent. « L'arbre de la planche » n'est donc rien d'autre que son chemin ;
- **avancement :** la somme, sur le chemin, de l'avancement de chaque étape : meilleure série divisée par le critère, 1 au plus, et 1 si elle est franchie, même par un acquis déclaré. Un palier contient ceux d'avant (Jonas, 2026-12-31) : quand un exercice en a plusieurs, seul le premier à franchir avance, les suivants restent à 0. L'accueil l'affiche en part du chemin, objectif par objectif ;
- **suite de jours :** les jours qui ont au moins une série notée, d'après les dates des résultats. Le jour en cours n'est raté qu'une fois terminé ;
- **renforcement :** une étape qui ne mène à aucune figure. Une figure est une étape qui a un « renforcé par » ; ce qu'elle demande n'est pas du renforcement ;
- **colonne :** celle juste après l'étape demandée la plus à droite ; la première de sa progression pour un point de départ ;
- **ligne :** calculée d'après les liens et la place libre. Aucune coordonnée enregistrée.

Conséquences, vérifiées dans la maquette :

- Retirer, insérer ou remplacer une étape ne touche à aucun résultat. En revanche, l'avancement se recalcule avec le nouvel arbre, et retirer une étape peut faire perdre celles qui n'étaient franchies que grâce à elle.
- Un même exercice peut servir deux fois, avec deux critères (équilibre libre 10 s, puis 30 s). C'est pour cela que l'étape a son propre identifiant.
- C'est en réalité un graphe : une étape peut en demander plusieurs, y compris d'autres domaines (la planche groupée demande le L-sit et la grenouille). Le script de contrôle refuse les boucles et les références inconnues. Il liste aussi les points de départ, pour repérer un lien oublié.

### La saisie d'un résultat

- **Date :** un jour civil, celui de Zurich. Aujourd'hui ou avant, pas de date future, et rien avant 2000 (faute de frappe sur l'année).
- **Séries :** de 1 à 20, chacune en nombre entier de 0 à 3600. L'objectif va de 1 à 3600.
- **0 veut dire « tentée et ratée ».** La série ne franchit rien, mais le jour compte dans la suite. Une série sautée ne se note pas.
- **Un exercice fait d'un côté à la fois :** une série couvre les deux côtés et vaut le plus faible des deux.
- **Sur la fiche d'un exercice :** on note des séries à la date voulue, hors session, donc sans objectif ni retour. Elles ne remplacent pas la session : si elle propose cet exercice, elle le propose encore, et la feuille le dit, sauf si une série atteint le critère. Un résultat déjà noté se corrige ou se supprime au même endroit. Venu d'une session, il garde son objectif ; son retour ne se corrige que s'il a été demandé, et une série sous l'objectif le fixe à « échec ». Un essai garde une seule série. Corrigé ou supprimé, il efface le brouillon que la session en gardait sur ce téléphone, qui réécrirait les anciennes séries. *Rejeté :* une case « session faite sans l'app », car oubliée ou mal remplie, elle fausserait l'objectif suivant.
- **Envoi sans réponse :** l'app garde la saisie et le dit. La renvoyer ne note rien en double. Quitter la fiche avant qu'une saisie soit enregistrée demande confirmation. La page ouverte ensuite se relit à la réponse, sauf une session : une panne la couperait en pleine série.
- **Plusieurs résultats le même jour,** même pour le même exercice : tous sont gardés, et le jour compte une fois.
- **Un exercice retiré ou disparu de la banque :** ses résultats restent, se corrigent et comptent dans la suite. On ne peut plus en noter de nouveaux. Retiré, l'exercice quitte la liste, mais sa fiche reste accessible par son adresse.
- **Une étape disparue de l'arbre :** si elle était un objectif, il est ignoré ; si elle était déclarée acquise, elle est ignorée. Rien n'est effacé : tout revient si l'étape revient.

### Une session

Exemple, avec des chiffres fictifs : « L-sit, une jambe tendue », étape franchie à 10 s. 4 séries de 6 s, repos 90 s. Réussies : 6, 6, 6, puis 4 s. La dernière est ratée, donc le retour est « échec ». La prochaine fois : 4 × 5 s.

- **Une session n'est pas liée au jour** (Jonas, 2026-12-30) : on peut en faire plusieurs à la suite. Chaque résultat porte l'identifiant de sa session ; sa date ne sert qu'à l'historique, à la suite de jours et aux délais. La session en cours est celle du dernier résultat enregistré, s'il a moins d'une heure ; passer minuit ne la coupe pas. Arrêtée ou finie, elle laisse la place à une nouvelle, depuis l'écran de fin ou l'accueil ; pendant cette heure, on peut encore la continuer. *Rejeté :* une session par jour, reconnue à la date.
- **On choisit sa session** (Jonas, 2026-12-30). Il y en a une par objectif non atteint. L'accueil montre la suggérée tout en haut, avec son détail, et les autres dessous, une ligne chacune ; avec un seul objectif, il n'y a rien à choisir.
  - *Suggérée :* celle dont la figure attend une séance dure depuis le plus longtemps, puis dont la zone est la moins récemment travaillée, puis dont l'objectif est le moins récemment travaillé, puis dans l'ordre d'ajout. Si le matériel ne permet pas sa figure, la première dont il la permet prend sa place ; s'il n'y en a aucune, rien ne change. Seuls les résultats comptent : une suggestion écartée revient donc en tête. *Rejeté :* la zone d'abord, car deux objectifs de même zone laissaient toujours le même en session légère.
  - *Garder le choix :* l'adresse le porte jusqu'à la première série, puis chaque résultat porte l'objectif de sa session. Un rechargement, l'accueil ou un autre appareil retrouvent la même. *Rejeté :* deviner l'objectif d'après les exercices faits, ambigu dès que deux chemins partagent une étape.
  - *Pendant une session,* sa carte reste en haut, et les sessions à commencer sont toutes dessous, la suggérée marquée. Un exercice pas encore envoyé cache la liste.
  - *Objectif atteint :* il n'a plus de session, mais n'arrête pas celle des autres. Il passe à l'accueil dans « Objectifs atteints », avec ses étapes franchies, jusqu'à ce qu'on le retire dans l'arbre. Quand il n'en reste aucun à atteindre, l'accueil propose d'en ajouter un à la place de la session.
- **Contenu :** quatre blocs, l'échauffement, la figure, le renforcement puis la souplesse, dans la durée choisie. Un exercice déjà fait dans la session n'y est pas reproposé, même si l'étape suivante l'utilise.
  - *Figure :* les étapes en cours du chemin de l'objectif de la session, trois au plus, la moins récemment travaillée d'abord. La première se fait toujours, les suivantes si le temps suffit. Une étape franchie ouvre la suivante dans la même session si l'exercice change ; elle s'ajoute à ce qui était prévu.
  - *Renforcement :* celui de tous les objectifs non atteints, même dans une session choisie. Pour chaque progression citée par « renforcé par », son étape en cours, ou la dernière si tout est franchi. Jamais un exercice de la figure, ni deux fois le même.
- **Matériel** (Jonas, 2026-12-31) : barre, cales, poignées, support stable et mur. Les réglages disent ce qu'il y a d'habitude, tout au départ ; l'écran de départ l'ajuste pour la journée, sur le téléphone, sans toucher au réglage. La session ne propose que ce qui est faisable, échauffement et souplesse compris, et la liste répond sans réseau, comme pour la durée.
  - *Renforcement :* si l'étape en cours d'une progression est infaisable, la plus avancée des précédentes qui soit faisable la remplace ; sinon la progression est sautée. Une zone sans rien de faisable laisse sa place à la suivante.
  - *Figure infaisable :* l'écran dit ce qui manque (« sans mur ») à la place des séries, et son temps va au renforcement. La session n'est alors pas légère. À l'accueil, les sessions dans ce cas passent en dernier. Si une partie seulement de la figure est infaisable, elle est retirée sans rien dire.
  - *Durée de l'ajustement :* jusqu'à minuit, et au-delà dans la session déjà commencée. Changer le réglage le même jour ne l'annule pas. « Nouvelle session », depuis l'écran de fin, garde la suggestion du serveur, qui ne le connaît pas : sa figure peut être infaisable.
  - Changer de matériel ne change aucun résultat, ni les étapes franchies. Le compte enregistre ce qui manque : un matériel ajouté plus tard à la banque est donc disponible d'office.
  - *Rejeté :* recalculer sur le serveur à chaque toucher, qui demanderait le réseau.
- **Durée :** un curseur sur l'écran de départ, de 10 à 80 min par pas de 10, à 40 pour chaque nouvelle session. Le choix reste sur le téléphone et vaut pour la session ; l'accueil montre la même liste, et la même durée choisie pour les autres sessions. Le serveur rend toute la file et le téléphone la coupe : la liste répond donc sans réseau.
  - *Durée d'un exercice, estimée :* ses séries (3 s par répétition, 5 s de mise en place par tenue, les deux côtés), ses repos, et 30 s pour changer d'exercice.
  - *Échauffement et souplesse* passent avant le renforcement : 3 et 0 min pour 10 min, 3 et 3 au plus pour 20, 5 et 5 au plus au-delà. Ce que la souplesse n'utilise pas revient au renforcement.
  - *Limite :* l'arbre actuel remplit environ 50 min sans répéter un exercice. Au-delà, les minutes des blocs font moins que la durée choisie.
- **Échauffement :** la liste de `warm-up.json`, courte jusqu'à 20 min. Les mouvements s'enchaînent sans toucher l'écran, avec 5 s de mise en place, un signal à la fin et un autre à mi-temps pour changer de côté. Le premier exercice, lui, attend un toucher. On peut passer un mouvement ou tout l'échauffement.
  - *Rien n'est enregistré.* Le téléphone garde le mouvement en cours : une page rechargée attend « Reprendre », car le son demande un geste.
  - Une session qui a déjà un résultat ne le repropose pas, même après une pause.
- **Souplesse :** les étirements des étapes de la figure, ou ceux de l'objectif de la session si elles n'en citent aucun, ce qui arrive au début du L-sit et du handstand. Ils sont fixés au départ, comme la file.
  - *Tenues :* la liste entière autant de fois qu'elle tient dans le bloc, quatre fois au plus (estimation). Les tenues d'un même étirement se suivent, sans repos.
  - *Résultat :* noté sans objectif ni retour. Il compte dans la suite de jours, pas dans la proposition d'une session légère. Une tenue lâchée est notée au temps tenu.
  - Un étirement ne peut pas être une étape de l'arbre, le contrôle le refuse : ses tenues serviraient à se situer.
- **Zone de la session :** la moins récemment travaillée en renforcement parmi celles que demande l'objectif de la session ; celles des autres objectifs complètent ensuite. Un objectif que rien ne renforce (pompe, crunch) demande la zone de ses propres étapes en cours, et leurs résultats la datent. Quand la dernière en a travaillé plusieurs, sa zone principale passe en dernier et celle qui a eu le moins d'exercices en premier : la même zone n'est donc pas principale deux fois de suite, sauf si l'objectif choisi n'en demande qu'une ou si la session, trop courte, n'a pas eu de renforcement. Une fois la zone épuisée, ou si plus rien n'y tient dans le temps qui reste, la suivante le prend. Une zone qui a ainsi complété une session a servi : elle est moins souvent la principale.
- **La file est fixée au départ :** calculée d'après les résultats d'avant la session, elle ne change pas à chaque exercice noté.
- **Figure d'équilibre :** elle reçoit le temps du tableau plus bas (15 min sur 40). Les séries dosées servent de mesure, puis l'écran conseille des essais libres et courts, sans les noter.
- **Séries, repos et cran :** fixés pour chaque étape, dans le fichier de l'arbre, avec leurs sources.
- **Première fois :** une série pour se situer, et l'app part de là. Le premier objectif vaut deux tiers de cette série, au moins 1, et elle compte comme la première des séries. Des séries déjà notées sur la fiche de l'exercice en tiennent lieu : l'app prend la première série de la saisie la plus récente. Après 14 jours sans l'exercice, on se situe à nouveau.
- **Retour, une fois par exercice, après la dernière série :**
  - *facile* (il en restait beaucoup) : l'objectif monte de deux crans la fois suivante ;
  - *bien dosé* (dur, mais il en restait un peu), présélectionné : il monte d'un cran ;
  - *échec* (on ne pouvait plus, ou une série est ratée) : il baisse d'un cran, sans descendre sous 1, et, sur la figure, l'app propose une session légère la fois suivante, que l'on peut refuser.
- **Après un échec,** l'objectif reste au cran baissé jusqu'à trois sessions normales réussies ; « facile » le fait remonter tout de suite, un nouvel échec le baisse encore et l'attente repart à trois. En simulation (L-sit groupé, 1 s gagnée par semaine), une session normale sur cinq échoue jusqu'à l'étape franchie. *Rejeté :* ne baisser qu'au deuxième échec de suite, une session sur trois échouait.
- **L'objectif ne dépasse pas le critère.** Une série qui franchit l'étape termine l'exercice pour la session si elle sert à se situer ou d'essai.
- **Essai au critère :** quand l'objectif atteint les deux tiers du critère, l'app propose de tenter d'abord le critère, à la place de la première série. Au plus un essai par semaine, jamais sur la figure d'une session légère, et on peut refuser. Manqué, il ne compte pas comme un échec. Sans lui, quelqu'un qui tient tout juste le critère ne franchirait jamais l'étape. Il est noté avec le critère pour objectif et sans retour.
- **Pourquoi ne pas viser l'échec :** pas de gain net trouvé ([méta-analyse sur la force et le muscle](https://pmc.ncbi.nlm.nih.gov/articles/PMC9068575), [sur le muscle](https://pubmed.ncbi.nlm.nih.gov/36334240/)) et une récupération plus lente entre 24 et 48 h ([étude](https://pubmed.ncbi.nlm.nih.gov/28965198/)), ce qui compte quand on s'entraîne chaque jour. Lu dans les résumés seulement. Rien trouvé sur les positions tenues : les y appliquer est une supposition.
- **Session légère :** la figure a deux fois moins de séries, arrondi vers le bas, une au moins, même objectif. Le renforcement garde les siennes, et y progresse.
  - *Quand :* après un échec sur la figure à la dernière session, ou après deux sessions normales d'affilée, quel qu'en soit l'objectif : la récupération est générale. Un échec en renforcement ne compte pas : avec six exercices, il y en aurait presque toujours un. La récupération demande du temps, pas des sessions : rien n'est proposé si la dernière date d'avant-hier ou plus.
  - *Un jour entre deux séances dures* (Jonas, 2026-12-31) : une session est aussi proposée légère si une zone de sa figure a déjà eu une séance dure la veille ou le même jour. Dure : au moins un exercice de la figure en séance normale, même interrompu, ou un essai au critère. Le renforcement ne compte pas, et garde la même zone le lendemain. Avec un seul objectif, une séance dure un jour sur deux, une légère l'autre jour.
    - *Sources :* FitCraft conseille trois jours par semaine pour le [L-sit](https://getfitcraft.com/guides/l-sit), avec du travail facile les autres jours, et pour la [planche](https://getfitcraft.com/guides/planche), avec un jour entre deux. Pour le tirage, voir le [dossier de la traction](figures/pull-up.md).
    - *L'équilibre y échappe,* en partie par estimation : c'est surtout de la technique. [Breaking Muscle](https://breakingmuscle.com/fitness/how-to-learn-a-handstand-and-fall-less) conseille cinq minutes de handstand par jour, plus deux ou trois séances par semaine.
    - *Rejeté :* un jour sans session, contraire à l'entraînement quotidien, et un champ « bras tendus » par exercice, que la zone remplace.
  - *Comment :* le curseur se place sur 20 au lieu de 40, et l'écran écrit « session légère », sans dire pourquoi. Au-dessus de 20, la session est normale : le libellé disparaît et la figure retrouve ses séries. Il n'y a pas d'autre choix à faire (Jonas).
  - *Sans raison de récupérer,* une session de 20 min ou moins reste normale : sinon, qui n'a jamais plus de 20 min ne progresserait pas.
  - L'app n'y demande pas de retour sur la figure, et son objectif suivant ne change pas. Un échec en session légère n'en propose pas une autre. En simulation, avec une session par jour, cinq sur dix sont légères pour le L-sit seul, quatre sur dix avec le handstand en plus. Avec trois par jour, huit et sept sur dix : une seule est dure les jours où c'est permis.
- **Deux sessions de suite à 0 :** l'app dit que l'étape est trop dure pour l'instant et cite les étapes d'avant. Elle la propose encore dès la session suivante, en commençant par une série pour se situer.
- **Session interrompue :** les séries faites sont notées sans retour. Le jour compte dans la suite, l'objectif ne bouge pas. L'exercice n'est plus proposé dans la session, et la question d'arrêt le dit ; après une seule série pour se situer ou un essai manqué, il l'est encore. Des séries laissées en plan plus d'une heure sont notées à leur date à l'ouverture suivante, et une nouvelle session suit. Seule une série pour se situer ou un essai pas encore confirmé attend sa confirmation, car il peut franchir une étape.
- **L'app chronomètre la tenue :** cinq secondes pour se mettre en place, le décompte, puis le repos part seul. On ne peut ni compter juste ni toucher l'écran en plein L-sit. La valeur notée se corrige pendant le repos et à la fin. Les touchers sont ignorés pendant 0,8 s après chaque changement d'écran de la session : le bouton suivant prend la place du précédent, et un double toucher sauterait le repos ou le retour, ou noterait une série pas faite. Quand un envoi échoue ou se rétablit, seul le bouton du bas est concerné : le reste de l'écran n'a pas bougé.
- **D'un côté puis de l'autre :** le repos ne part qu'après le second côté.
- **Dosage et critère sont distincts :** le dosage sert à s'entraîner, le critère à passer à la suite. Une série qui atteint le critère franchit l'étape, même si les autres sont ratées.
- L'objectif est enregistré avec le résultat : les valeurs seules ne disent pas si la session était réussie.

### La grille

- Les étapes reliées forment un bloc. Dans un bloc, une étape prolonge la ligne de celle qu'elle demande, la plus longue suite d'abord : le chemin d'une figure tient sur une ligne. Les autres vont dessous, dans une ligne libre à partir de leur colonne, ou dans une nouvelle.
- Les blocs des figures viennent en haut, dans l'ordre du fichier. Les autres suivent, du plus grand au plus petit, chacun à la première place libre, sans élargir la grille.
- Deux cases voisines sans trait n'ont donc aucun lien. La colonne ne dit l'avancement qu'à l'intérieur d'un bloc.
- La grille ne bouge pas quand on ajoute ou retire un objectif, sauf avec « Mon objectif seul ».
- **Signe du domaine :** une icône et une teinte sur chaque case, jamais la teinte seule. La feuille de l'étape écrit son nom.
- **Options d'affichage,** en haut de l'écran et gardées sur le téléphone. Elles se combinent, et la grille se resserre à chaque choix :
  - *Renforcement,* activé au départ : le couper ne laisse que les figures ;
  - *Mon objectif seul* (*Mes objectifs seuls* dès deux), coupé au départ : il ne laisse que les chemins des objectifs, avec ce qui les renforce si *Renforcement* est activé. Il n'apparaît pas sans objectif.
- Les chemins des objectifs restent visibles dans tous les cas, même si un objectif est une étape de renforcement.
- Un objectif s'ajoute et se retire depuis la feuille d'une étape.
- *Rejeté :* un filtre par domaine, qui couperait les chemins qui en traversent deux.
- L'onglet s'ouvre sur l'étape en cours la plus avancée des chemins, ou de tout l'arbre sans objectif ; à égalité, sur celle de la ligne du haut.
- Au format téléphone, trois colonnes tiennent en largeur.
- La maquette montre encore les catégories en rangées, « Marcher » comme départ commun et une difficulté par étape : elle est antérieure à ces décisions.

### Le dossier d'un exercice

```
tree.json             l'arbre, à part de la banque
warm-up.json          l'échauffement, commun à toutes les sessions
exercises/
  tuck-planche/
    exercise.json     métadonnées, validées par un schéma
    movement.py       durée, cales, appuis et pose, source lue par Blender et par le contrôle
    movement.json     généré, le mouvement joué par l'app
    thumbnail.json    généré avec lui, la miniature de l'exercice
avatars/              communs à tous les exercices, sur le même squelette
```

- La banque, l'arbre et l'échauffement sont à la racine du dépôt. Ils sont embarqués dans l'app au build ; `bun run catalog:check` les contrôle avant.
- Le nom du dossier est l'identifiant de l'exercice : il ne change plus une fois utilisé.
- L'avatar et Blender restent hors du dossier : un mouvement sert à tous les avatars.
- Un exercice sans mouvement reste utilisable : le rendu peut arriver après.

### Ajouter un exercice

Hors de l'app, en créant son dossier avec Claude. L'app lit la banque et ne l'écrit pas : une seule source, et Blender est de toute façon nécessaire. À revoir pour une application à plusieurs utilisateurs.

## Les animations

Produites dans [`animation/`](../../animation/), jouées dans le navigateur avec three.js (`apps/web/src/lib/components/animation/`), pas encore essayées sur un iPhone.

- Un fichier d'avatar (GLB) et un petit fichier de mouvement par exercice, sur un squelette commun de 25 os, au lieu de vidéos. L'avatar, le décor et la vue deviennent des choix.
- *Mesuré :* avatars de 91 à 716 Ko, 91 pour celui par défaut ; mouvement 2 à 14 Ko compressé, contre 245 à 541 Ko par vidéo.
- **L'utilisateur choisit son avatar dans une liste** (décision du 2026-12-29). Six avatars, tous aux mêmes proportions pour que chaque mouvement serve à tous (choix du 2026-12-30) : un **bonhomme bâton, par défaut**, quatre des [six mannequins articulés](../../animation/mannequins/sheet.png) (Mannequin, Robot, Ninja et Super-héros) et le corps anatomique. Le choix se fait dans les réglages et suit le compte.
- **Les exercices ont des miniatures 2D**, dans leur liste et sur les étapes, à l'accueil et dans l'arbre (décision du 2026-12-30) : le bonhomme bâton, de trois quarts et en gris neutre, quel que soit l'avatar choisi. Elles sont calculées à partir du mouvement, jamais dessinées à la main : à terme, chaque exercice aura son animation. D'ici là, un exercice sans mouvement n'a pas de miniature, et ses étapes gardent un bonhomme commun.
- **La mise en évidence des muscles est laissée de côté** pour l'instant.
- **Contrôle :** [`check.py`](../../animation/movements/check.py) refuse une articulation hors limites, un os qui bascule d'un coup, une articulation sous le sol, et un appui déclaré qui glisse ou ne touche pas sa surface. Il signale aussi un angle au-delà de l'amplitude courante, sans le refuser. Chaque limite y cite sa source ou se dit estimée. Il ne juge pas la technique.

## La première version

La progression : l'arbre en lecture, l'objectif et son chemin, la saisie des résultats, les acquis déclarés, la session dosée avec son minuteur de repos, le graphique des performances et la suite de jours. Aucun jour n'est imposé.

**Les animations y sont jouées**, avec l'avatar choisi et les mouvements déjà faits. Un exercice sans mouvement s'affiche sans.

**Premier contenu : le L-sit** et le chemin qui y mène. Il est court, son animation existe déjà, et la planche groupée le demande. Le niveau actuel de Jonas n'est pas décidé ici : il déclarera ses acquis dans l'app.

Poj a déjà une grille d'activité par jour (`ActivityGrid.svelte`), reprise pour la suite de jours, et la barre d'onglets de son `AppShell`.

**Quatre écrans, un par onglet, plus celui de la session, ouvert depuis l'accueil :**

- **Accueil :** dans cet ordre (Jonas, 2026-12-31), la session en cours, ou la suggérée et les autres, ou l'ajout d'un objectif ; chaque objectif à atteindre, avec la part du chemin parcourue, les étapes parallèles empilées dans sa barre, et ses étapes en cours ; « Entraînements », la suite de jours avec le calendrier de l'année, où un fond relie les jours d'une même suite ; les objectifs atteints. Une section vide ne s'affiche pas. *Retirée le 2026-12-30 :* la courbe de 0 à 100 % du chemin, qui n'apprenait pas grand-chose.
- **Progression :** l'arbre, en grille.
- **Exercices :** la banque par domaine, avec une fiche par exercice : animation, graphique de la meilleure série de chaque jour face à la cible, matériel nécessaire, points d'attention, résultats, muscles et sources. On y note ses séries. La feuille d'une étape de l'arbre y mène aussi.
- **Réglages :** le matériel habituel, l'avatar et le compte.

**Dans la banque, hors de l'arbre :** les étirements et les exercices d'échauffement. Le handstand a son chemin depuis t21 : voir [content-import.md](content-import.md). La session les guide avant et après les exercices, sans jamais les doser ; un étirement se note aussi sur sa fiche.

**Reportées :** les étapes facultatives. Pas d'API REST pour ces données tant qu'aucune app ne l'utilise.

### Le chemin du L-sit

Les valeurs et leurs liens sont dans `tree.json` et `exercises/`. Ici, seulement les choix, que ces fichiers ne peuvent pas expliquer. Tout vient d'avis de coachs : aucune étude trouvée ne teste ces critères.

- **Deux points de départ :** le L-sit talons au sol et la levée de jambe assis, que [FitCraft](https://getfitcraft.com/guides/l-sit) demande avant de tendre une jambe.
- **Critères en une seule série**, comme décidé plus haut. FitCraft demande trois séries de la même durée, [Antranik](https://antranik.org/l-sit-tutorial/) une minute d'affilée pour passer à l'étape suivante.
  - *L-sit groupé, 20 s :* FitCraft laisse essayer une jambe dès 15 s, [Fitness Volt](https://fitnessvolt.com/l-sit-exercise-guide/) attend 30 s.
  - *Une jambe, 10 s :* Fitness Volt se contente de 5 s, mais nous sautons l'étape « genoux mi-tendus » de FitCraft.
  - *L-sit, 10, 20 puis 30 s :* 30 s est le seuil d'un L-sit solide chez Fitness Volt. Antranik, malgré sa minute par étape, dit aussi le L-sit maîtrisé quand on tient souvent 30 s.
- **3 séries partout**, contre 4 à 6 chez FitCraft (3 au-delà de 20 s), qui compte trois jours par semaine et déconseille le L-sit quotidien. Nous visons chaque jour, dont un sur deux en session légère, donc moins de séries à la fois.
- **Repos de 60 à 120 s**, d'après FitCraft. [Steven Low](https://stevenlow.org/the-fundamentals-of-bodyweight-strength-training/) conseille 3 à 7 minutes pour la force : trop long pour une session quotidienne.
- **Étapes écartées**, pour rester court : un pied levé à la fois, genoux mi-tendus, L-sit mains à plat au sol.

## La suite : une session complète (2026-12-30, en place)

**Le problème.** Une session dure 4 à 10 minutes (estimation : 3 séries, repos prévu, 3 s par répétition). Jonas en veut 40 en général, plus ou moins selon la journée. Ajouter des exercices ne suffit pas : la session ne prend que les étapes en cours du chemin, trois au plus, et une étape franchie n'y revient jamais.

### Décisions de Jonas

- **Plusieurs objectifs à la fois.** Remplace « un seul suivi à la fois ».
- **On choisit sa session, la suggérée en premier :** « Pour les sessions, on doit être libre de démarrer celle qu'on veut, mais tout en haut, on doit avoir celle qui est suggérée. »
- **Le renforcement sert les objectifs.** *Rejeté :* compléter avec les domaines que les objectifs ne demandent pas. Une zone qu'aucun objectif ne demande n'est donc jamais travaillée : pour l'ajouter, on ajoute un objectif.
- **Une session se concentre sur une zone,** les abdos ou les hanches par exemple. *Rejeté :* tout le corps à chaque session, le temps ne suffit pas.
- **La variété vient de la rotation** du renforcement d'une session à l'autre.
- **Le matériel disponible se règle :** un réglage par défaut, et un ajustement pour la journée, car les entraînements n'ont pas tous lieu au même endroit. La session ne propose que ce qui est faisable.
- **La durée se choisit avec un curseur,** de 10 à 80 min par pas de 10, à 40 par défaut. *Remplacé :* deux durées fixes, 45 min et la moitié en allégée.

### Règles (validées le 2026-12-30)

Tout est en place : voir « Une session ».

- **Lien « renforcé par »,** d'une étape vers l'étape la plus avancée d'une progression qui l'aide, sans être obligatoire. Il ne bloque rien, ne rend rien acquis, et se lit sur la feuille de l'étape, sans flèche dans la grille.
- **Les fondamentaux entrent dans l'arbre** en courtes progressions (pompe inclinée, pompe, pompe déclinée). Le renforcement propose l'étape en cours de la progression ; une fois tout franchi, il garde la dernière.
- **Une zone par exercice,** liste fermée : abdos, hanches, poussée, tirage, jambes. Les domaines ne suffisent pas : « gainage » mélange abdos et hanches.
- **Choix de la zone :** la moins récemment travaillée en renforcement, parmi celles que demandent les étapes en cours de l'objectif de la session. En suivant la suggestion, la même ne revient pas deux sessions de suite s'il y en a une autre, tant que la session laisse de la place au renforcement. Choisie d'après les sessions passées, elle ne change pas en cours de session.
- **Quatre blocs,** remplis selon la durée choisie. Les parts sont indicatives :

  | Durée | Échauffement | Figure | Renforcement | Souplesse |
  | --- | --- | --- | --- | --- |
  | 10 min | 3 min | 5 min | ce qui reste | aucune |
  | 20 min | 3 min | 5 min | 9 min | 3 min |
  | 40 min | 5 min | 5 à 10 min | 20 à 25 min | 5 min |
  | 80 min | 5 min | 5 à 10 min | 60 à 65 min | 5 min |

  L'échauffement est une liste fixe, sans objectif ni critère. La figure prend les étapes en cours de l'objectif de la session. Sans choix, c'est l'objectif suggéré, voir « Une session ». Les étirements sont liés à la figure. Le renforcement reçoit tout le temps que les autres n'utilisent pas : un L-sit seul prend 4 à 6 minutes.
- **Temps de figure selon son type** (ajouté le 2026-12-30). Le type se lit sur le domaine principal de l'exercice de l'étape en cours, sans champ de plus : `balance` donne une figure d'équilibre, tout autre domaine une figure de force. Une même progression peut donc changer de type d'une étape à l'autre.
  - *Force* (L-sit) : les muscles limitent et fatiguent vite, le renforcement construit la figure. Le tableau ci-dessus s'applique.
  - *Équilibre* (handstand) : la technique limite, il faut pratiquer. La figure prend plus de temps, en essais courts arrêtés quand la forme se dégrade, et le renforcement en reçoit d'autant moins :

    | Durée | Échauffement | Figure | Renforcement | Souplesse |
    | --- | --- | --- | --- | --- |
    | 10 min | 3 min | 7 min | aucun | aucune |
    | 20 min | 3 min | 10 min | 4 min | 3 min |
    | 40 min | 5 min | 15 min | 15 min | 5 min |
    | 80 min | 5 min | 20 min | 50 min | 5 min |

  Ces parts sont des estimations : aucune étude trouvée ne donne de bon rapport entre figure et renforcement.
- **La souplesse sert la figure, pas la récupération.** Après l'effort, les étirements n'ont d'effet démontré ni sur les courbatures ni sur le retour de la force ([méta-analyse de 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8133317/), preuves faibles). Ils améliorent la souplesse, avec un plafond vers 4 min par séance et 10 min par semaine ([méta-analyse de 2024](https://pubmed.ncbi.nlm.nih.gov/39614059/)). D'où un bloc court, le premier à sauter.
- **Session légère :** seul un échec sur la figure la propose. Avec un échec sur cinq par exercice (simulation citée dans « Une session ») et six exercices indépendants, un échec quelconque le proposerait environ trois jours sur quatre. La règle des deux sessions normales d'affilée ne change pas. S'y ajoute un jour entre deux séances dures de même zone, voir « Une session ».
- **Session longue :** quand la zone de la session n'a plus d'exercice à proposer, la suivante de la rotation prend le temps qui reste. 60 minutes sur une seule zone demanderaient une douzaine d'exercices pour les mêmes muscles.
- **Session légère et curseur :** le curseur se place sur 20 au lieu de 40, et reste libre. Il suffit : pas de choix léger ou normal à l'écran (Jonas). Au-dessus de 20, la session est normale. La figure garde deux fois moins de séries ; un exercice de renforcement garde toutes les siennes.
- **Contenu :** voir « Le renforcement du L-sit ».

### Le format (en place)

- **`zone`,** sur l'exercice : obligatoire dès qu'une étape l'utilise. La zone d'une progression de renforcement est celle de l'étape citée.
- **`reinforcedBy`,** sur l'étape : la plus avancée de chaque progression. Elle ne peut être ni sur le chemin de l'étape, ni une étape qui la demande : une figure ne se renforce pas par plus dur qu'elle.
- **`equipment`,** sur l'exercice : le matériel qui convient, un seul de la liste suffit. Barre de traction (`bar`), cales (`blocks`), poignées de pompes (`handles`), support stable comme une chaise ou un banc (`support`), mur (`wall`). Absent si rien n'est nécessaire.
- **`stretches`,** sur l'étape : des exercices d'étirement, qui ont chacun une durée de tenue (`hold`, en secondes).
- **`warm-up.json` :** une liste normale et une courte (`short`, pour 20 min ou moins), faites d'exercices de la banque avec une durée, les deux côtés compris. Le nom, les points d'attention et l'animation y servent donc aussi. *Rejeté :* du texte libre.

### Le renforcement du L-sit (en place)

Les valeurs sont dans `tree.json`, `estimated` dit lesquelles n'ont pas de source. Ici, seulement les choix.

- **13 progressions :** 5 pour les abdos, 4 pour les hanches, 4 pour la poussée. Elles tiennent de 19 à 31 minutes par zone, d'après la même estimation que plus haut : une session de 40 min reste à peu près sur une zone.
- **Les étapes de départ ont leurs propres zones :** poussée et abdos pour le L-sit talons au sol, hanches et abdos pour la levée de jambe assis. Les autres étapes du L-sit demandent les trois.
- **Critères en une seule série,** alors que les sources comptent souvent en trois. *Gainage creux, 45 s :* [FitBudd](https://www.fitbudd.com/insights/hollow-body-hold) passe à plus dur entre 30 et 45 s, [Breaking Muscle](https://breakingmuscle.com/fitness/the-hollow-body-the-most-important-skill-to-master) vise 45 s à 1 min.
- **La pompe bloque trois progressions** (déclinée, piquée, diamant). Avant elle, la zone poussée est courte.
- **Le crunch renforce le L-sit** sans être obligatoire : on peut tenir l'un sans l'autre.
- **Échauffement :** 5 minutes, le minimum que conseille [Harvard Health](https://www.harvardhealth.org/healthbeat/how-to-properly-warm-up-before-a-body-weight-workout), et 3 pour une session courte. La répartition entre exercices est une estimation. Les cercles de poignets n'ont pas de source.

## Sources

- On lit les transcriptions et les pages, on reformule, on garde le lien. Ni vidéo téléchargée, ni image reprise (proposition).
- Essai sur [How To Full Planche, 10 Steps](https://www.youtube.com/watch?v=OmKfROtB45Q) (Chris Heria) : la transcription se lit sans téléchargement et donne des prérequis, dix étapes et un critère chiffré pour la plupart. Les images n'ont pas été analysées.
- Les coachs ne seront pas d'accord entre eux : Jonas tranche.

## Hors périmètre

- Contributions, modération, publication, éditeur d'exercices dans l'app.
- Connecteur Claude, dans la première version.
- Défis, badges et records de régularité.
- Agenda et jours fixes.
