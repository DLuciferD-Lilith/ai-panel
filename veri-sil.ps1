# Kaldirma sirasinda kullanici "verilerim silinsin" derse calisir (kurulum.nsh, veriSor).
# Yalnizca bu kullanicinin panel verisini siler. Baglantilarin (junction) gosterdigi yerlere girilmez: rd baglantinin kendisini kaldirir.
# Cikis kodu: 0 hepsi silindi, 1 silinemeyen var, 2 beklenmeyen klasor (hicbir sey silinmedi)
param([string]$Kok = '', [Parameter(Mandatory = $true)][string]$Profil, [Parameter(Mandatory = $true)][string]$PanelEski, [switch]$OrtamaDokunma)
$ErrorActionPreference = 'Stop'
$script:kalan = 0

function Get-Oge($p) { Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue }
function Test-Baglanti($o) { [bool]($o.Attributes -band [IO.FileAttributes]::ReparsePoint) }
function Remove-Klasor($p) {
  $o = Get-Oge $p
  if (-not $o) { return }
  try {
    if (Test-Baglanti $o) { [IO.Directory]::Delete($p, $false) }
    else {
      # Yol ortam degiskeniyle verilir: ozel karakterler komutu bozamaz
      $env:PANEL_SILINECEK = '\\?\' + $o.FullName
      & "$env:SystemRoot\System32\cmd.exe" /d /v:on /c 'rd /s /q "!PANEL_SILINECEK!" >nul 2>nul'
    }
  } catch { }
  if (Get-Oge $p) { $script:kalan++ }
}

if ($Kok) {
  $Kok = [IO.Path]::GetFullPath($Kok).TrimEnd('\')
  $o = Get-Oge $Kok
  if (-not $o -or (Test-Baglanti $o) -or (Split-Path (Split-Path $Kok -Parent) -Leaf) -ne 'AI Panel Verileri' -or
    -not (Test-Path -LiteralPath (Join-Path $Kok 'panel') -PathType Container)) { exit 2 }

  # C'deki .claude, .codex, .gemini: yalnizca silinen veriyi gosteren baglantilar kaldirilir
  foreach ($ad in 'claude', 'codex', 'gemini') {
    $b = Join-Path $Profil ".$ad"
    $o = Get-Oge $b
    if ($o -and (Test-Baglanti $o) -and ("$(@($o.Target)[0])".TrimEnd('\') -ieq (Join-Path $Kok $ad))) { Remove-Klasor $b }
    # Panelin tasirken adini degistirdigi, silinememis eski kopya
    Remove-Klasor "$b.tasiniyor"
  }
  if (-not $OrtamaDokunma) {
    $c = [Environment]::GetEnvironmentVariable('CLAUDE_CONFIG_DIR', 'User')
    if ($c -and $c.StartsWith("$Kok\", [StringComparison]::OrdinalIgnoreCase)) { [Environment]::SetEnvironmentVariable('CLAUDE_CONFIG_DIR', $null, 'User') }
  }
  Remove-Klasor $Kok
  # Baska kullanicinin verisi yoksa bos kalan ust klasor
  $ust = Split-Path $Kok -Parent
  if (-not (Get-ChildItem -LiteralPath $ust -Force -ErrorAction SilentlyContinue)) { try { [IO.Directory]::Delete($ust, $false) } catch { } }
}
# Panelin ek hesaplari (C'de duranlar) ve eski ayar klasoru. Claude Code'un kendi .claude klasorune dokunulmaz.
Get-ChildItem -LiteralPath $Profil -Force -Directory -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -cmatch '^\.claude-h[a-z0-9]{4,16}$' } | ForEach-Object { Remove-Klasor $_.FullName }
Remove-Klasor $PanelEski
exit [int]($script:kalan -gt 0)
