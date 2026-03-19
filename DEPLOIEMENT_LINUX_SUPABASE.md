# Plan complet de deploiement Linux + Supabase (simple et fiable)

Objectif: deployer ton application Vite/React et Supabase en self-host sur un serveur Linux, sans complexite inutile.

Ce guide donne:
- les commandes serveur
- les fichiers a creer
- les valeurs a remplir
- l ordre des actions
- une checklist de validation

---

## 0) Prerequis

Tu dois avoir:
- un serveur Linux (Ubuntu 22.04/24.04 recommande)
- un nom de domaine (ex: monapp.com)
- 2 sous-domaines DNS:
  - front.monapp.com (frontend)
  - api.monapp.com (Supabase API)
- acces SSH au serveur
- ton repo de projet disponible (GitHub/GitLab ou archive)

Configuration minimale serveur recommandee:
- 2 vCPU
- 4 GB RAM
- 40 GB disque

---

## 1) Connexion et preparation serveur

Connecte-toi en SSH:

```bash
ssh user@IP_DU_SERVEUR
```

Mets le systeme a jour et installe les outils:

```bash
sudo apt update
sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg lsb-release git nginx ufw
```

---

## 2) Installation Docker + Compose

Installation Docker (script officiel):

```bash
curl -fsSL https://get.docker.com | sh
```

Ajoute ton utilisateur au groupe docker:

```bash
sudo usermod -aG docker $USER
```

Deconnecte-toi et reconnecte-toi en SSH, puis verifie:

```bash
docker --version
docker compose version
```

---

## 3) Firewall (important)

Autorise seulement SSH/HTTP/HTTPS:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
sudo ufw status
```

Ne pas ouvrir 5432 en public.

---

## 4) Cloner ton projet app

Place ton app dans /opt:

```bash
sudo mkdir -p /opt/itam
sudo chown -R $USER:$USER /opt/itam
cd /opt/itam
```

Clone ton repo:

```bash
git clone URL_DE_TON_REPO app
cd /opt/itam/app
```

---

## 5) Deployer Supabase self-host (Docker)

Recupere la stack Supabase officielle:

```bash
cd /opt/itam
git clone https://github.com/supabase/supabase.git
cd /opt/itam/supabase/docker
cp .env.example .env
```

Edite le fichier .env:

```bash
nano /opt/itam/supabase/docker/.env
```

### Valeurs a remplir dans .env (obligatoire)

Tu as 2 options. Prends Option A si tu veux aller vite.

Option A (sans prise de tete, recommande pour commencer)
- Dans `.env`, change seulement:
  - POSTGRES_PASSWORD
  - DASHBOARD_USERNAME
  - DASHBOARD_PASSWORD
- Ne touche pas a JWT_SECRET, ANON_KEY, SERVICE_ROLE_KEY pour le premier demarrage.

Exemple simple a mettre:

```bash
POSTGRES_PASSWORD=ChangeMoi_Postgres_2026!
DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=ChangeMoi_Dashboard_2026!
```

Option B (propre production, generation auto)
- Utilise ce bloc pour generer automatiquement JWT_SECRET + ANON_KEY + SERVICE_ROLE_KEY compatibles Supabase:

```bash
cd /opt/itam/supabase/docker

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
HEADER='{"alg":"HS256","typ":"JWT"}'
NOW=$(date +%s)
EXP=$((NOW + 60*60*24*365*10))

JWT_SECRET=$(openssl rand -base64 48 | tr -d '\n')

sign_jwt() {
  PAYLOAD="$1"
  H=$(printf '%s' "$HEADER" | b64url)
  P=$(printf '%s' "$PAYLOAD" | b64url)
  S=$(printf '%s' "$H.$P" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)
  printf '%s.%s.%s' "$H" "$P" "$S"
}

ANON_KEY=$(sign_jwt "{\"role\":\"anon\",\"iss\":\"supabase\",\"iat\":$NOW,\"exp\":$EXP}")
SERVICE_ROLE_KEY=$(sign_jwt "{\"role\":\"service_role\",\"iss\":\"supabase\",\"iat\":$NOW,\"exp\":$EXP}")

