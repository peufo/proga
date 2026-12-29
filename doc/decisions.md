# Journal des décisions

Décisions prises **et rejetées**, avec leur raison. Les plus récentes en haut. Celles qui portent sur le contenu (exercices, arbre, avatars, séances) sont dans [story/sport.md](story/sport.md).

## 2026-12-29 — Proga, une application séparée de Poj

**Décision :** le sport a son propre dépôt, son app et sa base. La base technique est reprise de Poj (commit `6b5d402`) : SvelteKit, Prisma, Better Auth, API Hono et contrat OpenAPI pour une future app Swift.

**Raison :** mélanger les cartes et le sport dans une même application était confus.

**Laissé dans Poj :**
- *Connecteur Claude (MCP et OAuth) :* hors périmètre de la première version. Poj garde un exemple complet.
- *Notifications, invitations, administration, app iOS :* rien ne s'en sert encore ici.

**Rejeté :** *deux modules dans la même application* (compte, base et déploiement communs), l'idée du 2026-12-28.

## 2026-12-29 — Un seul compte

**Décision :** le premier lancement crée le compte, puis l'inscription se ferme. Pas de rôle ni d'invitation. Les données métier porteront quand même leur propriétaire, pour pouvoir ouvrir l'app plus tard.

## 2026-12-29 — Un cookie de session au nom de Proga

**Décision :** Better Auth utilise le préfixe `proga` pour ses cookies.

**Raison :** les cookies de `localhost` ne tiennent pas compte du port. Avec le nom par défaut, Poj et Proga lancées ensemble se déconnecteraient l'une l'autre.
