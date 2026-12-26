# The iOS half of @pintiv/react-native, for CocoaPods (React Native's default) and Expo's prebuild.
# pintiv's iOS SDK comes from its Swift package (https://github.com/pintiv-sdk/pintiv-ios), through
# React Native's spm_dependency (React Native 0.75 and later): nothing is fetched from CocoaPods trunk.
# ios/Package.swift is the same half for React Native's opt-in Swift Package Manager linking.
require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))
# The pintiv iOS SDK this version wraps: up to the next minor version, as pintiv's iOS README advises.
# 0.9.1 (0.9.0 was the first release with `holdsPrompts`, which the module sets).
# ios/Package.swift pins the same version.
pintiv_ios_version = "0.9.1"

Pod::Spec.new do |s|
  s.name         = "PintivReactNative"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = "pintiv"
  s.platforms    = { :ios => "15.1" }
  s.source       = { :git => "https://github.com/pintiv-sdk/pintiv-react-native.git", :tag => s.version.to_s }
  s.source_files = "ios/**/*.{h,m,mm,swift,cpp}"
  s.exclude_files = "ios/Package.swift"
  s.swift_version = "5.9"

  # React Native's Turbo Module and Fabric dependencies, and the codegen of src/specs.
  install_modules_dependencies(s)

  unless defined?(spm_dependency)
    raise "@pintiv/react-native needs React Native 0.75 or later (its podspec uses spm_dependency for pintiv's iOS SDK)."
  end
  # pintiv's own builds only (its sample apps and CI), never an app's: PINTIV_IOS_SDK_PATH builds against a
  # local checkout of the iOS SDK's Swift package (the folder holding its Package.swift) instead of the
  # released one; only React Native 0.84 and later take a path in spm_dependency (as a local package).
  # On older React Native, PINTIV_IOS_SDK_GIT_URL and PINTIV_IOS_SDK_REVISION name a git repository holding
  # the Swift package (a file:// URL works) and the commit to build, in place of the released version.
  # A half-set or malformed override stops pod install, rather than quietly building the released SDK.
  local_ios_sdk = ENV["PINTIV_IOS_SDK_PATH"].to_s.strip
  git_ios_sdk = ENV["PINTIV_IOS_SDK_GIT_URL"].to_s.strip
  git_revision = ENV["PINTIV_IOS_SDK_REVISION"].to_s.strip.downcase
  ios_sdk_source = "https://github.com/pintiv-sdk/pintiv-ios"
  ios_sdk_requirement = { kind: "upToNextMinorVersion", minimumVersion: pintiv_ios_version }
  if !local_ios_sdk.empty? && !(git_ios_sdk.empty? && git_revision.empty?)
    raise "@pintiv/react-native: set PINTIV_IOS_SDK_PATH or PINTIV_IOS_SDK_GIT_URL and PINTIV_IOS_SDK_REVISION, not both."
  end
  if !local_ios_sdk.empty?
    unless File.exist?(File.join(local_ios_sdk, "Package.swift"))
      raise "@pintiv/react-native: PINTIV_IOS_SDK_PATH (#{local_ios_sdk}) holds no Package.swift."
    end
    ios_sdk_source = File.expand_path(local_ios_sdk)
  elsif !git_ios_sdk.empty? || !git_revision.empty?
    unless !git_ios_sdk.empty? && git_revision.match?(/\A[0-9a-f]{40}\z/)
      raise "@pintiv/react-native: PINTIV_IOS_SDK_GIT_URL needs PINTIV_IOS_SDK_REVISION, a full 40-character commit hash (and the other way round)."
    end
    ios_sdk_source = git_ios_sdk
    ios_sdk_requirement = { kind: "revision", revision: git_revision }
  end
  if ios_sdk_requirement[:kind] == "revision" || !local_ios_sdk.empty?
    Pod::UI.puts "[pintiv] the iOS SDK from #{ios_sdk_source}#{git_revision.empty? ? "" : " @ #{git_revision}"}"
  end
  spm_dependency(s,
    url: ios_sdk_source,
    requirement: ios_sdk_requirement,
    products: ["Pintiv"]
  )
end
