# Plan : Pipeline de suivi par catégorie

## Contexte
L'utilisateur veut un système de suivi par étapes (pipeline) adapté à chaque catégorie de contacts. Le TP Graphisme Septembre a un workflow complet en 5 étapes, tandis que FPC et Téléchargements sont plus simples.

## Pipelines par catégorie

### TP Graphisme Septembre (5 étapes)
1. **À traiter** — Candidature reçue, pas encore étudiée
2. **Premier mail envoyé** — Refus / Demande complément / Validation
3. **Relance** — Pas de réponse du candidat → relance envoyée
4. **Place validée** — Le candidat a confirmé sa place
5. **Prochaines étapes** — Envoi des infos pratiques (rentrée, docs...)

### Candidature FPC (2 étapes)
1. **À contacter** — Pas encore contacté
2. **Premier message envoyé** — Contacté

### Téléchargements (2 étapes)
1. **À contacter** — Pas encore contacté
2. **Message envoyé** — Contacté

## Changements techniques

### 1. DB : Ajouter colonne `pipeline_stage` dans `contact_states`
- **Fichier** : `lib/db.ts` — ALTER TABLE ou migration
- Colonne `pipeline_stage TEXT DEFAULT NULL`
- Valeurs possibles pour TP : `a_traiter`, `premier_mail`, `relance`, `place_validee`, `prochaines_etapes`
- Valeurs possibles pour FPC/Downloads : `a_contacter`, `message_envoye`

### 2. Backend : Mettre à jour `lib/db-contacts.ts`
- Ajouter `pipelineStage` dans `DbContactState`
- Mettre à jour `rowToState()`, `updateContactState()` pour supporter `pipelineStage`

### 3. API : Le PATCH `/api/contacts/[id]/state` supporte déjà les updates partiels
- Ajouter `pipelineStage` aux champs acceptés

### 4. Frontend `app/page.tsx` :
- **Config pipeline** : Objet `PIPELINES` qui définit les étapes par source
- **Barre de progression visuelle** : Indicateur horizontal des étapes sur chaque carte contact (Dashboard)
  - Étapes cliquables pour avancer/reculer
  - Étape courante mise en avant (couleur + icône)
  - Étapes passées grisées avec check
- **Colonne "Étape" dans le tableau** (Database view)
  - Badge coloré avec l'étape courante
- **Auto-avancement** : Quand on envoie un message → passe automatiquement à "Premier mail envoyé"
- **Filtrer par étape** dans le Dashboard (nouveau filtre)

### 5. Historique
- Tracker les changements d'étape dans `contact_history` (action: `pipeline_stage_changed`)

## Fichiers à modifier
- `lib/db.ts` — Migration : ajouter colonne `pipeline_stage`
- `lib/db-contacts.ts` — Ajouter `pipelineStage` au modèle + CRUD
- `lib/db-history.ts` — Ajouter action `pipeline_stage_changed`
- `app/api/contacts/[id]/state/route.ts` — Supporter `pipelineStage`
- `app/page.tsx` — Barre de progression, config pipelines, filtrage par étape, colonne tableau

## UI Preview

### Carte contact (Dashboard) — TP Graphisme
```
[FOSSO NDZOTCHOUANG] [Inscription] [✓ Validé]
Candidature TP Graphisme Septembre  13/03/2026

⬤ À traiter → ⬤ Premier mail → ○ Relance → ○ Place validée → ○ Prochaines étapes
              ▲ étape actuelle
```

### Tableau (Database) — Colonne "Étape"
```
| Nom    | Source              | Statut     | Étape          |
|--------|---------------------|------------|----------------|
| Fosso  | TP Graphisme Sept.  | En attente | Premier mail   |
| Halajda| TP Graphisme Sept.  | Répondu    | Place validée  |
| Sall   | Candidature FPC     | En attente | À contacter    |
```

## Vérification
- Les 5 étapes TP Graphisme s'affichent et sont cliquables
- Le pipeline FPC a 2 étapes simples
- L'envoi de message avance automatiquement l'étape
- L'historique enregistre les changements d'étape
- La colonne "Étape" apparaît dans le tableau
- `npm run build` passe
