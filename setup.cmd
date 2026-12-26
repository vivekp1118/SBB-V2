@echo off
rem One command to set up the second brain on Windows. Args pass to bootstrap.mjs.
for %%t in (git node) do where %%t >nul 2>nul || (echo missing: %%t. Run: winget install Git.Git OpenJS.NodeJS.LTS& exit /b 1)
node "%~dp0scripts\bootstrap.mjs" %*
