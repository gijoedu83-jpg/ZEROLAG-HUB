// Mesure : un « jeu » (fenêtre au premier plan, image = travail réparti sur 3 fils qui s'attendent) et des programmes de fond qui calculent.
// jeu.exe jeu <secondes> <ms de calcul par fil>  -> images/s, 1 % les plus lentes, pire image     jeu.exe fond <fils> <% d'occupation> <secondes>
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <vector>
#include <algorithm>
#pragma comment(lib, "user32.lib")
static double F() { LARGE_INTEGER f; QueryPerformanceFrequency(&f); return (double)f.QuadPart; }
static double now() { static double f = F(); LARGE_INTEGER c; QueryPerformanceCounter(&c); return c.QuadPart * 1000.0 / f; }
static volatile double sink; static void calc(int n) { double x = 1.0001; for (int i = 0; i < n; i++) x = x * 1.0000001 + 0.0000003; sink = x; }
static HANDLE go[8], fin[8]; static int per = 0, pct = 100; static volatile LONG stop = 0;
static DWORD WINAPI W(LPVOID p) { int i = (int)(INT_PTR)p; for (;;) { WaitForSingleObject(go[i], INFINITE); if (stop) return 0; calc(per); SetEvent(fin[i]); } }
static DWORD WINAPI B(LPVOID) { std::vector<char> m(4 << 20); size_t k = 0; for (;;) { double t = now(); while (now() - t < pct / 5.0) { calc(2000); for (int j = 0; j < 400; j++) { m[k % m.size()]++; k += 4096 + 64; } } if (pct < 100) Sleep((DWORD)((100 - pct) / 5)); } }
int main(int n, char** a) {
  if (n > 4 && !strcmp(a[1], "fond")) { pct = atoi(a[3]); for (int i = 0; i < atoi(a[2]); i++) CreateThread(0, 0, B, 0, 0, 0); Sleep(atoi(a[4]) * 1000); return 0; }
  double sec = atof(a[2]), ms = atof(a[3]);
  WNDCLASSA k = {}; k.lpfnWndProc = DefWindowProcA; k.hInstance = GetModuleHandle(0); k.lpszClassName = "ZLM"; RegisterClassA(&k); HWND h = CreateWindowExA(WS_EX_TOPMOST, "ZLM", "Jeu", WS_POPUP | WS_VISIBLE, 0, 0, 800, 600, 0, 0, k.hInstance, 0); SetForegroundWindow(h);
  per = (int)(atof(a[4]) * ms); // calculs par milliseconde, mesurés sans charge (jeu.exe cal)
  if (!strcmp(a[1], "cal")) { double b = 1e9; for (int i = 0; i < 40; i++) { double t = now(); calc(1000000); double d = now() - t; if (d < b) b = d; } printf("%.0f\n", 1000000 / b); return 0; }
  for (int i = 0; i < 2; i++) { go[i] = CreateEvent(0, 0, 0, 0); fin[i] = CreateEvent(0, 0, 0, 0); CreateThread(0, 0, W, (LPVOID)(INT_PTR)i, 0, 0); }
  std::vector<double> v; double t0 = now(), l = t0; MSG g;
  while (now() - t0 < sec * 1000) { while (PeekMessageA(&g, 0, 0, 0, PM_REMOVE)) DispatchMessageA(&g); SetEvent(go[0]); SetEvent(go[1]); calc(per); WaitForMultipleObjects(2, fin, TRUE, INFINITE); double t = now(); v.push_back(t - l); l = t; }
  double s = 0; for (double x : v) s += x; std::sort(v.begin(), v.end()); size_t c = v.size() / 100; if (!c) c = 1; double lo = 0; for (size_t i = v.size() - c; i < v.size(); i++) lo += v[i];
  printf("{\"fps\":%.0f,\"low1\":%.0f,\"pire\":%.1f,\"devant\":%d}\n", v.size() * 1000 / s, c * 1000 / lo, v.back(), GetForegroundWindow() == h); return 0;
}
