// The `Pintiv` Turbo Module (src/specs/NativePintiv.ts): React Native's side of the contract, over
// PintivRNBridge.swift, which makes every call into pintiv's iOS SDK.
//
// - Creating it costs nothing and can't fail: no SDK call, no UIKit, no file, no main-queue setup.
//   The SDK is first touched in `configure`, which only stores settings.
// - Every method returns at once and never throws into JavaScript: each body runs inside
//   @try/@catch (and the SDK keeps its own errors inside itself), and a failure is dropped (debug
//   builds log the method's name, never a value).
// - Views come as React tags (-1 for none) and are resolved on the main thread's next turn, where
//   the SDK's view calls run; a tag with no view (unmounted, or flattened away by Fabric) is none.
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

#import <React/RCTBridgeModule.h>
#import <React/RCTViewComponentView.h>
#import <PintivReactNativeSpec/PintivReactNativeSpec.h>

#if __has_include(<PintivReactNative/PintivReactNative-Swift.h>)
#import <PintivReactNative/PintivReactNative-Swift.h>
#else
#import "PintivReactNative-Swift.h"
#endif

/// Debug builds log which call failed (never its values); release builds log nothing.
static void PNTVRNDrop(NSString *method)
{
#if DEBUG
  NSLog(@"[pintiv] %@ failed in the native module; dropped.", method);
#endif
}

/// Runs `body`, dropping anything it raises.
static void PNTVRNGuard(NSString *method, void (^body)(void))
{
  @try {
    body();
  } @catch (NSException *exception) {
    PNTVRNDrop(method);
  }
}

/// Runs `body` on the main thread: at once when already there, else on the main queue's next turn.
static void PNTVRNOnMain(NSString *method, void (^body)(void))
{
  if ([NSThread isMainThread]) {
    PNTVRNGuard(method, body);
  } else {
    dispatch_async(dispatch_get_main_queue(), ^{
      PNTVRNGuard(method, body);
    });
  }
}

/// A string from JavaScript, or nil for anything else.
static NSString *PNTVRNString(id value)
{
  return [value isKindOfClass:[NSString class]] ? (NSString *)value : nil;
}

/// React Native's debugging overlay (its component view or the view inside it), by class name.
static BOOL PNTVRNIsDebuggingOverlay(UIView *view)
{
  static Class overlay;
  static Class overlayComponent;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    overlay = NSClassFromString(@"RCTDebuggingOverlay");
    overlayComponent = NSClassFromString(@"RCTDebuggingOverlayComponentView");
  });
  return (overlay != nil && [view isKindOfClass:overlay]) ||
      (overlayComponent != nil && [view isKindOfClass:overlayComponent]);
}

/// The plain, see-through React Native view that holds only the debugging overlay.
static BOOL PNTVRNIsDebuggingOverlayContainer(UIView *view)
{
  if (![view isKindOfClass:[RCTViewComponentView class]] || view.subviews.count != 1) {
    return NO;
  }
  UIColor *background = view.backgroundColor;
  if (background != nil && CGColorGetAlpha(background.CGColor) > 0.01) {
    return NO;
  }
  return PNTVRNIsDebuggingOverlay(view.subviews.firstObject);
}

@interface PintivModule : NativePintivSpecBase <NativePintivSpec>
@end

@implementation PintivModule {
  /// Guarded by @synchronized(self).
  BOOL _eventsEnabled;
}

@synthesize viewRegistry_DEPRECATED = _viewRegistry_DEPRECATED;

+ (NSString *)moduleName
{
  return @"Pintiv";
}

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativePintivSpecJSI>(params);
}

/// The view for `tag` (main thread only), or nil: -1, no view, or not a view.
- (UIView *)viewForTag:(NSInteger)tag
{
  if (tag <= 0 || tag > 0x7fffffff) {
    return nil;
  }
  RCTViewRegistry *registry = self.viewRegistry_DEPRECATED;
  if (registry == nil) {
    return nil;
  }
  id view = [registry viewForReactTag:@(tag)];
  return [view isKindOfClass:[UIView class]] ? (UIView *)view : nil;
}

