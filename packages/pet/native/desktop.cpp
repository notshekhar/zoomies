// The same as desktop.mm, for Windows: which windows there are, whether one of
// them fills a whole screen, and when the mouse is clicked or turned.
//
// JS side: src/shell/desktopWindows.ts. Everything is in the screen's own
// pixels; that side turns them into points.
//
//   windows(): { id, isOurs, ...Box }[]        front to back
//   fullScreen(): Box | null
//   listen(onMouse: (kind: "tap" | "wheel", value: number) => void): void
//   unlisten(): void

#define NOMINMAX
#include <windows.h>
// After windows.h, which they need.
#include <delayimp.h>
#include <dwmapi.h>

#include "desktop.h"

/** The app that loads this is not called node.exe, which is where its imports say Node-API is. */
static FARPROC WINAPI FindHost(unsigned event, PDelayLoadInfo info) {
  const bool isNode = event == dliNotePreLoadLibrary && _stricmp(info->szDll, "node.exe") == 0;
  return isNode ? reinterpret_cast<FARPROC>(GetModuleHandleW(nullptr)) : nullptr;
}
extern "C" const PfnDliHook __pfnDliNotifyHook2 = FindHost;

static bool IsOurs(HWND window) {
  DWORD process = 0;
  GetWindowThreadProcessId(window, &process);
  return process == GetCurrentProcessId();
}

/** The desktop itself is a window too. */
static bool IsShell(HWND window) {
  wchar_t name[32] = L"";
  GetClassNameW(window, name, 32);
  return wcscmp(name, L"Progman") == 0 || wcscmp(name, L"WorkerW") == 0;
}

/** Apps that are suspended, or on another desktop, have windows that nobody sees. */
static bool IsCloaked(HWND window) {
  DWORD cloaked = 0;
  return SUCCEEDED(DwmGetWindowAttribute(window, DWMWA_CLOAKED, &cloaked, sizeof cloaked)) && cloaked != 0;
}

/** An ordinary window, as somebody sees it. Tools and what cannot be clicked into, like the pet's own window, are none. */
static bool IsSeen(HWND window) {
  if (!IsWindowVisible(window) || IsIconic(window) || GetWindowTextLengthW(window) == 0) return false;
  if (GetWindowLongPtrW(window, GWL_EXSTYLE) & (WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE)) return false;
  return !IsShell(window) && !IsCloaked(window);
}

static napi_value Told(napi_env env, const RECT& box) {
  return BoxObject(env, box.left, box.top, box.right - box.left, box.bottom - box.top);
}

struct Listing {
  napi_env env;
  napi_value list;
  uint32_t count;
};

static BOOL CALLBACK AddSeen(HWND window, LPARAM data) {
  auto* listing = reinterpret_cast<Listing*>(data);
  RECT box;
  // Its edge as it is drawn. GetWindowRect has an invisible border round it.
  if (!IsSeen(window) || FAILED(DwmGetWindowAttribute(window, DWMWA_EXTENDED_FRAME_BOUNDS, &box, sizeof box))) return TRUE;
  const auto id = static_cast<double>(reinterpret_cast<uintptr_t>(window));
  AddWindow(listing->env, listing->list, listing->count++, Told(listing->env, box), id, IsOurs(window));
  return TRUE;
}

static napi_value Windows(napi_env env, napi_callback_info) {
  Listing listing{env, nullptr, 0};
  napi_create_array(env, &listing.list);
  EnumWindows(AddSeen, reinterpret_cast<LPARAM>(&listing));
  return listing.list;
}

/** A film or a game in front that covers all of its screen. A maximized window has a caption, and is none. */
static napi_value FullScreen(napi_env env, napi_callback_info) {
  HWND window = GetForegroundWindow();
  if (!window || IsShell(window) || IsOurs(window)) return Null(env);
  if ((GetWindowLongPtrW(window, GWL_STYLE) & WS_CAPTION) == WS_CAPTION) return Null(env);
  RECT box;
  MONITORINFO monitor{sizeof(MONITORINFO)};
  if (!GetWindowRect(window, &box) || !GetMonitorInfoW(MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST), &monitor)) return Null(env);
  const RECT& screen = monitor.rcMonitor;
  const bool isFull = box.left <= screen.left && box.top <= screen.top && box.right >= screen.right && box.bottom >= screen.bottom;
  return isFull ? Told(env, screen) : Null(env);
}

/** One notch of a wheel is three lines of text; this many points are about a line. */
static const double kPointsPerNotch = 3 * 16;

/** Raw input says what the mouse itself did, before Windows swaps its buttons for the left hand. */
static void TellRaw(const RAWMOUSE& mouse) {
  const USHORT flags = mouse.usButtonFlags;
  const int left = GetSystemMetrics(SM_SWAPBUTTON) ? 1 : 0;
  if (flags & RI_MOUSE_LEFT_BUTTON_DOWN) TellMouse(false, left);
  if (flags & RI_MOUSE_RIGHT_BUTTON_DOWN) TellMouse(false, 1 - left);
  if (flags & RI_MOUSE_MIDDLE_BUTTON_DOWN) TellMouse(false, 2);
  if (flags & RI_MOUSE_WHEEL) TellMouse(true, -static_cast<double>(static_cast<SHORT>(mouse.usButtonData)) / WHEEL_DELTA * kPointsPerNotch);
}

static LRESULT CALLBACK Hear(HWND window, UINT message, WPARAM wide, LPARAM data) {
  if (message == WM_INPUT) {
    RAWINPUT input;
    UINT size = sizeof input;
    const UINT got = GetRawInputData(reinterpret_cast<HRAWINPUT>(data), RID_INPUT, &input, &size, sizeof(RAWINPUTHEADER));
    if (got != static_cast<UINT>(-1) && input.header.dwType == RIM_TYPEMOUSE) TellRaw(input.data.mouse);
  }
  return DefWindowProcW(window, message, wide, data);
}

/** Nobody sees it: it is there to be sent what the mouse does. */
static HWND ear = nullptr;

static bool HearMouse(DWORD flags, HWND target) {
  const RAWINPUTDEVICE mouse{0x01, 0x02, flags, target};
  return RegisterRawInputDevices(&mouse, 1, sizeof mouse);
}

static napi_value Unlisten(napi_env, napi_callback_info) {
  if (ear) {
    HearMouse(RIDEV_REMOVE, nullptr);
    DestroyWindow(ear);
    ear = nullptr;
  }
  DropMouseCallback();
  return nullptr;
}

static napi_value Listen(napi_env env, napi_callback_info info) {
  if (mouseCallback) Unlisten(env, info);
  KeepMouseCallback(env, info);
  WNDCLASSW kind{};
  kind.lpfnWndProc = Hear;
  kind.hInstance = GetModuleHandleW(nullptr);
  kind.lpszClassName = L"PetDesktopMouse";
  // The second time it is there already, which is as good.
  RegisterClassW(&kind);
  ear = CreateWindowExW(0, kind.lpszClassName, L"", 0, 0, 0, 0, 0, HWND_MESSAGE, nullptr, kind.hInstance, nullptr);
  // Also while another app is in front, which is nearly always.
  if (ear) HearMouse(RIDEV_INPUTSINK, ear);
  return nullptr;
}

NAPI_MODULE_INIT() {
  Export(env, exports, "windows", Windows);
  Export(env, exports, "fullScreen", FullScreen);
  Export(env, exports, "listen", Listen);
  Export(env, exports, "unlisten", Unlisten);
  return exports;
}
