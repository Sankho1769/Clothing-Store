$ErrorActionPreference = "Stop"

$envPath = Join-Path $PSScriptRoot "..\.env.local"
if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
  throw ".env.local was not found. Create it from .env.example first."
}

$securePassword = Read-Host "Enter the existing Zequee Supabase database password (input is hidden)" -AsSecureString
$bstr = [IntPtr]::Zero
$plainPassword = $null
$encodedPassword = $null
$connectionString = $null

try {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  if ([string]::IsNullOrWhiteSpace($plainPassword)) {
    throw "A non-empty database password is required."
  }

  $encodedPassword = [Uri]::EscapeDataString($plainPassword)
  $connectionString = "postgresql://postgres.rqnenxraiprrxusgjmmc:$encodedPassword@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full"

  $lines = [System.Collections.Generic.List[string]]::new()
  $lines.AddRange([System.IO.File]::ReadAllLines($envPath))
  $found = $false
  for ($index = 0; $index -lt $lines.Count; $index++) {
    if ($lines[$index] -match '^\s*#?\s*POSTGRES_DIRECT_URL=') {
      $lines[$index] = "POSTGRES_DIRECT_URL=$connectionString"
      $found = $true
      break
    }
  }
  if (-not $found) {
    $lines.Add("POSTGRES_DIRECT_URL=$connectionString")
  }

  [System.IO.File]::WriteAllLines($envPath, $lines, [System.Text.UTF8Encoding]::new($false))
  Write-Host "POSTGRES_DIRECT_URL saved to ignored .env.local. The password was not displayed."
}
finally {
  if ($bstr -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
  $plainPassword = $null
  $encodedPassword = $null
  $connectionString = $null
  $securePassword = $null
}