#pragma mark - Setup

- (void)configure:(JS::NativePintiv::NativeConfigureOptions &)options
{
  PNTVRNGuard(@"configure", ^{
    NSString *key = PNTVRNString(options.projectKey());
    NSString *host = PNTVRNString(options.apiHost()) ?: @"production";
    NSString *version = PNTVRNString(options.wrapperVersion()) ?: @"";
    if (key == nil) {
      return;
    }
    std::optional<bool> haptics = options.haptics();
    std::optional<bool> usage = options.usageAnalytics();
    NSNumber *hapticsValue = haptics.has_value() ? @(haptics.value()) : nil;
    NSNumber *usageValue = usage.has_value() ? @(usage.value()) : nil;
    // A pin's anchor for a view with no testID: its nativeID (main thread, while a pin is dropped or
    // placed). Only React Native's own view class is read, and only that ID.
    [PintivRNBridge setAnchorIdentifierProvider:^NSString *(UIView *view) {
      if (![view isKindOfClass:[RCTViewComponentView class]]) {
        return nil;
      }
      NSString *nativeId = ((RCTViewComponentView *)view).nativeId;
      return nativeId.length > 0 ? nativeId : nil;
    }];
    // React Native's debugging overlay (development builds: a full-screen view over the app that
    // takes no touches, in a full-screen container of its own) is never what a person points at:
    // pins anchor to what's under it. Looked up by name, so nothing breaks without it.
    [PintivRNBridge setAnchorIgnoredViews:^BOOL(UIView *view) {
      return PNTVRNIsDebuggingOverlay(view) || PNTVRNIsDebuggingOverlayContainer(view);
    }];
    [PintivRNBridge configureWithProjectKey:key
                                    apiHost:host
                                    haptics:hapticsValue
                             usageAnalytics:usageValue
                             wrapperVersion:version
                                  devBundle:options.devBundle()];
  });
}

#pragma mark - Opening feedback

- (void)feedback:(NSInteger)fromTag placement:(NSString *)placement
{
  NSString *name = PNTVRNString(placement);
  PNTVRNOnMain(@"feedback", ^{
    [PintivRNBridge feedbackFrom:[self viewForTag:fromTag] placement:name];
  });
}

- (void)open
{
  PNTVRNGuard(@"open", ^{
    [PintivRNBridge open];
  });
}

- (void)pinHere:(NSInteger)fromTag
{
  PNTVRNOnMain(@"pinHere", ^{
    [PintivRNBridge pinHereFrom:[self viewForTag:fromTag]];
  });
}

- (void)pointOut:(NSInteger)fromTag
{
  PNTVRNOnMain(@"pointOut", ^{
    [PintivRNBridge pointOutFrom:[self viewForTag:fromTag]];
  });
}

- (void)tourAnchor:(NSInteger)tag
{
  PNTVRNOnMain(@"tour.anchor", ^{
    [PintivRNBridge tourAnchor:[self viewForTag:tag]];
  });
}

- (void)tourShow
{
  PNTVRNGuard(@"tour.show", ^{
    [PintivRNBridge tourShow];
  });
}

#pragma mark - Settings

- (void)setFloatingButtonEnabled:(BOOL)enabled
{
  PNTVRNGuard(@"setFloatingButtonEnabled", ^{
    [PintivRNBridge setFloatingButtonEnabled:enabled];
  });
}

- (void)setEnabled:(BOOL)enabled
{
  PNTVRNGuard(@"setEnabled", ^{
    [PintivRNBridge setEnabled:enabled];
  });
}

- (void)setHoldsPrompts:(BOOL)held
{
  PNTVRNGuard(@"setHoldsPrompts", ^{
    [PintivRNBridge setHoldsPrompts:held];
  });
}

