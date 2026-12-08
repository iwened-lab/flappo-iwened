# deploy.ps1 - met en place le serveur des comptes Flappo sur Cloudflare.
# A lancer une seule fois, depuis le dossier flappo-serveur :
#   powershell -ExecutionPolicy Bypass -File .\deploy.ps1
# Ce script ne touche pas a GitHub : il ne fait que Cloudflare et les fichiers locaux.

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$utf8SansBom = New-Object System.Text.UTF8Encoding($false)

function Etape([string]$titre) {
  Write-Host ''
  Write-Host ('== ' + $titre) -ForegroundColor Cyan
}

function Wrangler([string[]]$arguments) {
  # npx.cmd (et non npx) : evite le blocage des scripts .ps1 de npm sur Windows
  $lignes = @(& npx.cmd wrangler @arguments)
  $code = $LASTEXITCODE
  $lignes | ForEach-Object { Write-Host $_ }
  return [pscustomobject]@{ code = $code; texte = ($lignes | Out-String) }
}

function Envoyer([string]$adresse, [string]$chemin, [hashtable]$corps) {
  $json = $corps | ConvertTo-Json -Compress
  $octets = [System.Text.Encoding]::UTF8.GetBytes($json)
  try {
    $r = Invoke-WebRequest -Uri ($adresse + $chemin) -Method Post -Body $octets -ContentType 'application/json; charset=utf-8' -UseBasicParsing
    return [pscustomobject]@{ status = [int]$r.StatusCode; texte = [string]$r.Content }
  } catch {
    $rep = $_.Exception.Response
    if ($null -eq $rep) { throw 'Le serveur ne repond pas. Attends une minute puis relance le script.' }
    $sr = New-Object System.IO.StreamReader($rep.GetResponseStream())
    return [pscustomobject]@{ status = [int]$rep.StatusCode; texte = $sr.ReadToEnd() }
  }
}

# ---------- 1. Outils ----------
Etape 'Verification de Node.js'
if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
  throw 'Node.js est absent. Installe la version LTS depuis https://nodejs.org puis relance ce script.'
}
if (-not (Test-Path -LiteralPath 'node_modules')) {
  Etape 'Installation de wrangler (outil Cloudflare)'
  & npm.cmd install
  if ($LASTEXITCODE -ne 0) { throw 'npm install a echoue. Regarde le message au-dessus.' }
}

# ---------- 2. Connexion Cloudflare ----------
Etape 'Connexion a Cloudflare'
$qui = Wrangler @('whoami')
if ($qui.code -ne 0 -or $qui.texte -match 'not authenticated|not logged in|wrangler login') {
  Write-Host 'Une fenetre de navigateur va s ouvrir. Connecte-toi a Cloudflare et clique sur Allow.'
  & npx.cmd wrangler login
  $qui = Wrangler @('whoami')
  if ($qui.texte -match 'not authenticated|not logged in') { throw 'Connexion a Cloudflare non faite. Relance le script.' }
}

# ---------- 3. Base de donnees D1 ----------
Etape 'Base de donnees D1'
$toml = Get-Content -LiteralPath 'wrangler.toml' -Raw
if ($toml -match 'A_REMPLIR') {
  $cree = Wrangler @('d1', 'create', 'flappo')
  $id = ''
  if ($cree.texte -match 'database_id\s*=\s*"([0-9a-f-]{36})"') { $id = $Matches[1] }
  if (-not $id) {
    # la base existe peut-etre deja : on la cherche dans la liste
    $liste = Wrangler @('d1', 'list', '--json')
    try {
      $bases = @($liste.texte | ConvertFrom-Json)
      $bd = $bases | Where-Object { $_.name -eq 'flappo' } | Select-Object -First 1
      if ($bd) {
        $id = [string]$bd.uuid
        if (-not $id) { $id = [string]$bd.id }
      }
    } catch {
      $id = ''
    }
  }
  if (-not $id) { throw 'Je n ai pas pu lire l identifiant de la base flappo. Regarde les messages au-dessus.' }
  $toml = $toml -replace 'database_id = "A_REMPLIR"', ('database_id = "' + $id + '"')
  [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot 'wrangler.toml'), $toml, $utf8SansBom)
  Write-Host 'Identifiant de la base ecrit dans wrangler.toml.'
} else {
  Write-Host 'Base deja configuree.'
}

Etape 'Creation des tables'
$sch = Wrangler @('d1', 'execute', 'flappo', '--remote', '--file', 'schema.sql')
if ($sch.code -ne 0) { throw 'Les tables n ont pas pu etre creees. Regarde le message au-dessus.' }

