# EnergyHub BD • ফোনে Debug APK তৈরি

এই প্রজেক্টের অ্যাপটি ডেমো ডেটা দেখায়। ফোনে সরাসরি বিল্ড করতে GitHub Actions চালাতে হবে না। Termux-এর নিজস্ব হোম ফোল্ডারেই সোর্স রাখুন। প্রথমবার ইন্টারনেট ও পর্যাপ্ত খালি জায়গা লাগবে।

## ১. একবারের প্রস্তুতি

```bash
pkg update
pkg install -y openjdk-17 aapt2 curl unzip findutils coreutils
termux-setup-storage
```

ফোনে ফাইল ব্যবহারের অনুমতি দিলে বিল্ড শেষে Downloads ফোল্ডারেও একটি কপি পাবেন। অনুমতি না দিলেও প্রজেক্টের ভেতরের ফাইলটি থাকবে।

## ২. প্রজেক্ট খুলুন

ZIP থেকে আনজিপ করে থাকলে `build-termux.sh` যে ফোল্ডারে আছে সেখানে যান। GitHub-এ সোর্স থাকলে নতুন করে নামাতে নিচের কমান্ড ব্যবহার করতে পারেন। রিপোজিটরির নাম ভিন্ন হলে কমান্ডেও সেটি বদলান।

```bash
pkg install -y git gh
gh auth login --hostname github.com --git-protocol https --web
cd "$HOME"
gh repo clone tarek-kha/EnergyHub-BD-App EnergyHubBD
cd EnergyHubBD
```

আগেই ক্লোন বা আনজিপ করা থাকলে আবার ক্লোন করবেন না। ফোল্ডারটি যদি `$HOME/EnergyHubBD` হয়, শুধু `cd "$HOME/EnergyHubBD"` দিন।

## ৩. ফোনে বিল্ড করুন

```bash
bash build-termux.sh
```

প্রথমবার প্রয়োজন হলে স্ক্রিপ্টটি Google থেকে Android SDK Command-line Tools, Platform 34 ও Build Tools 34.0.0 নেবে। লাইসেন্সের শর্ত পড়ে সম্মত হলে `y` লিখে Enter চাপুন। SDK আগেই থাকলে প্রয়োজনে `export ANDROID_HOME="$HOME/android-sdk"` দিয়ে আপনার SDK-র সঠিক পথটি সেট করে নিন।

সফল হলে মূল APK পাবেন `app/build/outputs/apk/debug/app-debug.apk` ফাইলে। Downloads-এ কপিটির নাম `EnergyHubBD-v1.0-debug.apk`। একই নামের ফাইল আগে থেকেই থাকলে নতুন কপির নামে সময় যোগ হবে। এটি পরীক্ষার জন্য স্বাক্ষরিত Debug APK। পরেরবারও একই ডিভাইসের ডিবাগ কী ব্যবহার করতে `~/.android/debug.keystore` অক্ষত রাখুন।

| কাজ | কমান্ড |
| --- | --- |
| ডাউনলোড বা বিল্ড ছাড়া প্রয়োজনীয় টুল ও SDK পরীক্ষা | `bash build-termux.sh --check` |
| APK তৈরি ছাড়া প্রয়োজনীয় SDK সেটআপ | `bash build-termux.sh --setup` |
| ফোনে Debug APK তৈরি | `bash build-termux.sh` |

স্ক্রিপ্টটি JDK 17 ও Gradle 8.7 ব্যবহার করে। Gradle Wrapper ও Gradle বিতরণের SHA-256 মিলিয়ে দেখা হয়। Termux-এর নিজস্ব `aapt2` ব্যবহার করায় ফোনে ডেস্কটপের `aapt2` চালানোর দরকার হয় না। ডাউনলোডে সমস্যা হলে নেটওয়ার্ক ও ফাঁকা জায়গা পরীক্ষা করুন। চেকসাম না মিললে যাচাই বন্ধ করবেন না।

## আলাদা বিকল্প হিসেবে GitHub Actions

`.github/workflows/build-apk.yml` ফাইলটি `main` ও `master` ব্রাঞ্চে সাধারণ পুশে স্বয়ংক্রিয়ভাবে চলে। যে পুশে বিল্ড চান না, তার শেষ কমিটের বার্তায় `[skip ci]` রাখুন। শুধু ফোনে বিল্ড করতে এই অংশের কমান্ড চালাবেন না।

GitHub-এ আপলোড হয়ে গেলে Termux থেকে GitHub-এর সার্ভারে আলাদাভাবে বিল্ড শুরু করতে পারেন। রিপোজিটরির ফোল্ডার থেকে চালান।

```bash
gh workflow run build-apk.yml --ref main
gh run list --workflow build-apk.yml --event workflow_dispatch --limit 3
```

সফল রানটির Artifacts অংশে `EnergyHubBD-APK` নামের আর্কাইভে `EnergyHubBD-v1.0.apk` থাকবে। ক্লাউড বিল্ড আর ফোনে করা বিল্ডের সাইনিং কী আলাদা হতে পারে।

## রেফারেন্স

- [Android Gradle Plugin 8.5 ও SDK সংস্করণ](https://developer.android.com/build/releases/agp-8-5-0-release-notes)
- [Android SDK Manager](https://developer.android.com/tools/sdkmanager)
- [Gradle 8.7 Wrapper ও বিতরণের চেকসাম](https://gradle.org/release-checksums/#8.7)
- [GitHub Actions-এর স্বয়ংক্রিয় রান বাদ দেওয়া](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs)
