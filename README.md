# Orizon Bourse

Site d'apprentissage de la Bourse de Casablanca : 82 sociétés cotées, portefeuille virtuel de 100 000 MAD, 14 modules de cours avec quiz, carte du marché en direct, ligues, actualités, macroéconomie et simulateurs. En français, en anglais et en arabe.

Outil pédagogique : aucun ordre n'est transmis au marché et rien n'y constitue un conseil en investissement.

## Lancer le site

Node 20.9 ou plus récent.

```bash
npm install
```

```bash
npm run dev
```

Aucune variable n'est obligatoire. Sans Supabase, tout le site s'ouvre sauf ce qui demande un compte : le portefeuille virtuel, le classement et les ligues.

Avant de publier une modification :

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## Ce qui demande un compte

Seulement le portefeuille virtuel, donc aussi l'inscription à une ligue. Cours, modules, quiz, actualités, macroéconomie, simulateurs et classement se consultent librement. Les favoris et les scores d'un visiteur restent dans son navigateur et rejoignent son compte s'il en crée un.

## Activer les comptes

1. Créer un projet Supabase, puis exécuter `supabase/migrations/0001_init.sql` dans l'éditeur SQL. Le script peut être relancé sans risque.
2. Dans Authentication, garder « Confirm email » activé. Le rôle d'administrateur principal dépend d'une adresse confirmée.
3. Dans Authentication, URL Configuration : renseigner l'adresse du site, et autoriser `/tableau-de-bord` et `/mot-de-passe` comme adresses de redirection.
4. Renseigner les variables de `.env.example` dans `.env.local`, puis dans Vercel.

`SUPABASE_SERVICE_ROLE_KEY` contourne toutes les protections de la base. Elle reste côté serveur, jamais dans une variable `NEXT_PUBLIC_`.

## Mettre en ligne sur Vercel

Importer le dépôt, ajouter les variables, déployer. `vercel.json` programme deux passages par jour ouvré de `/api/cron/settle` : pendant la séance pour exécuter les ordres en attente, après la clôture pour enregistrer les derniers cours. Les ordres en attente sont aussi traités dès qu'un membre ouvre son portefeuille ou le classement.

## Comment c'est fait

| Dossier | Rôle |
| --- | --- |
| `lib/trading/engine.ts` | Moteur d'ordres : liquidités, coût moyen, impôt de 15 %, ordres limités. Le serveur exécute les ordres ; le navigateur s'en sert pour afficher le détail avant l'envoi. |
| `lib/market/session.ts` | Horaires de séance et jours fériés. |
| `lib/server/` | Cours, portefeuilles, actualités et droits. |
| `app/api/` | Routes. Le serveur relit lui-même le cours et l'heure : ceux du navigateur sont ignorés. |
| `data/` | Sociétés et cours de l'Académie. |
| `lib/i18n/dict.ts` | Traductions. La clé est la phrase française. Un test signale toute phrase non traduite. |

Un portefeuille est enregistré avec un numéro de version : si deux ordres arrivent en même temps, le second est rejoué sur l'état à jour. Le navigateur ne peut écrire directement que ses favoris et ses scores.

## Ce qu'il faut tenir à jour à la main

| Quoi | Où | Quand |
| --- | --- | --- |
| Fêtes religieuses de 2027, provisoires | `lib/market/session.ts` | À la publication du calendrier de la Bourse |
| Jours fériés de 2028 | `lib/market/session.ts` | Fin 2027 |
| Taux directeur | `lib/macro.ts` | Après chaque conseil de Bank Al-Maghrib |
| Bénéfices, dividendes, actionnaires, historique de cours | `data/companies.json` | Après les publications de résultats |

## Limites connues

- Les cours viennent d'un service TradingView non documenté, différés, sans garantie. S'il ne répond pas, les derniers cours connus sont affichés avec leur date et aucun ordre n'est exécuté.
- Les actualités sont lues dans les pages publiques des éditeurs : un changement de mise en page peut couper une source. Le site le signale et garde les autres. Seuls le titre, le chapeau et le lien sont repris.
- Les horaires réduits du Ramadan et les fixings ne sont pas reproduits.
- Les frais de courtage ne sont pas comptés.
- Données manquantes : actionnaires de CRS, mode de cotation de S2M.

Les cours de l'Académie et les fiches de sociétés reprennent, corrigés, ceux du projet Lyamfi.
