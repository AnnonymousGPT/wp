$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $root "dist"
$stagingDir = Join-Path $distDir "package"
$zipPath = Join-Path $distDir "local-whatsapp-ai-assistant.zip"

if (Test-Path $stagingDir) {
  Remove-Item -LiteralPath $stagingDir -Recurse -Force
}

if (Test-Path $zipPath) {
  Remove-Item -LiteralPath $zipPath -Force
}

New-Item -ItemType Directory -Path $distDir | Out-Null
New-Item -ItemType Directory -Path $stagingDir | Out-Null
New-Item -ItemType Directory -Path (Join-Path $stagingDir "data") | Out-Null

$itemsToCopy = @(
  "src",
  "scripts",
  "package.json",
  "package-lock.json",
  "README.md",
  ".gitignore",
  ".env.example"
)

foreach ($item in $itemsToCopy) {
  $source = Join-Path $root $item
  if (-not (Test-Path $source)) {
    continue
  }

  $destination = Join-Path $stagingDir $item
  if ((Get-Item $source).PSIsContainer) {
    Copy-Item -LiteralPath $source -Destination $destination -Recurse -Force
  } else {
    Copy-Item -LiteralPath $source -Destination $destination -Force
  }
}

New-Item -ItemType File -Path (Join-Path $stagingDir "data\\.gitkeep") -Force | Out-Null

Compress-Archive -Path (Join-Path $stagingDir "*") -DestinationPath $zipPath -Force

Write-Output "Package created: $zipPath"
