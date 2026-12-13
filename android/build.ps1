# Builds the FDG Solar Android app (dist\FDG-Solar.apk) without Gradle.
# Needs: Android SDK (platform + build-tools), a JDK (Android Studio's bundled one is found
# automatically) and Python 3. The web app (index.html + the resources it links) is bundled
# from the parent folder at build time, so the APK always carries the current web app.
#
#   powershell -ExecutionPolicy Bypass -File android\build.ps1
#
# Signing key: %USERPROFILE%\.fdg-android\fdg-solar.jks (created on first build, never
# committed). Keep it: Android only installs an update signed with the same key.

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$web  = Split-Path -Parent $here

function Find-First($paths) { foreach ($p in $paths) { if ($p -and (Test-Path $p)) { return $p } } return $null }

# --- tools -------------------------------------------------------------------
$sdk = Find-First @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, "$env:LOCALAPPDATA\Android\Sdk")
if (-not $sdk) { throw "Android SDK not found. Set ANDROID_HOME or install it to $env:LOCALAPPDATA\Android\Sdk" }
$jdk = Find-First @($env:JAVA_HOME, "C:\Program Files\Android\Android Studio\jbr")
if (-not $jdk) { throw "JDK not found. Set JAVA_HOME." }
$env:JAVA_HOME = $jdk
$env:PATH = "$jdk\bin;$env:PATH"

$bt = Get-ChildItem "$sdk\build-tools" -Directory | Sort-Object { [version]($_.Name -replace '[^0-9.].*$','') } | Select-Object -Last 1
$pf = Get-ChildItem "$sdk\platforms" -Directory | Where-Object { $_.Name -match '^android-\d+$' } | Sort-Object { [int]($_.Name -replace 'android-','') } | Select-Object -Last 1
if (-not $bt -or -not $pf) { throw "Install an SDK platform and build-tools (sdkmanager `"platforms;android-35`" `"build-tools;35.0.0`")." }
$androidJar = Join-Path $pf.FullName 'android.jar'
$target = [int]($pf.Name -replace 'android-','')
$aapt2 = Join-Path $bt.FullName 'aapt2.exe'
# Call the jars directly: the .bat wrappers break when a path contains '!'.
$d8Jar = Join-Path $bt.FullName 'lib\d8.jar'
$zipalign = Join-Path $bt.FullName 'zipalign.exe'
$signJar = Join-Path $bt.FullName 'lib\apksigner.jar'
$java = "$jdk\bin\java.exe"
Write-Host "SDK $sdk | build-tools $($bt.Name) | $($pf.Name) | JDK $jdk"

function Run($exe) {
  & $exe @args
  if ($LASTEXITCODE -ne 0) { throw "$([IO.Path]::GetFileName($exe)) failed (exit $LASTEXITCODE)" }
}

# --- version: versionCode from git history (always increasing), versionName from ----
# release.json, the single source of release identity (WS4).
$code = 1; $name = '1.0'; $sha = $null
try {
  $count = (git -C $web rev-list --count HEAD) 2>$null
  $sha = (git -C $web rev-parse HEAD) 2>$null
  if ($count) { $code = [int]$count; $name = "1.$count ($($sha.Substring(0,7)))" }
} catch {}
$relFile = Join-Path $web 'release.json'
$rel = $null
if (Test-Path $relFile) {
  $rel = Get-Content -Raw -Encoding UTF8 $relFile | ConvertFrom-Json
  $name = "$($rel.appVersion) ($($rel.buildNumber))"
}

# --- staging -----------------------------------------------------------------
$build = Join-Path $here 'build'
$dist = Join-Path $here 'dist'
if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force "$build\assets\www\resources", "$build\gen", "$build\classes", "$build\dex", $dist | Out-Null

# Bundle index.html plus every local file it links (./resources/x.js?v=... -> resources/x.js).
Copy-Item (Join-Path $web 'index.html') "$build\assets\www\index.html"
$html = Get-Content -Raw -Encoding UTF8 (Join-Path $web 'index.html')
$refs = [regex]::Matches($html, '(?:src|href)="\./([^"?#:]+)') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
foreach ($r in $refs) {
  $srcFile = Join-Path $web $r
  if (Test-Path $srcFile) {
    $dst = Join-Path "$build\assets\www" $r
    New-Item -ItemType Directory -Force (Split-Path -Parent $dst) | Out-Null
    Copy-Item $srcFile $dst
    Write-Host "  bundled $r"
  } else { Write-Warning "linked file missing: $r" }
}

