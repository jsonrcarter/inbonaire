# inBonaire Android App - Build & Export Instructions

## ✅ Android Project Status: READY FOR EXPORT

Your Android project has been successfully prepared and synced with all the latest web assets.

---

## 📱 Project Configuration

- **App Name:** inBonaire
- **Package ID:** com.inbonaire.app
- **Version:** 1.0 (Version Code: 1)
- **Min SDK:** 23 (Android 6.0)
- **Target SDK:** 35 (Android 15)
- **Compile SDK:** 35

---

## 📂 What's Included

✅ **Web Assets Synced:** All your React app files, images, and assets are in `android/app/src/main/assets/public/`
✅ **Capacitor Configured:** Native bridge ready for Android features
✅ **App Icons:** Default icons present (you can customize these later)
✅ **Splash Screen:** Configured with your custom settings
✅ **Manifest:** Properly configured with internet permissions
✅ **Service Worker:** Push notification support included

---

## 🏗️ Building the APK/AAB

### Option 1: Build Debug APK (For Testing)

```bash
cd android
./gradlew assembleDebug
```

**Output:** `android/app/build/outputs/apk/debug/app-debug.apk`

This APK can be installed directly on Android devices for testing.

---

### Option 2: Build Release APK (For Distribution)

**Step 1:** Generate a signing key (first time only)

```bash
keytool -genkey -v -keystore inbonaire-release-key.keystore -alias inbonaire -keyalg RSA -keysize 2048 -validity 10000
```

**Step 2:** Create `android/app/keystore.properties`

```properties
storePassword=YOUR_KEYSTORE_PASSWORD
keyPassword=YOUR_KEY_PASSWORD
keyAlias=inbonaire
storeFile=../../inbonaire-release-key.keystore
```

**Step 3:** Update `android/app/build.gradle` to add signing config (already configured in your project)

**Step 4:** Build the release APK

```bash
cd android
./gradlew assembleRelease
```

**Output:** `android/app/build/outputs/apk/release/app-release.apk`

---

### Option 3: Build Android App Bundle (AAB) - For Google Play Store

```bash
cd android
./gradlew bundleRelease
```

**Output:** `android/app/build/outputs/bundle/release/app-release.aab`

Upload this AAB file to Google Play Console for distribution.

---

## 🚀 Opening in Android Studio

1. Open Android Studio
2. Click **File → Open**
3. Navigate to the `android/` folder in your project
4. Click **Open**
5. Wait for Gradle sync to complete
6. Click the **Run** button (green play icon) or use **Build → Build Bundle(s) / APK(s)**

---

## 📝 Important Notes

### Before Building for Production:

1. **Update App Icons:**
   - Replace icons in `android/app/src/main/res/mipmap-*/`
   - Use different sizes: hdpi, mdpi, xhdpi, xxhdpi, xxxhdpi

2. **Customize Splash Screen:**
   - Update splash screen images in `android/app/src/main/res/drawable-*/`

3. **Update App Version:**
   - Edit `android/app/build.gradle`
   - Increment `versionCode` and update `versionName`

4. **Configure ProGuard (Optional):**
   - Enable minification for release builds
   - Update `proguard-rules.pro` if needed

5. **Test on Real Devices:**
   - Test the APK on multiple Android devices before publishing

---

## 🔧 Troubleshooting

### If build fails:

1. **Clean the project:**
   ```bash
   cd android
   ./gradlew clean
   ```

2. **Rebuild:**
   ```bash
   ./gradlew build
   ```

3. **Check Java version:**
   ```bash
   java -version
   ```
   (Should be Java 17 or higher)

### If app crashes on launch:

1. Check Android Studio Logcat for error messages
2. Verify all web assets are synced: `npx cap sync android`
3. Ensure permissions are properly set in AndroidManifest.xml

---

## 📦 Files & Folders

- `android/` - Android native project
- `android/app/build.gradle` - App configuration
- `android/app/src/main/` - Source code and resources
- `android/app/src/main/assets/public/` - Your web app files
- `android/app/src/main/AndroidManifest.xml` - App manifest
- `capacitor.config.ts` - Capacitor configuration

---

## 🎯 Next Steps

1. **Test the debug APK** on your Android device
2. **Customize app icons** with your branding
3. **Generate a release keystore** for production builds
4. **Build the release APK/AAB** when ready to publish
5. **Submit to Google Play Store** (if desired)

---

## 🆘 Need Help?

- Capacitor Docs: https://capacitorjs.com/docs/android
- Android Developer Guide: https://developer.android.com/studio/build

---

**Your Android project is ready to build! 🎉**
