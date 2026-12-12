Option Explicit

Dim logPath, hostError, hostReason, phase
On Error Resume Next
RunHost
hostError = Err.Number
hostReason = Left(Replace(Replace(Err.Description, vbCr, " "), vbLf, " "), 300)
On Error GoTo 0
If hostError <> 0 Then
  WriteLog phase & " host exception code=" & hostError & " " & hostReason
  If phase <> "packaged" Or LauncherReached() Then ShowFailure hostError
  WScript.Quit 1
End If

Sub RunHost
  Dim shell, fs, environment, action, logDir, command, bootstrap, exitCode
  Set shell = CreateObject("WScript.Shell")
  Set fs = CreateObject("Scripting.FileSystemObject")
  Set environment = shell.Environment("Process")
  If WScript.Arguments.Count < 1 Then Err.Raise 5
  action = WScript.Arguments(0)
  phase = action
  command = Quote(shell.ExpandEnvironmentStrings("%SystemRoot%") & _
    "\System32\WindowsPowerShell\v1.0\powershell.exe") & " -NoLogo -NoProfile -NonInteractive "
  If action = "packaged" Then
    If WScript.Arguments.Count <> 7 Then Err.Raise 5
    logPath = WScript.Arguments(1)
    WriteLog "packaged host started"
    environment("CODEX_PRISM_APP_EXE") = WScript.Arguments(4)
    SetProfile environment, "CODEX_HOME", WScript.Arguments(5)
    SetProfile environment, "CODEX_ELECTRON_USER_DATA_PATH", WScript.Arguments(6)
    command = Quote(WScript.Arguments(2)) & " " & Quote(WScript.Arguments(3))
  Else
    If action <> "open" And action <> "remove" Then Err.Raise 5
    logDir = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Codex Prism Plugin"
    logPath = logDir & "\logs"
    If Not fs.FolderExists(logDir) Then fs.CreateFolder logDir
    logDir = logPath
    If Not fs.FolderExists(logDir) Then fs.CreateFolder logDir
    logPath = logDir & "\launch-" & fs.GetBaseName(fs.GetTempName) & ".log"
    environment("CODEX_PRISM_HOST_ENTRY") = fs.BuildPath(fs.GetParentFolderName(WScript.ScriptFullName), "windows.cjs")
    environment("CODEX_PRISM_HOST_ACTION") = action
    bootstrap = "$ErrorActionPreference='Stop';$stage='outer Appx lookup';try{" & _
      "$p=Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -First 1;" & _
      "if(!$p){throw 'Codex Appx is missing'};" & _
      "$stage='start outer Node';$node=Join-Path $p.InstallLocation 'app\resources\cua_node\bin\node.exe';" & _
      "& $node $env:CODEX_PRISM_HOST_ENTRY $env:CODEX_PRISM_HOST_ACTION --quiet;exit $LASTEXITCODE" & _
      "}catch{" & _
      "$reason=($_.Exception.Message -replace '[\r\n\t]+',' ');if($reason.Length -gt 300){$reason=$reason.Substring(0,300)};" & _
      "$line=[DateTimeOffset]::Now.ToString('o')+' [outer PowerShell] '+$stage+' failed '+$_.Exception.GetType().Name+' code='+$_.Exception.HResult+' '+$reason;" & _
      "[IO.File]::AppendAllText($env:CODEX_PRISM_LAUNCH_LOG,$line+[Environment]::NewLine);exit 1}"
    command = command & "-Command " & Quote(bootstrap)
    WriteLog action & " host started"
  End If
  environment("CODEX_PRISM_LAUNCH_LOG") = logPath
  exitCode = shell.Run(command, 0, True)
  WriteLog action & " child exit code=" & exitCode
  If exitCode <> 0 Then
    If action <> "packaged" Or LauncherReached() Then ShowFailure exitCode
  ElseIf action = "remove" Then
    MsgBox "Codex Prism was removed.", vbInformation, "Codex Prism"
  End If
  WScript.Quit exitCode
End Sub

Sub WriteLog(message)
  On Error Resume Next
  If Len(logPath) = 0 Then Exit Sub
  Dim fs, output, stamp
  Set fs = CreateObject("Scripting.FileSystemObject")
  Set output = fs.OpenTextFile(logPath, 8, True)
  stamp = Now
  output.WriteLine Year(stamp) & "-" & Pad(Month(stamp)) & "-" & Pad(Day(stamp)) & _
    "T" & Pad(Hour(stamp)) & ":" & Pad(Minute(stamp)) & ":" & Pad(Second(stamp)) & _
    " local [GUI host] " & message
  output.Close
End Sub

Function LauncherReached()
  On Error Resume Next
  LauncherReached = False
  If Len(logPath) = 0 Then Exit Function
  Dim fs, input
  Set fs = CreateObject("Scripting.FileSystemObject")
  Set input = fs.OpenTextFile(logPath, 1, False)
  LauncherReached = InStr(input.ReadAll, "[launcher] entry reached") > 0
  input.Close
End Function

Sub ShowFailure(code)
  Dim location
  location = logPath
  If Len(location) = 0 Then location = "(log path unavailable)"
  MsgBox "Codex Prism could not complete the request (code " & code & ")." & vbCrLf & _
    "Diagnostic log: " & location, vbExclamation, "Codex Prism"
End Sub

Sub SetProfile(environment, name, value)
  If value = "-" Then
    environment.Remove name
  Else
    environment(name) = DecodeProfile(value)
  End If
End Sub

Function DecodeProfile(value)
  DecodeProfile = ""
  If Len(value) Mod 4 <> 0 Then Err.Raise 5
  Dim index
  For index = 1 To Len(value) Step 4
    DecodeProfile = DecodeProfile & ChrW(CLng("&H" & Mid(value, index, 4)))
  Next
End Function

Function Quote(value)
  Quote = Chr(34) & value & Chr(34)
End Function

Function Pad(value)
  Pad = Right("0" & value, 2)
End Function
