// `PintivMaskView`, the Fabric view behind `<PintivMask>` (src/specs/PintivMaskViewNativeComponent.ts):
// a plain React Native view that sets pintiv's mask flag on itself, so the iOS SDK paints a solid box
// over it and everything inside it in every screenshot (in memory, before the image is shown, kept
// or sent). `masked` false sets no mask on it; it unmasks nothing inside it.
//
// Creating it costs nothing but the view itself. Its props arrive on the main thread, as for every
// Fabric view; anything raised setting the flag is dropped.
#import <UIKit/UIKit.h>

#import <React/RCTViewComponentView.h>
#import <react/renderer/components/PintivReactNativeSpec/ComponentDescriptors.h>
#import <react/renderer/components/PintivReactNativeSpec/Props.h>
#import <react/renderer/components/PintivReactNativeSpec/RCTComponentViewHelpers.h>

#if __has_include(<PintivReactNative/PintivReactNative-Swift.h>)
#import <PintivReactNative/PintivReactNative-Swift.h>
#else
#import "PintivReactNative-Swift.h"
#endif

using namespace facebook::react;

@interface PintivMaskViewComponentView : RCTViewComponentView
@end

@implementation PintivMaskViewComponentView

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<PintivMaskViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const PintivMaskViewProps>();
    _props = defaultProps;
    [self applyMasked:YES];
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &newProps = *std::static_pointer_cast<const PintivMaskViewProps>(props);
  [self applyMasked:newProps.masked];
  [super updateProps:props oldProps:oldProps];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  // A recycled view starts again as the prop's default says.
  [self applyMasked:YES];
}

- (void)applyMasked:(BOOL)masked
{
  @try {
    [PintivRNBridge setMasked:self masked:masked];
  } @catch (NSException *exception) {
#if DEBUG
    NSLog(@"[pintiv] PintivMaskView couldn't set its mask; dropped.");
#endif
  }
}

@end
