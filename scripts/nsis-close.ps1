param([Parameter(Mandatory)][string]$Executable)

$ErrorActionPreference = 'Stop'
$processName = [System.IO.Path]::GetFileNameWithoutExtension($Executable)

function Test-PainelRunning {
    return [bool](Get-Process -Name $processName -ErrorAction SilentlyContinue)
}

if (-not (Test-PainelRunning)) { exit 0 }

if (Test-Path -LiteralPath $Executable -PathType Leaf) {
    try {
        Start-Process -FilePath $Executable -ArgumentList '--quit-for-update' -WindowStyle Hidden
    } catch {
        # A versão pode estar ausente ou em uso por outra sessão. Ainda aguarde a saída manual.
    }
}

$elapsed = [System.Diagnostics.Stopwatch]::StartNew()
while ((Test-PainelRunning) -and $elapsed.ElapsedMilliseconds -lt 20000) {
    Start-Sleep -Milliseconds 250
}
if (Test-PainelRunning) { exit 1 }
exit 0
