@echo off
setlocal DisableDelayedExpansion
rem A student PC only needs this file and the Windows PowerShell already installed.
set "FJCJ_CHECK_SCRIPT=%~f0"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command "$source = [IO.File]::ReadAllText($env:FJCJ_CHECK_SCRIPT); $sections = $source -split '(?m)^# PowerShell checker\r?$', 2; & ([scriptblock]::Create($sections[1]))"
exit /b %ERRORLEVEL%

# PowerShell checker
$ErrorActionPreference = 'Stop'

function Test-Classroom {
  Write-Host 'Classroom connection check'
  Write-Host 'Paste the teacher share link or enter the classroom IPv4 address, then press Enter.'
  $address = ([string][Console]::ReadLine()).Trim()
  $pattern = '^(?:http://)?(?<ip>(?:[0-9]{1,3}[.]){3}[0-9]{1,3})(?::(?<port>[0-9]{1,5}))?(?:[/?#].*)?$'
  if ($address -notmatch $pattern) {
    Write-Host 'FAIL Address: use an HTTP link or a classroom IPv4 address.'
    return 2
  }
  $octets = @($Matches.ip.Split('.') | ForEach-Object { [int]$_ })
  $port = 8080
  if ($Matches.port) { $port = [int]$Matches.port }
  $ip = $octets -join '.'
  $classroom = $ip -eq '127.0.0.1' -or $octets[0] -eq 10 -or
    ($octets[0] -eq 172 -and $octets[1] -in 16..31) -or ($octets[0] -eq 192 -and $octets[1] -eq 168)
  if (!$classroom -or ($octets | Where-Object { $_ -gt 255 }) -or $port -lt 1 -or $port -gt 65535) {
    Write-Host 'FAIL Address: enter the private IPv4 address and port of the teaching host.'
    return 2
  }
  Write-Host ('Checking {0}:{1} at {2}' -f $ip, $port, (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'))
  $timer = [Diagnostics.Stopwatch]::StartNew()
  $tcp = New-Object Net.Sockets.TcpClient
  try {
    if (!$tcp.ConnectAsync([Net.IPAddress]::Parse($ip), $port).Wait(3500)) { throw 'Connection timed out' }
    Write-Host ('PASS TCP ({0} ms)' -f $timer.ElapsedMilliseconds)
  } catch {
    Write-Host ('FAIL TCP ({0} ms). Check the host address, port and classroom network.' -f $timer.ElapsedMilliseconds)
    return 1
  } finally {
    $tcp.Dispose()
  }

  Add-Type -AssemblyName System.Net.Http
  $handler = New-Object Net.Http.HttpClientHandler
  $handler.UseProxy = $false
  $handler.AllowAutoRedirect = $false
  $client = [Net.Http.HttpClient]::new($handler)
  $client.BaseAddress = [uri]('http://{0}:{1}' -f $ip, $port)
  $client.Timeout = [TimeSpan]::FromSeconds(10)
  function Read-Response($path, $expectedTypes) {
    $response = $client.GetAsync($path).GetAwaiter().GetResult()
    try {
      if ([int]$response.StatusCode -ne 200) { throw ('HTTP {0} at {1}' -f [int]$response.StatusCode, $path) }
      if ($response.Content.Headers.ContentType.MediaType -notin $expectedTypes) { throw ('Unexpected content type at {0}' -f $path) }
      $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
      if ([string]::IsNullOrWhiteSpace($body)) { throw ('Empty response at {0}' -f $path) }
      return $body
    } finally {
      $response.Dispose()
    }
  }
  $failed = $false
  try {
    try {
      $health = Read-Response '/app/local-api/health' 'application/json' | ConvertFrom-Json
      if ($health.status -cne 'ok' -or $health.service -cne 'fjcj-teaching') { throw 'Unexpected health response' }
      Write-Host 'PASS Teaching API and database'
    } catch {
      $failed = $true
      Write-Host ('FAIL Teaching API and database: {0}' -f $_.Exception.Message)
    }
    $checkedScripts = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    $scriptPattern = '<script\b[^>]*\bsrc=[\x22\x27](/app/_next/static/[0-9A-Za-z_./-]+[.]js(?:[?][^\x22\x27 >]*)?)[\x22\x27]'
    foreach ($role in @('Student', 'Teacher')) {
      try {
        $html = Read-Response ('/app/{0}/login' -f $role.ToLowerInvariant()) 'text/html'
        $scripts = [regex]::Matches($html, $scriptPattern)
        if (!$scripts.Count) { throw 'No classroom login scripts found' }
        foreach ($script in $scripts) {
          $path = [Net.WebUtility]::HtmlDecode($script.Groups[1].Value)
          if (!$checkedScripts.Contains($path)) {
            $null = Read-Response $path @('application/javascript', 'text/javascript', 'application/x-javascript')
            $null = $checkedScripts.Add($path)
          }
        }
        Write-Host ('PASS {0} login and referenced scripts' -f $role)
      } catch {
        $failed = $true
        Write-Host ('FAIL {0} login or scripts: {1}' -f $role, $_.Exception.Message)
      }
    }
  } finally {
    $client.Dispose()
  }
  if ($failed) { return 1 }
  Write-Host 'Open the original share link in your browser to sign in and test the experiment.'
  return 0
}

try {
  $result = Test-Classroom
} catch {
  Write-Host ('FAIL Check: {0}' -f $_.Exception.Message)
  $result = 1
}
if (![Console]::IsInputRedirected) {
  Write-Host 'Press Enter to close.'
  $null = [Console]::ReadLine()
}
exit $result