# ---------- 4. Mise en ligne ----------
Etape 'Mise en ligne du serveur'
$dep = Wrangler @('deploy')
if ($dep.code -ne 0) { throw 'La mise en ligne a echoue. Regarde le message au-dessus.' }
$url = ''
if ($dep.texte -match '(https://[A-Za-z0-9.-]+\.workers\.dev)') { $url = $Matches[1] }
if (-not $url) {
  Write-Host 'Je ne trouve pas l adresse du serveur dans le texte ci-dessus.'
  $url = (Read-Host 'Copie ici l adresse https://....workers.dev affichee par wrangler').Trim().TrimEnd('/')
}
if ($url -notmatch '^https://[A-Za-z0-9.-]+\.workers\.dev$') { throw 'Adresse invalide.' }

# le serveur met un peu de temps a repondre la premiere fois
$pret = $false
for ($i = 0; $i -lt 6 -and -not $pret; $i++) {
  try {
    $test = Invoke-WebRequest -Uri ($url + '/') -UseBasicParsing
    if ($test.Content -match '"ok"\s*:\s*true') { $pret = $true }
  } catch {
    Start-Sleep -Seconds 5
  }
}
if (-not $pret) { throw ('Le serveur ne repond pas encore a ' + $url + '. Attends une minute puis relance le script.') }
Write-Host ('Serveur en ligne : ' + $url)

# ---------- 5. Adresse dans le jeu ----------
Etape 'Adresse du serveur dans le jeu'
$config = "// Adresse du serveur des comptes. Rempli par deploy.ps1.`r`nwindow.FLAPPO_API = '" + $url + "';`r`n"
foreach ($dossier in @('..\flappo-iwened', '..\flappo-iwened-a-envoyer')) {
  $dest = Join-Path $PSScriptRoot $dossier
  if (Test-Path -LiteralPath $dest) {
    $fichier = Join-Path $dest 'js\config.js'
    [System.IO.File]::WriteAllText($fichier, $config, $utf8SansBom)
    Write-Host ('Ecrit : ' + $fichier)
  } else {
    Write-Host ('Dossier absent, rien ecrit : ' + $dest)
  }
}

# ---------- 6. Compte administrateur ----------
Etape 'Compte administrateur'
Write-Host 'Choisis le pseudo et le mot de passe de TON compte admin (3 a 16 lettres, chiffres, _ ou -).'
$pseudo = (Read-Host 'Pseudo admin').Trim()
if ($pseudo -notmatch '^[A-Za-z0-9_-]{3,16}$') { throw 'Pseudo invalide (3 a 16 lettres, chiffres, _ ou -).' }
$secret = Read-Host 'Mot de passe admin (8 caracteres minimum)' -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $mdp = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
if ($mdp.Length -lt 8) { throw 'Mot de passe trop court (8 caracteres minimum).' }

$cree = Envoyer $url '/api/inscription' @{ pseudo = $pseudo; motDePasse = $mdp }
if ($cree.status -eq 201) {
  Write-Host 'Compte cree.'
} elseif ($cree.status -eq 409) {
  $deja = Envoyer $url '/api/connexion' @{ pseudo = $pseudo; motDePasse = $mdp }
  if ($deja.status -ne 200) { throw 'Ce pseudo existe deja avec un autre mot de passe. Relance le script avec un autre pseudo.' }
  Write-Host 'Compte existant reconnu.'
} else {
  throw ('Creation du compte refusee : ' + $cree.texte)
}

$promo = Wrangler @('d1', 'execute', 'flappo', '--remote', '--command', ("UPDATE users SET role = 'admin' WHERE pseudo = '" + $pseudo + "'"))
if ($promo.code -ne 0) { throw 'Le role admin n a pas pu etre donne. Regarde le message au-dessus.' }

$verif = Envoyer $url '/api/connexion' @{ pseudo = $pseudo; motDePasse = $mdp }
$role = ''
if ($verif.status -eq 200) {
  $role = [string](($verif.texte | ConvertFrom-Json).role)
}
$mdp = $null
if ($role -ne 'admin') { throw 'Le role admin n est pas confirme. Regarde les messages au-dessus.' }
Write-Host ('Ton compte ' + $pseudo + ' est admin.')

# ---------- Fin ----------
Etape 'Termine'
Write-Host ('Serveur : ' + $url)
Write-Host 'Il reste a envoyer sur GitHub les fichiers js/config.js et js/compte.js, avec le reste du jeu.'
