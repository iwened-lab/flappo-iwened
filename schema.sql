-- Base du serveur Flappo Iwened (Cloudflare D1). Lancé une seule fois par deploy.ps1.

-- Comptes : pseudo (sans distinction de majuscules) et empreinte du mot de passe
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pseudo TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT NOT NULL,
  pass_salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'joueur',      -- 'joueur', 'modo' ou 'admin'
  banned INTEGER NOT NULL DEFAULT 0,        -- 1 = banni : plus de connexion, sessions coupées
  created_at INTEGER NOT NULL
);

-- Sessions : on ne garde que l'empreinte du jeton, jamais le jeton
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Progression (données du jeu) et profil public de chaque compte
CREATE TABLE IF NOT EXISTS saves (
  user_id INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  profile TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Essais de connexion ratés (blocage temporaire)
CREATE TABLE IF NOT EXISTS login_attempts (
  pseudo TEXT PRIMARY KEY COLLATE NOCASE,
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0
);

-- Journal des actions de modération (qui a fait quoi, sur qui)
CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
