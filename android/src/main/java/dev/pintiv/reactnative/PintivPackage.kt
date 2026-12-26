package dev.pintiv.reactnative

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.facebook.react.uimanager.ViewManager

/**
 * `@pintiv/react-native`'s Android package (autolinked): the `Pintiv` Turbo Module and the `PintivMaskView` Fabric
 * view. Creating either costs nothing and touches no pintiv code: the SDK is first called in `configure`.
 */
class PintivPackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        if (name == PintivModule.NAME) PintivModule(reactContext) else null

    override fun getReactModuleInfoProvider(): ReactModuleInfoProvider = ReactModuleInfoProvider {
        mapOf(
            PintivModule.NAME to ReactModuleInfo(
                name = PintivModule.NAME,
                className = PintivModule::class.java.name,
                canOverrideExistingModule = false,
                needsEagerInit = false,
                isCxxModule = false,
                isTurboModule = true,
            ),
        )
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        listOf(PintivMaskViewManager())
}
