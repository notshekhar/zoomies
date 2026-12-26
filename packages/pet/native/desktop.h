// What desktop.mm and desktop.cpp share: how what they see is told to JS.
#pragma once

#include <node_api.h>

static void SetNumber(napi_env env, napi_value object, const char* name, double value) {
  napi_value number;
  napi_create_double(env, value, &number);
  napi_set_named_property(env, object, name, number);
}

static napi_value BoxObject(napi_env env, double x, double y, double width, double height) {
  napi_value object;
  napi_create_object(env, &object);
  SetNumber(env, object, "x", x);
  SetNumber(env, object, "y", y);
  SetNumber(env, object, "width", width);
  SetNumber(env, object, "height", height);
  return object;
}

static napi_value Null(napi_env env) {
  napi_value none;
  napi_get_null(env, &none);
  return none;
}

static void AddWindow(napi_env env, napi_value list, uint32_t at, napi_value box, double id, bool isOurs) {
  SetNumber(env, box, "id", id);
  napi_value ours;
  napi_get_boolean(env, isOurs, &ours);
  napi_set_named_property(env, box, "isOurs", ours);
  napi_set_element(env, list, at, box);
}

struct MouseNews {
  bool isWheel;
  double value;
};

static napi_threadsafe_function mouseCallback = nullptr;

static void CallMouse(napi_env env, napi_value callback, void*, void* data) {
  auto* news = static_cast<MouseNews*>(data);
  if (env && callback) {
    napi_value undefined;
    napi_value args[2];
    napi_get_undefined(env, &undefined);
    napi_create_string_utf8(env, news->isWheel ? "wheel" : "tap", NAPI_AUTO_LENGTH, &args[0]);
    napi_create_double(env, news->value, &args[1]);
    napi_call_function(env, undefined, callback, 2, args, nullptr);
  }
  delete news;
}

/** A button: 0 left, 1 right, 2 middle. A wheel: points, down is more. */
static void TellMouse(bool isWheel, double value) {
  if (mouseCallback) napi_call_threadsafe_function(mouseCallback, new MouseNews{isWheel, value}, napi_tsfn_nonblocking);
}

static void KeepMouseCallback(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  napi_value name;
  napi_create_string_utf8(env, "pet-desktop-mouse", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, argv[0], nullptr, name, 0, 1, nullptr, nullptr, nullptr, CallMouse, &mouseCallback);
  napi_unref_threadsafe_function(env, mouseCallback);
}

static void DropMouseCallback() {
  if (mouseCallback) napi_release_threadsafe_function(mouseCallback, napi_tsfn_abort);
  mouseCallback = nullptr;
}

static void Export(napi_env env, napi_value exports, const char* name, napi_callback fn) {
  napi_value value;
  napi_create_function(env, name, NAPI_AUTO_LENGTH, fn, nullptr, &value);
  napi_set_named_property(env, exports, name, value);
}
