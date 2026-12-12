/* Codex Prism Windows instance detection. GPL-3.0-only. */
'use strict';
const childProcess = require('node:child_process');

// CommandLineToArgvW applies Windows quoting rules, including backslashes before quotes.
const query = String.raw`
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json -InputObject $env:CODEX_PRISM_INSTANCE_REQUEST

function Get-AbsolutePath([string] $value) {
  $value = $value.Replace('/', '\')
  if ($value -notmatch '^([a-zA-Z]:\\|\\\\)') { return }
  try { [IO.Path]::GetFullPath($value).TrimEnd('\') } catch {}
}

$expectedExecutable = Get-AbsolutePath $request.executable
$expectedProfile = Get-AbsolutePath $request.profile
if (!$expectedExecutable -or ($null -ne $request.profile -and !$expectedProfile)) {
  '0'
  return
}

$session = [Diagnostics.Process]::GetCurrentProcess().SessionId
$filter = "(Name = 'ChatGPT.exe' OR Name = 'Codex.exe') AND SessionId = $session"
$processes = Get-CimInstance -ClassName Win32_Process -Filter $filter -Property ExecutablePath,CommandLine |
  Where-Object {
    $_.CommandLine -and [StringComparer]::OrdinalIgnoreCase.Equals(
      (Get-AbsolutePath $_.ExecutablePath), $expectedExecutable)
  }
if (!$processes) {
  '0'
  return
}

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class CodexPrismCommandLine {
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CommandLineToArgvW(string commandLine, out int count);

    [DllImport("kernel32.dll")]
    private static extern IntPtr LocalFree(IntPtr memory);

    public static string[] Split(string commandLine) {
        int count;
        IntPtr argv = CommandLineToArgvW(commandLine, out count);
        if (argv == IntPtr.Zero) throw new System.ComponentModel.Win32Exception();
        try {
            string[] args = new string[count];
            for (int index = 0; index < count; index++) {
                args[index] = Marshal.PtrToStringUni(Marshal.ReadIntPtr(argv, index * IntPtr.Size));
            }
            return args;
        } finally {
            LocalFree(argv);
        }
    }
}
'@

$currentOwner = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
foreach ($process in $processes) {
  $arguments = [CodexPrismCommandLine]::Split($process.CommandLine)
  $hasPipe = $false
  $isChild = $false
  $hasProfile = $false
  $profile = $null
  for ($index = 1; $index -lt $arguments.Length; $index++) {
    $argument = $arguments[$index]
    if ($argument -eq '--') { break }
    $switchName, $value = $argument.Split('=', 2)
    if ($switchName -eq '--type') {
      $isChild = $true
    } elseif ($switchName -eq '--remote-debugging-pipe') {
      $hasPipe = $true
    } elseif ($switchName -eq '--user-data-dir') {
      $hasProfile = $true
      if ($null -eq $value -and ($index + 1) -lt $arguments.Length -and !$arguments[$index + 1].StartsWith('--')) {
        $index++
        $value = $arguments[$index]
      }
      $profile = Get-AbsolutePath $value
    }
  }
  if ($isChild -or !$hasPipe) { continue }
  if ($null -eq $request.profile) {
    if ($hasProfile) { continue }
  } elseif (![StringComparer]::OrdinalIgnoreCase.Equals($profile, $expectedProfile)) {
    continue
  }
  $owner = Invoke-CimMethod -InputObject $process -MethodName GetOwnerSid
  if ($owner.ReturnValue -eq 0 -and $owner.Sid -eq $currentOwner) {
    '1'
    return
  }
}
'0'
`;
const encodedQuery = Buffer.from(query, 'utf16le').toString('base64');

function hasPrismInstance(executable, profile) {
  try {
    const result = childProcess.execFileSync('powershell.exe', [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodedQuery
    ], {
      env: {
        ...process.env,
        CODEX_PRISM_INSTANCE_REQUEST: JSON.stringify({ executable, profile: profile || null })
      },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
      windowsHide: true
    });
    return result.trim() === '1';
  } catch {
    return false;
  }
}

module.exports = { hasPrismInstance };
