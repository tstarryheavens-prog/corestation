if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File $PSCommandPath"
  exit
}
$key = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIKphftTccvZAeDAcCI6LdV6dphJdY/QchyH/4TB4X8I6 miner@Z790-AL"
$keyFile = "C:\ProgramData\ssh\administrators_authorized_keys"
if (-not (Test-Path $keyFile) -or -not (Select-String -Path $keyFile -SimpleMatch $key -Quiet)) {
  Add-Content -Path $keyFile -Value $key
}
icacls "C:\ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "SYSTEM:F" /grant "BUILTIN\Administrators:F"
Restart-Service sshd -ErrorAction SilentlyContinue
Write-Host "HUBKEY_REGISTERED"
& powercfg /change standby-timeout-ac 0
& powercfg /change monitor-timeout-ac 0
New-Item -Path "HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU" -Force | Out-Null
New-ItemProperty -Path "HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU" -Name NoAutoRebootWithLoggedOnUsers -Value 1 -PropertyType DWord -Force | Out-Null
[IO.File]::WriteAllText("C:\coreapp\run_autostart.sh", "#!/bin/bash`ncd /mnt/c/coreapp`nexec bash mine.sh >> /mnt/c/coreapp/miner-autostart.log 2>&1`n")
$action = New-ScheduledTaskAction -Execute "wsl.exe" -Argument "-d Ubuntu -u miner -- bash /mnt/c/coreapp/run_autostart.sh"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName "CoreStation_X600_mining" -Action $action -Trigger $trigger -Settings $settings -User $env:USERNAME -Force | Out-Null
Start-ScheduledTask -TaskName "CoreStation_X600_mining"
Write-Host "AUTOSTART_READY log=C:\coreapp\miner-autostart.log"
$ans = Read-Host "Enable auto-logon for $env:USERNAME after reboot? [y/N]"
if ($ans -match '^[yY]') {
  $sec = Read-Host "Windows password for $env:USERNAME (stored in registry for auto-logon)" -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
  $wl = "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon"
  Set-ItemProperty -Path $wl -Name AutoAdminLogon -Value "1"
  Set-ItemProperty -Path $wl -Name DefaultUserName -Value $env:USERNAME
  Set-ItemProperty -Path $wl -Name DefaultDomainName -Value $env:COMPUTERNAME
  Set-ItemProperty -Path $wl -Name DefaultPassword -Value $plain
  Write-Host "AUTOLOGON_ENABLED"
}
Write-Host "ALL_DONE"
pause
