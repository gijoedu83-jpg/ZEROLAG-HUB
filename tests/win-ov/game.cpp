// Jeu de test (jamais distribué) : fenêtre plein écran sans bordure, images à cadence connue, FPS réels écrits chaque seconde.
// game.exe <titre> <fps visé> <fichier de sortie> [w h]
#include <windows.h>
#include <d3d11.h>
#include <dxgi1_5.h>
#include <cstdio>
#include <cstdlib>
#pragma comment(lib, "d3d11.lib")
#pragma comment(lib, "dxgi.lib")
#pragma comment(lib, "user32.lib")
#pragma comment(lib, "winmm.lib")
static bool swapping = false;
static LRESULT CALLBACK proc(HWND h, UINT m, WPARAM w, LPARAM l) { if (m == WM_DESTROY && !swapping) { PostQuitMessage(0); return 0; } return DefWindowProcA(h, m, w, l); }
int main(int argc, char** argv) {
  const char* title = argc > 1 ? argv[1] : "ZL jeu"; double want = argc > 2 ? atof(argv[2]) : 100; const char* out = argc > 3 ? argv[3] : "game.txt";
  timeBeginPeriod(1);
  WNDCLASSA wc = {}; wc.lpfnWndProc = proc; wc.hInstance = GetModuleHandleA(0); wc.lpszClassName = "ZLTestGame"; RegisterClassA(&wc);
  int W = argc > 5 ? atoi(argv[4]) : GetSystemMetrics(SM_CXSCREEN), H = argc > 5 ? atoi(argv[5]) : GetSystemMetrics(SM_CYSCREEN);
  HWND hw = CreateWindowExA(0, wc.lpszClassName, title, argc > 5 ? WS_OVERLAPPEDWINDOW : WS_POPUP | WS_MINIMIZEBOX | WS_SYSMENU, 0, 0, W, H, 0, 0, wc.hInstance, 0);
  ShowWindow(hw, SW_SHOW); SetForegroundWindow(hw);
  ID3D11Device* dev = 0; ID3D11DeviceContext* ctx = 0; D3D_FEATURE_LEVEL fl;
  HRESULT r = D3D11CreateDevice(0, D3D_DRIVER_TYPE_HARDWARE, 0, 0, 0, 0, D3D11_SDK_VERSION, &dev, &fl, &ctx);
  if (FAILED(r)) r = D3D11CreateDevice(0, D3D_DRIVER_TYPE_WARP, 0, 0, 0, 0, D3D11_SDK_VERSION, &dev, &fl, &ctx);
  if (FAILED(r)) { printf("device %lx\n", r); return 2; }
  IDXGIFactory2* f = 0; CreateDXGIFactory1(__uuidof(IDXGIFactory2), (void**)&f);
  DXGI_SWAP_CHAIN_DESC1 d = {}; d.Format = DXGI_FORMAT_B8G8R8A8_UNORM; d.SampleDesc.Count = 1; d.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT; d.BufferCount = 3; d.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD; d.Flags = DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING;
  IDXGISwapChain1* sc = 0; r = f->CreateSwapChainForHwnd(dev, hw, &d, 0, 0, &sc);
  if (FAILED(r)) { d.Flags = 0; r = f->CreateSwapChainForHwnd(dev, hw, &d, 0, 0, &sc); }
  if (FAILED(r)) { printf("swapchain %lx\n", r); return 3; }
  LARGE_INTEGER q, t0, t, s; QueryPerformanceFrequency(&q); QueryPerformanceCounter(&t0); s = t0; long n = 0, k = 0;
  for (;;) {
    MSG m; while (PeekMessageA(&m, 0, 0, 0, PM_REMOVE)) { if (m.message == WM_QUIT) return 0; TranslateMessage(&m); DispatchMessageA(&m); }
    ID3D11Texture2D* bb = 0; ID3D11RenderTargetView* v = 0; sc->GetBuffer(0, __uuidof(ID3D11Texture2D), (void**)&bb); dev->CreateRenderTargetView(bb, 0, &v);
    float c[4] = { (float)(k % 60) / 60.f, 0.2f, 0.4f, 1 }; ctx->ClearRenderTargetView(v, c); v->Release(); bb->Release();
    if (!IsIconic(hw)) { sc->Present(0, (d.Flags & DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING) ? DXGI_PRESENT_ALLOW_TEARING : 0); n++; } // réduit : plus d'images, comme beaucoup de jeux
    k++;
    do { QueryPerformanceCounter(&t); double left = k / want - double(t.QuadPart - t0.QuadPart) / q.QuadPart; if (left > 0.003) Sleep(1); else if (left <= 0) break; } while (true);
    double e = double(t.QuadPart - s.QuadPart) / q.QuadPart;
    char cmd[512]; snprintf(cmd, sizeof cmd, "%s.swap", out);
    if (e >= 1 && GetFileAttributesA(cmd) != INVALID_FILE_ATTRIBUTES) { // changement de mode d'affichage, cas le plus dur : nouvelle fenêtre et nouvelle chaîne d'images
      DeleteFileA(cmd); swapping = true; ctx->ClearState(); ctx->Flush(); sc->Release(); DestroyWindow(hw);
      hw = CreateWindowExA(0, wc.lpszClassName, title, WS_OVERLAPPEDWINDOW | WS_VISIBLE, 0, 0, W, H, 0, 0, wc.hInstance, 0); SetForegroundWindow(hw); swapping = false;
      if (FAILED(f->CreateSwapChainForHwnd(dev, hw, &d, 0, 0, &sc))) return 4;
    }
    if (e >= 1) { FILE* o = fopen(out, "w"); if (o) { fprintf(o, "%.1f", n / e); fclose(o); } n = 0; s = t; }
  }
}