# release.json is fetched at runtime (About / updates), not linked: bundle it with the commit stamped.
if ($rel) {
  $dirty = (git -C $web status --porcelain) 2>$null
  $rel.commitSha = if ($sha) { if ($dirty) { "$sha-dirty" } else { $sha } } else { $null }
  [IO.File]::WriteAllText("$build\assets\www\release.json", ($rel | ConvertTo-Json -Depth 5), (New-Object Text.UTF8Encoding $false))
  Write-Host "  bundled release.json ($name, commit $($rel.commitSha))"
}
# Public half of the update-signing key: the app trusts only manifests signed by its private half.
$pub = Join-Path $here 'update-public-key.pem'
if (Test-Path $pub) { Copy-Item $pub "$build\assets\update-public-key.pem"; Write-Host "  bundled update-public-key.pem (over-the-air updates enabled)" }
else { Write-Warning "android/update-public-key.pem missing: over-the-air updates disabled in this build" }

# Overlay files shipped by the Android wrapper (mobile.css, mobile.js, etc.)
$extras = Join-Path $here 'assets\www'
if (Test-Path $extras) {
  Copy-Item -Recurse -Force "$extras\*" "$build\assets\www\"
  Write-Host "  bundled Android-only extras from assets/www"
}

# --- resources + manifest ----------------------------------------------------
Run $aapt2 compile --dir "$here\res" -o "$build\res.zip"
Run $aapt2 link -o "$build\unsigned.apk" -I $androidJar --manifest "$here\AndroidManifest.xml" `
  --min-sdk-version 24 --target-sdk-version $target --version-code $code --version-name $name `
  -A "$build\assets" --java "$build\gen" "$build\res.zip"

# --- code --------------------------------------------------------------------
$javaFiles = @(Get-ChildItem -Recurse "$here\src", "$build\gen" -Filter *.java | ForEach-Object FullName)
Run "$jdk\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 '-Xlint:-options' -bootclasspath $androidJar -d "$build\classes" @javaFiles
$classFiles = @(Get-ChildItem -Recurse "$build\classes" -Filter *.class | ForEach-Object FullName)
Run $java -cp $d8Jar com.android.tools.r8.D8 --release --lib $androidJar --min-api 24 --output "$build\dex" @classFiles

python -I "$here\tools\add_dex.py" "$build\unsigned.apk" "$build\dex\classes.dex" "$build\withdex.apk"
if ($LASTEXITCODE -ne 0) { throw "adding classes.dex failed" }

Run $zipalign -p -f 4 "$build\withdex.apk" "$build\aligned.apk"

# --- signing -----------------------------------------------------------------
$keyDir = Join-Path $env:USERPROFILE '.fdg-android'
$ks = Join-Path $keyDir 'fdg-solar.jks'
$pwFile = Join-Path $keyDir 'fdg-solar.pass'
if (-not (Test-Path $ks)) {
  New-Item -ItemType Directory -Force $keyDir | Out-Null
  $pw = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
  [IO.File]::WriteAllText($pwFile, $pw)
  Run "$jdk\bin\keytool.exe" -genkeypair -keystore $ks -storepass $pw -keypass $pw -alias fdgsolar `
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=FDG Solar Visayas, O=FDG, C=PH"
  Write-Host "Created signing key $ks (password in $pwFile). Back both up."
}
$out = Join-Path $dist 'FDG-Solar.apk'
Run $java -jar $signJar sign --ks $ks --ks-key-alias fdgsolar --ks-pass "file:$pwFile" --out $out "$build\aligned.apk"
Run $java -jar $signJar verify --verbose $out
Remove-Item -Force "$out.idsig" -ErrorAction SilentlyContinue

$kb = [math]::Round((Get-Item $out).Length / 1KB)
Write-Host "Built $out ($kb KB) version $name, minSdk 24 (Android 7.0+), targetSdk $target"
