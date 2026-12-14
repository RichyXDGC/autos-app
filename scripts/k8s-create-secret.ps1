<#
.SYNOPSIS
    Crea o actualiza el Secret `autos-secret` en el namespace `autos-app`
    leyendo las variables desde el archivo .env local.

.DESCRIPTION
    Los valores se envían a kubectl por stdin y nunca se imprimen ni se
    escriben en el repositorio. El Secret generado no se guarda en disco.

.PARAMETER EnvFile
    Ruta al .env. Por defecto: <raíz del repo>/.env

.PARAMETER Namespace
    Namespace destino. Por defecto: autos-app

.PARAMETER SecretName
    Nombre del Secret. Por defecto: autos-secret

.EXAMPLE
    pwsh -File scripts/k8s-create-secret.ps1
    powershell -ExecutionPolicy Bypass -File scripts/k8s-create-secret.ps1
#>
[CmdletBinding()]
param(
    [string]$EnvFile = (Join-Path (Split-Path -Parent $PSScriptRoot) '.env'),
    [string]$Namespace = 'autos-app',
    [string]$SecretName = 'autos-secret'
)

$ErrorActionPreference = 'Stop'

function Read-DotEnv {
    param([string]$Path)

    $values = @{}
    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8) {
        $trimmed = $line.Trim()
        if (-not $trimmed -or $trimmed.StartsWith('#')) {
            continue
        }

        $match = [regex]::Match(
            $trimmed,
            '^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$'
        )
        if (-not $match.Success) {
            continue
        }

        $key = $match.Groups[1].Value
        $value = $match.Groups[2].Value.Trim()
        if (($value.StartsWith('"') -and $value.EndsWith('"')) -or
            ($value.StartsWith("'") -and $value.EndsWith("'"))) {
            $value = $value.Substring(1, $value.Length - 2)
        }

        if (-not $values.ContainsKey($key)) {
            $values[$key] = $value
        }
    }

    return $values
}

if (-not (Test-Path -LiteralPath $EnvFile)) {
    throw "No se encontró '$EnvFile'. Copia .env.example como .env y completa los valores reales."
}

$resolvedEnv = (Resolve-Path -LiteralPath $EnvFile).Path
$values = Read-DotEnv -Path $resolvedEnv

$requiredKeys = @('DATABASE_URL', 'JWT_ACCESS_SECRET')
foreach ($key in $requiredKeys) {
    if (-not $values.ContainsKey($key) -or [string]::IsNullOrWhiteSpace($values[$key])) {
        throw "Falta '$key' en $resolvedEnv. Complétalo antes de crear el Secret."
    }
}

$optionalKeys = @(
    'DATABASE_URL_UNPOOLED',
    'JWT_ACCESS_EXPIRES_IN',
    'JWT_REFRESH_SECRET',
    'CAPTCHA_SECRET',
    'BREVO_API_KEY',
    'BREVO_FROM_EMAIL',
    'BREVO_FROM_NAME',
    'COOKIE_SAME_SITE',
    'COOKIE_SECURE',
    'FRONTEND_URL',
    'REFRESH_TOKEN_TTL_DAYS',
    'PASSWORD_RESET_TOKEN_TTL_MINUTES',
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
    'CLOUDINARY_FOLDER',
    'LOCAL_UPLOAD_DIR'
)

$keys = New-Object System.Collections.Generic.List[string]
foreach ($key in $requiredKeys) {
    $keys.Add($key)
}
foreach ($key in $optionalKeys) {
    if ($values.ContainsKey($key) -and -not [string]::IsNullOrWhiteSpace($values[$key])) {
        $keys.Add($key)
    }
}

# Namespace idempotente.
$namespaceYaml = & kubectl create namespace $Namespace --dry-run=client -o yaml
if ($LASTEXITCODE -ne 0) {
    throw "No se pudo generar el namespace '$Namespace'. ¿kubectl está configurado?"
}
$namespaceYaml | & kubectl apply -f - | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "No se pudo aplicar el namespace '$Namespace'."
}

# Secret generado en memoria y aplicado por stdin.
$secretArguments = @('create', 'secret', 'generic', $SecretName, '--namespace', $Namespace)
foreach ($key in $keys) {
    $secretArguments += "--from-literal=$key=$($values[$key])"
}
$secretArguments += @('--dry-run=client', '-o', 'yaml')

$secretYaml = & kubectl @secretArguments
if ($LASTEXITCODE -ne 0) {
    throw 'No se pudo generar el Secret con kubectl.'
}
$secretYaml | & kubectl apply -f - | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw 'No se pudo aplicar el Secret en el clúster.'
}

Write-Host "Secret '$SecretName' creado/actualizado en el namespace '$Namespace'."
Write-Host "Claves incluidas: $($keys -join ', ')"
Write-Host 'Los valores no se imprimieron ni se guardaron en archivos rastreados por Git.'
