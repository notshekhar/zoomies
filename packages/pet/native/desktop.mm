// What a pet that lives on the desktop has to know about it, on macOS: where the
// Dock is, which windows there are, and when the mouse is clicked or turned.
//
// None of it asks the person for a permission: windows are told without their
// titles, and only the mouse is listened to, never the keys.
//
// A Node-API addon. JS side: src/shell/desktop.ts. Everything is
// in points, from the top left of the main screen, as Electron counts them.
//
//   dock(): Box | null
//   windows(): { id, isOurs, ...Box }[]        front to back
//   listen(onMouse: (kind: "tap" | "wheel", value: number) => void): void
//   unlisten(): void
//   stayShown(windowHandle: Buffer): void

#import <Cocoa/Cocoa.h>
#include <dlfcn.h>

#include "desktop.h"

static napi_value Told(napi_env env, CGRect box) {
  return BoxObject(env, box.origin.x, box.origin.y, box.size.width, box.size.height);
}

/** The Dock itself, not the strip of the screen it keeps free. The call is not in any header, so it may be gone one day. */
static napi_value Dock(napi_env env, napi_callback_info) {
  using GetRect = void (*)(CGRect*);
  using GetAutoHide = Boolean (*)();
  static auto getRect = reinterpret_cast<GetRect>(dlsym(RTLD_DEFAULT, "CoreDockGetRect"));
  static auto getAutoHide = reinterpret_cast<GetAutoHide>(dlsym(RTLD_DEFAULT, "CoreDockGetAutoHideEnabled"));
  // One that hides itself is nothing to stand on.
  if (!getRect || (getAutoHide && getAutoHide())) return Null(env);
  CGRect box = CGRectZero;
  getRect(&box);
  return CGRectIsEmpty(box) ? Null(env) : Told(env, box);
}

static napi_value Windows(napi_env env, napi_callback_info) {
  napi_value list;
  napi_create_array(env, &list);
  @autoreleasepool {
    NSArray<NSDictionary*>* windows = CFBridgingRelease(CGWindowListCopyWindowInfo(
        kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID));
    uint32_t count = 0;
    for (NSDictionary* window in windows) {
      // Layer 0 is where ordinary windows are: no menus, no Dock, and not the pet's own window.
      if ([window[(id)kCGWindowLayer] intValue] != 0 || [window[(id)kCGWindowAlpha] doubleValue] < 0.1) continue;
      CGRect box;
      if (!CGRectMakeWithDictionaryRepresentation((CFDictionaryRef)window[(id)kCGWindowBounds], &box)) continue;
      const bool isOurs = [window[(id)kCGWindowOwnerPID] intValue] == getpid();
      AddWindow(env, list, count++, Told(env, box), [window[(id)kCGWindowNumber] doubleValue], isOurs);
    }
  }
  return list;
}

static NSMutableArray* monitors = nil;

/** Wheels with steps count lines, trackpads count points; this many points are about a line. */
static const double kPointsPerLine = 16;

static void TellEvent(NSEvent* event) {
  const bool isWheel = event.type == NSEventTypeScrollWheel;
  double value = event.buttonNumber;
  if (isWheel) value = -event.scrollingDeltaY * (event.hasPreciseScrollingDeltas ? 1 : kPointsPerLine);
  if (!isWheel || value != 0) TellMouse(isWheel, value);
}

static napi_value Unlisten(napi_env, napi_callback_info) {
  for (id monitor in monitors) [NSEvent removeMonitor:monitor];
  monitors = nil;
  DropMouseCallback();
  return nullptr;
}

static napi_value Listen(napi_env env, napi_callback_info info) {
  if (mouseCallback) Unlisten(env, info);
  KeepMouseCallback(env, info);
  const NSEventMask mask =
      NSEventMaskLeftMouseDown | NSEventMaskRightMouseDown | NSEventMaskOtherMouseDown | NSEventMaskScrollWheel;
  monitors = [NSMutableArray array];
  // The first hears what goes to other apps, the second what goes to the pet's own app. Neither can change or stop it.
  id others = [NSEvent addGlobalMonitorForEventsMatchingMask:mask handler:^(NSEvent* event) { TellEvent(event); }];
  id ours = [NSEvent addLocalMonitorForEventsMatchingMask:mask handler:^NSEvent*(NSEvent* event) {
    TellEvent(event);
    return event;
  }];
  if (others) [monitors addObject:others];
  if (ours) [monitors addObject:ours];
  return nullptr;
}

/** The pet stays when its app is hidden, or is not in front: that is when it has the desktop to itself. */
static napi_value StayShown(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  void* handle = nullptr;
  size_t length = 0;
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  if (napi_get_buffer_info(env, argv[0], &handle, &length) != napi_ok || length != sizeof(void*)) return nullptr;
  NSWindow* window = [(__bridge NSView*)*static_cast<void**>(handle) window];
  window.canHide = NO;
  window.hidesOnDeactivate = NO;
  return nullptr;
}

NAPI_MODULE_INIT() {
  Export(env, exports, "dock", Dock);
  Export(env, exports, "windows", Windows);
  Export(env, exports, "listen", Listen);
  Export(env, exports, "unlisten", Unlisten);
  Export(env, exports, "stayShown", StayShown);
  return exports;
}
