// Faux programme à désinstaller. « --uninstall » : se copie dans TEMP puis se relance et se ferme, comme beaucoup de vrais désinstalleurs.
// « --etape <dossier> » : fenêtre, retire l'entrée de Windows et son .exe, laisse des restes, garde une dernière fenêtre. « annule.txt » dans le dossier : l'utilisateur annule.
#include <windows.h>
#include <shellapi.h>
#include <string>
#pragma comment(lib, "user32.lib")
#pragma comment(lib, "shell32.lib")
#pragma comment(lib, "advapi32.lib")
static void show(const wchar_t* t, DWORD ms) {
  HWND h = CreateWindowW(L"STATIC", t, WS_OVERLAPPEDWINDOW | WS_VISIBLE, 60, 60, 420, 160, 0, 0, 0, 0); DWORD end = GetTickCount() + ms; MSG g;
  while (GetTickCount() < end) { while (PeekMessageW(&g, 0, 0, 0, PM_REMOVE)) DispatchMessageW(&g); Sleep(30); } DestroyWindow(h);
}
int WINAPI wWinMain(HINSTANCE, HINSTANCE, LPWSTR, int) {
  int n; LPWSTR* a = CommandLineToArgvW(GetCommandLineW(), &n); wchar_t me[MAX_PATH], tmp[MAX_PATH]; GetModuleFileNameW(0, me, MAX_PATH); GetTempPathW(MAX_PATH, tmp);
  std::wstring self(me), dir = self.substr(0, self.find_last_of(L'\\'));
  if (n > 1 && !wcscmp(a[1], L"--uninstall")) {
    std::wstring c = std::wstring(tmp) + L"Au_.exe", l = L"\"" + c + L"\" --etape \"" + dir + L"\""; CopyFileW(me, c.c_str(), FALSE);
    STARTUPINFOW s = { sizeof s }; PROCESS_INFORMATION p; CreateProcessW(0, &l[0], 0, 0, FALSE, 0, 0, 0, &s, &p); return 0;
  }
  if (n > 2 && !wcscmp(a[1], L"--etape")) {
    std::wstring d = a[2]; show(L"Desinstallation (etape 1)", 3500); if (GetFileAttributesW((d + L"\\annule.txt").c_str()) != INVALID_FILE_ATTRIBUTES) return 0;
    RegDeleteKeyExW(HKEY_LOCAL_MACHINE, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\ZLEssai", KEY_WOW64_64KEY, 0); DeleteFileW((d + L"\\desinst.exe").c_str()); DeleteFileW((d + L"\\appli.exe").c_str()); show(L"Desinstallation terminee", 3000); return 0;
  }
  show(L"Programme", 120000); return 0;
}
