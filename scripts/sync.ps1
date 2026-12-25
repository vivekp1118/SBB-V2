# Startup sync for the Claude Compile vault. Remote origin/main is the source of truth.
# Safe by design: fast-forward only, never merges, never discards local work, never force-pushes.
$root = 'C:\Claude Compile'
$env:GIT_SSH_COMMAND = 'ssh -o BatchMode=yes -o ConnectTimeout=10'
function G { & git -C $root @args 2>&1 }

if (-not (Test-Path "$root\.git")) { 'vault-sync: not a git repo, skipped'; exit 0 }
$null = G fetch origin main
if ($LASTEXITCODE -ne 0) { 'vault-sync: remote unreachable (offline?), using local copy'; exit 0 }

$null = G rev-parse --verify -q origin/main
if ($LASTEXITCODE -ne 0) { 'vault-sync: remote has no main yet, nothing to pull'; exit 0 }

$ahead, $behind = ((G rev-list --left-right --count 'HEAD...origin/main') -join '') -split '\s+' | ForEach-Object { [int]$_ }
$dirty = @(G status --porcelain).Count -gt 0

if ($ahead -eq 0 -and $behind -eq 0) { 'vault-sync: in sync with origin/main'; exit 0 }

if ($ahead -gt 0 -and $behind -gt 0) {
    "vault-sync: DIVERGED ($ahead local, $behind remote). Remote is the source of truth, but nothing was changed. Resolve before working: ask Claude to reconcile."
    exit 0
}

if ($behind -gt 0) {
    if ($dirty) { "vault-sync: remote has $behind new commit(s) but local changes are uncommitted; not pulled. Commit or discard them, then re-sync."; exit 0 }
    $out = G pull --ff-only origin main
    if ($LASTEXITCODE -eq 0) { "vault-sync: pulled $behind commit(s) from origin/main" } else { "vault-sync: pull failed: $($out -join ' ')" }
    exit 0
}

# ahead only: publish local commits
$out = G push origin main
if ($LASTEXITCODE -eq 0) { "vault-sync: pushed $ahead local commit(s) to origin/main" } else { "vault-sync: push failed: $($out -join ' ')" }
exit 0