echo "JWT_SECRET=$JWT_SECRET"
echo "ANON_KEY=$ANON_KEY"
echo "SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY"
```

- Copie les 3 lignes affichees et remplace les memes variables dans `.env`.
- Puis definis aussi:
  - POSTGRES_PASSWORD
  - DASHBOARD_USERNAME
  - DASHBOARD_PASSWORD

Remarque importante:
- Garde ANON_KEY et SERVICE_ROLE_KEY en lieu sur.
- SERVICE_ROLE_KEY ne doit jamais etre exposee dans le frontend.

Lance la stack:

```bash
cd /opt/itam/supabase/docker
docker compose pull
docker compose up -d
docker compose ps
```

---

## 6) Appliquer tes migrations SQL

Ton projet contient deja les migrations dans:
- supabase/migrations/*.sql

Applique les migrations dans l ordre:

```bash
cd /opt/itam/app
for f in supabase/migrations/*.sql; do
  echo "Applying $f"
  cat "$f" | docker exec -i supabase-db psql -U postgres -d postgres
done
```

Si le conteneur postgres n est pas nomme supabase-db, trouve le nom:

```bash
docker ps --format "table {{.Names}}\t{{.Image}}"
```

Puis remplace supabase-db dans la commande.

---

## 7) Config frontend (variables de prod)

Dans /opt/itam/app, cree .env.production:

```bash
cat > /opt/itam/app/.env.production << 'EOF'
VITE_SUPABASE_URL=https://api.monapp.com
VITE_SUPABASE_ANON_KEY=COLLE_ICI_TA_ANON_KEY
EOF
```

Puis build:

```bash
cd /opt/itam/app
npm ci
npm run build
```

---

## 8) Publier le frontend avec Nginx

Copie le build:

```bash
sudo mkdir -p /var/www/itam
sudo cp -r /opt/itam/app/dist/* /var/www/itam/
```

Cree la config Nginx frontend:

```bash
sudo tee /etc/nginx/sites-available/itam_front.conf > /dev/null << 'EOF'
server {
    listen 80;
    server_name front.monapp.com;

    root /var/www/itam;
    index index.html;

    location / {
        try_files $uri /index.html;
    }
}
EOF
```

Active le site:

```bash
sudo ln -sf /etc/nginx/sites-available/itam_front.conf /etc/nginx/sites-enabled/itam_front.conf
```

---

## 9) Reverse proxy Nginx pour Supabase API

La gateway Supabase est generalement sur localhost:8000.

Cree la config API:

```bash
sudo tee /etc/nginx/sites-available/itam_api.conf > /dev/null << 'EOF'
server {
    listen 80;
    server_name api.monapp.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
```

Active le site API:

```bash
sudo ln -sf /etc/nginx/sites-available/itam_api.conf /etc/nginx/sites-enabled/itam_api.conf
```

Verifie et recharge Nginx:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## 10) Activer HTTPS (Let s Encrypt)

Installe certbot:

```bash
sudo apt install -y certbot python3-certbot-nginx
```

Genere les certificats:

```bash
sudo certbot --nginx -d front.monapp.com -d api.monapp.com
```

Verifie le renouvellement:

```bash
sudo systemctl status certbot.timer
```

---

## 11) DNS a configurer

Chez ton fournisseur DNS, cree:
- A front.monapp.com -> IP_DU_SERVEUR
- A api.monapp.com -> IP_DU_SERVEUR

Attends la propagation DNS avant certbot (souvent 5 a 30 min).

---

## 12) Checklist finale (obligatoire)

1. https://front.monapp.com charge ton app
2. navigation frontend fonctionne (SPA)
3. login Supabase fonctionne
4. lecture/ecriture de donnees OK
5. CORS accepte front.monapp.com
6. redemarrage serveur: app + supabase reviennent

Commandes utiles:

```bash
# Etat conteneurs Supabase
cd /opt/itam/supabase/docker && docker compose ps

# Logs Supabase
cd /opt/itam/supabase/docker && docker compose logs -f --tail=100

# Etat Nginx
sudo systemctl status nginx
```

---

## 13) Sauvegarde automatique PostgreSQL (simple)

Cree un script de backup:

```bash
sudo mkdir -p /opt/backups
sudo tee /usr/local/bin/backup_supabase.sh > /dev/null << 'EOF'
#!/usr/bin/env bash
set -euo pipefail

DATE=$(date +%F_%H-%M-%S)
OUT="/opt/backups/supabase_${DATE}.sql"

docker exec -t supabase-db pg_dump -U postgres -d postgres > "$OUT"
find /opt/backups -type f -name "supabase_*.sql" -mtime +7 -delete
EOF
sudo chmod +x /usr/local/bin/backup_supabase.sh
```

Teste le script:

```bash
/usr/local/bin/backup_supabase.sh
ls -lh /opt/backups
```

Ajoute une tache cron (tous les jours a 02:30):

```bash
(crontab -l 2>/dev/null; echo "30 2 * * * /usr/local/bin/backup_supabase.sh") | crontab -
```

---

## 14) Sequence rapide (resume anti-stress)

1. Installer Docker/Nginx/UFW
2. Cloner app dans /opt/itam/app
3. Cloner supabase dans /opt/itam/supabase
4. Remplir /opt/itam/supabase/docker/.env
5. Lancer docker compose up -d
6. Appliquer migrations SQL
7. Creer .env.production dans l app
8. npm ci ; npm run build
9. Config Nginx front + api
10. Certbot HTTPS
11. Tester login et CRUD
12. Activer backup automatique

---

## 15) Variables a ne jamais exposer dans le frontend

Ne jamais mettre dans Vite:
- SERVICE_ROLE_KEY
- POSTGRES_PASSWORD
- JWT_SECRET

Dans Vite frontend, seulement:
- VITE_SUPABASE_URL
- VITE_SUPABASE_ANON_KEY

---

Si tu suis ce fichier dans l ordre, ton application et Supabase fonctionneront en production sur Linux avec une base solide et simple a maintenir.
