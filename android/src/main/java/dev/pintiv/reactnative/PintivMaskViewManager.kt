package dev.pintiv.reactnative

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager

/**
 * The `PintivMaskView` Fabric view behind `<PintivMask>` (src/specs/PintivMaskViewNativeComponent.ts): a plain React
 * Native view (React Native's own `View`, with every style and prop it takes) that sets pintiv's mask flag on itself,
 * so the Android SDK paints a solid box over it and everything inside it in every screenshot, in memory.
 *
 * `masked` is true by default; false sets no mask (the flag is cleared to the SDK's default: a password field or a web
 * view inside stays masked). Main thread, as React Native calls view managers; a failure is dropped.
 */
@ReactModule(name = PintivMaskViewManager.NAME)
class PintivMaskViewManager : ReactViewManager() {
    // No codegen delegate and no codegen interface: React Native's own View props (borders, overflow, hit slop, …) are
    // ReactViewManager's `@ReactProp` setters, which a codegen delegate would skip; `masked` is one more `@ReactProp`
    // beside them (kept by React Native's own R8 rules). (Implementing the codegen interface without its delegate makes
    // React Native log a soft exception at the first mount.)

    override fun getName(): String = NAME

    override fun createViewInstance(context: ThemedReactContext): ReactViewGroup {
        val view = super.createViewInstance(context)
        // Masked from the start (the prop's default), before any prop arrives.
        PintivBridge.setMasked(view, true)
        return view
    }

    @ReactProp(name = "masked", defaultBoolean = true)
    fun setMasked(view: ReactViewGroup, value: Boolean) {
        PintivBridge.setMasked(view, value)
    }

    override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? {
        val recycled = super.prepareToRecycleView(reactContext, view)
        // A recycled view starts masked again, as a new one does.
        recycled?.let { PintivBridge.setMasked(it, true) }
        return recycled
    }

    companion object {
        const val NAME: String = "PintivMaskView"
    }
}
