# Starts user-services locally with the "local" Spring profile enabled
# so LocalTestAccountSeeder seeds agent.customer@local.test & agent.admin@local.test.

$ErrorActionPreference = "Stop"

$jdk = Get-ChildItem "C:\Program Files\Java" -Directory -Filter "*21*" -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
if ($jdk) {
    $env:JAVA_HOME = $jdk
}

$env:SPRING_PROFILES_ACTIVE = "local"
$backendDir = Join-Path $PSScriptRoot "..\Backend"
Push-Location $backendDir
try {
    & .\mvnw.cmd -pl user-services -am install -DskipTests -D"maven.test.skip=true" | Out-Null
    & .\mvnw.cmd -pl user-services spring-boot:run "-Dspring-boot.run.profiles=local"
}
finally {
    Pop-Location
}
