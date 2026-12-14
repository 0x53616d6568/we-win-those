## Courriels de développement avec Mailpit

1. Démarrer Mailpit avec `docker compose -f docker-compose.dev.yml up -d mailpit` ou lancer le binaire avec `mailpit --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025`.
2. Définir `DATABASE_URL` et `SITE_URL` dans les deux terminaux (application et worker). Exécuter `npm run db:migrate`. Activer `MAILPIT_ENABLED=true` dans `.env.development.local` puis lancer `npm run dev`.
3. Dans le second terminal, lancer `npm run mail:worker`. Ouvrir http://127.0.0.1:8025 et déposer une contribution fictive avec une adresse en .test.

Le processus utilise uniquement le SMTP local sur 127.0.0.1:1025. Les alertes de dépôt visent admin@athar.test. Le suivi familial respecte la langue du dépôt. Les contacts téléphoniques et les anciennes notifications restent dans le journal. Le statut dans /admin/outbox indique la capture locale. En cas d’échec, trois nouvelles tentatives sont prévues après 10, 30 et 90 secondes. Les messages en attente survivent au redémarrage du worker. Ne pas utiliser de données réelles dans cette boîte de test sans authentification.

Le worker doit recevoir la même CONTACT_ENCRYPTION_KEY que l’application et la migration. Pour charger le fichier local avec Node 22.9 ou ultérieur, utiliser `node --env-file=.env.development.local --import tsx scripts/mail-worker.ts` et `node --env-file=.env.development.local --import tsx scripts/migrate.ts` avec DATABASE_URL et SITE_URL définis dans le terminal.

Les alertes de connexion du tableau de bord administrateur sont également adressées à admin@athar.test. Elles indiquent le seuil atteint et renvoient au journal d’audit, sans adresse IP, identifiant de compte ni code. Le worker traite les messages en continu. L’option --once limite son exécution à un seul message en attente.

## Démonstration Gmail sur le poste local

Le fichier privé .env.smtp.local contient SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, SMTP_USER, SMTP_PASSWORD (mot de passe d’application Google), SMTP_FROM_NAME et ADMIN_ALERT_EMAIL. Ne jamais le joindre au dépôt. Utiliser `npm run mail:verify` pour tester STARTTLS et l’authentification sans envoyer de message.

Pour activer les envois réels, définir MAIL_DELIVERY=gmail dans l’environnement du serveur web. Démarrer `npm run mail:gmail` dans un terminal disposant de DATABASE_URL, CONTACT_ENCRYPTION_KEY et SITE_URL. Seuls les nouveaux messages marqués gmail_queued sont traités. Le code de suivi reste dans le message même sans URL publique HTTPS. Les décisions de modération et les alertes sont également envoyées. Ne saisir que des destinataires consentants.

Pour revenir au mode local, arrêter le worker Gmail, retirer MAIL_DELIVERY et conserver MAILPIT_ENABLED=true avec `npm run mail:worker`. Les messages gmail_queued en attente resteront réservés au worker Gmail et seront repris au prochain lancement. Les anciens messages Mailpit ne sont jamais envoyés par Gmail.

## Alertes de sécurité uniquement

Pour isoler les alertes du personnel, définir SECURITY_MAIL_DELIVERY=gmail dans l’environnement du serveur web et lancer `npm run mail:security:gmail` avec DATABASE_URL et SITE_URL correspondant à cette instance. Seul ce processus charge .env.smtp.local. Le destinataire est ADMIN_ALERT_EMAIL. Les six types autorisés couvrent les limites par compte et par source, le second facteur, les refus d’accès, les fichiers suspects et les erreurs de contrôle antivirus.

Pour un essai local, définir SECURITY_MAIL_DELIVERY=mailpit et lancer `npm run mail:security`. Pour suspendre les envois, arrêter le processus et définir SECURITY_MAIL_DELIVERY=off. Sans variable spécifique, les alertes suivent le mode de messagerie général. Le processus dédié ignore les files générales et les anciennes alertes conservées sans envoi. Les alertes en attente de sa propre file seront reprises au prochain démarrage.

Le centre de sécurité affiche l’état de chaque notification. Le statut accepté indique la prise en charge par Gmail. Le processus doit rester actif et être relancé après un redémarrage de la machine.
