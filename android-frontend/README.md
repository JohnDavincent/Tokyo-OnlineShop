# Tokyo GO Android

This Expo and React Native project contains the customer storefront. The Spring Boot services and web admin remain in their existing projects.

## Local Android development

Use Node 22.13 or newer from the Node 22 line, Java 17, and Android Studio. For a local APK build, install Android API 36, Build Tools 35.0.0 and 36.0.0, NDK 27.1.12297006, and CMake 3.22.1 in Android Studio's SDK Manager. Start the local Tokyo GO backend services before testing sign-in or checkout.

From PowerShell in this folder:

```powershell
npm ci
$env:TOKYOGO_LOCAL_ANDROID = '1'
npx expo prebuild --platform android
npm run android
```

The Android emulator uses `http://10.0.2.2` to reach the host machine. For a physical test phone on the same network, set `EXPO_PUBLIC_API_HOST` in `.env.local` to your computer's reachable LAN address and rebuild. Your local services must accept traffic from that phone.

| API | Local port | Override |
| --- | ---: | --- |
| Product | 5001 | `EXPO_PUBLIC_PRODUCT_API_URL` |
| User | 5100 | `EXPO_PUBLIC_USER_API_URL` |
| Cart | 5002 | `EXPO_PUBLIC_CART_API_URL` |
| Transaction | 5004 | `EXPO_PUBLIC_TRANSACTION_API_URL` |
| Payment | 5101 | `EXPO_PUBLIC_PAYMENT_API_URL` |

Copy `.env.example` to `.env.local` to configure a custom host. The per-service URLs also support HTTPS endpoints behind an API gateway. Android cleartext networking is enabled only when generating native files with `TOKYOGO_LOCAL_ANDROID=1`.

## Android builds

Set the five API URL overrides to reachable HTTPS services for a customer-facing build. Supply the same values in your Expo Build environment when using EAS. The `preview` profile produces a directly installable APK. The `production` profile produces an AAB for Play Console.

```bash
npx eas-cli@latest build --platform android --profile preview
```

For an emulator test APK with local endpoints, generate the native project with the PowerShell commands above, then run `.\gradlew.bat :app:assembleRelease` from `android/`. Expo's generated project uses a development key in this local build. The APK is written under `android/app/build/outputs/apk/release/`.

## Promo data

The home screen shows discounts when the catalog returns an active unit `discountPrice`. The current backend does not populate that field or expose store hours and price history through the product APIs. Promo sections display their empty state until that data is available.