- (void)setTheme:(JS::NativePintiv::NativeTheme &)theme
{
  PNTVRNGuard(@"setTheme", ^{
    NSMutableDictionary<NSString *, NSNumber *> *colors = [NSMutableDictionary dictionary];
    auto put = [&](NSString *name, std::optional<double> value) {
      if (value.has_value()) {
        colors[name] = @((int64_t)value.value());
      }
    };
    put(@"primary", theme.primary());
    put(@"onPrimary", theme.onPrimary());
    put(@"primaryContainer", theme.primaryContainer());
    put(@"onPrimaryContainer", theme.onPrimaryContainer());
    put(@"surface", theme.surface());
    put(@"onSurface", theme.onSurface());
    put(@"onSurfaceVariant", theme.onSurfaceVariant());
    put(@"surfaceContainer", theme.surfaceContainer());
    put(@"outline", theme.outline());
    put(@"outlineVariant", theme.outlineVariant());
    put(@"inverseSurface", theme.inverseSurface());
    put(@"onInverseSurface", theme.onInverseSurface());
    put(@"errorContainer", theme.errorContainer());
    put(@"onErrorContainer", theme.onErrorContainer());
    std::optional<double> dim = theme.screenshotDim();
    [PintivRNBridge setThemeWithColors:colors screenshotDim:dim.has_value() ? @(dim.value()) : nil];
  });
}

- (void)excludeScreens:(NSArray *)names
{
  PNTVRNGuard(@"excludeScreens", ^{
    NSMutableArray<NSString *> *kept = [NSMutableArray array];
    for (id name in names) {
      NSString *string = PNTVRNString(name);
      if (string != nil) {
        [kept addObject:string];
      }
      if (kept.count >= 100) {
        break;
      }
    }
    [PintivRNBridge excludeScreens:kept];
  });
}

- (void)setScreen:(NSString *)name
{
  NSString *kept = PNTVRNString(name);
  PNTVRNGuard(@"setScreen", ^{
    [PintivRNBridge setScreen:kept];
  });
}

- (void)identify:(NSString *)token
{
  NSString *kept = PNTVRNString(token);
  PNTVRNGuard(@"identify", ^{
    [PintivRNBridge identify:kept];
  });
}

- (void)setContext:(NSDictionary *)context
{
  PNTVRNGuard(@"setContext", ^{
    NSMutableDictionary<NSString *, NSString *> *pairs = [NSMutableDictionary dictionary];
    if ([context isKindOfClass:[NSDictionary class]]) {
      for (id key in context) {
        NSString *name = PNTVRNString(key);
        NSString *value = PNTVRNString(context[key]);
        if (name != nil && value != nil) {
          pairs[name] = value;
        }
        if (pairs.count >= 100) {
          break;
        }
      }
    }
    [PintivRNBridge setContext:pairs];
  });
}

- (void)reset
{
  PNTVRNGuard(@"reset", ^{
    [PintivRNBridge reset];
  });
}

#pragma mark - Events

- (void)setEventsEnabled:(BOOL)enabled
{
  PNTVRNGuard(@"setEventsEnabled", ^{
    @synchronized(self) {
      // Already on, and still this module's: nothing to do. (Another module, a reload or a second
      // React Native host, may have taken the iOS SDK's one event slot since: then it's set again.)
      if (self->_eventsEnabled == enabled && (!enabled || [PintivRNBridge ownsEvents:self])) {
        return;
      }
      self->_eventsEnabled = enabled;
    }
    if (!enabled) {
      [PintivRNBridge clearEventHandlerWithOwner:self];
      return;
    }
    __weak PintivModule *weakSelf = self;
    [PintivRNBridge setEventHandler:^(NSDictionary<NSString *, id> *event) {
      PintivModule *module = weakSelf;
      if (module == nil) {
        return;
      }
      @synchronized(module) {
        if (!module->_eventsEnabled) {
          return;
        }
      }
      PNTVRNGuard(@"onEvent", ^{
        [module emitOnEvent:event];
      });
    } owner:self];
  });
}

- (void)invalidate
{
  PNTVRNGuard(@"invalidate", ^{
    @synchronized(self) {
      self->_eventsEnabled = NO;
    }
    // Only when this module still holds the slot: a newer module's handler stays.
    [PintivRNBridge clearEventHandlerWithOwner:self];
  });
}

@end
