// swift-tools-version:5.9
// The iOS half of @pintiv/react-native for React Native's opt-in Swift Package Manager linking
// (`npx react-native spm`): React Native's autolinking finds this hand-written manifest beside the
// iOS sources and uses it as it is. The CocoaPods route is PintivReactNative.podspec, with the same
// pintiv iOS SDK version.
import PackageDescription

let package = Package(
    name: "PintivReactNative",
    platforms: [
        .iOS("15.1"),
    ],
    products: [
        .library(name: "PintivReactNative", targets: ["PintivReactNative"]),
    ],
    dependencies: [
        // pintiv's iOS SDK, up to the next minor version (PintivReactNative.podspec pins the same).
        .package(url: "https://github.com/pintiv-sdk/pintiv-ios", .upToNextMinor(from: "0.6.0")),
    ],
    targets: [
        .target(
            name: "PintivReactNative",
            dependencies: [
                .product(name: "Pintiv", package: "pintiv-ios"),
            ],
            path: "PintivReactNative"
        ),
    ]
)
