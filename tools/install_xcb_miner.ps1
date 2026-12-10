<#
.SYNOPSIS
  Install/update CoreMiner (XCB) on X600 (Windows, reset state) via WSL2 Ubuntu.
  - coreminer v0.19.89 (catchthatrabbit/coreminer latest release, Linux x86_64)
  - tarball SHA256 is verified before extraction
  - pool.cfg + autostart scheduled task (AtLogOn) + start mining now
  Run in elevated PowerShell. Idempotent: safe to re-run for updates.
#>
param(
  [string]$Wallet  = "CB2524C6C2BF93BC156F0C5CB8E21B600A3545E83A69",
  [string]$Worker  = "7950X",
  [string]$Server1 = "as.catchthatrabbit.com",
  [string]$Server2 = "sg.catchthatrabbit.com",
  [int]$Port = 8008
)
$ErrorActionPreference = "Stop"
$Base     = "C:\corestation"
$MinerDir = "$Base\miner"
$TarUrl   = "https://github.com/catchthatrabbit/coreminer/releases/download/v0.19.89/coreminer-linux-x86_64.tar.gz"
$TarSha256 = "55a0c7c07467c5e925c00e581c3ebaacefa58dbf3dfff6d70ba001cd449bd1bb"
$TarPath  = "$Base\coreminer-linux-x86_64.tar.gz"
$LogPath  = "$Base\coreminer.log"
$TaskName = "CoreStation_X600_mining"

function BashQuote([string]$s) { return "'" + $s.Replace("'", "'`''") + "'" }

# --- admin check ---
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Run this in elevated PowerShell (right-click PowerShell -> Run as administrator)."
}
New-Item -ItemType Directory -Force -Path $Base, $MinerDir | Out-Null
Write-Host "[1/7] wallet=$Wallet worker=$Worker pool=${Server1}:$Port"

# --- WSL2 Ubuntu ---
Write-Host "[2/7] Checking WSL2 Ubuntu ..."
$distros = @()
try { $distros = @(wsl.exe -l -q 2>$null | ForEach-Object { ($_ -replace "`0","").Trim() }) } catch { $distros = @() }
if ($distros -notcontains "Ubuntu") {
  Write-Host "  Installing Ubuntu distro (no-launch) ..."
  wsl.exe --install -d Ubuntu --no-launch
  if ($LASTEXITCODE -ne 0) { throw "wsl --install failed (exit $LASTEXITCODE). A reboot may be required; reboot, then re-run this script." }
  $distros = @(wsl.exe -l -q 2>$null | ForEach-Object { ($_ -replace "`0","").Trim() })
  if ($distros -notcontains "Ubuntu") { throw "Ubuntu was installed but is not registered yet. Reboot Windows, then re-run this script." }
}
Write-Host "[3/7] Initializing Ubuntu as root (first run may take a minute) ..."
# -u root bypasses the interactive OOBE user creation on current WSL builds.
wsl.exe -d Ubuntu -u root -- bash -lc 'echo wsl-init-ok && . /etc/os-release && echo "$PRETTY_NAME" && uname -m'
if ($LASTEXITCODE -ne 0) { throw "WSL Ubuntu initialization failed (exit $LASTEXITCODE). If it asks to create a user, complete that once, then re-run this script." }

# --- download + verify coreminer ---
Write-Host "[4/7] Downloading coreminer v0.19.89 ..."
$need = $true
if (Test-Path $TarPath) {
  $h = (Get-FileHash -Algorithm SHA256 -Path $TarPath).Hash.ToLower()
  if ($h -eq $TarSha256) { $need = $false; Write-Host "  tarball already present, hash OK" }
}
if ($need) {
  Invoke-WebRequest -UseBasicParsing -Uri $TarUrl -OutFile $TarPath
  $h = (Get-FileHash -Algorithm SHA256 -Path $TarPath).Hash.ToLower()
  if ($h -ne $TarSha256) { throw "SHA256 mismatch: got $h expected $TarSha256 (download aborted)" }
  Write-Host "  SHA256 OK: $h"
}
wsl.exe -d Ubuntu -u root -- bash -lc "tar xzf /mnt/c/corestation/coreminer-linux-x86_64.tar.gz -C /mnt/c/corestation/miner --strip-components=1 && chmod +x /mnt/c/corestation/miner/coreminer && /mnt/c/corestation/miner/coreminer -V | head -2"
if ($LASTEXITCODE -ne 0) { throw "Extract/version check failed in WSL (exit $LASTEXITCODE)" }

# --- pool.cfg (mine.sh compatible) ---
Write-Host "[5/7] Writing pool.cfg ..."
$poolCfg = @(
  "wallet=$Wallet",
  "worker=$Worker",
  "server[1]=$Server1",
  "port[1]=$Port",
  "server[2]=$Server2",
  "port[2]=$Port"
) -join "`n"
[IO.File]::WriteAllText("$MinerDir\pool.cfg", $poolCfg + "`n")

# --- run script (LF endings for bash) ---
$runLines = @(
  "#!/bin/bash",
  "cd /mnt/c/corestation/miner || exit 1",
  "while true; do",
  "  echo `"=== coreminer start `$(date -Is) wallet=$Wallet worker=$Worker ===" >> /mnt/c/corestation/coreminer.log",
  "  ./coreminer --noeval -P stratum1+tcp://$Wallet.$Worker@${Server1}:$Port -P stratum1+tcp://$Wallet.$Worker@${Server2}:$Port >> /mnt/c/corestation/coreminer.log 2>&1",
  "  echo `"=== coreminer exited at `$(date -Is), restart in 10s ===" >> /mnt/c/corestation/coreminer.log",
  "  sleep 10",
  "done"
)
[IO.File]::WriteAllText("$Base\run_mining.sh", ($runLines -join "`n") + "`n")

# --- scheduled task (AtLogOn, interactive user so WSL distro is visible) ---
Write-Host "[6/7] Registering scheduled task $TaskName ..."
$action  = New-ScheduledTaskAction -Execute "wsl.exe" -Argument "-d Ubuntu -u root -- bash /mnt/c/corestation/run_mining.sh"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -User $env:USERNAME -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName
Write-Host "  task started"

# --- verify ---
Write-Host "[7/7] Verifying (waiting 25s for stratum connect) ..."
Start-Sleep -Seconds 25
wsl.exe -d Ubuntu -u root -- bash -lc "pgrep -a coreminer; ss -tnp 2>/dev/null | grep :$Port || true; tail -15 /mnt/c/corestation/coreminer.log"
Write-Host ""
Write-Host "DONE. Log: $LogPath"
Write-Host "Check tail:  Get-Content -Tail 30 $LogPath -Wait"
Write-Host "Stop mining: Stop-ScheduledTask -TaskName $TaskName ; wsl -d Ubuntu -u root -- pkill -f coreminer"
Write-Host "Re-run this script anytime to update coreminer / wallet / pool."
