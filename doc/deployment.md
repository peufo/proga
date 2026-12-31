# Mise en ligne

Proga tourne sur https://proga.poj.ch, sur le serveur de Poj, géré par [Dokploy](https://dokploy.com). Les noms d'écrans ci-dessous sont ceux de Dokploy v0.32.2.

**Il n'y a aucune sauvegarde de la base.** Supprimer le service avec ses volumes, ou perdre le serveur, efface tout.

## Ce qui se passe à chaque push sur `main`

`.github/workflows/publish.yml` enchaîne trois étapes. Un échec arrête la suite, et se voit en rouge dans l'onglet Actions de GitHub.

1. **`test`** : les vérifications et les tests. Une pull request s'arrête ici.
2. **`image`** : construit l'image, l'essaie sur une base vide (`release:check`), puis l'envoie sur GHCR sous `sha-<commit>`.
3. **`deploy`** : déplace le tag `production` vers cette image, demande la mise en ligne à Dokploy par son API, puis attend que `/api/health` annonce le bon commit.

Dokploy lit `compose.prod.yml` directement dans le dépôt GitHub, sur `main`. Le site est coupé quelques secondes à chaque mise en ligne. Si la nouvelle version ne démarre pas, il reste coupé jusqu'au [retour arrière](#revenir-à-une-version-précédente).

## Première mise en ligne

À suivre dans l'ordre. L'entrée DNS de `proga.poj.ch` et le service Dokploy existent déjà.

1. **Dokploy, onglet Source du service :**
   - dépôt `peufo/proga`, Branch `main`, Compose Path `./compose.prod.yml` ;
   - si `main` n'apparaît pas dans la liste, c'est que le dépôt est encore vide. Choisir alors **Repository** → **Public Git URL**, avec `https://github.com/peufo/proga.git` et `main` tapé à la main : le dépôt est public, cela suffit ;
   - **désactiver Autodeploy**, actif par défaut. Sinon Dokploy met en ligne à chaque push, avant les tests et avant que l'image existe.
2. **Dokploy, page du service :** noter l'identifiant du service, le `composeId`. C'est ce qui suit `service=` dans l'adresse du navigateur, jusqu'au `&` suivant.
3. **Dokploy, onglet Environment.** Laisser **Create .env file** actif, et enregistrer ces deux variables. Les garder aussi dans un gestionnaire de mots de passe, et ne plus les changer ensuite.

   | Variable             | Valeur                    |
   | -------------------- | ------------------------- |
   | `POSTGRES_PASSWORD`  | `openssl rand -hex 32`    |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |

4. **Dokploy, à ne pas faire :** ni domaine dans **Networking** (il est déjà dans `compose.prod.yml`), ni clic sur Deploy (aucune image n'existe encore).
5. **Dokploy, la clé d'API.** Menu du compte → **Profile** → **API keys** → **Add API key** :
   - Permissions : **Choose permissions**. Ne rien cocher dessous, ni dans **Resources** (Projects, Environments, Services), ni dans **Access** (Docker, Traefik files, SSH keys, Git providers) : déployer un service auquel la clé a accès ne demande pas plus. **Read-only** ne suffit pas ;
   - activer **Limit to specific projects**, puis cocher le service Proga. Son projet et son environnement se cochent avec lui ;
   - **Create key**, puis copier la clé, montrée une seule fois.
6. **GitHub, l'environnement.** Settings → Environments → New environment, nommé `production` :
   - Deployment branches and tags : **Selected branches and tags**, avec la seule branche `main` ;
   - **Environment secrets**, et non les secrets du dépôt : `DOKPLOY_API_KEY`, la clé de l'étape 5 ;
   - **Environment variables**, car ces deux valeurs ne sont pas secrètes :

   | Variable             | Valeur                            |
   | -------------------- | --------------------------------- |
   | `DOKPLOY_URL`        | adresse de Dokploy, en `https://` |
   | `DOKPLOY_COMPOSE_ID` | l'identifiant noté à l'étape 2    |

7. **GitHub, les pull requests.** Settings → Actions → General : exiger une approbation pour tous les contributeurs externes.
8. **Pousser `main`**, et rester devant l'écran : l'étape 9 presse.
9. **Créer son compte tout de suite** sur https://proga.poj.ch/register, dès que le site répond. Le premier venu prend le seul compte, et rien ne protège l'inscription avant. Rouvrir ensuite `/register` : la page doit renvoyer à `/login`.

**Si `deploy` échoue au premier push**, rien n'est perdu : corriger, puis « Re-run failed jobs » dans GitHub. Les causes probables :

- _`Variable … manquante`_ ou _`HTTP 404`_ : une valeur de l'étape 6 manque ou est fausse. Les tests et l'image sont passés, rien n'est en ligne.
- _`clé d'API refusée, ou sans les droits nécessaires`_ : refaire la clé (étape 5), en vérifiant que le service Proga est bien coché.
- _`Mise en ligne : échec`_ : lire le détail dans l'onglet Deployments du service. Si le téléchargement de l'image est refusé, le paquet est privé : GitHub → Packages → `proga` → Package settings → Change visibility → Public (irréversible, l'image ne contient que du code déjà public).
- _`Réponse de https://proga.poj.ch : délai … dépassé`_ : les conteneurs tournent, mais le site ne répond pas. Voir l'onglet Logs, puis le certificat et les noms Traefik (`web`, `websecure`, `letsencrypt`, `redirect-to-https@file`), à comparer à ceux du serveur.

## Revenir à une version précédente

GitHub → Actions → **Retour arrière** → Run workflow, depuis `main`, avec le commit voulu. Son image doit avoir été publiée.

Seule l'image revient en arrière. Ne reviennent pas :

- **la base** : les migrations déjà appliquées restent. Si l'ancienne version ne supporte pas le nouveau schéma, corriger en avant ;
- **`compose.prod.yml`** : l'ancienne image tourne avec le fichier actuel de `main`. Le workflow le signale s'il a changé. Pour ramener le fichier aussi, annuler son commit (`git revert`) et pousser ;
- les variables de Dokploy.

Le push suivant sur `main` remet la dernière version en ligne : annuler ou corriger d'abord le commit fautif.

## Si `main` avance pendant une publication

Dokploy lit `compose.prod.yml` à la pointe de `main`, alors que l'image est celle du commit testé.

- Le fichier n'a pas changé entre les deux : la mise en ligne continue, et la suivante attend son tour.
- Le fichier a changé : `deploy` s'arrête en rouge avant de toucher au site. La publication du commit suivant s'en charge.
- Un push tombe dans les quelques secondes entre ce contrôle et la lecture par Dokploy : l'image testée tourne avec le nouveau fichier, jusqu'à la publication suivante.

## Secrets

- Les secrets de l'app ne sont que dans Dokploy. La CI ne les lit pas et ne les envoie pas.
- **La clé d'API donne la main sur Proga et ses données** : même sans rien cocher, elle peut lire et changer les variables du service, et lancer des commandes dans ses conteneurs. Elle ne peut pas remplacer le fichier Compose, ni atteindre les autres services.
- **Avec Full access, elle donnerait la main sur tout le serveur**, Poj compris. Ne pas choisir ce droit.
- **Pousser sur `main` donne aussi la main sur le serveur**, puisque Dokploy exécute ce que `compose.prod.yml` décrit. Protéger le compte GitHub en conséquence.
- En cas de doute sur la clé, la supprimer dans Dokploy, en créer une autre et remplacer le secret GitHub.
