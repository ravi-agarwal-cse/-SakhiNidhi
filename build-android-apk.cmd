@echo off
setlocal
cd /d "%~dp0mobile"

 echo [1/3] Installing Expo / React Native dependencies...
call npm install
if errorlevel 1 exit /b 1

 echo [2/3] Generating the native Android project...
call npx expo prebuild --platform android
if errorlevel 1 exit /b 1

 echo [3/3] Building a local debug APK...
cd /d "%~dp0mobile\android"
if not exist gradlew.bat (
  echo ERROR: Gradle wrapper was not generated.
  exit /b 1
)
call gradlew.bat assembleDebug --no-daemon
if errorlevel 1 exit /b 1

set "APK_PATH=%~dp0mobile\android\app\build\outputs\apk\debug\app-debug.apk"
if not exist "%APK_PATH%" (
  echo ERROR: APK output was not found at "%APK_PATH%".
  exit /b 1
)
copy /Y "%APK_PATH%" "%~dp0SakhiNidhi.apk" >nul
if errorlevel 1 exit /b 1

echo.
echo SUCCESS: %~dp0SakhiNidhi.apk
endlocal
