@echo off
setlocal
pushd "%~dp0"
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /utf8output /codepage:65001 /win32icon:src\muse.ico /out:MuseCanvas-FRAME-v1.0.exe /reference:Microsoft.Web.WebView2.Core.dll,Microsoft.Web.WebView2.WinForms.dll,System.Web.Extensions.dll,System.Net.Http.dll,System.Security.dll,System.Windows.Forms.dll,System.Drawing.dll,System.IO.Compression.dll,System.IO.Compression.FileSystem.dll src\*.cs
set "rc=%errorlevel%"
popd
exit /b %rc%
