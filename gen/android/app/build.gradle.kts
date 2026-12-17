plugins {
    id("com.android.application")
    id("rust")
}

android {
    namespace="com.horizoralabs.fynexo"
    compileSdk = 37
    defaultConfig {
        applicationId = "com.horizoralabs.fynexo"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "0.1.0"
    }
    signingConfigs {
        create("release") {
            val ksPath = System.getenv("FYNEXO_KEYSTORE_PATH") ?: ""
            if (ksPath.isNotBlank()) {
                storeFile = file(ksPath)
                storePassword = System.getenv("FYNEXO_KEYSTORE_PASSWORD") ?: ""
                keyAlias = System.getenv("FYNEXO_KEY_ALIAS") ?: ""
                keyPassword = System.getenv("FYNEXO_KEY_PASSWORD") ?: ""
            }
        }
    }
    buildTypes {
        getByName("debug") {
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {
                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            val hasReleaseKey = !System.getenv("FYNEXO_KEYSTORE_PATH").isNullOrBlank()
            signingConfig = signingConfigs.getByName(if (hasReleaseKey) "release" else "debug")
            isShrinkResources = true
            optimization {
               enable = true
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                *fileTree(".") {
                  include("**/*.pro")
                  exclude("build/**")
                }.files.toTypedArray()
            )
        }
    }
    buildFeatures {
        buildConfig = true
    }
}

rust {
    rootDirRel = "../../"
}

dependencies {
    implementation("androidx.webkit:webkit:1.13.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
}
