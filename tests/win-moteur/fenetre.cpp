// Programme de test : « normal » (se ferme avec la croix), « question » (la refuse, comme un travail non enregistré), « fond » (sans fenêtre).
#include <windows.h>
#include <string.h>
#pragma comment(lib, "user32.lib")
static bool ask = false;
LRESULT CALLBACK P(HWND h, UINT m, WPARAM w, LPARAM l) { if (m == WM_CLOSE && ask) return 0; if (m == WM_DESTROY) { PostQuitMessage(0); return 0; } return DefWindowProcA(h, m, w, l); }
int WINAPI WinMain(HINSTANCE i, HINSTANCE, LPSTR c, int) {
  if (strstr(c, "fond")) { Sleep(120000); return 0; }
  ask = strstr(c, "question") != 0;
  WNDCLASSA k = {}; k.lpfnWndProc = P; k.hInstance = i; k.lpszClassName = "ZLTest"; RegisterClassA(&k);
  CreateWindowA("ZLTest", "Fenetre de test", WS_OVERLAPPEDWINDOW | WS_VISIBLE, 50, 50, 300, 200, 0, 0, i, 0);
  SetTimer(0, 0, 120000, 0); MSG g; while (GetMessage(&g, 0, 0, 0) > 0) { if (g.message == WM_TIMER && !g.hwnd) break; DispatchMessage(&g); } return 0;
}
